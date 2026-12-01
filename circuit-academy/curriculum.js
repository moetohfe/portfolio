/* Circuit Academy curriculum.
   Every step's check() reads the LIVE simulation state (component values, solved voltages and currents),
   so a step only completes when the circuit on the board really does what the step asks. */
(function () {
'use strict';
const A = Math.abs;
// helpers handed to every check: c = context built by academy.js each tick
const near = (x, lo, hi) => x >= lo && x <= hi;
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const isE12 = v => { if (!(v > 0)) return false; const d = Math.pow(10, Math.floor(Math.log10(v) + 1e-9)); const m = v / d; return E12.some(e => A(e - m) < 0.011 * e); };

// circuits are built from the lab's own part format (20 px = one grid step)
const RAILS = (L, v) => [...L(340, 220, 340, 540, v), { t: 'W', x1: 340, y1: 220, x2: 700, y2: 220 }, { t: 'W', x1: 700, y1: 540, x2: 340, y2: 540 }];

const TRACKS = [
  { id: 'found', n: 1, title: 'Foundations', desc: 'Loops, voltage, current and Ohm’s law', color: '#2865B8' },
  { id: 'comp', n: 2, title: 'Components', desc: 'LEDs, parallel branches and switching', color: '#2BA57E' },
  { id: 'time', n: 3, title: 'Time & energy', desc: 'Capacitors, inductors and stored energy', color: '#D98B45' },
  { id: 'design', n: 4, title: 'Design challenges', desc: 'Open-ended builds with real constraints', color: '#5E5D57' },
];

const LESSONS = [
  /* ---------------- Foundations ---------------- */
  { id: 'first-circuit', track: 'found', title: 'Your first circuit', mins: 6, level: 'Beginner',
    summary: 'Close a loop, light an LED, and take your first measurement.',
    concept: `<p>Current only flows around a <b>closed loop</b>. The battery pushes charge out of its <b>+</b> terminal, through the parts, and back into <b>−</b>. Break the loop anywhere (an open switch) and the current everywhere drops to zero.</p><p><b>Voltage</b> is the push between two points; <b>current</b> is how much charge flows per second. The ground symbol marks the 0 V reference that every other voltage is measured from.</p>`,
    formula: ['I = V ÷ R', 'current = push ÷ opposition'],
    start: L => [...L(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 220 }, { t: 'W', x1: 680, y1: 220, x2: 820, y2: 220 }, { t: 'D', x1: 820, y1: 220, x2: 820, y2: 300, color: 'red' }, { t: 'W', x1: 820, y1: 300, x2: 820, y2: 540 }, { t: 'W', x1: 820, y1: 540, x2: 340, y2: 540 }],
    sel: 'S',
    steps: [
      { text: 'Click the switch on the board to close it.', hint: 'Click the small lever between the battery and the resistor. In 3D view you can click it directly.', check: c => c.all('S').some(s => s.on) },
      { text: 'Confirm the LED is lit at a safe current (5–20 mA). Select the LED to read its current.', hint: 'Click the red LED. The Inspector tab shows its live current, about 14.6 mA.', check: c => c.all('D').some(d => near(c.I(d), 0.005, 0.02) && !d.burnt) && c.selT() === 'D' },
      { text: 'Use the Measure tool (M) to probe the battery: click its + end, then its − end.', hint: 'Press M or the Measure button in the library, then click two points. The readout shows the difference: 5 V.', check: c => c.S.probeA != null && c.S.probeB != null },
    ],
    quiz: [
      { q: 'You open the switch in a single loop. What happens to the current through the LED?', o: ['It halves', 'It drops to zero', 'It reverses direction', 'It stays the same'], a: 1, why: 'An open switch breaks the only path, so no current can flow anywhere in that loop.' },
      { q: 'What does the ground symbol mean in this lab?', o: ['A connection to the earth that adds current', 'The 0 V reference every voltage is measured from', 'A fuse', 'The battery’s + terminal'], a: 1, why: 'Ground is simply the reference point we call 0 V.' },
      { q: 'Current leaves the battery from which terminal (conventional current)?', o: ['+', '−', 'Both', 'Neither'], a: 0, why: 'Conventional current flows out of + and returns to −.' },
    ] },

  { id: 'ohms-law', track: 'found', title: 'Ohm’s law in practice', mins: 8, level: 'Beginner',
    summary: 'Predict a current, then choose a resistor that delivers it.',
    concept: `<p>Ohm’s law links the three quantities: <b>V = I × R</b>. With a fixed 9 V source, doubling the resistance halves the current. Engineers use it backwards just as often: pick the current you need, then solve for R.</p><p>Values use SI prefixes: 1 kΩ = 1000 Ω and 1 mA = 0.001 A, so 9 V across 1 kΩ is 9 mA.</p>`,
    formula: ['V = I × R', 'R = V ÷ I'],
    start: L => [...L(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 760, y2: 220, v: 1000 }, { t: 'W', x1: 760, y1: 220, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }],
    steps: [
      { text: 'Select the resistor and check: 9 V across 1 kΩ should give 9 mA.', hint: 'Click the striped resistor. Its Current reading should match your prediction.', check: c => c.selT() === 'R' },
      { text: 'Change the resistor to 2 kΩ and see the current halve.', hint: 'In the Inspector, type 2k in the Resistance box and press Enter.', check: c => c.all('R').some(r => near(r.v, 1900, 2100)) },
      { text: 'Choose a resistance that gives exactly 3 mA (±0.2 mA).', hint: 'R = V ÷ I = 9 V ÷ 0.003 A.', check: c => c.all('R').some(r => near(c.I(r), 0.0028, 0.0032)) },
    ],
    quiz: [
      { q: '12 V across 4 kΩ gives what current?', o: ['48 mA', '3 mA', '0.33 mA', '8 mA'], a: 1, why: 'I = 12 ÷ 4000 = 0.003 A = 3 mA.' },
      { q: 'You need 5 mA from 5 V. Which resistor?', o: ['25 Ω', '100 Ω', '1 kΩ', '10 kΩ'], a: 2, why: 'R = 5 ÷ 0.005 = 1000 Ω.' },
      { q: 'Resistance triples while voltage is fixed. Current…', o: ['triples', 'stays the same', 'drops to one third', 'drops to zero'], a: 2, why: 'I = V ÷ R, so I is inversely proportional to R.' },
    ] },

  { id: 'series', track: 'found', title: 'Series resistors share voltage', mins: 8, level: 'Beginner',
    summary: 'See how voltage divides across resistors in a chain.',
    concept: `<p>In <b>series</b>, the same current flows through every part, so each resistor drops <b>V = I × R</b>. The drops always add up to the supply (Kirchhoff’s voltage law). Bigger resistors take a bigger share.</p>`,
    formula: ['R_total = R1 + R2', 'V_R2 = V × R2 ÷ (R1 + R2)'],
    start: L => [...L(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 520, y2: 220 }, { t: 'R', x1: 520, y1: 220, x2: 700, y2: 220, v: 4700 }, { t: 'W', x1: 700, y1: 220, x2: 760, y2: 220 }, { t: 'R', x1: 760, y1: 220, x2: 760, y2: 420, v: 2000 }, { t: 'W', x1: 760, y1: 420, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }],
    sel: 'R2',
    steps: [
      { text: 'Show node voltages (View menu → Node voltages) or probe across R2 with Measure.', hint: 'Open the sliders icon in the toolbar and turn on Node voltages.', check: c => c.S.ui.nodeV || (c.S.probeA != null && c.S.probeB != null) },
      { text: 'Change R1 so that exactly 6 V (±0.15 V) appears across R2.', hint: 'R2 must take two thirds of 9 V, so R1 must be half of R2.', check: c => c.byName('R2') && near(c.V(c.byName('R2')), 5.85, 6.15) },
      { text: 'Now make R1 and R2 share the 9 V equally.', hint: 'Equal resistors take equal shares.', check: c => { const a = c.byName('R1'), b = c.byName('R2'); return a && b && A(c.V(a) - c.V(b)) < 0.15 && c.V(a) > 1; } },
    ],
    quiz: [
      { q: '10 V across 1 kΩ and 4 kΩ in series. Voltage across the 4 kΩ?', o: ['2 V', '4 V', '8 V', '10 V'], a: 2, why: '10 × 4 ÷ 5 = 8 V.' },
      { q: 'In a series chain, which quantity is identical for every part?', o: ['Voltage', 'Current', 'Power', 'Resistance'], a: 1, why: 'There is one path, so one current.' },
      { q: 'Adding a third resistor in series makes the total current…', o: ['increase', 'decrease', 'unchanged', 'reverse'], a: 1, why: 'Total resistance goes up, so current goes down.' },
    ] },

  { id: 'kcl', track: 'found', title: 'Kirchhoff’s current law', mins: 9, level: 'Intermediate',
    summary: 'Follow current as it splits at a node and joins back together.',
    concept: `<p>Charge can’t pile up at a node, so <b>the current flowing into a node equals the current flowing out</b>. When the supply current reaches a junction, it splits between the branches and recombines on the way back.</p><p>Here R1 carries the total current, which then divides between R2 and R3.</p>`,
    formula: ['I_R1 = I_R2 + I_R3', 'R2 ∥ R3 = R2·R3 ÷ (R2 + R3)'],
    start: L => [...L(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'R', x1: 420, y1: 220, x2: 600, y2: 220, v: 330 }, { t: 'W', x1: 600, y1: 220, x2: 860, y2: 220 }, { t: 'R', x1: 600, y1: 220, x2: 600, y2: 460, v: 1000 }, { t: 'R', x1: 860, y1: 220, x2: 860, y2: 460, v: 2200 }, { t: 'W', x1: 860, y1: 460, x2: 600, y2: 460 }, { t: 'W', x1: 600, y1: 460, x2: 600, y2: 540 }, { t: 'W', x1: 600, y1: 540, x2: 340, y2: 540 }],
    steps: [
      { text: 'Turn on Current values (View menu) and check that I_R2 + I_R3 equals I_R1.', hint: 'Open the sliders icon in the toolbar and switch on Current values.', check: c => c.S.ui.currents },
      { text: 'Change R3 so that R2 and R3 carry equal currents.', hint: 'Equal resistances in parallel share the current equally.', check: c => { const b = c.byName('R2'), d = c.byName('R3'); return b && d && c.I(b) > 1e-5 && Math.abs(c.I(b) - c.I(d)) < 0.03 * c.I(b); } },
      { text: 'Keep the split equal, and change only R1 so the battery supplies 12 mA (±0.6 mA).', hint: 'Total resistance = 9 V ÷ 0.012 A = 750 Ω. Two 1 kΩ in parallel make 500 Ω, so R1 needs the rest.', check: c => { const b = c.byName('R2'), d = c.byName('R3'), v = c.first('V'); return b && d && v && Math.abs(c.I(b) - c.I(d)) < 0.03 * c.I(b) && near(c.I(v), 0.0114, 0.0126); } },
    ],
    quiz: [
      { q: '30 mA enters a node. One branch takes 12 mA. The other takes…', o: ['12 mA', '18 mA', '30 mA', '42 mA'], a: 1, why: 'Current in equals current out: 30 − 12 = 18 mA.' },
      { q: '1 kΩ in parallel with 1 kΩ, in series with 250 Ω. Total?', o: ['2.25 kΩ', '1.25 kΩ', '750 Ω', '500 Ω'], a: 2, why: '1k ∥ 1k = 500 Ω, plus 250 Ω = 750 Ω.' },
      { q: 'Kirchhoff’s current law follows from…', o: ['conservation of charge', 'conservation of momentum', 'Ohm’s law', 'magnetism'], a: 0, why: 'Charge isn’t created or destroyed at a node.' },
    ] },

  { id: 'divider', track: 'found', title: 'Build a voltage divider', mins: 10, level: 'Intermediate',
    summary: 'Design a 3.3 V output from 5 V with a current budget.',
    concept: `<p>A <b>voltage divider</b> is two series resistors used to produce a fraction of the supply. It is how microcontrollers read 5 V sensors on 3.3 V pins. Only the <b>ratio</b> sets the output, so you can scale both resistors up to waste less current.</p>`,
    formula: ['V_out = V_in × R_bottom ÷ (R_top + R_bottom)', 'I = V_in ÷ (R_top + R_bottom)'],
    start: L => RAILS(L, 5),
    steps: [
      { text: 'The rails are open on the right. Place two resistors in series from the top rail to the bottom rail.', hint: 'Drag a resistor from the library onto the board and connect its ends to the rail ends at (700, 220) and (700, 540), with the two resistors meeting in the middle.', check: c => c.all('R').filter(r => c.I(r) > 1e-6).length >= 2 },
      { text: 'Make the middle node 3.3 V (±0.1 V).', hint: 'R_bottom ÷ (R_top + R_bottom) = 0.66, for example 1.7 kΩ on top and 3.3 kΩ below.', check: c => divOK(c, 5, 3.3, 0.1) },
      { text: 'Keep the divider but cut the supply current below 1 mA.', hint: 'Multiply both resistors by 10. The ratio, and so the output, stays the same.', check: c => divOK(c, 5, 3.3, 0.1) && c.I(c.first('V')) < 0.001 },
    ],
    quiz: [
      { q: 'Both divider resistors are multiplied by 10. The output voltage…', o: ['is 10× higher', 'is unchanged', 'is 10× lower', 'becomes 0'], a: 1, why: 'Only the ratio matters.' },
      { q: '9 V, R_top = 3 kΩ, R_bottom = 6 kΩ. V_out?', o: ['3 V', '4.5 V', '6 V', '9 V'], a: 2, why: '9 × 6 ÷ 9 = 6 V.' },
      { q: 'Why use larger resistor values in a divider?', o: ['Higher output', 'Less wasted current', 'Faster response', 'Lower noise always'], a: 1, why: 'Current is V ÷ (R1 + R2), so bigger values waste less power.' },
    ] },

  /* ---------------- Components ---------------- */
  { id: 'led-resistor', track: 'comp', title: 'Why LEDs need a resistor', mins: 9, level: 'Beginner',
    summary: 'Burn an LED on purpose, then protect it properly.',
    concept: `<p>An LED is a diode: below its <b>forward voltage</b> (≈ 1.8 V red, ≈ 3.0 V blue) almost no current flows, and above it current rises <i>exponentially</i>. Connected straight to 9 V, the current is limited only by the battery’s tiny internal resistance, and the LED burns out.</p><p>A series resistor drops the extra voltage and sets the current.</p>`,
    formula: ['R = (V_supply − V_f) ÷ I_LED', '(9 − 3.0) ÷ 0.015 = 400 Ω'],
    start: L => [...L(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 480, y2: 220 }, { t: 'S', x1: 480, y1: 220, x2: 580, y2: 220, on: false }, { t: 'W', x1: 580, y1: 220, x2: 760, y2: 220 }, { t: 'D', x1: 760, y1: 220, x2: 760, y2: 300, color: 'blue' }, { t: 'W', x1: 760, y1: 300, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }],
    sel: 'D',
    steps: [
      { text: 'Close the switch and watch what 9 V does to an unprotected LED.', hint: 'Click the switch. Watch the LED’s current reading.', check: c => c.all('D').some(d => d.burnt) },
      { text: 'Replace the LED (Inspector → Replace LED), then put a resistor in series so it runs at 10–20 mA.', hint: 'Delete the wire between the switch and the LED and drop a resistor in its place. About 400 Ω: (9 − 3.0) ÷ 0.015.', check: c => c.all('R').length >= 1 && c.all('D').some(d => !d.burnt && near(c.I(d), 0.01, 0.02)) && c.all('S').some(s => s.on) },
    ],
    quiz: [
      { q: 'Why does a bare LED on 9 V burn out?', o: ['LEDs only work on AC', 'Its current rises exponentially above V_f', 'The voltage reverses', 'It has too much resistance'], a: 1, why: 'Beyond the forward voltage, a small voltage increase means a huge current increase.' },
      { q: '5 V supply, red LED (V_f 1.8 V), 15 mA target. Resistor?', o: ['about 33 Ω', 'about 213 Ω', 'about 333 Ω', 'about 2.1 kΩ'], a: 1, why: '(5 − 1.8) ÷ 0.015 ≈ 213 Ω.' },
      { q: 'An LED installed backwards in this circuit will…', o: ['burn out', 'stay dark', 'glow dimly', 'short the battery'], a: 1, why: 'A reversed diode blocks current.' },
    ] },

  { id: 'series-batteries', track: 'comp', title: 'Batteries in series add up', mins: 8, level: 'Beginner',
    summary: 'Stack two 1.5 V cells to reach a red LED’s forward voltage.',
    concept: `<p>One AA cell gives about 1.5 V, which is less than a red LED’s ≈ 1.8 V forward voltage, so the LED stays dark. Connect cells <b>in series</b>, + to −, and their voltages add up. That’s why remotes and flashlights hold their batteries end to end.</p><p>Put one in backwards and the voltages cancel instead.</p>`,
    formula: ['V_total = V1 + V2', 'I = (V_total − V_f) ÷ R'],
    start: L => [...L(340, 220, 340, 540, 1.5), { t: 'W', x1: 340, y1: 220, x2: 480, y2: 220 }, { t: 'W', x1: 560, y1: 220, x2: 600, y2: 220 }, { t: 'R', x1: 600, y1: 220, x2: 720, y2: 220, v: 100 }, { t: 'W', x1: 720, y1: 220, x2: 820, y2: 220 }, { t: 'D', x1: 820, y1: 220, x2: 820, y2: 300, color: 'red' }, { t: 'W', x1: 820, y1: 300, x2: 820, y2: 540 }, { t: 'W', x1: 820, y1: 540, x2: 340, y2: 540 }],
    steps: [
      { text: 'There’s a gap in the top wire. Select the LED: with one 1.5 V cell it can’t light.', hint: 'Click the LED and look at its current reading.', check: c => c.selT() === 'D' },
      { text: 'Drop a second battery into the gap, set it to 1.5 V, and light the LED (2–20 mA).', hint: 'Drag a battery from the library across the gap. If the LED stays dark it’s backwards: select it and press X to flip it.', check: c => c.all('V').length >= 2 && c.all('V').every(v => v.v <= 1.6) && c.all('D').some(d => !d.burnt && near(c.I(d), 0.002, 0.02)) },
      { text: 'Use Measure (M) to probe the total voltage from the ground side to the top of the second cell.', hint: 'Press M, click the bottom of the first battery, then the + end of the second.', check: c => c.S.probeA != null && c.S.probeB != null },
    ],
    quiz: [
      { q: 'Four 1.5 V cells in series give…', o: ['1.5 V', '3 V', '6 V', '0 V'], a: 2, why: 'Series voltages add: 4 × 1.5 V.' },
      { q: 'Two 1.5 V cells, one reversed, in series give…', o: ['3 V', '1.5 V', '0 V', '−3 V'], a: 2, why: 'Opposite cells cancel.' },
      { q: 'Why can’t one AA cell light a red LED directly?', o: ['AA cells are AC', '1.5 V is below the LED’s ≈1.8 V forward voltage', 'LEDs need 9 V', 'The current is too high'], a: 1, why: 'Below V_f an LED barely conducts.' },
    ] },

  { id: 'parallel', track: 'comp', title: 'Parallel branches split current', mins: 9, level: 'Intermediate',
    summary: 'Steer current between branches and hit a total-current target.',
    concept: `<p>Parallel branches share the <b>same voltage</b>, and the current splits in inverse proportion to resistance: the lower branch takes more. The branch currents add up to the total (Kirchhoff’s current law).</p>`,
    formula: ['1/R_p = 1/R2 + 1/R3', 'I_total = I2 + I3'],
    start: L => [...L(340, 220, 340, 540, 6), { t: 'R', x1: 340, y1: 220, x2: 560, y2: 220, v: 100 }, { t: 'W', x1: 560, y1: 220, x2: 700, y2: 220 }, { t: 'R', x1: 700, y1: 220, x2: 700, y2: 460, v: 200 }, { t: 'W', x1: 700, y1: 220, x2: 860, y2: 220 }, { t: 'R', x1: 860, y1: 220, x2: 860, y2: 460, v: 200 }, { t: 'W', x1: 860, y1: 460, x2: 700, y2: 460 }, { t: 'W', x1: 700, y1: 460, x2: 700, y2: 540 }, { t: 'W', x1: 700, y1: 540, x2: 340, y2: 540 }],
    sel: 'R1',
    steps: [
      { text: 'Turn on Current values (View menu) and compare R2 and R3: equal resistors, equal split.', hint: 'Sliders icon in the toolbar → Current values.', check: c => c.S.ui.currents },
      { text: 'Change R3 so it carries twice as much current as R2.', hint: 'Half the resistance means twice the current at the same voltage.', check: c => { const b = c.byName('R2'), d = c.byName('R3'); return b && d && c.I(b) > 1e-5 && near(c.I(d) / c.I(b), 1.9, 2.1); } },
      { text: 'Without touching the battery, raise the total supply current to 40 mA or more.', hint: 'Total R must be at most 6 V ÷ 0.04 A = 150 Ω. R1 is the easiest lever.', check: c => { const v = c.first('V'); return v && A(v.v - 6) < 1e-9 && c.I(v) >= 0.04 && c.I(v) < 2; } },
    ],
    quiz: [
      { q: 'Two 1 kΩ resistors in parallel equal…', o: ['2 kΩ', '1 kΩ', '500 Ω', '250 Ω'], a: 2, why: '1 ÷ (1/1000 + 1/1000) = 500 Ω.' },
      { q: 'In parallel branches, what is the same for every branch?', o: ['Current', 'Voltage', 'Power', 'Resistance'], a: 1, why: 'Both ends of every branch connect to the same two nodes.' },
      { q: 'Branch currents are 12 mA and 18 mA. The total current is…', o: ['6 mA', '15 mA', '30 mA', '216 mA'], a: 2, why: 'Kirchhoff’s current law: currents into a node equal currents out.' },
    ] },

  { id: 'switching', track: 'comp', title: 'Switches control whole branches', mins: 8, level: 'Intermediate',
    summary: 'Add a second LED and control both from one switch.',
    concept: `<p>A switch interrupts every part downstream of it in its loop. Where you place it decides what it controls: put it in the shared path and it switches everything; put it inside one branch and it controls only that branch.</p>`,
    formula: ['Open switch → R = ∞ → I = 0'],
    start: L => [...L(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 220 }, { t: 'W', x1: 680, y1: 220, x2: 820, y2: 220 }, { t: 'D', x1: 820, y1: 220, x2: 820, y2: 300, color: 'red' }, { t: 'W', x1: 820, y1: 300, x2: 820, y2: 540 }, { t: 'W', x1: 820, y1: 540, x2: 340, y2: 540 }],
    sel: 'S',
    steps: [
      { text: 'Close the switch to light the first LED.', hint: 'Click the switch lever.', check: c => c.all('S').some(s => s.on) && c.all('D').some(d => c.I(d) > 0.002) },
      { text: 'Add a second LED with its own resistor so both glow at 2–25 mA.', hint: 'Build a second branch after the switch: resistor, then LED, from the node after the switch to the bottom rail.', check: c => c.all('D').filter(d => !d.burnt && near(c.I(d), 0.002, 0.025)).length >= 2 },
      { text: 'Open the switch: both LEDs must go dark.', hint: 'If one stays lit, its branch bypasses the switch. Move its connection after the switch.', check: c => c.all('D').length >= 2 && c.all('S').every(s => !s.on) && c.all('D').every(d => c.I(d) < 1e-4) },
    ],
    quiz: [
      { q: 'A switch placed inside one parallel branch controls…', o: ['every branch', 'only that branch', 'nothing', 'the battery voltage'], a: 1, why: 'Other branches still have a complete path.' },
      { q: 'An open switch behaves like…', o: ['a 0 Ω wire', 'an infinite resistance', 'a capacitor', 'a battery'], a: 1, why: 'No current can cross the gap.' },
      { q: 'Two LEDs each with its own resistor in parallel: one burns out (opens). The other…', o: ['also goes dark', 'keeps glowing', 'gets brighter forever', 'reverses'], a: 1, why: 'Its own branch is still a complete loop.' },
    ] },

  { id: 'power', track: 'comp', title: 'Power and resistor ratings', mins: 8, level: 'Intermediate',
    summary: 'Find an overheating resistor and redesign it to run cool.',
    concept: `<p>Every resistor turns electrical energy into heat: <b>P = V × I = I² × R = V² ÷ R</b>. Common through-hole resistors are rated <b>¼ W</b>. Go beyond that and they get hot, drift, and eventually burn.</p><p>Splitting the load across several resistors in series spreads the heat.</p>`,
    formula: ['P = V² ÷ R', 'P = I² × R'],
    start: L => [...L(340, 220, 340, 540, 12), { t: 'W', x1: 340, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 760, y2: 220, v: 100 }, { t: 'W', x1: 760, y1: 220, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }],
    steps: [
      { text: 'Something is overheating. Select the resistor and read its power.', hint: 'Click the resistor: 12 V across 100 Ω is 1.44 W, almost six times a ¼ W rating.', check: c => c.selT() === 'R' },
      { text: 'Bring every resistor under ¼ W while keeping the current above 10 mA.', hint: 'You need R > 12² ÷ 0.25 = 576 Ω and R < 12 V ÷ 0.01 A = 1.2 kΩ. Try 680 Ω or 1 kΩ.', check: c => c.all('R').every(r => c.I(r) * c.V(r) < 0.25) && c.I(c.first('V')) > 0.01 },
      { text: 'Now use two resistors in series so each one stays under 0.1 W, still above 10 mA.', hint: 'Delete the vertical wire on the right and put a second resistor in its place. Two 470 Ω resistors work.', check: c => c.all('R').filter(r => c.I(r) > 1e-4).length >= 2 && c.all('R').every(r => c.I(r) * c.V(r) < 0.1) && c.I(c.first('V')) > 0.01 },
    ],
    quiz: [
      { q: '5 V across 100 Ω dissipates…', o: ['0.05 W', '0.25 W', '0.5 W', '2.5 W'], a: 1, why: 'P = V² ÷ R = 25 ÷ 100 = 0.25 W.' },
      { q: 'Two equal resistors in series replace one, at the same total current. Each one dissipates…', o: ['the same power', 'half the total power', 'double the power', 'none'], a: 1, why: 'Equal resistors with the same current share the heat equally.' },
      { q: 'Doubling the current through a resistor multiplies its power by…', o: ['2', '4', '½', '1'], a: 1, why: 'P = I²R, so 2² = 4.' },
    ] },

  /* ---------------- Time & energy ---------------- */
  { id: 'rc', track: 'time', title: 'Capacitor charging and τ', mins: 10, level: 'Intermediate',
    summary: 'Watch an RC curve, then halve its time constant.',
    concept: `<p>A capacitor stores charge, and its voltage can’t jump: it rises along an exponential curve. The <b>time constant τ = R × C</b> sets the pace. After one τ it reaches 63% of the supply, and after 5τ it is effectively full.</p>`,
    formula: ['τ = R × C', 'V_C(t) = V (1 − e^(−t/τ))'],
    start: L => [...L(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 10000 }, { t: 'W', x1: 680, y1: 220, x2: 760, y2: 220 }, { t: 'C', x1: 760, y1: 220, x2: 760, y2: 300, v: 100e-6 }, { t: 'W', x1: 760, y1: 300, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }],
    sel: 'C',
    steps: [
      { text: 'Close the switch to start charging (τ = 10 kΩ × 100 µF = 1 s).', hint: 'Click the switch, then watch the capacitor’s scope.', check: c => c.all('S').some(s => s.on) },
      { text: 'Wait until the capacitor passes 63% of 5 V (≈ 3.16 V).', hint: 'This takes about one second of simulated time.', check: c => c.all('C').some(k => c.V(k) >= 3.1) },
      { text: 'Make the circuit charge twice as fast: τ = 0.5 s (±10%).', hint: 'Halve R or halve C.', check: c => { const r = c.first('R'), k = c.first('C'); return r && k && near(r.v * k.v, 0.45, 0.55); } },
    ],
    quiz: [
      { q: 'R = 47 kΩ, C = 10 µF. τ = ?', o: ['0.047 s', '0.47 s', '4.7 s', '47 s'], a: 1, why: '47 000 × 0.000 01 = 0.47 s.' },
      { q: 'After one τ a charging capacitor is at…', o: ['37%', '50%', '63%', '100%'], a: 2, why: '1 − e⁻¹ ≈ 0.632.' },
      { q: 'Current into the capacitor is largest…', o: ['at the start', 'at 1 τ', 'when full', 'it is constant'], a: 0, why: 'The voltage difference across R is largest at the start.' },
    ] },

  { id: 'inductor', track: 'time', title: 'Inductors resist change', mins: 9, level: 'Advanced',
    summary: 'See current ramp up through a coil, then tune L ÷ R.',
    concept: `<p>An inductor stores energy in a magnetic field and opposes <b>changes</b> in current (V = L × dI/dt). Current through it ramps up with time constant <b>τ = L ÷ R</b>. This lesson runs at 0.01× speed so you can watch milliseconds.</p>`,
    formula: ['V = L × dI/dt', 'τ = L ÷ R', 'E = ½ L I²'],
    start: L => [...L(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 100 }, { t: 'W', x1: 680, y1: 220, x2: 760, y2: 220 }, { t: 'L', x1: 760, y1: 220, x2: 760, y2: 340, v: 1 }, { t: 'W', x1: 760, y1: 340, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }],
    sel: 'L', speed: 0.01,
    steps: [
      { text: 'Close the switch and watch the violet field loops brighten as current builds.', hint: 'Click the switch.', check: c => c.all('S').some(s => s.on) },
      { text: 'Let the current reach 45 mA (90% of its 50 mA final value).', hint: 'Final current is 5 V ÷ 100 Ω = 50 mA. 90% takes about 2.3 τ.', check: c => c.all('L').some(l => c.I(l) >= 0.045) },
      { text: 'Retune the circuit so τ = L ÷ R = 5 ms (±10%).', hint: 'Halve L or double R.', check: c => { const r = c.first('R'), l = c.first('L'); return r && l && near(l.v / r.v, 0.0045, 0.0055); } },
    ],
    quiz: [
      { q: 'L = 2 H, R = 400 Ω. τ = ?', o: ['0.2 ms', '5 ms', '200 ms', '800 s'], a: 1, why: '2 ÷ 400 = 0.005 s.' },
      { q: 'At the instant the switch closes, inductor current is…', o: ['maximum', 'zero', 'negative', 'V ÷ R'], a: 1, why: 'Inductor current cannot change instantly.' },
      { q: 'Energy stored at 50 mA in a 1 H coil?', o: ['1.25 mJ', '25 mJ', '50 mJ', '0.05 J'], a: 0, why: '½ × 1 × 0.05² = 0.00125 J.' },
    ] },

  { id: 'rc-discharge', track: 'time', title: 'Capacitor discharge', mins: 9, level: 'Intermediate',
    summary: 'Charge a capacitor, cut the supply, and control how fast it drains.',
    concept: `<p>A charged capacitor drains through whatever resistance is across it. Its voltage falls exponentially: after one time constant <b>τ = R × C</b> it is down to <b>37%</b> of where it started. Camera flashes, power-on delays and blinking circuits all use this curve.</p>`,
    formula: ['V(t) = V₀ · e^(−t/τ)', 'τ = R × C'],
    start: L => [...L(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'R', x1: 520, y1: 220, x2: 640, y2: 220, v: 100 }, { t: 'W', x1: 640, y1: 220, x2: 860, y2: 220 }, { t: 'C', x1: 640, y1: 220, x2: 640, y2: 380, v: 100e-6 }, { t: 'R', x1: 860, y1: 220, x2: 860, y2: 460, v: 10000 }, { t: 'W', x1: 640, y1: 380, x2: 640, y2: 540 }, { t: 'W', x1: 860, y1: 460, x2: 860, y2: 540 }, { t: 'W', x1: 860, y1: 540, x2: 640, y2: 540 }, { t: 'W', x1: 640, y1: 540, x2: 340, y2: 540 }],
    sel: 'C',
    steps: [
      { text: 'Close the switch and charge the capacitor above 8 V.', hint: 'Click the switch. R1 is small, so it charges in a fraction of a second.', check: c => c.all('C').some(k => c.V(k) >= 8) },
      { text: 'Open the switch and let it drain through R2 to about 37% (below 3.4 V).', hint: 'τ = 10 kΩ × 100 µF = 1 s, so this takes about a second.', check: c => c.all('S').every(s => !s.on) && c.all('C').some(k => c.V(k) <= 3.4) },
      { text: 'Make the discharge three times slower (τ = 3 s ± 10%).', hint: 'Triple R2 or triple C.', check: c => { const r = c.byName('R2'), k = c.first('C'); return r && k && near(r.v * k.v, 2.7, 3.3); } },
    ],
    quiz: [
      { q: 'After one τ, a discharging capacitor is at…', o: ['0%', '37%', '63%', '50%'], a: 1, why: 'e⁻¹ ≈ 0.368.' },
      { q: '22 kΩ and 47 µF give τ ≈', o: ['0.1 s', '1 s', '10 s', '1 ms'], a: 1, why: '22 000 × 0.000 047 ≈ 1.03 s.' },
      { q: 'About how long until a capacitor is effectively empty?', o: ['1 τ', '2 τ', '5 τ', '100 τ'], a: 2, why: 'After 5 τ less than 1% remains.' },
    ] },

  { id: 'storage', track: 'time', title: 'Stored energy keeps an LED glowing', mins: 7, level: 'Intermediate',
    summary: 'Power an LED from a capacitor after the battery disconnects.',
    concept: `<p>A charged capacitor is a tiny, fast battery. When the supply disconnects, it discharges through whatever is connected. A bigger capacitance stores more charge (Q = C × V), so the glow lasts longer.</p>`,
    formula: ['Q = C × V', 'E = ½ C V²'],
    start: () => window.CS.EXAMPLES[6].parts,
    sel: 'D',
    steps: [
      { text: 'Open the switch to disconnect the battery.', hint: 'Click the switch.', check: c => c.all('S').some(s => !s.on) },
      { text: 'Watch the LED stay lit from the capacitor alone (above 1 mA with the switch open).', hint: 'Open the switch while the capacitor is charged. Close it again to recharge.', check: c => c.all('S').every(s => !s.on) && c.all('D').some(d => c.I(d) > 0.001) },
      { text: 'Make the glow last longer: use a capacitor of at least 2200 µF.', hint: 'Select the capacitor and type 2200u.', check: c => c.all('C').some(k => k.v >= 2.2e-3) },
    ],
    quiz: [
      { q: 'Doubling C at the same voltage doubles…', o: ['the voltage', 'the stored charge', 'the LED’s forward voltage', 'nothing'], a: 1, why: 'Q = C × V.' },
      { q: 'Energy in 1000 µF at 9 V?', o: ['4.5 mJ', '40.5 mJ', '81 mJ', '9 J'], a: 1, why: '½ × 0.001 × 81 = 0.0405 J.' },
      { q: 'Why does the LED fade instead of switching off instantly?', o: ['The LED stores light', 'The capacitor voltage falls gradually', 'The switch is slow', 'Ground drifts'], a: 1, why: 'As charge leaves, V_C falls, and the LED current falls with it.' },
    ] },

  /* ---------------- Design challenges ---------------- */
  { id: 'indicator', track: 'design', title: 'Design: 9 V power indicator', mins: 10, level: 'Intermediate',
    summary: 'Specify a green indicator LED that meets current and power limits.',
    concept: `<p>Real designs come with constraints. Here: a <b>green</b> LED on a 9 V rail at <b>10–15 mA</b>, with a resistor that stays within its <b>¼ W</b> rating. Calculate first, build second, then verify with the simulation.</p>`,
    formula: ['R = (9 − V_f) ÷ I', 'P_R = I² × R'],
    start: L => RAILS(L, 9),
    steps: [
      { text: 'Place a green LED between the rails (choose green in the Inspector).', hint: 'Drop an LED, select it, and click the green color swatch.', check: c => c.all('D').some(d => d.color === 'green') },
      { text: 'Add a series resistor so the green LED runs at 10–15 mA.', hint: 'Green V_f ≈ 2.1 V: (9 − 2.1) ÷ 0.0125 ≈ 550 Ω.', check: c => c.all('D').some(d => d.color === 'green' && !d.burnt && near(c.I(d), 0.010, 0.015)) },
      { text: 'Verify every resistor stays below ¼ W.', hint: 'Select the resistor: the Power reading must be under 250 mW.', check: c => c.all('D').some(d => d.color === 'green' && !d.burnt && near(c.I(d), 0.010, 0.015)) && c.all('R').every(r => c.I(r) * c.V(r) < 0.25) && c.selT() === 'R' },
    ],
    quiz: [
      { q: 'A 470 Ω resistor carries 20 mA. Power?', o: ['9.4 mW', '188 mW', '0.94 W', '9.4 W'], a: 1, why: '0.02² × 470 = 0.188 W.' },
      { q: 'Your calculated resistor is 548 Ω. Sensible standard (E12) choice?', o: ['470 Ω', '560 Ω', '1 kΩ', '100 Ω'], a: 1, why: '560 Ω is the closest E12 value and keeps current slightly lower.' },
      { q: 'Which LED color has the highest forward voltage?', o: ['Red', 'Yellow', 'Green', 'Blue'], a: 3, why: 'Blue and white LEDs need about 3 V.' },
    ] },

  { id: 'reference', track: 'design', title: 'Design: 2.5 V reference', mins: 12, level: 'Advanced',
    summary: 'A precise, low-power divider using only standard resistor values.',
    concept: `<p>Make <b>2.5 V ± 0.05 V</b> from 9 V, draw less than <b>0.5 mA</b>, and use only <b>E12</b> resistor values (1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2 × 10ⁿ). This is the kind of trade-off engineers make every day.</p>`,
    formula: ['V_out = 9 × R_b ÷ (R_t + R_b) = 2.5', 'R_t ÷ R_b = 2.6'],
    start: L => RAILS(L, 9),
    steps: [
      { text: 'Build a divider whose midpoint sits at 2.5 V (±0.05 V).', hint: 'You need R_top ÷ R_bottom = 2.6.', check: c => divOK(c, 9, 2.5, 0.05) },
      { text: 'Keep the output and bring the supply current under 0.5 mA.', hint: 'Total resistance must exceed 18 kΩ.', check: c => divOK(c, 9, 2.5, 0.05) && c.I(c.first('V')) < 0.0005 },
      { text: 'Use only E12 standard values, still meeting both limits.', hint: '3.9 and 1.5 are both E12 values, and 3.9 ÷ 1.5 = 2.6. Scale them by 10.', check: c => divOK(c, 9, 2.5, 0.05) && c.I(c.first('V')) < 0.0005 && c.all('R').every(r => isE12(r.v)) },
    ],
    quiz: [
      { q: 'Why must a reference divider draw little current?', o: ['To raise the voltage', 'Battery life and less self-heating', 'It makes it AC', 'No reason'], a: 1, why: 'Every milliamp in the divider is wasted power.' },
      { q: 'Connecting a 1 kΩ load to a 39k/15k divider output will…', o: ['raise V_out', 'pull V_out down a lot', 'have no effect', 'reverse it'], a: 1, why: 'The load appears in parallel with the bottom resistor, so loading matters.' },
      { q: 'Which is an E12 value?', o: ['5.1 kΩ', '3.9 kΩ', '7.5 kΩ', '2.0 kΩ'], a: 1, why: '3.9 is in the E12 series; the others are E24 values.' },
    ] },
];

// a working divider: a resistor sits between ground (0 V) and a midpoint at V_out, carrying the same current as
// a resistor that drops the rest of the supply. Uses the solved node voltages at each end (va / vb).
function divOK(c, vin, vout, tol) {
  const rs = c.all('R').filter(r => c.I(r) > 1e-6);
  const lo = r => Math.min(A(r.va || 0), A(r.vb || 0)), hi = r => Math.max(A(r.va || 0), A(r.vb || 0));
  return rs.some(b => lo(b) < 0.02 && near(hi(b), vout - tol, vout + tol) &&
    rs.some(t => t !== b && near(c.V(t), vin - vout - tol * 2, vin - vout + tol * 2) && A(c.I(t) - c.I(b)) < 0.02 * c.I(b) + 1e-6));
}

const GLOSSARY = [
  ['Voltage (V)', 'The electrical push between two points, measured in volts.'],
  ['Current (I)', 'The rate charge flows, in amperes. 1 mA = 0.001 A.'],
  ['Resistance (R)', 'Opposition to current, in ohms (Ω). 1 kΩ = 1000 Ω.'],
  ['Ohm’s law', 'V = I × R: the link between voltage, current and resistance.'],
  ['Series', 'Parts in one chain: same current, voltages add up.'],
  ['Parallel', 'Parts across the same two nodes: same voltage, currents add up.'],
  ['Node', 'A point where parts connect; everything on it has one voltage.'],
  ['Ground', 'The 0 V reference every other voltage is measured from.'],
  ['Forward voltage (V_f)', 'The voltage an LED or diode needs before it conducts.'],
  ['Time constant (τ)', 'R × C or L ÷ R: how quickly a circuit settles (63% after 1 τ).'],
  ['Capacitor', 'Stores energy in an electric field; voltage can’t jump instantly.'],
  ['Inductor', 'Stores energy in a magnetic field; current can’t jump instantly.'],
  ['Voltage divider', 'Two series resistors that output a fixed fraction of the supply.'],
  ['Power (P)', 'Energy per second: P = V × I = I² R, in watts.'],
  ['E12 series', 'Twelve standard resistor values per decade: 1.0, 1.2 … 8.2.'],
  ['Kirchhoff’s laws', 'Currents into a node sum to zero; voltages around a loop sum to zero.'],
];

window.CURRICULUM = { TRACKS, LESSONS, GLOSSARY, isE12, divOK };
})();
