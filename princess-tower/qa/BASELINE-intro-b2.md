# Baseline: intro-b2 (approved direction)

Target: `/home/claude/princess-tower/intro-b2/index.html`  
Run: 2026-11-30 20:19 (took 282 s). Chrome headless with software rendering, so timing is indicative only.

Context: intro-b2 is the approved intro only. It has no footer, gallery, source links, labels or 3D, so the content and landmark failures below are expected gaps, not regressions. Fonts do not load in headless tests, so fallback fonts were used.

## Summary

| Area | Pass | Fail | Warn | Not tested |
| --- | --- | --- | --- | --- |
| Functional | 16 | 2 | 0 | 0 |
| Performance | 8 | 0 | 0 | 1 |
| Accessibility | 5 | 2 | 0 | 1 |
| Content | 3 | 1 | 1 | 8 |
| Security | 14 | 0 | 0 | 2 |
| 3D | 1 | 0 | 0 | 1 |
| **Total** | 47 | 5 | 1 | 13 |

## All checks

| # | Area | Check | Result | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Functional | Skip button (click) unlocks scrolling | PASS | scroll locked while intro plays: True; skip control visible: True; hidden after skip: True; scrollY after skip + wheel 1500: 1500 |
| 2 | Functional | Skip with Esc unlocks scrolling | PASS | scroll locked while intro plays: True; skip control visible: True; hidden after skip: True; scrollY after skip + wheel 1500: 1500 |
| 3 | Functional | Skip with Enter unlocks scrolling | PASS | scroll locked while intro plays: True; skip control visible: True; hidden after skip: True; scrollY after skip + wheel 1500: 1500 |
| 4 | Functional | Replay works | PASS | replay visible after intro: True; after click the page is locked: True; skip control back: True |
| 5 | Functional | Scrolling after the intro pulls back and reaches the content | PASS | document height 4346px vs viewport 900px; view changes between top and scrolled: True; max scrollY 3446; main/section rect: {'top': -26, 'bottom': 899.53125, 'text': 'A residential tower in Dubai Marina, completed in 2012.\n\n414m\nTo the tip of the '} |
| 6 | Functional | prefers-reduced-motion shows one still frame, no animation | PASS | frames 3 s apart identical: True; infinite CSS/WAAPI animations running: 0; any running animations: 0; skip button shown: False; page scrolls: True |
| 7 | Functional | No-JS fallback shows readable content | PASS | text length 448; visible text blocks 6; h1 'PRINCESSTOWER'; page scrolls (scrollY 3000); noscript tags 0; overflow-y visible. Check shots/nojs-top.png and nojs-scrolled.png for readability. |
| 8 | Functional | Keyboard: no focus stop lands on an invisible control (during intro) | FAIL | invisible tab stops: ['button#replay[REPLAY INTRO]', 'button#replay[REPLAY INTRO]', 'button#replay[REPLAY INTRO]']. A control with opacity 0 or off screen that still takes focus leaves the keyboard user with nothing visible. |
| 9 | Functional | Keyboard: focus is visible on every stop (during intro) | PASS | tab order: button#skip[SKIP INTRO] > button#replay[REPLAY INTRO] > button#skip[SKIP INTRO] > button#replay[REPLAY INTRO] > button#skip[SKIP INTRO] > button#replay[REPLAY INTRO] > button#skip[SKIP INTRO]; stops without outline or shadow: 0 |
| 10 | Functional | Keyboard: skip-to-content link is the first Tab stop | FAIL | first stop: {'invisible': False, 'tag': 'button', 'id': 'skip', 'text': 'SKIP INTRO', 'href': None, 'outline': True, 'shadow': False} |
| 11 | Functional | Keyboard: no focus stop lands on an invisible control (after intro) | PASS | invisible tab stops: none. A control with opacity 0 or off screen that still takes focus leaves the keyboard user with nothing visible. |
| 12 | Functional | Keyboard: focus is visible on every stop (after intro) | PASS | tab order: button#replay[REPLAY INTRO] > button#replay[REPLAY INTRO] > button#replay[REPLAY INTRO] > button#replay[REPLAY INTRO] > button#replay[REPLAY INTRO] > button#replay[REPLAY INTRO]; stops without outline or shadow: 0 |
| 13 | Functional | Keyboard: Space scrolls the page after the intro | PASS | scrollY after Space: 787 |
| 14 | Functional | Resize and orientation changes do not break the stage | PASS | sequence 1440x900, 390x844, 844x390, 768x1024, 1024x768, 1440x900; no horizontal overflow, stage width matches, no script errors |
| 15 | Functional | Viewport 390x844 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 0 |
| 16 | Functional | Viewport 768x1024 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 0 |
| 17 | Functional | Viewport 1440x900 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 0 |
| 18 | Functional | Viewport 1920x1080 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 0 |
| 19 | Performance | Frame time desktop 1440x900, CPU 1x | PASS | frames 797; median 16.7 ms; p95 33.4 ms; worst 83.4 ms; frames over 50 ms: 4. Target: median under 20 ms. |
| 20 | Performance | Transfer size at desktop 1440x900 | PASS | total transferred 749 KB (encoded) over 11 requests; images 701 KB. Budget used: 3 MB for first load. |
| 21 | Performance | Frame time desktop 1440x900, CPU 4x | PASS | frames 726; median 16.7 ms; p95 33.4 ms; worst 66.7 ms; frames over 50 ms: 6. Target: median under 20 ms. |
| 22 | Performance | Frame time phone 390x844, CPU 1x | PASS | frames 933; median 16.7 ms; p95 16.8 ms; worst 16.8 ms; frames over 50 ms: 0. Target: median under 20 ms. |
| 23 | Performance | Transfer size at phone 390x844 | PASS | total transferred 749 KB (encoded) over 11 requests; images 701 KB. Budget used: 3 MB for first load. |
| 24 | Performance | Frame time phone 390x844, CPU 4x | PASS | frames 933; median 16.7 ms; p95 16.8 ms; worst 83.3 ms; frames over 50 ms: 1. Target: median under 20 ms. |
| 25 | Performance | Frame time while scrolling the whole page, desktop 1440x900, CPU 1x | PASS | page height 4346px scrolled in 200 wheel steps; frames 622; median 16.7 ms; p95 16.7 ms; worst 33.3 ms; over 50 ms: 0. |
| 26 | Performance | Frame time while scrolling the whole page, phone 390x844, CPU 4x | PASS | page height 4352px scrolled in 200 wheel steps; frames 681; median 16.7 ms; p95 16.7 ms; worst 16.8 ms; over 50 ms: 0. |
| 27 | Performance | Real-device caveat | NA | Headless Chrome with software rendering (no GPU). Numbers are indicative only. CPU throttling 4x is a stand-in for a mid-range phone, not a measurement of one. A real-phone test is still needed. |
| 28 | Accessibility | axe-core violations (top, middle, end of page) | PASS | axe-core found 0 violations at three scroll positions on 1440x900. Items axe could not decide (need manual look): color-contrast:12, color-contrast:16 |
| 29 | Accessibility | axe-core violations during the intro (5 s in) | PASS | none |
| 30 | Accessibility | Text contrast on the dark theme (measured on rendered pixels) | FAIL | 2 distinct text items below WCAG AA at the 5th-percentile pixel (of 44 items checked, 1440x900); 2 are under 14 px. "Scroll" div 12px at 0: worst 3.83:1, median 7.36:1, need 4.5 // "Princess Tower at night. Photograph, pho" p 12px at at=3.0: worst 4.08:1, median 4.20:1, need 4.5 |
| 31 | Accessibility | Every image has alt text; informative images are descriptive | PASS | 9 images; missing alt attribute: none; informative alt under 4 words: none; empty alt (decorative, allowed only for backdrops and grain): ['bd-night.webp', 'win2.webp', 'winb.webp', 'win1.webp', 'bd-crown.webp', 'bd-marina.webp'] |
| 32 | Accessibility | Heading order | PASS | outline: [[1, 'PRINCESSTOWER']]; problems: none |
| 33 | Accessibility | Landmarks | FAIL | {'main': 1, 'header': 1, 'footer': 0, 'nav': 0}; problems: ['no footer/contentinfo'] |
| 34 | Accessibility | Language attribute (English page) | PASS | html lang='en', dir='', title='Princess Tower, intro B refined: Rising light' |
| 35 | Accessibility | Arabic review copy: lang="ar" dir="rtl" | NA | No review page found at the target (site/review/ does not exist yet). |
| 36 | Content | facts.json exists | NA | No data/facts.json at this target. Visible text is checked instead. |
| 37 | Content | Every number on the page is in the fact table | PASS | numbers found: ['101', '2012', '3', '413.4', '414']; not in fact table: none |
| 38 | Content | No prices, availability, floor plans, facilities, superlatives or dashes | PASS | No matches on prices, listing words, floor plans, facilities, marketing superlatives, em or en dashes. |
| 39 | Content | Photo night: figure with label and credit | NA | Not found in a <figure> on the page. No figures at all at this target. |
| 40 | Content | Photo marina: figure with label and credit | NA | Not found in a <figure> on the page. No figures at all at this target. |
| 41 | Content | Photo crown: figure with label and credit | NA | Not found in a <figure> on the page. No figures at all at this target. |
| 42 | Content | Photo entrance: figure with label and credit | NA | Not found in a <figure> on the page. No figures at all at this target. |
| 43 | Content | Photo aerial: figure with label and credit | NA | Not found in a <figure> on the page. No figures at all at this target. |
| 44 | Content | Photo interior: figure with label and credit | NA | Not found in a <figure> on the page. No figures at all at this target. |
| 45 | Content | Intro photographs carry a Photograph label | WARN | No figures. Alt text of intro photos: night-g.webp:'Princess Tower at night, rising above the neighbou'; crown-g.webp:'The crown of Princess Tower: a ribbed dome on a dr'; marina-g.webp:'Princess Tower seen from the Marina, the tallest o' |
| 46 | Content | Footer states the site is independent and not affiliated | FAIL | No footer element on the page. |
| 47 | Content | Model label text present in page | NA | Text "Illustrative 3D reconstruction. Approximate." not found in page text. |
| 48 | Security | External requests (desktop): only Google Fonts | PASS | 11 requests total; external allowed (Fonts): 1; other external: none |
| 49 | Security | Cookies and storage (desktop) | PASS | cookies set: 0; localStorage keys: []; sessionStorage keys: []; document.cookie: '' |
| 50 | Security | Mixed content (desktop) | PASS | plain http subrequests: none |
| 51 | Security | External requests (phone): only Google Fonts | PASS | 11 requests total; external allowed (Fonts): 1; other external: none |
| 52 | Security | Cookies and storage (phone) | PASS | cookies set: 0; localStorage keys: []; sessionStorage keys: []; document.cookie: '' |
| 53 | Security | Mixed content (phone) | PASS | plain http subrequests: none |
| 54 | 3D | Model code is not loaded on a 390x844 phone | PASS | requests that look like the model or three.js on the phone run: none. If any appear, the 3D report must say the phone path is safe (lite mode, lazy load). |
| 55 | Security | Works under the artifact-host style CSP | PASS | Assumed CSP (the real host policy was not available to QA): default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; media-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'. Violations seen: none. Co... |
| 56 | Security | Static scan: no resource, script, image or fetch URLs to other hosts | PASS | 2 text files scanned under /home/claude/princess-tower/intro-b2. Non-link URLs to hosts outside Google Fonts: none. |
| 57 | Content | Outbound links go only to the four sources named in the plan | PASS | link hosts: []. Not among the four named sources: none. QA opened each of these pages and the claim it supports was found (see Content truth table), but PLAN.md names only four sources, so the owner should approve extras. |
| 58 | Security | No secrets or tokens in source | PASS | no matches for key, token, password or private-key patterns (vendor files skipped) |
| 59 | Security | No forms or inputs | PASS | none |
| 60 | Security | No cookie, storage, beacon, XHR or socket code | PASS | none in site code |
| 61 | Security | External links use rel="noopener" | PASS | target=_blank links without noopener: none |
| 62 | Security | Links use https | PASS | none with http:// |
| 63 | Security | No eval, no inline event handlers (CSP friendliness) | PASS | eval/new Function: none; inline on* attributes in: none |
| 64 | Security | PUBLIC build checks | NA | site/dist-public/ does not exist at test time. |
| 65 | Security | REVIEW build contains Arabic | NA | No review/ directory found next to the target. |
| 66 | 3D | 3D viewer checks | NA | This target has no #model viewer and no model files (it is the intro only). |

