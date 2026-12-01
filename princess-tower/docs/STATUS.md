# Frontend status (round 2: post-intro redesign)

Intro is frozen and untouched: css/intro.css, js/intro.js and the hero markup in src/page.html are byte-for-byte as approved.

## Design plan (kept short)
- Palette: black #000, midnight #060D1A, location band #040A14, paper ink #EDE6DA, steel #93A0B6, amber #FFB35C used only where there is light (ruler, lit dots, focus, current nav item).
- Type: Newsreader (light, optical size, lining figures) for headings, figures and statements; Jost for text and UI; Arabic review build uses Noto Kufi Arabic + IBM Plex Sans Arabic. No all-caps labels, no eyebrows.
- Layout: pinned cinematic stage, then quiet editorial sheets. Hairlines only where they carry data (table rows, timeline, height scale).
- Critique and changes: first plan (big number + label stat grid) was the default stat-block look, so the facts became a fact sheet with one dimension line (height scale) as the single memorable device. Photo tags are a lit dot (Photograph) or an outlined amber tag (Illustrative), not pills. Gallery is staggered plates with different crops, not equal cards.

## Page order
1. Intro (frozen) 2. Bridge #tower: pinned, scroll-scrubbed camera across marina, crown, night photos, with a height scale (356.9 m, 414 m) and the statement line (2012 to 2015, sourced)
3. 3D stage #model: full-screen pinned, four camera presets (whole, upper, crown, above)
4. Architecture #architecture: fact sheet with source links, then timeline 2005, 2006, 2012
5. Location #location: coordinates, address, district facts, aerial photo
6. Photographs #photographs: six plates, native dialog lightbox
7. Sources #sources, footer note

## HQ viewer contract (for the 3D engineer)
- Put the finished module at site/model-hq/index.js (or tower-hq.js or main.js). The build only wires it in if the file contains `createTowerHQ`; otherwise the stage shows photographs.
- `createTowerHQ(container, { quality: 'low' | 'high', onReady })` may be async. Call `onReady()` when the first frame is drawn (15 s timeout, then photo fallback).
- Return an object. If it has `setPreset(id)` (or `setView` / `goTo`) the four buttons drive it, ids: `whole`, `upper`, `crown`, `above`. Optional `dispose()`.
- If the module imports bare `'three'`, put a copy at model-hq/vendor/three.module.min.js and the build adds an import map (inline script; see CSP note below).
- The page shows the required label "Illustrative 3D reconstruction. Approximate..." whenever the model is visible. Tested only with a mock viewer.

## Build
- `python3 tools/build.py --public` writes site/index.html and site/dist-public/ (English only, Arabic script check).
- `python3 tools/build.py --review` writes site/review/ar.html, side-by-side.html, site/dist-review/.
- css/generated.css is produced by the build from data/facts.json (no inline style attributes in the page).
- model-hq is copied to dist only when finished. The old site/model/ prototype is no longer loaded or shipped.

## Checked
Chrome headless: 1440x900, 1920x1080, 820, 390x844 screenshots read; console clean (no errors or warnings); no horizontal overflow at 390, 768, 1440, 1920; lightbox (open with Enter, arrows, Escape, focus returns, dialog focus trap, never enlarged); scroll stepping of presets and manual override; no-JS; reduced motion (calm layout, nothing pinned); Arabic RTL review build; mock HQ viewer mount and preset calls.

## Open
- Real-device performance test (headless only).
- Fonts were checked with local copies of the same families, because Google Fonts is blocked in this sandbox.
- Inline import map (only when HQ needs bare 'three') could be blocked by a strict CSP; the HQ module should use relative imports if so.
- Owner approval of all Arabic. New and changed Arabic strings are marked "PENDING REVIEW (new in round 2)" in the notes column of review/side-by-side.html.
- Coordinates are approximate (map geocoder). Owner should confirm with a pin.
- Sharper originals of the photographs.


# Round 3 (frontend): credits, gallery, creator preview

Intro, bridge, 3D stage slot, architecture and location are untouched. Not touched: css/intro.css, js/intro.js, hero markup, model-hq/, qa/.

## Sources moved to a credits block
- The Sources nav link and the Sources section are gone. Every source and every photo credit now lives in a collapsed `<details id="credits">` in the footer ("Sources and credits", keyboard accessible, opens on `#credits`).
- Per-fact source links in Architecture and Location stay. The independence note and "no listings, no prices, no enquiry form" stay visible in the footer.
- Scroll-spy no longer expects #sources; the creator section has no nav item, so the highlight clears there.

