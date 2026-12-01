# Mohammad Tohfe, portfolio

Source of my portfolio site, plus an independent architectural visualization project.

- Portfolio page: `index.html` (single static file, no build step on this repo)
- Princess Tower: `princess-tower/`, a static site about the real Princess Tower in Dubai Marina. Cinematic intro and an interactive Three.js reconstruction built from public reference photos. **Status: in progress.** Independent project, not affiliated with the developer, architect or residents. See its [README](princess-tower/README.md) for facts, sources and limits.

Live: https://moetohfe.github.io/portfolio/

## Project source

Source for projects shown on the portfolio lives in separate repositories, listed in my [profile](https://github.com/moetohfe). Projects without a repository there do not have public source yet.

Resume is not hosted here. Contact details are on the portfolio page.

## Layout

```
index.html              portfolio page, built from src/ (do not edit by hand)
src/                    index.template.html, images/, build.py (python3 src/build.py)
detroit-311/            Detroit 311 data pipeline, SQL, dashboard and data story
pothole-vision/         YOLO11n-seg pothole segmentation, tracking, demo and case study
circuit-academy/        circuit simulator, 16-lesson course and Arduino sandbox
princess-tower/         independent 3D architecture visualization, in progress
.nojekyll               tells GitHub Pages to serve files as they are
```

Each project folder has its own README, tests or build notes, and an `index.html` that GitHub Pages serves. Those folders mirror the standalone repositories, which stay as the original sources.

## Pages

| Path | What |
|---|---|
| `/` | Portfolio page |
| `/detroit-311/` | Detroit 311 data story |
| `/pothole-vision/` | Pothole Vision case study |
| `/circuit-academy/` | Circuit Academy app |
| `/princess-tower/` | Princess Tower, in progress |
| `/princess-tower/model-hq/` | Standalone 3D tower viewer |