## Frame times during the intro

Software rendering in headless Chrome, 15.5 s capture from page load. Indicative only. A real-phone test is still needed.

| Case | CPU throttle | Frames | Median ms | p95 ms | Worst ms | Over 50 ms | Transferred KB | Images KB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop 1440x900 | 1x | 797 | 16.7 | 33.4 | 83.4 | 4 | 749 | 701 |
| desktop 1440x900 | 4x | 726 | 16.7 | 33.4 | 66.7 | 6 | 749 | 701 |
| phone 390x844 | 1x | 933 | 16.7 | 16.8 | 16.8 | 0 | 749 | 701 |
| phone 390x844 | 4x | 933 | 16.7 | 16.8 | 83.3 | 1 | 749 | 701 |
| desktop 1440x900 (scrolling page) | 1x | 622 | 16.7 | 16.7 | 33.3 | 0 | - | - |
| phone 390x844 (scrolling page) | 4x | 681 | 16.7 | 16.7 | 16.8 | 0 | - | - |

## Content truth: fact by fact

Opened with WebFetch on 2026-11-30 by QA with WebFetch. Status is what QA saw on the source pages, not what the site claims.

| Fact | Status | What the sources say | URLs |
| --- | --- | --- | --- |
| height 414 m | verified | Museum: 414m. CTBUH: height to tip 414 m. KONE: 414 m | https://www.skyscraper.org/supertall/building/princess-tower/ ; https://www.skyscrapercenter.com/building/princess-tower/206 ; https://www.kone.in/news-and-references/references/princess-tower.aspx |
| architectural height 413.4 m | verified | CTBUH 413.4 m and Guinness 413.4 m. Museum and KONE give 414 only, so the page must keep both numbers with the note | https://www.skyscrapercenter.com/building/princess-tower/206 ; https://www.guinnessworldrecords.com/news/2012/5/princess-tower-in-dubai-named-tallest-residential-building-42171 |
| 101 floors above ground | verified | KONE, Museum, CTBUH, Guinness all say 101 | https://www.kone.in/news-and-references/references/princess-tower.aspx ; https://www.skyscrapercenter.com/building/princess-tower/206 |
| 6 basement levels | verified | KONE '101 + 6 basement floors'; CTBUH below ground 6; architect page '(6B+G+100)'. Museum silent | https://www.kone.in/news-and-references/references/princess-tower.aspx ; https://www.skyscrapercenter.com/building/princess-tower/206 ; https://www.saffarinidxb.com/en/projects/details.aspx?projectid=6 |
| 763 apartments | verified | Architect page '763 residential apartments'; CTBUH 763; Museum 'more than 760' | https://www.saffarinidxb.com/en/projects/details.aspx?projectid=6 ; https://www.skyscrapercenter.com/building/princess-tower/206 |
| highest occupied floor 356.9 m | verified | Architect page and CTBUH both 356.9 m (1,171 ft) | https://www.saffarinidxb.com/en/projects/details.aspx?projectid=6 ; https://www.skyscrapercenter.com/building/princess-tower/206 |
| completed 2012 | verified | KONE, Museum, CTBUH, Guinness (article dated 24 May 2012) | https://www.kone.in/news-and-references/references/princess-tower.aspx ; https://www.skyscraper.org/supertall/building/princess-tower/ |
| area about 170,000 m2 | conflicting | KONE 170,000 sqm; Museum 171,175 m2; CTBUH 171,175 m2. Show both as planned | https://www.kone.in/news-and-references/references/princess-tower.aspx ; https://www.skyscraper.org/supertall/building/princess-tower/ ; https://www.skyscrapercenter.com/building/princess-tower/206 |
| area 171,175 m2 | verified | Museum and CTBUH both 171,175 m2 | https://www.skyscraper.org/supertall/building/princess-tower/ ; https://www.skyscrapercenter.com/building/princess-tower/206 |
| architect Eng. Adnan Saffarini Office | verified | KONE 'Eng. Adnan Saffarini Office'; CTBUH and Museum 'Eng. Adnan Saffarini' | https://www.kone.in/news-and-references/references/princess-tower.aspx |
| developer Tameer Holding Investment LLC | conflicting | KONE: Tameer Holding Investment LLC. Museum and CTBUH: Tameer Holding Investment plus Gemstone Development. Architect page: M/s TAMEER Investment. Site shows Tameer LLC with a note about the Museum wording | https://www.kone.in/news-and-references/references/princess-tower.aspx ; https://www.skyscraper.org/supertall/building/princess-tower/ ; https://www.skyscrapercenter.com/building/princess-tower/206 |
| proposed 2005 | verified | CTBUH construction schedule 2005 Proposed; Museum Proposed 2005 | https://www.skyscrapercenter.com/building/princess-tower/206 ; https://www.skyscraper.org/supertall/building/princess-tower/ |
| construction began 2006 | conflicting | CTBUH and Museum both say 2006 construction start. Guinness (2012) says construction started in 2005. Site uses 2006, which two of the four named sources support | https://www.skyscrapercenter.com/building/princess-tower/206 ; https://www.skyscraper.org/supertall/building/princess-tower/ ; https://www.guinnessworldrecords.com/news/2012/5/princess-tower-in-dubai-named-tallest-residential-building-42171 |
| tallest all-residential building 2012 to 2015 | unverified in the four named sources (Wikipedia only) | Plan says 2012 to 2015. CTBUH says it was the tallest all-residential tower at completion in 2012 and gives no end year. Only Wikipedia gives 2015. Of the four named sources none supports 2015 | https://www.skyscrapercenter.com/building/princess-tower/206 ; https://en.wikipedia.org/wiki/Princess_Tower |
| EXTRA: address Al Sufouh Road, Dubai Marina | verified | CTBUH lists 'Al Sufouh Road, Dubai Marina'. Not in PLAN.md fact table | https://www.skyscrapercenter.com/building/princess-tower/206 |
| EXTRA: coordinates 25.089 N, 55.147 E | verified | latlong.net gives 25.088713, 55.146679, which rounds to the page figures. The site labels them approximate and from a geocoder. Not in PLAN.md | https://www.latlong.net/place/princess-tower-dubai-marina-dubai-united-arab-emirates-22819.html |
| EXTRA: Dubai Marina about 3 km of shoreline | verified | Archnet: 'carved into the desert along a 3 kilometre stretch of the Arabian Gulf shoreline'. Not in PLAN.md | https://archnet.org/sites/6694 |
| EXTRA: planners Emaar Properties and HOK | verified | Archnet Associated Names lists both as architect/planner. Not in PLAN.md | https://archnet.org/sites/6694 |
| EXTRA: tallest residential building 2012 to 2015 | verified (outside the four named sources) | Wikipedia: tallest residential building in the world until 2015, overtaken by 432 Park Avenue. CTBUH confirms the 2012 title only. PLAN.md lists the fact but not Wikipedia as a source | https://en.wikipedia.org/wiki/Princess_Tower |
| EXTRA: one of several supertall towers in the Marina | verified | Museum: 'belongs to a group of towers', 'several sibling towers in Dubai Marina'. No neighbour is named, so the page names none | https://www.skyscraper.org/supertall/building/princess-tower/ |

