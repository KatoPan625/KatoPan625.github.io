// Pixel scenery. Paint at a small integer resolution and let CSS scale the pixels.
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const ink = '#271535', vanilla = '#fff2ba', butter = '#ffcc64', plum = '#46214c';
  let ctx, seed, snow, tet, day;
  // Light sources, reflections and architecture share the same period palette.
  const periods = {
    morning: {
      sky:['#b9a6e6','#fac0c5','#ffdeac','#fff0bf'], clouds:['#fff7d6','#ffdbb9','#efa5ac'],
      river:['#ffca95','#db9fbc','#9878b7'], paving:['#eca68d','#c07a8c','#945c83'],
      windows:['#ffe4a8','#ffd0a0','#915f86','#986e96'], distant:'#d58993', high:'#91608b',
      towers:['#a3688e','#b57686'], lamp:'#ffca79', glow:7, pool:'#ffcf8566', altitude:.285
    },
    noon: {
      sky:['#adacf7','#cfceff','#fff1e0','#ffe2c2'], clouds:['#fffdf0','#ffefe7','#e5cfea'],
      river:['#f0bfe4','#a18ed8'], paving:['#d998ab','#ad83a8','#8a6a98'],
      windows:['#795789','#84679f','#c6b9ec','#ffedd2'], distant:'#bd94c4', high:'#735598',
      towers:['#9167a5','#9875b2'], lamp:'#da8064', glow:0, pool:'#ffcf8522', altitude:.158
    },
    dusk: {
      sky:['#36184f','#71318b','#bd509e','#ff8b83','#ffd078'], clouds:['#ffc195','#ed7a90','#b8599e'],
      river:['#ed7f94','#82357d','#431e60'], paving:['#914465','#602c54','#381d43'],
      windows:['#ffab69','#9356a7','#ffdb88','#ed7fa3'], distant:'#b35487', high:'#592760',
      towers:['#733479','#883975'], lamp:'#ffac52', glow:12, pool:'#ff8b5360', altitude:.267
    },
    night: {
      sky:['#1e1036','#351854','#53216b','#833d87','#ed828f'], clouds:['#c879a0','#984d90','#713877'],
      river:['#984681','#492569','#2d194b'], paving:['#65395c','#412348','#251733'],
      windows:['#ffc073','#f694a8','#ffe399','#af73ce'], distant:'#804180', high:'#3f205c',
      towers:['#4b266b','#61316c','#392155'], lamp:'#ffcf72', glow:17, pool:'#ffa05a55', altitude:.205
    }
  };
  let palette, period;
  const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rnd = n => Math.floor(rng()*n);
  const pick = colors => colors[rnd(colors.length)];
  const repeat = (n, fn) => { for (let i=0; i<n; i++) fn(i); };
  function start(canvas,w,h) {
    canvas.width = w;
    canvas.height = h;
    ctx = canvas.getContext('2d');
    seed = 625;
  }
  function box(x,y,w,h,c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function line(x,y,a,b,c,size=1) {
    const n = Math.max(Math.abs(a-x),Math.abs(b-y),1);
    repeat(n+1, i=>box(x+(a-x)*i/n,y+(b-y)*i/n,size,size,c));
  }
  function disc(x,y,r,c) {
    for(let j=-r;j<=r;j++) {
      const dx=Math.round(Math.sqrt(r*r-j*j));
      box(x-dx,y+j,dx*2+1,1,c);
    }
  }
  function light(x,y,r,c) {
    const halo = ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,c);
    halo.addColorStop(1,c.slice(0,7)+'00');
    box(x-r,y-r,2*r,2*r,halo);
  }
  function wash(y,h,colors,w) {
    const g = ctx.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    box(0,y,w,h,g);
  }
  function lantern(x,y,red) {
    if (palette.glow) light(x,y,palette.glow,red?'#ff5842aa':'#ffbd59a0');
    box(x-2,y-6,5,13,ink);
    box(x,y+7,1,3,butter);
    box(x-4,y-4,9,9,red?'#dd2746':'#ef7345');
    box(x-3,y-5,7,11,red?'#ff5347':'#ffa748');
    box(x-2,y-4,4,8,red?(day?'#f06b56':'#ff925b'):day?palette.lamp:vanilla);
    box(x-3,y,7,1,'#ed583644');
  }
  function cloud(x,y,w,h) {
    const colors = palette.clouds;
    const hills = Array.from({length:8},()=>[rng(),.2+rng()*.8,.06+rng()*.25]);
    for(let i=0;i<w;i+=2) {
      const u=i/w;
      const height=Math.round(h*Math.sin(u*Math.PI)*Math.max(...hills.map(([p,a,b])=>a-(u-p)**2/b**2)));
      if(height<1) continue;
      box(x+i,y-height,2,height,colors[0]);
      if(height>2) box(x+i,y-height+2,2,height-2,colors[1]);
      if(height>5) box(x+i,y-height+5,2,height-5,colors[2]);
    }
    repeat(8,()=>box(x+rnd(w),y+rnd(6),1+rnd(w*.22),1,pick(colors)));
  }
  function tower(x,y,w,h,color,far=false) {
    box(x,y,w,h,color);
    box(x,y,2,h,'#ec9bdd42');
    box(x+w-3,y,3,h,'#341c5633');
    box(x+2,y-2,w/2,2,color);
    if(rng()<.6) {
      box(x+3,y-9,1,9,color);
      box(x+3,y-9,1,1,'#ffad91');
    }
    for(let i=2;i<w-2;i+=3) for(let j=3;j<h-1;j+=4) {
      if(rng()>.55) box(x+i,y+j,2,far?1:2,pick(palette.windows));
    }
  }
  function shrub(x,y,r) {
    const green=day?['#39656c','#49917a','#84bd72']:['#291f45','#3c3861','#56608a'];
    disc(x,y,r,green[0]);
    repeat(60,()=>{
      const u=rnd(2*r)-r,v=rnd(2*r)-r;
      if (u*u+v*v>r*r) return;
      box(x+u,y+v,2+rnd(4),2+rnd(3),v<-r*.5?green[2]:green[1]);
      if (tet && rng()<.4) box(x+u,y+v,2,2,pick(['#ffd146','#ffa54b','#ff9db6']));
    });
    if (snow) {
      for (let u=-r+2; u<=r-2; u++) {
        const edge=y-Math.round(Math.sqrt(r*r-u*u));
        const depth=Math.round((r-Math.abs(u))*.42+Math.cos(u*1.3));
        box(x+u,edge-1,1,depth+3,'#a695d7');
        box(x+u,edge-1,1,depth+1,'#fff4ff');
      }
    }
  }
  function snowdrifts(w,h,ground) {
    // Scalloped banks along the kerb, with lilac shadows on the pavers.
    const saved=seed;
    function mound(x,y,r,d) {
      for (let j=-r;j<=r;j++) {
        const curve=Math.sqrt(1-j*j/(r*r));
        const edge=y-Math.round(curve*d);
        const size=y-edge+Math.round(curve*d*.5);
        box(x+j,edge,1,size+2,'#655182');
        box(x+j,edge,1,size+1,'#ab99d5');
        box(x+j,edge,1,size-1,'#dfd5fa');
        box(x+j,edge,1,Math.max(1,size-3),'#fff5ff');
      }
    }
    for(let x=0;x<w+12;x+=10+rnd(22)) {
      mound(x,Math.round(h*.714)+rnd(3),9+rnd(16),2+rnd(4));
      mound(x,h-1,19+rnd(18),5+rnd(9));
    }
    for(const x of [0,w]) {
      for(let y=ground+6;y<h;y+=6+rnd(5)) mound(x,y,9+rnd(13),6+rnd(6));
    }
    repeat(w/4,()=>{
      const x=rnd(w),y=Math.round(h*.72)+rnd(12);
      box(x,y,2+rnd(5),1,pick(['#ddceff','#fff6ff','#b5a2d8']));
    });
    repeat(w/6,()=>{
      const x=rnd(w),y=h-8-rnd(10);
      box(x,y,2+rnd(6),1,pick(['#ddceff','#fff6ff','#b5a2d8']));
    });
    seed=saved;
  }
  // Sky and water share a background. The transparent areas of the
  // city above it mask the fireworks without redrawing any buildings.
  const sky = document.createElement('canvas');
  sky.className='sky';
  sky.setAttribute('aria-hidden','true');
  $('.city').before(sky);
  function city() {
    const el = $('.city'), scale = Math.max(1.65,Math.min(3.2,el.clientHeight/360));
    const w=Math.round(el.clientWidth/scale),h=Math.round(el.clientHeight/scale);
    start(el,w,h);
    const foreground=ctx;
    start(sky,w,h);
    const background=ctx;
    const small=w<360, bank=Math.round(h*.458), ground=Math.round(h*.636);
    sky.dataset.bank=bank;
    sky.dataset.ground=ground;
    const night=period==='night';
    const colors=night && tet?['#250e31','#41164d','#6f285f','#b74b73']:palette.sky;
    wash(0,bank,colors,w);
    // Move the sun independently of the tops of the towers and cables.
    const mx=Math.round(w*(small?.15:.18)), my=Math.floor(h*(small?.30:.233));
    const orbY=small?my-(period==='noon'?8:0):Math.round(h*palette.altitude);
    const r=small?11:period==='noon'?15:night?18:22;
    light(mx,orbY,r*3.6,night?'#d8afff66':'#ffbc5688');
    disc(mx,orbY,r,night?'#d2a6ea':'#ffd378');
    disc(mx,orbY-1,r-1,night?'#fff4da':period==='dusk'?'#ffdf88':'#fffbd6');
    if(night) {
      for(const [a,b,c] of [[.4,-.2,.17],[.55,.08,.08],[-.35,.5,.12]]) {
        disc(mx+a*r,orbY+b*r,Math.round(c*r),'#ddaacc88');
      }
    } else if(period!=='noon') {
      for(let j=0;j<3;j++) box(mx-r+2+j*3,orbY+3+j*4,2*r-4-j*6,1+j,'#ff947275');
    }
    repeat(Math.ceil(w/60), i=>cloud(i*69-42,bank-10-rnd(22),55+rnd(68),7+rnd(16)));
    for(const k of [0,1]){
      cloud(k?w-105:-35,my+9,117,14);
      cloud(k?w*.73:mx-12,my+17,58,5);
    }
    // Far skyline, then the two river landmarks and windows on the near bank.
    ctx=foreground;
    for(let x=-4;x<w;x+=10+rnd(8)) {
      const height=9+rnd(small?20:32);
      tower(x,bank-height,10+rnd(14),height,palette.distant,true);
    }
    const lx=Math.floor(w*.887), rx=Math.floor(w*.087);
    const high=palette.high;
    const top=my+(small?8:-14);
    tower(lx-6,top+22,15,bank-top-22,high);
    tower(lx-4,top+10,10,bank-top-10,high);
    tower(lx-2,top,5,bank-top,high);
    box(lx,top-16,1,17,high);box(lx,top-16,1,2,'#ffba84');
    for(let k=-2;k<3;k++) box(lx+3*k,top+Math.abs(k)*12,1,bank-top-Math.abs(k)*12,day?(k%2?'#c691c8':'#ffe0c4'):(k%2?'#fd98bf':'#ffcf94'));
    const by=top+21;
    for(let y=by;y<bank;y++){
      const width=5+Math.round(4*Math.sin((y-by)*.043));
      box(rx-width,y,width*2,1,high);
      if(y%3===0) box(rx-width,y,width+2,1,'#d780bd');
    }
    box(rx-9,by+12,22,3,high);box(rx+4,by+12,10,1,'#ffce9e');
    for(let x=-7;x<w;x+=13+rnd(10)){
      const height=7+rnd(22);
      tower(x,bank-height,13+rnd(10),height,pick(palette.towers));
    }
    ctx=background;
    wash(bank,ground-bank,palette.river,w);
    box(0,bank,w,2,high);
    repeat(w*1.4,()=>box(rnd(w),bank+2+rnd(ground-bank),1+rnd(13),1,pick(['#ffbf8555','#f78dc244','#66339566'])));
    repeat(w/12,()=>{
      const x=rnd(w);
      repeat(10,j=>box(x+rnd(j+1)-j/2,bank+1+j*2,2+rnd(4),1,'#ffca8499'));
    });
    // Riverside rail and glints on wet pavers.
    ctx=foreground;
    box(0,ground-19,w,3,plum);
    box(0,ground-19,w,1,'#e58298');
    box(0,ground-10,w,1,plum);
    for(let x=0;x<w;x+=19)box(x,ground-20,3,20,plum);
    wash(ground,h-ground,palette.paving,w);
    for(let y=ground;y<h;) {
      const dy=Math.round(4+(y-ground)*.055);
      for(let x=-rnd(10);x<w;){
        const length=dy*2+rnd(dy*3);
        box(x,y,length-1,dy-1,pick(['#190f333d','#ff9a9915','#34183021','#ffb69314']));
        if(rng()<.35)box(x+2,y,length-5,1,'#ffb68930');
        x+=length;
      }
      y+=dy;
    }
    for(let x=0;x<5;x++){
      const mid=(x+.5)*w/5;
      light(mid,ground+30,43,palette.pool);
      repeat(42,()=>box(mid+rnd(70)-35,ground+rnd(80),1+rnd(9),1,pick(['#ffc07044','#fbb5e933','#ff768755'])));
    }
    if (snow) snowdrifts(w,h,ground);
    for(const dir of [1,-1]) {
      ctx.save();
      if(dir<0){ctx.translate(w-1,0);ctx.scale(-1,1);}
      const pole=small?5:13;
      box(pole,top+2,4,ground-top,ink);
      box(pole+1,top+3,1,ground-top,'#995165');
      for(let j=0;j<2;j++)box(0,top+7+8*j,pole+11,2,ink);
      if(snow) box(0,top+5,pole+11,2,'#fff4ff');
      const span=Math.ceil(w/2);
      for(let i=0;i<=span;i++){
        const u=i/span, y=Math.round(top+10+(.43*h-top-10)*(1-(1-u)**2));
        box(i,y,1,2,ink);
        if (snow) {
          const depth=1+Math.round(.8+.5*Math.sin(i*.28)+.3*Math.cos(i*.81));
          box(i,y-depth,1,depth,'#fff5ff');
          box(i,y-1,1,1,'#c1afe7');
        }
        if(i%12===5) {
          box(i,y+1,1,3,ink);
          if (palette.glow) light(i,y+5,Math.round(palette.glow*.5),'#ffb453aa');
          box(i-1,y+4,3,3,palette.lamp);
          box(i,y+4,1,2,period==='noon'?'#ffce9e':vanilla);
        }
      }
      if(!small){
        box(20,top+9,1,16,ink);
        lantern(20,top+27,tet);
      }
      for (let i=0;i<8;i++)shrub(rnd(20),ground-10-rnd(37),6+rnd(10));
      for (let i=0;i<6;i++)shrub(rnd(small?15:55),h-rnd(15),7+rnd(14));
      ctx.restore();
    }
  }

  // Hand-cut nine-pixel lettering, including a lowered baseline for the apostrophe.
  const glyphs={
    P:[62,63,51,51,63,62,48,48,48], a:[0,0,30,31,3,31,51,63,27],
    n:[0,0,62,63,51,51,51,51,51], "'":[3,3,1,2,0,0,0,0,0],
    s:[0,0,31,63,48,30,3,63,62], M:[195,231,255,219,219,195,195,195,195],
    r:[0,0,27,31,28,24,24,24,24], k:[48,48,51,54,60,60,54,51,51],
    e:[0,0,30,63,51,63,48,63,31], t:[12,12,31,31,12,12,12,15,7]
  };
  function title() {
    const bits=[];
    let cursor=4;
    for(const letter of "Pan's Market"){
      if(letter===' '){cursor+=4;continue;}
      const rows=glyphs[letter],width=Math.max(...rows).toString(2).length;
      rows.forEach((v,y)=>repeat(width,x=>{if(v & (1<<(width-x-1)))bits.push([cursor+x,y+2]);}));
      cursor+=width+1;
    }
    start($('.lettering'),cursor+3,15);
    for(const [s,y,c] of [[3,2,ink],[3,1,ink],[3,0,ink],[1,2,'#9d4354'],[1,1,'#ef884f'],[1,0,vanilla]]){
      for(const [x,j] of bits)box(x-(s-1)/2,j+y-(s-1)/2,s,s,s===1&&!y?(j<6?'#fff6cf':j<9?'#ffe59a':'#ffcf70'):c);
    }
  }

  const palettes = [
    ['#65edb9','#279d96','#185562','#e8ffce'],
    ['#ffb750','#e85e37','#96364e','#fff2bb'],
    ['#bc98ff','#8654dc','#57319c','#fff1ef'],
    ['#7ddcef','#497bcc','#364083','#ddfffa'],
    ['#ff8e99','#e44161','#93274b','#fff1ca']
  ];
  function emblem(i) {
    const [a,b,c] = palettes[i];
    // Paper with a turned corner, antenna, open book, monitor, noodle bowl.
    if(i===0) {
      box(5,1,17,29,ink);box(7,3,14,25,vanilla);
      repeat(7,j=>box(21,1+j,j+1,23,ink));
      box(21,9,5,19,'#ffd496');
      repeat(5,j=>box(21,3+j,j+1,1,b));
      box(10,10,13,14,c);box(11,11,11,12,a);
      box(14,11,1,12,c);box(10,15,13,1,c);box(10,19,13,1,c);
      box(9,6,8,2,c);
    } else if(i===1) {
      for(const side of [-1,1]) {
        line(15,12,16+side*8,29,ink,3);
        line(16,12,16+side*8,29,butter);
        for(const r of [7,12])for(let d=-8;d<=8;d++) {
          const ang=d/10, x=15+side*r*Math.cos(ang), y=11+r*Math.sin(ang);
          box(x-1,y-1,4,4,ink);
        }
        for(const r of [7,12])for(let d=-8;d<=8;d++) {
          const ang=d/10;
          box(15+side*r*Math.cos(ang),11+r*Math.sin(ang),2,2,vanilla);
        }
      }
      disc(16,12,4,ink);disc(16,12,2,a);box(15,10,2,2,vanilla);
      box(9,24,15,2,ink);box(6,29,21,2,ink);
    } else if(i===2){
      for(let j=0;j<2;j++) {
        ctx.save();if(j){ctx.translate(32,0);ctx.scale(-1,1);}
        repeat(15,x=>{
          const y=6+Math.round(3*(x/15)**4);
          box(x+1,y+2,1,19,ink);
          if(x>0)box(x+1,y+2,1,17,b);
          if(x>1)box(x+1,y-2,1,19,ink);
          if(x>3)box(x+1,y,1,15,x===14?'#e5aa77':vanilla);
        });
        for(let y=10;y<=18;y+=4)box(7,y,6,1,'#b57b75');
        ctx.restore();
      }
      box(21,6,3,12,'#ec4664');
    } else if(i===3) {
      box(12,22,8,7,ink);box(8,28,16,3,ink);box(14,25,4,3,b);
      box(1,3,30,22,ink);box(3,5,26,18,a);box(5,7,22,13,'#272041');
      line(12,9,8,13,vanilla,2);line(8,13,12,17,vanilla,2);
      line(19,9,23,13,vanilla,2);line(23,13,19,17,vanilla,2);
      line(17,10,15,17,a);box(23,21,3,1,vanilla);
    } else {
      line(14,14,25,1,ink,2);line(18,14,30,4,ink,2);
      disc(15,15,9,ink);disc(15,15,7,butter);
      disc(11,13,4,vanilla);disc(11,13,2,'#ff8736');
      box(18,10,3,4,'#49b769');box(22,9,2,5,'#90df74');
      repeat(14,j=>{
        const l=Math.floor(9*(j/14)**2);
        box(1+l,14+j,30-2*l,1,ink);
        if(j<12)box(3+l,14+j,26-2*l,1,j===4?b:j===5?a:vanilla);
      });
      box(10,27,12,3,ink);
      box(0,13,32,2,ink);
    }
  }
  function plant(x,y) {
    box(x-5,y-7,10,7,ink);box(x-4,y-6,8,5,'#b24e46');
    box(x-5,y-7,10,2,'#ff9952');
    repeat(11,j=>{
      const u=x+rnd(13)-6,v=y-8-rnd(9);
      line(x,y-8,u,v,pick(['#157265','#2da56c','#5ac674']),2);
      if(j%3===1)box(u,v,2,2,tet?butter:'#ff9b97');
    });
  }
  function stack(x,y,n) {
    repeat(n,j=>{
      const w=12+rnd(7);
      box(x,y-j*4-4,w,4,ink);
      box(x+1,y-j*4-3,w-2,3,pick(['#5fc2a0','#d57359','#ab6ace','#5a7dab']));
      box(x+4,y-j*4-3,w-6,2,vanilla);
    });
  }
  function stall(canvas,i,t=0) {
    start(canvas,104,126);
    seed+=i*72;
    const [a,b,c,d]=palettes[i];
    const wood='#a84d43', cedar='#642f41';
    box(3,119,98,3,'#29123688');
    box(9,115,86,6,'#27142b99');
    box(11,38,82,81,ink);
    const glow = ['#e88457','#ff8945','#d27671','#ad6682','#f18a42'][i];
    ctx.save();ctx.translate(13,0);wash(47,34,[plum,glow,'#ffbd62'],78);ctx.restore();
    // Lit shelves and the tools that belong to each stall.
    for(let x=15;x<91;x+=6) box(x,46,1,33,'#7c325733');
    for(const x of [12,87]) {
      box(x,46,5,69,cedar);box(x+1,47,2,68,wood);
      box(x-1,70,7,6,ink);box(x,71,5,3,b);
    }
    for(const x of [19,62]){
      box(x,68,23,3,cedar);box(x,67,23,1,butter);
      for(let u=0;u<5;u++) {
        const h=3+rnd(6);
        box(x+u*4,67-h,3,h,pick([cedar,plum,b,a]));
        box(x+u*4,68-h,2,1,vanilla);
      }
    }
    if(i===0){
      box(33,63,33,18,ink);box(35,64,29,15,'#8193ad');
      box(38,57,22,10,ink);box(40,58,18,9,'#fff9da');
      box(42,60,14,1,'#8c7398');box(42,63,10,1,'#8c7398');
      box(59,69,3,2,a);box(39,73,20,5,ink);const fed = Math.round(t*9);
      box(41,75,16,7+fed,vanilla);
      repeat(3,j=>box(43,76+j*2+fed,10-j*2,1,'#a08ca4'));
      stack(17,80,2);stack(66,80,3);
    } else if(i===1) {
      box(33,56,38,26,ink);box(35,58,34,21,'#54274e');
      for(let n=0;n<8;n++){
        const h=Math.round([7,4,9,13,17,14,9,11][n]+t*Math.sin(n*4)*4);
        box(37+n*4,77-h,3,h,h>14?'#ff5943':h>9?butter:'#7ade88');
      }
      for(const x of [19,72]){
        box(x,68,12,13,ink);disc(x+6,74,4,b);disc(x+6,74,3,plum);
        disc(x+6,74,1,butter);
      }
    } else if(i===2){
      stack(19,80,4);stack(63,80,4);
      box(36,55,28,24,ink);box(38,57,24,20,d);box(38,57,24,5,b);
      for(let j=0;j<15;j++)box(40+j%5*4,64+Math.floor(j/5)*4,3,3,j===8+Math.round(t*4)?'#ed5351':'#b984c7');
      plant(83,81);
    } else if(i===3){
      for(const x of [20,54]){
        box(x,57,30,21,ink);box(x+2,59,26,16,c);
        for(let j=0;j<5;j++)box(x+4+rnd(4),61+j*3,6+rnd(12),1,pick([a,d,'#fea7bb']));
        box(x+10,78,10,3,plum);
      }
      box(39,80,26,2,a);
      if(t>.25) {
        line(62,67,66,71,vanilla,2);
        line(66,71,75,62,vanilla,2);
      }
    } else {
      box(23,70,23,10,ink);box(25,70,19,8,'#927097');box(22,69,25,2,vanilla);
      box(33,67,4,2,plum);
      for(const x of [49,63,75]){
        box(x,73,12,3,vanilla);box(x+2,76,8,3,'#fff1b8');box(x+1,76,10,1,b);
        box(x+4,70,6,3,'#74ad49');box(x+2,72,5,1,'#ff784a');
      }
      for(const x of [28,36])repeat(10,j=>box(x+Math.sin(j*.9+t*3),58+j-t*4,2,1,'#fff6cd99'));
    }
    // Timber counter, with an inset sign that holds the HTML link text.
    box(7,81,90,37,ink);box(10,84,84,31,cedar);
    for(let x=10;x<94;x+=7)box(x,89,6,24,wood);
    box(6,79,92,7,ink);box(8,80,88,4,'#bf5b41');box(8,80,88,2,'#ffbf65');
    box(10,87,84,25,ink);box(12,89,80,21,c);box(13,90,78,18,d);
    box(13,108,78,1,a);
    for(const x of [15,88])box(x,98,2,2,wood);
    // Sloped fabric, scalloped valance, wood and brass finials.
    const y=[30,32,28,30,32][i];
    box(10,y-3,84,6,ink);box(12,y-2,80,3,b);
    for(let j=0;j<19;j++){
      const dx=Math.round(12-j*.5);
      box(dx-2,j+y,108-2*dx,2,ink);
      repeat(9,k=>{
        const left=Math.round(dx+(104-2*dx)*k/9),right=Math.round(dx+(104-2*dx)*(k+1)/9);
        box(left,j+y,right-left,1,k%2?d:a);
        box(left,j+y,1,1,'#61193644');
      });
    }
    repeat(9,j=>{
      const x=3+11*j;
      box(x-1,y+18,12,7,ink);box(x+1,y+25,8,2,ink);
      box(x,y+18,10,5,j%2?'#ffbf87':b);box(x+2,y+23,6,2,j%2?'#ee9165':c);
      box(x,y+18,10,1,j%2?vanilla:a);
      if(snow){
        const drip=rnd(5);
        box(x,y+15,11,5,'#ccbdeb');
        box(x,y+14,11,4,'#fff5ff');
        box(x+2,y+12+drip%3,7,3,'#fff5ff');
        box(x+4,y+18,3,2+drip,'#f7f1ff');
        box(x+5,y+20,1,drip+1,'#c2b9ea');
      }
    });
    if(snow) {
      box(10,y-3,84,6,'#c2b9ea');
      box(10,y-4,84,5,'#fff1fb');
      repeat(10,j=>box(12+j*8,y-4-rnd(3),8,4,'#fff1fb'));
    }
    for(const x of [14,90]) {
      box(x,y+24,1,7,ink);
      lantern(x,y+31,tet);
    }
    if(i%2===0)plant(7,119);
    if(i===1||i===4)plant(96,119);
    if(snow && (i===3||i===0)){
      box(84,109,14,10,ink);box(85,110,12,8,b);box(90,110,2,8,butter);
      box(85,112,12,2,butter);
    }
    if(tet) {
      for(const x of [22,81]) {
        box(x-1,y+16,3,9,ink);
        disc(x,y+16,5,'#f83f45');
        disc(x,y+16,3,butter);
        box(x-1,y+15,3,3,'#f84046');
        box(x-1,y+21,3,4,'#ff5843');
      }
    }
    if(t>0){
      const lift=Math.round(t*5);
      for(const x of [26,77]) {
        box(x-2,y-11-lift,5,1,vanilla);
        box(x,y-13-lift,1,5,vanilla);
      }
    }
    ctx.translate(36,y-30);
    emblem(i);
  }

  function icon(canvas) {
    start(canvas,18,18);
    const key = canvas.dataset.symbol;
    if(key==='mail') {
      box(0,2,18,14,ink);box(2,4,14,10,vanilla);
      line(1,4,8,10,ink,2);line(15,4,8,10,ink,2);
    } else if(key==='map'){
      for(let x=1;x<17;x++) {
        const y=2+Math.round(Math.abs(x-6)%10*.45);
        box(x,y,1,12,x<6||x>11?'#ffe9a6':'#efae73');
      }
      disc(11,5,4,'#fe6672');disc(11,5,2,vanilla);box(10,8,3,2,'#fe6672');
    } else if(key==='person'){
      box(4,3,10,9,'#ffbe87');box(3,2,12,4,'#c397ff');box(5,0,8,4,'#e8baff');
      box(6,7,2,2,ink);box(11,7,2,2,ink);box(3,13,12,4,'#c397ff');box(6,12,6,2,'#fff0ca');
    } else if(key==='case'){
      box(6,2,6,4,butter);box(7,3,4,3,ink);box(1,5,16,11,'#e88046');box(1,5,16,5,butter);
      box(1,10,16,1,'#a75848');box(8,9,2,3,vanilla);
    } else {
      line(3,14,13,4,'#75c8cf',3);
      disc(13,5,4,'#97f4ce');box(13,0,5,5,plum);
      line(3,2,14,13,vanilla,2);line(10,10,14,14,'#f88664',3);
    }
  }
  function paint(){
    period=root.dataset.period;
    palette=periods[period];
    day = root.dataset.theme==='light';
    tet = root.dataset.skin==='newyear';
    snow = root.dataset.skin==='christmas';
    city();
    document.querySelectorAll('.shop canvas').forEach((canvas,i)=>stall(canvas,i));
  }
  // The wares respond once per visit to a stall, then hold still.
  document.querySelectorAll('.shop').forEach((link,i)=>{
    const canvas = link.querySelector('canvas');
    let elapsed;
    function step(dt) {
      elapsed+=dt;
      const u = Math.min(1,elapsed/.75);
      stall(canvas,i,u===1?0:Math.sin(u*Math.PI));
      if (u===1) marketMotion.remove(step);
    }
    function show(on) {
      marketMotion.remove(step);
      if (!on || stillMotion.matches) { stall(canvas,i); return; }
      elapsed = 0;
      marketMotion.add(step);
    }
    stillMotion.addEventListener('change',()=>show(false));
    link.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(true);});
    link.addEventListener('pointerleave',()=>show(false));
    link.addEventListener('focus',()=>show(true));
    link.addEventListener('blur',()=>show(false));
  });
  title();
  document.querySelectorAll('[data-symbol]').forEach(icon);
  document.querySelectorAll('.badge').forEach((canvas,i)=>{
    start(canvas,32,32);
    emblem(i);
  });
  paint();
  new ResizeObserver(city).observe($('.city'));
  new MutationObserver(paint).observe(root,{attributeFilter:['data-period','data-skin']});
})();
