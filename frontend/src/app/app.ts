import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LanguageService } from './core/i18n/language.service';
import { RouteFocus } from './core/navigation/route-focus';
import { ThemeService } from './core/theme/theme.service';
import { TextsUnavailable } from './shared/ui/feedback/texts-unavailable';
import { ToastOutlet } from './shared/ui/feedback/toast-outlet';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TextsUnavailable, ToastOutlet],
  template: `
    @if (language.unavailable()) {
      <main>
        <app-texts-unavailable [language]="language.current().code" (retry)="reload()" />
      </main>
    } @else {
      <router-outlet />
      <app-toast-outlet />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly language = inject(LanguageService);
  private readonly window = inject(DOCUMENT).defaultView;

  constructor() {
    // Created here so that the theme applies on every page.
    inject(ThemeService);
    inject(RouteFocus).start();
  }

  protected reload(): void {
    this.window?.location.reload();
  }
}