## Bug list

### B01 [FAIL] Keyboard: no focus stop lands on an invisible control (during intro)
- Owner: Frontend
- Where: hidden controls need visibility:hidden or tabindex=-1 while hidden
- Steps: Load, wait 2 s, press Tab and watch where focus goes.
- Evidence: invisible tab stops: ['button#replay[REPLAY INTRO]', 'button#replay[REPLAY INTRO]', 'button#replay[REPLAY INTRO]']. A control with opacity 0 or off screen that still takes focus leaves the keyboard user with nothing visible.
- Screenshot: qa/shots/keyboard-during-intro.png

### B02 [FAIL] Keyboard: skip-to-content link is the first Tab stop
- Owner: Frontend
- Where: top of body
- Steps: Load, press Tab once. Expect a visible "Skip to content" link to #main.
- Evidence: first stop: {'invisible': False, 'tag': 'button', 'id': 'skip', 'text': 'SKIP INTRO', 'href': None, 'outline': True, 'shadow': False}
- Screenshot: qa/shots/keyboard-during-intro.png

### B03 [FAIL] Text contrast on the dark theme (measured on rendered pixels)
- Owner: Frontend
- Where: caption, label and note colours
- Steps: Sample each text box against the pixels beneath it (hide glyphs, screenshot, compare). Positions are scrollY or intro time.
- Evidence: 2 distinct text items below WCAG AA at the 5th-percentile pixel (of 44 items checked, 1440x900); 2 are under 14 px. "Scroll" div 12px at 0: worst 3.83:1, median 7.36:1, need 4.5 || "Princess Tower at night. Photograph, pho" p 12px at at=3.0: worst 4.08:1, median 4.20:1, need 4.5
- Screenshot: none

