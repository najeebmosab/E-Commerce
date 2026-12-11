import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../../core/auth/auth.service';
import { ProductStage } from '../../../shared/ui/display/product-stage';

/**
 * The front page until the catalog exists. It says what the visitor can do today and shows nothing
 * that does not work yet.
 */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink, TranslatePipe, ProductStage],
  template: `
    <section class="hero">
      <div class="copy">
        <h1>{{ 'storefront.home.title' | translate }}</h1>
        <p>{{ 'storefront.home.text' | translate }}</p>
        <div class="actions">
          @if (auth.signedIn()) {
            <a routerLink="/profile" class="btn btn-primary">{{
              'storefront.home.account' | translate
            }}</a>
          } @else {
            <a routerLink="/register" class="btn btn-primary">{{
              'storefront.home.create' | translate
            }}</a>
            <a routerLink="/sign-in" class="btn btn-outline-secondary">{{
              'storefront.nav.signIn' | translate
            }}</a>
          }
        </div>
      </div>
      <app-product-stage backdrop="sun" class="still">
        <img
          src="images/auth-hero.webp"
          width="900"
          height="660"
          fetchpriority="high"
          [alt]="'auth.art' | translate"
        />
      </app-product-stage>
    </section>
  `,
  styleUrl: './home.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
}
