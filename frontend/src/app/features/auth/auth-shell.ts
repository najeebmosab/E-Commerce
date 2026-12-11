import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** The approved authentication layout (PG-S08): the studio picture beside, or above, the form. */
@Component({
  selector: 'app-auth-shell',
  imports: [TranslatePipe],
  template: `
    <div class="auth">
      <div class="stage stage-sun tessel auth-art">
        <img src="images/auth-hero.png" width="1500" height="1100" [alt]="'auth.art' | translate" />
      </div>
      <div class="auth-box"><ng-content /></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {}
