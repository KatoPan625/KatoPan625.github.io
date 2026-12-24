const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Theme toggle: dark by default, remembers the viewer's choice.
document.querySelector('.theme').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked: theme lasts this visit only */ }
});

document.getElementById('year').textContent = new Date().getFullYear();

// Mark the section in view in the navigation.
const links = new Map([...document.querySelectorAll('.bar a')].map((a) => [a.hash.slice(1), a]));
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const link = links.get(e.target.id);
    if (e.isIntersecting) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-35% 0px -65% 0px' });
document.querySelectorAll('main > section').forEach((s) => spy.observe(s));

// Liquid Glass: bend what is behind an element, strongest at its rim.
// Only Chromium renders SVG filters in backdrop-filter; elsewhere the CSS glass stays.
const canRefract = navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium')
  && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

// Each pixel's red and green say how far to shift the backdrop in x and y (mid-grey = none).
function displacementMap(w, h, { bezel, strength, zoom }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  const radius = Math.min(w, h) / 2;
  const shift = new Float32Array(w * h * 2);
  let max = 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + .5 - w / 2, py = y + .5 - h / 2;
      const cx = Math.sign(px) * Math.max(Math.abs(px) - (w / 2 - radius), 0);
      const cy = Math.sign(py) * Math.max(Math.abs(py) - (h / 2 - radius), 0);
      const len = Math.hypot(cx, cy) || 1;
      const bend = strength * (1 - Math.min(Math.max(radius - len, 0) / bezel, 1)) ** 2;
      const i = (y * w + x) * 2;
      shift[i] = -cx / len * bend - px * (1 - 1 / zoom);
      shift[i + 1] = -cy / len * bend - py * (1 - 1 / zoom);
      max = Math.max(max, Math.abs(shift[i]), Math.abs(shift[i + 1]));
    }
  }
  for (let i = 0; i < w * h; i++) {
    image.data.set([127.5 + 127.5 * shift[i * 2] / max, 127.5 + 127.5 * shift[i * 2 + 1] / max, 128, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  return { href: canvas.toDataURL(), scale: max * 2 };
}

// Keep strength under half of bezel: past that the image folds over itself.
function refract(el, { bezel, strength, zoom = 1, dispersion = 0, after = '' }) {
  const id = `glass-${refract.count = (refract.count || 0) + 1}`;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  document.body.append(svg);
  new ResizeObserver(() => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const { href, scale } = displacementMap(w, h, { bezel: bezel * h, strength: strength * h, zoom });
    const bendBy = (s, result) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;
    const only = (row, name) => `<feColorMatrix in="${name}" values="${[0, 1, 2].map((r) => (r === row ? [0, 1, 2].map((c) => +(c === row)).join(' ') : '0 0 0') + ' 0 0').join(' ')} 0 0 0 1 0" result="${name}"/>`;
    // Dispersion bends red, green and blue by different amounts, like a real lens edge.
    const body = dispersion
      ? ['r', 'g', 'b'].map((c, i) => bendBy(scale * (1 + dispersion * (i - 1)), c) + only(i, c)).join('')
        + '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>'
      : bendBy(scale, 'out');
    svg.innerHTML = `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
      <feImage href="${href}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>${body}</filter>`;
    el.style.backdropFilter = `url(#${id}) ${after}`;
  }).observe(el);
}

const lens = document.querySelector('.lens');
if (canRefract) {
  refract(lens, { bezel: .45, strength: .17, zoom: 1.08, dispersion: .07, after: 'blur(.5px)' });
  document.querySelectorAll('.glass').forEach((el) => refract(el, { bezel: .5, strength: .23, after: 'blur(3px) saturate(1.6)' }));
}

// The lens glides across the name once on load, then follows a mouse or a finger.
const hero = document.querySelector('.hero');
const title = hero.querySelector('h1');
const at = { x: 0, y: 0 };
let target = null, frame = 0, touched = false;

const place = () => { lens.style.transform = `translate(${at.x - lens.offsetWidth / 2}px, ${at.y - lens.offsetHeight / 2}px)`; };
const onTitle = (ratio) => ({
  x: title.offsetLeft + title.offsetWidth * ratio,
  y: title.offsetTop + title.offsetHeight * .54,
});
function step() {
  at.x += (target.x - at.x) * .09;
  at.y += (target.y - at.y) * .09;
  const settled = Math.hypot(target.x - at.x, target.y - at.y) < .3;
  if (settled) Object.assign(at, target);
  place();
  frame = settled ? 0 : requestAnimationFrame(step);
}
function moveTo(point) {
  target = point;
  if (reducedMotion.matches) { Object.assign(at, point); place(); } else if (!frame) frame = requestAnimationFrame(step);
}
const rest = () => onTitle(.8);

Object.assign(at, reducedMotion.matches ? rest() : onTitle(.08));
place();
document.fonts.ready.then(() => { if (!touched) moveTo(rest()); });
addEventListener('resize', () => moveTo(rest()));
hero.addEventListener('pointermove', (e) => {
  if (reducedMotion.matches) return;
  touched = true;
  const box = hero.getBoundingClientRect();
  moveTo({ x: e.clientX - box.left, y: e.clientY - box.top });
}, { passive: true });
hero.addEventListener('pointerleave', () => moveTo(rest()));
