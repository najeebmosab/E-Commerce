import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../core/auth/auth.service';
import { LanguageMenu } from '../shared/ui/language-menu';
import { Logo } from '../shared/ui/logo';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { SkipLink } from './skip-link';

@Component({
  selector: 'app-storefront-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
    LanguageMenu,
    Logo,
    ThemeToggle,
    SkipLink,
  ],
  templateUrl: './storefront-layout.html',
  styleUrl: './storefront-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorefrontLayout {
  protected readonly auth = inject(AuthService);
}
