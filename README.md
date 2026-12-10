# 🖍️ Coloring Page Studio — Free Printable Coloring Page Generator

A static, dependency-free web app that generates unique printable coloring book pages in the browser: mandalas, kaleidoscopes, tile patterns, flowers, butterflies, animals, and adventure scenes. Every design is drawn with plain Canvas line art from a seeded random generator — billions of variations, zero backend, zero accounts.

Built with Google AdSense in mind: substantive original content (How-it-works, Why-coloring, FAQ), clear ad separation and labeling, GDPR consent handling, `ads.txt`, `robots.txt`, `sitemap.xml`, and full Privacy Policy / Terms pages.

## Features

- **12 procedural designs** across 4 categories (Mandalas & Patterns, Nature, Animals, Adventure)
- **Endless variations** — deterministic seeded generator; “New variation” and “Surprise me”
- **3 detail levels** (Simple / Medium / Detailed) + adjustable line thickness
- **Print straight from the browser** — renders at 2048×2048 (~300 DPI), formatted for A4/Letter portrait
- **Download as PNG** at print resolution
- **Favorites** saved in `localStorage` (never leaves the device) — build a personal coloring book
- **No accounts, no uploads, family-friendly** — works on desktop, tablet, and phone
- **AdSense-ready**: consent-gated ad loader, labeled responsive ad slots, content-rich pages

## Run it

No build step. Open `index.html` directly in any modern browser, or serve the folder:

```powershell
# Python
python -m http.server 8000
# or Node
npx serve .
```

Then open `http://localhost:8000`. For deployment, upload the whole folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages, or cheap shared hosting).

## Deploying to Vercel

This is a pure static site — there is **no build step**, so nothing needs to be installed or compiled on Vercel. The [`vercel.json`](vercel.json) at the repo root already configures this: it serves the production files with Vercel's static builder and never runs `vite build` or any other command.

If a deploy fails with `Command "vite build" exited with 127`, your Vercel **project settings** are still pointing at the old Vite preset (from before this repo became a static site). Two ways to fix it — the repo config is enough once it's committed:

1. **Commit and redeploy.** Push `vercel.json` and redeploy (`vercel --prod`, or push to the connected Git branch). The file overrides the saved build settings.
2. **Or fix it in the dashboard:** Vercel → your project → Settings → Build & Development Settings → set *Framework Preset* to **Other**, clear the *Build Command*, and set *Output Directory* to `.`.

`cleanUrls: true` means `/privacy` and `/terms` resolve to the `.html` pages; `dev/` and other non-production files are not deployed.

### Vercel Web Analytics

The analytics script is already installed in the `<head>` of `index.html`, `privacy.html`, and `terms.html` (script-based install — no npm package, no build step):

```html
<script>
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
</script>
<script defer src="/_vercel/insights/script.js"></script>
```

To activate it:

1. In the Vercel dashboard, open your project → **Analytics** → **Web Analytics** → **Enable**.
2. Redeploy (or just visit the site — the loader at `/_vercel/insights/script.js` is served by Vercel's platform). Live visitors then appear in Analytics → Web Analytics.

Notes:

- The loader only exists on Vercel. Locally (`file://`, `python -m http.server`) or on other hosts it 404s silently; the `window.va` stub is a harmless no-op queue.
- Web Analytics is cookieless and first-party, so it loads **unconditionally** — the consent banner gates only AdSense advertising cookies. The Privacy Policy (`privacy.html` → “Analytics”) already discloses the service.
- Want Core Web Vitals too? Add the analogous Speed Insights snippet (`/_vercel/speed-insights/script.js` with `window.si`) and enable it under Analytics → Speed Insights.

## Project layout

```
index.html            Home page: generator, favorites, content, ad slots, print sheet
privacy.html          Privacy Policy (required for AdSense)
terms.html            Terms of Use
ads.txt               AdSense seller declaration (replace publisher ID)
robots.txt            Crawler rules + sitemap link
sitemap.xml           Sitemap (replace domain)
css/styles.css        All styles, responsive + print rules
js/generators.js      Line-art engine: Painter helpers + 12 designs
js/app.js             UI logic, favorites, print, download
js/adsense.js         Consent banner + AdSense script loader
dev/preview-grid.html Dev tool: renders every design × level for visual review
dev/render-check.html Dev tool: browser-run ink-coverage/bounds checks (use with --dump-dom)
dev/trace.js          Node tool: transform-aware geometry trace, finds shapes escaping the canvas
dev/pdfcheck.py       Python tool: inspect the --print-to-pdf output (pages, image, A4 size)
dev/smoke.js          Node test: runs all generators against a mock canvas
```

## AdSense checklist (do this before applying / going live)

1. **Own a domain.** AdSense approves sites on real domains with real traffic, not `file://` or subdomains like `*.netlify.app` (use a custom domain).
2. **Add your publisher ID.** Replace every `ca-pub-XXXXXXXXXXXXXXXX` with your real ID:
   - the `CBG_CONFIG.adsenseClient` value in `<head>` of `index.html`,
   - the three `data-ad-client` attributes on the `<ins>` elements,
   - the `google-adsense-account` meta tag (optional site-verification tag).
3. **Create ad units.** In AdSense → Ads → By ad unit, create three responsive display units and put their numbers in the three `data-ad-slot` attributes (`0000000001`…`0000000003` are placeholders).
4. **Upload `ads.txt`** to your domain root with your real publisher ID (file included, one line to edit).
5. **Replace placeholder URLs** in `index.html` (canonical/OG), `privacy.html`, `terms.html`, `robots.txt`, and `sitemap.xml` with your real domain, and the placeholder contact email with a real address.
6. **Submit your sitemap** in Google Search Console.
7. **Update the Privacy Policy** in your AdSense account settings to point at `https://yourdomain.com/privacy.html`.
8. **EEA/UK + personalized ads → use a certified CMP.** The built-in consent banner is a lightweight starting point. If you serve personalized ads to EEA/UK visitors, Google requires a Google-certified CMP (set one up free via AdSense → Privacy & messaging). The banner in `js/adsense.js` already holds ads back until consent.
9. **Keep the content.** The how-it-works, why-coloring, and FAQ sections exist so the site has substantive original content — don't strip them down to a bare tool, or AdSense may reject the site.
10. **Ad placement rules** (already followed): ads are separated from the generator buttons, labeled “Advertisement”, limited to 3 per page, and never inside the artwork.

### Auto ads (optional)

If you enable Auto ads in your AdSense account instead of manual units, the script tag AdSense gives you can replace `js/adsense.js`'s loader — but keep the consent gate: only inject the Auto ads script after consent.

## Adding a new design

Open `js/generators.js` and add an entry to `DESIGNS`:

```js
mydesign: {
  name: 'My Design', emoji: '🌟', category: 'nature',   // mandalas | nature | animals | adventure
  draw: function (P, level) {
    // P = Painter with normalized (0..1) coordinates, P.rng for randomness
    P.circle(0.5, 0.5, 0.4);
    P.frame(level);
  }
}
```

Useful helpers: `circle`, `ellipse`, `arc`, `poly`/`polyline`, `petal`, `leaf`, `flower`, `scallopRing`, `zigzagRing`, `hexagon`, `star4`, `star6`, `cloud`, `rrect`, `frame`, and the transforms `radial(n, fn, phase)` and `mirror(cx, fn)`. Then check it in `dev/preview-grid.html` and run `node dev/smoke.js`.

## License

Site code: MIT (see below). Generated coloring pages: personal / classroom / non-commercial use — see `terms.html`.

MIT License — Copyright (c) 2025 Coloring Page Studio. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
