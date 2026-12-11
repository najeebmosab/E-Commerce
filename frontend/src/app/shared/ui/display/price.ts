import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormatService } from '../../../core/i18n/format.service';

/** An amount in shekels. It reads left to right inside Arabic and Hebrew text too. */
@Component({
  selector: 'app-price',
  template: `<bdi dir="ltr" class="money">{{ format.money(amount()) }}</bdi>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Price {
  readonly amount = input.required<number>();
  protected readonly format = inject(FormatService);
}
