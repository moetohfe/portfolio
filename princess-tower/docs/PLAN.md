# Princess Tower website: development plan

Owner: Mohammad Tohfe (portfolio piece, independent, not affiliated with Tameer, the architect or residents).
Approved direction: Concept B, "Rising light" (refined copy in `intro-b2/`). Do not replace it or rebuild it.

## 1. What we are building

A premium, cinematic architectural site about the real Princess Tower, Dubai Marina.
Opening: nearly black, a plane of light climbs the night photograph and the windows come on, a cut through black to the crown close-up, the title card wipes in, scroll pulls back to the whole tower, then the homepage.

Hard rules
- No invented facts, prices, availability, floor plans or facilities. No listings, no enquiry form.
- Real photographs only for "Photograph". Anything unverified is "Illustrative". The interior photo is labeled Illustrative.
- The 3D model is an illustration, labeled, approximate, built from the photos.
- Sources: architect project page, KONE reference, Skyscraper Museum, CTBUH (for the 413.4 m figure).
- Copy follows the unslop rules: plain words, no em dashes, no puffery, sentence-case headings.
- English public. Arabic (Modern Standard Arabic, RTL) is built but unpublished until the owner approves it.

## 2. Verified facts (use only these)

| Fact | Value | Note |
| --- | --- | --- |
| Height to tip | 414 m | CTBUH and Guinness list 413.4 m architectural height. Show 414 m with the note. |
| Floors | 101 above ground, 6 basement levels | |
| Apartments | 763 | According to the architect. |
| Highest occupied floor | 356.9 m | |
| Completed | 2012 | Tallest all-residential building in the world 2012 to 2015. |
| Building area | about 170,000 m2 | KONE says 170,000 m2, Skyscraper Museum says 171,175 m2. Show both. |
| Architect | Eng. Adnan Saffarini Office | |
| Developer | Tameer Holding Investment LLC | |
| Timeline | proposed 2005, construction began 2006, completed 2012 | No cost figures. |

## 3. Photographs (owner-supplied, photographer not stated)

| File | Label | Caption basis |
| --- | --- | --- |
| img/night.webp | Photograph | Night view among the Marina towers. |
| img/marina.webp | Photograph | The tower from the Marina. |
| img/crown.webp | Photograph | The crown: ribbed dome, pointed arches, spire. |
| img/entrance.webp | Photograph | Entrance with the name in English and Arabic. |
| img/aerial.webp | Photograph | Aerial view of the crown and marina basin. |
| img/interior.webp | Illustrative | Not confirmed to be inside Princess Tower. |

Known limit: photos are 680 to 830 px wide, so full-bleed use is soft. Frame, grade and grain hide most of it. Sharper originals would lift quality.

## 4. Architecture

Static site, no build server, no CMS, no analytics, no forms, no cookies. Plain HTML, CSS and ES modules. Three.js is vendored locally (no CDN) and loaded only when the 3D section nears the viewport.

```
site/
  index.html          hero intro (from intro-b2) + homepage sections
  css/  js/           site styles and modules (frontend)
  i18n/en.json        all English strings
  i18n/ar.json        Arabic strings, status "pending review"
  img/                graded and original photographs
  model/              3D teammate only (viewer, tower.js, vendor/three)
  review/             private Arabic review copy and the side-by-side sheet
  data/facts.json     fact table with source URLs
  data/credits.json   photo credit table
qa/                   QA teammate only
intro-b/, intro-b2/   frozen reference. Copy from them, never edit them.
```

Performance rules: transforms and opacity only in motion, baked image grades, lite mode on phones and weak devices (fewer layers, static grain), static photo hero fallback, `prefers-reduced-motion` respected, skip-intro always available, 3D loads lazily and falls back to the photograph.

## 5. Sections after the intro

1. Facts, with the source for each figure and both area numbers.
2. Construction timeline: 2005, 2006, 2012. Plain facts, no cost.
3. The crown and the 3D model, labeled "Illustrative 3D reconstruction. Approximate." with a compare-with-photograph toggle.
4. Photograph gallery with Photograph and Illustrative labels and credits.
5. Sources and credits, then the independent-site footer.

## 6. Team and file ownership

| Teammate | Owns | Must not touch |
| --- | --- | --- |
| UI/UX and motion lead (Claude, the intro) | intro-b2/ (frozen once Frontend starts) | site/ |
| 3D & Motion Engineer | site/model/ | everything else |
| Frontend Engineer | site/ except site/model/ | site/model/, qa/, intro-b*/ |
| QA & Security Engineer | qa/ | source files (reports bugs, does not fix) |
| Research | done (facts and sources above) | |
| DevOps | publish step, run by the lead | |

Integration contract: the Frontend imports `createTower(THREE, options)` from `site/model/tower.js` and keeps the model label visible. The 3D teammate documents this in `site/model/REPORT.md`.

## 7. Milestones

1. Intro refined and approved (done, published as a preview).
2. 3D prototype with measured proportions and an overlay accuracy report.
3. Site shell: hero, facts, timeline, gallery, sources, footer in English.
4. Arabic build, hidden, plus the review copy and side-by-side sheet.
5. Model integrated, lazy loaded, with fallback.
6. QA pass on desktop, phone, reduced motion, keyboard, no-JS, slow device. Fix list closed.
7. Publish the English site, deliver the files, hand over the Arabic review sheet.

## 8. Definition of done

- Every number on the page appears in the fact table with a source.
- Every image is labeled and credited.
- The 3D model shows its label, and its measured silhouette error is published in the report.
- Skip intro works, reduced motion shows a still frame, the page works with JavaScript off.
- Median frame time stays under 20 ms on a mid-range phone in the intro; any slower device gets lite mode.
- The Arabic version is not reachable from the public link.

## 9. Risks and open decisions

| Risk or decision | Handling |
| --- | --- |
| 3D accuracy is limited by photo angles | Measure, publish the error, label as approximate, never imply an official model. |
| Small photos | Grade, frame, grain. Ask the owner for sharper originals. |
| Arabic quality | MSA drafted by us, kept unpublished, owner approves line by line. |
| Wix site replacement | Needs Wix sign-in, or a domain pointed at the published site. Owner to choose. |
| Model approach (photo-faithful, abstract massing, parallax) | Prototype is photo-faithful. Owner reacts to the prototype before it goes on the page. |
| Real-device performance | Headless tests only so far. Test on a real phone before launch. |
