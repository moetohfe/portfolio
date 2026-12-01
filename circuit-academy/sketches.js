/* ===== Circuit Academy · Arduino Studio content: example projects and auto-graded exercises =====
   hw: the virtual hardware wired to the Uno for that sketch. Exercises are graded by running the student's
   sketch on a headless board (ARDUINO.runFor) with scripted inputs and checking the recorded outputs. */
(function () {
'use strict';
const ROBOT = { type: 'robot', ena: 5, in1: 7, in2: 8, enb: 6, in3: 9, in4: 4, trig: 11, echo: 12, irL: 2, irR: 3 };
const EX = [
  { id: 'blink', title: 'Blink', level: 'Beginner', cat: 'Basics', learn: 'pinMode, digitalWrite and delay', hw: [{ type: 'led', pin: 13, color: 'red', label: 'On-board LED (pin 13)' }],
    code: `// Blink: the "hello world" of Arduino
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);   // pin 13 drives the on-board LED
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH); // 5 V on pin 13: LED on
  delay(1000);                     // wait one second
  digitalWrite(LED_BUILTIN, LOW);  // 0 V: LED off
  delay(1000);
}
`, explain: [['pinMode(LED_BUILTIN, OUTPUT)', 'Pins start as inputs. OUTPUT lets the pin drive current into the LED.'], ['loop()', 'Runs forever after setup(). Each pass is one on/off blink.'], ['delay(1000)', 'Pauses for 1000 ms. While waiting, the board does nothing else.']] },
  { id: 'button', title: 'Button controls an LED', level: 'Beginner', cat: 'Basics', learn: 'digitalRead and INPUT_PULLUP', hw: [{ type: 'button', pin: 2, label: 'Push button (pin 2 → GND)' }, { type: 'led', pin: 13, color: 'green', label: 'LED (pin 13)' }],
    code: `// Hold the button to light the LED
const int buttonPin = 2;
const int ledPin = 13;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP); // internal resistor holds the pin HIGH
  pinMode(ledPin, OUTPUT);
}

void loop() {
  // pressed = connected to GND = LOW
  if (digitalRead(buttonPin) == LOW) {
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}
`, explain: [['INPUT_PULLUP', 'Turns on a 20–50 kΩ resistor inside the chip that pulls the pin up to 5 V, so an unpressed button reads HIGH, not random noise.'], ['== LOW', 'The button connects the pin to ground, so pressed reads LOW. This “inverted” logic is normal.']] },
  { id: 'fade', title: 'Fade with PWM', level: 'Beginner', cat: 'Basics', learn: 'analogWrite and pulse-width modulation', hw: [{ type: 'led', pin: 9, color: 'blue', label: 'LED (pin 9, PWM)' }],
    code: `// Smoothly fade an LED using PWM
const int led = 9;   // must be a PWM pin: 3, 5, 6, 9, 10 or 11
int brightness = 0;
int step = 5;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  analogWrite(led, brightness);   // 0 = off … 255 = fully on
  brightness = brightness + step;
  if (brightness <= 0 || brightness >= 255) {
    step = -step;                 // reverse direction at the ends
  }
  delay(30);
}
`, explain: [['analogWrite', 'Switches the pin on and off 490 times a second. The fraction of time it is on (the duty cycle) sets the apparent brightness.'], ['step = -step', 'Flips the direction so the LED fades back down.']] },
  { id: 'traffic', title: 'Traffic light', level: 'Beginner', cat: 'Basics', learn: 'sequencing outputs with timing', hw: [{ type: 'led', pin: 10, color: 'red', label: 'Red (pin 10)' }, { type: 'led', pin: 9, color: 'yellow', label: 'Yellow (pin 9)' }, { type: 'led', pin: 8, color: 'green', label: 'Green (pin 8)' }],
    code: `// A traffic light: green → yellow → red
const int RED = 10, YELLOW = 9, GREEN = 8;

void light(int pin, int ms) {
  digitalWrite(RED, pin == RED);
  digitalWrite(YELLOW, pin == YELLOW);
  digitalWrite(GREEN, pin == GREEN);
  delay(ms);
}

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
}

void loop() {
  light(GREEN, 3000);
  light(YELLOW, 1000);
  light(RED, 3000);
}
`, explain: [['void light(int pin, int ms)', 'A function you write once and call three times: it turns exactly one lamp on.'], ['pin == RED', 'A comparison is 1 (true) or 0 (false), which digitalWrite treats as HIGH or LOW.']] },
  { id: 'pot', title: 'Potentiometer dimmer', level: 'Beginner', cat: 'Sensors', learn: 'analogRead, map and the Serial Monitor', hw: [{ type: 'pot', pin: 14, label: 'Potentiometer (A0)' }, { type: 'led', pin: 9, color: 'yellow', label: 'LED (pin 9, PWM)' }],
    code: `// Turn the knob to dim the LED
void setup() {
  Serial.begin(9600);
  pinMode(9, OUTPUT);
}

void loop() {
  int reading = analogRead(A0);                  // 0–1023
  int brightness = map(reading, 0, 1023, 0, 255); // rescale to 0–255
  analogWrite(9, brightness);
  Serial.print("Knob: ");
  Serial.print(reading);
  Serial.print("  Brightness: ");
  Serial.println(brightness);
  delay(100);
}
`, explain: [['analogRead(A0)', 'The 10-bit converter turns 0–5 V into a number from 0 to 1023.'], ['map()', 'Rescales one range to another with whole-number maths.'], ['Serial.println', 'Sends text to the Serial Monitor below, the main way to see inside a running sketch.']] },
  { id: 'nightlight', title: 'Automatic night light', level: 'Beginner', cat: 'Sensors', learn: 'thresholds with a light sensor (LDR)', hw: [{ type: 'ldr', pin: 14, label: 'Light sensor (LDR divider on A0)' }, { type: 'led', pin: 13, color: 'white', label: 'Lamp LED (pin 13)' }],
    code: `// Turn a lamp on when it gets dark
const int threshold = 300;   // tune this for your room

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
}

void loop() {
  int light = analogRead(A0);    // bright ≈ 900, dark ≈ 100
  Serial.println(light);
  if (light < threshold) {
    digitalWrite(13, HIGH);      // dark: lamp on
  } else {
    digitalWrite(13, LOW);
  }
  delay(200);
}
`, explain: [['threshold', 'One number decides “dark”. Real projects add hysteresis (two thresholds) so the lamp doesn’t flicker at dusk.']] },
  { id: 'temp', title: 'Temperature monitor', level: 'Intermediate', cat: 'Sensors', learn: 'converting sensor voltage to °C with floats', hw: [{ type: 'temp', pin: 14, label: 'TMP36 sensor (A0)' }, { type: 'led', pin: 13, color: 'red', label: 'Overheat LED (pin 13)' }],
    code: `// TMP36: 10 mV per °C with a 500 mV offset
void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
}

void loop() {
  int raw = analogRead(A0);
  float volts = raw * 5.0 / 1023.0;
  float celsius = (volts - 0.5) * 100.0;
  Serial.print("Temperature: ");
  Serial.print(celsius, 1);
  Serial.println(" C");
  digitalWrite(13, celsius > 30.0);   // warning above 30 °C
  delay(500);
}
`, explain: [['raw * 5.0 / 1023.0', 'Using 5.0 (a float) avoids integer division, which would throw away the decimals.'], ['(volts - 0.5) * 100.0', 'The TMP36 outputs 0.5 V at 0 °C and adds 10 mV per degree.']] },
  { id: 'motion', title: 'Motion alarm', level: 'Intermediate', cat: 'Sensors', learn: 'PIR sensors, tone() and state', hw: [{ type: 'pir', pin: 2, label: 'PIR motion sensor (pin 2)' }, { type: 'buzzer', pin: 8, label: 'Buzzer (pin 8)' }, { type: 'led', pin: 13, color: 'red', label: 'Alarm LED (pin 13)' }],
    code: `// Sound an alarm when the PIR sensor sees motion
const int pir = 2, buzzer = 8, led = 13;

void setup() {
  Serial.begin(9600);
  pinMode(pir, INPUT);
  pinMode(led, OUTPUT);
}

void loop() {
  if (digitalRead(pir) == HIGH) {
    Serial.println("Motion detected!");
    digitalWrite(led, HIGH);
    tone(buzzer, 1000);   // 1 kHz beep
    delay(500);
    noTone(buzzer);
    delay(500);
  } else {
    digitalWrite(led, LOW);
    noTone(buzzer);
  }
}
`, explain: [['digitalRead(pir) == HIGH', 'A PIR module outputs HIGH while it senses moving body heat.'], ['tone(buzzer, 1000)', 'Generates a 1000 Hz square wave on the buzzer pin.']] },
  { id: 'parking', title: 'Ultrasonic parking sensor', level: 'Intermediate', cat: 'Sensors', learn: 'HC-SR04 timing and pulseIn', hw: [{ type: 'ultra', trig: 9, echo: 10, label: 'HC-SR04 (trig 9, echo 10)' }, { type: 'buzzer', pin: 8, label: 'Buzzer (pin 8)' }],
    code: `// Beep faster as an obstacle gets closer
const int trigPin = 9, echoPin = 10, buzzer = 8;

long readCm() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);     // 10 µs pulse starts a measurement
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long us = pulseIn(echoPin, HIGH); // echo time, there and back
  return us / 58;                   // sound: ~58 µs per cm round trip
}

void setup() {
  Serial.begin(9600);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
}

void loop() {
  long cm = readCm();
  Serial.print(cm);
  Serial.println(" cm");
  if (cm < 50) {
    tone(buzzer, 2000);
    delay(40);
    noTone(buzzer);
    delay(cm * 8);                  // closer = shorter gaps
  } else {
    delay(200);
  }
}
`, explain: [['pulseIn(echoPin, HIGH)', 'Measures how long the echo pin stays HIGH, which is the sound’s round-trip time in microseconds.'], ['us / 58', 'Sound travels about 1 cm per 29 µs, so a round trip takes 58 µs per cm.']] },
  { id: 'servo', title: 'Servo sweep', level: 'Beginner', cat: 'Motion', learn: 'the Servo library and for loops', hw: [{ type: 'servo', pin: 9, label: 'Servo (signal on pin 9)' }],
    code: `#include <Servo.h>
Servo arm;

void setup() {
  arm.attach(9);
}

void loop() {
  for (int angle = 0; angle <= 180; angle += 2) {
    arm.write(angle);
    delay(15);
  }
  for (int angle = 180; angle >= 0; angle -= 2) {
    arm.write(angle);
    delay(15);
  }
}
`, explain: [['arm.write(angle)', 'A hobby servo turns to an angle between 0° and 180° set by the pulse width on its signal wire.']] },
  { id: 'arm', title: 'Robotic arm joint (knob control)', level: 'Intermediate', cat: 'Motion', learn: 'mapping a sensor to an actuator', hw: [{ type: 'pot', pin: 14, label: 'Control knob (A0)' }, { type: 'servo', pin: 9, label: 'Shoulder servo (pin 9)' }],
    code: `// One joint of a robotic arm, controlled by a knob
#include <Servo.h>
Servo shoulder;

void setup() {
  shoulder.attach(9);
  Serial.begin(9600);
}

void loop() {
  int knob = analogRead(A0);
  int angle = map(knob, 0, 1023, 15, 165);  // keep away from the end stops
  shoulder.write(angle);
  Serial.println(angle);
  delay(20);
}
`, explain: [['map(knob, 0, 1023, 15, 165)', 'Limiting the range protects the arm’s mechanics from hitting its end stops.']] },
  { id: 'obstacle', title: 'Obstacle-avoiding robot', level: 'Advanced', cat: 'Robots', learn: 'motor drivers, sensing and decisions', hw: [Object.assign({ mode: 'obstacle', label: 'Robot: L298N motors + HC-SR04' }, ROBOT)],
    code: `// Drive forward; when something is close, back up and turn
const int ENA = 5, IN1 = 7, IN2 = 8;   // left motor
const int ENB = 6, IN3 = 9, IN4 = 4;   // right motor
const int TRIG = 11, ECHO = 12;

void drive(int left, int right) {      // -255 … 255 for each side
  digitalWrite(IN1, left > 0);  digitalWrite(IN2, left < 0);
  digitalWrite(IN3, right > 0); digitalWrite(IN4, right < 0);
  analogWrite(ENA, abs(left));  analogWrite(ENB, abs(right));
}

long distanceCm() {
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECHO, HIGH, 30000) / 58;
}

void setup() {
  int outs[] = {ENA, IN1, IN2, ENB, IN3, IN4, TRIG};
  for (int i = 0; i < 7; i++) pinMode(outs[i], OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

void loop() {
  long d = distanceCm();
  if (d > 0 && d < 25) {
    Serial.println("Obstacle! Turning");
    drive(-160, -160); delay(300);    // back up
    drive(170, -170);  delay(350);    // spin right
  } else {
    drive(200, 200);                  // straight ahead
  }
  delay(30);
}
`, explain: [['IN1/IN2', 'An H-bridge (L298N) needs two direction pins per motor: one HIGH and one LOW sets the direction.'], ['ENA/ENB', 'PWM on the enable pins sets each motor’s speed.'], ['pulseIn(…, 30000)', 'The timeout stops the robot freezing when nothing echoes back. It returns 0, so the code checks d > 0.']] },
  { id: 'linefollow', title: 'Line-following robot', level: 'Advanced', cat: 'Robots', learn: 'two-sensor steering logic', hw: [Object.assign({ mode: 'line', label: 'Robot: L298N motors + 2 IR line sensors' }, ROBOT)],
    code: `// Follow a black line with two IR sensors (HIGH = sensor over black)
const int ENA = 5, IN1 = 7, IN2 = 8;
const int ENB = 6, IN3 = 9, IN4 = 4;
const int IR_LEFT = 2, IR_RIGHT = 3;

void drive(int left, int right) {
  digitalWrite(IN1, left > 0);  digitalWrite(IN2, left < 0);
  digitalWrite(IN3, right > 0); digitalWrite(IN4, right < 0);
  analogWrite(ENA, abs(left));  analogWrite(ENB, abs(right));
}

void setup() {
  int outs[] = {ENA, IN1, IN2, ENB, IN3, IN4};
  for (int i = 0; i < 6; i++) pinMode(outs[i], OUTPUT);
  pinMode(IR_LEFT, INPUT);
  pinMode(IR_RIGHT, INPUT);
}

void loop() {
  int L = digitalRead(IR_LEFT);
  int R = digitalRead(IR_RIGHT);
  if (L == LOW && R == LOW) {
    drive(150, 150);        // line between the sensors: go straight
  } else if (L == HIGH && R == LOW) {
    drive(20, 170);         // line under the left sensor: steer left
  } else if (L == LOW && R == HIGH) {
    drive(170, 20);         // steer right
  } else {
    drive(120, 120);        // both on black (a junction): keep going
  }
  delay(5);
}
`, explain: [['L == HIGH && R == LOW', 'The line has drifted under the left sensor, so slow the left wheel to turn back onto it.'], ['delay(5)', 'A short loop keeps corrections small and frequent, which makes driving smooth.']] },
  { id: 'btcar', title: 'Bluetooth-controlled car', level: 'Intermediate', cat: 'Robots', learn: 'commands over Serial (as an HC-05 sends them)', hw: [Object.assign({ mode: 'free', label: 'Robot: L298N motors (commands via Serial)' }, ROBOT)],
    code: `// Drive with letters sent over Serial (an HC-05 Bluetooth module sends exactly this)
// Type F, B, L, R or S in the Serial Monitor box and press Send.
const int ENA = 5, IN1 = 7, IN2 = 8;
const int ENB = 6, IN3 = 9, IN4 = 4;

void drive(int left, int right) {
  digitalWrite(IN1, left > 0);  digitalWrite(IN2, left < 0);
  digitalWrite(IN3, right > 0); digitalWrite(IN4, right < 0);
  analogWrite(ENA, abs(left));  analogWrite(ENB, abs(right));
}

void setup() {
  int outs[] = {ENA, IN1, IN2, ENB, IN3, IN4};
  for (int i = 0; i < 6; i++) pinMode(outs[i], OUTPUT);
  Serial.begin(9600);
  Serial.println("Ready: F B L R S");
}

void loop() {
  if (Serial.available() > 0) {
    char c = Serial.read();
    switch (c) {
      case 'F': drive(200, 200);   Serial.println("Forward"); break;
      case 'B': drive(-180, -180); Serial.println("Back");    break;
      case 'L': drive(-150, 150);  Serial.println("Left");    break;
      case 'R': drive(150, -150);  Serial.println("Right");   break;
      case 'S': drive(0, 0);       Serial.println("Stop");    break;
    }
  }
}
`, explain: [['Serial.available()', 'How many characters are waiting. An HC-05 module passes phone app commands straight into the Arduino’s serial port.'], ['switch (c)', 'Picks one action per command letter.']] },
];

/* ---------- auto-graded exercises: run the student's sketch headlessly with scripted inputs ---------- */
const A = () => window.ARDUINO;
const edges = (log, pin) => log.filter(e => e.pin === pin && e.v !== undefined).map(e => ({ t: e.t / 1000, v: e.v }));
const EXR = [
  { id: 'x-fastblink', title: 'Blink twice as fast', level: 'Beginner', hw: EX[0].hw, start: EX[0].code,
    goal: 'Change Blink so the LED on pin 13 is on for 500 ms and off for 500 ms.',
    hint: 'Only the two delay() values need to change.',
    check(src) { const r = A().runFor(src, 4100); if (!r.compile.ok) return { pass: false, msg: 'Fix the compile errors first.' }; const e = edges(r.board.log, 13); const gaps = e.slice(1).map((x, i) => x.t - e[i].t); const good = gaps.length >= 6 && gaps.slice(0, 6).every(g => Math.abs(g - 500) <= 15); return { pass: good, msg: good ? 'Pin 13 now toggles every 500 ms.' : gaps.length < 2 ? 'Pin 13 never toggled. Is it still set as an OUTPUT?' : `Pin 13 toggles every ${gaps.slice(0, 4).map(g => Math.round(g)).join(', ')} ms. Aim for 500.` }; } },
  { id: 'x-traffic', title: 'Pedestrian-safe traffic light', level: 'Beginner', hw: EX[3].hw, start: EX[3].code,
    goal: 'Make the red light last 5 seconds (green 3 s, yellow 1 s), with exactly one lamp on at a time.',
    hint: 'Change the time you pass for RED in loop().',
    check(src) { const r = A().runFor(src, 9500); if (!r.compile.ok) return { pass: false, msg: 'Fix the compile errors first.' }; const on = p => edges(r.board.log, p).filter(x => x.v === 1).map(x => x.t); const offAt = (p, t) => edges(r.board.log, p).find(x => x.v === 0 && x.t > t); const red = on(10)[0]; if (red === undefined) return { pass: false, msg: 'The red lamp (pin 10) never turned on.' }; const off = offAt(10, red); const dur = off ? off.t - red : 9500 - red; const g = on(8)[0], y = on(9)[0]; const ok = Math.abs(dur - 5000) <= 30 && g !== undefined && y !== undefined; return { pass: ok, msg: ok ? 'Red now lasts 5 s.' : `Red lasts ${Math.round(dur)} ms. It should be 5000 ms.` }; } },
  { id: 'x-toggle', title: 'Make the button a toggle', level: 'Intermediate', hw: EX[1].hw, start: EX[1].code,
    goal: 'Each press of the button should flip the LED: press once for on, again for off. Holding the button must not make it flicker.',
    hint: 'Remember the previous reading in a global variable and act only when it changes from HIGH to LOW. Add delay(20) to ignore contact bounce.',
    check(src) { const press = t => !((t > 100e3 && t < 400e3) || (t > 900e3 && t < 1300e3)); const r = A().runFor(src, 1800, { inputs: { 2: press } }); if (!r.compile.ok) return { pass: false, msg: 'Fix the compile errors first.' }; const at = ms => { const e = edges(r.board.log, 13).filter(x => x.t <= ms); return e.length ? e[e.length - 1].v : 0; }; const a = at(380), b = at(800), c = at(1250), d = at(1750); const ok = a === 1 && b === 1 && c === 0 && d === 0; return { pass: ok, msg: ok ? 'One press turns it on and it stays on; the next press turns it off.' : `LED was ${[a, b, c, d].map(x => x ? 'on' : 'off').join(' → ')} at 0.38 s, 0.8 s, 1.25 s and 1.75 s (pressed 0.1–0.4 s and 0.9–1.3 s). Expected on → on → off → off.` }; } },
  { id: 'x-dimmer', title: 'Dimmer with a dead zone', level: 'Intermediate', hw: EX[4].hw, start: EX[4].code,
    goal: 'Keep the LED fully off while the knob reads below 100; above that, map 100–1023 to brightness 0–255.',
    hint: 'Use an if: below 100 write 0, otherwise map(reading, 100, 1023, 0, 255).',
    check(src) { const knob = t => t < 300e3 ? 50 : t < 600e3 ? 100 : t < 900e3 ? 561 : 1023; const r = A().runFor(src, 1200, { analog: { 14: knob } }); if (!r.compile.ok) return { pass: false, msg: 'Fix the compile errors first.' }; const pw = ms => { const e = r.board.log.filter(x => x.pin === 9 && x.pwm !== undefined && x.t / 1000 <= ms); return e.length ? e[e.length - 1].pwm : 0; }; const v = [pw(280), pw(580), pw(880), pw(1180)]; const ok = v[0] === 0 && v[1] === 0 && Math.abs(v[2] - 127) <= 2 && v[3] === 255; return { pass: ok, msg: ok ? 'Dead zone and full range both work.' : `Brightness was ${v.join(', ')} for knob 50, 100, 561, 1023. Expected 0, 0, ≈127, 255.` }; } },
  { id: 'x-parking', title: 'Parking warning', level: 'Intermediate', hw: [{ type: 'ultra', trig: 9, echo: 10, label: 'HC-SR04 (trig 9, echo 10)' }, { type: 'buzzer', pin: 8, label: 'Buzzer (pin 8)' }],
    start: `const int trigPin = 9, echoPin = 10, buzzer = 8;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
}

void loop() {
  // 1. measure the distance in cm
  // 2. if it's under 20 cm, tone(buzzer, 1500); otherwise noTone(buzzer);
  delay(50);
}
`,
    goal: 'Sound the buzzer continuously (1500 Hz) while an obstacle is closer than 20 cm, and stay silent otherwise.',
    hint: 'Trigger with a 10 µs HIGH pulse, read pulseIn(echoPin, HIGH), divide by 58 for centimetres.',
    check(src) { const dist = t => t < 500e3 ? 60 : t < 1000e3 ? 12 : 35; const r = A().runFor(src, 1500, { distance: dist }); if (!r.compile.ok) return { pass: false, msg: 'Fix the compile errors first.' }; const tn = ms => { const e = r.board.log.filter(x => x.pin === 8 && x.tone !== undefined && x.t / 1000 <= ms); return e.length ? e[e.length - 1].tone : 0; }; const v = [tn(450), tn(950), tn(1450)]; const ok = v[0] === 0 && v[1] === 1500 && v[2] === 0; return { pass: ok, msg: ok ? 'Silent at 60 cm, beeping at 12 cm, silent again at 35 cm.' : `Buzzer at 60 cm / 12 cm / 35 cm: ${v.map(x => x ? x + ' Hz' : 'silent').join(', ')}.` }; } },
  { id: 'x-debug', title: 'Debug: the LED never lights', level: 'Beginner', hw: EX[1].hw,
    start: `// This sketch has two bugs. The LED should light while the button is held.
int buttonPin = 2;
int ledPin = 13;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(buttonPin) = LOW) {
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}
`,
    goal: 'Find and fix both bugs so the LED on pin 13 lights only while the button is held.',
    hint: 'One bug is in the if condition (compare, don’t assign). The other is something setup() forgets to do for the LED pin.',
    check(src) { const c = A().compile(src); if (!c.ok) return { pass: false, msg: `Still a compile error on line ${c.errors[0].line}: ${c.errors[0].msg}` }; if (!/pinMode\s*\(\s*(ledPin|13)\s*,\s*OUTPUT/.test(src)) return { pass: false, msg: 'The LED pin is still never set as an OUTPUT.' }; const press = t => !(t > 100e3 && t < 300e3); const r = A().runFor(src, 500, { inputs: { 2: press } }); const at = ms => { const e = edges(r.board.log, 13).filter(x => x.t <= ms); return e.length ? e[e.length - 1].v : 0; }; const ok = at(90) === 0 && at(280) === 1 && at(480) === 0; return { pass: ok, msg: ok ? 'Both bugs fixed: the LED follows the button.' : 'The LED doesn’t follow the button yet.' }; } },
];
window.SKETCHES = { EX, EXR, ROBOT };
})();
