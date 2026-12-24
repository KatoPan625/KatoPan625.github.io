// Seasonal skins: Christmas, Lunar New Year or none. The date picks one (seasonNow in index.html), the season button changes it.
// The costumes of the Toolkit agents are in scenes.js and follow data-skin on <html>.
(() => {
  const SKINS = ['', 'christmas', 'newyear'], NAMES = ['off', 'Christmas', 'Lunar New Year'];
  const button = document.querySelector('.season');
  const canvas = Object.assign(document.createElement('canvas'), { className: 'fall' }), c = canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  let bits = [], frame = 0, last = 0;
  const current = () => Math.max(SKINS.indexOf(root.dataset.skin || ''), 0);

  function scatter() {
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * scale; canvas.height = innerHeight * scale;
    c.scale(scale, scale);
    const count = Math.min(70, Math.round(innerWidth * innerHeight / 16000));
    bits = Array.from({ length: count }, (_, i) => {
      const near = Math.random();
      return { x: Math.random() * innerWidth, y: Math.random() * innerHeight, near, turn: Math.random() * 6.3, pink: i % 3 === 0 };
    });
  }
  function draw(dt) {
    const snow = root.dataset.skin === 'christmas', light = root.dataset.theme === 'light'
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.turn += dt * (.5 + b.near);
      b.y += dt * (18 + 34 * b.near);
      b.x += dt * Math.sin(b.turn) * 14;
      if (b.y > innerHeight + 10) { b.y = -10; b.x = Math.random() * innerWidth; }
      c.globalAlpha = .3 + .5 * b.near;
      c.beginPath();
      if (snow) {
        c.fillStyle = '#fff';
        c.arc(b.x, b.y, .8 + 1.8 * b.near, 0, 6.3);
      } else {
        c.fillStyle = b.pink ? '#ff8fb0' : light ? '#f2b01e' : '#ffcb45';
        c.ellipse(b.x, b.y, 3 + 3 * b.near, (2 + 2 * b.near) * (.35 + .65 * Math.abs(Math.cos(b.turn * 1.7))), b.turn, 0, 6.3);
      }
      c.fill();
    }
  }
  function tick(now) {
    draw(Math.min((now - last) / 1000, .05));
    last = now;
    frame = requestAnimationFrame(tick);
  }
  function show() {
    const i = current(), next = (i + 1) % SKINS.length;
    const falling = i && !(root.dataset.skin === 'christmas' && root.dataset.theme === 'light');   // by day the sky clears
    button.setAttribute('aria-label', `Seasonal look: ${NAMES[i]}. Switch to ${NAMES[next]}`);
    button.title = `Seasonal look: ${NAMES[i]}`;
    cancelAnimationFrame(frame);
    canvas.hidden = !falling;
    if (!falling) return;
    scatter();
    if (stillMotion.matches) draw(0); // a still scatter
    else { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  button.addEventListener('click', () => {
    const next = SKINS[(current() + 1) % SKINS.length];
    root.dataset.skin = next;
    // Back on the season's own look, forget the choice, so the look follows the date again.
    try { if (next === seasonNow) localStorage.removeItem('skin'); else localStorage.setItem('skin', next); } catch (e) { /* storage blocked: the look lasts this visit only */ }
    show();
  });
  let width = innerWidth; // phones change the height while scrolling; only a new width scatters again
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; show(); } });
  stillMotion.addEventListener('change', show);
  new MutationObserver(show).observe(root, { attributeFilter: ['data-theme'] });
  show();
})();
