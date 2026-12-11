import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { readPreference, writePreference } from '../storage';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly theme = signal<Theme>(this.initial());

  readonly current = this.theme.asReadonly();

  constructor() {
    this.apply(this.theme());
  }

  toggle(): void {
    this.use(this.theme() === 'dark' ? 'light' : 'dark');
  }

  use(theme: Theme): void {
    writePreference(STORAGE_KEY, theme);
    this.theme.set(theme);
    this.apply(theme);
  }

  /** The saved choice; otherwise what the operating system asks for. */
  private initial(): Theme {
    const saved = readPreference(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    const prefersDark = this.document.defaultView?.matchMedia?.(
      '(prefers-color-scheme: dark)',
    ).matches;
    return prefersDark ? 'dark' : 'light';
  }

  /** `data-theme` drives the design tokens, `data-bs-theme` drives Bootstrap. */
  private apply(theme: Theme): void {
    const root = this.document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-bs-theme', theme);
  }
}
