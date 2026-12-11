import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M2 8a6 6 0 0 1 6-6h3v3a6 6 0 0 1-6 6H2V8ZM13 2h9v9h-9zM2 13h9v9H2zM22 16a6 6 0 0 1-6 6h-3v-3a6 6 0 0 1 6-6h3v3Z"
      />
    </svg>
    <span>Tessel</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 2.75rem;
      font-family: 'Bricolage Grotesque', sans-serif;
      font-weight: 800;
      font-size: 1.375rem;
      letter-spacing: -0.035em !important;
      color: var(--ink);
    }
    svg {
      width: 1.375rem;
      height: 1.375rem;
      fill: var(--logo-mark, var(--brand-text));
    }
  `,
  host: { dir: 'ltr' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logo {}
