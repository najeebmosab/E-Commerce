import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { testProviders } from '../../../../testing/providers';
import { ToastService } from '../../../core/notifications/toast.service';
import { AdjustStockDialog, signedNumber } from './adjust-stock-dialog';

const ADDRESS = '/api/v1/admin/inventory/7/adjustments';
const row = {
  variantId: 7,
  productName: 'Dome lamp',
  options: 'Rust / Small',
  sku: 'LMP-1',
  quantity: 5,
  isLowStock: true,
  isActive: true,
};

describe('signed number', () => {
  it.each([
    ['+10', 10],
    ['-3', -3],
    ['−3', -3],
    [' 4 ', 4],
  ])('reads %s', (text, value) => expect(signedNumber(text)).toBe(value));

  it.each(['', '+', '1.5', '1e3', 'ten', '--2'])('refuses "%s"', (text) =>
    expect(signedNumber(text)).toBeNull(),
  );
});

describe('adjust stock dialog', () => {
  const modal = { close: vi.fn(), dismiss: vi.fn() };

  async function render() {
    modal.close.mockReset();
    TestBed.configureTestingModule({
      providers: [...testProviders, { provide: NgbActiveModal, useValue: modal }],
    });
    const fixture = TestBed.createComponent(AdjustStockDialog);
    fixture.componentInstance.start(row);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const type = async (selector: string, value: string) => {
      const control = element.querySelector<HTMLInputElement>(selector)!;
      control.value = value;
      control.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const submit = async () => {
      element.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    const text = (testId: string) =>
      element.querySelector(`[data-testid=${testId}]`)!.textContent!.trim();
    const save = () => element.querySelector<HTMLButtonElement>('[data-testid=save-adjustment]')!;
    return { fixture, element, type, submit, text, save };
  }

  const http = () => TestBed.inject(HttpTestingController);

  it('previews the new quantity from the signed change', async () => {
    const { type, text } = await render();
    expect([text('current-quantity'), text('new-quantity')]).toEqual(['5', '5']);

    await type('#adjust-change', '+10');
    expect(text('new-quantity')).toBe('15');

    await type('#adjust-change', '-3');
    expect(text('new-quantity')).toBe('2');
  });

  it('steps the same change up and down, never below the stock there is', async () => {
    const { fixture, element, text } = await render();
    const step = async (direction: string) => {
      element.querySelector<HTMLButtonElement>(`[data-step=${direction}]`)!.click();
      await fixture.whenStable();
    };

    await step('up');
    expect(element.querySelector<HTMLInputElement>('#adjust-change')!.value).toBe('+1');
    await step('down');
    await step('down');
    expect(element.querySelector<HTMLInputElement>('#adjust-change')!.value).toBe('-1');
    expect(text('new-quantity')).toBe('4');
    for (let i = 0; i < 6; i++) {
      await step('down');
    }
    expect(text('new-quantity')).toBe('0');
  });

  it.each([
    ['', 'Counted', 'required'],
    ['0', 'Counted', 'signed_number'],
    ['-6', 'Counted', 'below_zero'],
    ['+1', '   ', 'required'],
  ])('sends nothing for change "%s" and reason "%s"', async (change, note, code) => {
    const { element, type, submit } = await render();

    await type('#adjust-change', change);
    await type('#adjust-note', note);
    await submit();

    http().expectNone(ADDRESS);
    expect(element.textContent).toContain(`common.field.${code}`);
  });

  it('sends the change once however often it is submitted, and retries with the same key', async () => {
    const { element, type, submit, save } = await render();
    await type('#adjust-change', '-2');
    await type('#adjust-note', '  Broken  ');
    await submit();
    await submit();

    const first = http().expectOne(ADDRESS);
    const sent = first.request.body as { clientRequestId: string };
    expect(first.request.body).toEqual({
      quantityChange: -2,
      note: 'Broken',
      clientRequestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(save().disabled).toBe(true);
    first.error(new ProgressEvent('error'));
    TestBed.tick();
    expect(element.textContent).toContain('admin.failure.network_error');

    await submit();
    const again = http().expectOne(ADDRESS);
    expect((again.request.body as typeof sent).clientRequestId).toBe(sent.clientRequestId);
    again.flush({ quantityChange: -2, note: 'Broken', quantityAfter: 3 });
    expect(modal.close).toHaveBeenCalledOnce();
    expect(
      TestBed.inject(ToastService)
        .toasts()
        .map((t) => t.message),
    ).toContain('admin.inventory.saved');
  });

  it('does not call a changed entry saved when the first attempt turns out to have been', async () => {
    const { fixture, element, type, submit, save } = await render();
    await type('#adjust-change', '+1');
    await type('#adjust-note', 'Found one');
    await submit();
    http().expectOne(ADDRESS).error(new ProgressEvent('error'));

    await type('#adjust-change', '+2');
    await submit();
    http()
      .expectOne(ADDRESS)
      .flush({ code: 'idempotency_key_reused' }, { status: 422, statusText: 'Unprocessable' });
    await fixture.whenStable();

    expect(modal.close).not.toHaveBeenCalled();
    expect(element.textContent).toContain('admin.inventory.earlierSaved');
    expect(save().disabled).toBe(true);
  });

  it('shows the stock there is now when the server refuses to go below zero', async () => {
    const { fixture, element, type, submit, text } = await render();
    await type('#adjust-change', '-4');
    await type('#adjust-note', 'Damaged');
    await submit();

    http()
      .expectOne(ADDRESS)
      .flush({ code: 'insufficient_stock' }, { status: 409, statusText: 'Conflict' });
    http()
      .expectOne((r) => r.url.endsWith('/7/movements'))
      .flush({ items: [{ quantityAfter: 1 }] });
    await fixture.whenStable();

    expect(element.textContent).toContain('admin.inventory.insufficient');
    expect(text('current-quantity')).toBe('1');
    expect(element.textContent).toContain('common.field.below_zero');
  });
});
