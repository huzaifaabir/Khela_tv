// Load Bengali font stylesheets without blocking the first page paint.
document.querySelectorAll('#google-bengali-fonts, #kalpurush-fonts').forEach((stylesheet) => {
  const enable = () => { stylesheet.media = 'all'; };
  if (stylesheet.sheet) enable();
  else stylesheet.addEventListener('load', enable, { once: true });
  window.setTimeout(enable, 1500);
});
