import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, firstValueFrom, from, of, shareReplay, tap, timeout } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { ApiError } from '../api/api-error';
import { AuthResult, RefreshOutcome, Registration, User } from './auth.models';
import { homeFor } from './return-url';

const LOCK = 'auth-session';
const CHANNEL = 'auth';
const SIGNED_OUT = 'signed-out';
/** Followed by the user's id. */
const SIGNED_IN = 'signed-in:';
const SUPERSEDED_RETRY_MS = 500;
/** Says only that this browser signed in here before; blocked storage means "unknown", which is treated as "yes". */
const SESSION_HINT = 'session-hint';

function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT) !== null;
  } catch {
    return true;
  }
}

function setSessionHint(on: boolean): void {
  try {
    if (on) {
      localStorage.setItem(SESSION_HINT, '1');
    } else {
      localStorage.removeItem(SESSION_HINT);
    }
  } catch {
    // Storage can be blocked: the next start then asks the server.
  }
}

/**
 * Who is signed in. The access token is held in this object and nowhere else: never in
 * localStorage, sessionStorage or a readable cookie. After a reload it is obtained again with the
 * HttpOnly refresh cookie.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly url = `${this.baseUrl}/auth`;

  private token: string | null = null;
  /** Raised whenever the session is dropped, so a late refresh cannot bring it back. */
  private generation = 0;
  private refreshing: Observable<RefreshOutcome> | null = null;
  private readonly currentUser = signal<User | null>(null);
  private readonly noAnswer = signal(false);
  private readonly channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);

  readonly user = this.currentUser.asReadonly();
  readonly signedIn = computed(() => this.currentUser() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'Admin');
  /** The last attempt to restore the session got no answer, so being signed out is not certain. */
  readonly unreachable = this.noAnswer.asReadonly();

  constructor() {
    // All tabs share one cookie, so signing out in one signs out the others, and signing in with
    // another account moves them to that account.
    if (this.channel) {
      this.channel.onmessage = (event: MessageEvent<string>) => {
        const user = this.currentUser();
        if (!user) {
          return;
        }
        if (event.data === SIGNED_OUT) {
          this.forget();
          void this.router.navigateByUrl('/sign-in');
        } else if (event.data.startsWith(SIGNED_IN) && event.data !== SIGNED_IN + user.id) {
          this.followOtherAccount();
        }
      };
    }
    inject(DestroyRef).onDestroy(() => this.channel?.close());
  }

  accessToken(): string | null {
    return this.token;
  }

  login(email: string, password: string): Observable<AuthResult> {
    return this.http
      .post<AuthResult>(`${this.url}/login`, { email, password })
      .pipe(tap((result) => this.signInWith(result)));
  }

  register(registration: Registration): Observable<AuthResult> {
    return this.http
      .post<AuthResult>(`${this.url}/register`, registration)
      .pipe(tap((result) => this.signInWith(result)));
  }

  forgotPassword(email: string, language: string): Observable<unknown> {
    return this.http.post(`${this.url}/forgot-password`, { email, language });
  }

  resetPassword(email: string, token: string, newPassword: string): Observable<unknown> {
    // The server ends every session of the account, so this browser forgets its own.
    return this.http
      .post(`${this.url}/reset-password`, { email, token, newPassword })
      .pipe(tap(() => this.forget()));
  }

  /** The user as the server knows them now. Also notices a session that has ended elsewhere. */
  reload(): Observable<User> {
    return this.http
      .get<User>(`${this.baseUrl}/me`)
      .pipe(tap((user) => this.signedIn() && this.currentUser.set(user)));
  }

  /**
   * Restores the session when the application starts. A browser that has never held a session here (no hint from an earlier
   * sign-in) is a guest, so the server is not asked: the question would only delay the first render by a round trip.
   * The hint is not a credential; the session itself is still the HttpOnly cookie.
   */
  restore(): Observable<RefreshOutcome> {
    return hasSessionHint() ? this.refresh() : of<RefreshOutcome>('ended');
  }

  /** Gets a new access token. Callers that arrive while one is on the way share it. */
  refresh(): Observable<RefreshOutcome> {
    this.refreshing ??= from(this.exclusively(() => this.rotate())).pipe(
      finalize(() => (this.refreshing = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshing;
  }

  /** Ends the session on the server. If that fails, the user stays signed in and is told. */
  logout(): Promise<void> {
    return this.exclusively(async () => {
      await firstValueFrom(this.http.post(`${this.url}/logout`, null));
      this.forget();
      this.channel?.postMessage(SIGNED_OUT);
    });
  }

  /** The server says the session is over: drop it and ask the user to sign in again. */
  sessionExpired(): void {
    if (!this.signedIn()) {
      return;
    }
    const returnUrl = this.router.url;
    this.forget();
    void this.router.navigate(['/sign-in'], { queryParams: { returnUrl, reason: 'expired' } });
  }

  private async rotate(retry = true): Promise<RefreshOutcome> {
    const generation = this.generation;
    try {
      const result = await firstValueFrom(
        this.http.post<AuthResult>(`${this.url}/refresh`, null).pipe(timeout(15_000)),
      );
      if (generation !== this.generation) {
        return 'ended';
      }
      this.accept(result);
      return 'ok';
    } catch (error) {
      if (error instanceof ApiError && error.code === 'refresh_superseded' && retry) {
        // Another request just rotated the cookie. Give the browser a moment to store the new one.
        await new Promise((resolve) => setTimeout(resolve, SUPERSEDED_RETRY_MS));
        return this.rotate(false);
      }
      if (error instanceof ApiError && error.status === 401) {
        this.noAnswer.set(false);
        setSessionHint(false);
        return 'ended';
      }
      this.noAnswer.set(true);
      return 'failed';
    }
  }

  /** One session change at a time, across tabs too, so two tabs never present the same token. */
  private exclusively<T>(work: () => Promise<T>): Promise<T> {
    const locks = globalThis.navigator?.locks;
    return locks ? (locks.request(LOCK, work) as Promise<T>) : work();
  }

  private signInWith(result: AuthResult): void {
    this.accept(result);
    this.channel?.postMessage(SIGNED_IN + result.user.id);
  }

  private followOtherAccount(): void {
    this.forget();
    this.refresh().subscribe(() => {
      const user = this.currentUser();
      void this.router.navigateByUrl(user ? homeFor(user.role) : '/sign-in');
    });
  }

  private accept(result: AuthResult): void {
    this.noAnswer.set(false);
    this.token = result.accessToken;
    this.currentUser.set(result.user);
    setSessionHint(true);
  }

  private forget(): void {
    this.generation++;
    setSessionHint(false);
    this.token = null;
    this.currentUser.set(null);
  }
}
