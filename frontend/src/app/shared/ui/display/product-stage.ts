import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { pictureSet } from '../../../core/catalog/media';

export type Backdrop = 'sun' | 'sky' | 'sage' | 'rose' | 'stone' | 'blue';

/** A product lit like an object in a studio: a coloured wall, a floor and the "tessel" corners. */
@Component({
  selector: 'app-product-stage',
  template: `
    @if (image(); as source) {
      <!-- The sizes come before the address, so that the browser chooses before it asks. -->
      <img
        [attr.sizes]="set() ? sizes() : null"
        [attr.srcset]="set()"
        [attr.width]="width()"
        [attr.height]="height()"
        [src]="source"
        [alt]="alt()"
        [attr.loading]="eager() ? 'eager' : 'lazy'"
        decoding="async"
        draggable="false"
      />
    }
    <ng-content />
  `,
  styles: `
    :host {
      --a: var(--bd-stone-a);
      --b: var(--bd-stone-b);
      position: relative;
      display: grid;
      grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      place-items: center;
      overflow: hidden;
      isolation: isolate;
      color: var(--ink);
      background:
        radial-gradient(75% 55% at 38% 34%, var(--pool), transparent 70%),
        linear-gradient(var(--a) 0 69%, var(--b) 69.2% 100%);
      border-radius: var(--r-s);
      border-start-start-radius: var(--r-l);
      border-end-end-radius: var(--r-l);
    }
    :host([data-backdrop='sun']) {
      --a: var(--bd-sun-a);
      --b: var(--bd-sun-b);
    }
    :host([data-backdrop='sky']) {
      --a: var(--bd-sky-a);
      --b: var(--bd-sky-b);
    }
    :host([data-backdrop='sage']) {
      --a: var(--bd-sage-a);
      --b: var(--bd-sage-b);
    }
    :host([data-backdrop='rose']) {
      --a: var(--bd-rose-a);
      --b: var(--bd-rose-b);
    }
    :host([data-backdrop='blue']) {
      --a: var(--bd-blue-a);
      --b: var(--bd-blue-b);
      color: #fff;
    }
    img {
      width: var(--fit, 90%);
      height: 100%;
      object-fit: contain;
    }
  `,
  host: { '[attr.data-backdrop]': 'backdrop()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductStage {
  readonly backdrop = input<Backdrop>('stone');
  readonly image = input<string | null>(null);
  /** Describes the picture. Leave empty when the name is written next to it. */
  readonly alt = input('');
  /** For a picture that is on screen as soon as the page is. */
  readonly eager = input(false);
  /** The stored picture, when known. */
  readonly width = input<number | null>(null);
  readonly height = input<number | null>(null);
  /** How wide the picture is drawn, as in the `sizes` attribute. */
  readonly sizes = input('100vw');

  protected readonly set = computed(() => {
    const source = this.image();
    return source ? pictureSet(source, this.width()) : null;
  });
}
