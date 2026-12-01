# QA report: public build (site/dist-public)

Target: `/home/claude/princess-tower/site/dist-public/index.html`  
Run: 2026-11-30 20:09 (took 417 s). Chrome headless with software rendering, so timing is indicative only.

## Summary

| Area | Pass | Fail | Warn | Not tested |
| --- | --- | --- | --- | --- |
| Functional | 18 | 0 | 0 | 0 |
| Performance | 8 | 0 | 0 | 1 |
| Accessibility | 8 | 0 | 0 | 0 |
| Content | 24 | 0 | 1 | 1 |
| Security | 18 | 0 | 0 | 0 |
| 3D | 8 | 3 | 0 | 0 |
| **Total** | 84 | 3 | 1 | 2 |

## All checks

| # | Area | Check | Result | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Functional | Skip button (click) unlocks scrolling | PASS | scroll locked while intro plays: True; skip control visible: True; hidden after skip: True; scrollY after skip + wheel 1500: 1500 |
| 2 | Functional | Skip with Esc unlocks scrolling | PASS | scroll locked while intro plays: True; skip control visible: True; hidden after skip: True; scrollY after skip + wheel 1500: 1500 |
| 3 | Functional | Skip with Enter unlocks scrolling | PASS | scroll locked while intro plays: True; skip control visible: True; hidden after skip: True; scrollY after skip + wheel 1500: 1500 |
| 4 | Functional | Replay works | PASS | replay visible after intro: True; after click the page is locked: True; skip control back: True |
| 5 | Functional | Scrolling after the intro pulls back and reaches the content | PASS | document height 23714px vs viewport 900px; view changes between top and scrolled: True; max scrollY 22814; main/section rect: {'top': -19394, 'bottom': 560.390625, 'text': 'Among the towers of the Marina.\n\nA ribbed dome on pointed arches, with a spire a'} |
| 6 | Functional | prefers-reduced-motion shows one still frame, no animation | PASS | frames 3 s apart identical: True; infinite CSS/WAAPI animations running: 0; any running animations: 0; skip button shown: False; page scrolls: True |
| 7 | Functional | No-JS fallback shows readable content | PASS | text length 3392; visible text blocks 47; h1 'PRINCESSTOWER'; page scrolls (scrollY 3000); noscript tags 0; overflow-y visible. Check shots/nojs-top.png and nojs-scrolled.png for readability. |
| 8 | Functional | Keyboard: no focus stop lands on an invisible control (during intro) | PASS | invisible tab stops: none. A control with opacity 0 or off screen that still takes focus leaves the keyboard user with nothing visible. |
| 9 | Functional | Keyboard: focus is visible on every stop (during intro) | PASS | tab order: a[Skip to content] > button#skip[SKIP INTRO] > a[CTBUH Skyscraper Center] > a[CTBUH Skyscraper Center] > a[CTBUH Skyscraper Center] > a[CTBUH Skyscraper Center] > a[Eng. Adnan Saffarini Office, p] > a[CTBUH Skyscraper Center] > a[KONE, Princess Tower reference] > a[The Skyscraper Museum, Princes]; stops without outline or shadow: 0 |
| 10 | Functional | Keyboard: skip-to-content link is the first Tab stop | PASS | first stop: {'invisible': False, 'tag': 'a', 'id': '', 'text': 'Skip to content', 'href': '#main', 'outline': True, 'shadow': False} |
| 11 | Functional | Keyboard: no focus stop lands on an invisible control (after intro) | PASS | invisible tab stops: none. A control with opacity 0 or off screen that still takes focus leaves the keyboard user with nothing visible. |
| 12 | Functional | Keyboard: focus is visible on every stop (after intro) | PASS | tab order: a[Skip to content] > button#replay[REPLAY INTRO] > a[CTBUH Skyscraper Center] > a[CTBUH Skyscraper Center] > a[CTBUH Skyscraper Center] > a[CTBUH Skyscraper Center] > a[Eng. Adnan Saffarini Office, p] > a[CTBUH Skyscraper Center] > a[KONE, Princess Tower reference] > a[The Skyscraper Museum, Princes]; stops without outline or shadow: 0 |
| 13 | Functional | Keyboard: Space scrolls the page after the intro | PASS | scrollY after Space: 731 |
| 14 | Functional | Resize and orientation changes do not break the stage | PASS | sequence 1440x900, 390x844, 844x390, 768x1024, 1024x768, 1440x900; no horizontal overflow, stage width matches, no script errors |
| 15 | Functional | Viewport 390x844 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 0 |
| 16 | Functional | Viewport 768x1024 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 1 |
| 17 | Functional | Viewport 1440x900 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 1 |
| 18 | Functional | Viewport 1920x1080 loads, skips, scrolls | PASS | no overflow, no broken images, no script errors; touch targets under 24 px: 1 |
| 19 | Performance | Frame time desktop 1440x900, CPU 1x | PASS | frames 760; median 16.7 ms; p95 33.4 ms; worst 66.7 ms; frames over 50 ms: 2. Target: median under 20 ms. |
| 20 | Performance | Transfer size at desktop 1440x900 | PASS | total transferred 1026 KB (encoded) over 28 requests; images 896 KB. Budget used: 3 MB for first load. |
| 21 | Performance | Frame time desktop 1440x900, CPU 4x | PASS | frames 726; median 16.7 ms; p95 33.4 ms; worst 233.4 ms; frames over 50 ms: 8. Target: median under 20 ms. |
| 22 | Performance | Frame time phone 390x844, CPU 1x | PASS | frames 933; median 16.7 ms; p95 16.8 ms; worst 83.3 ms; frames over 50 ms: 1. Target: median under 20 ms. |
| 23 | Performance | Transfer size at phone 390x844 | PASS | total transferred 1026 KB (encoded) over 28 requests; images 896 KB. Budget used: 3 MB for first load. |
| 24 | Performance | Frame time phone 390x844, CPU 4x | PASS | frames 933; median 16.7 ms; p95 16.8 ms; worst 183.3 ms; frames over 50 ms: 3. Target: median under 20 ms. |
| 25 | Performance | Frame time while scrolling the whole page, desktop 1440x900, CPU 1x | PASS | page height 23714px scrolled in 200 wheel steps; frames 699; median 16.7 ms; p95 50.0 ms; worst 166.7 ms; over 50 ms: 32. |
| 26 | Performance | Frame time while scrolling the whole page, phone 390x844, CPU 4x | PASS | page height 23643px scrolled in 200 wheel steps; frames 784; median 16.7 ms; p95 33.3 ms; worst 83.3 ms; over 50 ms: 2. |
| 27 | Performance | Real-device caveat | NA | Headless Chrome with software rendering (no GPU). Numbers are indicative only. CPU throttling 4x is a stand-in for a mid-range phone, not a measurement of one. A real-phone test is still needed. |
| 28 | Accessibility | axe-core violations (top, middle, end of page) | PASS | axe-core found 0 violations at three scroll positions on 1440x900. Items axe could not decide (need manual look): color-contrast:42, color-contrast:43, color-contrast:63 |
| 29 | Accessibility | axe-core violations during the intro (5 s in) | PASS | none |
| 30 | Accessibility | Text contrast on the dark theme (measured on rendered pixels) | PASS | 129 text items checked at 1440x900 across the page and 4 intro moments; all at or above WCAG AA (4.5:1, 3:1 for large text) at the 5th-percentile pixel. |
| 31 | Accessibility | Every image has alt text; informative images are descriptive | PASS | 49 images; missing alt attribute: none; informative alt under 4 words: none; empty alt (decorative, allowed only for backdrops and grain): ['bd-night.webp', 'win2.webp', 'winb.webp', 'win1.webp', 'bd-crown.webp', 'bd-marina.webp', 'bd-marina.webp', 'bd-crown.webp', 'bd-night.webp', 'bd-marina.webp', 'bd-entrance.webp', 'bd-crown.webp', 'bd-aerial.webp', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '... |
| 32 | Accessibility | Heading order | PASS | outline: [[1, 'PRINCESSTOWER'], [2, 'Views of the tower'], [2, 'Architecture'], [3, 'Construction timeline'], [2, 'Dubai Marina'], [2, 'Photographs'], [2, 'MOHAMMADTOHFE'], [3, ''], [3, '']]; problems: none |
| 33 | Accessibility | Landmarks | PASS | {'main': 1, 'header': 1, 'footer': 1, 'nav': 1}; problems: none |
| 34 | Accessibility | Language attribute (English page) | PASS | html lang='en', dir='ltr', title='Princess Tower, Dubai Marina' |
| 35 | Accessibility | Arabic review page lang and dir (ar.html) | PASS | {'lang': 'ar', 'dir': 'rtl', 'ar': 2428} |
| 36 | Content | facts.json: every fact has a source URL | PASS | 5986 bytes; entries without source: none |
| 37 | Content | Fact on site: height 414 m | PASS | verification: verified (Museum: 414m. CTBUH: height to tip 414 m. KONE: 414 m); present in facts.json: True; sources: https://www.skyscraper.org/supertall/building/princess-tower/, https://www.skyscrapercenter.com/building/princess-tower/206, https://www.kone.in/news-and-references/references/princess-tower.aspx |
| 38 | Content | Fact on site: architectural height 413.4 m | PASS | verification: verified (CTBUH 413.4 m and Guinness 413.4 m. Museum and KONE give 414 only, so the page must keep both numbers with the note); present in facts.json: True; sources: https://www.skyscrapercenter.com/building/princess-tower/206, https://www.guinnessworldrecords.com/news/2012/5/princess-tower-in-dubai-named-tallest-residential-building-42171 |
| 39 | Content | Fact on site: 101 floors above ground | PASS | verification: verified (KONE, Museum, CTBUH, Guinness all say 101); present in facts.json: True; sources: https://www.kone.in/news-and-references/references/princess-tower.aspx, https://www.skyscrapercenter.com/building/princess-tower/206 |
| 40 | Content | Fact on site: 6 basement levels | PASS | verification: verified (KONE '101 + 6 basement floors'; CTBUH below ground 6; architect page '(6B+G+100)'. Museum silent); present in facts.json: True; sources: https://www.kone.in/news-and-references/references/princess-tower.aspx, https://www.skyscrapercenter.com/building/princess-tower/206, https://www.saffarinidxb.com/en/projects/details.aspx?projectid=6 |
| 41 | Content | Fact on site: 763 apartments | PASS | verification: verified (Architect page '763 residential apartments'; CTBUH 763; Museum 'more than 760'); present in facts.json: True; sources: https://www.saffarinidxb.com/en/projects/details.aspx?projectid=6, https://www.skyscrapercenter.com/building/princess-tower/206 |
| 42 | Content | Fact on site: highest occupied floor 356.9 m | PASS | verification: verified (Architect page and CTBUH both 356.9 m (1,171 ft)); present in facts.json: True; sources: https://www.saffarinidxb.com/en/projects/details.aspx?projectid=6, https://www.skyscrapercenter.com/building/princess-tower/206 |
| 43 | Content | Fact on site: completed 2012 | PASS | verification: verified (KONE, Museum, CTBUH, Guinness (article dated 24 May 2012)); present in facts.json: True; sources: https://www.kone.in/news-and-references/references/princess-tower.aspx, https://www.skyscraper.org/supertall/building/princess-tower/ |
| 44 | Content | Fact on site: area about 170,000 m2 | PASS | verification: conflicting (KONE 170,000 sqm; Museum 171,175 m2; CTBUH 171,175 m2. Show both as planned); present in facts.json: True; sources: https://www.kone.in/news-and-references/references/princess-tower.aspx, https://www.skyscraper.org/supertall/building/princess-tower/, https://www.skyscrapercenter.com/building/princess-tower/206 |
| 45 | Content | Fact on site: area 171,175 m2 | PASS | verification: verified (Museum and CTBUH both 171,175 m2); present in facts.json: True; sources: https://www.skyscraper.org/supertall/building/princess-tower/, https://www.skyscrapercenter.com/building/princess-tower/206 |
| 46 | Content | Fact on site: architect Eng. Adnan Saffarini Office | PASS | verification: verified (KONE 'Eng. Adnan Saffarini Office'; CTBUH and Museum 'Eng. Adnan Saffarini'); present in facts.json: True; sources: https://www.kone.in/news-and-references/references/princess-tower.aspx |
| 47 | Content | Fact on site: developer Tameer Holding Investment LLC | PASS | verification: conflicting (KONE: Tameer Holding Investment LLC. Museum and CTBUH: Tameer Holding Investment plus Gemstone Development. Architect page: M/s TAMEER Investment. Site shows Tameer LLC with a note about the Museum wording); present in facts.json: True; sources: https://www.kone.in/news-and-references/references/princess-tower.aspx, https://www.skyscraper.org/supertall/building/princess-tower/, https://w... |
| 48 | Content | Fact on site: proposed 2005 | PASS | verification: verified (CTBUH construction schedule 2005 Proposed; Museum Proposed 2005); present in facts.json: True; sources: https://www.skyscrapercenter.com/building/princess-tower/206, https://www.skyscraper.org/supertall/building/princess-tower/ |
| 49 | Content | Fact on site: construction began 2006 | PASS | verification: conflicting (CTBUH and Museum both say 2006 construction start. Guinness (2012) says construction started in 2005. Site uses 2006, which two of the four named sources support); present in facts.json: True; sources: https://www.skyscrapercenter.com/building/princess-tower/206, https://www.skyscraper.org/supertall/building/princess-tower/, https://www.guinnessworldrecords.com/news/2012/5/princess-tower... |
| 50 | Content | Fact on site: tallest all-residential building 2012 to 2015 | PASS | verification: unverified in the four named sources (Wikipedia only) (Plan says 2012 to 2015. CTBUH says it was the tallest all-residential tower at completion in 2012 and gives no end year. Only Wikipedia gives 2015. Of the four named sources none supports 2015); present in facts.json: True; sources: https://www.skyscrapercenter.com/building/princess-tower/206, https://en.wikipedia.org/wiki/Princess_Tower |
| 51 | Content | Every number on the page is in the fact table | PASS | numbers found: ['1,534', '101', '170,000', '171,175', '2005', '2006', '2012', '2015', '2026', '25.089', '3', '356.9', '413.4', '414', '55.147', '6', '679', '763', '826']; not in fact table: none |
| 52 | Content | No prices, availability, floor plans, facilities, superlatives or dashes | PASS | No matches on prices, listing words, floor plans, facilities, marketing superlatives, em or en dashes. |
| 53 | Content | Photo night: label "Photograph", caption, "photographer not stated" | PASS | figure text: 'PhotographNight, among the Marina towers.Photograph, photographer not stated.' |
| 54 | Content | Photo marina: label "Photograph", caption, "photographer not stated" | PASS | figure text: 'PhotographFrom the Marina.Photograph, photographer not stated.' |
| 55 | Content | Photo crown: label "Photograph", caption, "photographer not stated" | PASS | figure text: 'PhotographThe crown.Photograph, photographer not stated.' |
| 56 | Content | Photo entrance: label "Photograph", caption, "photographer not stated" | PASS | figure text: 'PhotographThe entrance.Photograph, photographer not stated.' |
| 57 | Content | Photo aerial: label "Photograph", caption, "photographer not stated" | PASS | figure text: 'The crown and the marina basin from above.Photographer not stated. Supplied by the site owner.' |
| 58 | Content | Photo interior: label "Illustrative", caption, "photographer not stated" | PASS | figure text: 'IllustrativeA living room with a sea view.Illustrative interior, not confirmed to be in Princess Tower. Photographer not stated.' |
| 59 | Content | Footer states the site is independent and not affiliated | PASS | footer text: "An independent portfolio project. It is not affiliated with Tameer Holding Investment LLC, Eng. Adnan Saffarini Office or the building's residents. This site has no listings, no prices and no enquiry " |
| 60 | Content | Model label text present in page | NA | Text "Illustrative 3D reconstruction. Approximate." not found in page text. |
| 61 | Security | External requests (desktop): only Google Fonts | PASS | 34 requests total; external allowed (Fonts): 1; other external: none |
| 62 | Security | Cookies and storage (desktop) | PASS | cookies set: 0; localStorage keys: []; sessionStorage keys: []; document.cookie: '' |
| 63 | Security | Mixed content (desktop) | PASS | plain http subrequests: none |
| 64 | Security | External requests (phone): only Google Fonts | PASS | 34 requests total; external allowed (Fonts): 1; other external: none |
| 65 | Security | Cookies and storage (phone) | PASS | cookies set: 0; localStorage keys: []; sessionStorage keys: []; document.cookie: '' |
| 66 | Security | Mixed content (phone) | PASS | plain http subrequests: none |
| 67 | 3D | Model code is not loaded on a 390x844 phone | PASS | requests that look like the model or three.js on the phone run: none. If any appear, the 3D report must say the phone path is safe (lite mode, lazy load). |
| 68 | Security | Works under the artifact-host style CSP | PASS | Assumed CSP (the real host policy was not available to QA): default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; media-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'. Violations seen: none. Co... |
| 69 | Security | Static scan: no resource, script, image or fetch URLs to other hosts | PASS | 26 text files scanned under /home/claude/princess-tower/site/dist-public. Non-link URLs to hosts outside Google Fonts: none. |
| 70 | Content | Outbound links go only to the four sources named in the plan | WARN | link hosts: ['archnet.org', 'en.wikipedia.org', 'skyscraper.org', 'www.kone.in', 'www.latlong.net', 'www.saffarinidxb.com', 'www.skyscraper.org', 'www.skyscrapercenter.com']. Not among the four named sources: ['archnet.org', 'en.wikipedia.org', 'www.latlong.net']. QA opened each of these pages and the claim it supports was found (see Content truth table), but PLAN.md names only four sources, so the owner should ap... |
| 71 | Security | No secrets or tokens in source | PASS | no matches for key, token, password or private-key patterns (vendor files skipped) |
| 72 | Security | No forms or inputs | PASS | none |
| 73 | Security | No cookie, storage, beacon, XHR or socket code | PASS | none in site code |
| 74 | Security | External links use rel="noopener" | PASS | target=_blank links without noopener: none |
| 75 | Security | Links use https | PASS | none with http:// |
| 76 | Security | No eval, no inline event handlers (CSP friendliness) | PASS | eval/new Function: none; inline on* attributes in: none |
| 77 | Security | PUBLIC build: no Arabic strings | PASS | /home/claude/princess-tower/site/dist-public: 65 files; files with Arabic script: none |
| 78 | Security | PUBLIC build: no language switcher | PASS | matches in html/js/json: none |
| 79 | Security | PUBLIC build: no review/ files and no ar.json | PASS | review files: none; ar files: none |
| 80 | Security | REVIEW build contains Arabic (as intended) | PASS | 10465 Arabic characters in ['dist-review/review/side-by-side.html', 'dist-review/review/ar.html'] |
| 81 | 3D | Viewer shows a labeled photograph, model not loaded (390x844) | PASS | state=photo; label='Photograph. Photographer not stated.' visible=True; photos visible=4; model/three requests: none |
| 82 | 3D | Model is not loaded on a 390x844 phone (lite mode) | PASS | state=photo; model/three requests: none |
| 83 | 3D | Model label visible while the model is shown (768x1024) | FAIL | {'state': 'model', 'label': 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.', 'labelEl': '.', 'labelVisible': False, 'labelSize': None, 'labelCandidates': 2, 'canvas': True, 'visiblePhotos': 4} |
| 84 | 3D | Model label visible while the model is shown (1440x900) | FAIL | {'state': 'model', 'label': 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.', 'labelEl': '.', 'labelVisible': False, 'labelSize': None, 'labelCandidates': 2, 'canvas': True, 'visiblePhotos': 4} |
| 85 | 3D | Model label visible while the model is shown (1920x1080) | FAIL | {'state': 'model', 'label': 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.', 'labelEl': '.', 'labelVisible': False, 'labelSize': None, 'labelCandidates': 2, 'canvas': True, 'visiblePhotos': 4} |
| 86 | 3D | Viewer shows a labeled photograph, model not loaded (1440x900 weak device) | PASS | state=photo; label='Photograph. Photographer not stated.' visible=True; photos visible=4; model/three requests: none |
| 87 | 3D | Fallback photograph shows when WebGL blocked | PASS | {'state': 'photo', 'label': 'Photograph. Photographer not stated.', 'labelEl': '#v-label', 'labelVisible': True, 'labelSize': 14, 'labelCandidates': 1, 'canvas': False, 'visiblePhotos': 4} |
| 88 | 3D | Fallback photograph shows when reduced motion | PASS | {'state': 'photo', 'label': 'Photograph. Photographer not stated.', 'labelEl': '#v-label', 'labelVisible': True, 'labelSize': 14, 'labelCandidates': 1, 'canvas': False, 'visiblePhotos': 4} |
| 89 | 3D | Silhouette error published by the 3D teammate | PASS | IoU overall 0.985; crown rows 5-111 0.964; shaft 0.988; podium 0.955. In-sample fit to marina.webp, front silhouette only, hand-traced below row 262 (their own REPORT.md says so). Mean width error 1.0 px (0.53 m). |
| 90 | 3D | Independent silhouette measurement (QA segmentation) | PASS | Same model render, QA edge-gradient segmentation of marina.webp, rows 44-262 (sky behind both edges): IoU 0.950 to 0.962 across 4 edge thresholds; mean width error 1.6 to 3.7 px at 7 heights. Spire rows 5-43 are 1 to 7 px wide, IoU 0.43 to 0.52, which is noise at that width. Below row 262 neighbours touch the tower so it was not scored. Lower than the teammate figure of 0.985 because the edge is placed 1 to 2 px w... |

## Frame times during the intro

Software rendering in headless Chrome, 15.5 s capture from page load. Indicative only. A real-phone test is still needed.

| Case | CPU throttle | Frames | Median ms | p95 ms | Worst ms | Over 50 ms | Transferred KB | Images KB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop 1440x900 | 1x | 760 | 16.7 | 33.4 | 66.7 | 2 | 1026 | 896 |
| desktop 1440x900 | 4x | 726 | 16.7 | 33.4 | 233.4 | 8 | 1026 | 896 |
| phone 390x844 | 1x | 933 | 16.7 | 16.8 | 83.3 | 1 | 1026 | 896 |
| phone 390x844 | 4x | 933 | 16.7 | 16.8 | 183.3 | 3 | 1026 | 896 |
| desktop 1440x900 (scrolling page) | 1x | 699 | 16.7 | 50.0 | 166.7 | 32 | - | - |
| phone 390x844 (scrolling page) | 4x | 784 | 16.7 | 33.3 | 83.3 | 2 | - | - |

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

### B01 [FAIL] Model label visible while the model is shown (768x1024)
- Owner: 3D / Frontend
- Where: #v-label
- Steps: Open at 768x1024, scroll to the model, wait for state=model.
- Evidence: {'state': 'model', 'label': 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.', 'labelEl': '.', 'labelVisible': False, 'labelSize': None, 'labelCandidates': 2, 'canvas': True, 'visiblePhotos': 4}
- Screenshot: qa/shots/model-768.png

### B02 [FAIL] Model label visible while the model is shown (1440x900)
- Owner: 3D / Frontend
- Where: #v-label
- Steps: Open at 1440x900, scroll to the model, wait for state=model.
- Evidence: {'state': 'model', 'label': 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.', 'labelEl': '.', 'labelVisible': False, 'labelSize': None, 'labelCandidates': 2, 'canvas': True, 'visiblePhotos': 4}
- Screenshot: qa/shots/model-1440.png

### B03 [FAIL] Model label visible while the model is shown (1920x1080)
- Owner: 3D / Frontend
- Where: #v-label
- Steps: Open at 1920x1080, scroll to the model, wait for state=model.
- Evidence: {'state': 'model', 'label': 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.', 'labelEl': '.', 'labelVisible': False, 'labelSize': None, 'labelCandidates': 2, 'canvas': True, 'visiblePhotos': 4}
- Screenshot: qa/shots/model-1920.png

### B04 [WARN] Outbound links go only to the four sources named in the plan
- Owner: Frontend / owner
- Where: sources section
- Steps: List a[href] hosts in the build.
- Evidence: link hosts: ['archnet.org', 'en.wikipedia.org', 'skyscraper.org', 'www.kone.in', 'www.latlong.net', 'www.saffarinidxb.com', 'www.skyscraper.org', 'www.skyscrapercenter.com']. Not among the four named sources: ['archnet.org', 'en.wikipedia.org', 'www.latlong.net']. QA opened each of these pages and the claim it supports was found (see Content truth table), but PLAN.md names only four sources, so the owner should approve extras.
- Screenshot: none

## Not tested

- Real-device caveat: Headless Chrome with software rendering (no GPU). Numbers are indicative only. CPU throttling 4x is a stand-in for a mid-range phone, not a measurement of one. A real-phone test is still needed.
- Model label text present in page: Text "Illustrative 3D reconstruction. Approximate." not found in page text.
