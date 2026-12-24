// Keep the three weather planes on the same low-resolution grid as the market.
(() => {
  const SKINS = ['', 'christmas', 'newyear'], NAMES = ['off', 'Christmas', 'Lunar New Year'];
  const button = document.querySelector('.season');
  const market = document.querySelector('.market');
  const sky = market.querySelector('.sky');
  const street = market.querySelector('.street');
  const current = () => Math.max(SKINS.indexOf(root.dataset.skin || ''), 0);
  function layer(name, after) {
    const canvas = document.createElement('canvas');
    canvas.className = name;
    canvas.setAttribute('aria-hidden', 'true');
    after.after(canvas);
    return canvas.getContext('2d');
  }
  const fireworks = layer('fireworks', sky);
  const city = market.querySelector('.city');
  const fall = layer('fall', city);
  const near = layer('fall near', street);
  let w, h, bank, ground, signLine, awning, protectedAreas, sparkArea;
  let flakes = [], petals = [], shells = [];
  let time = 0;
  const random = Math.random;
  const round = Math.round;
  const clamp = x => Math.min(1, Math.max(0, x));

  function measure() {
    w = sky.width;
    h = sky.height;
    bank = +sky.dataset.bank;
    ground = +sky.dataset.ground;
    const bounds = market.getBoundingClientRect();
    const sx = w / bounds.width, sy = h / bounds.height;
    const row = street.getBoundingClientRect();
    // Allow for the ten-pixel lift when a stall has focus.
    signLine = (row.top - bounds.top + row.height * .69 - 10) * sy;
    const shops = street.querySelector('.shops').getBoundingClientRect();
    awning = { left:(shops.left-bounds.left)*sx, right:(shops.right-bounds.left)*sx,
      edge:(row.top-bounds.top+row.height*.34)*sy };
    function area(el) {
      const r = el.getBoundingClientRect();
      return [Math.floor((r.left-bounds.left)*sx)-2, Math.floor((r.top-bounds.top)*sy)-2,
        Math.ceil(r.width*sx)+5, Math.ceil(r.height*sy)+5];
    }
    protectedAreas = [...market.querySelectorAll('header > *, .lettering, .marquee p, .street button')].map(area);
    // The title and stalls have opaque artwork. The byline sits directly on the sky.
    sparkArea = new Path2D();
    sparkArea.rect(0,0,w,bank);
    sparkArea.rect(...area(market.querySelector('.owner')));
    for (const c of [fireworks, fall, near]) {
      if (c.canvas.hidden) continue;
      c.canvas.width = w;
      c.canvas.height = h;
    }
  }

  // A distant curtain, tumbling midground crystals and a few close flakes.
  // Each sprite is made once, including the lilac shadow under its arms.
  function crystal(rows) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = rows.length;
    const c = sprite.getContext('2d');
    rows.forEach((row,y) => [...row].forEach((pixel,x) => {
      if (pixel === '.') return;
      c.fillStyle = pixel === '+' ? '#dacdff' : '#fffaff';
      c.fillRect(x,y,1,1);
    }));
    return sprite;
  }
  const crystals = [
    crystal(['#']),
    crystal(['##','#+']),
    crystal(['.#.','###','.+.']),
    crystal(['..#..','.#.#.','#####','.+.+.','..+..']),
    crystal(['.#...#.', '###.###', '.#.#.#.', '..###..', '.#.+.#.', '+#+.+#+', '.+...+.'])
  ];
  let snowCover;
  function scatterSnow() {
    flakes = [];
    // Sample the static paint once. Opaque snow caps on the cable, shrubs
    // and ground have a brighter green channel than the plum scenery.
    const pixels = city.getContext('2d').getImageData(0,0,w,h).data;
    snowCover = new Uint8Array(w*h);
    for (let j=0;j<snowCover.length;j++) {
      snowCover[j] = pixels[4*j+3]===255 && pixels[4*j+1]>=244;
    }
    // particles per grid area, fall speed, opacity
    const density = w<260 ? 1.65 : 1;
    [[515,9,.75], [1200,19,.92], [3150,34,1]].forEach(([area,speed,alpha],depth) => {
      const count = Math.ceil(w*h/area*density);
      for (let i=0; i<count; i++) {
        const kind = depth===0 ? 0 : depth===1 ? (random()<.65?1:2) : 2+Math.floor(random()*2.42);
        const limit = depth===2 ? signLine : ground+random()*(h-ground);
        flakes.push({ depth, alpha, limit, floor:limit, catches:i%3===0,
          image:crystals[kind], x:random()*w, y:(i+random())*limit/count,
          phase:random()*6.28, speed:speed*(.75+random()*.5) });
      }
    });
  }
  function snow(dt) {
    fall.clearRect(0,0,w,h);
    near.clearRect(0,0,w,h);
    const wind = .19 + .18*Math.sin(time*.62) + .08*Math.sin(time*1.3);
    for (const f of flakes) {
      const front = f.depth===2, c = front ? near : fall;
      if (f.y<f.floor) f.x += dt*f.speed*(wind+.34*Math.sin(time*1.4+f.phase));
      f.y += dt*f.speed;
      if (f.y>f.floor+6) { f.y=-7; f.x=random()*w; f.floor=f.limit; }
      if (f.x>w+4) f.x-=w+8;
      if (f.x<-4) f.x+=w+8;
      if (f.catches && f.y<f.floor) {
        const x=round(f.x), foot=round(f.y)+f.image.height;
        const hit = front ? x>awning.left && x<awning.right && Math.abs(foot-awning.edge)<2 :
          x>=0 && x<w && snowCover[foot*w+x];
        if (hit) f.floor=f.y;
      }
      const passing = front && f.floor===signLine;
      c.globalAlpha = f.alpha * clamp(passing ? (f.floor-f.y)/14 : (f.floor-f.y+6)/6);
      c.drawImage(f.image,round(f.x),round(Math.min(f.floor,f.y)));
    }
    for (const rect of protectedAreas) {
      near.clearRect(...rect);
      fall.clearRect(...rect);
    }
  }

  function scatterPetals() {
    petals = Array.from({length:Math.ceil(w*h/3600)}, (_,i) => ({
      x:random()*w, y:random()*h, turn:random()*6.28, speed:9+random()*14,
      color:i%3===0?'#ff91be':root.dataset.theme==='light'?'#e39a19':'#ffcb48'
    }));
  }
  function blossom(dt) {
    fall.clearRect(0,0,w,h);
    fall.globalAlpha = .82;
    for (const p of petals) {
      p.turn += dt;
      p.x += Math.sin(p.turn)*dt*7;
      p.y += dt*p.speed;
      if (p.y>h+3) { p.y=-3; p.x=random()*w; }
      fall.fillStyle=p.color;
      const x=round(p.x), y=round(p.y);
      fall.fillRect(x,y,2,2);
      fall.fillRect(x+round(Math.sin(p.turn)),y+1,2,1);
      fall.fillRect(x+round(Math.cos(p.turn)),y-1,1,1);
    }
    for (const rect of protectedAreas) fall.clearRect(...rect);
  }

  // Each shell carries a colour, a spray of velocities and two soft pools
  // of light. Only the narrow strips between stalls reveal the river.
  const hues = [
    ['#ff961f','#ffe36f'], ['#ff274c','#ff9772'], ['#953dff','#dfabff'],
    ['#ff329f','#ffaad9'], ['#12cc94','#87ffdb']
  ];
  let shot, nextAt;
  function halo(x,y,r,color) {
    const g = fireworks.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'aa');
    g.addColorStop(.48,color+'50');
    g.addColorStop(1,color+'00');
    return g;
  }
  function launch(at) {
    // Leave room for the moon, the lettering and the touch controls.
    const narrow = w<360;
    const sites = narrow ? [[.79,.315],[.38,.103],[.32,.31],[.84,.285],[.28,.31],[.59,.105]] :
      [[.805,.197],[.085,.17],[.41,.055],[.92,.21],[.23,.14],[.66,.305]];
    const [u,v] = sites[shot%sites.length];
    const x = round(w*u), y = round(h*v);
    const size = narrow ? 28 : Math.min(56,w*.095);
    const r = size*(v<.12?.76:1);
    const [base,tip] = hues[shot%hues.length];
    const shape = shot%4;
    const rays = [];
    const count = narrow?20:30;
    for (let i=0;i<count;i++) {
      const angle = i*2*Math.PI/count-Math.PI/2;
      // Peony, double ring, five-petal blossom, trailing willow.
      const reach = [i%2 ? .77 : 1, 1, .76+.24*Math.cos(5*(angle+Math.PI/2)), .65+random()*.4][shape];
      const dx = Math.cos(angle)*r, dy = Math.sin(angle)*r;
      rays.push({dx:dx*reach, dy:dy*reach, core:false});
      if (i%2===0) rays.push({dx:dx*.42, dy:dy*.42, core:true});
    }
    const spread = r*1.65;
    shells.push({x,y,at,r,base,tip,rays,shape,spread,
      glow:halo(x,y,spread,base), water:halo(x,bank+16,spread,base)});
    shot++;
    // At least one second between bursts, with a longer rest between groups.
    nextAt = at + 1.05 + random()*.65 + (shot%3===0 ? 2.6 : 0);
  }
  function reflection(s,alpha) {
    const c=fireworks;
    c.globalAlpha = alpha;
    c.fillStyle = s.water;
    c.fillRect(s.x-s.spread,bank+2,2*s.spread,ground-bank-2);
    c.fillStyle = s.tip;
    for (let j=3;j<ground-bank;j+=2) {
      const dx = Math.sin(j*4+time*2)*s.r*.32;
      c.globalAlpha = alpha*(1-j/(ground-bank)*.85);
      c.fillRect(round(s.x+dx-j*.12),bank+j,round(6+j*.24),1);
    }
  }
  function burst(s,t) {
    const c=fireworks;
    if (t<0) {
      const p = t+1;
      c.globalAlpha = 1;
      for(let i=0;i<10;i++) {
        const u = p-i*.018;
        const y = round(s.y+(bank-s.y)*(1-u)*(1-u*.54));
        if (y>=bank) break;
        const x = round(s.x+(1-u)*s.r*.27);
        c.fillStyle = i===0?'#fffce0':i<4?'#ffe077':'#ff9859';
        c.globalAlpha = 1-i*.1;
        c.fillRect(x,y,i===0?2:1,i===0?3:2);
      }
      return;
    }
    const fade = clamp((2.15-t)/1.2);
    const light = clamp(t*6)*fade/(1+t*.55);
    c.globalAlpha = light;
    c.fillStyle = s.glow;
    c.fillRect(s.x-s.spread,s.y-s.spread,s.spread*2,Math.min(bank-s.y+s.spread,s.spread*2));
    reflection(s,clamp(light*1.45));
    const gravity = s.shape===3?11:6;
    c.save();
    c.clip(sparkArea,'evenodd');
    // Draw the dimmer, older sparks first, then ice-white tips.
    for(let i=10;i>=0;i--) {
      const age = t-i*(s.shape===3?.064:.042);
      if (age<0) continue;
      const distance = 1-Math.exp(-age*2.7);
      const y = s.y+age*age*gravity;
      c.globalAlpha = fade*(1-i*.066);
      for(const ray of s.rays) {
        if ((ray.core || s.shape===1) && i>3) continue;
        const py = round(y+ray.dy*distance);
        const px = round(s.x+ray.dx*distance);
        c.fillStyle = ray.core ? '#fff4a1' : i>4 ? s.base : s.tip;
        const d = !ray.core && i<2 ? 2 : 1;
        c.fillRect(px,py,d,d);
        if (!i && !ray.core && t<1.25) {
          c.fillStyle='#fffbe6';
          c.fillRect(px,py,1,1);
        }
      }
    }
    c.restore();
  }
  function display() {
    fireworks.clearRect(0,0,w,ground);
    if (time>=nextAt-1) launch(nextAt);
    while (shells.length && time-shells[0].at>2.15) shells.shift();
    for (const s of shells) burst(s,time-s.at);
  }

  let winter, night;
  function draw(dt) {
    time += dt;
    if (winter) snow(dt);
    else {
      blossom(dt);
      if (night) display();
    }
  }
  function tick(dt) {
    draw(dt);
    if (!night && time>=3.8) marketMotion.remove(tick);
  }
  function show() {
    const i = current(), next = (i + 1) % SKINS.length;
    button.setAttribute('aria-label', `Seasonal look: ${NAMES[i]}. Switch to ${NAMES[next]}`);
    button.title = `Seasonal look: ${NAMES[i]}`;
    winter = i===1;
    night = root.dataset.theme!=='light';
    fall.canvas.hidden = !i || (winter && !night);
    near.canvas.hidden = !winter || !night;
    fireworks.canvas.hidden = i!==2 || !night;
    time = shot = 0;
    shells = [];
    snowCover = null;
    if (!fall.canvas.hidden) {
      measure();
      if (winter) scatterSnow();
      else {
        scatterPetals();
        if (night) launch(-.48);
      }
      draw(0);
      marketMotion.add(tick);
    } else marketMotion.remove(tick);
  }
  button.addEventListener('click', () => {
    const next = SKINS[(current() + 1) % SKINS.length];
    root.dataset.skin = next;
    // Back on the season's own look, forget the choice, so the look follows the date again.
    try { if (next === seasonNow) localStorage.removeItem('skin'); else localStorage.setItem('skin', next); } catch (e) { /* storage blocked: the look lasts this visit only */ }
  });
  stillMotion.addEventListener('change', show);
  new MutationObserver(show).observe(root, { attributeFilter: ['data-theme','data-skin'] });
  new ResizeObserver(show).observe(market);
})();
