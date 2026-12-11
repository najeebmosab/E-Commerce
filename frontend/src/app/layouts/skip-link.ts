import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-skip-link',
  imports: [TranslatePipe],
  // With <base href="/">, a plain "#main" link would navigate to the home page, so focus is moved here.
  template: `
    <a class="skip-link" href="#main" (click)="skip($event)">{{
      'common.skipToContent' | translate
    }}</a>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkipLink {
  protected skip(event: Event): void {
    event.preventDefault();
    const link = event.target as HTMLElement;
    link.ownerDocument.getElementById('main')?.focus();
  }
}
