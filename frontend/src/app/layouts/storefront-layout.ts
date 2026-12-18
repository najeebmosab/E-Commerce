import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../core/auth/auth.service';
import { CartService } from '../core/cart/cart.service';
import { CatalogApi } from '../core/catalog/catalog.api';
import { LanguageMenu } from '../shared/ui/language-menu';
import { Logo } from '../shared/ui/logo';
import { HeaderNav } from '../shared/ui/navigation/header-nav';
import { TabBar } from '../shared/ui/navigation/tab-bar';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { accountEntry, cartEntry, ordersEntry, storeEntries } from './navigation';
import { SkipLink } from './skip-link';

@Component({
  selector: 'app-storefront-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    TranslatePipe,
    LanguageMenu,
    Logo,
    ThemeToggle,
    SkipLink,
    HeaderNav,
    TabBar,
  ],
  templateUrl: './storefront-layout.html',
  styleUrl: './storefront-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorefrontLayout {
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogApi);
  protected readonly cart = inject(CartService);
  // FR-SET-01: how to reach the store, on every page.
  protected readonly store = rxResource({ stream: () => this.catalog.store() });

  protected readonly headerItems = computed(() => [
    ...storeEntries(this.auth.isAdmin()),
    ...(this.cart.shopper() === 'customer' ? [ordersEntry()] : []),
  ]);
  protected readonly tabItems = computed(() => [
    ...storeEntries(this.auth.isAdmin()),
    ...(this.cart.shopper() === 'customer' ? [ordersEntry()] : []),
    ...(this.cart.shopper() === 'none' ? [] : [cartEntry(this.cart.count())]),
    accountEntry(this.auth.signedIn()),
  ]);
}
