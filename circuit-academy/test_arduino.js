const A = require('./arduino.js');
let fails = 0; const ok = (n, v, extra) => { console.log(v ? 'PASS' : 'FAIL', n, extra !== undefined ? '→ ' + extra : ''); if (!v) fails++; };
// 1. Blink: pin 13 toggles every 1000 ms
let r = A.runFor(`void setup(){ pinMode(LED_BUILTIN, OUTPUT); }
void loop(){ digitalWrite(LED_BUILTIN, HIGH); delay(1000); digitalWrite(LED_BUILTIN, LOW); delay(1000); }`, 5000);
const t13 = r.board.log.filter(e => e.pin === 13).map(e => [Math.round(e.t / 1000), e.v]);
ok('blink toggles at 1 s', JSON.stringify(t13.slice(0, 5)) === JSON.stringify([[0, 1], [1000, 0], [2000, 1], [3000, 0], [4000, 1]]), JSON.stringify(t13.slice(0, 5)));
// 2. Uno int overflow + integer division + warnings
r = A.runFor(`int a = 30000; void setup(){ Serial.begin(9600); a = a + 5000; Serial.println(a); Serial.println(7/2); Serial.println(7.0/2); Serial.println(7/2.0, 3); long b = 30000L + 5000; Serial.println(b); unsigned long m = millis(); byte x = 300; Serial.println(x); }
void loop(){ }`, 10);
ok('int wraps like an Uno (35000 → -30536)', r.board.serial.split('\n')[0] === '-30536', JSON.stringify(r.board.serial));
ok('7/2 = 3 and 7.0/2 = 3.50 and 3 decimals', r.board.serial.split('\n').slice(1, 4).join('|') === '3|3.50|3.500');
ok('long holds 35000; byte 300 → 44', r.board.serial.split('\n').slice(4, 6).join('|') === '35000|44');
ok('overflow warning raised', r.board.warnings.some(w => /overflowed/.test(w)), r.board.warnings[0]);
// 3. button with INPUT_PULLUP and if/else
r = A.runFor(`const int btn = 2; const int led = 13;
void setup(){ pinMode(btn, INPUT_PULLUP); pinMode(led, OUTPUT); }
void loop(){ if (digitalRead(btn) == LOW) { digitalWrite(led, HIGH); } else { digitalWrite(led, LOW); } delay(10); }`, 300, { inputs: { 2: t => !(t > 100000 && t < 200000) } });
const l = r.board.log.filter(e => e.pin === 13).map(e => [Math.round(e.t / 1000), e.v]);
ok('button press lights LED between 100–200 ms', l.length >= 2 && l.some(x => x[1] === 1 && x[0] >= 100 && x[0] <= 115) && l.some(x => x[1] === 0 && x[0] >= 200 && x[0] <= 215), JSON.stringify(l));
// 4. analogRead + map + analogWrite PWM
r = A.runFor(`void setup(){ pinMode(9, OUTPUT); } void loop(){ int v = analogRead(A0); int b = map(v, 0, 1023, 0, 255); analogWrite(9, b); delay(5); }`, 20, { analog: { 14: 512 } });
ok('pot 512 → PWM 127', r.board.pwm[9] === 127, r.board.pwm[9]);
// 5. ultrasonic pulseIn → distance
r = A.runFor(`const int trig = 9, echo = 10; void setup(){ Serial.begin(9600); pinMode(trig, OUTPUT); pinMode(echo, INPUT); }
void loop(){ digitalWrite(trig, LOW); delayMicroseconds(2); digitalWrite(trig, HIGH); delayMicroseconds(10); digitalWrite(trig, LOW);
 long d = pulseIn(echo, HIGH); float cm = d * 0.034 / 2; Serial.print("Distance: "); Serial.print(cm); Serial.println(" cm"); delay(100); }`, 150, { distance: 25 });
