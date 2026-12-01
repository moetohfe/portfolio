# Circuit Academy

> Hosted copy and source. This folder mirrors the standalone repository [moetohfe/circuit-academy](https://github.com/moetohfe/circuit-academy). `index.html` in this folder is the hosted copy of `dist/index.html`, built by `python build.py`, served at https://moetohfe.github.io/portfolio/circuit-academy/.


A browser-based electronics lab and course. You build circuits on a grid, a real simulator solves them, and each lesson step only completes when the circuit on the board does what the step asks. A second workspace runs Arduino sketches on a virtual Uno.

Built by Mohammad Tohfe. No framework, no server, no install. The build script inlines everything into one HTML file.

**Status:** complete as a working project. Tested with the Node scripts below. Not tested on real hardware, and the AI help panel only works inside claude.ai (see Limitations).

## What it does

| Part | What is in it | Source |
|---|---|---|
| Circuit simulator | Nodal analysis. Batteries have 0.05 ohm internal resistance, LEDs use the Shockley diode equation (Newton iterations), capacitors and inductors use backward-Euler companion models | `engine.js` |
| Lab and 3D view | 2D board plus a Three.js 3D view, live current and voltage readouts, a measure tool | `app3d.js`, `scene3d.js` |
| Course | 16 lessons in 4 tracks: Foundations, Components, Time and energy, Design challenges. Each step reads live simulation values. Lessons have quizzes | `curriculum.js`, `academy.js` |
| Engineering tools | Five calculators: Ohm's law, LED resistor, voltage divider, RC/RL timing, resistor color code. Each shows the textbook answer and what the simulator gets for the same circuit | `tools.js` |
| Challenges | Seeded, shareable challenges (LED, divider, RC, parallel, power) at three difficulties plus a daily one, checked by the live simulation | `tools.js` |
| Certificates | Completion certificate drawn on a canvas, saved as PNG | `tools.js` |
| Arduino Studio | Editor with line numbers and error markers, a tokenizer/parser/interpreter for the beginner C++ subset with Uno semantics (16-bit int, PWM pins, `analogRead` 0-1023), virtual devices, a 2D robot arena, serial monitor, .zip export for the Arduino IDE | `arduino.js`, `studio.js` |
| Sketches | 14 example projects and 6 auto-graded exercises | `sketches.js` |

## Run it

Open `dist/index.html` in a browser. It is already built.

To rebuild after editing the sources:

```bash
python build.py        # writes dist/index.html
```

## Tests

Node only, no packages to install:

```bash
node test_engine.js       # simulator vs hand calculations
node test_curriculum.js   # every lesson's start state, solution and checks (16 lessons)
node test_arduino.js      # interpreter, lint rules, runaway loops
node test_sketches.js     # the 6 graded exercises accept the solution and reject the starter
```

Example from `test_engine.js`: a red LED with a 220 ohm resistor from 5 V gives 14.62 mA at 1.78 V, matching (5 - 1.78) / 220.

## Layout

```
engine.js            circuit solver
curriculum.js        lessons, quizzes, step checks
academy.js           course UI and progress
app3d.js scene3d.js  lab canvas and 3D scene
tools.js             calculators, challenges, certificates
arduino.js           Arduino interpreter
sketches.js studio.js  example sketches, exercises, Arduino Studio
*.css                styles
build.py             inlines everything into dist/index.html
vendor/              three.js r158 (MIT) with its license
fonts/               Roboto (SIL OFL) with its license
dist/index.html      built, single-file app
```

## Limitations

- The simulator is a teaching model. It is not SPICE and does not cover AC analysis, transistors or op-amps.
- The Arduino interpreter runs the subset of C++ that beginner sketches use. It does not run arbitrary Arduino libraries.
- The AI help in Arduino Studio calls a function that exists only when the page is opened on claude.ai. Elsewhere it shows a message saying so.
- Progress is saved in the browser, per device.

## Credits

- three.js (MIT), Roboto (SIL Open Font License). Licenses are in `vendor/` and `fonts/`.

## License

MIT, see [LICENSE](LICENSE).
