// Site behavior: nav, section reveals, the bridge, the 3D stage, the lightbox.
// No analytics, no cookies, no network calls of its own.
import { initBridge } from './bridge.js';
import { initStage } from './stage.js';
import { initLightbox } from './lightbox.js';
import { initGallery } from './gallery.js';
import { initCreator } from './creator.js';
import { initHandoff } from './handoff.js';

const root = document.documentElement;
const nav = document.getElementById('nav');
const hero = document.getElementById('hero');
const calm = root.classList.contains('calm');
const sections = [...document.querySelectorAll('main > section[id]')];
const links = [...nav.querySelectorAll('.nav-links a')];

if ('IntersectionObserver' in window) {
  // The nav appears once the intro has been scrolled past, so it never doubles the intro's own wordmark.
  new IntersectionObserver((es) => {
    const e = es[0];
    nav.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0);
  }).observe(hero);

  // Reveals play once. Everything else is scrubbed by scroll.
  const reveal = new IntersectionObserver((es, o) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
  document.querySelectorAll('.mo, .timeline').forEach((el) => reveal.observe(el));
  // the thin line of light at the top of each section
  const seam = new IntersectionObserver((es, o) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.seam').forEach((el) => seam.observe(el));

  // Mark the section being read. The 3D stage belongs to "Tower".
  const spy = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const id = e.target.id === 'model' ? 'tower' : e.target.id;
      links.forEach((a) => { if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => spy.observe(s));
} else {
  nav.classList.add('on');
  document.querySelectorAll('.mo, .timeline, .seam').forEach((el) => el.classList.add('in'));
}

const bridge = document.getElementById('tower');
if (bridge && !calm && 'IntersectionObserver' in window) initBridge(bridge);
const viewer = document.getElementById('model');
if (viewer) initStage(viewer);
if (viewer && bridge && !calm && 'IntersectionObserver' in window) initHandoff(viewer);
const gallery = document.getElementById('photographs');
if (gallery) initGallery(gallery);
const creator = document.getElementById('creator');
if (creator && !calm) initCreator(creator);
initLightbox();
// the credits block opens when something links to it
const credits = document.getElementById('credits');
const openCredits = () => { if (credits && location.hash === '#credits') credits.open = true; };
addEventListener('hashchange', openCredits); openCredits();

// A figure or a list item that receives keyboard focus is shown at once, even if its reveal has not played.
document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('.mo, .timeline'); if (el) el.classList.add('in'); });
// Smooth scrolling is for in-page links only. Tab focus and the keyboard never get a long animated scroll.
let smoothTimer = 0;
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a) return;
  root.classList.add('smooth'); clearTimeout(smoothTimer);
  smoothTimer = setTimeout(() => root.classList.remove('smooth'), 1800);
});
