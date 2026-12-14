// Sets the theme before first paint so the page never flashes the wrong colours.
// Loaded as a blocking script from the root layout. Keep it tiny and free of dependencies.
// The storage key and values must match lib/theme.ts.
(function () {
  var theme = 'light';
  try {
    var stored = localStorage.getItem('lodemap-theme');
    var systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (stored !== 'light' && systemDark)) theme = 'dark';
  } catch {
    theme = 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
