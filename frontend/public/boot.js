// Runs before the first paint so that a saved language or theme does not flash.
// A separate file because the content security policy forbids inline scripts.
(function () {
  var root = document.documentElement;
  var lang = 'en';
  var theme = null;
  try {
    var savedLang = localStorage.getItem('lang');
    if (savedLang === 'ar' || savedLang === 'he') lang = savedLang;
    var savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light' || savedTheme === 'dark') theme = savedTheme;
  } catch (e) {
    // Storage can be blocked; the defaults apply.
  }
  if (!theme) theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  var dir = lang === 'en' ? 'ltr' : 'rtl';
  root.lang = lang;
  root.dir = dir;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-bs-theme', theme);
  document.getElementById('bootstrap-css').href = 'vendor/bootstrap-' + dir + '.css';

  // The picture on the home page and the account pages is their largest paint, and would otherwise be asked for only
  // after the application has started. Only those pages (the home page is the root path), so that no other page downloads it early.
  if (/^\/(sign-in|register|forgot-password|reset-password)?$/.test(location.pathname)) {
    var picture = document.createElement('link');
    picture.rel = 'preload';
    picture.as = 'image';
    picture.href = 'images/auth-hero.webp';
    picture.setAttribute('fetchpriority', 'high');
    document.head.appendChild(picture);
  }
})();
