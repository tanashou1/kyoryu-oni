'use strict';

const field = document.querySelector('#field');
const canvas = document.querySelector('#jurassic');
const ctx = canvas.getContext('2d');
const spots = document.querySelector('#spots');
const feedback = document.querySelector('#feedback');
const progress = document.querySelector('#progress');
const ripple = document.querySelector('#ripple');
const peek = document.querySelector('#peek');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const roundCount = [2,3,5][level];
const album = document.querySelector('#album');
const openBook = document.querySelector('#book');
const nameTag = document.querySelector('#name-tag');
let collected = new Set();
try {
  const ids = JSON.parse(localStorage.getItem('dino-album'));
  if (Array.isArray(ids)) collected = new Set(Dinos.species.filter(s=>ids.includes(s.id)).map(s=>s.id));
} catch {}
function updateBook() {
  openBook.textContent = '📖 ずかん ' + collected.size + ' / ' + Dinos.species.length;
}
function renderBook(){
  const list = album.querySelector('div');
  list.replaceChildren();
  for(const animal of Dinos.species){
    const figure = document.createElement('figure');
    const card = document.createElement('canvas');
    card.width=270;
    card.height=200;
    const pen=card.getContext('2d');
    Dinos.draw(pen,135,184,1,animal);
    const caption=document.createElement('figcaption');
    if(collected.has(animal.id)) caption.textContent=animal.name;
    else {
      pen.globalCompositeOperation='source-in';
      pen.fillStyle='#b3ccc2';
      pen.fillRect(0,0,270,200);
      caption.textContent='？';
    }
    figure.append(card,caption);
    list.append(figure);
  }
}
updateBook();
openBook.onclick=()=>{
  clearTimeout(hintTimer);
  renderBook();
  album.showModal();
};
album.onclose=()=>{ if(!found && peek.hidden) scheduleHint(); };
function scheduleHint(){
  clearTimeout(hintTimer);
  if(!album.open) hintTimer=setTimeout(showHint,[3000,8000,14000][level]);
}

let itinerary=[];
let previousScene;
let previousAnimal;
let seaVisits=0;
function nextTarget(){
  if(!itinerary.length){
    itinerary=shuffled(Jurassic.scenes);
    if(itinerary[0]===previousScene) itinerary.push(itinerary.shift());
  }
  const scene=itinerary.shift();
  previousScene=scene;
  const coast=scene===Jurassic.scenes[2];
  const swim=coast && seaVisits++%3!==2;
  const options=scene.spots.filter(s=>!!s.water===swim);
  const spot=shuffled(options.filter(s=>scene.spots.indexOf(s)!==lastSpot))[0];
  lastSpot=scene.spots.indexOf(spot);
  const pool=Dinos.species.filter(s=>s!==previousAnimal && ['mosa','purus'].includes(s.id)===swim);
  const unseen=pool.filter(s=>!collected.has(s.id));
  const species=shuffled(unseen.length?unseen:pool)[0];
  previousAnimal=species;
  return {scene,spot,species};
}
let target;
let completed;
let misses;
let found;
let reveal = 0;
let nextTimer;
let rippleTimer;
let lastSpot;
let animation;
let hintTimer;

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const buttons = Jurassic.spots.map((_, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hide-spot';
  button.onclick = event => {
    if (found) return;
    if (target.spot === target.scene.spots[i]) discover(event.detail === 0);
    else miss(event);
  };
  button.dataset.spot = i;
  spots.append(button);
  return button;
});

for (const _ of Array.from({ length: roundCount })) {
  progress.append(document.createElement('span'));
}

function centerOfTarget() {
  const { x, y, size } = Jurassic.animalPosition(target.spot, target.species);
  const nose = Dinos.mouth(target.species);
  return {
    x: target.spot.x * Jurassic.width + x + nose.x * size * .86,
    y: target.spot.y * worldHeight() + y + nose.y * size - 5
  };
}

function worldHeight() {
  return canvas.clientHeight * Jurassic.width / canvas.clientWidth;
}

function position(element, x, y) {
  element.style.left = `${x / Jurassic.width * 100}%`;
  element.style.top = `${y / worldHeight() * 100}%`;
}

function draw() {
  if (!target || !canvas.clientWidth || !canvas.clientHeight) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(canvas.clientWidth * dpr);
  const pixelHeight = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const scale = pixelWidth / Jurassic.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  Jurassic.paint(ctx, worldHeight(), target, reveal);
}

