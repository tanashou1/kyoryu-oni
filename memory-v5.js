'use strict';

const board = document.querySelector('#board');
const message = document.querySelector('#status');
const settings = document.querySelector('#settings');
const toggle = document.querySelector('#settings-toggle');
const select = document.querySelector('#pairs');
const palette = [
  ['#aabfdb', '#e4edf8'], ['#dfad81', '#fae9d9'], ['#9cba8b', '#e7f1de'],
  ['#bd9dcc', '#f0e5f7'], ['#d5959e', '#fae0e5'], ['#80bcb6', '#dff2ef'],
  ['#c1b06c', '#f8f0cf'], ['#ab9f93', '#ece7df'], ['#919bce', '#e5e8f9'],
  ['#bf9568', '#f2e2cc'], ['#8ebaa0', '#e0f1e8']
];
let pairCount = [2,5,8][level];
const hint = document.querySelector('#peek');
const prize = document.querySelector('#prize');
const trail = document.querySelector('#trail');
const modes = [...document.querySelectorAll('#modes button')];
let mode = 'same';
let draft = mode;
let cards = [];
let first = null;
let locked = false;
let matched = 0;
let pending = null;

try {
  const savedMode = localStorage.getItem('memory-mode');
  if (modes.some(b => b.value === savedMode)) mode = savedMode;
  const saved = Number(localStorage.getItem('dino-memory-pairs' + (level === 1 ? '' : level)));
  if ([2, 3, 4, 5, 6, 8, 10, 11].includes(saved)) pairCount = saved;
} catch {}
select.value = String(pairCount);

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}


// Pick the largest card size that fits both axes, including the rotated corners.
function layout() {
  const w = board.clientWidth - 12, h = board.clientHeight - 12;
  if (!w || !h) return;
  let size = 0, columns;
  for (let n = 2; n <= cards.length; n++) {
    const rows = Math.ceil(cards.length / n);
    const available = Math.min((w/n-4)/1.18, (h/rows-4)/1.1);
    if (available > size) { size = available; columns = n; }
  }
  // Leave slack for uneven rows on tall phones with the standard ten cards.
  if (cards.length === 10 && columns === 2 && h > w*1.55) {
    columns = 3;
    size = (w/columns-4)/1.18;
  }
  size = Math.min(size, 222);
  const rows = Math.ceil(cards.length/columns);
  const rowHeight = Math.min(h/rows,size*1.75+4);
  const slot = size*1.18+4;
  const height = size*.78;
  let start = 0;
  for(let row=0; row<rows; row++){
    const count = rows===4 && cards.length===10
      ? [3,2,3,2][row]
      : Math.min(columns, Math.floor((cards.length-start)/(rows-row)) + (row%2===0 ? 1 : 0));
    const group = cards.slice(start,start+count);
    const gaps = [...group.map(c=>c.spacing),group[0].rowSpacing];
    const unit = (w-count*slot)/gaps.reduce((a,b)=>a+b);
    let x = 6;
    for (const [i,c] of group.entries()){
      x += unit*gaps[i];
      const y = 6+(h-rows*rowHeight)/2+row*rowHeight;
      const drift = (rowHeight-size*.98-3)*c.stagger;
      Object.assign(c.element.style,{
        left:(x+(slot-size)/2)+'px', top:(y+size*.1+drift)+'px',
        width:size+'px',height:height+'px'
      });
      x += slot;
    }
    start += count;
  }
}

function illustrate(canvas, animal, kind) {
  const ctx = canvas.getContext('2d');
  const w=canvas.width, h=canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.save();
  if (kind==='face') {
    const nose=Dinos.mouth(animal);
    // Frame the eyes and distinctive horns, plates or crest as well as the snout.
    const [span,baseline] = ({
      trike:[137,.78], stego:[102,.66], ptera:[128,.58],
      mosa:[122,.54], argentine:[83,.39], tyranno:[119,.59],
      carno:[112,.56], allo:[112,.56], giga:[112,.57]
    })[animal.id] || [112,.5];
    const scale=w/span;
    Dinos.draw(ctx,w*.88-nose.x*scale,h*baseline-nose.y*scale,scale,animal);
  } else {
    const scale=Math.min(w/254,h*.89/Dinos.height(animal));
    const base=(h+Dinos.height(animal)*scale)/2;
    Dinos.draw(ctx,w/2,base,scale,animal);
    if(kind==='shadow'){
      ctx.clearRect(0,base, w,h);
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='#243d43';
      ctx.fillRect(0,0,w,h);
    }
  }
  ctx.restore();
}
function paintCard(card) {
  illustrate(card.element.querySelector('canvas'),card.animal,card.kind);
}

function updateStatus() {
  message.textContent = `${matched} / ${pairCount}`;
  message.setAttribute('aria-label', `${pairCount} ペアのうち ${matched} ペア そろったよ`);
}

function conceal(card) {
  card.open = false;
  card.element.classList.remove('revealed');
  card.element.setAttribute('aria-label', card.backLabel);
  card.element.setAttribute('aria-pressed', 'false');
}

