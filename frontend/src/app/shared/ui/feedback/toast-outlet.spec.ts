import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ToastService } from '../../../core/notifications/toast.service';
import { ToastOutlet } from './toast-outlet';

@Component({
  imports: [ToastOutlet],
  template: `
    <app-toast-outlet />
    @if (open()) {
      <div class="modal" tabindex="-1"><app-dialog-toasts /></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(false);
}

/** VR-003: messages while a dialog is open. */
describe('toasts and dialogs', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideTranslateService()] }));
  afterEach(() => vi.useRealTimers());

  function setup() {
    const fixture = TestBed.createComponent(Host);
    const page = fixture.nativeElement as HTMLElement;
    const count = (outlet: string) => page.querySelectorAll(`${outlet} .toast`).length;
    const render = () => fixture.whenStable();
    return { fixture, page, count, render, toasts: TestBed.inject(ToastService) };
  }

  it('draws each message once, in the dialog while one is open', async () => {
    const { fixture, count, render, toasts } = setup();
    toasts.show('first', { kind: 'danger' });
    await render();
    expect(count('app-toast-outlet')).toBe(1);

    fixture.componentInstance.open.set(true);
    await render();
    expect(count('app-toast-outlet')).toBe(0);
    expect(count('app-dialog-toasts')).toBe(1);

    fixture.componentInstance.open.set(false);
    await render();
    expect(count('app-toast-outlet')).toBe(1);
  });

  it('keeps both live regions in every outlet, errors in the urgent one', async () => {
    const { fixture, page, render, toasts } = setup();
    fixture.componentInstance.open.set(true);
    await render();
    const region = (live: string) => page.querySelector(`app-dialog-toasts [aria-live=${live}]`)!;
    expect(region('polite')).toBeTruthy();
    expect(region('assertive')).toBeTruthy();

    toasts.show('failed', { kind: 'danger' });
    await render();
    expect(region('assertive').textContent).toContain('failed');
    expect(region('polite').textContent).not.toContain('failed');
  });

  it('leaves the focus in the dialog when the focused message is closed', async () => {
    const { fixture, page, render, toasts } = setup();
    document.body.append(page);
    fixture.componentInstance.open.set(true);
    toasts.show('failed', { kind: 'danger' });
    await render();
    const close = page.querySelector<HTMLButtonElement>('app-dialog-toasts button.close')!;
    close.focus();
    close.click();

    expect(document.activeElement).toBe(page.querySelector('.modal'));
    page.remove();
  });

  it('does not let a message vanish while it has the focus', () => {
    vi.useFakeTimers();
    const toasts = TestBed.inject(ToastService);
    const id = toasts.show('saved');
    toasts.hold(id);
    vi.advanceTimersByTime(60_000);
    expect(toasts.toasts().length).toBe(1);

    toasts.release(id);
    vi.advanceTimersByTime(4000);
    expect(toasts.toasts().length).toBe(0);
  });
});
