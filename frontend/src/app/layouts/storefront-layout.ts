import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../core/auth/auth.service';
import { LanguageMenu } from '../shared/ui/language-menu';
import { Logo } from '../shared/ui/logo';
import { HeaderNav } from '../shared/ui/navigation/header-nav';
import { TabBar } from '../shared/ui/navigation/tab-bar';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { accountEntry, storeEntries } from './navigation';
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

  protected readonly headerItems = computed(() => storeEntries(this.auth.isAdmin()));
  protected readonly tabItems = computed(() => [
    ...storeEntries(this.auth.isAdmin()),
    accountEntry(this.auth.signedIn()),
  ]);
}
