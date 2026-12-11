import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RouteFocus } from './core/navigation/route-focus';
import { ThemeService } from './core/theme/theme.service';
import { ToastOutlet } from './shared/ui/feedback/toast-outlet';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastOutlet],
  template: '<router-outlet /><app-toast-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    // Created here so that the theme applies on every page.
    inject(ThemeService);
    inject(RouteFocus).start();
  }
}
