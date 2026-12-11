import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { testProviders } from '../../../../testing/providers';
import { ToastService } from '../../../core/notifications/toast.service';
import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';
import { Loading } from './loading';
import { Notice, Tone } from './notice';
import { ResourceState } from './resource-state';
import { ResultScreen } from './result-screen';
import { Skeleton, SkeletonKind } from './skeleton';
import { ToastOutlet } from './toast-outlet';

@Component({
  imports: [ResourceState],
  template: `
    <app-resource-state
      [loading]="loading()"
      [failed]="failed()"
      [empty]="empty()"
      (retry)="retries = retries + 1"
    >
      <p class="content">content</p>
      <button type="button" emptyAction>add one</button>
    </app-resource-state>
  `,
})
class ResourceHost {
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly empty = signal(false);
  retries = 0;
}

describe('feedback components', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [...testProviders] }));

  async function render<T>(type: new () => T, inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(type);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it.each<[Tone, string]>([
    ['ok', 'status'],
    ['info', 'status'],
    ['warn', 'status'],
    ['danger', 'alert'],
  ])('a %s notice has the role "%s" and says its tone in words', async (kind, role) => {
    const { element } = await render(Notice, { kind, heading: 'some.title' });

    expect(element.getAttribute('role')).toBe(role);
    expect(element.classList).toContain(kind);
    expect(element.textContent).toContain(`common.ui.tone.${kind}`);
    expect(element.querySelector('b')?.textContent).toBe('some.title');
    expect(element.querySelector('i')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('an empty state has a heading and hides its icon from screen readers', async () => {
    const { element } = await render(EmptyState, { heading: 'list.empty', text: 'list.hint' });

    expect(element.querySelector('h2')?.textContent).toBe('list.empty');
    expect(element.querySelector('p')?.textContent).toBe('list.hint');
    expect(element.querySelector('.sign')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('an error state is announced, shows the reference and asks to retry', async () => {
    const { fixture, element } = await render(ErrorState, { reference: 'abc-123' });
    let retries = 0;
    fixture.componentInstance.retry.subscribe(() => retries++);

    element.querySelector('button')!.click();

    expect(element.getAttribute('role')).toBe('alert');
    expect(element.textContent).toContain('abc-123');
    expect(retries).toBe(1);
  });

  it('the loading indicator is a status with words', async () => {
    const { element } = await render(Loading);

    expect(element.getAttribute('role')).toBe('status');
    expect(element.textContent).toContain('common.ui.loading');
  });

  it.each<SkeletonKind>(['grid', 'list', 'detail', 'form', 'dashboard'])(
    'the %s skeleton is busy, reads only "loading" and hides the outline',
    async (kind) => {
      const { element } = await render(Skeleton, { kind });

      expect(element.getAttribute('aria-busy')).toBe('true');
      expect(element.querySelector('[role=status]')?.textContent).toBe('common.ui.loading');
      expect(element.querySelectorAll('[aria-hidden=true] .bone').length).toBeGreaterThan(3);
    },
  );

  it('a result screen moves focus to its heading', async () => {
    const fixture = TestBed.createComponent(ResultScreen);
    fixture.componentRef.setInput('kind', 'ok');
    fixture.componentRef.setInput('heading', 'done.title');
    fixture.componentRef.setInput('text', 'done.text');
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();

    expect(document.activeElement?.textContent).toBe('done.title');
    fixture.nativeElement.remove();
  });

  it('the resource state picks loading, then error, then empty, then content', async () => {
    const { fixture, element } = await render(ResourceHost);
    const host = fixture.componentInstance;
    const shown = () => element.querySelector('app-resource-state')!.getAttribute('data-state');
    expect(shown()).toBe('content');
    expect(element.querySelector('.content')).not.toBeNull();

    host.empty.set(true);
    await fixture.whenStable();
    expect(shown()).toBe('empty');
    expect(element.querySelector('app-empty-state button')?.textContent).toBe('add one');

    host.failed.set(true);
    await fixture.whenStable();
    expect(shown()).toBe('error');
    element.querySelector<HTMLButtonElement>('app-error-state button')!.click();
    expect(host.retries).toBe(1);

    host.loading.set(true);
    await fixture.whenStable();
    expect(shown()).toBe('loading');
    expect(element.querySelector('app-skeleton')).not.toBeNull();
    expect(element.querySelector('.content')).toBeNull();
  });
});

describe('toasts', () => {
  let toasts: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    toasts = TestBed.inject(ToastService);
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  const messages = () => toasts.toasts().map((t) => t.message);

  it('removes a confirmation after a few seconds but keeps an error', () => {
    toasts.show('saved');
    toasts.show('broken', { kind: 'danger' });

    vi.advanceTimersByTime(60_000);

    expect(messages()).toEqual(['broken']);
  });

  it('does not repeat a message that is already on screen', () => {
    const first = toasts.show('broken', { kind: 'danger' });
    const second = toasts.show('broken', { kind: 'danger' });

    expect(second).toBe(first);
    expect(messages()).toEqual(['broken']);
  });

  it('shows at most three, dropping the oldest', () => {
    ['one', 'two', 'three', 'four'].forEach((m) => toasts.show(m));

    expect(messages()).toEqual(['two', 'three', 'four']);
  });

  it('announces errors at once and the rest politely, and closes on request', async () => {
    vi.useRealTimers();
    const fixture = TestBed.createComponent(ToastOutlet);
    const element = fixture.nativeElement as HTMLElement;
    let undone = 0;
    toasts.show('saved', { action: { label: 'undo', run: () => undone++ } });
    toasts.show('broken', { kind: 'danger', reference: 'trace-9' });
    await fixture.whenStable();

    expect(element.querySelector('[aria-live=polite]')?.textContent).toContain('saved');
    expect(element.querySelector('[aria-live=assertive]')?.textContent).toContain('broken');
    expect(element.querySelector('[aria-live=assertive]')?.textContent).toContain('trace-9');

    element.querySelector<HTMLButtonElement>('.act')!.click();
    await fixture.whenStable();
    expect(undone).toBe(1);

    element.querySelector<HTMLButtonElement>('[aria-label="common.close"]')!.click();
    await fixture.whenStable();
    expect(toasts.toasts()).toHaveLength(0);
  });
});
