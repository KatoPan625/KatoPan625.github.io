// A field of hexagonal columns in 3D (plain WebGL2, no library). Drawn twice: behind the hero,
// where it ripples under the pointer, and in the Network Quality Map card, where it is the map.
// It only draws while something moves. Without WebGL2 the hero stays plain and the card keeps its SVG.
(() => {
  const RIPPLES = 6, RIPPLE_LIFE = 3.6, CELL = .6;

  const VERTEX = `#version 300 es
    layout(location=0) in vec3 corner;   // unit column: y is 0 at the foot, 1 at the top
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 cell;     // x, z, height
    uniform vec3 eye; uniform mat3 basis; uniform vec2 lens;
    uniform vec4 quiet;                  // screen ellipse kept dim behind the small text
    uniform vec4 clearing;               // screen ellipse kept low so the text stays readable
    uniform vec4 ripples[${RIPPLES}];    // x, z, age, strength
    uniform vec3 pointer;                // x, z, strength
    uniform float rise, tall;
    out vec3 vNormal; out vec2 vTop; out float vUp, vLit, vLevel, vDepth, vOpen, vLoud;
    vec4 project(vec3 p) {
      vec3 v = (p - eye) * basis;
      return vec4(v.xy / lens, (v.z * 60.5 - 60.) / 59.5, v.z);
    }
    void main() {
      vec4 foot = project(vec3(cell.x, 0, cell.y));
      float open = clearing.z > 0. ? smoothstep(.75, 1.5, length((foot.xy / foot.w - clearing.xy) / clearing.zw)) : 1.;
      float grown = smoothstep(0., 1., rise * 1.5 - length(cell.xy) * .045);
      float height = .12 + cell.z * tall * mix(.06, 1., open) * grown;
      float lit = 0.;
      for (int i = 0; i < ${RIPPLES}; i++) {
        vec4 r = ripples[i];
        float front = distance(cell.xy, r.xy) - r.z * 8.;
        lit += r.w * exp(-front * front * .55) * exp(-r.z * .9);
      }
      vec2 away = cell.xy - pointer.xy;
      lit += pointer.z * exp(-dot(away, away) * .22) * .75;
      lit *= mix(.3, 1., open);
      height += lit * 1.3;
      vec4 at = project(vec3(cell.x + corner.x * ${CELL}, corner.y * height, cell.y + corner.z * ${CELL}));
      gl_Position = at;
      vNormal = normal; vTop = corner.xz; vUp = corner.y; vLit = lit; vLevel = cell.z; vDepth = at.w; vOpen = open;
      vLoud = quiet.z > 0. ? smoothstep(.7, 1.5, length((at.xy / at.w - quiet.xy) / quiet.zw)) : 1.;
    }`;

  const FRAGMENT = `#version 300 es
    precision highp float;
    in vec3 vNormal; in vec2 vTop; in float vUp, vLit, vLevel, vDepth, vOpen, vLoud;
    uniform vec3 ground, face, rim, accent; uniform vec2 fog; uniform bool map;
    out vec4 color;
    void main() {
      vec3 top = mix(face, rim, vLevel * .35), edge = rim;
      if (map) {
        top = vLevel < .45 ? vec3(.19, .82, .345) : vLevel < .65 ? vec3(1., .84, .04) : vLevel < .82 ? vec3(1., .62, .04) : vec3(1., .27, .23);
        edge = mix(top, vec3(1), .45);
      }
      vec2 a = abs(vTop);
      float inset = .866 - max(a.x, a.x * .5 + a.y * .866);
      float line = 1. - smoothstep(.03, .03 + max(fwidth(inset) * 1.5, .03), inset);
      vec3 c = vNormal.y > .5
        ? mix(top, edge, line * mix(.3, .8, vOpen))
        : top * (.34 + .4 * max(dot(vNormal, normalize(vec3(-.7, 0, .6))), 0.)) * mix(.45, 1., vUp);
      c = mix(c, accent, min(vLit, 1.) * (vNormal.y > .5 ? .85 : .7 * vUp));
      c = mix(c, ground, (1. - vLoud) * .72);
      color = vec4(mix(c, ground, smoothstep(fog.x, fog.y, vDepth)), 1);
    }`;

  // One column: the top as a fan, then six sides. The foot is never seen.
  function column() {
    const out = [];
    const at = (i) => [Math.sin(i * Math.PI / 3), Math.cos(i * Math.PI / 3)];
    for (let i = 0; i < 6; i++) {
      const [ax, az] = at(i), [bx, bz] = at(i + 1), [nx, nz] = at(i + .5);
      out.push(0, 1, 0, 0, 1, 0, ax, 1, az, 0, 1, 0, bx, 1, bz, 0, 1, 0);
      for (const [x, y, z] of [[ax, 0, az], [bx, 0, bz], [bx, 1, bz], [ax, 0, az], [bx, 1, bz], [ax, 1, az]]) out.push(x, y, z, nx, 0, nz);
    }
    return new Float32Array(out);
  }

  function grid(x0, x1, z0, z1, keep = () => true) {
    const cells = [], dx = CELL * Math.sqrt(3) * 1.04, dz = CELL * 1.5 * 1.04;
    for (let row = Math.ceil(z0 / dz); row * dz <= z1; row++) {
      for (let col = Math.ceil(x0 / dx); col * dx <= x1; col++) {
        const x = (col + (row & 1) / 2) * dx, z = row * dz;
        if (keep(x, z)) cells.push(x, z, 0);
      }
    }
    return new Float32Array(cells);
  }

  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

  // Returns null when the browser cannot draw it.
  function createField(canvas, { cells, eye, target, fov, fog, tall, map = false, step }) {
    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) return null;
    const program = glProgram(gl, VERTEX, FRAGMENT);
    if (!program) return null;
    gl.useProgram(program);
    const u = (name) => gl.getUniformLocation(program, name);
    const at = Object.fromEntries(['eye', 'basis', 'lens', 'clearing', 'quiet', 'ripples', 'pointer', 'rise', 'tall', 'ground', 'face', 'rim', 'accent', 'fog', 'map'].map((n) => [n, u(n)]));

    const mesh = column();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, cells, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 12, 0);
    gl.vertexAttribDivisor(2, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform2f(at.fog, ...fog);
    gl.uniform1f(at.tall, tall);
    gl.uniform1i(at.map, map);

    const field = {
      eye, clearing: [0, 0, 0, 0], quiet: [0, 0, 0, 0], ripples: [], pointer: [0, 0, 0], rise: 1, cells,
      colors(ground, face, rim, accent) {
        gl.useProgram(program);
        for (const [name, value] of Object.entries({ ground, face, rim, accent })) gl.uniform3fv(at[name], value);
        gl.clearColor(...ground, 1);
      },
      upload() { gl.bufferSubData(gl.ARRAY_BUFFER, 0, cells); },
      // Where a point on the screen meets the ground.
      ground(clientX, clientY) {
        const box = canvas.getBoundingClientRect();
        const [r, up, f] = axes(), [lx, ly] = lens();
        const sx = ((clientX - box.left) / box.width * 2 - 1) * lx, sy = (1 - (clientY - box.top) / box.height * 2) * ly;
        const ray = f.map((v, i) => v + r[i] * sx + up[i] * sy);
        const t = -field.eye[1] / Math.min(ray[1], -.05);
        return [field.eye[0] + ray[0] * t, field.eye[2] + ray[2] * t];
      },
      draw() {
        if (gl.isContextLost()) return;
        gl.useProgram(program);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform3fv(at.eye, field.eye);
        gl.uniformMatrix3fv(at.basis, false, axes().flat());
        gl.uniform2fv(at.lens, lens());
        gl.uniform4fv(at.clearing, field.clearing);
        gl.uniform4fv(at.quiet, field.quiet);
        gl.uniform4fv(at.ripples, Array.from({ length: RIPPLES }, (_, i) => field.ripples[i] || [0, 0, 0, 0]).flat());
        gl.uniform3fv(at.pointer, field.pointer);
        gl.uniform1f(at.rise, field.rise);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 6, cells.length / 3);
        field.over?.();
      },
      gl,
    };
    const axes = () => { const f = unit(sub(target, field.eye)), r = unit(cross(f, [0, 1, 0])); return [r, cross(r, f), f]; };
    const lens = () => { const t = Math.tan(fov * Math.PI / 360); return [t * canvas.width / canvas.height, t]; };

    field.wake = glLoop(canvas, { step: (dt) => step(field, dt), draw: field.draw, resized: () => field.resized?.() });
    return field;
  }

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  /* Hero */
  // light: what the pointer and ripples glow with; ink and glow: body and edges of the glass name.
  const HERO = {
    dark: { light: '#a78bfa', ink: '#ece6ff', glow: '#ffffff', wall: '#a78bfa' },
    light: { light: '#a78bfa', ink: '#1d1d1f', glow: '#a78bfa', wall: '#6d3fd1' },
  };
  function hero() {
    const section = document.querySelector('.hero');
    const canvas = sceneCanvas(section);
    const cells = grid(-34, 34, -22, 8);
    for (let i = 0; i < cells.length; i += 3) {
      const x = cells[i], z = cells[i + 1];
      const wave = Math.sin(x * .42 + z * .31) + Math.sin(x * -.23 + z * .52 + 1.7) + Math.sin(x * .9 - z * .7) * .5;
      cells[i + 2] = Math.min(Math.max(.42 + wave * .2, .04), 1);
    }
    let aim = [0, 0], over = 0, scrolled = 0, lean = [0, 0], name = null, refit = 0;
    const field = createField(canvas, {
      cells, eye: [0, 11, 13], target: [0, 0, 0], fov: 40, fog: [17, 33], tall: 2.6,
      step(f, dt) {
        f.rise = Math.min(f.rise + dt / 1.8, 1);
        f.ripples = f.ripples.map(([x, z, age, s]) => [x, z, age + dt, s]).filter((r) => r[2] < RIPPLE_LIFE);
        const ease = 1 - Math.exp(-dt * 7);
        f.pointer = [f.pointer[0] + (aim[0] - f.pointer[0]) * ease, f.pointer[1] + (aim[1] - f.pointer[1]) * ease, f.pointer[2] + (over - f.pointer[2]) * ease];
        if (name) name.tilt = name.tilt.map((v, i) => v + (lean[i] - v) * ease * .6);
        const height = 11 - scrolled * 4.5;
        f.eye = [0, f.eye[1] + (height - f.eye[1]) * ease, 13];
        return f.rise < 1 || f.ripples.length > 0 || Math.abs(height - f.eye[1]) > .005
          || (name && Math.hypot(lean[0] - name.tilt[0], lean[1] - name.tilt[1]) > .004)
          || Math.abs(over - f.pointer[2]) > .005 || (over && Math.hypot(aim[0] - f.pointer[0], aim[1] - f.pointer[1]) > .01);
      },
    });
    if (!field) { canvas.remove(); return; }

    const heading = section.querySelector('h1');
    const paint = () => {
      const light = document.documentElement.dataset.theme === 'light', tone = HERO[light ? 'light' : 'dark'];
      field.colors(...(light ? ['#ffffff', '#f5f5f7', '#c9c9d0', tone.light] : ['#000000', '#0c0c0e', '#3a3a40', tone.light]).map(rgb));
      name?.colors({ ink: rgb(tone.ink), glow: rgb(tone.glow), accent: rgb(tone.wall), body: light ? .82 : .36, lens: light ? .9 : 2.4 });
    };
    paint();
    // Runs before the theme sweep takes its picture of the new page.
    new MutationObserver(() => { paint(); field.draw(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });

    field.resized = () => {
      const box = canvas.getBoundingClientRect();
      const ellipse = (els) => {
        const all = els.map((el) => el.getBoundingClientRect());
        const top = Math.min(...all.map((r) => r.top)) - box.top, bottom = Math.max(...all.map((r) => r.bottom)) - box.top;
        return [0, 1 - (top + bottom) / box.height, Math.max(...all.map((r) => r.width)) / box.width, (bottom - top) / box.height];
      };
      field.clearing = ellipse([...section.children].filter((el) => el !== canvas));
      field.quiet = ellipse([...section.querySelectorAll('.role, .lead')]);
      clearTimeout(refit);
      if (name?.ready) refit = setTimeout(() => { name.fit(); field.draw(); }, 120);
    };
    document.fonts.ready.then(() => {
      name = glassName(field.gl, canvas, heading);
      if (name) {
        name.fit();
        paint();
        field.over = () => name.draw();
        canvas.addEventListener('webglcontextlost', () => heading.classList.remove('glass-name'));
      }
      field.resized();
      field.draw();
    });
    if (stillMotion.matches) return;

    field.rise = 0;
    field.ripples = [[0, 0, 0, .9]];
    section.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      aim = field.ground(e.clientX, e.clientY);
      lean = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / section.offsetHeight * 2];
      if (!over && field.pointer[2] < .02) field.pointer = [...aim, field.pointer[2]];
      over = 1;
      field.wake();
    });
    section.addEventListener('pointerleave', () => { over = 0; lean = [0, 0]; field.wake(); });
    section.addEventListener('click', (e) => {
      if (!e.detail) return; // keyboard press: no position to start from
      field.ripples = [...field.ripples, [...field.ground(e.clientX, e.clientY), 0, 1.1]].slice(-RIPPLES);
      field.wake();
    });
    addEventListener('scroll', () => { scrolled = Math.min(scrollY / section.offsetHeight, 1); field.wake(); }, { passive: true });
  }

  /* Network Quality Map: a made-up area. Offices fill up by day, homes in the evening. */
  const PLACES = [[0, -1.2, 6, 11, .6], [2.4, 1.2, 4, 15, .5], [-3.6, .4, 5, 20, .74], [4, -2.2, 5, 20.5, .68], [-.6, 2, 3, 7.5, .5]];
  const bell = (d, w) => Math.exp(-d * d / w);
  function loadAt(x, z, hour) {
    const awake = .1 + .22 * bell(hour - 14, 60);
    const busy = PLACES.reduce((sum, [px, pz, size, peak, strength]) => sum + strength * bell(Math.hypot(x - px, z - pz), size) * bell(hour - peak, 11), 0);
    return Math.min(awake + busy + .05 * Math.sin(x * 3.1 + z * 5.3), 1);
  }
  function networkMap() {
    const box = document.querySelector('.map');
    const slider = box.querySelector('input'), output = box.querySelector('output');
    const canvas = sceneCanvas(box);
    // An island, so the shape reads as a place and the columns show their sides at the shore.
    const cells = grid(-9, 9, -6, 5, (x, z) => Math.hypot(x / 7, z / 4.3) < 1 + .13 * Math.sin(Math.atan2(z, x) * 3 + 1) + .07 * Math.sin(Math.atan2(z, x) * 5));
    let hour = +slider.value, shown = hour, playing = false;
    const fill = (h) => { for (let i = 0; i < cells.length; i += 3) cells[i + 2] = loadAt(cells[i], cells[i + 1], h); };
    fill(hour);
    const field = createField(canvas, {
      cells, eye: [0, 11, 13], target: [0, 0, .9], fov: 37, fog: [60, 61], tall: 3.2, map: true,
      step(f, dt) {
        if (playing) {
          hour = Math.min(hour + dt * 5, 20);
          slider.value = Math.round(hour);
          if (hour === 20) { playing = false; report(); }
        }
        shown += (hour - shown) * (stillMotion.matches ? 1 : 1 - Math.exp(-dt * 9));
        if (Math.abs(hour - shown) < .01) shown = hour;
        fill(shown);
        f.upload();
        return playing || shown !== hour;
      },
    });
    if (!field) { canvas.remove(); return; }
    field.colors(...['#0b2545', '#0b2545', '#0b2545', '#2997ff'].map(rgb));
    box.querySelector('.hours').hidden = false;

    const report = () => {
      let busy = 0;
      for (let i = 0; i < cells.length; i += 3) if (loadAt(cells[i], cells[i + 1], hour) >= .65) busy++;
      const time = `${String(Math.round(hour)).padStart(2, '0')}:00`;
      output.textContent = `${time}, ${busy ? `${busy} busy cells` : 'no busy cells'}`;
      slider.setAttribute('aria-valuetext', output.textContent);
    };
    report();
    slider.addEventListener('input', () => { playing = false; hour = +slider.value; report(); field.wake(); });
    if (stillMotion.matches) return;
    // The first time the map is in view, it plays from early morning to the evening peak.
    hour = shown = 4; slider.value = 4; fill(4); field.upload(); report();
    whenSeen(box, () => {
      if (hour !== 4) return; // already moved by hand
      playing = true;
      field.wake();
    });
  }

  hero();
  networkMap();
})();
