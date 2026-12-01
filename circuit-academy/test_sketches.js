global.window = {}; window.ARDUINO = require('./arduino.js'); require('./sketches.js');
const { EX, EXR } = window.SKETCHES; const A = window.ARDUINO;
let fails = 0; const ok = (n, v, x) => { console.log(v ? 'PASS' : 'FAIL', n, x !== undefined ? '→ ' + x : ''); if (!v) fails++; };
EX.forEach(e => { const c = A.compile(e.code); ok('example compiles cleanly: ' + e.id, c.ok && c.warnings.length === 0, c.ok ? c.warnings.map(w => w.msg).join(' | ') : JSON.stringify(c.errors)); const r = A.runFor(e.code, 2000, { distance: 40, analog: { 14: 600 }, inputs: { 2: 0, 3: 0 } }); ok('example runs 2 s: ' + e.id, !r.error, r.error && r.error.message); });
const SOL = {
  'x-fastblink': EX[0].code.replace(/delay\(1000\)/g, 'delay(500)'),
  'x-traffic': EX[3].code.replace('light(RED, 3000)', 'light(RED, 5000)'),
  'x-toggle': `const int buttonPin = 2; const int ledPin = 13; int last = HIGH; int state = LOW;
void setup(){ pinMode(buttonPin, INPUT_PULLUP); pinMode(ledPin, OUTPUT); }
void loop(){ int now = digitalRead(buttonPin); if (last == HIGH && now == LOW) { state = !state; digitalWrite(ledPin, state); delay(20); } last = now; }`,
  'x-dimmer': `void setup(){ pinMode(9, OUTPUT); } void loop(){ int r = analogRead(A0); if (r < 100) analogWrite(9, 0); else analogWrite(9, map(r, 100, 1023, 0, 255)); delay(20); }`,
  'x-parking': `const int trigPin = 9, echoPin = 10, buzzer = 8;
void setup(){ pinMode(trigPin, OUTPUT); pinMode(echoPin, INPUT); }
void loop(){ digitalWrite(trigPin, LOW); delayMicroseconds(2); digitalWrite(trigPin, HIGH); delayMicroseconds(10); digitalWrite(trigPin, LOW); long cm = pulseIn(echoPin, HIGH) / 58; if (cm < 20) tone(buzzer, 1500); else noTone(buzzer); delay(50); }`,
  'x-debug': EXR[5].start.replace('= LOW)', '== LOW)').replace('pinMode(buttonPin, INPUT_PULLUP);', 'pinMode(buttonPin, INPUT_PULLUP);\n  pinMode(ledPin, OUTPUT);'),
};
EXR.forEach(x => { const s = x.check(x.start); ok('starter fails: ' + x.id, !s.pass, s.msg); const g = x.check(SOL[x.id]); ok('solution passes: ' + x.id, g.pass, g.msg); });
console.log(fails ? fails + ' FAILED' : 'ALL SKETCH CHECKS PASS');
