// The moving parts in the project cards: a receipt being read, the system behind it,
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
          scan += dt / 1.9;
          show(scan);
          if (scan > 1.3) { scanning(); scanning = null; }
        }
        return !!scanning || Math.hypot(aim[0] - turn[0], aim[1] - turn[1]) > .002;
      },
    });
    document.fonts.ready.then(() => { print(); draw(); });
    $('.art', box).remove();
    if (!stillMotion.matches) {
      box.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const r = box.getBoundingClientRect();
        aim = [-.5 + ((e.clientX - r.left) / r.width - .4) * .8, .12 + ((e.clientY - r.top) / r.height - .5) * .35];
        wake();
      });
      box.addEventListener('pointerleave', () => { aim = [-.5, .12]; wake(); });
    }
  } else canvas.remove();

  if (!wake || stillMotion.matches) return; // the facts are already on screen
  const start = demo(button, () => {
    scan = -.1; show(scan);
    // Off screen the loop rests, so give up rather than wait for it.
    return Promise.race([new Promise((done) => { scanning = done; wake(); }), pause(4000)]).then(() => { scanning = null; scan = 1.3; show(scan); wake(); });
  });
  whenSeen(box, start);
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

/* Toolkit: one solid per coding agent, modelled on its mascot or mark: Claude Code, Codex, Antigravity */
(() => {
  const box = $('.agents'), items = [...box.querySelectorAll('li')];
  // Right half of the Antigravity mark: over the top, round the foot, back underneath. The shader mirrors it.
  const HALF = [[-.2, .85], [0, .92], [.2, .85], [.35, .6], [.46, .1], [.6, -.36], [.78, -.67], [.97, -.83], [.99, -.92], [.87, -.94], [.68, -.8], [.48, -.53], [.3, -.23], [.16, -.11], [0, -.08], [-.16, -.11]];
  const ARCH = [[-.6, -.08], [-.6, .92]];
  for (let i = 1; i < HALF.length - 2; i++) for (const t of [0, .5]) {
    const [a, b, c, d] = HALF.slice(i - 1, i + 3);
    ARCH.push([0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  ARCH.push(HALF.at(-2));
  const canvas = sceneCanvas(box), gl = canvas.getContext('webgl2');
  const program = gl && glProgram(gl, `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`, `#version 300 es
    precision highp float;
    uniform vec4 cell; uniform vec2 turn, arch[ARCH]; uniform float lift, light; uniform int kind, skin;   // skin: 0 plain, 1 Christmas, 2 Lunar New Year
    out vec4 color;
    float bar(vec2 p, vec2 a, vec2 b) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
    float rod(vec3 p, vec3 a, vec3 b) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
    float rect(vec2 p, vec2 reach) { p = abs(p) - reach; return length(max(p, 0.)) + min(max(p.x, p.y), 0.); }
    float slab(float d, float z, float deep, float r) { vec2 w = vec2(d, abs(z) - deep) + r; return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - r; }
    float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
    float egg(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.) / length(p / (r * r)); }
    float prompt(vec2 p) { return min(min(bar(p, vec2(-.2, .11), vec2(-.08, 0)), bar(p, vec2(-.08, 0), vec2(-.2, -.11))), bar(p, vec2(.06, -.1), vec2(.2, -.1))); }
    const float PIXEL = .118;
    float crab(vec3 p) {
      vec2 q = vec2(abs(p.x), p.y) / PIXEL;
      float d = min(rect(q - vec2(0, 1), vec2(6, 3.75)), rect(q - vec2(6.5, .05), vec2(1.5, 1)));
      d = min(d, min(rect(q - vec2(2.5, -3.25), vec2(.5, 1.5)), rect(q - vec2(4.5, -3.25), vec2(.5, 1.5))));
      return slab(d * PIXEL, p.z, .2, .012);
    }
    float cloud(vec3 p) {
      vec3 q = vec3(abs(p.x), p.yz);
      float head = egg(p - vec3(0, .26, 0), vec3(.66, .5, .46));
      head = melt(head, length(q - vec3(.17, .62, 0)) - .3, .07);
      head = melt(head, length(q - vec3(.5, .46, 0)) - .28, .07);
      head = melt(head, length(q - vec3(.6, .12, 0)) - .27, .07);
      head = melt(head, length(q - vec3(.3, -.04, 0)) - .26, .07);
      head = -melt(-head, .36 - p.z, .12);                                   // a flat face
      head = max(head, -(slab(rect(p.xy - vec2(0, .24), vec2(.4, .24)) - .09, p.z - .5, .2, .02))); // with a screen set into it
      float body = egg(p - vec3(0, -.52, 0), vec3(.29, .3, .23));
      body = melt(body, rod(q, vec3(.27, -.4, 0), vec3(.43, -.62, .02)) - .095, .06);
      body = melt(body, rod(q, vec3(.14, -.72, 0), vec3(.14, -.86, .02)) - .1, .05);
      return min(head, body);
    }
    float bow(vec3 p) {
      vec2 q = vec2(abs(p.x), p.y); float d = 1e3, side = 1.;
      for (int i = 0, j = ARCH - 1; i < ARCH; j = i++) {
        vec2 a = arch[i], b = arch[j]; d = min(d, bar(q, a, b));
        if ((a.y > q.y) != (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) side = -side;
      }
      return slab(side * d, p.z, .17, .07);
    }
    // Costumes. Those with two materials return the distance to each.
    float box(vec3 p, vec3 at, vec3 reach) { p = abs(p - at) - reach; return length(max(p, 0.)) + min(max(p.x, max(p.y, p.z)), 0.); }
    float around(vec3 p, float count) { float part = 6.2831853 / count, a = atan(p.x, p.z); return a - part * floor(a / part + .5); }
    float cone(vec2 q, float top, float base, float r) { return max(dot(q - vec2(0, top), normalize(vec2(top - base, r))), base - q.y) - .025; }
    vec2 santa(vec3 p) {
      p -= vec3(.46, .6, 0); p.xy = mat2(.978, .208, -.208, .978) * p.xy;
      float red = min(box(p, vec3(.01, .12, 0), vec3(.22, .07, .19)), box(p, vec3(.05, .24, 0), vec3(.17, .06, .15)));
      red = min(red, min(box(p, vec3(.1, .34, 0), vec3(.12, .05, .11)), box(p, vec3(.23, .31, 0), vec3(.07, .05, .07))));
      return vec2(red, min(box(p, vec3(0), vec3(.28, .065, .25)), box(p, vec3(.32, .22, 0), vec3(.065)))) - .004;
    }
    float leafHat(vec3 p) { p -= vec3(0, .56, 0); return cone(vec2(length(p.xz), p.y), .42, .02, .62); }
    vec2 scarf(vec3 p) {
      vec3 q = p - vec3(.15, 0, 0); q.x += (p.y + .3) * .12;
      return vec2(length(vec2(length(p.xz) - .2, (p.y + .3) * .85)) - .085, box(q, vec3(0, -.5, .25), vec3(.055, .17, .015)) - .02);
    }
    float flower(vec3 p) {
      float a = around(p.xzy, 5.);
      return min((length(vec3(length(p.xy) * vec2(cos(a), sin(a)) - vec2(.095, 0), p.z * 1.4)) - .075) * .7, length(p - vec3(0, 0, .04)) - .045);
    }
    // The flower nearest to p: one on Codex, three on the Antigravity mark.
    vec3 atFlower(vec3 p) {
      if (kind == 1) return p - vec3(-.4, .62, .27);
      vec3 a = p - vec3(-.29, .5, .19), b = p - vec3(-.06, .74, .19), c = p - vec3(.5, -.1, .19);
      float x = dot(a, a), y = dot(b, b), z = dot(c, c);
      return x < y && x < z ? a : y < z ? b : c;
    }
    vec3 atGift(vec3 p) { p -= vec3(.47, -.56, .13); p.xy = mat2(.97, -.24, .24, .97) * p.xy; return p; }
    float gift(vec3 p) { return box(atGift(p), vec3(0), vec3(.105, .15, .012)) - .012; }
    // A string of lights across the mark, front and back: distance to the bulbs and to the wire.
    vec2 lights(vec3 p, float y, float sag, float w) {
      p.z = abs(p.z) - .18; float gap = w / 3., x = gap * clamp(floor(p.x / gap + .5), -3., 3.);
      float bulb = length(p - vec3(x, y - sag * (1. - x * x / w / w), .03)) - .048;
      return vec2(bulb, max(length(vec2((p.y - y + sag * (1. - p.x * p.x / w / w)) * .85, p.z)) - .016, abs(p.x) - w));
    }
    vec2 lights(vec3 p) { vec2 a = lights(p, .56, .1, .33), b = lights(p, .2, .13, .45); return min(a, b); }
    // A lantern under the arch: the paper, then its caps, cord and tassel.
    vec2 lantern(vec3 p) {
      float r = length(p.xz), y = p.y + .4;
      return vec2(egg(vec3(p.x, y, p.z), vec3(.2, .16, .2)), min(max(r - .085, abs(abs(y) - .155) - .022), min(max(r - .012, abs(p.y + .15) - .12), max(r - .035 + .1 * (y + .2), abs(y + .27) - .1))));
    }
    float star(vec3 p) {
      p.y -= 1.01; float a = abs(mod(atan(p.x, p.y) + .6283185, 1.2566371) - .6283185);
      vec2 tip = vec2(.15, 0), edge = vec2(.0571, .0415) - tip;
      return slab(dot(length(p.xy) * vec2(cos(a), sin(a)) - tip, normalize(vec2(edge.y, -edge.x))), p.z, .05, .02);
    }
    float solid(vec3 p) {
      float d = kind == 0 ? crab(p) : kind == 1 ? cloud(p) : bow(p);
      if (skin == 1) {
        vec2 worn = kind == 0 ? santa(p) : kind == 1 ? scarf(p) : lights(p);
        return min(kind == 2 ? min(d, star(p)) : d, min(worn.x, worn.y));
      }
      if (skin == 2) {
        if (kind == 0) return min(d, leafHat(p));
        vec2 worn = kind == 1 ? vec2(gift(p)) : lantern(p);
        return min(min(d, flower(atFlower(p))), min(worn.x, worn.y));
      }
      return d;
    }
    #define SNOW mix(vec3(.95, .96, 1), vec3(.74, .84, .96), light)   // bluer on a white page
    const vec3 RED = vec3(.80, .10, .12), GOLD = vec3(1, .78, .18);
    vec4 costume(vec3 p, vec3 n) {   // w < 0: not part of it
      const float ON = .004;
      float angle = atan(p.x, p.z);
      if (skin == 1) {
        if (kind == 0) { vec2 h = santa(p); return min(h.x, h.y) > ON ? vec4(-1) : vec4(h.x < h.y ? RED : SNOW, 0); }
        if (kind == 1) {
          vec2 s = scarf(p);
          if (min(s.x, s.y) < ON) return vec4(mix(RED, SNOW, smoothstep(-.15, .15, sin(s.x < s.y ? angle * 12. : p.y * 60.))), 0);
          return p.y > .3 && n.y + (p.y - .62) * .9 + .05 * sin(p.x * 31.) * sin(p.z * 27. + 1.) > .72 ? vec4(SNOW, .1) : vec4(-1);
        }
        if (star(p) < ON) return vec4(GOLD, .5);
        vec2 l = lights(p);
        if (l.x < ON) {
          float i = mod(floor(p.x / (p.y > .3 ? .11 : .15) + .5) + 6., 3.);
          return vec4(i < .5 ? GOLD : i < 1.5 ? vec3(1, .25, .22) : vec3(.98, .97, .92), .6);
        }
        if (l.y < ON) return vec4(.05, .22, .14, 0);
        return p.y > .84 + .025 * sin(p.x * 34.) || (n.y > .62 && p.y > .1) ? vec4(SNOW, .1) : vec4(-1);
      }
      if (kind == 0) return leafHat(p) > ON ? vec4(-1) : vec4(vec3(.93, .82, .56) * (.86 + .14 * smoothstep(-.5, .2, sin(length(p.xz) * 75.))), 0);
      if (flower(atFlower(p)) < ON) return vec4(length(atFlower(p).xy) < .045 ? vec3(.86, .36, .10) : GOLD, .15);
      if (kind == 1) return gift(p) > ON ? vec4(-1) : vec4(length(atGift(p).xy) < .055 && atGift(p).z > 0. ? GOLD : RED, .1);
      vec2 l = lantern(p);
      if (min(l.x, l.y) > ON) return vec4(-1);
      return l.x < l.y ? vec4(vec3(.92, .13, .10) * (.82 + .18 * cos(angle * 10.)), .45) : vec4(GOLD, .2);
    }
    // Colour, and in w how much of it shines by itself.
    vec4 paint(vec3 p, vec3 n) {
      if (skin > 0) { vec4 worn = costume(p, n); if (worn.w >= 0.) return worn; }
      if (kind == 0) return vec4(rect(vec2(abs(p.x), p.y) / PIXEL - vec2(3.5, 1.75), vec2(.5, 1)) < 0. && n.z > .5 ? vec3(.01) : vec3(.84, .45, .33), 0);
      if (kind == 1) {
        float px = 2. / cell.z;
        if (p.z > .2 && p.z < .34 && rect(p.xy - vec2(0, .24), vec2(.4, .24)) < .085)
          return mix(vec4(.05, .07, .22, 0), vec4(.5, .92, 1, 1), 1. - smoothstep(-px, px, prompt((p.xy - vec2(0, .24)) / 1.15) - .026));
        return mix(vec4(.17, .38, .93, 0), vec4(.95, .95, 1, .5), p.z > 0. && p.y < -.3 ? 1. - smoothstep(-px, px, prompt((p.xy - vec2(0, -.48)) / .62) * .62 - .02) : 0.);
      }
      vec4 sum = vec4(.19, .52, 1, 1) * (.12 + 3. * smoothstep(.25, -.35, p.y));
      sum += vec4(.97, .70, .12, 1) * 2.2 * exp(-dot(p.xy - vec2(-.2, .85), p.xy - vec2(-.2, .85)) * 9.);
      sum += vec4(.95, .30, .22, 1) * 2.6 * exp(-dot(p.xy - vec2(.26, .68), p.xy - vec2(.26, .68)) * 8.);
      sum += vec4(.45, .76, .38, 1) * 1.6 * exp(-dot(p.xy - vec2(-.42, .42), p.xy - vec2(-.42, .42)) * 9.);
      sum += vec4(.55, .47, .95, 1) * 1.4 * exp(-dot(p.xy - vec2(.5, .05), p.xy - vec2(.5, .05)) * 10.);
      return vec4(sum.rgb / sum.w, .25);
    }
    void main() {
      vec2 at = (gl_FragCoord.xy - cell.xy) / cell.z;
      float cy = cos(turn.x), sy = sin(turn.x), cx = cos(turn.y), sx = sin(turn.y);
      mat3 spin = mat3(cy, 0, -sy, 0, 1, 0, sy, 0, cy) * mat3(1, 0, 0, 0, cx, sx, 0, -sx, cx), back = transpose(spin);
      vec3 eye = vec3(0, 0, 5), ray = normalize(vec3(at.x * 1.25, at.y * 1.25 - lift, 0) - eye);
      vec3 o = back * eye, r = back * ray, near = o;
      float t = 3.6, least = 1e3, d;
      for (int i = 0; i < 80; i++) {
        d = solid(o + r * t);
        if (d < least) { least = d; near = o + r * t; }
        if (d < .001 || t > 6.4) break;
        t += d * .85;
      }
      float cover = 1. - smoothstep(0., 2.5 / cell.z, least); // soft edge from the closest miss
      if (cover <= 0.) discard;
      vec2 e = vec2(.004, 0);
      vec3 own = normalize(vec3(solid(near + e.xyy) - solid(near - e.xyy), solid(near + e.yxy) - solid(near - e.yxy), solid(near + e.yyx) - solid(near - e.yyx)));
      vec4 base = paint(near, own);
      vec3 n = spin * own, key = normalize(vec3(-.4, .7, .9));
      float shine = kind == 2 ? .3 : .12;
      vec3 c = base.rgb * (.42 + .68 * max(dot(n, key), 0.) + .1 * max(n.y, 0.));
      c += shine * smoothstep(.6, .97, dot(reflect(ray, n), key)) * (1. - base.w);  // broad softbox
      c += mix(base.rgb, vec3(1), .4) * pow(1. - max(dot(n, -ray), 0.), 3.) * mix(.45, .15, light); // rim
      c = mix(c, base.rgb, base.w);
      color = vec4(min(c, 1.), 1) * cover;
    }`.replaceAll('ARCH', ARCH.length));
  if (!program) { canvas.remove(); return; }
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const at = Object.fromEntries(['cell', 'turn', 'lift', 'light', 'kind', 'skin'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.uniform2fv(gl.getUniformLocation(program, 'arch'), ARCH.flat());
  const REST = [-.42, .16], FULL = Math.PI * 2;
  const solids = items.map(() => ({ turn: [...REST], aim: [...REST], lift: 0, up: 0, wait: 0 }));
  const draw = () => {
    if (gl.isContextLost()) return;
    const w = canvas.width / solids.length, h = canvas.height;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.uniform1f(at.light, document.documentElement.dataset.theme === 'light' ? 1 : 0);
    gl.uniform1i(at.skin, Math.max(['', 'christmas', 'newyear'].indexOf(document.documentElement.dataset.skin || ''), 0));
    solids.forEach((s, i) => {
      gl.viewport(Math.round(i * w), 0, Math.ceil(w), h);
      gl.scissor(Math.round(i * w), 0, Math.ceil(w), h);
      gl.uniform4f(at.cell, (i + .5) * w, h * .5, Math.min(w, h) * .5, 0);
      gl.uniform2f(at.turn, ...s.turn);
      gl.uniform1f(at.lift, s.lift);
      gl.uniform1i(at.kind, i);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.SCISSOR_TEST);
  };
  const wake = glLoop(canvas, {
    draw,
    step(dt) {
      const ease = 1 - Math.exp(-dt * 3.2);
      let moving = false;
      for (const s of solids) {
        if (s.wait > 0) { s.wait -= dt; moving = true; continue; }
        s.turn = s.turn.map((v, i) => v + (s.aim[i] - v) * ease);
        s.lift += (s.up - s.lift) * ease;
        moving ||= Math.abs(s.aim[0] - s.turn[0]) + Math.abs(s.aim[1] - s.turn[1]) + Math.abs(s.up - s.lift) > .002;
      }
      return moving;
    },
  });
  new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-theme', 'data-skin'] });
  // One turn each when first seen. Under the pointer (or a tap) each faces you, hops and says hi.
  whenSeen(box, () => { solids.forEach((s, i) => { s.wait = i * .16; s.turn[0] -= FULL; }); wake(); });
  items.forEach((item, i) => {
    const s = solids[i];
    let leaving = 0;
    const greet = (on) => {
      item.classList.toggle('hello', on);
      if (stillMotion.matches) return;
      s.aim = on ? [0, .06] : [...REST];
      s.up = on ? .1 : 0;
      wake();
    };
    item.addEventListener('pointerenter', () => { clearTimeout(leaving); greet(true); });
    // A finger leaves as soon as it lifts, so a tap keeps the greeting up for a moment.
    item.addEventListener('pointerleave', (e) => { leaving = setTimeout(greet, e.pointerType === 'touch' ? 2200 : 0, false); });
  });
})();
