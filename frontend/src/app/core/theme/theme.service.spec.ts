import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => localStorage.clear());

  const attributes = () => [
    document.documentElement.getAttribute('data-theme'),
    document.documentElement.getAttribute('data-bs-theme'),
  ];

  it('starts light when nothing is saved and the system does not ask for dark', () => {
    const service = TestBed.inject(ThemeService);

    expect(service.current()).toBe('light');
    expect(attributes()).toEqual(['light', 'light']);
  });

  it('toggles both theme attributes and saves the choice', () => {
    const service = TestBed.inject(ThemeService);

    service.toggle();

    expect(service.current()).toBe('dark');
    expect(attributes()).toEqual(['dark', 'dark']);
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('restores the saved theme', () => {
    localStorage.setItem('theme', 'dark');

    expect(TestBed.inject(ThemeService).current()).toBe('dark');
  });
});
