// The name in the hero as a slab of glass: it bends the hex field behind it and tilts with the pointer.
// field.js draws the field first, then calls draw() here with the same WebGL2 context.
function glassName(gl, canvas, heading) {
  const probe = document.createElement('canvas').getContext('2d');
  if (!('letterSpacing' in probe) || matchMedia('(prefers-reduced-transparency: reduce)').matches) return null;

  const program = glProgram(gl, `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`, `#version 300 es
    precision highp float;
    uniform sampler2D behind, shape;   // shape: height of the surface, distance to the edge
    uniform vec2 size, tilt, lamp;     // pixels
    uniform vec4 box;                  // where the shape sits
    uniform vec3 ink, glow, accent; uniform float body, bend, lens, thin;
    out vec4 color;
    vec2 solid(vec2 p) { return texture(shape, (p - box.xy) / box.zw).rg; }
    void main() {
      vec2 p = gl_FragCoord.xy, hit = p; float cover = 0., deep = 1.;
      // March down through the slab: the first solid layer is what the eye meets.
      for (int i = 0; i <= 18; i++) {
        float z = 1. - float(i) / 18.;
        vec2 q = p - tilt * z, s = solid(q);
        float c = clamp(s.y + .5, 0., 1.);
        if (cover < .5 && c >= .5 && z <= .5 + .5 * s.x) deep = z;
        if (z <= .5 + .5 * s.x) cover = max(cover, c);
      }
      if (cover <= 0.) discard;
      // Narrow the last step down, or the walls show it as stripes.
      float above = min(deep + 1. / 18., 1.);
      for (int i = 0; i < 6; i++) {
        float z = (deep + above) * .5; vec2 s = solid(p - tilt * z);
        if (s.y >= 0. && z <= .5 + .5 * s.x) deep = z; else above = z;
      }
      hit = p - tilt * deep;
      float e = 1.5;
      vec2 slope = vec2(solid(hit + vec2(e, 0)).x - solid(hit - vec2(e, 0)).x, solid(hit + vec2(0, e)).x - solid(hit - vec2(0, e)).x);
      vec3 n = normalize(vec3(-slope * 5., 1));
      float wall = 1. - smoothstep(.3, .55, deep);
      vec3 through;
      for (int i = 0; i < 3; i++) through[i] = texture(behind, (p - n.xy * bend * (1. + float(i) * .09)) / size)[i];
      vec2 side = normalize(n.xy + 1e-4);
      vec2 l = normalize(lamp - p);
      float edge = solid(hit).y, rim = 1. - n.z;
      // Light gathers along the edges that face the lamp, and leaves again on the opposite ones.
      float facing = dot(side, l);
      float lit = pow(max(facing, 0.), 2.) + .55 * pow(max(-facing, 0.), 3.);
      float line = (1. - smoothstep(0., thin, edge)) * smoothstep(.45, .55, deep);
      float height = clamp((p.y - box.y) / box.w, 0., 1.);
      vec3 c = mix(through * lens, ink, body * mix(.55, 1.25, height));
      c = mix(c, glow, clamp(rim * lit * 1.5 + line * (.35 + .65 * lit), 0., 1.));
      c = mix(c, mix(accent, glow, .15 + .5 * smoothstep(0., .5, deep)), wall * .85);
      color = vec4(c, 1) * cover;
    }`);
  if (!program) return null;
  gl.useProgram(program);
  const at = Object.fromEntries(['behind', 'shape', 'size', 'tilt', 'lamp', 'box', 'ink', 'glow', 'accent', 'body', 'bend', 'lens', 'thin'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.uniform1i(at.behind, 0);
  gl.uniform1i(at.shape, 1);
  const empty = gl.createVertexArray();
  const texture = (unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  texture(0); texture(1);

  // Distance from every pixel to the nearest one where `solid` is false, squared (Felzenszwalb and Huttenlocher).
  function distances(solid, w, h) {
    const far = 1e9, grid = Float32Array.from(solid, (s) => s ? far : 0), n = Math.max(w, h);
    const f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
    const line = (start, step, count) => {
      for (let i = 0; i < count; i++) f[i] = grid[start + i * step];
      let k = 0; v[0] = 0; z[0] = -far; z[1] = far;
      for (let q = 1; q < count; q++) {
        let s;
        do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * (q - r)); } while (s <= z[k] && --k >= 0);
        k++; v[k] = q; z[k] = s; z[k + 1] = far;
      }
      k = 0;
      for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; grid[start + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
    };
    for (let x = 0; x < w; x++) line(x, w, h);
    for (let y = 0; y < h; y++) line(y * w, 1, w);
    return grid;
  }

  const name = { tilt: [0, 0], ready: false };
  let box = [0, 0, 1, 1], em = 1, look = null;
  // Redraws the letters at the heading's size and place. Slow (tens of ms), so only when either changes.
  name.fit = () => {
    const page = canvas.getBoundingClientRect(), rect = heading.getBoundingClientRect(), style = getComputedStyle(heading);
    if (!page.width) return;
    const scale = canvas.width / page.width, pad = 6;
    em = parseFloat(style.fontSize) * scale;
    const w = Math.ceil(rect.width * scale) + pad * 2, h = Math.ceil(rect.height * scale) + pad * 2;
    const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
    ctx.font = `${style.fontWeight} ${em}px ${style.fontFamily}`;
    ctx.letterSpacing = `${parseFloat(style.letterSpacing) * scale}px`;
    const text = heading.textContent, m = ctx.measureText(text);
    const base = (h + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    ctx.fillText(text, (w - m.width) / 2, base);
    const alpha = ctx.getImageData(0, 0, w, h).data, inside = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) inside[i] = alpha[i * 4 + 3] > 127;
    const din = distances(inside, w, h), dout = distances(inside.map((v) => 1 - v), w, h);
    const bevel = em * .042, data = new Float32Array(w * h * 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = ((h - 1 - y) * w + x) * 2, a = alpha[i * 4 + 3];
      const d = a > 0 && a < 255 ? a / 255 - .5 : inside[i] ? Math.sqrt(din[i]) - .5 : .5 - Math.sqrt(dout[i]);
      const t = 1 - Math.min(Math.max(d / bevel, 0), 1);
      data[o] = Math.sqrt(1 - t * t);
      data[o + 1] = d;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, data);
    box = [(rect.left - page.left) * scale - pad, canvas.height - (rect.bottom - page.top) * scale - pad, w, h];
    name.ready = true;
    heading.classList.add('glass-name');
  };
  name.colors = (next) => { look = next; };
  name.draw = () => {
    if (!name.ready || !look) return;
    const reach = em * .075, tilt = [(name.tilt[0] * .8 + .12) * reach, (name.tilt[1] * .8 + .55) * reach];
    gl.activeTexture(gl.TEXTURE0);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, canvas.width, canvas.height, 0);
    gl.useProgram(program);
    gl.bindVertexArray(empty);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(box[0] - reach * 2, box[1] - reach * 2, box[2] + reach * 4, box[3] + reach * 4);
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform2f(at.tilt, ...tilt);
    gl.uniform2f(at.lamp, canvas.width * (.5 + name.tilt[0] * .5), box[1] + box[3] * (1 + name.tilt[1]));
    gl.uniform4f(at.box, ...box);
    gl.uniform3f(at.ink, ...look.ink);
    gl.uniform1f(at.body, look.body + (em / canvas.width * canvas.clientWidth < 110 ? .15 : 0)); // small letters need more body to read
    gl.uniform1f(at.bend, em * .16);
    gl.uniform1f(at.lens, look.lens);
    gl.uniform1f(at.thin, em * .009);
    gl.uniform3f(at.glow, ...look.glow);
    gl.uniform3f(at.accent, ...look.accent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  };
  return name;
}
