# YARPOSE.GPU.InvisibleSupply — The 27,700-Mile Journey of GPUs

**One chip, a whole planet: an interactive 3-D globe of the GPU supply chain, with its chokepoints. Seven languages. 100% offline.**

Version 5.4. Follow a GPU from quartz sand to the AI data center, stage by stage, and see where one company or country can stall the rest.

| View | What it shows |
|---|---|
| [`GPU-traversal-standalone.html`](GPU-traversal-standalone.html) | The whole app in one file. Copy it anywhere and double-click. |
| [`GPU-traversal.html`](GPU-traversal.html) | Folder edition, for editing and hosting. |
| [`media/GPU_Journey_Demo.mp4`](media/GPU_Journey_Demo.mp4) | Two-minute silent tour of the features. |

```bash
# no install: just open the file
start GPU-traversal-standalone.html        # Windows
open GPU-traversal-standalone.html         # macOS

# or serve the folder (a service worker then caches it for offline visits)
python3 -m http.server 8000                # http://localhost:8000/GPU-traversal.html
```

---

## What it does

- **Follows the route.** 13 stages between an introduction and a conclusion, with a live leg animation, a trail of the path so far and numbered stops.
- **Rates supply concentration.** Each stage has a 2–5 rating, the reason for it and the key companies.
- **Simulates a disruption.** Pick a stage and see which later stages stop.
- **Ranks the chokepoints.** A risk map lists the stages from most to least concentrated.
- **Presents itself.** Auto run with 1–20 seconds per scene (default 2), full screen, auto-rotate, hide text.
- **Adapts.** Light and dark themes, kilometres or miles, keyboard shortcuts (`?`), direct links (`#step-taiwan`).
- **Takes your photos.** Add your own to any stage with **+ Add photo**; they stay in your browser.

---

## The route

| Stage | Where | Concentration (2–5) |
|---|---|---|
| Raw materials | Brazil | 3 |
| Refining | China | 3 |
| Rare earth | Malaysia (ore mined in Australia) | 4 |
| Chemicals and optics | Germany | 5 |
| Precision materials | Japan | 4 |
| EUV lithography (ASML) | Netherlands | 5 |
| US components | United States | 4 |
| Fabrication | Taiwan | 5 |
| HBM memory | South Korea | 5 |
| Substrates | Japan | 4 |
| Assembly | Vietnam | 2 |
| Logistics | Singapore | 2 |
| Data center | United States | 3 |

---

## Languages

English, فارسی, 简体中文, हिन्दी, اردو, العربية, Português (Brasil). Right-to-left layouts included.

Translations were written and checked by AI. Have a native speaker review them before relying on them.

---

## The stack

```
HTML + CSS + plain JavaScript        no framework
  D3 3.5 (orthographic globe)        vendored
  TopoJSON + Natural Earth map       vendored
  Fonts: Vazirmatn, Noto             vendored
  Service worker + web manifest      hosted mode
  tools/build.py (Python 3.8+)       builds the one-file edition
```

---

## Editing it

Text lives in `i18n/*.json` (all seven need the same keys). Stages live in `js/data.js`:

```js
{ id: 'step-germany', nav: 'chemicals', lat: 51.16, lon: 10.45, cc: ['DE'],
  km: 24000, borders: 8, risk: 5, /* ... */ }
```

After any change, rebuild:

```bash
python3 tools/build.py
```

---

## Offline by construction

Code, fonts, map and photos are all inside the folder, and inside the standalone file. The app needs no network. Only the external links (sources, photo credits) need one.

---

## Files

```
.
├── GPU-traversal-standalone.html   everything in one file
├── GPU-traversal.html              folder edition
├── css/  js/  fonts/  icons/       app code and assets
├── i18n/                           7 languages
├── images/                         photos + CREDITS.md
├── media/                          demo video, GIF, README icons
├── tools/                          build.py, photo fetcher
├── licenses/                       third-party licences
├── reference/                      original page (needs internet)
├── sw.js, manifest.webmanifest     hosted offline mode
└── LICENSE
```

---

## Read before quoting

- The route, border counts, distances and timeline are **illustrative** story figures, not shipment data.
- Concentration ratings are editorial judgement, not a published index.
- Market figures were checked in December 2026 (see the ⓘ button) and will age.

---

## Demo View

[GPU_Journey_Demo](media/GPU_Journey_Demo.mp4)

![GPU_Journey_Demo](media/GPU_Journey_Demo.gif)

---

## License

[MIT](LICENSE). Copyright (C) 2026 M. B. Ghaznavi-Ghoushchi.

Third-party libraries, fonts and map data keep their own licences (`licenses/`). Wikimedia Commons photos keep theirs (`images/CREDITS.md`). The MIT licence does not cover the other images in `images/`.

---

<p>
<a href="https://github.com/yarpose" rel="nofollow noreferrer">
    <img src="media/GH.png" alt="github"> YARPOSE - A Dejavu project in EDA
  </a><br>
  <a href="https://www.linkedin.com/in/ghaznavi-ghoushchi" rel="nofollow noreferrer">
    <img src="media/LI.png" alt="linkedin"> M. B. Ghaznavi-Ghoushchi
  </a> &nbsp; 
  <a href="https://github.com/ghoushchi" rel="nofollow noreferrer">
    <img src="media/GH.png" alt="github"> ghoushchi
  </a>
</p>
