// Sets the theme before first paint so the page never flashes the wrong colours.
// Loaded as a blocking script from the root layout. Keep it tiny and free of dependencies.
// The storage key and values must match lib/theme.ts.
(function () {
  // Dark is the default. Only a saved choice of light, or of system with a light system, differs.
  var theme = 'dark';
  try {
    var stored = localStorage.getItem('lodemap-theme');
    if (stored === 'light') theme = 'light';
    if (stored === 'system' && !window.matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'light';
    }
  } catch {
    theme = 'dark';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
// Transitions stay off until the page has loaded, so the first paint never fades from the wrong
// theme. After that, `html[data-motion]` lets the transition rules in globals.css apply.
window.addEventListener('load', function () {
  window.requestAnimationFrame(function () {
    document.documentElement.setAttribute('data-motion', 'on');
  });
});
