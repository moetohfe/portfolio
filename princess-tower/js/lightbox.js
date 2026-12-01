// Lightbox on the native <dialog>: focus is trapped and restored by the browser, Escape closes it.
// Arrow keys move between photographs. Images are never enlarged past their own size.
export function initLightbox() {
  const dlg = document.getElementById('lb');
  if (!dlg || typeof dlg.showModal !== 'function') return;   // links open the image directly
  const figs = [...document.querySelectorAll('.gallery .gp')];
  const $ = (id) => document.getElementById(id);
  const img = $('lb-img'), tag = $('lb-tag'), t = $('lb-t'), c = $('lb-c'), r = $('lb-r'), n = $('lb-n');
  const rtl = document.documentElement.dir === 'rtl';
  let idx = 0, trigger = null;

  function show(i) {
    idx = (i + figs.length) % figs.length;
    const f = figs[idx], a = f.querySelector('a.gp-open'), th = a.querySelector('img');
    const w = f.dataset.w, h = f.dataset.h;
    img.removeAttribute('src');
    img.width = +w; img.height = +h;
    img.alt = th.alt;
    img.src = a.getAttribute('href');
    const tg = f.querySelector('.tag');
    tag.className = tg.className; tag.textContent = tg.textContent;
    t.textContent = f.querySelector('.cap-t').textContent;
    c.textContent = f.querySelector('.cap-c').textContent;
    r.textContent = dlg.dataset.res.replace('{w}', w).replace('{h}', h);
    n.textContent = dlg.dataset.count.replace('{n}', idx + 1).replace('{total}', figs.length);
    [-1, 1].forEach((k) => { const g = new Image(); g.src = figs[(idx + k + figs.length) % figs.length].querySelector('a.gp-open').getAttribute('href'); });
  }
  function open(i, el) {
    trigger = el; show(i);
    document.documentElement.classList.add('lb-open');
    dlg.showModal();
  }
  figs.forEach((f, i) => f.querySelector('a.gp-open').addEventListener('click', (e) => { e.preventDefault(); open(i, e.currentTarget); }));
  $('lb-x').addEventListener('click', () => dlg.close());
  $('lb-p').addEventListener('click', () => show(idx - 1));
  $('lb-nx').addEventListener('click', () => show(idx + 1));
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.classList.contains('lb-fig')) dlg.close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + (rtl ? -1 : 1)); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx + (rtl ? 1 : -1)); }
  });
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('lb-open');
    if (trigger) trigger.focus({ preventScroll: true });
  });
}
