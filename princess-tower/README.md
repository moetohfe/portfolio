# Princess Tower, Dubai Marina

**Status: in progress.** The English site runs and has been tested in desktop Chrome with software rendering. It is not finished: there is no real phone or GPU test yet, and the creator portrait is waiting on a photograph. Hosted at https://moetohfe.github.io/portfolio/princess-tower/.

An independent architectural experience about the real Princess Tower, a 414 m residential tower in Dubai Marina. I designed and built it on my own as a portfolio piece.

It is not affiliated with Tameer, the architect, or any resident. It has no listings, no prices and no enquiry form.

## What it is

- **Rising Light intro.** A cinematic opening where a sweep of light climbs the tower's real silhouette, windows light up, and the camera closes on the crown and spire. It has a skip button and respects reduced motion.
- **Scroll bridge.** A pinned, scroll-driven camera move across three real photographs with a height ruler that fills to 356.9 m and then 414 m.
- **3D reconstruction.** A Three.js model built as real geometry (floors, balconies, mullions, a ribbed dome and spire), with generated-sky reflections, soft shadows and day, dusk and night lighting. It is labelled an illustrative reconstruction, not an official model.
- **Architecture and location.** A fact sheet where every line links to its source, a construction timeline (2005 proposed, 2006 construction began, 2012 completed) and Dubai Marina location facts.
- **Photograph gallery.** A 3D carousel where four of the six photographs are cut into depth layers that move with the pointer. Real photographs and the one illustrative image are labelled differently.
- **Creator ending.** A closing credit in the style of an architectural film. The 3D portrait is not built yet.
- **English and Arabic.** An Arabic build with right-to-left layout exists, but its text is not reviewed yet, so the Arabic files are not in this repository.

## Verified facts used

Height 414 m to the tip (413.4 m architectural), 101 floors above ground plus 6 basement levels, 763 apartments (per the architect), highest occupied floor 356.9 m, completed 2012. Sources are linked in the site's credits. See `data/facts.json`.

## Honest limits

- The 3D model matches the main photograph's silhouette closely (IoU 0.985), but that is a fit to the same photograph. The plan shape, podium, entrance size and crown details are assumed.
- The model has 89 floor rows against 101 official floors, and the photographs don't explain the gap.
- Surrounding buildings in the 3D scene are generic massing, not real buildings.
- The source photographs are 679 to 826 px wide, so they are never enlarged beyond their native size.
- Frame times are measured only in software rendering. A real phone and GPU test is still pending.

## Structure

```
index.html          built page, served by GitHub Pages
src/page.html       page template the build fills in
css/                intro.css is the approved intro and is left untouched; site, gallery, creator styles
js/                 intro, boot, stage, gallery, lightbox, creator, handoff
img/                photographs and gallery depth layers (webp)
data/               facts.json, credits.json, crown-line.json
i18n/en.json        English strings
model-hq/           Three.js tower (tower-hq.js), scene (world.js), viewer, vendored three r187
                    index.html here is the standalone 3D viewer
                    NOTES.md, compare.py, qa.py: how the model was fitted and checked
tools/              build.py, make_layers.py (depth layers), make_og.py (social image)
qa/                 check scripts and the last QA reports
docs/               PLAN.md, STATUS.md
```

## Build and test

```bash
python3 tools/build.py --public     # rewrites index.html and dist-public/ from the files above
python3 -m http.server 8000         # then open http://localhost:8000
```

The build needs only Python 3. The Arabic review build (`--review`) needs `i18n/ar.json`, which is not published, so it will not run from this repository. `make_layers.py` and `make_og.py` need Pillow. The QA scripts in `qa/` need Playwright, Google Chrome and `npm install` for axe-core. `qa/REPORT.md` is the last run, and it listed 6 checker false failures that are still open.

I checked that `tools/build.py --public` on this folder reproduces the hosted `index.html` byte for byte.

## Credits and license

Photograph credits and sources are in `data/credits.json` and the page footer. Three.js is MIT licensed (`model-hq/vendor/LICENSE-three.txt`). I have not chosen a license for this project, and the photographs belong to their owners, so no LICENSE file is included.