function layout() {
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  const height = worldHeight();
  buttons.forEach((button, i) => {
    const spot = target.scene.spots[i];
    const {x,y,size}=Jurassic.animalPosition(spot,target.species);
    const bodyHeight=Dinos.height(target.species)*size;
    position(button, spot.x*Jurassic.width+x,spot.y*height+y-bodyHeight/2);
    button.style.width='29%';
    button.style.height=Math.max(48,(bodyHeight+30)*canvas.clientHeight/height)+'px';
  });
  if (target && !peek.hidden) {
    const point = centerOfTarget();
    position(peek, point.x, point.y);
  }
  draw();
}

function updateProgress() {
  [...progress.children].forEach((dot, i) => dot.classList.toggle('done', i < completed));
  progress.setAttribute('aria-label', `${roundCount}ひきのうち ${completed}ひき`);
}

function beginRound() {
  found = false;
  reveal = 0;
  misses = 0;
  peek.hidden = true;
  ripple.hidden = true;
  nameTag.hidden=true;
  openBook.disabled=false;
  target=nextTarget();
  field.setAttribute('aria-label',target.scene.name+'の かくれんぼ');
  const {spot}=target;
  buttons.forEach((button, i) => {
    const location = target.scene.spots[i];
    const correct = location === spot;
    button.style.zIndex = correct ? '2' : '1';
    button.setAttribute('aria-label', location.name + (correct ? '。きょうりゅうが すこし みえるよ' : ''));
  });
  feedback.textContent = 'かくれた きょうりゅうは どこかな？';
  clearTimeout(hintTimer);
  scheduleHint();
  layout();
}

function start() {
  ClearEffect.hide();
  clearTimeout(nextTimer);
  cancelAnimationFrame(animation);
  completed = 0;
  updateProgress();
  beginRound();
}

function showHint() {
  if (found) return;
  const point = centerOfTarget();
  position(peek, point.x, point.y);
  peek.hidden = false;
  if(!reduceMotion.matches){
    peek.animate([
      {transform:'translate(-50%,-50%) scale(1.7)'},
      {transform:'translate(-50%,-50%) scale(1)'}
    ],{duration:650,iterations:2,easing:'ease-out'});
  }
}

function showRipple(x, y, correct = false) {
  clearTimeout(rippleTimer);
  ripple.hidden = true;
  ripple.classList.toggle('correct', correct);
  position(ripple, x, y);
  ripple.getBoundingClientRect();
  ripple.hidden = false;
  rippleTimer = setTimeout(() => { ripple.hidden = true; }, correct ? 690 : 475);
}

function miss(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Jurassic.width / rect.width;
  if (event.detail) showRipple((event.clientX - rect.left) * scale, (event.clientY - rect.top) * scale);
  feedback.textContent = 'まだ かくれてるよ';
  misses++;
  if (misses >= [1,2,4][level]) showHint();
}

function discover(keyboard) {
  found = true;
  clearTimeout(hintTimer);
  peek.hidden = true;
  openBook.disabled=true;
  const fresh=!collected.has(target.species.id);
  collected.add(target.species.id);
  try { localStorage.setItem('dino-album',JSON.stringify([...collected])); } catch {}
  updateBook();
  nameTag.textContent=(fresh?'⭐ ':'')+target.species.name;
  nameTag.hidden=false;
  completed++;
  updateProgress();
  feedback.textContent = target.species.name + '、みつけた！';
  const point = centerOfTarget();
  showRipple(point.x, point.y, true);
  const started = performance.now();
  function animate(now) {
    reveal = reduceMotion.matches ? 1 : Math.max(.01, Math.min(1, (now - started) / 440));
    draw();
    if (reveal < 1) animation = requestAnimationFrame(animate);
  }
  animation = requestAnimationFrame(animate);
  nextTimer = setTimeout(() => {
    if (completed === roundCount) ClearEffect.show(start);
    else {
      beginRound();
      if (keyboard) buttons[0].focus({ preventScroll: true });
    }
  }, 1550);
}

field.addEventListener('click', event => {
  if (!found && !event.target.closest('.hide-spot')) miss(event);
});
new ResizeObserver(layout).observe(field);
start();
Dinos.ready.then(()=>{draw(); if(album.open) renderBook();});
