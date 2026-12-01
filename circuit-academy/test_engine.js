const ENG = require('./engine.js');
function run(comps, seconds, dt) { ENG.build(comps); ENG.reset(comps); let r; for (let t = 0; t < seconds - 1e-12; t += dt) r = ENG.step(dt); return r; }
const eq = (name, got, want, tol) => console.log((Math.abs(got - want) <= tol ? 'PASS' : 'FAIL'), name, got.toFixed(5), 'want', want, '±', tol);
// 1) voltage divider 9V, 10k / 4.7k  -> 2.878 V
let c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:9},{t:'R',x1:0,y1:0,x2:100,y2:0,v:10000},{t:'R',x1:100,y1:0,x2:100,y2:100,v:4700},{t:'W',x1:100,y1:100,x2:0,y2:100},{t:'G',x1:0,y1:100}];
let r = run(c, 0.01, 0.001); eq('divider Vout', c[2].V, 9*4700/14700, 0.002);
// 2) LED + 220R from 5V: I ≈ (5-~1.8x)/220 ≈ 14 mA, LED V near 1.8
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:5},{t:'R',x1:0,y1:0,x2:100,y2:0,v:220},{t:'D',x1:100,y1:0,x2:100,y2:100,color:'red'},{t:'W',x1:100,y1:100,x2:0,y2:100}];
run(c, 0.01, 0.001); eq('LED current (A)', c[2].I, (5 - c[2].V) / 220, 1e-5); console.log('   LED V', c[2].V.toFixed(3), 'I mA', (c[2].I*1000).toFixed(2), 'burnt', !!c[2].burnt);
// 3) RC: 5V, 10k, 100uF -> after tau (1 s) Vc ≈ 63.2% of 5
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:5},{t:'R',x1:0,y1:0,x2:100,y2:0,v:10000},{t:'C',x1:100,y1:0,x2:100,y2:100,v:100e-6},{t:'W',x1:100,y1:100,x2:0,y2:100}];
run(c, 1.0, 0.0005); eq('RC at tau', c[2].V, 5*(1-Math.exp(-1)), 0.01);
// 4) RL: 5V, 100R, 1H -> tau 10ms, I(tau) = 0.05*(0.632)
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:5},{t:'R',x1:0,y1:0,x2:100,y2:0,v:100},{t:'L',x1:100,y1:0,x2:100,y2:100,v:1},{t:'W',x1:100,y1:100,x2:0,y2:100}];
run(c, 0.01, 0.000005); eq('RL at tau (A)', c[2].I, 0.05*(1-Math.exp(-1)), 0.0003);
// 5) LED straight across 9V burns out
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:9},{t:'D',x1:0,y1:0,x2:0,y2:100,color:'red'}];
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:9},{t:'W',x1:0,y1:0,x2:100,y2:0},{t:'D',x1:100,y1:0,x2:100,y2:100,color:'red'},{t:'W',x1:100,y1:100,x2:0,y2:100}];
run(c, 0.002, 0.001); console.log(c[2].burnt ? 'PASS' : 'FAIL', 'LED without resistor burns out');
// 6) parallel: 6V, 100 series + 200||200 -> I = 6/200 = 30mA
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:6},{t:'R',x1:0,y1:0,x2:100,y2:0,v:100},{t:'R',x1:100,y1:0,x2:100,y2:100,v:200},{t:'W',x1:100,y1:0,x2:200,y2:0},{t:'R',x1:200,y1:0,x2:200,y2:100,v:200},{t:'W',x1:200,y1:100,x2:100,y2:100},{t:'W',x1:100,y1:100,x2:0,y2:100}];
run(c, 0.01, 0.001); eq('series+parallel I', c[1].I, 6/(200+0.05), 0.0002);
// 7) floating part + open switch: no crash
c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:5},{t:'S',x1:0,y1:0,x2:100,y2:0,on:false},{t:'R',x1:100,y1:0,x2:100,y2:100,v:100},{t:'W',x1:100,y1:100,x2:0,y2:100},{t:'R',x1:500,y1:500,x2:600,y2:500,v:10}];
r = run(c, 0.01, 0.001); console.log(r.ok && Math.abs(c[2].I) < 1e-6 ? 'PASS' : 'FAIL', 'open switch -> no current, floating part ok');
// 8) every LED color: lights at a safe current with 220R from 5V, burns out with no resistor at 9V
for (const col of ['red','yellow','green','blue','white']) {
  let c = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:5},{t:'R',x1:0,y1:0,x2:100,y2:0,v:220},{t:'D',x1:100,y1:0,x2:100,y2:100,color:col},{t:'W',x1:100,y1:100,x2:0,y2:100}];
  run(c, 0.01, 0.001); const ok1 = c[2].I > 0.005 && c[2].I < 0.02 && !c[2].burnt;
  let d = [{t:'V',x1:0,y1:100,x2:0,y2:0,v:9},{t:'W',x1:0,y1:0,x2:100,y2:0},{t:'D',x1:100,y1:0,x2:100,y2:100,color:col},{t:'W',x1:100,y1:100,x2:0,y2:100}];
  run(d, 0.002, 0.001);
  console.log(ok1 && d[2].burnt ? 'PASS' : 'FAIL', col, 'LED: ', (c[2].I*1000).toFixed(2), 'mA at', c[2].V.toFixed(2), 'V; no-resistor burnt:', !!d[2].burnt);
}
