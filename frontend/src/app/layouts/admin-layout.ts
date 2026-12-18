import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageMenu } from '../shared/ui/language-menu';
import { Logo } from '../shared/ui/logo';
import { NavItem } from '../shared/ui/navigation/nav-item';
import { SideRail } from '../shared/ui/navigation/side-rail';
import { TabBar } from '../shared/ui/navigation/tab-bar';
import { DialogService } from '../shared/ui/overlays/dialog.service';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { ADMIN_MORE_TITLE_ID, AdminMoreMenu } from './admin-more-menu';
import { ADMIN_ENTRIES, MORE_ENTRIES } from './navigation';
import { SkipLink } from './skip-link';

/**
 * The administration area: a side rail from 64em, a tab bar with "More" below it. Who may be here is
 * decided by the route guard and the server, not by this navigation.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    TranslatePipe,
    LanguageMenu,
    Logo,
    ThemeToggle,
    SkipLink,
    SideRail,
    TabBar,
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  private readonly dialogs = inject(DialogService);

  protected readonly entries = ADMIN_ENTRIES;
  // Five tabs fit a phone; the rest are in the More menu.
  protected readonly tabs: readonly NavItem[] = [
    ...ADMIN_ENTRIES.filter((entry) => !MORE_ENTRIES.includes(entry.id)),
    { id: 'more', label: 'admin.nav.more', icon: 'bi-three-dots' },
  ];

  protected openMore(): void {
    this.dialogs.open(AdminMoreMenu, { titleId: ADMIN_MORE_TITLE_ID });
  }
}