### B04 [FAIL] Landmarks
- Owner: Frontend
- Where: page structure
- Steps: Count main, header, footer, nav.
- Evidence: {'main': 1, 'header': 1, 'footer': 0, 'nav': 0}; problems: ['no footer/contentinfo']
- Screenshot: none

### B05 [FAIL] Footer states the site is independent and not affiliated
- Owner: Frontend
- Where: footer
- Steps: Read the footer.
- Evidence: No footer element on the page.
- Screenshot: none

### B06 [WARN] Intro photographs carry a Photograph label
- Owner: Frontend
- Where: intro
- Steps: Read alt text.
- Evidence: No figures. Alt text of intro photos: night-g.webp:'Princess Tower at night, rising above the neighbou'; crown-g.webp:'The crown of Princess Tower: a ribbed dome on a dr'; marina-g.webp:'Princess Tower seen from the Marina, the tallest o'
- Screenshot: none

## Not tested

- Real-device caveat: Headless Chrome with software rendering (no GPU). Numbers are indicative only. CPU throttling 4x is a stand-in for a mid-range phone, not a measurement of one. A real-phone test is still needed.
- Arabic review copy: lang="ar" dir="rtl": No review page found at the target (site/review/ does not exist yet).
- facts.json exists: No data/facts.json at this target. Visible text is checked instead.
- Photo night: figure with label and credit: Not found in a <figure> on the page. No figures at all at this target.
- Photo marina: figure with label and credit: Not found in a <figure> on the page. No figures at all at this target.
- Photo crown: figure with label and credit: Not found in a <figure> on the page. No figures at all at this target.
- Photo entrance: figure with label and credit: Not found in a <figure> on the page. No figures at all at this target.
- Photo aerial: figure with label and credit: Not found in a <figure> on the page. No figures at all at this target.
- Photo interior: figure with label and credit: Not found in a <figure> on the page. No figures at all at this target.
- Model label text present in page: Text "Illustrative 3D reconstruction. Approximate." not found in page text.
- PUBLIC build checks: site/dist-public/ does not exist at test time.
- REVIEW build contains Arabic: No review/ directory found next to the target.
- 3D viewer checks: This target has no #model viewer and no model files (it is the intro only).
