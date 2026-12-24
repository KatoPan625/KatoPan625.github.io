const root = document.documentElement;

// Animates from the page as it is to the page after apply(). `kind` picks the animation in styles.css.
function change(kind, apply) {
  if (!document.startViewTransition || stillMotion.matches) { apply(); return Promise.resolve(); }
  root.dataset.change = kind;
  const move = document.startViewTransition(apply);
  move.ready.catch(() => {}); // skipped, for example in a hidden tab: apply() still ran
  return move.finished.finally(() => { if (root.dataset.change === kind) delete root.dataset.change; });
}

// Theme toggle: dark by default, remembers the viewer's choice.
document.querySelector('.theme').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => { root.dataset.theme = next; };
  // The wipe itself is in styles.css; without support or with reduced motion the theme just switches.
  change('theme', apply);
  try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked: theme lasts this visit only */ }
});

document.getElementById('year').textContent = new Date().getFullYear();

// DocSheet demo: one press turns the sample Word table into Excel, the next turns it back.
const convert = document.querySelector('.convert');
const convertButton = convert.querySelector('.btn');
convertButton.hidden = false;
convertButton.addEventListener('click', () => {
  const toExcel = convert.dataset.state === 'word';
  convert.dataset.state = toExcel ? 'excel' : 'word';
  convert.querySelector('.word').inert = toExcel;
  convert.querySelector('.sheet').inert = !toExcel;
  convertButton.textContent = toExcel ? 'Back to Word' : 'Convert to Excel';
  convert.querySelector('[role="status"]').textContent = toExcel
    ? 'One sheet per section, merged cells filled in, two problems flagged.'
    : 'A sample Word report: merged cells, two sections in one table.';
});
const tabs = convert.querySelectorAll('.tabs button');
tabs.forEach((tab) => tab.addEventListener('click', () => {
  tabs.forEach((t) => t.setAttribute('aria-pressed', t === tab));
  convert.querySelectorAll('[data-sheet]').forEach((body) => { body.hidden = body.dataset.sheet !== tab.dataset.open; });
}));

// "How it is built" grows the card into a page of its own, with an address you can share.
// The card itself moves into the dialog, so nothing is written twice. Without scripts the details open in place.
const page = document.querySelector('.case');
const gap = Object.assign(document.createElement('div'), { className: 'project' });
let opened = null;
function swap(card) {
  if (opened) {
    page.close();
    gap.replaceWith(opened);
    opened.querySelector('details').open = false;
  }
  if (card) {
    gap.style.height = `${card.offsetHeight}px`;
    card.replaceWith(gap);
    page.append(card);
    card.querySelector('details').open = true;
    page.setAttribute('aria-label', `${card.querySelector('h3').textContent} details`);
    page.showModal();
    page.scrollTop = 0;
  }
  opened = card;
}
async function showCase(card, animate = true) {
  if (card === opened) return;
  const moving = card || opened, art = moving.firstElementChild, back = card ? null : moving.querySelector('summary');
  const apply = () => { swap(card); back?.focus({ preventScroll: true }); };
  if (!animate) { apply(); return; }
  moving.style.viewTransitionName = 'case';
  art.style.viewTransitionName = 'case-art';
  await change('case', apply);
  moving.style.viewTransitionName = art.style.viewTransitionName = '';
}
const wanted = () => document.querySelector(`.project[id="${CSS.escape(location.hash.slice(1))}"]`);
document.querySelectorAll('.project summary').forEach((summary) => summary.addEventListener('click', (e) => {
  e.preventDefault();
  const card = summary.closest('.project');
  history.pushState({ inside: true }, '', `#${card.id}`);
  showCase(card);
}));
function leave() {
  if (history.state?.inside) { history.back(); return; } // popstate closes it
  history.replaceState(null, '', location.pathname);
  showCase(null);
}
page.querySelector('.close').addEventListener('click', leave);
page.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
addEventListener('popstate', () => showCase(wanted()));
if (wanted()) showCase(wanted(), false);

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
    image.data[i * 4] = 127.5 + 127.5 * shift[i * 2] / max;
    image.data[i * 4 + 1] = 127.5 + 127.5 * shift[i * 2 + 1] / max;
    image.data[i * 4 + 3] = 255;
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
    const size = Math.min(w, h);
    const { href, scale } = displacementMap(w, h, { bezel: bezel * size, strength: strength * size });
    svg.innerHTML = `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
      <feImage href="${href}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    el.style.backdropFilter = `url(#${id}) ${after}`;
  }).observe(el);
}

if (canRefract) {
  refract(document.querySelector('.sweep'), { bezel: .5, strength: .24, after: 'blur(.6px) saturate(1.3)' });
  refract(document.querySelector('.pour'), { bezel: .5, strength: .24, after: 'saturate(1.2)' });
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
