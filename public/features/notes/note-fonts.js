/* The typefaces a note can use, shared by Spacebar and the page behind a share link.
   NoteFonts.list, .of(id) -> font (Inter when it isn't one), .load(font) -> Promise, .css() -> the rules for text that has a font of its own */
(function () {
  "use strict";
  /* the note's typeface: its own list, loaded from Google Fonts when picked, never taken from the site theme.
     Every stack falls back to Noto Sans Khmer, whose files only download when Khmer text shows up. */
  var KHM = "'Noto Sans Khmer'";
  var F_END = { Sans: "sans-serif", Serif: "Georgia,serif", Mono: "ui-monospace,monospace", Handwriting: "cursive", Display: "sans-serif", Khmer: "sans-serif" };
  function F(v, l, g, css, hint) { return { v: v, l: l, g: g, css: css, stack: "'" + l + "'," + (g === "Khmer" ? "" : KHM + ",") + F_END[g], hint: hint }; }
  var FONTS = [
    { v: "inter", l: "Inter", g: "Sans", css: "Inter:ital,wght@0,400;0,600;0,800;1,400", stack: "'Inter'," + KHM + ",system-ui,sans-serif", hint: "Clean and modern" },
    { v: "atkinson", l: "Atkinson Hyperlegible", g: "Sans", css: "Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400", stack: "'Atkinson Hyperlegible'," + KHM + ",sans-serif", hint: "Designed to be easy to read" },
    { v: "lexend", l: "Lexend", g: "Sans", css: "Lexend:wght@400;600;800", stack: "'Lexend'," + KHM + ",sans-serif", hint: "Wide and calm, easy on tired eyes" },
    { v: "nunito", l: "Nunito", g: "Sans", css: "Nunito:ital,wght@0,400;0,700;0,800;1,400", stack: "'Nunito'," + KHM + ",sans-serif", hint: "Soft and rounded" },
    F("roboto", "Roboto", "Sans", "Roboto:ital,wght@0,400;0,700;1,400", "Familiar, from Android"),
    F("open-sans", "Open Sans", "Sans", "Open+Sans:ital,wght@0,400;0,700;1,400", "Open and friendly"),
    F("lato", "Lato", "Sans", "Lato:ital,wght@0,400;0,700;1,400", "Warm and tidy"),
    F("sora", "Sora", "Sans", "Sora:wght@400;700", "Wide and modern"),
    F("poppins", "Poppins", "Sans", "Poppins:ital,wght@0,400;0,700;1,400", "Round and geometric"),
    F("montserrat", "Montserrat", "Sans", "Montserrat:ital,wght@0,400;0,700;1,400", "Wide, good for titles"),
    F("work-sans", "Work Sans", "Sans", "Work+Sans:ital,wght@0,400;0,700;1,400", "Made for screens"),
    F("dm-sans", "DM Sans", "Sans", "DM+Sans:ital,wght@0,400;0,700;1,400", "Simple and geometric"),
    F("figtree", "Figtree", "Sans", "Figtree:ital,wght@0,400;0,700;1,400", "Clean but friendly"),
    F("manrope", "Manrope", "Sans", "Manrope:wght@400;700", "Modern and even"),
    F("jakarta", "Plus Jakarta Sans", "Sans", "Plus+Jakarta+Sans:ital,wght@0,400;0,700;1,400", "Fresh and modern"),
    F("rubik", "Rubik", "Sans", "Rubik:ital,wght@0,400;0,700;1,400", "Soft corners"),
    F("outfit", "Outfit", "Sans", "Outfit:wght@400;700", "Neat circles"),
    F("raleway", "Raleway", "Sans", "Raleway:ital,wght@0,400;0,700;1,400", "Thin and stylish"),
    F("noto-sans", "Noto Sans", "Sans", "Noto+Sans:ital,wght@0,400;0,700;1,400", "Covers almost every language"),
    F("plex-sans", "IBM Plex Sans", "Sans", "IBM+Plex+Sans:ital,wght@0,400;0,700;1,400", "Technical and clear"),
    F("quicksand", "Quicksand", "Sans", "Quicksand:wght@400;700", "Very round"),
    F("mulish", "Mulish", "Sans", "Mulish:ital,wght@0,400;0,700;1,400", "Minimal"),
    F("urbanist", "Urbanist", "Sans", "Urbanist:ital,wght@0,400;0,700;1,400", "Light and modern"),
    F("space-grotesk", "Space Grotesk", "Sans", "Space+Grotesk:wght@400;700", "A bit quirky"),
    F("barlow", "Barlow", "Sans", "Barlow:ital,wght@0,400;0,700;1,400", "Slightly narrow, fits more"),
    F("ubuntu", "Ubuntu", "Sans", "Ubuntu:ital,wght@0,400;0,700;1,400", "Distinct curves"),
    F("fira-sans", "Fira Sans", "Sans", "Fira+Sans:ital,wght@0,400;0,700;1,400", "Clear at small sizes"),
    F("karla", "Karla", "Sans", "Karla:ital,wght@0,400;0,700;1,400", "Compact"),
    { v: "source-serif", l: "Source Serif", g: "Serif", css: "Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,700;1,8..60,400", stack: "'Source Serif 4'," + KHM + ",Georgia,serif", hint: "Like a printed book" },
    { v: "lora", l: "Lora", g: "Serif", css: "Lora:ital,wght@0,400;0,700;1,400", stack: "'Lora'," + KHM + ",Georgia,serif", hint: "Elegant, for long reading" },
    { v: "merriweather", l: "Merriweather", g: "Serif", css: "Merriweather:ital,wght@0,400;0,700;1,400", stack: "'Merriweather'," + KHM + ",Georgia,serif", hint: "Sturdy and clear on screens" },
    F("playfair", "Playfair Display", "Serif", "Playfair+Display:ital,wght@0,400;0,700;1,400", "High contrast, for titles"),
    F("garamond", "EB Garamond", "Serif", "EB+Garamond:ital,wght@0,400;0,700;1,400", "A classic book face"),
    F("baskerville", "Libre Baskerville", "Serif", "Libre+Baskerville:ital,wght@0,400;0,700;1,400", "Traditional"),
    F("crimson", "Crimson Pro", "Serif", "Crimson+Pro:ital,wght@0,400;0,700;1,400", "Like an old textbook"),
    F("pt-serif", "PT Serif", "Serif", "PT+Serif:ital,wght@0,400;0,700;1,400", "Plain and solid"),
    F("noto-serif", "Noto Serif", "Serif", "Noto+Serif:ital,wght@0,400;0,700;1,400", "Covers many languages"),
    F("bitter", "Bitter", "Serif", "Bitter:ital,wght@0,400;0,700;1,400", "Thick feet, easy on screens"),
    F("cormorant", "Cormorant Garamond", "Serif", "Cormorant+Garamond:ital,wght@0,400;0,700;1,400", "Delicate"),
    F("spectral", "Spectral", "Serif", "Spectral:ital,wght@0,400;0,700;1,400", "For long documents"),
    F("literata", "Literata", "Serif", "Literata:ital,wght@0,400;0,700;1,400", "Made for e-books"),
    F("marcellus", "Marcellus", "Serif", "Marcellus", "Carved in stone"),
    F("newsreader", "Newsreader", "Serif", "Newsreader:ital,wght@0,400;0,700;1,400", "Like a newspaper"),
    F("roboto-slab", "Roboto Slab", "Serif", "Roboto+Slab:wght@400;700", "Square feet"),
    F("zilla", "Zilla Slab", "Serif", "Zilla+Slab:ital,wght@0,400;0,700;1,400", "Sturdy"),
    { v: "jetbrains", l: "JetBrains Mono", g: "Mono", css: "JetBrains+Mono:ital,wght@0,400;0,700;1,400", stack: "'JetBrains Mono'," + KHM + ",ui-monospace,monospace", hint: "Every letter the same width" },
    F("fira-code", "Fira Code", "Mono", "Fira+Code:wght@400;700", "For code, with joined arrows"),
    F("source-code", "Source Code Pro", "Mono", "Source+Code+Pro:ital,wght@0,400;0,700;1,400", "Clear code"),
    F("plex-mono", "IBM Plex Mono", "Mono", "IBM+Plex+Mono:ital,wght@0,400;0,700;1,400", "Typewriter feel"),
    F("space-mono", "Space Mono", "Mono", "Space+Mono:ital,wght@0,400;0,700;1,400", "Retro"),
    F("roboto-mono", "Roboto Mono", "Mono", "Roboto+Mono:ital,wght@0,400;0,700;1,400", "Neutral"),
    F("inconsolata", "Inconsolata", "Mono", "Inconsolata:wght@400;700", "Narrow code"),
    F("courier-prime", "Courier Prime", "Mono", "Courier+Prime:ital,wght@0,400;0,700;1,400", "A film script"),
    { v: "patrick", l: "Patrick Hand", g: "Handwriting", css: "Patrick+Hand", stack: "'Patrick Hand'," + KHM + ",cursive", hint: "Neat handwriting" },
    { v: "kalam", l: "Kalam", g: "Handwriting", css: "Kalam:wght@400;700", stack: "'Kalam'," + KHM + ",cursive", hint: "Casual handwriting" },
    F("caveat", "Caveat", "Handwriting", "Caveat:wght@400;700", "Quick notes"),
    F("shadows", "Shadows Into Light", "Handwriting", "Shadows+Into+Light", "Loose and light"),
    F("indie", "Indie Flower", "Handwriting", "Indie+Flower", "Playful"),
    F("architects", "Architects Daughter", "Handwriting", "Architects+Daughter", "Like plans on paper"),
    F("gochi", "Gochi Hand", "Handwriting", "Gochi+Hand", "A marker"),
    F("handlee", "Handlee", "Handwriting", "Handlee", "Neat and round"),
    F("dancing", "Dancing Script", "Handwriting", "Dancing+Script:wght@400;700", "Bouncy script"),
    F("satisfy", "Satisfy", "Handwriting", "Satisfy", "Brush script"),
    F("great-vibes", "Great Vibes", "Handwriting", "Great+Vibes", "Formal script"),
    F("marker", "Permanent Marker", "Handwriting", "Permanent+Marker", "Thick marker"),
    F("bebas", "Bebas Neue", "Display", "Bebas+Neue", "Tall capitals"),
    F("anton", "Anton", "Display", "Anton", "Heavy poster"),
    F("oswald", "Oswald", "Display", "Oswald:wght@400;700", "Narrow and strong"),
    F("archivo-black", "Archivo Black", "Display", "Archivo+Black", "Very bold"),
    F("fredoka", "Fredoka", "Display", "Fredoka:wght@400;700", "Bubbly"),
    F("comfortaa", "Comfortaa", "Display", "Comfortaa:wght@400;700", "Round and wide"),
    F("lobster", "Lobster", "Display", "Lobster", "Bold script"),
    F("righteous", "Righteous", "Display", "Righteous", "Seventies"),
    F("abril", "Abril Fatface", "Display", "Abril+Fatface", "Elegant and heavy"),
    { v: "kantumruy", l: "Kantumruy Pro", g: "Khmer", css: "Kantumruy+Pro:ital,wght@0,400;0,600;0,700;1,400", stack: "'Kantumruy Pro'," + KHM + ",sans-serif", hint: "Made for Khmer and English together" },
    F("noto-khmer", "Noto Sans Khmer", "Khmer", "Noto+Sans+Khmer:wght@400;700", "អក្សរ clean and modern"),
    F("noto-serif-khmer", "Noto Serif Khmer", "Khmer", "Noto+Serif+Khmer:wght@400;700", "អក្សរ like print"),
    F("battambang", "Battambang", "Khmer", "Battambang:wght@400;700", "អក្សរ everyday text"),
    F("siemreap", "Siemreap", "Khmer", "Siemreap", "អក្សរ easy to read"),
    F("hanuman", "Hanuman", "Khmer", "Hanuman:wght@400;700", "អក្សរ traditional text"),
    F("suwannaphum", "Suwannaphum", "Khmer", "Suwannaphum:wght@400;700", "អក្សរ round"),
    F("koulen", "Koulen", "Khmer", "Koulen", "អក្សរ bold titles"),
    F("moul", "Moul", "Khmer", "Moul", "អក្សរ formal titles"),
    F("bokor", "Bokor", "Khmer", "Bokor", "អក្សរ shop signs"),
    F("dangrek", "Dangrek", "Khmer", "Dangrek", "អក្សរ thick strokes")
  ];
  var OLD_FONT = { sans: "inter", serif: "source-serif", mono: "jetbrains" };
  var fontLinks = {};
  function fontOf(v) { v = OLD_FONT[v] || v; for (var i = 0; i < FONTS.length; i++) if (FONTS[i].v === v) return FONTS[i]; return FONTS[0]; }
  function loadFont(f) {
    if (!f) return Promise.resolve(); if (fontLinks[f.v]) return fontLinks[f.v];
    var l = document.createElement("link"); l.rel = "stylesheet"; fontLinks[f.v] = new Promise(function (ok) { l.onload = l.onerror = ok; setTimeout(ok, 6000); });
    l.href = "https://fonts.googleapis.com/css2?family=" + f.css + "&display=swap";
    document.head.appendChild(l); return fontLinks[f.v];
  }
  function css() { return FONTS.map(function (f) { return '.ed [data-font="' + f.v + '"]{font-family:' + f.stack + "}"; }).join(""); }
  window.NoteFonts = { list: FONTS, of: fontOf, load: loadFont, css: css };
})();