ok('ultrasonic prints ~25 cm', /Distance: 24\.\d\d cm|Distance: 25\.\d\d cm/.test(r.board.serial), r.board.serial.split('\n')[0]);
// 6. servo sweep with for loops
r = A.runFor(`#include <Servo.h>
Servo s; void setup(){ s.attach(9); } void loop(){ for (int a = 0; a <= 180; a += 10) { s.write(a); delay(15); } for (int a = 180; a >= 0; a -= 10) { s.write(a); delay(15); } }`, 600);
const angs = r.board.log.filter(e => e.servo !== undefined).map(e => e.servo);
ok('servo sweeps 0→180→0', angs[0] === 0 && angs.includes(180) && angs.slice(angs.indexOf(180)).includes(170) && angs.lastIndexOf(0) > angs.indexOf(180), angs.slice(0, 22).join(','));
// 7. functions, arrays, switch, while/break, #define, String concat, ternary
r = A.runFor(`#define N 5
int vals[N] = {3, 9, 4, 1, 7};
int biggest(int a[], int n){ int m = a[0]; for (int i = 1; i < n; i++) if (a[i] > m) m = a[i]; return m; }
String label(int x){ switch (x) { case 1: return "one"; case 9: return "nine"; default: return "other"; } }
void setup(){ Serial.begin(9600); int m = biggest(vals, N); Serial.println("max=" + String(m)); Serial.println(label(m)); int k = 0; while (true) { k++; if (k >= 4) break; } Serial.println(k > 3 ? "k ok" : "k bad"); Serial.println(255, HEX); Serial.println(5, BIN); }
void loop(){}`, 10);
ok('functions/arrays/switch/while/String/HEX', r.board.serial === 'max=9\nnine\nk ok\nFF\n101\n', JSON.stringify(r.board.serial));
// 8. millis-based blink without delay
r = A.runFor(`unsigned long last = 0; int st = LOW; void setup(){ pinMode(8, OUTPUT); } void loop(){ if (millis() - last >= 250) { last = millis(); st = !st; digitalWrite(8, st); } }`, 1100);
const t8 = r.board.log.filter(e => e.pin === 8).map(e => Math.round(e.t / 1000));
ok('millis() blink-without-delay toggles every 250 ms', t8.length >= 4 && Math.abs(t8[1] - t8[0] - 250) <= 2, t8.join(','));
// 9. serial input (Bluetooth car style)
const b = A.TestBoard(); b.serialIn = [...'F'].map(c => c.charCodeAt(0));
let c = A.compile(`char cmd; void setup(){ Serial.begin(9600); pinMode(5, OUTPUT); } void loop(){ if (Serial.available() > 0) { cmd = Serial.read(); if (cmd == 'F') digitalWrite(5, HIGH); } }`);
A.Runner(c.ast, b).runUntil(20000);
ok('Serial.read command drives a pin', b.pins[5] === 1);
// 10. friendly compile errors
const err = s => { const c = A.compile(s); return c.ok ? null : c.errors[0]; };
let e = err(`void setup(){ pinMode(13, OUTPUT) }\nvoid loop(){}`); ok('missing semicolon names line 1', e && e.line === 1 && /semicolon/.test(e.msg), e && e.msg);
e = err(`int ledPin = 13;\nvoid setup(){\n  pinMode(ledpin, OUTPUT);\n}\nvoid loop(){}`); ok('undeclared variable suggests ledPin (line 3)', e && e.line === 3 && /ledPin/.test(e.msg), e && e.msg);
e = err(`void setup(){ }`); ok('missing loop() reported', e && /loop\(\)/.test(e.msg), e && e.msg);
e = err(`void setup(){ if (1) { \n}\nvoid loop(){}`); ok('unclosed brace reported', !!e, e && `line ${e.line}: ${e.msg}`);
c = A.compile(`int x; void setup(){ if (x = 5) { } digitalWrite(7, HIGH); analogWrite(7, 100); Serial.println(1); } void loop(){}`);
ok('lint: = in if, missing pinMode, non-PWM pin, Serial.begin missing', c.warnings.length >= 4, c.warnings.map(w => w.msg.slice(0, 30)).join(' | '));
// 11. infinite loop without delay is contained (budget), clock still advances
c = A.compile(`void setup(){} void loop(){ int x = 0; x++; }`); const bb = A.TestBoard(); const rr = A.Runner(c.ast, bb).runUntil(1e9, 50000);
ok('busy loop returns control (no freeze)', rr.busy === true);
// 12. runtime: array out of bounds warning, division by zero warning
r = A.runFor(`int a[3]; void setup(){ a[5] = 1; int z = 0; int q = 10 / z; } void loop(){}`, 5);
ok('out-of-bounds + divide-by-zero warnings', r.board.warnings.length === 2, r.board.warnings.map(w => w.slice(0, 40)).join(' | '));
console.log(fails ? fails + ' FAILED' : 'ALL ARDUINO TESTS PASS');