## Gallery (css/gallery.css, js/gallery.js)
- Pinned, scroll-driven 3D carousel (about 5 screens of scroll). Scroll is the single source of truth; buttons, dots, arrow keys, Home/End and mouse/touch swipe scroll to a plate. Plates dwell, then move.
- Each plate is a shadow box in one CSS perspective: bezel in front, real layer cut-outs recessed behind it with translateZ, pointer tilt (rotateX/rotateY), a restrained warm sheen that follows the pointer, stacked box-shadows, grain. Neighbour plates fold their depth flat so layers never fan apart.
- Layers (made by tools/make_layers.py with PIL, numpy, OpenCV; pixels are the original photo, no upscaling, no generated content): night 3 (sky and city, tower, framing buildings), marina 3 (sky, towers, boats and water), crown 2 (sky, crown), aerial 2 (ground, tower top). Each layer has a soft baked shadow plate. Entrance and interior are single planes with tilt and sheen only (no honest cut-out). Files: img/gallery/*.webp.
- Captions: one concise line, plus "Photograph, photographer not stated." or "Illustrative interior" and the Illustrative tag. Longer notes moved into the credits block. Lightbox unchanged in behaviour: native size or smaller, shows the original pixel size.
- Lite (narrow under 760 px, intro's weak-device test, or the frame-time guard) shows the single photograph, same carousel, no tilt, no layers. Reduced motion: not pinned, plain cross-fade, buttons and keys, no parallax. No JavaScript: all six plates stacked, all content visible.
- Resolution, honestly: the photographs are 679 to 826 px wide (interior 1534). Shown frame height is capped at 64% of the viewport height and 86% of the file height. Maximum comfortable size on a 1x screen is the native size (night 774x1029, marina 679x940, crown 711x948, aerial 826x924, entrance 775x1009, interior 1534x988), the page stays at or under about 86% of that. On a 2x (retina) screen the comfortable size is about half native (night about 390x515 CSS px), so the 1440x900 view is already 1.2 to 1.4x upscaled by the screen on retina laptops and reads slightly soft. Sharper originals (2400 px on the long side, ideally 3000+) would unlock full-height plates on retina, real depth layers with clean edges (the cut-outs are limited by source detail, the marina horizon haze is the weakest edge), and a native-size lightbox that is actually crisp.

## Creator section (design preview, css/creator.css, js/creator.js)
- New last section, #creator, after the gallery and before the credits footer. Pinned, scroll-driven: the page goes near-black, key light (conic) and rim light come up, haze planes drift, the camera approaches (scale and translate) an empty pointed-arch niche on a plinth, the 414 m height ruler draws (value from facts.json), the crown silhouette draws as a line (traced from the crown photo by tools/make_layers.py crown-line into data/crown-line.json; one timed stroke, not scrubbed), window-light dots rise on a small canvas, then three lines: "DESIGNED & CREATED BY", "MOHAMED TOHFE", "Independent Architectural Experience · 2026". No face, figure or silhouette of a person. No "coming soon" text.
- Reduced motion and no JavaScript show the finished composition, nothing pinned. Arabic review build mirrors (ruler on the right) and keeps the Arabic name unsplit so letters stay joined. Arabic lines are PENDING REVIEW; the transliteration of the name needs the owner's spelling.
- The review build (private) shows a dashed note inside the empty slot. The public page does not.

### Creator slot: asset contract
Slot element: `#creator-slot` (`data-slot="portrait"`, ratio 3:4) inside the niche. Rendered label under it, always: "Stylized 3D representation" (key creator.slot.label).
1. Preferred, depth-layered image (the build picks it up automatically, no code change): `site/img/creator/portrait-bg.webp` (opaque), `portrait-mid.webp`, `portrait-fg.webp` (alpha), all the same canvas, 3:4, 1200x1600 px recommended (900x1200 minimum), webp, each under 250 KB, transparent outside the subject, lit to match: warm key from upper left, cool rim from upper right, near-black background. Parallax is applied by js/creator.js on pointer move.
2. Flat fallback: `site/img/creator/portrait.webp`, same size and rules (single plane).
3. 3D bust (needs a small integration with the vendored three, not built): `site/model/creator/bust.glb`, under 3 MB (meshopt or Draco ok), textures up to 2048, origin at the base centre, 1 unit tall, facing +Z, plus a `portrait.webp` poster for the fallback.
Whatever form is used, it must be made from the owner's own photograph and approved by the owner, and it is labelled as a stylized 3D representation. Nothing of the owner's appearance is invented in this preview.

## Checked (Chrome headless, 1440x900, 1920x1080, 768, 390x844)
Screenshots of every gallery state (centre, pointer left and right) and the creator reveal at 10 scroll positions read and iterated; console clean; no horizontal overflow at four widths; keyboard (arrows in the gallery, Enter opens the lightbox, Escape returns focus); mouse drag swipe; credits collapsed by default and opens by click; reduced motion; no JS; Arabic review build RTL (gallery order, arrows, ruler, name); 4x CPU throttle.
Frame times (software rendering, no GPU in this sandbox): median 16.7 ms everywhere, including 4x throttle. Full-mode gallery at 4x throttle had a 95th percentile of about 83 ms (spikes), so a frame-time guard drops the gallery to lite if animated frames average over 40 ms. The creator stayed at 16.7 ms at 4x.

## Not verified
Real GPU and real phones (gyro tilt is untested on a device; iOS needs a permission prompt, so gyro is Android only and off on iOS). Google Fonts are blocked here, so Newsreader and Jost were rendered with fallbacks in screenshots. Arabic wording is unreviewed.


# Round 4 (frontend): HQ 3D wired in, hand-offs, QA fixes, finishing

Not touched: css/intro.css, js/intro.js, hero markup, model-hq/ sources, model/. Build with `python3 tools/build.py --public` and `--review`. Optional `--site-url https://...` adds og:url and an absolute og:image (never guessed; without it the image path is relative and there is no canonical).

## Stage A: 3D stage (js/stage.js, tools/build.py)
- build.py finds model-hq/viewer.js, adds the import map (three to ./model-hq/vendor/three.module.min.js, one copy, relative) and ships only viewer.js, tower-hq.js, world.js and vendor/ (three.module, three.core, OrbitControls, LICENSE). No compare/qa/ref.
- Buttons: Whole tower, Street, Crown, From above (goTo overview, street, crown, aerial). Light control Day, Dusk, Night (setTime, default dusk). Photo fallback per view: marina, entrance, crown, aerial photographs.
- The module draws the required label (restyled by site.css, not duplicated; the page's own #v-label is hidden while the model shows). Fallback to photographs on onError, no WebGL, reduced motion, lite mode, or no first frame after 15 s. Mount 700 px before the stage, dispose beyond 2600 px (three mount cycles checked, canvas removed, JS heap flat).
- Page keeps scrolling over the canvas: wheel zoom only after a click on the model, touch-action pan-y (sideways drag turns the model).
- Lite mode (width under 760, 4 cores or fewer, 4 GB or less) shows photographs only, as asked. Phones therefore never load 3D.

## Stage B: hand-offs (js/handoff.js, bridge.js, site.css)
- Intro to bridge: the first photograph now rises as the intro's black stage scrolls away (no empty screens). Page and first section stay #000, same as the intro end frame.
- Bridge to 3D: bridge is 640svh, beats finish at 82 percent, then a pause on the statement. The 3D stage overlaps the last screen of the bridge and is held in place; the photograph dissolves to black, a thin amber line crosses the black (the intro's plane of light), the stage comes up out of it. Transform and opacity only.
- 3D to architecture: the stage settles to #060D1A before it leaves. Architecture, Location, Gallery, Creator each open with the same thin light line; location blends from #060D1A to #040A14 to #03070F (gallery edge tone).
- Reduced motion and no JS: none of this runs, sections stack normally.

## Stage C: QA fixes
B01 replay button hidden until the intro is done (CSS on html.intro-done), stage controls and canvas hidden while the stage is black, timeline items show at once on focus, smooth scrolling only for in-page links. B03 contrast: new --muted-hi for text on photographs and 3D, scrims at every width, bridge caption full opacity. B04 source links, credits, footer links have a 24 px hit area; gallery dots 24 px wide. B06 bridge photographs have descriptive alt (decorative layers stay alt=""); lightbox image no longer has an empty src; bk-aerial and bk-entrance renamed bd-*. B08 .lang-switch is stripped from the public css. Review report: creator canvas aria-hidden; figure role=group removed; interior caption now says not confirmed and photographer not stated; architect and developer now credit KONE (the page whose wording is used). Outbound links (archnet, wikipedia, latlong) kept, for the owner to approve.
Text outside intro.css changed for contrast: site.css makes the intro Scroll cue, caption and sub line #B9C3D5 (was #93A0B6). Owner may veto.

## Stage D: finishing
Head: title, description, robots (index,follow public; noindex in review), color-scheme, theme-color, Open Graph and Twitter tags with img/og.jpg (1200x630, made by tools/make_og.py from the night photo, no text), inline SVG favicon, JSON-LD Place (name, address Al Sufouh Road and Dubai Marina, height 414 m, 101 floors, completed 2012; all from facts.json). hreflang only in the review build. Tablet (768x1024, 1024x768) screenshots read for every section; gallery got a tablet plate size. Arabic review build rebuilt and checked RTL at 390. New Arabic strings are marked PENDING REVIEW in review/side-by-side.html notes.

## Not verified
Real GPU and real phones (all timing is software rendering; with 3D on, median 17 ms at 1x, not measured at 4x because the page timed out loading). Safari and iOS. Console shows SwiftShader "GPU stall" notices only here. Fonts blocked in the sandbox (fallbacks rendered).
