const root = document.documentElement;

// Theme toggle: dark by default, remembers the viewer's choice.
document.querySelector('.theme').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked: theme lasts this visit only */ }
});

document.getElementById('year').textContent = new Date().getFullYear();

// Mark the section in view in the navigation, and move the drop of glass there.
const drop = document.querySelector('.drop');
function moveDrop() {
  const link = document.querySelector('.bar [aria-current]');
  if (!link) return;
  drop.style.width = `${link.offsetWidth}px`;
  drop.style.translate = `${link.offsetLeft}px`;
}
const links = new Map([...document.querySelectorAll('.bar a')].map((a) => [a.hash.slice(1), a]));
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const link = links.get(e.target.id);
    if (e.isIntersecting) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  moveDrop();
}, { rootMargin: '-35% 0px -65% 0px' });
document.querySelectorAll('main > section').forEach((s) => spy.observe(s));
new ResizeObserver(moveDrop).observe(document.querySelector('.bar'));

// Liquid Glass: bend what is behind an element, strongest at its rim.
// Only Chromium renders SVG filters in backdrop-filter; elsewhere the CSS glass stays.
const canRefract = navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium')
  && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

// Each pixel's red and green say how far to shift the backdrop in x and y (mid-grey = none).
function displacementMap(w, h, { bezel, strength }) {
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
      shift[i] = -cx / len * bend;
      shift[i + 1] = -cy / len * bend;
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
function refract(el, { bezel, strength, after = '' }) {
  const id = `glass-${refract.count = (refract.count || 0) + 1}`;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  document.body.append(svg);
  new ResizeObserver(() => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const { href, scale } = displacementMap(w, h, { bezel: bezel * h, strength: strength * h });
    svg.innerHTML = `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
      <feImage href="${href}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    el.style.backdropFilter = `url(#${id}) ${after}`;
  }).observe(el);
}

if (canRefract) {
  refract(document.querySelector('.drop'), { bezel: .18, strength: .08 });
  document.querySelectorAll('.glass').forEach((el) => refract(el, { bezel: .5, strength: .23, after: 'blur(3px) saturate(1.6)' }));
}

// Light spreads from where the glass is pressed.
addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.glass');
  if (!el) return;
  const box = el.getBoundingClientRect();
  el.style.setProperty('--x', `${e.clientX - box.left}px`);
  el.style.setProperty('--y', `${e.clientY - box.top}px`);
});
