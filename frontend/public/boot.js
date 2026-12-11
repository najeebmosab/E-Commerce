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
})();
