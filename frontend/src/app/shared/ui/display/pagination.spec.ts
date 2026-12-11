import { TestBed } from '@angular/core/testing';
import { testProviders } from '../../../../testing/providers';
import { Pagination } from './pagination';

describe('pagination past the last page', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('shows the last page when the results shrink under the current one', async () => {
    const fixture = TestBed.createComponent(Pagination);
    fixture.componentRef.setInput('total', 45);
    fixture.componentRef.setInput('page', 3);
    await fixture.whenStable();

    fixture.componentRef.setInput('total', 5);
    await fixture.whenStable();

    expect(fixture.componentInstance.page()).toBe(1);
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    expect([...buttons].map((b) => b.disabled)).toEqual([true, true]);
  });
});
