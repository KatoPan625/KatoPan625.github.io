// Shared by field.js and scenes.js: the small WebGL2 parts and the "draw only while moving" loop.
const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = (t) => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };

function glProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  if (!gl.isContextLost()) console.warn('Shader:', gl.getProgramInfoLog(program));
  return null;
}

function sceneCanvas(parent) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'field' });
  canvas.setAttribute('aria-hidden', 'true');
  parent.prepend(canvas);
  return canvas;
}

// step(dt) returns true while something still moves; then drawing stops until wake().
function glLoop(canvas, { step, draw, resized }) {
  let frame = 0, last = 0, visible = false;
  const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  function tick(now) {
    const dt = Math.min(Math.max(now - last, 0) / 1000, .05);
    last = now;
    const moving = step(dt);
    draw();
    frame = moving && visible ? requestAnimationFrame(tick) : 0;
  }
  new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; wake(); }).observe(canvas);
  new ResizeObserver(() => {
    if (!canvas.clientWidth) return;
    const scale = Math.min(devicePixelRatio, 1.75);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    resized?.();
    draw();
  }).observe(canvas);
  // Losing the graphics context reveals whatever is under the canvas.
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  return wake;
}

// Runs a demo once, the first time most of it is on screen. Never under reduced motion.
function whenSeen(el, run) {
  if (stillMotion.matches) return;
  const seen = new IntersectionObserver((entries) => {
    if (!entries.at(-1).isIntersecting) return;
    seen.disconnect();
    run();
  }, { threshold: .7 });
  seen.observe(el);
}
