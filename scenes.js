// The moving parts in the project list: a receipt being read, the system behind it,
// a sentence becoming a card on a board, and a commit going through CI.
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const $ = (selector, within = document) => within.querySelector(selector);

// A demo button that ignores presses while its demo runs.
function demo(button, run) {
  let running = false;
  const start = async () => {
    if (running) return;
    running = true;
    button.setAttribute('aria-disabled', 'true');
    try { await run(); } finally { running = false; button.removeAttribute('aria-disabled'); }
  };
  button.hidden = false;
  button.addEventListener('click', start);
  return start;
}

/* ReceiptLens: a sheet of paper in 3D, bent along its length, with a band of light reading it */
(() => {
  const box = $('.receipt'), button = $('.btn', box), facts = [...box.querySelectorAll('dl div')];
  const FIELDS = [.115, .235, .745]; // where merchant, date and total sit on the paper, 0 to 1 from the top
  const show = (scan) => facts.forEach((el, i) => el.classList.toggle('read', scan > FIELDS[i]));

  function paper() {
    const w = 512, h = 1000, sheet = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = sheet.getContext('2d');
    c.fillStyle = '#f7f6f2';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h - 18);
    for (let i = 16; i >= 0; i--) c.lineTo(i * 32, h - (i % 2 ? 0 : 18)); // torn edge
    c.fill();
    c.fillStyle = '#1d1d1f';
    const text = (left, right, y, size, weight = 400) => {
      c.font = `${weight} ${size}px Inter, "Segoe UI", sans-serif`;
      if (!right) { c.textAlign = 'center'; c.fillText(left, w / 2, y); return; }
      c.textAlign = 'left'; c.fillText(left, 44, y);
      c.textAlign = 'right'; c.fillText(right, w - 44, y);
    };
    const rule = (y) => { c.fillRect(44, y, w - 88, 3); };
    text('Bếp Nhà', '', 130, 60, 700);
    text('24/12/2026  18:42', '', 245, 32);
    rule(300);
    text('Cơm tấm', '45.000', 375, 34); text('Canh chua', '27.000', 440, 34); text('Trà đá', '15.000', 505, 34);
    rule(560);
    text('3 items', '87.000', 625, 30);
    text('Total', '87.000 ₫', 762, 50, 700);
    rule(820);
    text('Thank you', '', 890, 32);
    return sheet;
  }

  const canvas = sceneCanvas(box), gl = canvas.getContext('webgl2', { antialias: true });
  const program = gl && glProgram(gl, `#version 300 es
    layout(location=0) in vec2 at;     // across -1..1, down 0..1
    uniform float aspect, curl; uniform vec2 turn; uniform vec3 place;
    out vec2 vAt; out vec3 vNormal; out float vEdge;
    void main() {
      float a = (at.y - .5) * curl + .35 * curl * sin(at.y * 6.3);
      vec3 p = vec3(at.x * .5, (.5 - at.y) * 1.95, .5 * (1. - cos(a)) * 1.6);
      vec3 n = normalize(vec3(0, sin(a) * .9, cos(a)));
      float cy = cos(turn.x), sy = sin(turn.x), cx = cos(turn.y), sx = sin(turn.y);
      mat3 spin = mat3(cy, 0, -sy, 0, 1, 0, sy, 0, cy) * mat3(1, 0, 0, 0, cx, sx, 0, -sx, cx);
      p = spin * p; vNormal = spin * n;
      float depth = 4.2 - p.z;
      gl_Position = vec4((p.xy * place.z * 4.2 / depth + place.xy) * vec2(1. / aspect, 1), 0, 1);
      vAt = vec2(at.x * .5 + .5, at.y);
    }`, `#version 300 es
    precision highp float;
    in vec2 vAt; in vec3 vNormal; uniform sampler2D sheet; uniform float scan; uniform vec3 fields; out vec4 color;
    void main() {
      vec4 c = texture(sheet, vAt);
      float light = .62 + .42 * max(dot(normalize(vNormal), normalize(vec3(-.35, .5, .8))), 0.);
      vec3 green = vec3(.19, .82, .345);
      c.rgb *= light;
      for (int i = 0; i < 3; i++) {
        float inside = smoothstep(.046, .04, abs(vAt.y - fields[i])) * smoothstep(.475, .465, abs(vAt.x - .5));
        c.rgb = mix(c.rgb, c.rgb * mix(vec3(1), green * 1.15, .55), inside * smoothstep(0., .04, scan - fields[i]));
      }
      float band = scan - vAt.y;
      c.rgb = mix(c.rgb, green, exp(-abs(band) * 160.) * .95 + step(0., band) * exp(-band * 14.) * .4);
      color = vec4(c.rgb * c.a, c.a);
    }`);
  let wake = null, scan = 1.3, scanning = null, turn = [-.5, .12], aim = [-.5, .12];
  if (program) {
    gl.useProgram(program);
    const at = Object.fromEntries(['aspect', 'curl', 'turn', 'place', 'scan', 'fields'].map((n) => [n, gl.getUniformLocation(program, n)]));
    const rows = 48, strip = [];
    for (let i = 0; i <= rows; i++) strip.push(-1, i / rows, 1, i / rows);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const print = () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper()); gl.generateMipmap(gl.TEXTURE_2D); };
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    print();
    gl.uniform3f(at.fields, ...FIELDS);
    const draw = () => {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const aspect = canvas.width / canvas.height;
      gl.uniform1f(at.aspect, aspect);
      gl.uniform1f(at.curl, .95);
      gl.uniform2f(at.turn, ...turn);
      gl.uniform3f(at.place, -aspect * .46, 0, .86);
      gl.uniform1f(at.scan, scan);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, strip.length / 2);
    };
    wake = glLoop(canvas, {
      draw,
      step(dt) {
        const ease = 1 - Math.exp(-dt * 6);
        turn = turn.map((v, i) => v + (aim[i] - v) * ease);
        if (scanning) {
          scan = stillMotion.matches ? 1.31 : scan + dt / 1.9;
          show(scan);
          if (scan > 1.3) { scanning(); scanning = null; }
        }
        return !!scanning || Math.hypot(aim[0] - turn[0], aim[1] - turn[1]) > .002;
      },
    });
    document.fonts.ready.then(() => { print(); wake(); });

    if (!stillMotion.matches) {
      box.addEventListener('pointermove', (e) => {
        if (stillMotion.matches || e.pointerType === 'touch') return;
        const r = box.getBoundingClientRect();
        aim = [-.5 + ((e.clientX - r.left) / r.width - .4) * .8, .12 + ((e.clientY - r.top) / r.height - .5) * .35];
        wake();
      });
      box.addEventListener('pointerleave', () => { aim = [-.5, .12]; wake(); });
    }
  } else canvas.remove();

  const start = demo(button, () => {
    if (!wake || canvas.hidden || stillMotion.matches) {
      scan = scan > 1 ? -.1 : 1.3;
      button.textContent = scan > 1 ? 'Clear scan' : 'Scan receipt';
      show(scan);
      wake?.();
      return;
    }
    scan = -.1; show(scan);
    // Off screen the loop rests, so give up rather than wait for it.
    return Promise.race([new Promise((done) => { scanning = done; wake(); }), pause(4000)]).then(() => { scanning = null; scan = 1.3; show(scan); wake(); });
  });
  if (!wake || stillMotion.matches) button.textContent = 'Clear scan';
  if (wake) whenSeen(box, start);
})();

