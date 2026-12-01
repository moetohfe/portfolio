> This folder is the built English version of the site (static files, open `index.html`). The full source, build tools and test reports are kept in the project workspace.

# Princess Tower, Dubai Marina

An independent architectural experience about the real Princess Tower, a 414 m residential tower in Dubai Marina. I designed and built it on my own as a portfolio piece.

It is not affiliated with Tameer, the architect, or any resident. It has no listings, no prices and no enquiry form.

## What it is

- **Rising Light intro.** A cinematic opening where a sweep of light climbs the tower's real silhouette, windows light up, and the camera closes on the crown and spire. It has a skip button and respects reduced motion.
- **Scroll bridge.** A pinned, scroll-driven camera move across three real photographs with a height ruler that fills to 356.9 m and then 414 m.
- **3D reconstruction.** A Three.js model built as real geometry (floors, balconies, mullions, a ribbed dome and spire), with generated-sky reflections, soft shadows and day, dusk and night lighting. It is labelled an illustrative reconstruction, not an official model.
- **Architecture and location.** A fact sheet where every line links to its source, a construction timeline (2005 proposed, 2006 construction began, 2012 completed) and Dubai Marina location facts.
- **Photograph gallery.** A 3D carousel where four of the six photographs are cut into depth layers that move with the pointer. Real photographs and the one illustrative image are labelled differently.
- **Creator ending.** A closing credit in the style of an architectural film.
- **English and Arabic.** The Arabic build has right-to-left layout. It stays unpublished until the text is reviewed.

## Verified facts used

Height 414 m to the tip (413.4 m architectural), 101 floors above ground plus 6 basement levels, 763 apartments (per the architect), highest occupied floor 356.9 m, completed 2012. Sources are linked in the site's credits. See `site/data/facts.json`.

## Honest limits

- The 3D model matches the main photograph's silhouette closely (IoU 0.985), but that is a fit to the same photograph. The plan shape, podium, entrance size and crown details are assumed.
- The model has 89 floor rows against 101 official floors, and the photographs don't explain the gap.
- Surrounding buildings in the 3D scene are generic massing, not real buildings.
- The source photographs are 679 to 826 px wide, so they are never enlarged beyond their native size.
- Frame times are measured only in software rendering. A real phone and GPU test is still pending.

## Structure

```
site/
  src/            page template
  css/ js/        styles and scripts (intro.* is the approved intro, left untouched)
  model-hq/       Three.js tower viewer and world
  i18n/ data/     English and Arabic strings, facts and credits
  tools/build.py  builds the public (English) and review (Arabic) versions
qa/               test scripts and reports
intro-a/ intro-b/ intro-b2/   the intro concepts, kept for reference
```

Build: `python3 site/tools/build.py --public` writes `site/dist-public/`. Static files only, no analytics, no cookies, no backend.

## Credits

Photographs: photographer not stated. Three.js is MIT licensed (`site/model-hq/vendor/LICENSE-three.txt`).
