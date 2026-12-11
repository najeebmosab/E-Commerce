import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ProductStage } from '../../shared/ui/display/product-stage';

/** The approved authentication layout (PG-S08): the studio picture beside, or above, the form. */
@Component({
  selector: 'app-auth-shell',
  imports: [TranslatePipe, ProductStage],
  template: `
    <div class="auth">
      <!-- The picture is the largest thing on the page, so it is not loaded lazily. -->
      <app-product-stage backdrop="sun" class="auth-art">
        <img
          src="images/auth-hero.webp"
          width="900"
          height="660"
          fetchpriority="high"
          [alt]="'auth.art' | translate"
        />
      </app-product-stage>
      <div class="auth-box"><ng-content /></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {}
