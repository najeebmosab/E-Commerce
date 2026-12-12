import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { testProviders } from '../../../../testing/providers';
import { RouteFocus } from '../../../core/navigation/route-focus';
import { accountEntry, storeEntries } from '../../../layouts/navigation';
import { HeaderNav } from './header-nav';
import { NavItem } from './nav-item';
import { SideRail } from './side-rail';
import { TabBar } from './tab-bar';

const ITEMS: NavItem[] = [
  { id: 'home', label: 'n.home', icon: 'bi-house', link: '/', exact: true },
  { id: 'orders', label: 'n.orders', icon: 'bi-receipt', link: '/orders' },
  { id: 'more', label: 'n.more', icon: 'bi-three-dots', badge: 2 },
];

@Component({ template: '<main id="main"><h1>Orders</h1></main>' })
class OrdersPage {}
@Component({ template: '<main id="main"><h1>Home</h1></main>' })
class HomePage {}

describe('navigation', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        ...testProviders,
        provideRouter([
          { path: '', component: HomePage },
          { path: 'orders', component: OrdersPage },
        ]),
      ],
    }),
  );

  it.each([
    ['tab bar', TabBar],
    ['side rail', SideRail],
    ['header', HeaderNav],
  ])('the %s is a named navigation that marks the current page', async (_, type) => {
    await RouterTestingHarness.create('/orders');
    const fixture = TestBed.createComponent(type as typeof TabBar);
    fixture.componentRef.setInput('label', 'n.label');
    fixture.componentRef.setInput('items', ITEMS);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((item) => picked.push(item.id));
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('nav')?.getAttribute('aria-label')).toBe('n.label');
    const current = element.querySelectorAll('[aria-current=page]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toContain('n.orders');
    // An entry without a link is a button that reports itself.
    element.querySelector('button')!.click();
    expect(picked).toEqual(['more']);
  });

  it('lists only pages that exist, and administration only for administrators', () => {
    expect(storeEntries(false).map((e) => e.link)).toEqual(['/', '/products']);
    expect(storeEntries(true).map((e) => e.link)).toEqual(['/', '/products', '/admin']);
    expect(accountEntry(false).link).toBe('/sign-in');
    expect(accountEntry(true).link).toBe('/profile');
  });

  it('moves focus to the heading after moving to another page, but not on the first one', async () => {
    const harness = await RouterTestingHarness.create();
    TestBed.inject(RouteFocus).start();
    document.body.append(harness.fixture.nativeElement);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(document.body);

    await router.navigateByUrl('/orders');
    await harness.fixture.whenStable();
    expect(document.activeElement?.textContent).toBe('Orders');

    // Only the query changed: the focus stays where the visitor put it.
    (document.activeElement as HTMLElement).blur();
    await router.navigateByUrl('/orders?page=2');
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
    harness.fixture.nativeElement.remove();
  });
});