/* ReceiptLens system: isometric blocks on three separate networks, and one receipt travelling through */
(() => {
  const box = $('.system'), svg = $('svg', box), status = $('p', box);
  const NETS = [['Edge', 0, 0, 22, 56, '#ff9f0a'], ['App', 27, 0, 30, 56, '#2997ff'], ['Data', 62, 0, 52, 56, '#30d158']];
  const BLOCKS = {
    nginx: ['Nginx', 11, 28, 12, 12, 10], haproxy: ['HAProxy', 35, 28, 9, 12, 8],
    api1: ['', 49, 10, 9, 9, 10], api: ['API', 49, 28, 9, 9, 10], api3: ['', 49, 46, 9, 9, 10],
    storage: ['SeaweedFS', 72, 9, 12, 9, 7], queue: ['RabbitMQ', 76, 28, 14, 9, 6], ocr: ['OCR worker', 103, 28, 12, 12, 14], db: ['PostgreSQL', 72, 47, 12, 9, 9],
  };
  const STEPS = [
    ['nginx', 'Nginx takes the photo over HTTPS. It is the only way in, and it filters attacks.'],
    ['haproxy', 'HAProxy picks a healthy copy of the API.'],
    ['api', 'The API checks that the file really is an image.'],
    ['storage', 'SeaweedFS keeps the photo.'],
    ['queue', 'RabbitMQ queues the reading job.'],
    ['ocr', 'The OCR worker reads the photo and finds merchant, date and total.'],
    ['queue', 'RabbitMQ carries the result back.'],
    ['api', 'The API picks the result up.'],
    ['db', 'PostgreSQL stores it. The receipt is in your monthly spending.'],
  ];
  const make = (tag, attrs, parent = svg) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  };
  const flat = (x, y, z = 0) => [(x - y) * 5.2 + 300, (x + y) * 2.7 - z * 5.4 + 60];
  const shape = (points) => points.map((p) => flat(...p).map((v) => v.toFixed(1)).join()).join(' ');

  for (const [label, x, y, w, d, color] of NETS) {
    make('polygon', { class: 'net', style: `--c:${color}`, points: shape([[x, y], [x + w, y], [x + w, y + d], [x, y + d]]) });
    const [cx, cy] = flat(x, y + d), tx = cx - 8, ty = cy + 6;
    make('text', { class: 'net-name', x: tx, y: ty }).textContent = label;
  }
  const blocks = {};
  for (const [id, [label, x, y, w, d, h]] of Object.entries(BLOCKS).sort(([, a], [, b]) => a[1] + a[2] - b[1] - b[2])) {
    const g = make('g', { class: 'block' });
    const [l, r, t, b] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
    make('polygon', { class: 'left', points: shape([[l, b], [r, b], [r, b, h], [l, b, h]]) }, g);
    make('polygon', { class: 'right', points: shape([[r, t], [r, b], [r, b, h], [r, t, h]]) }, g);
    make('polygon', { class: 'top', points: shape([[l, t, h], [r, t, h], [r, b, h], [l, b, h]]) }, g);
    blocks[id] = g;
  }
  const token = make('circle', { class: 'token', r: 11 });
  // Names last, so no block covers them
  const names = {};
  for (const [id, [label, x, y, , , h]] of Object.entries(BLOCKS)) {
    if (!label) continue;
    const [tx, ty] = flat(x, y, h + 5);
    names[id] = make('text', { class: 'name', x: tx, y: ty }).textContent = label;
    names[id] = svg.lastChild;
  }
  const spot = (id) => { const [, x, y, , , h] = BLOCKS[id]; return flat(x, y, h + 1.5); };
  const put = ([x, y]) => { token.setAttribute('cx', x); token.setAttribute('cy', y); };
  const travel = (from, to) => new Promise((done) => {
    const began = performance.now(), time = stillMotion.matches ? 1 : 650;
    const tick = () => {
      const t = Math.min((performance.now() - began) / time, 1), s = smooth(t);
      put([from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s - Math.sin(t * Math.PI) * 34]);
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    tick();
  });
  const light = (id) => { for (const key in blocks) { blocks[key].classList.toggle('on', key === id); names[key]?.classList.toggle('on', key === id); } };

  box.hidden = false;
  demo($('.btn', box), async () => {
    let from = flat(-14, 28, 4);
    put(from);
    token.classList.add('on');
    for (const [id, line] of STEPS) {
      await travel(from, spot(id));
      from = spot(id);
      light(id);
      status.textContent = line;
      await pause(1500);
    }
    token.classList.remove('on');
    light('db');
  });
})();

