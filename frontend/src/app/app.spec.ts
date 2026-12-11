import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testProviders } from '../testing/providers';
import { App } from './app';

describe('App', () => {
  it('starts with a router outlet and applies a theme', async () => {
    localStorage.setItem('theme', 'dark');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [...testProviders, provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    localStorage.clear();
  });
});
