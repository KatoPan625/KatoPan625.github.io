// Pavement sprites. Each pixel is one whole cell, including the shadow and the hop.
(() => {
  const root = document.documentElement, group = document.querySelector('.agents');
  const ink = '#271535', gold = '#ffcc64', cream = '#fff2ba', snow = '#fff5ff';
  const red = '#f84046', wine = '#a32449', blue = '#5285ff', deep = '#364dc4', sky = '#7ddcef';
  let ctx, day, christmas, tet;

  function box(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function tile(x,y,w,h,color) {
    box(x,y,w,h,ink);
    box(x+1,y+1,w-2,h-2,color);
  }
  // Small patterns for the costume details.
  const thread = { '#':ink, w:snow, s:'#dbcbf5', r:red, d:wine, p:'#ff917e',
    y:gold, o:'#ef884f', c:cream, g:'#49b769', l:'#90df74' };
  function stitch(x,y,rows) {
    rows.forEach((row,j)=>{
      for (let i=0;i<row.length;i++) if (row[i]!=='.') box(x+i,y+j,1,1,thread[row[i]]);
    });
  }
  function eyes(x,y,gap,blink,height=6) {
    for (const left of [x,x+gap]) {
      if (blink) box(left-1,y+3,5,1,ink);
      else {
        box(left,y,3,height,ink);
        box(left,y,1,1,cream);
      }
    }
  }

  function claude({blink,breath,wave,look,stride}) {
    const clay = day?'#e77a54':'#f28a5e', shade = '#ba4e48', peach = '#ffbf87';
    for (const foot of [10,16,26,32]) {
      const step=(foot===10 || foot===26 ? 1 : -1)*stride;
      const x=foot+step, lift=step>0?3:0;
      tile(x,34,5,9-lift,shade);
      box(x+1,38-lift,2,4,clay);
    }
    ctx.translate(0,-breath);
    tile(3,26,40,7,shade);
    box(4,27,38,3,clay);
    box(4,27,3,1,peach);
    if (wave) {
      tile(37,21-wave,6,11+wave,clay);
      tile(37+wave,17,6,8,clay);
      box(38+wave,18,4,2,peach);
    }
    tile(7,16,32,22,shade);
    box(8,17,29,18,clay);
    box(8,17,29,2,peach);
    box(8,19,1,15,'#ffa16d');
    box(10,20,3,1,peach);
    box(10,30,5,2,'#ed634f');
    box(31,30,5,2,'#ed634f');
    eyes(13+look,23-Math.abs(look),17,blink);
    if (christmas) stitch(14,5,[
      '.........#########',
      '.......##rrrrrrrrr##',
      '......#rrppprrrrrrrr#',
      '.....#rrprrrrrrddrrrr#',
      '....#rrprrrrrrrdd##rrr#',
      '...#rrrrrrrrrrrdd#.#####',
      '..#rrrrrrrrrrrrrdd#wwwww#',
      '.#rrrrrrrrrrrrrrdd#wwwws#',
      '.#rrrrrrrrrrrddddd#wwwss#',
      '.#################.#####',
      '#wwwwwwwwwwwwwwwww#',
      '#wwwwwwwwwwwwwwwws#',
      '#sswwssswwwssswwss#',
      '.#################'
    ]);
    if (tet) {
      for (let j=0;j<=10;j++) {
        const w = 2+Math.floor(j*1.7);
        box(22-w,5+j,2*w+2,1,ink);
        if (j) {
          box(24-w,5+j,2*w-2,1,gold);
          box(24-w,5+j,w-1,1,cream);
          box(23+j,5+j,w-j,1,'#ed9a50');
          if (j%3===1) box(24-w,5+j,2*w-2,1,'#ef884f77');
        }
      }
      tile(3,16,40,4,'#c46943');
      box(5,17,35,1,gold);
    }
  }

  function codex({blink,breath,wave,look,stride}) {
    for (const foot of [16,24]) {
      const step=(foot===16?1:-1)*stride;
      const x=foot+step*2, lift=step>0?3:0;
      tile(x,36,6,7-lift,deep);
      box(x+1,40-lift,4,1,sky);
    }
    tile(16,29,14,11,deep);
    box(17,30,10,8,blue);
    box(21,35,4,2,sky);
    tile(12,32,6,6,blue);
    if (!wave) tile(28,32,6,6,blue);
    if (tet) {
      tile(7,29,10,13,wine);
      box(8,30,7,10,red);
      stitch(8,30,['y......y','.yy..yy.','...yy...','...cc...','..cyyc..','...yy...']);
      tile(14,35,5,5,sky);
    }
    ctx.translate(0,-breath);
    // Overlapping puffs, then a recessed terminal face.
    const puffs = [[22,14,8],[12,16,7],[33,16,7],[9,23,7],[36,23,7],[16,26,6],[29,26,6]];
    for (const [inset,color] of [[0,ink],[1,deep],[2,blue]]) {
      for (const [x,y,r] of puffs) {
        const size = r-inset;
        for (let j=-size;j<=size;j++) {
          const w = Math.round(Math.sqrt(size*size-j*j+.5*size));
          box(x-w,y+j,2*w+1,1,color);
        }
      }
    }
    box(14,13,17,17,blue);
    box(19,8,7,1,sky);
    box(17,9,4,1,sky);
    box(10,11,5,1,sky);
    box(8,12,3,2,sky);
    box(31,11,4,1,sky);
    box(5,20,2,3,sky);
    box(20,30,6,1,deep);
    box(19,31,8,1,ink);
    ctx.save();
    ctx.translate(look*2,0);
    box(12,14,22,15,ink);
    box(10,16,26,11,ink);
    box(12,16,22,11,'#23204c');
    const glow = day?'#7ddcef':'#a0feff';
    if (blink) box(15,23,6,2,glow);
    else for (let j=-3;j<=3;j++) box(19-Math.abs(j),20+j,3,2,glow);
    box(24,23,7,2,glow);
    ctx.restore();
    if (christmas) {
      for (const [size,color] of [[4,ink],[2,red]]) {
        for (let x=6;x<=39;x++) {
          const y = 6+Math.round(10*((x-22.5)/16.5)**4);
          box(x+1-size/2,y+1-size/2,size,size,color);
        }
      }
      tile(15,30,16,5,red);
      tile(15,33,6,8,red);
      box(16,33,4,1,red);
      box(16,37,4,2,snow);
      for (const x of [18,25]) box(x,31,2,3,snow);
      for (const x of [3,36]) {
        tile(x,17,7,10,wine);
        tile(x+1,16,5,12,red);
        box(x+1,18,4,7,snow);
        box(x+2,25,3,1,'#dbcbf5');
      }
    }
    if (wave) {
      tile(28,32,13,5,deep);
      tile(37,28,6,8,blue);
      tile(36+wave,23,6,8,sky);
      box(37+wave,24,3,2,snow);
    }
  }

  // Distance from the centre to each edge, crown to flared feet.
  const outside = [3,5,6,7,8,8,9,9,9,10,10,10,10,11,11,11,11,12,12,12,13,13,13,14,14,15,16,17,18,20,21,21,19];
  const opening = [2,4,5,6,6,7,8,8,9,10,11,12,13,14,15,17];
  function arch({blink,breath,wave,look,stride}) {
    if (wave) {
      tile(32,26,9,5,deep);
      tile(37,21,5,9,blue);
      tile(36+wave,17,6,7,sky);
    }
    ctx.translate(0,-breath);
    for (let j=0;j<outside.length;j++) {
      // Stretch a row above the feet so they stay planted while breathing.
      const y = 10+j+(j>23?breath:0), inner = opening[j-17] || 0;
      const h = j===23?1+breath:1;
      for (let x=inner;x<outside[j];x++) {
        const edge = x===outside[j]-1 || x >= (outside[j-1] || 0) ||
          x >= (outside[j+1] || 0) || (inner && x===inner) || x < (opening[j-16] || 0);
        const rim = x===outside[j]-2;
        const band = j+Math.floor(x/3);
        const left = band<9?gold:band<13?'#afdc60':band<18?'#44ceae':band<24?'#42bbf8':blue;
        const right = band<6?'#ffab50':band<11?'#ff704e':band<15?'#ef5585':band<21?'#ad6df0':band<26?'#746bfa':blue;
        box(22-x,y-(stride>0?Math.max(0,j-29):0),1,h,edge?ink:rim?(j<9?cream:sky):left);
        box(23+x,y-(stride<0?Math.max(0,j-29):0),1,h,edge?ink:rim?(j<12?wine:deep):right);
      }
    }
    eyes(17+look,17-Math.abs(look),9,blink,5);
    box(22,22,2,1,ink);
    box(15,22,3,1,'#ff9b97');
    box(28,22,3,1,'#ff9b97');
    if (christmas) {
      stitch(17,5,[
        '.....##.....','....#yc#....','....#yc#....','####cyyy####',
        '#ccyyyyyyyo#','.#cyyyyyyo#.','..#yyyyyo#..','..#yyccyo#..',
        '.#yy####yo#.','.###....###.'
      ]);
      for (let x=11;x<=34;x++) box(x,26-Math.round(3*((x-23)/12)**2),1,1,ink);
      for (const [x,y,color] of [[12,24,red],[17,26,cream],[22,27,'#65edb9'],[27,26,red],[32,24,gold]]) {
        tile(x,y-1,4,5,color);
        box(x+1,y,1,1,snow);
      }
    }
    if (tet) {
      stitch(10,7,[
        '.....###....','....#cyy#..g','....#cyy#.gl','.###.yyy.glg',
        '#ccyycyyy##.','#yyyooryycy#','.##yooyyycy#','..yyyyyyy##.',
        '.#cyy#yyy#..','.#yyy#yyc#..','..###.###...'
      ]);
      stitch(18,27,[
        '....y.....','....y.....','..######..','..#yyyy#..',
        '.#drrrrd#.','#drooprrd#','#drcoprrd#','#drcoprrd#',
        '#drooprrd#','.#drrrrd#.','..#yyyy#..','..######..',
        '....y.....','...oro....','...oro....'
      ]);
    }
  }

  const sprites = [claude,codex,arch];
  const shops = [...document.querySelectorAll('.shop')];
  const leads = [0,0,1,2,2];
  // Keep the short quotes in sync with the project pages.
  const endings=['workbook','Vietnam','one place','git project','receipt photo'];
  const tips=shops.map((shop,i)=>{
    const project=document.querySelector(shop.hash);
    const text=project.querySelector(i===0 ? '.points li:nth-child(3)' : '.brief p').textContent;
    const end=text.indexOf(endings[i]);
    return end<0 ? text : text.slice(0,end+endings[i].length)+'.';
  });
  const phone = matchMedia('(max-width:959px)');
  let selected=-1, hovered=-1, focused=-1, idle=4, next=0;
  const agents = [...group.querySelectorAll('button')].map((button,i)=>{
    const canvas = button.querySelector('canvas'), slot=button.parentNode;
    canvas.width = canvas.height = 46;
    const a = {button,slot,from:0,to:0,x:0,elapsed:0,duration:0,pose:'',hello:0,blink:0};
    a.paint = (force=false)=>{
      const moving = a.elapsed<a.duration;
      const direction = moving ? Math.sign(a.to-a.from) : 0;
      const phase = Math.floor(a.elapsed*10)%4;
      const stride = moving ? [1,0,-1,0][phase] : 0;
      const tip = button.hasAttribute('data-hint');
      const wave = a.hello>1.6 ? [1,3,1,2][Math.floor(a.hello*10)%4] : 0;
      const blink = a.blink>.1 && a.blink<.24;
      const pose = [stride,direction,wave,blink,a.blink>0,tip].join();
      if (!force && pose===a.pose) return;
      a.pose=pose;
      ctx=canvas.getContext('2d');
      day = root.dataset.theme==='light';
      christmas = root.dataset.skin==='christmas';
      tet = root.dataset.skin==='newyear';
      ctx.clearRect(0,0,46,46);
      box(5,42,36,2,day?'#46214c55':'#190f3388');
      box(10,41,26,4,'#27153566');
      ctx.save();
      ctx.translate(0,-(wave || Math.abs(stride)));
      sprites[i]({blink,breath:a.blink>0?1:0,wave,look:direction*2 || (tip ? i===2?-1:1 : 0),stride});
      ctx.restore();
    };
    function greet(on) {
      button.classList.toggle('hello',on);
      a.hello=on && !stillMotion.matches ? 2.3 : 0;
      a.paint();
    }
    button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch') greet(true);});
    button.addEventListener('pointerleave',()=>{if(!button.matches(':focus-visible')) greet(false);});
    button.addEventListener('focus',()=>greet(true));
    button.addEventListener('click',()=>greet(true));
    button.addEventListener('blur',()=>greet(false));
    return a;
  });
  function move(a,dt) {
    a.elapsed=Math.min(a.duration,a.elapsed+dt);
    const t=a.duration ? smooth(a.elapsed/a.duration) : 1;
    a.x=a.from+(a.to-a.from)*t;
    a.slot.style.translate=Math.round(a.x)+'px';
    a.slot.style.setProperty('--greet',Math.max(-a.x+86,Math.min(0,viewport-a.x-86))+'px');
    if (t===1 && a===agents[leads[selected]]) a.button.dataset.hint=tips[selected];
    a.paint();
  }
  let viewport;
  function position(snap=false) {
    const mobile=phone.matches, w=group.clientWidth, h=group.clientHeight;
    viewport=w;
    const size=Math.min(h,w*(mobile ? .19 : .112));
    const span=Math.min(h*1.45,w*.15);
    const targets=[w/2-span,w/2,w/2+span];
    const lead=leads[selected];
    if (mobile) {
      const places=[
        [selected===0 ? .105 : .14, .714, .9],
        [.102, .32, .898],
        [.1, .286, selected===3 ? .86 : .895]
      ][lead];
      places.forEach((p,i)=>targets[i]=w*p);
    } else if (lead!=null) {
      const r=shops[selected].getBoundingClientRect();
      const center=r.left+r.width/2;
      // Keep the speech on the pavement, with the other two guides clear of it.
      const gap=size+Math.min(242,w*.23);
      if (lead===0) {
        targets[0]=center;
        targets[1]=Math.max(targets[1],center+gap);
        targets[2]=Math.max(targets[2],targets[1]+size);
      } else if (lead===2) {
        targets[2]=center;
        targets[1]=Math.min(targets[1],center-gap);
        targets[0]=Math.min(targets[0],targets[1]-size);
      } else {
        targets[1]=center-size*.75;
        targets[0]=Math.min(targets[0],targets[1]-size);
        targets[2]=Math.max(targets[2],targets[1]+gap);
      }
    }
    group.style.setProperty('--sprite',size+'px');
    agents.forEach((a,i)=>{
      delete a.button.dataset.hint;
      a.from=a.x;
      a.to=targets[i];
      a.elapsed=0;
      const dist=Math.abs(a.from-a.to);
      a.duration=snap || stillMotion.matches || dist<1 ? 0 : Math.min(1.1,.22+dist/(w*.6));
      move(a,0);
    });
  }
  function choose(snap=false) {
    const index=phone.matches ? Math.max(0,shops.findIndex(el=>el.classList.contains('active'))) :
      hovered>=0 ? hovered : focused;
    if (selected===index && !snap) return;
    selected=index;
    position(snap);
  }
  shops.forEach((shop,i)=>{
    shop.addEventListener('pointerenter',e=>{
      if (e.pointerType!=='touch') { hovered=i; choose(); }
    });
    shop.addEventListener('pointerleave',()=>{ if (hovered===i) {hovered=-1;choose();} });
    shop.addEventListener('pointerdown',e=>{
      if (e.pointerType==='touch') { hovered=i; choose(); }
    });
    shop.addEventListener('focus',()=>{focused=i; hovered=-1; choose();});
    shop.addEventListener('blur',()=>{if (focused===i) {focused=-1;choose();}});
  });
  new MutationObserver(()=>choose()).observe(document.querySelector('.shops'),{subtree:true,attributeFilter:['class']});
  new ResizeObserver(()=>choose(true)).observe(group);
  function refresh() {
    agents.forEach(a=>{ a.blink=a.hello=0; a.paint(true); });
    choose(true);
  }
  new MutationObserver(refresh).observe(root,{attributeFilter:['data-theme','data-skin']});
  stillMotion.addEventListener('change',refresh);
  marketMotion.add(dt=>{
    idle-=dt;
    if(idle<=0) {
      agents[next].blink=.44;
      next=(next+1)%3;
      idle=3.5+Math.random()*2;
    }
    for(const a of agents) {
      if (!a.blink && !a.hello && a.elapsed===a.duration) continue;
      if (a.hello && (a.hello-=dt)<=0) {
        a.hello=0;
        if(!a.button.matches(':focus-visible,:hover')) a.button.classList.remove('hello');
      }
      a.blink=Math.max(0,a.blink-dt);
      if (a.elapsed<a.duration) move(a,dt);
      else a.paint();
    }
  });
  refresh();
})();
