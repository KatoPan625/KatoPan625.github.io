const root = document.documentElement;
const theme = document.querySelector('.theme');
function updateTheme() {
  lightMarket();
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  theme.title = 'Switch to '+next+' theme' + (next===automatic ? ' and follow Vietnam time' : '');
  theme.setAttribute('aria-label', theme.title);
}
theme.addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  preference = next===automatic ? null : next;
  updateTheme();
  try {
    if (preference) localStorage.setItem('theme',preference);
    else localStorage.removeItem('theme');
  } catch {}
});
updateTheme();

// Vietnam's hour changes on the UTC hour. No polling between boundaries.
if (!fixedHour) {
  let alarm, visible=false;
  const modal=document.querySelector('.case');
  function sync() {
    clearTimeout(alarm);
    if (document.hidden || !visible || modal.open) return;
    updateTheme();
    alarm=setTimeout(sync,3600000-Date.now()%3600000+50);
  }
  new IntersectionObserver(entries=>{
    visible=entries.at(-1).isIntersecting;
    sync();
  }).observe(document.querySelector('.market'));
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(modal,{attributeFilter:['open']});
}

document.getElementById('year').textContent = new Date().getFullYear();

// DocSheet demo: one press turns the sample Word table into Excel, the next turns it back.
const convert = document.querySelector('.convert');
const convertButton = convert.querySelector('.btn');
convertButton.hidden = false;
convertButton.addEventListener('click', () => {
  const toExcel = convert.dataset.state === 'word';
  convert.dataset.state = toExcel ? 'excel' : 'word';
  convert.querySelector('.word').inert = toExcel;
  convert.querySelector('.sheet').inert = !toExcel;
  convertButton.textContent = toExcel ? 'Back to Word' : 'Convert to Excel';
  convert.querySelector('[role="status"]').textContent = toExcel
    ? 'Sample workbook. One sheet per section, merged cells filled in, two problems flagged.'
    : 'A sample Word report: merged cells, two sections in one table.';
});
const tabs = convert.querySelectorAll('.tabs button');
tabs.forEach((tab) => tab.addEventListener('click', () => {
  tabs.forEach((t) => t.setAttribute('aria-pressed', t === tab));
  convert.querySelectorAll('[data-sheet]').forEach((body) => { body.hidden = body.dataset.sheet !== tab.dataset.open; });
}));

const page = document.querySelector('.case');
const sections = [...page.querySelectorAll(':scope > [id]')];
const stalls = [...document.querySelectorAll('.shop')];
const street = document.querySelector('.street');
const narrow = matchMedia('(max-width: 959px)');
const wrap = n => (n + stalls.length) % stalls.length;
let current = 0;

// The directory and the stalls both lead to the original project URLs.
stalls.forEach((stall,i) => {
  const project = document.getElementById(stall.hash.slice(1));
  const link = document.createElement('a');
  link.href = stall.hash;
  const icon = project.querySelector('.badge');
  const copy = icon.cloneNode();
  copy.getContext('2d').drawImage(icon,0,0);
  const brief = project.querySelector('.brief').cloneNode(true);
  const name = document.createElement('strong');
  name.textContent = brief.querySelector('h2').textContent;
  brief.querySelector('h2').replaceWith(name);
  link.append(copy, brief);
  page.querySelector('.directory').append(link);
  project.dataset.shop = i;
});

function centerStall(index) {
  current = wrap(index);
  stalls.forEach((stall,i) => {
    const offset = wrap(i-current+2)-2;
    stall.style.setProperty('--offset', offset);
    stall.inert = narrow.matches && offset !== 0;
    stall.classList.toggle('nearby',Math.abs(offset)===1);
    stall.classList.toggle('active',!offset);
  });
}
narrow.addEventListener('change',()=>centerStall(current));
centerStall(0);
street.querySelector('.prev').onclick = () => centerStall(current-1);
street.querySelector('.next').onclick = () => centerStall(current+1);
street.addEventListener('keydown', e => {
  if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const n = stalls.indexOf(e.target);
  centerStall((n<0?current:n) + (e.key==='ArrowRight'?1:-1));
  stalls[current].focus({preventScroll:true});
});
let startX, startTime, swiped, tapTarget;
street.addEventListener('pointerdown', e => {
  startTime = e.timeStamp;
  swiped = false;
  tapTarget = null;
  startX = narrow.matches && !e.target.closest('button') ? e.clientX : null;
});
street.addEventListener('pointerup', e => {
  if (startX == null) return;
  if (Math.abs(e.clientX - startX)<32) {
    if (e.pointerType==='touch' && e.isPrimary && e.timeStamp-startTime<500) tapTarget = e.target.closest('.shop');
    return;
  }
  swiped = true;
  centerStall(current+(e.clientX<startX?1:-1));
});
// Chromium can discard the synthesized click immediately after a swipe.
// Activate an unambiguous tap once and suppress its compatibility click.
street.addEventListener('touchend', e => {
  if (e.touches.length || !tapTarget || !e.cancelable) return;
  e.preventDefault();
  tapTarget.click();
  tapTarget = null;
}, {passive:false});
street.addEventListener('click',e=>{
  if (swiped && e.detail) { e.preventDefault(); swiped=false; return; }
  if (narrow.matches && e.target.matches('.shops')) {
    centerStall(current + (e.clientX < street.clientWidth/2 ? -1 : 1));
  }
},true);

let active, opener;
function route() {
  const target = sections.find(el => '#'+el.id === location.hash);
  if (active === target) return;
  active = target;
  if (!target) {
    page.close();
    (opener?.inert ? stalls[current] : opener || stalls[current]).focus({preventScroll:true});
    opener = null;
    return;
  }
  sections.forEach(el=>el.hidden=el!==target);
  page.dataset.place = target.dataset.shop ?? target.id;
  if (target.matches('.project')) centerStall(+target.dataset.shop);
  page.setAttribute('aria-label',target.querySelector('h2').textContent);
  if (!page.open) {
    const from = opener?.getBoundingClientRect();
    page.style.setProperty('--origin', from ? `${(from.x+from.width/2)/innerWidth*100}% ${(from.y+from.height/2)/innerHeight*100}%` : 'center');
    page.showModal();
  }
  page.scrollTop = 0;
  requestAnimationFrame(()=>{
    if (target===active && !(document.activeElement.matches('.case .step') && document.activeElement.offsetWidth)) {
      page.querySelector('.close').focus({preventScroll:true});
    }
  });
}
function visit(hash) {
  if (page.open) history.replaceState(history.state,'',hash);
  else history.pushState({market:true},'',hash);
  route();
}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  e.preventDefault();
  if (!page.open) opener=link;
  visit(link.hash);
});
function leave() {
  if (history.state?.market) return history.back();
  history.replaceState(null,'',location.pathname+location.search);
  route();
}
page.querySelector('.prev').onclick = () => visit(stalls[wrap(current-1)].hash);
page.querySelector('.next').onclick = () => visit(stalls[wrap(current+1)].hash);
page.querySelector('.close').onclick = leave;
page.addEventListener('cancel',e=>{e.preventDefault();leave();});
page.addEventListener('click',e=>{
  if(e.target!==page) return;
  const r=page.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) leave();
});
addEventListener('popstate',route);
addEventListener('hashchange',route);
route();
