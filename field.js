// Instanced columns for the simulated Network Quality Map.
(() => {
  const CELL = .6;

  const VERTEX = `#version 300 es
    layout(location=0) in vec3 corner;   // unit column: y is 0 at the foot, 1 at the top
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 cell;     // x, z, height
    uniform vec3 eye; uniform mat3 basis; uniform vec2 lens;
    uniform float tall;
    out vec3 vNormal; out vec2 vTop; out float vUp, vLevel;
    vec4 project(vec3 p) {
      vec3 v = (p - eye) * basis;
      return vec4(v.xy / lens, (v.z * 60.5 - 60.) / 59.5, v.z);
    }
    void main() {
      float height = .12 + cell.z * tall;
      vec4 at = project(vec3(cell.x + corner.x * ${CELL}, corner.y * height, cell.y + corner.z * ${CELL}));
      gl_Position = at;
      vNormal = normal; vTop = corner.xz; vUp = corner.y; vLevel = cell.z;
    }`;

  const FRAGMENT = `#version 300 es
    precision highp float;
    in vec3 vNormal; in vec2 vTop; in float vUp, vLevel;
    out vec4 color;
    void main() {
      vec3 top = vLevel < .45 ? vec3(.19, .82, .345) : vLevel < .65 ? vec3(1., .84, .04) : vLevel < .82 ? vec3(1., .62, .04) : vec3(1., .27, .23);
      vec3 edge = mix(top, vec3(1), .45);
      vec2 a = abs(vTop);
      float inset = .866 - max(a.x, a.x * .5 + a.y * .866);
      float line = 1. - smoothstep(.03, .03 + max(fwidth(inset) * 1.5, .03), inset);
      vec3 c = vNormal.y > .5
        ? mix(top, edge, line * .8)
        : top * (.34 + .4 * max(dot(vNormal, normalize(vec3(-.7, 0, .6))), 0.)) * mix(.45, 1., vUp);
      color = vec4(c, 1);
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
  function createField(canvas, { cells, eye, target, fov, tall, step }) {
    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) return null;
    const program = glProgram(gl, VERTEX, FRAGMENT);
    if (!program) return null;
    gl.useProgram(program);
    const u = (name) => gl.getUniformLocation(program, name);
    const at = Object.fromEntries(['eye', 'basis', 'lens', 'tall'].map((n) => [n, u(n)]));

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
    gl.uniform1f(at.tall, tall);
    gl.clearColor(.133, .098, .204, 1);

    const field = {
      upload() { gl.bufferSubData(gl.ARRAY_BUFFER, 0, cells); },
      draw() {
        if (gl.isContextLost()) return;
        gl.useProgram(program);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform3fv(at.eye, eye);
        gl.uniformMatrix3fv(at.basis, false, axes().flat());
        gl.uniform2fv(at.lens, lens());
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 6, cells.length / 3);
      },
    };
    const axes = () => { const f = unit(sub(target, eye)), r = unit(cross(f, [0, 1, 0])); return [r, cross(r, f), f]; };
    const lens = () => { const t = Math.tan(fov * Math.PI / 360); return [t * canvas.width / canvas.height, t]; };

    field.wake = glLoop(canvas, { step: (dt) => step(field, dt), draw: field.draw });
    return field;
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
      cells, eye: [0, 11, 13], target: [0, 0, .9], fov: 37, tall: 3.2,
      step(f, dt) {
        if (playing) {
          hour = stillMotion.matches ? 20 : Math.min(hour + dt * 5, 20);
          if (+slider.value !== Math.round(hour)) {
            slider.value = Math.round(hour);
            report();
          }
          if (hour === 20) playing = false;
        }
        shown += (hour - shown) * (stillMotion.matches ? 1 : 1 - Math.exp(-dt * 9));
        if (Math.abs(hour - shown) < .01) shown = hour;
        fill(shown);
        f.upload();
        return playing || shown !== hour;
      },
    });
    // The fallback uses the same cells, hours and thresholds. Draw the back
    // rows first so nearer columns overlap the ones behind them.
    function drawSVG() {
      const art = box.querySelector('.art');
      let shapes = '';
      for (let i = 0; i < cells.length; i += 3) {
        const x = 300 + cells[i] * 35, y = 160 + cells[i+1] * 22;
        const load = loadAt(cells[i], cells[i+1], hour);
        const color = load < .45 ? '#30d158' : load < .65 ? '#ffd60a' : load < .82 ? '#ff9f0a' : '#ff453a';
        const h = 5 + load * 75;
        shapes += `<g transform="translate(${x} ${y-h})" fill="${color}">
          <path d="M-18-6h36v${h+12}l-18 6-18-6Z" opacity=".6"/>
          <path d="M0-12 18-6V6L0 12-18 6V-6Z" stroke="#ffffff70"/></g>`;
      }
      art.innerHTML = shapes;
    }
    if (!field) {
      canvas.remove();
      drawSVG();
    } else {
      canvas.addEventListener('webglcontextlost', drawSVG);
    }
    box.querySelector('.hours').hidden = false;

    const report = () => {
      let busy = 0;
      for (let i = 0; i < cells.length; i += 3) if (loadAt(cells[i], cells[i + 1], Math.round(hour)) >= .65) busy++;
      const time = `${String(Math.round(hour)).padStart(2, '0')}:00`;
      output.textContent = `${time}, ${busy ? `${busy} busy cells` : 'no busy cells'}`;
      slider.setAttribute('aria-valuetext', output.textContent);
    };
    report();
    slider.addEventListener('input', () => {
      playing = false;
      hour = +slider.value;
      report();
      if (!field || canvas.hidden) drawSVG();
      else field.wake();
    });
    if (!field || stillMotion.matches) return;
    // The first time the map is in view, it plays from early morning to the evening peak.
    hour = shown = 4; slider.value = 4; fill(4); field.upload(); report();
    whenSeen(box, () => {
      if (hour !== 4) return; // already moved by hand
      playing = true;
      field.wake();
    });
  }

  networkMap();
})();
