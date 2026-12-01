/* ===== Circuit Academy · Arduino interpreter =====
   Runs real Arduino sketches (the C/C++ subset beginners use) against a virtual board.
   Tokenizer → parser (AST with static types) → generator-based interpreter with a virtual clock, so delay()
   advances simulated time instead of freezing the page. Uno semantics: 16-bit int (wraps at 32767),
   integer division, 8-bit byte, 32-bit long, unsigned types, analogRead 0–1023, PWM 0–255 on pins 3/5/6/9/10/11. */
(function (root) {
'use strict';

/* ---------------- errors ---------------- */
class SketchError extends Error { constructor(msg, line, kind) { super(msg); this.line = line; this.kind = kind || 'error'; } }
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const suggest = (name, pool) => { let best = null, bd = 3; pool.forEach(p => { const d = lev(name.toLowerCase(), p.toLowerCase()); if (d < bd || (d === bd && best === null && d <= 2)) { bd = d; best = p; } }); return best && bd <= Math.max(1, Math.floor(name.length / 3)) ? best : null; };

/* ---------------- tokenizer + tiny preprocessor ---------------- */
const OPS = ['<<=', '>>=', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '::', '->'];
function tokenize(src) {
  const toks = [], defines = {}, includes = []; let i = 0, line = 1; const n = src.length;
  const push = (t, v, extra) => toks.push(Object.assign({ t, v, line }, extra || {}));
  let lineStart = true;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; lineStart = true; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const st = line; i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } if (i >= n) throw new SketchError(`This /* comment is never closed with */`, st); i += 2; continue; }
    if (c === '#' && lineStart) {
      let j = i; while (j < n && src[j] !== '\n') j++; const dir = src.slice(i, j).trim(); i = j;
      let m;
      if ((m = dir.match(/^#\s*include\s*[<"]([^>"]+)[>"]/))) includes.push(m[1].replace(/\.h$/, ''));
      else if ((m = dir.match(/^#\s*define\s+([A-Za-z_]\w*)\s*(.*)$/))) { const body = tokenize(m[2].replace(/\/\/.*$/, '')).toks.filter(t => t.t !== 'eof'); body.forEach(t => t.line = line); defines[m[1]] = body; }
      else if (!/^#\s*(ifndef|ifdef|endif|pragma|if|else|undef)\b/.test(dir)) throw new SketchError(`Unknown preprocessor line “${dir}”`, line);
      continue;
    }
    lineStart = false;
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
      let j = i, isF = false, v;
      if (c === '0' && /[xX]/.test(src[i + 1])) { j += 2; while (/[0-9a-fA-F]/.test(src[j])) j++; v = parseInt(src.slice(i + 2, j), 16); }
      else if (c === '0' && /[bB]/.test(src[i + 1]) && /[01]/.test(src[i + 2])) { j += 2; while (/[01]/.test(src[j])) j++; v = parseInt(src.slice(i + 2, j), 2); }
      else { while (/[0-9]/.test(src[j])) j++; if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) { isF = true; j++; while (/[0-9]/.test(src[j])) j++; } else if (src[j] === '.') { isF = true; j++; } if (/[eE]/.test(src[j]) && /[-+0-9]/.test(src[j + 1])) { isF = true; j += 2; while (/[0-9]/.test(src[j])) j++; } v = parseFloat(src.slice(i, j)); }
      let suf = ''; while (/[uUlLfF]/.test(src[j] || '')) { suf += src[j]; j++; } if (/[fF]/.test(suf)) isF = true;
      push('num', v, { float: isF, long: /[lL]/.test(suf) }); i = j; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i; while (j < n && /\w/.test(src[j])) j++; const w = src.slice(i, j); i = j;
      if (defines[w]) { defines[w].forEach(t => toks.push(Object.assign({}, t, { line }))); continue; }
      push('id', w); continue;
    }
    if (c === '"') { let j = i + 1, s = ''; while (j < n && src[j] !== '"') { if (src[j] === '\n') throw new SketchError('This text (string) is missing its closing "', line); if (src[j] === '\\') { j++; s += ({ n: '\n', t: '\t', '"': '"', '\\': '\\', '0': '\0' }[src[j]] ?? src[j]); } else s += src[j]; j++; } if (j >= n) throw new SketchError('This text (string) is missing its closing "', line); push('str', s); i = j + 1; continue; }
    if (c === "'") { let j = i + 1, ch = src[j]; if (ch === '\\') { j++; ch = ({ n: '\n', t: '\t', "'": "'", '\\': '\\', '0': '\0' }[src[j]] ?? src[j]); } if (src[j + 1] !== "'") throw new SketchError("A character like 'a' needs a closing '", line); push('num', ch.charCodeAt(0), { char: true }); i = j + 2; continue; }
    const op3 = src.slice(i, i + 3), op2 = src.slice(i, i + 2);
    if (OPS.includes(op3)) { push('op', op3); i += 3; continue; }
    if (OPS.includes(op2)) { push('op', op2); i += 2; continue; }
    if ('+-*/%=<>!&|^~?:;,.(){}[]'.includes(c)) { push('op', c); i++; continue; }
    throw new SketchError(`Unexpected character “${c}”`, line);
  }
  toks.push({ t: 'eof', v: '', line });
  return { toks, includes };
}

/* ---------------- types ---------------- */
const TYPE_WORDS = new Set(['void', 'int', 'long', 'short', 'unsigned', 'signed', 'float', 'double', 'bool', 'boolean', 'byte', 'char', 'word', 'String', 'const', 'static', 'volatile', 'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t', 'size_t', 'Servo']);
function normType(words) {
  const w = words.filter(x => !['const', 'static', 'volatile', 'signed'].includes(x)); const u = w.includes('unsigned'); const base = w.filter(x => x !== 'unsigned').join(' ') || 'int';
  const map = { 'int': u ? 'uint' : 'int', 'short': u ? 'uint' : 'int', 'long': u ? 'ulong' : 'long', 'long int': u ? 'ulong' : 'long', 'long long': 'long', 'float': 'float', 'double': 'float', 'bool': 'bool', 'boolean': 'bool', 'byte': 'byte', 'uint8_t': 'byte', 'char': u ? 'byte' : 'char', 'word': 'uint', 'uint16_t': 'uint', 'int16_t': 'int', 'int8_t': 'char', 'uint32_t': 'ulong', 'int32_t': 'long', 'size_t': 'uint', 'String': 'String', 'void': 'void', 'Servo': 'Servo' };
  return map[base] || (u ? 'uint' : 'int');
}
const isFloatT = t => t === 'float';
function coerce(v, t, warn) {
  if (t === 'String' || t === 'Servo' || t === 'void' || typeof v === 'object') return v;
  if (typeof v === 'string') return v;
  if (t === 'float') return +v;
  if (t === 'bool') return v ? 1 : 0;
  v = Math.trunc(+v) || 0;
  switch (t) {
    case 'int': { const r = ((v + 32768) % 65536 + 65536) % 65536 - 32768; if (r !== v && warn) warn('int'); return r; }
    case 'uint': return ((v % 65536) + 65536) % 65536;
    case 'long': { const r = v | 0; if (r !== v && warn) warn('long'); return r; }
    case 'ulong': return v >>> 0;
    case 'byte': return ((v % 256) + 256) % 256;
    case 'char': return ((v + 128) % 256 + 256) % 256 - 128;
  }
  return v;
}

/* ---------------- parser ---------------- */
const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
function parse(src) {
  const { toks, includes } = tokenize(src); let p = 0;
  const peek = (o = 0) => toks[p + o], next = () => toks[p++];
  const is = (v, o = 0) => { const t = toks[p + o]; return t && (t.t === 'op' || t.t === 'id') && t.v === v; };
  const expect = (v, what) => {
    if (is(v)) return next();
    const prev = toks[p - 1] || peek(), t = peek();
    if (v === ';') throw new SketchError(`Missing semicolon “;” at the end of this line`, prev.line);
    if (v === ')') throw new SketchError(`Missing closing parenthesis “)”${what ? ' ' + what : ''}`, prev.line);
    if (v === '}') throw new SketchError(`Missing closing brace “}”${what ? ' ' + what : ''}`, t.line);
    throw new SketchError(`Expected “${v}”${what ? ' ' + what : ''} but found “${t.v || 'end of sketch'}”`, t.line);
  };
  const isTypeStart = () => { const t = peek(); return t.t === 'id' && TYPE_WORDS.has(t.v); };
  const readType = () => { const w = []; while (peek().t === 'id' && TYPE_WORDS.has(peek().v)) w.push(next().v); return normType(w); };
  const globals = [], funcs = {};
  while (peek().t !== 'eof') {
    if (!isTypeStart()) { const t = peek(); throw new SketchError(t.t === 'id' ? `“${t.v}” isn’t a type. Declarations start with a type like int, float or void` : `Unexpected “${t.v}” outside of a function`, t.line); }
    const line = peek().line, type = readType(); const nameT = next();
    if (nameT.t !== 'id') throw new SketchError(`Expected a name after the type`, nameT.line);
    if (is('(')) {
      next(); const params = [];
      if (!is(')')) { if (is('void') && is(')', 1)) next(); else do { const pt = readType(); const pn = next(); let arr = false; if (is('[')) { next(); expect(']'); arr = true; } params.push({ type: pt, name: pn.v, arr }); } while (is(',') && next()); }
      expect(')', 'after the function’s parameters');
      if (is(';')) { next(); continue; }   // prototype
      if (!is('{')) throw new SketchError(`Expected “{” to start the body of ${nameT.v}()`, peek().line);
      if (funcs[nameT.v]) throw new SketchError(`The function ${nameT.v}() is defined twice`, line);
      funcs[nameT.v] = { name: nameT.v, type, params, body: block(), line };
    } else { p--; globals.push(...declRest(type, line)); }
  }
  return { globals, funcs, includes };

  function declRest(type, line) {
    const out = [];
    do {
      const nt = next(); if (nt.t !== 'id') throw new SketchError(`Expected a variable name`, nt.line);
      const d = { k: 'decl', type, name: nt.v, line: nt.line };
      if (type === 'Servo') { d.servo = true; }
      if (is('[')) { next(); d.arr = true; d.size = is(']') ? null : expr(); expect(']', 'after the array size'); }
      if (is('=')) { next(); if (d.arr && is('{')) { next(); d.list = []; if (!is('}')) do { if (is('}')) break; d.list.push(expr()); } while (is(',') && next()); expect('}', 'to close the list of values'); } else if (d.arr && peek().t === 'str') { d.str = next().v; } else d.init = expr(); }
      out.push(d);
    } while (is(',') && next());
    expect(';');
    return out;
  }
  function block() { const st = expect('{'); const body = []; while (!is('}')) { if (peek().t === 'eof') throw new SketchError(`This “{” is never closed with a matching “}”`, st.line); body.push(stmt()); } next(); return { k: 'block', body, line: st.line }; }
  function stmt() {
    const t = peek(), line = t.line;
    if (is('{')) return block();
    if (is(';')) { next(); return { k: 'empty', line }; }
    if (isTypeStart() && !(is('String') && is('(', 1))) { const type = readType(); return { k: 'decls', list: declRest(type, line), line }; }
    if (t.t === 'id') switch (t.v) {
      case 'if': { next(); expect('('); const c = expr(); if (c.k === 'assign' && c.op === '=') c.warnAssign = true; expect(')', 'after the if condition'); const th = stmt(); let el = null; if (is('else')) { next(); el = stmt(); } return { k: 'if', c, th, el, line }; }
      case 'while': { next(); expect('('); const c = expr(); expect(')', 'after the while condition'); return { k: 'while', c, body: stmt(), line }; }
      case 'do': { next(); const body = stmt(); if (!is('while')) throw new SketchError('A do { } block needs a while (…); after it', peek().line); next(); expect('('); const c = expr(); expect(')'); expect(';'); return { k: 'dowhile', c, body, line }; }
      case 'for': { next(); expect('('); let init = null; if (!is(';')) { if (isTypeStart()) { const ty = readType(); init = { k: 'decls', list: declRest(ty, line), line }; } else { init = { k: 'expr', e: expr(), line }; expect(';'); } } else next(); const c = is(';') ? null : expr(); expect(';', 'in the for loop'); const step = is(')') ? null : expr(); expect(')', 'to close the for loop header'); return { k: 'for', init, c, step, body: stmt(), line }; }
      case 'return': { next(); const e = is(';') ? null : expr(); expect(';'); return { k: 'return', e, line }; }
      case 'break': next(); expect(';'); return { k: 'break', line };
      case 'continue': next(); expect(';'); return { k: 'continue', line };
      case 'switch': { next(); expect('('); const c = expr(); expect(')'); expect('{'); const cases = []; let cur = null; while (!is('}')) { if (is('case')) { next(); const v = expr(); expect(':'); cur = { v, body: [] }; cases.push(cur); } else if (is('default')) { next(); expect(':'); cur = { def: true, body: [] }; cases.push(cur); } else { if (!cur) throw new SketchError('Statements inside switch must come after a case label', peek().line); cur.body.push(stmt()); } } next(); return { k: 'switch', c, cases, line }; }
    }
    const e = expr(); expect(';'); return { k: 'expr', e, line };
  }
  // precedence climbing
  function expr() { return assign(); }
  function assign() {
    const l = ternary();
    const t = peek(); if (t.t === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.v)) {
      next(); if (!['var', 'index', 'member'].includes(l.k)) throw new SketchError(`You can only assign to a variable (left of “${t.v}”)`, t.line);
      return { k: 'assign', op: t.v, target: l, value: assign(), line: t.line };
    }
    return l;
  }
  function ternary() { const c = bin(0); if (is('?')) { const line = next().line; const a = assign(); expect(':', 'in the ?: expression'); const b = assign(); return { k: 'cond', c, a, b, line }; } return c; }
  function bin(lv) {
    if (lv >= LEVELS.length) return unary();
    let l = bin(lv + 1);
    while (peek().t === 'op' && LEVELS[lv].includes(peek().v)) { const op = next(); const r = bin(lv + 1); l = { k: 'bin', op: op.v, l, r, line: op.line }; }
    return l;
  }
  function unary() {
    const t = peek();
    if (t.t === 'op' && ['!', '-', '+', '~'].includes(t.v)) { next(); return { k: 'un', op: t.v, e: unary(), line: t.line }; }
    if (t.t === 'op' && (t.v === '++' || t.v === '--')) { next(); const e = unary(); return { k: 'pre', op: t.v, e, line: t.line }; }
    if (is('(') && peek(1).t === 'id' && TYPE_WORDS.has(peek(1).v) && peek(1).v !== 'String') { // cast
      let k = 1; const w = []; while (peek(k).t === 'id' && TYPE_WORDS.has(peek(k).v)) { w.push(peek(k).v); k++; }
      if (is(')', k)) { p += k + 1; return { k: 'cast', type: normType(w), e: unary(), line: t.line }; }
    }
    return postfix();
  }
  function postfix() {
    let e = primary();
    for (;;) {
      if (is('(')) { const line = next().line; const args = []; if (!is(')')) do { args.push(assign()); } while (is(',') && next()); expect(')', 'to close the function call'); e = { k: 'call', f: e, args, line }; }
      else if (is('[')) { const line = next().line; const i = expr(); expect(']'); e = { k: 'index', a: e, i, line }; }
      else if (is('.')) { const line = next().line; const m = next(); e = { k: 'member', o: e, m: m.v, line }; }
      else if (is('++') || is('--')) { const op = next(); e = { k: 'post', op: op.v, e, line: op.line }; }
      else break;
    }
    return e;
  }
  function primary() {
    const t = next();
    if (t.t === 'num') return { k: 'num', v: t.v, float: t.float, long: t.long, line: t.line };
    if (t.t === 'str') { let s = t.v; while (peek().t === 'str') s += next().v; return { k: 'str', v: s, line: t.line }; }
    if (t.t === 'id') { if (t.v === 'true') return { k: 'num', v: 1, bool: true, line: t.line }; if (t.v === 'false') return { k: 'num', v: 0, bool: true, line: t.line }; if (t.v === 'String' && is('(')) return { k: 'var', name: 'String', line: t.line }; return { k: 'var', name: t.v, line: t.line }; }
    if (t.t === 'op' && t.v === '(') { const e = expr(); expect(')'); return e; }
    if (t.t === 'eof') throw new SketchError('The sketch ended unexpectedly. Is a “}” or “)” missing?', t.line);
    throw new SketchError(`Unexpected “${t.v}”`, t.line);
  }
}

/* ---------------- interpreter ---------------- */
const CONSTS = { HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, PI: Math.PI, HALF_PI: Math.PI / 2, TWO_PI: Math.PI * 2, DEC: 10, HEX: 16, BIN: 2, OCT: 8, CHANGE: 1, RISING: 3, FALLING: 2 };
const PWM = new Set([3, 5, 6, 9, 10, 11]);
const BUILTINS = ['pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'delayMicroseconds', 'millis', 'micros', 'map', 'constrain', 'min', 'max', 'abs', 'pow', 'sqrt', 'sq', 'sin', 'cos', 'tan', 'random', 'randomSeed', 'pulseIn', 'tone', 'noTone', 'floor', 'ceil', 'round', 'isnan', 'bitRead', 'bitWrite', 'String'];
class Brk { } class Cnt { } class Ret { constructor(v) { this.v = v; } }
const BRK = new Brk(), CNT = new Cnt();

function compile(src) {
  let ast;
  try { ast = parse(src); } catch (e) { if (e instanceof SketchError) return { ok: false, errors: [{ line: e.line, msg: e.message }], warnings: [] }; throw e; }
  const errors = [], warnings = [];
  if (!ast.funcs.setup) errors.push({ line: 1, msg: 'Every sketch needs a void setup() function (it runs once at start).' });
  if (!ast.funcs.loop) errors.push({ line: 1, msg: 'Every sketch needs a void loop() function (it runs over and over).' });
  // static checks: undeclared names, lint
  const globalNames = new Set([...ast.globals.map(g => g.name), ...Object.keys(ast.funcs), ...Object.keys(CONSTS), ...BUILTINS, 'Serial']);
  const pinModes = {}, writes = []; let serialBegin = false, serialUse = null;
  const walk = (node, scope) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(n => walk(n, scope)); return; }
    switch (node.k) {
      case 'block': { const s = new Set(scope); node.body.forEach(n => walk(n, s)); return; }
      case 'decls': node.list.forEach(d => { walk(d.init, scope); walk(d.size, scope); walk(d.list, scope); scope.add(d.name); }); return;
      case 'for': { const s = new Set(scope); walk(node.init, s); walk(node.c, s); walk(node.step, s); walk(node.body, s); return; }
      case 'var': if (!scope.has(node.name) && !globalNames.has(node.name)) { const sg = suggest(node.name, [...scope, ...globalNames]); errors.push({ line: node.line, msg: `“${node.name}” was not declared${sg ? `. Did you mean “${sg}”?` : '. Declare it first, e.g. int ' + node.name + ' = 0;'}` }); } return;
      case 'if': if (node.c.warnAssign) warnings.push({ line: node.line, msg: 'This if uses “=” (assignment). To compare, use “==”.' }); break;
      case 'call': {
        if (node.f.k === 'var') {
          const fn = node.f.name, a0 = node.args[0];
          if (fn === 'pinMode' && a0 && a0.k === 'num') pinModes[a0.v] = node.args[1];
          if ((fn === 'digitalWrite' || fn === 'analogWrite') && a0 && a0.k === 'num') writes.push({ pin: a0.v, line: node.line, fn });
          if (fn === 'analogWrite' && a0 && a0.k === 'num' && !PWM.has(a0.v)) warnings.push({ line: node.line, msg: `Pin ${a0.v} can’t do PWM on an Uno, so analogWrite() only switches it fully on or off. Use pin 3, 5, 6, 9, 10 or 11.` });
          if (ast.funcs[fn] && ast.funcs[fn].params.length !== node.args.length) errors.push({ line: node.line, msg: `${fn}() takes ${ast.funcs[fn].params.length} value(s) but got ${node.args.length}` });
        }
        if (node.f.k === 'member' && node.f.o.k === 'var' && node.f.o.name === 'Serial') { if (node.f.m === 'begin') serialBegin = true; else if (!serialUse) serialUse = node.line; }
        break;
      }
    }
    for (const k in node) if (k !== 'line' && typeof node[k] === 'object') walk(node[k], scope);
  };
  Object.values(ast.funcs).forEach(f => walk(f.body, new Set(f.params.map(x => x.name))));
  ast.globals.forEach(g => walk(g.init, new Set()));
  if (serialUse && !serialBegin) warnings.push({ line: serialUse, msg: 'Serial is used but Serial.begin(9600); is never called in setup(), so nothing would appear on a real board.' });
  writes.forEach(w => { if (w.fn === 'digitalWrite' && pinModes[w.pin] === undefined && !ast.globals.some(g => g.servo)) warnings.push({ line: w.line, msg: `Pin ${w.pin} is written but never set with pinMode(${w.pin}, OUTPUT); in setup(). On a real board the output would be very weak.` }); });
  const seen = new Set(); const dedupe = l => l.filter(x => { const k = x.line + x.msg; if (seen.has(k)) return false; seen.add(k); return true; });
  return { ok: errors.length === 0, errors: dedupe(errors), warnings: dedupe(warnings), ast };
}

function Runner(ast, board) {
  const G = new Map(); let warned = {}, runtimeWarn = board.warn || (() => {});
  const warnOnce = (k, msg, line) => { if (!warned[k]) { warned[k] = 1; runtimeWarn(msg, line); } };
  const ovf = line => t => warnOnce('ovf-' + t + line, `Line ${line}: a${t === 'int' ? 'n int' : ' long'} overflowed (an int on an Uno holds −32768…32767). Use long or unsigned long for bigger numbers, e.g. millis().`, line);
  let steps = 0; const clock = board.clock;   // clock.us = virtual microseconds
  const tick = () => { steps++; clock.us += 1; };
  // variable storage: {type, v, arr}
  const mkVar = (type, v) => ({ type, v });
  function* initDecl(d, scope) {
    let cell;
    if (d.servo) cell = { type: 'Servo', v: { servo: true, pin: null, angle: 90 } };
    else if (d.arr) {
      let size = d.size ? (yield* ev(d.size, scope)) : (d.list ? d.list.length : d.str != null ? d.str.length + 1 : 0);
      const a = new Array(size).fill(0); if (d.list) for (let i = 0; i < d.list.length && i < size; i++) a[i] = coerce(yield* ev(d.list[i], scope), d.type); if (d.str != null) for (let i = 0; i < d.str.length; i++) a[i] = d.str.charCodeAt(i);
      cell = { type: d.type, v: a, arr: true };
    } else cell = mkVar(d.type, d.init ? coerce(yield* ev(d.init, scope), d.type, ovf(d.line)) : (d.type === 'String' ? '' : 0));
    scope.set(d.name, cell);
  }
  const lookup = (name, scope, line) => { let s = scope; while (s) { if (s.has(name)) return s.get(name); s = s.parent; } if (G.has(name)) return G.get(name); throw new SketchError(`“${name}” is not declared`, line); };
  const child = parent => { const m = new Map(); m.parent = parent; return m; };
  const typeOf = (e, scope) => { // static-ish type for int/float decisions
    switch (e.k) {
      case 'num': return e.float ? 'float' : e.long ? 'long' : 'int';
      case 'str': return 'String';
      case 'var': { if (CONSTS[e.name] !== undefined) return Number.isInteger(CONSTS[e.name]) ? 'int' : 'float'; try { return lookup(e.name, scope, e.line).type; } catch (x) { return 'int'; } }
      case 'index': return typeOf(e.a, scope);
      case 'cast': return e.type;
      case 'bin': { if (['==', '!=', '<', '>', '<=', '>=', '&&', '||'].includes(e.op)) return 'bool'; const a = typeOf(e.l, scope), b = typeOf(e.r, scope); if (a === 'String' || b === 'String') return 'String'; if (a === 'float' || b === 'float') return 'float'; if (a === 'ulong' || b === 'ulong') return 'ulong'; if (a === 'long' || b === 'long') return 'long'; return 'int'; }
      case 'un': return e.op === '!' ? 'bool' : typeOf(e.e, scope);
      case 'cond': { const a = typeOf(e.a, scope), b = typeOf(e.b, scope); return a === 'float' || b === 'float' ? 'float' : a; }
      case 'call': { if (e.f.k === 'var') { const f = ast.funcs[e.f.name]; if (f) return f.type; if (['millis', 'micros', 'pulseIn'].includes(e.f.name)) return 'ulong'; if (['sqrt', 'pow', 'sin', 'cos', 'tan', 'floor', 'ceil'].includes(e.f.name)) return 'float'; if (['map', 'random', 'analogRead', 'digitalRead'].includes(e.f.name)) return e.f.name === 'map' || e.f.name === 'random' ? 'long' : 'int'; if (['min', 'max', 'abs', 'constrain', 'sq'].includes(e.f.name)) return e.args.some(a => typeOf(a, scope) === 'float') ? 'float' : 'long'; if (e.f.name === 'String') return 'String'; } return 'int'; }
      case 'assign': return typeOf(e.target, scope);
      default: return 'int';
    }
  };
  function* ref(e, scope) { // returns {get, set, type}
    if (e.k === 'var') { const c = lookup(e.name, scope, e.line); if (c.arr) throw new SketchError(`“${e.name}” is an array: use ${e.name}[index]`, e.line); return { get: () => c.v, set: v => { c.v = coerce(v, c.type, ovf(e.line)); }, type: c.type }; }
    if (e.k === 'index') { const c = lookup(e.a.name, scope, e.line); const i = Math.trunc(yield* ev(e.i, scope)); if (!c.arr) throw new SketchError(`“${e.a.name}” is not an array`, e.line); if (i < 0 || i >= c.v.length) { warnOnce('oob' + e.line, `Line ${e.line}: index ${i} is outside ${e.a.name}[0…${c.v.length - 1}]. On a real board this silently corrupts memory.`, e.line); return { get: () => 0, set: () => {}, type: c.type }; } return { get: () => c.v[i], set: v => { c.v[i] = coerce(v, c.type, ovf(e.line)); }, type: c.type }; }
    throw new SketchError('You can only assign to a variable', e.line);
  }
  function arith(op, a, b, t, line) {
    if (t === 'String' || typeof a === 'string' || typeof b === 'string') { if (op === '+') return String(fmt(a)) + String(fmt(b)); if (op === '==') return a == b ? 1 : 0; if (op === '!=') return a != b ? 1 : 0; }
    const isI = !isFloatT(t);
    switch (op) {
      case '+': return a + b; case '-': return a - b; case '*': return isI ? Number(BigInt.asIntN(64, BigInt(Math.trunc(a)) * BigInt(Math.trunc(b)))) : a * b;
      case '/': if (b === 0) { warnOnce('div0' + line, `Line ${line}: division by zero. A real Arduino would give a garbage value here.`, line); return isI ? -1 : Infinity; } return isI ? Math.trunc(a / b) : a / b;
      case '%': if (b === 0) { warnOnce('mod0' + line, `Line ${line}: % by zero`, line); return 0; } return Math.trunc(a) % Math.trunc(b);
      case '<<': return Math.trunc(a) << Math.trunc(b); case '>>': return Math.trunc(a) >> Math.trunc(b);
      case '&': return Math.trunc(a) & Math.trunc(b); case '|': return Math.trunc(a) | Math.trunc(b); case '^': return Math.trunc(a) ^ Math.trunc(b);
      case '==': return a == b ? 1 : 0; case '!=': return a != b ? 1 : 0; case '<': return a < b ? 1 : 0; case '>': return a > b ? 1 : 0; case '<=': return a <= b ? 1 : 0; case '>=': return a >= b ? 1 : 0;
    }
    throw new SketchError(`Unsupported operator ${op}`, line);
  }
  const resultT = t => (t === 'bool' || t === 'byte' || t === 'char' ? 'int' : t);
  function* ev(e, scope) {
    tick(); if ((steps & 255) === 0) yield null;   // let the host breathe on long loops
    switch (e.k) {
      case 'num': return e.v;
      case 'str': return e.v;
      case 'var': { if (CONSTS[e.name] !== undefined && !G.has(e.name)) { let s = scope, found = false; while (s) { if (s.has(e.name)) { found = true; break; } s = s.parent; } if (!found) return CONSTS[e.name]; } const c = lookup(e.name, scope, e.line); return c.arr ? c.v : c.v; }
      case 'index': { const r = yield* ref(e, scope); return r.get(); }
      case 'cast': return coerce(yield* ev(e.e, scope), e.type);
      case 'un': { const v = yield* ev(e.e, scope); if (e.op === '!') return v ? 0 : 1; if (e.op === '-') return -v; if (e.op === '~') return ~Math.trunc(v); return +v; }
      case 'pre': case 'post': { const r = yield* ref(e.e, scope); const old = r.get(); r.set(old + (e.op === '++' ? 1 : -1)); return e.k === 'pre' ? r.get() : old; }
      case 'assign': {
        const r = yield* ref(e.target, scope); let v = yield* ev(e.value, scope);
        if (e.op !== '=') { const op = e.op.slice(0, -1); const t = isFloatT(r.type) || isFloatT(typeOf(e.value, scope)) ? 'float' : r.type === 'String' ? 'String' : 'long'; v = arith(op, r.get(), v, t, e.line); }
        r.set(v); return r.get();
      }
      case 'bin': {
        if (e.op === '&&') return (yield* ev(e.l, scope)) ? ((yield* ev(e.r, scope)) ? 1 : 0) : 0;
        if (e.op === '||') return (yield* ev(e.l, scope)) ? 1 : ((yield* ev(e.r, scope)) ? 1 : 0);
        const a = yield* ev(e.l, scope), b = yield* ev(e.r, scope); const t = typeOf(e, scope);
        let v = arith(e.op, a, b, ['==', '!=', '<', '>', '<=', '>='].includes(e.op) ? (isFloatT(typeOf(e.l, scope)) || isFloatT(typeOf(e.r, scope)) ? 'float' : 'int') : t, e.line);
        if (typeof v === 'number' && !['==', '!=', '<', '>', '<=', '>='].includes(e.op)) { const rt = resultT(t); if (rt === 'int' || rt === 'long' || rt === 'uint' || rt === 'ulong') v = coerce(v, rt, ovf(e.line)); }
        return v;
      }
      case 'cond': return (yield* ev(e.c, scope)) ? yield* ev(e.a, scope) : yield* ev(e.b, scope);
      case 'call': return yield* call(e, scope);
      case 'member': throw new SketchError(`“${e.m}” needs () to be called`, e.line);
    }
    throw new SketchError('Unsupported expression', e.line);
  }
  const fmt = (v, base) => { if (typeof v === 'string') return v; if (base === 16) return Math.trunc(v >>> 0).toString(16).toUpperCase(); if (base === 2) return Math.trunc(v >>> 0).toString(2); if (base === 8) return Math.trunc(v >>> 0).toString(8); return Number.isInteger(v) ? String(v) : v.toFixed(2); };
  function* wait(us) { clock.us += us; yield { wait: true }; }
  function* call(e, scope) {
    const args = []; for (const a of e.args) args.push(yield* ev(a, scope));
    if (e.f.k === 'member') {
      const o = e.f.o, m = e.f.m;
      if (o.k === 'var' && o.name === 'Serial') {
        switch (m) {
          case 'begin': board.serialBegin(args[0]); return 0;
          case 'print': { const isF = e.args[0] && isFloatT(typeOf(e.args[0], scope)); let v = args[0]; let s = typeof v === 'string' ? v : isF ? (+v).toFixed(e.args.length > 1 ? args[1] : 2) : fmt(v, args[1]); board.serialWrite(s); return s.length; }
          case 'println': { const isF = e.args[0] && isFloatT(typeOf(e.args[0], scope)); const v = args[0]; const s = v === undefined ? '' : typeof v === 'string' ? v : isF ? (+v).toFixed(e.args.length > 1 ? args[1] : 2) : fmt(v, args[1]); board.serialWrite(s + '\n'); return s.length + 1; }
          case 'available': return board.serialAvailable();
          case 'read': return board.serialRead();
          case 'write': board.serialWrite(typeof args[0] === 'string' ? args[0] : String.fromCharCode(args[0])); return 1;
          case 'parseInt': { let s = '', c; while (board.serialAvailable() && !/[0-9-]/.test(String.fromCharCode(board.serialPeek()))) board.serialRead(); while (board.serialAvailable() && /[0-9-]/.test(c = String.fromCharCode(board.serialPeek()))) { s += c; board.serialRead(); } return parseInt(s) || 0; }
          case 'flush': case 'end': return 0;
        }
        throw new SketchError(`Serial.${m}() isn’t supported in this simulator`, e.line);
      }
      const cell = lookup(o.name, scope, e.line);
      if (cell.type === 'Servo') {
        const s = cell.v;
        if (m === 'attach') { s.pin = args[0]; board.servoAttach(args[0]); return 1; }
        if (m === 'write') { if (s.pin == null) warnOnce('sv' + e.line, `Line ${e.line}: ${o.name}.write() before ${o.name}.attach(pin) does nothing`, e.line); s.angle = Math.max(0, Math.min(180, Math.trunc(args[0]))); if (s.pin != null) board.servoWrite(s.pin, s.angle); return 0; }
        if (m === 'writeMicroseconds') { s.angle = Math.max(0, Math.min(180, Math.round((args[0] - 544) / (2400 - 544) * 180))); if (s.pin != null) board.servoWrite(s.pin, s.angle); return 0; }
        if (m === 'read') return s.angle; if (m === 'detach') { s.pin = null; return 0; } if (m === 'attached') return s.pin != null ? 1 : 0;
      }
      if (cell.type === 'String') { const s = cell.v; if (m === 'length') return s.length; if (m === 'toInt') return parseInt(s) || 0; if (m === 'toFloat') return parseFloat(s) || 0; if (m === 'charAt') return s.charCodeAt(args[0]) || 0; if (m === 'indexOf') return s.indexOf(typeof args[0] === 'number' ? String.fromCharCode(args[0]) : args[0]); if (m === 'substring') return s.substring(args[0], args[1]); if (m === 'trim') { cell.v = s.trim(); return 0; } if (m === 'toUpperCase') { cell.v = s.toUpperCase(); return 0; } if (m === 'equals') return s === args[0] ? 1 : 0; }
      throw new SketchError(`${o.name}.${m}() isn’t supported`, e.line);
    }
    const fn = e.f.name, f = ast.funcs[fn];
    if (f) {
      const sc = child(null); f.params.forEach((pp, i) => sc.set(pp.name, pp.arr ? { type: pp.type, v: args[i], arr: true } : mkVar(pp.type, coerce(args[i], pp.type))));
      if (++depth > 60) { depth = 0; throw new SketchError(`${fn}() calls itself too deeply. The Uno would run out of its 2 KB of RAM.`, e.line); }
      try { yield* exec(f.body, sc); } catch (x) { if (x instanceof Ret) { depth--; return f.type === 'void' ? 0 : coerce(x.v, f.type); } depth--; throw x; }
      depth--; return 0;
    }
    switch (fn) {
      case 'pinMode': board.pinMode(args[0], args[1]); return 0;
      case 'digitalWrite': board.digitalWrite(args[0], args[1] ? 1 : 0, e.line); return 0;
      case 'digitalRead': return board.digitalRead(args[0]);
      case 'analogRead': clock.us += 100; return board.analogRead(args[0]);
      case 'analogWrite': board.analogWrite(args[0], Math.max(0, Math.min(255, Math.trunc(args[0 + 1])))); return 0;
      case 'delay': if (!(args[0] >= 0)) return 0; yield* wait(Math.trunc(args[0]) * 1000); return 0;
      case 'delayMicroseconds': yield* wait(Math.max(0, Math.trunc(args[0]))); return 0;
      case 'millis': return Math.floor(clock.us / 1000) >>> 0;
      case 'micros': return Math.floor(clock.us) >>> 0;
      case 'map': { const [x, a, b, c, d] = args; if (b === a) return c; return Math.trunc((x - a) * (d - c) / (b - a) + c); }
      case 'constrain': return Math.min(Math.max(args[0], args[1]), args[2]);
      case 'min': return Math.min(args[0], args[1]); case 'max': return Math.max(args[0], args[1]); case 'abs': return Math.abs(args[0]);
      case 'pow': return Math.pow(args[0], args[1]); case 'sqrt': return Math.sqrt(args[0]); case 'sq': return args[0] * args[0];
      case 'sin': return Math.sin(args[0]); case 'cos': return Math.cos(args[0]); case 'tan': return Math.tan(args[0]);
      case 'floor': return Math.floor(args[0]); case 'ceil': return Math.ceil(args[0]); case 'round': return Math.round(args[0]); case 'isnan': return isNaN(args[0]) ? 1 : 0;
      case 'random': { const r = board.random(); return args.length === 1 ? Math.floor(r * args[0]) : Math.floor(args[0] + r * (args[1] - args[0])); }
      case 'randomSeed': board.randomSeed(args[0]); return 0;
      case 'bitRead': return (args[0] >> args[1]) & 1; case 'bitWrite': return args[2] ? args[0] | (1 << args[1]) : args[0] & ~(1 << args[1]);
      case 'pulseIn': { const r = board.pulseIn(args[0], args[1], args[2] || 1000000); yield* wait(r.waited); return r.width; }
      case 'tone': board.tone(args[0], args[1], args[2]); return 0;
      case 'noTone': board.noTone(args[0]); return 0;
      case 'String': return args.length ? fmt(args[0], args[1]) : '';
    }
    throw new SketchError(`“${fn}” is not a function`, e.line);
  }
  let depth = 0;
  function* exec(s, scope) {
    tick(); if ((steps & 255) === 0) yield null;
    switch (s.k) {
      case 'block': { const sc = child(scope); for (const st of s.body) yield* exec(st, sc); return; }
      case 'decls': for (const d of s.list) yield* initDecl(d, scope); return;
      case 'expr': yield* ev(s.e, scope); return;
      case 'empty': return;
      case 'if': if (yield* ev(s.c, scope)) yield* exec(s.th, scope); else if (s.el) yield* exec(s.el, scope); return;
      case 'while': while (yield* ev(s.c, scope)) { try { yield* exec(s.body, scope); } catch (x) { if (x === BRK) break; if (x === CNT) continue; throw x; } } return;
      case 'dowhile': do { try { yield* exec(s.body, scope); } catch (x) { if (x === BRK) break; if (x === CNT) continue; throw x; } } while (yield* ev(s.c, scope)); return;
      case 'for': { const sc = child(scope); if (s.init) yield* exec(s.init, sc); while (!s.c || (yield* ev(s.c, sc))) { try { yield* exec(s.body, sc); } catch (x) { if (x === BRK) break; if (x !== CNT) throw x; } if (s.step) yield* ev(s.step, sc); } return; }
      case 'return': throw new Ret(s.e ? yield* ev(s.e, scope) : 0);
      case 'break': throw BRK;
      case 'continue': throw CNT;
      case 'switch': { const v = yield* ev(s.c, scope); let i = -1; for (let k = 0; k < s.cases.length; k++) { const c = s.cases[k]; if (!c.def && (yield* ev(c.v, scope)) == v) { i = k; break; } } if (i < 0) i = s.cases.findIndex(c => c.def); if (i < 0) return; const sc = child(scope); try { for (let k = i; k < s.cases.length; k++) for (const st of s.cases[k].body) yield* exec(st, sc); } catch (x) { if (x !== BRK) throw x; } return; }
    }
    throw new SketchError('Unsupported statement', s.line);
  }
  function* main() {
    for (const g of ast.globals) yield* initDecl(g, G);
    try { yield* exec(ast.funcs.setup.body, child(null)); } catch (x) { if (!(x instanceof Ret)) throw x; }
    for (;;) { board.loopCount = (board.loopCount || 0) + 1; try { yield* exec(ast.funcs.loop.body, child(null)); } catch (x) { if (!(x instanceof Ret)) throw x; } yield { loopEnd: true }; }
  }
  const gen = main();
  return {
    /* run until the virtual clock reaches untilUs, or the step budget runs out (protects the page from infinite loops) */
    runUntil(untilUs, budget = 60000) {
      const s0 = steps;
      while (clock.us < untilUs) {
        const r = gen.next(); if (r.done) return { done: true };
        if (steps - s0 > budget) return { busy: true };
      }
      return { ok: true };
    },
    get steps() { return steps; },
  };
}

/* ---------------- a headless board for tests and auto-grading ---------------- */
function TestBoard(opts = {}) {
  const b = {
    clock: { us: 0 }, modes: {}, pins: {}, pwm: {}, serial: '', serialIn: [], log: [], servos: {}, tones: {}, warnings: [], began: false,
    analog: opts.analog || {}, inputs: opts.inputs || {}, distance: opts.distance ?? 100, seed: 1,
    pinMode(p, m) { b.modes[p] = m; if (m === 2 && b.inputs[p] === undefined) b.inputs[p] = 1; },
    digitalWrite(p, v) { if (b.pins[p] !== v) b.log.push({ t: b.clock.us, pin: p, v }); b.pins[p] = v; b.pwm[p] = v ? 255 : 0; },
    digitalRead(p) { const f = b.inputs[p]; return typeof f === 'function' ? (f(b.clock.us) ? 1 : 0) : f !== undefined ? (f ? 1 : 0) : (b.pins[p] || 0); },
    analogRead(p) { const k = p >= 14 ? p : p + 14; const f = b.analog[k]; const v = typeof f === 'function' ? f(b.clock.us) : f || 0; return Math.max(0, Math.min(1023, Math.round(v))); },
    analogWrite(p, v) { b.log.push({ t: b.clock.us, pin: p, pwm: v }); b.pwm[p] = v; b.pins[p] = v > 127 ? 1 : 0; },
    pulseIn(pin, level, timeout) { const d = typeof b.distance === 'function' ? b.distance(b.clock.us) : b.distance; const w = Math.round(d * 58.2); return w > timeout ? { width: 0, waited: timeout } : { width: w, waited: w + 200 }; },
    tone(p, f) { b.tones[p] = f; b.log.push({ t: b.clock.us, pin: p, tone: f }); }, noTone(p) { b.tones[p] = 0; b.log.push({ t: b.clock.us, pin: p, tone: 0 }); },
    servoAttach(p) { b.servos[p] = b.servos[p] ?? 90; }, servoWrite(p, a) { b.servos[p] = a; b.log.push({ t: b.clock.us, pin: p, servo: a }); },
    serialBegin() { b.began = true; }, serialWrite(s) { b.serial += s; },
    serialAvailable() { return b.serialIn.length; }, serialRead() { return b.serialIn.length ? b.serialIn.shift() : -1; }, serialPeek() { return b.serialIn.length ? b.serialIn[0] : -1; },
    random() { b.seed = (b.seed * 16807) % 2147483647; return (b.seed - 1) / 2147483646; }, randomSeed(s) { b.seed = (Math.abs(Math.trunc(s)) % 2147483646) + 1; },
    warn(msg) { b.warnings.push(msg); },
  };
  return b;
}
/* run a sketch headlessly for `ms` of simulated time */
function runFor(src, ms, opts) {
  const c = compile(src); if (!c.ok) return { compile: c };
  const board = TestBoard(opts || {}); const r = Runner(c.ast, board);
  let res; try { res = r.runUntil(ms * 1000, 5e6); } catch (e) { return { compile: c, board, error: e }; }
  return { compile: c, board, res };
}

const API = { compile, Runner, TestBoard, runFor, SketchError, PWM, CONSTS, tokenize, parse };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ARDUINO = API;
})(typeof window !== 'undefined' ? window : globalThis);