/* Student OS: a typed sentence becomes a card on the board */
(() => {
  const box = $('.board'), line = $('.typed', box), todo = $('.column ul', box);
  const LINES = [
    ['Network report due Friday 9 pm', 'Network report', 'Fri, 21:00'],
    ['Database class Monday 7 am', 'Database class', 'Mon, 07:00'],
    ['Hand in the vision lab on Sunday', 'Vision lab', 'Sun, 23:59'],
  ];
  let turn = 0;
  const start = demo($('.btn', box), async () => {
    const [sentence, title, when] = LINES[turn++ % LINES.length], calm = stillMotion.matches;
    line.classList.add('typing');
    for (let i = calm ? sentence.length : 1; i <= sentence.length; i++) { line.textContent = sentence.slice(0, i); await pause(34); }
    await pause(calm ? 0 : 450);
    line.classList.remove('typing');
    const card = document.createElement('li');
    card.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: when }));
    const before = new Map([...todo.children].map((el) => [el, el.getBoundingClientRect().top]));
    const from = line.getBoundingClientRect();
    if (todo.children.length > 2) todo.lastElementChild.remove();
    todo.prepend(card);
    line.textContent = '';
    if (calm) return;
    const to = card.getBoundingClientRect(), ease = 'cubic-bezier(.3, 1.25, .5, 1)';
    for (const [el, top] of before) if (el.isConnected) el.animate([{ translate: `0 ${top - el.getBoundingClientRect().top}px` }, {}], { duration: 500, easing: ease });
    await card.animate([
      { translate: `${from.left - to.left}px ${from.top - to.top}px`, rotate: '-5deg', scale: 1.12, opacity: 0 },
      { opacity: 1, offset: .25 }, {},
    ], { duration: 700, easing: ease }).finished;
  });
  whenSeen(box, start);
})();

/* Dev Command Center: a commit lands, CI runs, the machine works harder for a moment */
(() => {
  const box = $('.center'), path = $('.cpu path', box), load = $('.cpu output', box);
  const repos = [...box.querySelectorAll('.repos li')], COUNT = 48;
  let values = Array.from({ length: COUNT }, (_, i) => 14 + 5 * Math.sin(i * .9) + 4 * Math.sin(i * 2.3)), turn = 0;
  const draw = () => {
    path.setAttribute('d', 'M' + values.map((v, i) => `${(i / (COUNT - 1) * 300).toFixed(1)} ${(58 - v * .55).toFixed(1)}`).join('L'));
    load.textContent = `CPU ${Math.round(values.at(-1))}%`;
  };
  draw();
  const start = demo($('.btn', box), async () => {
    const repo = repos[turn++ % repos.length], state = $('span', repo);
    repo.dataset.ci = 'run';
    state.textContent = 'CI running';
    for (let i = 0; i < 46; i++) {
      const busy = Math.sin(Math.min(i / 34, 1) * Math.PI);
      values = [...values.slice(1), 14 + busy * 62 + 6 * Math.sin(i * 1.7) + 4 * Math.sin(i * 3.1)];
      if (!stillMotion.matches || i === 45) draw();
      if (i === 32) { repo.dataset.ci = 'ok'; state.textContent = 'CI passed, just now'; }
      await pause(70);
    }
  });
  whenSeen(box, start);
})();
