import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-sign-out-button',
  imports: [TranslatePipe],
  template: `
    <button
      type="button"
      class="btn btn-outline-secondary"
      [disabled]="pending()"
      (click)="signOut()"
    >
      <i class="bi bi-box-arrow-right flip-rtl" aria-hidden="true"></i>
      {{ 'auth.signOut' | translate }}
    </button>
    <div role="alert">
      @if (failed()) {
        <div class="alert alert-danger mt-3 mb-0">{{ 'auth.signOutFailed' | translate }}</div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignOutButton {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly pending = signal(false);
  protected readonly failed = signal(false);

  protected async signOut(): Promise<void> {
    this.pending.set(true);
    this.failed.set(false);
    try {
      await this.auth.logout();
      await this.router.navigateByUrl('/sign-in');
    } catch {
      this.failed.set(true);
    } finally {
      this.pending.set(false);
    }
  }
}
