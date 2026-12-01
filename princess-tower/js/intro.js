(function(){
  var T = 13.6;                                   // automatic intro length in seconds
  var qs = new URLSearchParams(location.search);
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lite = innerWidth < 760 || (navigator.hardwareConcurrency||8) <= 4 || (navigator.deviceMemory||8) <= 4;
  var $ = function(id){return document.getElementById(id)};
  var root=document.documentElement, hero=$('hero'), L1=$('L1'), L2=$('L2'), L3=$('L3'),
      cam1=$('cam1'), cam2=$('cam2'), cam3=$('cam3'), curtain=$('curtain'),
      wc1=$('wc1'), wc2=$('wc2'), w1img=$('w1img'), wbimg=$('wbimg'), w2img=$('w2img'),
      plane=$('plane'), bd1=$('bd1'), focus=$('focus'), mist=$('mist'), rim=$('rim'),
      sweepL=$('sweepL'), glint=$('glint'), foot=$('foot'), shade=$('shade'), title=$('title'),
      sub=$('sub'), cue=$('cue'), brand=$('brand'), cap=$('cap'), skip=$('skip'), replay=$('replay'), dip=$('dip');
  var rtl = root.getAttribute('dir')==='rtl';
  if(lite) root.classList.add('lite');

  var clamp=function(x,a,b){return Math.min(b,Math.max(a,x))};
  var mix=function(a,b,k){return a+(b-a)*k};
  var sine=function(x){return -(Math.cos(Math.PI*x)-1)/2};
  var out=function(x){return 1-Math.pow(1-x,3)};
  var sm=function(x){return x*x*(3-2*x)};
  var seg=function(t,a,b,e){var x=clamp((t-a)/(b-a),0,1);return (e||sine)(x)};
  var ty=function(y){return 'translate3d(0,'+y.toFixed(2)+'px,0)'};

  var W=0,H=0;
  function measure(){var f=L1.querySelector('.frame').getBoundingClientRect();W=f.width;H=f.height}

  // pin photo point (fx,fy) to screen target (gx,gy) at scale s; returns the vertical offset
  function camera(el,s,fx,fy,gx,gy){
    var x=W*(gx-s*fx), y=H*(gy-s*fy);
    el.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) scale('+s.toFixed(4)+')';
    return y;
  }
  var capText='';
  function setCap(s){ if(s!==capText){capText=s;cap.textContent=s} }

  function render(t,p){
    /* beat 1: the light climbs from the base of the photograph to the spire.
       The front is a fraction of the photo height: 1.10 (below the picture) to -0.06 (above it). */
    var u = seg(t,1.4,7.6);
    var yc = 1.10 - 1.16*u;
    curtain.style.transform = ty(yc*H);
    var yw1 = clamp(yc+.20,0,1.3)*H, yw2 = clamp(yc+.40,0,1.3)*H;     // windows come on behind the light
    wc1.style.transform = ty(yw1); w1img.style.transform = ty(-yw1); wbimg.style.transform = ty(-yw1);
    wc2.style.transform = ty(yw2); w2img.style.transform = ty(-yw2);

    var c1 = seg(t,1.0,8.8,sm);
    var s1 = mix(1,1.78,c1*c1);
    var y0 = camera(cam1, s1, .5, mix(.5,.14,c1*c1), .5, mix(.5,.36,c1*c1));
    plane.style.transform = ty(y0 + s1*H*(yc-.10));
    plane.style.opacity = (seg(t,1.3,2.1)*(1-seg(t,7.3,8.2))).toFixed(3);
    focus.style.opacity = (seg(t,5.0,7.6)*(1-seg(t,8.2,9.0))).toFixed(3);
    mist.style.opacity = (.55*seg(t,3,6.5)*(1-seg(t,7.8,8.8))).toFixed(3);
    bd1.style.opacity = (.55*seg(t,5.2,7.8)).toFixed(3);
    L1.style.opacity = (.72*seg(t,.3,1.1)*(1-seg(t,8.6,9.4))).toFixed(3);

    /* beat 2: out of black, the crown. The camera tilts up from the arches to the spire. */
    var c2 = seg(t,9.2,T,sm);
    camera(cam2, mix(1.14,1.32,c2), .52, mix(.62,.32,c2), .5, .42);
    L2.style.opacity = (.74*seg(t,9.2,10.8)*(1-seg(p,.04,.3))).toFixed(3);
    rim.style.opacity = (.40+.40*seg(t,10,12.8)).toFixed(3);
    sweepL.style.transform = 'translate3d('+mix(-60,190,seg(t,9.8,13.4)).toFixed(1)+'%,0,0)';
    sweepL.style.opacity = (seg(t,9.8,10.6)*(1-seg(t,12.8,13.6))*.9).toFixed(3);
    // one point of light travels up the spire and stays at the tip
    var g = seg(t,10.8,12.2,out);
    glint.style.transform = ty((mix(.285,.055,g)-.055)*H);
    glint.style.opacity = (seg(t,10.8,11.1)*(1-.22*g)*(1-seg(p,.04,.2))).toFixed(3);

    /* beat 3 (scroll): a pull-back through the dark to the whole tower in the Marina */
    var k = seg(p,.3,.92,sm);
    camera(cam3, mix(2.2,1,k), .52, mix(.1,.5,k), .5, mix(.3,.5,k));
    L3.style.opacity = (.66*seg(p,.3,.5)).toFixed(3);
    shade.style.opacity = seg(p,.84,1).toFixed(3);
    foot.style.opacity = (seg(t,9.6,11.2)*(1-seg(p,.05,.3))).toFixed(3);

    // title: the light wipes across it while the tracking closes in
    var a = seg(t,11.0,13.2,out), sp = seg(p,.04,.3);
    title.style.setProperty('--m', mix(-14,100,seg(t,11.0,13.0)).toFixed(2));
    title.style.opacity = ((t>=11?1:0)*(1-sp)).toFixed(3);
    title.style.letterSpacing = rtl ? '0' : mix(.55,.3,a).toFixed(3)+'em';
    title.style.transform = ty(-5*sp*innerHeight/100);
    sub.style.opacity = (seg(t,12.2,13.2,out)*(1-sp)).toFixed(3);
    cue.style.opacity = (seg(t,12.9,13.6,out)*(1-seg(p,0,.06))).toFixed(3);
    brand.style.opacity = seg(t,11.6,12.8,out).toFixed(3);

    // captions follow the photograph on screen
    var capOn = p>.3 ? cap.getAttribute('data-c3')
              : t>=9.4 ? cap.getAttribute('data-c2')
              : cap.getAttribute('data-c1');
    setCap(capOn);
    cap.style.opacity = (seg(t,2.6,3.8,out)*(t>=8.0&&t<9.4?0:1)*(p>.28&&p<.34?0:1)).toFixed(3);
  }

  var t=0,p=0,playing=false,last=0,raf=0,sr=0;
  function scrollP(){
    if(root.classList.contains('rm')) return 0;
    var range=hero.offsetHeight-innerHeight;
    return range>0?clamp(scrollY/range,0,1):0;
  }
  function onScroll(){ if(t>=T){p=scrollP();render(T,p)} }
  function lock(on){root.classList.toggle('locked',on)}
  function finish(){
    playing=false;t=T;lock(false);root.classList.add('intro-done');
    skip.style.display='none';skip.setAttribute('tabindex','-1');
    replay.style.opacity=.8;replay.style.pointerEvents='auto';
    p=scrollP();render(T,p);
  }
  function tick(now){
    if(!playing) return;
    var dt=Math.min((now-last)/1000,.05);last=now;t+=dt;
    if(t>=T){finish();return}
    render(t,0);raf=requestAnimationFrame(tick);
  }
  function play(){
    cancelAnimationFrame(raf);
    scrollTo(0,0);lock(true);t=0;p=0;playing=true;root.classList.remove('intro-done');
    skip.style.display='';skip.removeAttribute('tabindex');
    replay.style.opacity=0;replay.style.pointerEvents='none';
    measure();render(0,0);last=performance.now();raf=requestAnimationFrame(tick);
  }
  function skipIntro(){
    if(!playing) return;
    dip.classList.add('on');
    setTimeout(function(){cancelAnimationFrame(raf);finish();dip.classList.remove('on')},300);
  }
  skip.addEventListener('click',skipIntro);
  replay.addEventListener('click',function(){scrollTo(0,0);play()});
  addEventListener('keydown',function(e){if(playing&&(e.key==='Escape'||e.key==='Enter'||e.key===' ')){e.preventDefault();skipIntro()}});
  addEventListener('scroll',function(){cancelAnimationFrame(sr);sr=requestAnimationFrame(onScroll)},{passive:true});
  addEventListener('resize',function(){measure();render(playing?t:T,playing?0:scrollP())});

  function start(){
    measure();
    if(qs.has('at')){t=parseFloat(qs.get('at'));p=parseFloat(qs.get('p')||0);render(t,p);lock(false);skip.style.display='none';return}
    if(rm){root.classList.add('rm');skip.style.display='none';replay.style.display='none';render(T,0);return}
    play();
  }
  var started=false;function go(){if(!started){started=true;start()}}
  var files=['night-g','crown-g','marina-g','win1'];
  if(!lite) files.push('winb','win2'); else files.push('win2');
  var base=hero.getAttribute('data-base')||'';
  var imgs=files.map(function(n){var i=new Image();i.src=base+'img/'+n+'.webp';return i.decode?i.decode():Promise.resolve()});
  Promise.all(imgs).then(go,go);setTimeout(go,4500);
})();
