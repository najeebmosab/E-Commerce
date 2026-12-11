import { landingUrl } from './return-url';

describe('landingUrl', () => {
  it('goes to the home of the role when nothing was requested', () => {
    expect(landingUrl(null, 'Customer')).toBe('/profile');
    expect(landingUrl(null, 'Admin')).toBe('/admin');
  });

  it('returns to the requested page of this application', () => {
    expect(landingUrl('/admin', 'Admin')).toBe('/admin');
    expect(landingUrl('/profile?tab=password', 'Customer')).toBe('/profile?tab=password');
  });

  it.each([
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example',
    '/\t/evil.example',
    'javascript:alert(1)',
    'profile',
  ])('ignores %j, which could leave the application', (url) => {
    expect(landingUrl(url, 'Customer')).toBe('/profile');
  });

  it('does not send a customer into administration, or anyone back to sign-in', () => {
    expect(landingUrl('/admin', 'Customer')).toBe('/profile');
    expect(landingUrl('/admin/products?x=1', 'Customer')).toBe('/profile');
    expect(landingUrl('/sign-in', 'Admin')).toBe('/admin');
  });
});
