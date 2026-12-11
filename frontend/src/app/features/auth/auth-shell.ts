import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** The approved authentication layout (PG-S08): the studio picture beside, or above, the form. */
@Component({
  selector: 'app-auth-shell',
  imports: [TranslatePipe],
  template: `
    <div class="auth">
      <div class="stage stage-sun tessel auth-art">
        <img
          src="images/auth-hero.webp"
          width="900"
          height="660"
          fetchpriority="high"
          [alt]="'auth.art' | translate"
        />
      </div>
      <div class="auth-box"><ng-content /></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {}
