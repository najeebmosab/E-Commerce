import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { testProviders } from '../../../testing/providers';
import { routes } from '../../app.routes';

describe('authentication pages', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
  });

  async function open(url: string): Promise<HTMLElement> {
    harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  async function type(page: HTMLElement, name: string, value: string) {
    const input = page.querySelector<HTMLInputElement>(`input[name=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit(page: HTMLElement) {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  }

  const errorOf = (page: HTMLElement, name: string) =>
    page.querySelector(`#${name}-error`)?.textContent?.trim();

  it('leaves no type attribute on the field itself, which would flip it left to right', async () => {
    const page = await open('/sign-in');

    const fields = [...page.querySelectorAll('app-form-field')];

    expect(fields.length).toBe(2);
    expect(fields.some((field) => field.hasAttribute('type'))).toBe(false);
  });

  it('does not send an empty sign-in form, and marks the fields', async () => {
    const page = await open('/sign-in');

    await submit(page);

    http.expectNone('/api/v1/auth/login');
    expect(errorOf(page, 'email')).toBe('common.field.required');
    expect(errorOf(page, 'password')).toBe('common.field.required');
    const email = page.querySelector('input[name=email]')!;
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toContain('email-error');
  });

  it('disables the button while signing in and shows a wrong-password message', async () => {
    const page = await open('/sign-in');
    await type(page, 'email', 'maya@example.com');
    await type(page, 'password', 'wrong-password');

    await submit(page);
    const button = page.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(button.disabled).toBe(true);
    http
      .expectOne('/api/v1/auth/login')
      .flush({ code: 'invalid_credentials' }, { status: 401, statusText: 'Unauthorized' });
    await harness.fixture.whenStable();

    expect(button.disabled).toBe(false);
    expect(page.querySelector('[role=alert]')!.textContent).toContain(
      'auth.failure.invalid_credentials',
    );
  });

  it('shows the password when asked, and says so to assistive technology', async () => {
    const page = await open('/sign-in');
    const input = page.querySelector<HTMLInputElement>('input[name=password]')!;
    const toggle = page.querySelector<HTMLButtonElement>('.reveal')!;
    expect(input.type).toBe('password');

    toggle.click();
    await harness.fixture.whenStable();

    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('puts server field errors on their fields', async () => {
    const page = await open('/register');
    await type(page, 'fullName', 'Maya');
    await type(page, 'email', 'maya@example.com');
    await type(page, 'password', 'password1');
    await submit(page);

    http
      .expectOne('/api/v1/auth/register')
      .flush(
        { code: 'validation_failed', errors: { password: [{ code: 'not_allowed' }] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await harness.fixture.whenStable();

    expect(errorOf(page, 'password')).toBe('common.field.not_allowed');
  });

  it('puts a taken e-mail on the e-mail field', async () => {
    const page = await open('/register');
    await type(page, 'fullName', 'Maya');
    await type(page, 'email', 'maya@example.com');
    await type(page, 'password', 'a long passphrase');
    await submit(page);

    http
      .expectOne('/api/v1/auth/register')
      .flush({ code: 'duplicate_email' }, { status: 409, statusText: 'Conflict' });
    await harness.fixture.whenStable();

    expect(errorOf(page, 'email')).toBe('common.field.already_used');
  });

  it('checks the password length before sending', async () => {
    const page = await open('/register');
    await type(page, 'fullName', '   ');
    await type(page, 'email', 'not-an-email');
    await type(page, 'password', 'short');

    await submit(page);

    http.expectNone('/api/v1/auth/register');
    expect(errorOf(page, 'fullName')).toBe('common.field.required');
    expect(errorOf(page, 'email')).toBe('common.field.invalid_email');
    expect(errorOf(page, 'password')).toBe('common.field.too_short');
  });

  it('confirms that a reset link was requested', async () => {
    const page = await open('/forgot-password');
    await type(page, 'email', 'maya@example.com');
    await submit(page);

    http.expectOne('/api/v1/auth/forgot-password').flush(null, { status: 202, statusText: '' });
    await harness.fixture.whenStable();

    expect(page.textContent).toContain('auth.forgot.sentHeading');
  });

  it('treats a reset address without a token as an expired link', async () => {
    const page = await open('/reset-password');

    expect(page.textContent).toContain('auth.reset.expiredHeading');
    expect(page.querySelector('form')).toBeNull();
  });

  it('requires the two new passwords to match, then shows the expired state if refused', async () => {
    const page = await open('/reset-password?email=maya%40example.com&token=abc');
    await type(page, 'password', 'a long passphrase');
    await type(page, 'again', 'a different one');
    await submit(page);
    http.expectNone('/api/v1/auth/reset-password');
    expect(errorOf(page, 'again')).toBe('common.field.mismatch');

    await type(page, 'again', 'a long passphrase');
    await submit(page);
    const request = http.expectOne('/api/v1/auth/reset-password');
    expect(request.request.body).toEqual({
      email: 'maya@example.com',
      token: 'abc',
      newPassword: 'a long passphrase',
    });
    request.flush({ code: 'reset_token_invalid' }, { status: 422, statusText: '' });
    await harness.fixture.whenStable();

    expect(page.textContent).toContain('auth.reset.expiredHeading');
  });
});
