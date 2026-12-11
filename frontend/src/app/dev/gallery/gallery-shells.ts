import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Logo } from '../../shared/ui/logo';
import { HeaderNav } from '../../shared/ui/navigation/header-nav';
import { SideRail } from '../../shared/ui/navigation/side-rail';
import { TabBar } from '../../shared/ui/navigation/tab-bar';
import { ADMIN_NAV, ADMIN_TABS, STORE_NAV } from './fixtures';

@Component({
  selector: 'app-gallery-shells',
  imports: [TranslatePipe, Logo, HeaderNav, SideRail, TabBar],
  template: `
    <section aria-labelledby="g-shells">
      <h2 id="g-shells">{{ 'gallery.section.shells' | translate }}</h2>
      <p>{{ 'gallery.shell.note' | translate }}</p>

      <h3>{{ 'gallery.shell.store' | translate }}</h3>
      <div class="frame" data-testid="store-shell-demo">
        <div class="bar">
          <app-logo />
          <app-header-nav
            label="gallery.shell.header"
            [embedded]="true"
            [items]="store"
            [current]="shopPage()"
            (picked)="shopPage.set($event.id)"
          />
        </div>
        <app-tab-bar
          label="gallery.shell.tabs"
          [embedded]="true"
          [items]="store"
          [current]="shopPage()"
          (picked)="shopPage.set($event.id)"
        />
      </div>

      <h3>{{ 'gallery.shell.admin' | translate }}</h3>
      <div class="frame admin" data-testid="admin-shell-demo">
        <app-side-rail
          label="gallery.shell.rail"
          [embedded]="true"
          [items]="admin"
          [current]="adminPage()"
          (picked)="adminPage.set($event.id)"
        />
        <app-tab-bar
          label="gallery.shell.adminTabs"
          [embedded]="true"
          [items]="adminTabs"
          [current]="adminPage()"
          (picked)="adminPage.set($event.id)"
        />
      </div>
    </section>
  `,
  styleUrl: './gallery.scss',
  styles: `
    .frame {
      overflow: hidden;
      border: 1px solid var(--line);
      border-radius: var(--r-l);
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-4);
      padding: var(--space-3) var(--space-4);
    }
    .admin {
      display: grid;
      grid-template-columns: minmax(0, 15rem) minmax(0, 1fr);
      align-items: end;
    }
    @media (max-width: 39.99em) {
      .admin {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryShells {
  protected readonly store = STORE_NAV;
  protected readonly admin = ADMIN_NAV;
  protected readonly adminTabs = ADMIN_TABS;
  protected readonly shopPage = signal('shop');
  protected readonly adminPage = signal('dashboard');
}
