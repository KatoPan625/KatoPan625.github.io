// Beside Contact: a pine and a snowman at Christmas, a yellow apricot tree (mai) and a peach tree (dao) at Lunar New Year, nothing without a skin.
// Each is one mesh of balls, tubes and turned shapes, built the first time its skin is on.
(() => {
  const section = document.querySelector('#contact'), canvas = sceneCanvas(section);
  canvas.classList.add('trees');
  const gl = canvas.getContext('webgl2', { antialias: true });
  const program = gl && glProgram(gl, `#version 300 es
    layout(location=0) in vec3 place; layout(location=1) in vec3 normal; layout(location=2) in vec4 paint;
    uniform vec2 turn; out vec3 vNormal, vPlace; out vec4 vPaint;
    void main() {
      float cy = cos(turn.x), sy = sin(turn.x), cx = cos(turn.y), sx = sin(turn.y);
      mat3 spin = mat3(1, 0, 0, 0, cx, sx, 0, -sx, cx) * mat3(cy, 0, -sy, 0, 1, 0, sy, 0, cy);
      vPlace = spin * place; vNormal = spin * normal; vPaint = paint;
      float depth = 5. - vPlace.z;
      gl_Position = vec4(vPlace.xy * 4. / depth, (depth - 5.) / 2., 1);
    }`, `#version 300 es
    precision highp float;
    in vec3 vNormal, vPlace; in vec4 vPaint; uniform float light; out vec4 color;   // vPaint.a: how much shines by itself
    void main() {
      vec3 ray = normalize(vPlace - vec3(0, 0, 5)), n = normalize(vNormal), key = normalize(vec3(-.4, .7, .9));
      if (dot(n, ray) > 0.) n = -n;
      vec3 c = vPaint.rgb * (.4 + .68 * max(dot(n, key), 0.) + .12 * max(n.y, 0.));
      c += .14 * smoothstep(.6, .97, dot(reflect(ray, n), key));
      c += mix(vPaint.rgb, vec3(1), .4) * pow(1. - max(dot(n, -ray), 0.), 3.) * mix(.35, .1, light);
      if (vPaint.r > .9 && vPaint.b > .9) c *= mix(vec3(1), vec3(.8, .88, .97), light);   // bluer snow on a white page
      color = vec4(min(mix(c, vPaint.rgb, vPaint.a), 1.), 1);
    }`);
  if (!program) { canvas.remove(); return; }

  const TAU = Math.PI * 2, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), minus = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const sides = (dir) => { const n = unit(dir), t = unit(cross(n, Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); return [t, cross(n, t), n]; };

  function mesh(build) {
    const data = [];
    // A surface from at(u, v), both 0 to 1. The colour is [r, g, b, own light] or a function of (u, v).
    const surface = (nu, nv, at, paint) => {
      const E = 1e-3, grid = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, w = Math.min(Math.max(v, 2 * E), 1 - 2 * E);   // poles have no normal of their own
        const n = unit(cross(minus(at(u + E, w), at(u - E, w)), minus(at(u, w + E), at(u, w - E))));
        grid.push([...at(u, v), ...n, ...(typeof paint === 'function' ? paint(u, v) : paint)]);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i, b = a + nu + 1;
        for (const k of [a, a + 1, b, b, a + 1, b + 1]) data.push(...grid[k]);
      }
    };
    const ball = (c, r, paint, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], n = 8) => surface(n, Math.ceil(n * .75), (u, v) => {
      const s = Math.sin(v * Math.PI), q = [Math.cos(u * TAU) * s * r[0], Math.sin(u * TAU) * s * r[1], Math.cos(v * Math.PI) * r[2]];
      return c.map((o, i) => o + axes[0][i] * q[0] + axes[1][i] * q[1] + axes[2][i] * q[2]);
    }, paint);
    const tube = (a, b, ra, rb, paint) => {
      const [t, s] = sides(minus(b, a));
      surface(9, 1, (u, v) => { const r = ra + (rb - ra) * v, x = Math.cos(u * TAU) * r, y = Math.sin(u * TAU) * r; return mix(a, b, v).map((o, i) => o + t[i] * x + s[i] * y); }, paint);
    };
    // Turned on a wheel: the outline is a list of [radius, height].
    const turned = (outline, paint) => outline.slice(1).forEach((b, i) => surface(48, 1, (u, v) => {
      const [r, y] = mix(outline[i], b, v); return [Math.sin(u * TAU) * r, y, Math.cos(u * TAU) * r];
    }, paint));
    build({ surface, ball, tube, turned });
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    [[3, 0], [3, 12], [4, 24]].forEach(([size, offset], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, offset); });
    return { vao, count: data.length / 10 };
  }

  const WOOD = [.36, .24, .16, 0], GOLD = [1, .76, .16, .25], SNOW = [.93, .95, 1, .1], RED = [.8, .1, .12, 0];
  const SIDES = { christmas: ['pine', 'snowman'], newyear: ['mai', 'dao'] };   // left, right
  // The two New Year trees grow the same way from another seed, with their own flowers and pot.
  const blossom = (seed, { petal, heart, bud, wood, size, buds, pot, rim }) => ({ ball, tube, turned }) => {
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // the same tree on every visit
    const flower = (c, dir, size) => {
      const [t, s, n] = sides(dir), first = random() * TAU;
      for (let k = 0; k < 5; k++) {
        const a = first + k / 5 * TAU, out = t.map((v, i) => v * Math.cos(a) + s[i] * Math.sin(a));
        ball(c.map((v, i) => v + out[i] * size * .62 + n[i] * size * .1), [size * .46, size * .4, size * .13], petal, [out, cross(n, out), n]);
      }
      ball(c.map((v, i) => v + n[i] * size * .14), [size * .2, size * .2, size * .16], heart, undefined, 6);
    };
    const TRUNK = [[0, -.72, 0], [.09, -.45, .03], [-.05, -.16, -.03], [.06, .16, .02], [0, .46, 0], [.03, .72, 0]], thick = [.085, .068, .055, .042, .028, .014];
    const along = (t) => { const i = Math.min(Math.floor(t * 5), 4); return mix(TRUNK[i], TRUNK[i + 1], t * 5 - i); };
    thick.slice(1).forEach((r, i) => { tube(TRUNK[i], TRUNK[i + 1], thick[i], r, wood); ball(TRUNK[i + 1], [r, r, r], wood); });
    flower([.03, .76, 0], [.1, 1, .5], .085);
    for (let k = 0; k < 17; k++) {
      const t = .2 + .74 * k / 16, a = k * 2.4, long = .66 * (1 - t) + .16, from = along(t);
      const reach = (d, up, bend) => [from[0] + Math.sin(a + bend) * d, from[1] + up, from[2] + Math.cos(a + bend) * d];
      const elbow = reach(long * .5, long * .12, 0), end = reach(long, long * .5, .25), twig = reach(long * .85, long * .02, -.3);
      const r = .03 * (1 - t) + .009;
      tube(from, elbow, r, r * .75, wood); ball(elbow, [r * .75, r * .75, r * .75], wood, undefined, 6); tube(elbow, end, r * .75, .005, wood); tube(elbow, twig, r * .6, .005, wood);
      for (const [p, q, spots] of [[elbow, end, [.35, .7, 1]], [elbow, twig, [.55, 1]]]) for (const s of spots) {
        const c = mix(p, q, s), dir = [c[0] - from[0] + (random() - .5) * .5, .25 + random() * .4, c[2] - from[2] + (random() - .5) * .5];
        const n = unit(dir), at = c.map((v, i) => v + n[i] * .02);
        if (random() < buds) ball(at, [.024, .03, .024], bud, undefined, 6);   // a bud
        else flower(at, dir, size + random() * .025);
      }
    }
    turned([[0, -1.08], [.25, -1.08], [.28, -1.04], [.36, -.8], [.36, -.8], [.4, -.79], [.4, -.73], [.35, -.73], [.34, -.77]], pot);
    turned([[.402, -.775], [.402, -.745]], rim);
    turned([[.35, -.77], [0, -.74]], [.2, .13, .09, 0]);
  };
  const MODELS = {
    pine: ({ surface, ball, tube }) => {
      const GREEN = [.07, .36, .2, 0], TIERS = [[.9, .42, .33], [.66, .06, .48], [.36, -.33, .62], [.02, -.78, .76]];
      const wave = (a, i) => Math.cos(a * 9 + i * 2);
      const edge = (a, i, v) => { const [top, base, r] = TIERS[i]; return [Math.sin(a) * r * v * (1 - .05 * wave(a, i)), top + (base - top) * v ** .85 + .035 * v * v * wave(a, i), Math.cos(a) * r * v * (1 - .05 * wave(a, i))]; };
      TIERS.forEach((_, i) => {
        surface(90, 26, (u, v) => edge(u * TAU, i, v), (u, v) => (v > .88 + .05 * Math.sin(u * TAU * 7 + i) ? SNOW : GREEN));
        surface(90, 1, (u, v) => { const p = edge(u * TAU, i, 1), k = 1 - .75 * v; return [p[0] * k, p[1] + .05 * v, p[2] * k]; }, [.04, .2, .12, 0]);
        const count = 5 + i * 2, colours = [[.86, .12, .13, .1], GOLD, [.2, .5, .95, .1]];
        for (let k = 0; k < count; k++) { const p = edge((k + i * .4) / count * TAU, i, .8); ball([p[0] * 1.06, p[1] - .02, p[2] * 1.06], [.05, .05, .05], colours[(k + i) % 3], undefined, 14); }
        for (let k = 0; k < 9 + i * 4; k++) { const p = edge((k + .5) / (9 + i * 4) * TAU, i, .56 + .05 * Math.sin(k * 2)); ball(p.map((v, n) => (n === 1 ? v : v * 1.03)), [.016, .016, .016], [1, .9, .6, 1], undefined, 6); }
      });
      const point = (k) => { const r = k % 2 ? .062 : .15, a = k * Math.PI / 5; return [Math.sin(a) * r, .97 + Math.cos(a) * r]; };
      for (let k = 0; k < 10; k++) for (const z of [.045, -.045]) surface(1, 1, (u, v) => { const [x, y] = mix(point(k), point(k + 1), u); return [x * v, .97 + (y - .97) * v, z * (1 - v)]; }, [1, .8, .22, .45]);
      tube([0, -.98, 0], [0, -.7, 0], .1, .09, WOOD);
      ball([0, -1, 0], [.5, .06, .42], SNOW, undefined, 40);
    },
    snowman: ({ surface, ball, tube, turned }) => {
      const COAL = [.09, .09, .11, 0], HAT = [.17, .21, .34, 0], round = (c, r, paint, n) => ball(c, [r, r, r], paint, undefined, n);
      round([0, -.66, 0], .4, SNOW, 48); round([0, -.1, 0], .3, SNOW, 48); round([0, .37, 0], .225, SNOW, 48);
      // A point on a ball, by the angle sideways and up, for what sits on the snow
      const on = (y, r, side, up) => [Math.sin(side) * Math.cos(up) * r, y + Math.sin(up) * r, Math.cos(side) * Math.cos(up) * r];
      for (const x of [-.36, .36]) round(on(.37, .222, x, .28), .028, COAL, 14);
      for (let k = -2; k <= 2; k++) round(on(.37, .222, k * .2, -.5 + .045 * k * k), .015, COAL, 10);
      for (const up of [.32, .02, -.28]) round(on(-.1, .3, 0, up), .026, COAL, 14);
      tube([0, .36, .2], [.02, .33, .47], .042, .004, [1, .48, .1, .1]);
      // Scarf: a ring round the neck and one end hanging, striped
      const stripe = (k) => (Math.sin(k) > 0 ? RED : [.97, .93, .86, 0]);
      surface(96, 12, (u, v) => { const a = u * TAU, b = v * TAU, r = .2 + .065 * Math.cos(b); return [Math.sin(a) * r, .17 + .055 * Math.sin(b), Math.cos(a) * r]; }, (u) => stripe(u * TAU * 10));
      surface(12, 40, (u, v) => { const a = u * TAU, x = .055 * Math.cos(a), z = .02 * Math.sin(a); return [.12 + x + v * .05, .16 - v * .36, .25 + z + .07 * Math.sin(v * 2.2)]; }, (u, v) => stripe(v * 24));
      for (const s of [-1, 1]) {
        const hand = [s * .66, .16, .1];
        tube([s * .25, -.06, .03], hand, .022, .014, WOOD);
        for (const [x, y] of [[.1, .1], [.13, .01], [.02, .13]]) tube(hand, [hand[0] + s * x, hand[1] + y, .12], .012, .006, WOOD);
      }
      turned([[0, .53], [.29, .53], [.29, .555], [.185, .56], [.175, .82], [.165, .84], [0, .84]], HAT);
      turned([[.189, .56], [.186, .625]], RED);
      ball([0, -1, 0], [.5, .06, .42], SNOW, undefined, 40);
    },
    mai: blossom(7, { petal: [1, .8, .1, .18], heart: [.88, .4, .08, .1], bud: [.55, .72, .16, .05], wood: WOOD, size: .06, buds: .2, pot: [.72, .09, .1, 0], rim: GOLD }),
    dao: blossom(29, { petal: [1, .5, .64, .18], heart: [.86, .12, .3, .1], bud: [.9, .3, .46, .1], wood: [.29, .18, .15, 0], size: .054, buds: .3, pot: [.1, .24, .5, 0], rim: [.93, .95, 1, 0] }),
  };

  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const at = Object.fromEntries(['turn', 'light'].map((n) => [n, gl.getUniformLocation(program, n)]));
  const meshes = {}, REST = [.35, -.35];
  let turn = [...REST], aim = [...REST];
  const draw = () => {
    if (gl.isContextLost()) return;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { skin, theme } = root.dataset;
    if (!SIDES[skin]) return;
    gl.uniform1f(at.light, theme === 'light' ? 1 : 0);
    const w = canvas.width, h = canvas.height, middle = (w / 2 - 210 * w / canvas.clientWidth) * .48; // halfway from the edge to the text
    [middle, w - middle].forEach((x, i) => {
      gl.viewport(Math.round(x - h / 2), 0, h, h);
      const name = SIDES[skin][i], { vao, count } = meshes[name] ||= mesh(MODELS[name]);
      gl.bindVertexArray(vao);
      gl.uniform2f(at.turn, turn[i], .14);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    });
  };
  const wake = glLoop(canvas, {
    draw,
    step(dt) {
      const ease = 1 - Math.exp(-dt * 2.4);
      turn = turn.map((v, i) => v + (aim[i] - v) * ease);
      return turn.some((v, i) => Math.abs(aim[i] - v) > .002);
    },
  });
  new MutationObserver(draw).observe(root, { attributeFilter: ['data-theme', 'data-skin'] });
  // One turn each when first seen; after that they follow the pointer a little.
  whenSeen(canvas, () => { turn = [turn[0] - TAU, turn[1] + TAU]; wake(); });
  section.addEventListener('pointermove', (e) => {
    if (stillMotion.matches) return;
    const across = (e.clientX / innerWidth - .5) * 1.2;
    aim = REST.map((v) => v + across);
    wake();
  });
})();
