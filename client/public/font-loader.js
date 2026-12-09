// Load the Bengali font stylesheet without blocking the first page paint.
const fontStylesheet = document.getElementById('google-bengali-fonts');
if (fontStylesheet) {
  const enableFontStylesheet = () => { fontStylesheet.media = 'all'; };
  if (fontStylesheet.sheet) enableFontStylesheet();
  else fontStylesheet.addEventListener('load', enableFontStylesheet, { once: true });
  window.setTimeout(enableFontStylesheet, 1500);
}
