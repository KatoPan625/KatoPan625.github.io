// Small, grid-aligned sprites. Bake the poses once per costume change.
(() => {
  const market = document.querySelector('.market'), sky = market.querySelector('.sky');
  const street = market.querySelector('.street'), shops = street.querySelector('.shops');
  const phone = matchMedia('(max-width:959px)');
  const cat = document.createElement('button');
  cat.className='cat';
  cat.type='button';
  street.append(cat);
  const palette = {
    '#':'#271535', d:'#48234c', b:'#794765', h:'#ffbc84', p:'#e9856f',
    o:'#ee7145', a:'#ffad50', y:'#ffcf66', c:'#fff2c1', w:'#fff6ff',
    t:'#91e4c3', g:'#379884', v:'#a78bd9', l:'#6c4a92', r:'#e63950',
    m:'#9c3054', s:'#27153566'
  };
  let ctx, winter, tet;
  function rect(x,y,w,h,key) {
    ctx.fillStyle=palette[key];
    ctx.fillRect(x,y,w,h);
  }
  function stitch(x,y,rows) {
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if(row[i]!=='.') rect(x+i,y+j,1,1,row[i]);
    });
  }
  function sprite(parent,width,height,paint) {
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    canvas.className='sprite';
    canvas.setAttribute('aria-hidden','true');
    parent.append(canvas);
    let frames, last, lastX, lastY, lastFlip;
    return {
      canvas,
      bake(count) {
        last=-1;
        frames=Array.from({length:count},(_,i)=>{
          const frame=canvas.cloneNode();
          ctx=frame.getContext('2d');
          paint(i);
          return frame;
        });
      },
      show(i) {
        if (last===i) return;
        last=i;
        ctx=canvas.getContext('2d');
        ctx.clearRect(0,0,width,height);
        ctx.drawImage(frames[i],0,0);
      },
      place(x,y,sx,sy,flip=false) {
        const left=Math.round(x*sx-parseFloat(canvas.style.width)/2), top=Math.round(y*sy);
        if (lastX===left && lastY===top && lastFlip===flip) return;
        lastX=left; lastY=top; lastFlip=flip;
        canvas.style.transform='translate('+left+'px,'+top+'px)'+(flip?' scaleX(-1)':'');
      }
    };
  }
  const kitty=sprite(cat,26,22,pose=>{
    rect(2,20,22,2,'s');
    stitch(9,11,[
      '....########..',
      '..##yaoaaoaa#.',
      '.#aayaaoaaoaa#',
      '#aaaaaoaaaaao#',
      '#aaoaaaaaaaoo#',
      '#aoooaccccooo#',
      '#ooccccccooo#.',
      '#cccccoooooo#.',
      '############..'
    ]);
    if (pose) {
      stitch(3,10,['..########.', '.#aaaaaaaa#', '.#aaacccca#', '.#aaccccca#', '.#aaccccca#', '.#acccccca#', '.#acccccca#']);
      if (pose===2) stitch(21,5,['..###','..#a#','..#o#','..#a#','..#o#','..#a#','..#o#','.#aa#','.#o#.', '#a#..']);
      stitch(1,0,['..#..#.', '.#..#..','#..#..#']);
    } else {
      stitch(14,15,['.....######','....#aoaoa#','...#aaoaoo#','..#oooooo#.','..#######..']);
    }
    const y=pose?3:9;
    stitch(1,y,[
      '.##.......##.',
      '.#a##...##a#.',
      '.#oha###aho#.',
      '.#oaaoaoaao#.',
      '#aaacaoacaaa#',
      pose?'#aa#accaa#aa#':'#aaaaaaaaaaa#',
      pose?'#aa#cccca#aa#':'#a##cccc##aa#',
      '#ppccp#cccpp#',
      '.#ccccccccc#.',
      '..#########..'
    ]);
    if (tet || winter) stitch(4,y+9,[winter?'#rrcwrrr#':'#rrryrrr#','#########']);
    stitch(3,18,['.###..####.','#ccc##cccc#','###########']);
  });
  const ferry=sprite(market,25,17,i=>{
    stitch(0,0,[
      '.................#.......',
      '................####.....',
      '.................#.#.....',
      '......##.........#yyy....',
      '.....#yy#........#ycy....',
      '....#yyyy#.......#.r.....',
      '...########......#.......',
      '.....#hp#...#######......',
      '....#ll#...#ayaaya#.....#',
      '##..#vv#..#ooooooo#...##.',
      '.######################..',
      '..#bbboooooooooooobb##...',
      '...#################.....'
    ]);
    rect(i,13,19,1,'p'); rect(18-i,14,4,1,'y'); rect(16+i,16,3,1,'a');
    if(tet)rect(18,3,3,1,'r');
  });
  document.querySelector('.city').before(ferry.canvas);
  ferry.canvas.classList.add('ferry');

  function pedestrian(i,friend) {
    const coat=friend?'v':tet?'r':'g', cuff=friend?'l':tet?'m':'t';
    rect(2,25,13,2,'s');
    const step=[0,2,0,-2][i];
    for (const dir of [-1,1]) {
      const x=7+dir*2+step*dir, lift=(dir*step>0?1:0);
      rect(x,19,3,6-lift,'#'); rect(x+1,20,1,3,'l');
      rect(x,24-lift,4,2,'#'); rect(x+1,24-lift,2,1,'c');
    }
    const y=i%2;
    stitch(2,y+3,[
      '....######....','...#dddddd#...','..#dddbbddd#..','..#ddd######..',
      '..#ddhhhhhh#..','..#ddhhhhh##..','..#dhphhhhh#..','..#ddhhpphh#..',
      '.#ddd#pp###...','.#dd##hh#.....'
    ]);
    rect(4,y+12,9,8,'#'); rect(5,y+12,7,7,coat);
    rect(6,y+13,2,5,cuff);rect(9,y+14,1,4,cuff);
    rect(6+step,y+14,4,5,'#');rect(7+step,y+14,2,3,coat);rect(7+step,y+17,2,1,'h');
    if(friend) stitch(1,y+1,['......##......','.....#cy#.....','...##cyyy##...', '.##cyyyyyya##.','##############']);
    else if(winter) {
      stitch(3,y,['...ww........','..www........','..#######....','.#prrrrrr#...','#rrrmmrrrr#..','#wwwwwwwwww#.','############.']);
      rect(5,y+11,8,2,'r'); rect(4,y+12,2,3,'r');
    } else stitch(3,y+3,['....####....','..##dddd##..','.#dddbbddd#.']);
    if(tet) stitch(4,y+5,['.y.','ycy','.y.']);
    stitch(10+step,y+17,['.##..','#..#.','#yyy#','#aaa#','#ooo#','#####']);
  }
  const streetSprite=(w,h,draw)=>{
    const item=sprite(market,w,h,draw);
    market.querySelector('.agents').before(item.canvas);
    return item;
  };
  const walker=streetSprite(18,27,i=>pedestrian(i%4,i>=4));
  const bike=streetSprite(38,27,i=>{
    rect(2,25,33,2,'s');
    for(const x of [4,25]) {
      stitch(x,18,['..####..','.#dddd#.','#dvvvvd#','#dv##vd#','#dv##vd#','#dvvvvd#','.#dddd#.','..####..']);
      rect(x+2+i,20,1,1,'c');
    }
    stitch(1,0,[
      '..............######...............',
      '............##tttttg#..............',
      '...........#ttggggggg#.............',
      '...........#gggggggggg#............',
      '...........#ggg########............',
      '...........#ggg#hhhh#..............',
      '............#dd#hh#h#..............',
      '.............#dpphhh#..............',
      '.............#hhp###......##.......',
      '............#vvvv#.......#v#.......',
      '...........#vlllv#.......##........',
      '...........#vlll#vv######.#........',
      '..........#vlll#.##vvlhhh####......',
      '..........#llll#######..#oyyc#.....',
      '....############ddd#....#rrr#......',
      '...#ddddddddddd##dd#...#rrr#.......',
      '..################d#...#rrro#......',
      '.#prrrrrrrrrrm##ldd#...#rrro#......',
      '.#rrrrrrrrrmm#.#ldd#...#mmrrr##....',
      '#mmmmmmmmmm##..#ldd###.#m#rrrrr#...',
      '###########....#cccccc##m#######...',
      '........#################..........',
      '.........#mmmmmmmmmmmmmm#..........',
      '..........##############...........'
    ]);
    if(winter) stitch(8,8,['..##########','##rrwrrwrrr#','#mm#########']);
    if(tet) stitch(2,10,['.######.','#rryyrr#','#yyccyy#','#rryyrr#','########']);
    if(root.dataset.theme!=='light') rect(31,13,6,1,'y');
  });

  let w,h,sx,sy,bank,compact,clock=0,boatX,awake=0;
  function nap(seconds) {
    awake=seconds;
    cat.setAttribute('aria-label',awake?'Let the cat sleep':'Wake the cat');
    kitty.show(awake?2:0);
  }
  cat.addEventListener('click',()=>nap(awake?0:4));
  function perch() {
    const active=compact?shops.querySelector('.active'):shops.firstElementChild;
    const index=[...shops.children].indexOf(active);
    const width=active.offsetWidth;
    const left=compact ? (street.clientWidth-width)/2 : shops.offsetLeft;
    const roof=[30,32,28,30,32][index];
    cat.style.left=Math.round(left+width*.79)+'px';
    cat.style.top=Math.round(width*(roof-(winter?5:3))/104)+'px';
    cat.style.width=Math.round(width*.265)+'px';
  }
  function traffic() {
    // One visitor at a time. Leave the pavement empty between crossings.
    const travel=w/27+3, ride=w/68+1;
    const cycle=2*travel+ride+22;
    const t=(clock+(compact?cycle-4:travel*.18))%cycle;
    const second=t>=travel+6+ride+6;
    const riding=t>=travel+6 && t<travel+6+ride;
    const walking=t<travel || (second && t<travel+6+ride+6+travel);
    const actor=riding?bike:walker;
    if (walker.canvas.hidden===walking) walker.canvas.hidden=!walking;
    if (bike.canvas.hidden===riding) bike.canvas.hidden=!riding;
    if (riding || walking) {
      const elapsed=riding?t-travel-6:second?t-travel-12-ride:t;
      const phase=elapsed/(riding?ride:travel);
      const x=(second?1-phase:phase)*(w+50)-25;
      actor.place(x,h*(compact ? .696 : .865),sx,sy,second);
      actor.show(Math.floor(clock*7)%(riding?2:4)+(second?4:0));
    }
    ferry.place(boatX,bank+21+Math.sin(clock*1.7),sx,sy);
    ferry.show(Math.floor(clock*3)%2);
  }
  function refresh() {
    winter=document.documentElement.dataset.skin==='christmas';
    tet=document.documentElement.dataset.skin==='newyear';
    w=sky.width; h=sky.height; bank=Number(sky.dataset.bank);
    sx=market.clientWidth/w; sy=market.clientHeight/h;
    compact=phone.matches;
    const headroom=.146-Math.min(.125,.19*w/h)*.91;
    const laneScale=compact?Math.min(1,headroom*h/27):1;
    boatX=w*(compact ? .815 : .595);
    clock=0;
    for(const [actor,count] of [[walker,8],[bike,2],[ferry,2],[kitty,3]]) {
      actor.bake(count);
      if(actor!==kitty) {
        const c=actor.canvas;
        const scale=actor===ferry ? .8 : laneScale;
        c.style.width=c.width*sx*scale+'px';
        c.style.height=c.height*sy*scale+'px';
      }
    }
    perch();
    nap(0);
    traffic();
    marketMotion.add(live);   // only once the frames are baked
  }
  new MutationObserver(perch).observe(shops,{subtree:true,attributeFilter:['class']});
  new MutationObserver(refresh).observe(document.documentElement,{attributeFilter:['data-skin','data-theme']});
  new ResizeObserver(refresh).observe(market);
  stillMotion.addEventListener('change',refresh);
  function live(dt) {
    clock+=dt;
    boatX+=dt*7;
    if (boatX>w+18) boatX=-18;
    traffic();
    if (awake) {
      awake-=dt;
      if (awake<=0) nap(0);
      else kitty.show(awake<.22 || awake>3.78 ? 1 : 2);
    }
  }
})();