function start() {
  ClearEffect.hide();
  clearTimeout(pending);
  first = null;
  locked = false;
  matched = 0;
  hint.disabled = false;
  prize.hidden = true;
  trail.replaceChildren(...Array.from({length:pairCount},()=>document.createElement('i')));
  document.querySelector('h1').textContent = {same:'えあわせ',face:'かお あわせ',shadow:'かげ あわせ'}[mode];
  const chosen = shuffle([...Dinos.species]).slice(0, pairCount);
  cards = shuffle(chosen.flatMap((animal, color) => [
    { animal, color, kind:'same' }, { animal, color, kind:mode }
  ])).map((card, index) => {
    const element = document.createElement('button');
    card.element = element;
    card.backLabel = `${index + 1}まいめの カードを めくる`;
    card.spacing = .35 + Math.random() * 1.4;
    card.rowSpacing = .35 + Math.random() * 1.4;
    card.stagger = index % 2 ? .6 + Math.random() * .4 : Math.random() * .4;
    const angle = (2 + Math.random() * 9) * (Math.random() < .5 ? -1 : 1);
    card.matched = false;
    element.className = 'memory-card';
    element.style.setProperty('--angle', `${angle}deg`);
    element.style.setProperty('--edge', palette[card.color][0]);
    element.style.setProperty('--tint', palette[card.color][1]);
    element.innerHTML = '<span class="back" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M81 74C62 93 21 86 15 55C9 24 41 4 68 17C92 28 91 62 67 70C46 78 29 59 38 43C45 31 64 34 64 47C64 57 51 59 51 50M16 58L36 53M23 72L40 62M39 82L48 70M61 84L60 72M81 74L70 68M15 40L37 46M24 24L42 38M41 15L49 35M60 14L57 36M77 24L63 41M85 43L65 47M81 58L64 52"/></svg></span><canvas width="360" height="270" aria-hidden="true"></canvas>';
    element.onclick = () => flip(card);
    conceal(card);
    paintCard(card);
    return card;
  });
  board.replaceChildren(...cards.map(card => card.element));
  layout();
  updateStatus();
}

function celebrate(card) {
  locked = true;
  hint.disabled = true;
  toggle.disabled = true;
  trail.children[matched-1].className='earned';
  prize.querySelector('strong').textContent=card.animal.name;
  illustrate(prize.querySelector('canvas'),card.animal,'same');
  prize.hidden=false;
  pending=setTimeout(()=>{
    prize.hidden=true;
    toggle.disabled=false;
    if(matched===pairCount) ClearEffect.show(start);
    else { locked=false; hint.disabled=false; }
  },1250);
}

function flip(card) {
  if (locked || card.open || card.matched) return;
  card.open = true;
  card.element.classList.add('revealed');
  card.element.setAttribute('aria-label', card.animal.name + ({same:'',face:'の かお',shadow:'の かげ'}[card.kind]));
  card.element.setAttribute('aria-pressed', 'true');
  if (!first) {
    first = card;
    return;
  }
  const previous = first;
  first = null;
  if (previous.animal.id === card.animal.id) {
    for (const match of [previous, card]) {
      match.matched = true;
      match.element.classList.add('matched');
      match.element.setAttribute('aria-label', match.animal.name + ' そろった！');
    }
    matched++;
    updateStatus();
    celebrate(card);
    return;
  }
  locked = true;
  hint.disabled = true;
  pending = setTimeout(() => {
    conceal(previous);
    conceal(card);
    locked = false;
    hint.disabled = false;
  }, [1500,1100,900][level]);
}

hint.onclick = () => {
  if (locked) return;
  locked = true;
  hint.disabled=true;
  const hidden = cards.filter(c=>!c.open);
  hidden.forEach(c=>c.element.classList.add('revealed'));
  pending=setTimeout(()=>{
    hidden.forEach(conceal);
    hint.disabled=false;
    locked=false;
  },[3200,2400,1800][level]);
};

function preview(value){
  draft=value;
  modes.forEach(b=>b.setAttribute('aria-pressed',String(b.value===draft)));
  settings.querySelectorAll('canvas').forEach((canvas,i)=>illustrate(canvas,Dinos.species[0],i?draft:'same'));
}
modes.forEach(b=>b.onclick=()=>preview(b.value));
toggle.onclick = () => {
  select.value=String(pairCount);
  preview(mode);
  settings.showModal();
  toggle.setAttribute('aria-expanded','true');
};
settings.onclose=()=>toggle.setAttribute('aria-expanded','false');
document.querySelector('#apply').onclick = () => {
  pairCount = Number(select.value);
  try { localStorage.setItem('dino-memory-pairs' + (level === 1 ? '' : level), String(pairCount)); } catch {}
  mode=draft;
  try { localStorage.setItem('memory-mode',mode); } catch {}
  settings.close();
  toggle.setAttribute('aria-expanded', 'false');
  start();
  board.querySelector('button')?.focus({ preventScroll: true });
};
addEventListener('resize', layout);
new ResizeObserver(layout).observe(board);
start();
Dinos.ready.then(() => cards.forEach(paintCard));
