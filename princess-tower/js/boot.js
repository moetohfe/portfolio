// Runs first, in the head: marks the page as scripted, as calm when the visitor prefers reduced motion,
// and as "hand" (stages hand over to each other, see handoff.js) when motion is allowed.
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) d.classList.add('calm');
  else if ('IntersectionObserver' in window) d.classList.add('hand');
})();
