import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageMenu } from '../shared/ui/language-menu';
import { Logo } from '../shared/ui/logo';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { SkipLink } from './skip-link';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, TranslatePipe, LanguageMenu, Logo, ThemeToggle, SkipLink],
  template: `
    <app-skip-link />
    <header class="header">
      <div class="wrap bar">
        <a
          routerLink="/"
          class="text-decoration-none"
          [attr.aria-label]="'Tessel, ' + ('admin.backToStore' | translate)"
        >
          <app-logo />
        </a>
        <span class="chip chip-brand">{{ 'admin.label' | translate }}</span>
        <div class="tools">
          <app-language-menu />
          <app-theme-toggle />
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1" class="wrap py-4">
      <router-outlet />
    </main>
  `,
  styles: `
    .header {
      border-bottom: 1px solid var(--line);
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 0.5rem;
      min-height: 3.75rem;
    }
    .tools {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.25rem;
      margin-inline-start: auto;
    }
    main {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {}
