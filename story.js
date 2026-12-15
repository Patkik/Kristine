import gsap from 'gsap';
import {magicLetter} from './letter.js';
import {createScene} from './flowers.js';
import {nightSky} from './sky.js';
import {play, cue, chime, speak, silence, quiet, prepareAudio, voiceTime, rustle} from './lullaby.js';

const $ = s => document.querySelector(s), icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const main = $('main'), copy = $('#copy'), note = $('#note'), go = $('#go'), no = $('#no'), rabbit = $('#rabbit'), action = $('#action'), book = $('#bookBox'), gallery = $('#gallery'), photo = $('#photo'), stage = $('#stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, small = () => innerWidth / innerHeight <= 1.02;
const assets = MEMORY_ASSETS, stills = FALLBACKS, sky = nightSky($('#air'));
const state = {phase: 'start', age: 0, time: 0, travel: 0, film: -1, panX: 0, panY: 0, turn: 0, tilt: 0, step: 0, pick: -1, pulse: 0};
let draw, started = false, sound = true, paused = false, ready = false, card = 0, auto = false, drag, px = 0, py = 0, slow = 0, last = 0, lastFrame = 0, lastStill = '', lineTime = 0, seen = new Set(), actId = 0, pickedAt = -10, toast = 0, waiting = 0, clicks = 0, biting = false;
let queued = false, clickTime = 0, turnAt = 0, activeCue = '', filmShot = -1, phaseId = 0;

const smooth = n => { n = Math.max(0, Math.min(1, n)); return n * n * (3 - 2 * n); };
const on = (s, visible) => $(s).toggleAttribute('hidden', !visible);
const hide = () => ['#copy', '#bookBox', '#skyText', '#gallery', '#action', '#hint', '#skip', 'footer', '#listen', '#wish'].forEach(s => on(s, false));

function animate(el, frames, duration, extra = {}) {
 if (reduced) return;
 return el.animate(frames, {duration, easing: 'cubic-bezier(.24,.68,.21,1)', ...extra});
}
function fadeIn(el, duration = 910) {
 if (reduced) return;
 gsap.killTweensOf(el);
 gsap.fromTo(el, {opacity: 0, y: 15}, {opacity: 1, y: 0, duration: duration / 1000, ease: 'power3.out', clearProps: 'transform'});
}
function flare(duration = 1160, power = .91) {
 animate($('#fade'), [{opacity: power}, {opacity: 0}], duration);
}
function controls() {
 const button = (selector, label, id) => { const e = $(selector); e.title = label; e.setAttribute('aria-label', label); e.innerHTML = icon(id); };
 button('#music', sound ? 'Mute sound' : 'Enable sound', sound ? 'sound' : 'mute');
 button('#hold', paused ? 'Resume' : 'Pause', paused ? 'play' : 'pause');
 main.classList.toggle('paused', paused);
 $('#music').setAttribute('aria-pressed', String(sound));
 const stopped = paused || document.hidden;
 main.getAnimations({subtree: true}).forEach(a => {
  if (stopped && a.playState === 'running') a.pause();
  else if (!stopped && a.playState === 'paused') a.play();
 });
 gsap.globalTimeline.paused(stopped);
 if (started) play(!stopped, sound);
}
function prompt(text, arrow = false) {
 action.innerHTML = text + (arrow ? icon('next') : '');
 action.hidden = false;
 if (arrow) action.querySelector('svg').style.rotate = '-90deg';
 if (!reduced) gsap.fromTo(action, {opacity: 0, y: 16, scale: 0.96}, {opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'power3.out', clearProps: 'transform'});
}
function textScene(title, sub = '') {
 on('#skyText', true);
 $('#skyLine').textContent = title;
 $('#sub').textContent = sub;
 fadeIn($('#skyText'), 1280);
}
function words(el, parts) {
 el.replaceChildren();
 const letters = [];
 for (const row of parts) {
  const p = document.createElement('p');
  el.append(p);
  for (const [text, start, end] of row) {
   const w = document.createElement('span');
   w.className = 'word';
   p.append(w, ' ');
   [...text].forEach((letter, j) => {
    const e = document.createElement('i');
    e.textContent = letter;
    w.append(e);
    letters.push([e, start + (end - start) * j / text.length]);
   });
  }
 }
 return time => letters.forEach(([e, start]) => {
  const name = time < start ? '' : time < start + .43 ? 'lit' : 'set';
  if (e.className !== name) e.className = name;
 });
}

const dedication = [
 ['Tine, you did it.', 4.4, 6.5],
 ['I saw how hard you worked for this.', 7.1, 11.4],
 ['I know you’re still waiting for the results.', 12.1, 16.3],
 ['But I can already tell you I’m proud of you.', 16.8, 20.65]
].map(([s, a, b]) => { let k = 0; return s.split(' ').map(w => { const start = a + k * (b - a) / s.length; k += w.length + 1; return [w, start, a + (k - 1) * (b - a) / s.length]; }); });

const speechData = [
 [['You', 1, 1.17], ['finally', 1.17, 1.46], ['did', 1.47, 1.63], ['it,', 1.64, 1.78], ['Tine.', 1.86, 2.23]],
 [['Now', 2.63, 2.87], ['that', 2.88, 3.05], ['your', 3.05, 3.23], ['last', 3.23, 3.51], ['exam', 3.51, 3.95], ['is', 3.97, 4.12], ['over,', 4.12, 4.58]],
 [['tonight', 5.18, 5.94], ['you', 6.43, 6.61], ['can', 6.62, 6.88], ['close', 6.92, 7.35], ['the', 7.36, 7.54], ['books…', 7.54, 8.05]]
];

const ink = words($('#writing'), dedication);
const speech = words($('#voice'), speechData);
let afterWords;

function pagePose(a) {
 const phone = small(), t = state.phase;
 const unfolding = t === 'book' ? smooth((a - 1.1) / 1.95) : 1, closing = t === 'close' ? smooth(a / 1.66) : t === 'up' ? 1 : 0;
 const opening = unfolding * (1 - closing);
 const arrival = t === 'book' ? smooth(a / 1.26) : 1;
 const off = t === 'close' ? smooth((a - 1.56) / 1.5) : 0;
 const volume = $('#volume');
 volume.style.transform = 'translate3d(' + (phone ? 0 : -25 * (1 - opening)) + '%,' + ((1 - arrival) * 42 + off * 125) + '%,0) rotateX(' + ((1 - arrival) * 48 + off * 58) + 'deg) rotateZ(' + ((1 - arrival) * -13 + off * 12) + 'deg) scale(' + (.69 + .31 * arrival) + ')';
 $('#cover').style.transform = 'rotateY(' + (-180 * opening) + 'deg)';
 $('.art').style.transform = phone ? 'rotateY(' + (-176 * smooth(((t === 'book' ? a : 9) - 5.35) / 1.94)) + 'deg)' : 'rotateY(' + (-180 * (1 - opening)) + 'deg)';
 $('.art').style.opacity = phone ? (t === 'book' && a < 7.4 ? 1 : 0) : opening;
 book.style.opacity = arrival * (1 - off);
 const turn = t === 'book' ? smooth((a - 24.93) / 1.43) : 1;
 const leaf = $('.leafTurn');
 leaf.style.opacity = turn > 0 && turn < 1 ? Math.sin(turn * Math.PI) ** .42 : 0;
 leaf.style.transform = 'rotateY(' + (-179 * turn) + 'deg)';
 on('#writing', turn < .28); on('#voice', turn >= .28);
 if (t === 'book') ink(a - 3);
}

const cards = [
 [3, 'November 4', 'Two takes', 'I like these two side by side. A little pause in the middle of a busy month.', 'Two portraits of Tine in glasses', .35, .3, .69],
 [4, 'November 6', 'Campus lights', 'The lights outside, the crowd inside. I’d forgotten how packed it was that night.', 'Tine, the lights outside and the crowd inside', .53, .5, .76],
 [0, 'November 23', 'Side by side', 'There we are, right by the river. I’m glad we still found time for a game.', 'Two teammates beside each other in the river', .49, .49, .437],
 [1, 'November 27 · Morning', 'Twenty seconds in', 'I checked the timer. We’d barely started and I’d already taken a screenshot.', 'Playing together at the start of the match', .5, .48, .46],
 [2, 'November 27 · Evening', 'One more game?', 'Same spot, later that day. Thanks for those games, Tine. They made a busy week a little easier.', 'The pair again during an evening game', .5, .50, .48]
];

function setCard(i, dir = 1) {
 card = i; turnAt = state.age;
 const [id, date, title, text, alt] = cards[i], img = $('#window img');
 $('#picture').style.transform = ''; gallery.dataset.frame = i; img.src = assets.images[i]; img.alt = alt;
 $('#stamp').textContent = date; $('#label').textContent = 'Memory  ' + (i + 1) + '  /  5';
 $('#comment h2').textContent = title; $('#comment p').textContent = text;
 $('#thread').textContent = auto ? 'Pause cards' : 'Play all';
 $('#previous').disabled = i === 0; $('#previous').style.opacity = i === 0 ? .4 : 1;
 document.querySelectorAll('#dots span').forEach((d, idx) => d.classList.toggle('on', idx === i));
 if (!reduced) {
  gsap.killTweensOf(photo);
  gsap.fromTo(photo,
   {x: dir * 34 + 'vw', rotationY: dir * 45, rotationZ: 8, scale: 0.72, opacity: 0},
   {x: 0, rotationY: 0, rotationZ: 0, scale: 1, opacity: 1, duration: .92, ease: 'power3.out', clearProps: 'transform,opacity'}
  );
 }
 fadeIn($('#comment'), 1020);
 if (i || dir < 0) { rustle(.51); chime([[74,78], [76,81], [78,83], [69,76], [71,78]][i]); }
 panCard(0);
}

function panCard(age) {
 const [id, , , , , y, x, target] = cards[card], img = $('#window img');
 const s = reduced ? 0 : smooth(age / 8);
 if (id === 3 || id === 4) {
  img.style.objectPosition = id === 3 ? '50% 48.7%' : '50% 47.3%';
  img.style.transformOrigin = id === 3 ? (12 + 76 * s) + '% 52%' : (19 + 64 * s) + '% ' + (20 + 60 * s) + '%';
  img.style.transform = 'scale(' + (id === 3 ? 1.045 + .168 * Math.sin(s * Math.PI) : 1.015 + .17 * Math.sin(s * Math.PI)) + ')';
 } else {
  img.style.objectPosition = (100 * (x + (target - x) * s)) + '% ' + (100 * y) + '%';
  img.style.transform = 'scale(' + (1.04 + .34 * s) + ')';
  img.style.transformOrigin = '50% 48%';
 }
 if (!reduced && state.phase === 'cards') {
  $('#picture').style.transform = `perspective(1200px) rotate(-4deg) rotateY(${(state.panX * 5).toFixed(2)}deg) rotateX(${(-state.panY * 3.5).toFixed(2)}deg)`;
 }
}

function nextCard(dir) {
 if (state.phase !== 'cards') return;
 if (card + dir < 0) return;
 if (card + dir === 5) { show('reach'); return; }
 setCard(card + dir, dir);
}

function show(phase) {
 if (state.phase === 'end') letter.discard();
 phaseId++; state.phase = phase; state.age = 0; state.film = -1; state.step = 0; filmShot = -1;
 state.turn = state.tilt = 0; state.pick = -1; state.pulse = 0; activeCue = '';
 paused = false; drag = null; waiting = 0; px = py = 0; biting = false;
 main.dataset.mode = phase; main.classList.remove('cinema');
 hide(); on('#hold', phase !== 'start' && phase !== 'end'); on('#home', phase !== 'start');
 main.querySelectorAll('section,button,#volume,#photo,#comment,#fade,#rabbit,#mouth,#cookie').forEach(el => {
  gsap.killTweensOf(el);
  el.getAnimations().forEach(a => { if (!a.animationName) a.cancel(); });
 });
 if (phase !== 'up') silence();
 cue(phase);
 quiet(phase === 'speech' || phase === 'up');
 if (['start', 'ask', 'end'].includes(phase)) {
  const start = phase === 'start', ask = phase === 'ask';
  copy.hidden = false; copy.className = start ? 'opening' : ask ? 'question' : 'end';
  $('#flourish').toggleAttribute('hidden', !start);
  $('h1').innerHTML = start ? 'For Tine' : ask ? 'Would you like <br>some <em>flowers?</em>' : 'You did it, <em>Tine!</em>';
  $('#caption').textContent = start ? 'A little celebration from PJ' : 'I left a note in each blue lily.';
  on('#caption', !ask); on('#byline', !start); $('#byline').textContent = 'From PJ';
  go.innerHTML = icon(start ? 'gift' : ask ? 'petals' : 'mail') + (start ? 'Open your gift' : ask ? 'Yes, please' : 'Read my letter');
  queued = false; clicks = 0; no.dataset.bites = 0; no.hidden = !ask; $('#cookie').style.cssText = ''; rabbit.setAttribute('hidden', '');
  $('#joke').hidden = true; on('#again', phase === 'end'); on('#hint', phase === 'end');
  if (phase === 'end') {
   state.film = 11;
   letter.prepare();
  }
  fadeIn(copy);
  if (!reduced && start) {
   gsap.fromTo('#flourish', {opacity: 0, scale: 0.88}, {opacity: 1, scale: 1, duration: 1.15, ease: 'power3.out', clearProps: 'transform'});
  }
 } else if (phase === 'book') {
  flare(1220, .65); on('#bookBox', true); rustle(1.6, 650); chime([62, 69, 78]);
 } else if (phase === 'speech') {
  book.hidden = false; lineTime = .89; speech(lineTime); speak(.89, 8.13);
 } else if (phase === 'close') {
  book.hidden = false; rustle(1.56, 530, .18); chime([71, 78]);
 } else if (phase === 'up') {
  on('#skyText', true); $('#sub').textContent = '';
  afterWords = words($('#skyLine'), [[['and', 8.17, 8.46], ['look', 8.47, 8.78], ['up', 8.79, 9.15]], [['in', 9.28, 9.53], ['the', 9.56, 9.89], ['sky.', 10.15, 10.68]]]);
  speak(8.13, 11.25);
 } else if (phase === 'intro') {
  textScene('A few moments from November', 'I saved these along the way. Remember them?');
  chime([66, 69, 74, 78, 81]); rustle(1.34, 410);
 } else if (phase === 'cards') {
  gallery.hidden = false; gallery.classList.remove('fly'); on('footer', true); auto = false; setCard(0);
 } else if (phase === 'reach') {
  gallery.hidden = false; photo.style.cssText = ''; gallery.classList.add('fly'); rustle(2.3, 510, .19);
 } else if (phase === 'return') {
  gallery.hidden = false; rustle(1.7, 390, .2); chime([69, 74, 78, 81, 85]);
 } else if (phase === 'land') {
  flare(2100); chime([62, 69, 74, 78]); textScene('Hey, Tine.', 'It’s me, PJ.'); $('#skyText').classList.add('arrival');
 } else if (phase === 'give' || phase === 'bloom') {
  main.classList.add('cinema'); on('#skip', true);
  if (phase === 'give') chime([62, 69, 76]); else flare(1250);
 }
 if (phase !== 'land') $('#skyText').classList.remove('arrival');
 controls(); render(true);
}

function update() {
 const {phase, age: a} = state;
 if (phase === 'book') {
  if (!activeCue && a > 5.36) { activeCue = 'open'; rustle(1.26); }
  if (activeCue === 'open' && a > 24.85) { activeCue = 'turn'; rustle(1.16); chime([74, 81]); }
  if (a >= 26.65) return show('speech');
 }
 if (phase === 'speech') {
  lineTime = voiceTime(.89 + a);
  speech(lineTime);
  if (lineTime >= 8.125 && action.hidden) { prompt('Close the book'); on('#listen', true); }
 }
 if (phase === 'close' && a >= 3.06) return show('up');
 if (phase === 'up') {
  const s = voiceTime(8.13 + a); afterWords(s);
  if (s > 11.08 && action.hidden) { quiet(false); prompt('Swipe up', true); }
 }
 if (phase === 'intro' && a > 5.6) return show('cards');
 if (phase === 'cards') {
  if (auto && a - turnAt > 8.6) return nextCard(1);
  panCard(a - turnAt);
 }
 if (phase === 'reach') {
  if ((reduced || a > 3.76) && action.hidden) prompt('Reach for it');
  const k = reduced ? 1 : smooth(a / 3.82);
  $('#picture').style.transform = 'translate3d(' + (-11 * Math.sin(k * 3.14)) + 'vw,' + (-7 * k) + 'vh,' + (-300 * k) + 'px) rotateZ(' + (-4 + 11 * k) + 'deg) rotateY(' + (42 * Math.sin(Math.PI * k)) + 'deg) scale(' + (1 - .34 * k) + ')';
 }
 if (phase === 'return') {
  const k = smooth(a / 1.96);
  $('#picture').style.transform = 'translateY(' + (-7 + 10 * k) + 'vh) rotate(' + (7 - 14 * k) + 'deg) scale(' + (.58 + 2.8 * k) + ')';
  gallery.style.opacity = 1 - k; $('#fade').style.opacity = k;
  if (a > 1.96) { gallery.style.opacity = 1; $('#fade').style.opacity = 0; return show('land'); }
 }
 if (phase === 'land') {
  $('#skyText').style.opacity = 1 - smooth((a - 4.9) / 2.1);
  if (a > 7.75) { $('#skyText').style.opacity = ''; return show('ask'); }
 }
 if (phase === 'give') {
  const shot = a < 2.8 ? 0 : a < 7.9 ? 1 : a < 10.76 ? 2 : 3;
  if (filmShot !== shot) {
   filmShot = shot; if (shot) chime([[62], [69, 74, 78, 81], [74, 78, 81, 85], [62, 69, 74, 78, 81, 86]][shot]);
   if (shot === 1 || shot === 3) rustle(2.65, 350, .12);
  }
  $('#fade').style.opacity = .85 * smooth((a - 13.7) / 1.55);
  if (a > 15.32) { $('#fade').style.opacity = 0; return show('bloom'); }
 }
 if (phase === 'bloom') {
  state.film = a * .73;
  const r = state.film, shot = r < 2.95 ? 0 : r < 5.75 ? 1 : r < 8.1 ? 2 : 3;
  if (filmShot !== shot) {
   filmShot = shot; chime([[74, 81, 85], [71, 78, 83], [67, 74, 78], [62, 69, 74, 78, 81, 86]][shot]);
  }
  $('#fade').style.opacity = reduced ? 0 : .51 * (1 - smooth(Math.abs(r - 2.95) / .4)) + .45 * (1 - smooth(Math.abs(r - 5.75) / .46));
  main.classList.toggle('cinema', r < 8.5);
  if (r > 10.25) return show('end');
 }
 if (phase === 'end') {
  state.film = 11 + a;
  state.pulse = Math.sin(Math.PI * Math.min(1, (state.time - pickedAt) / 1.43));
  if (!drag) { state.turn *= .957; state.tilt *= .957; }
  if (a > toast) on('#wish', false);
 }
 if (phase === 'ask' && biting) chew();
}

function showStill() {
 const {phase: p, film: r, age: a} = state;
 const key = small() ? 'portrait' : 'wide';
 let data = stills[key][r < 0 ? 0 : r < 2.95 ? 1 : r < 5.75 ? 2 : r < 7.6 ? 3 : 4];
 if (['ask', 'give', 'reach', 'return', 'land'].includes(p)) {
  const idx = p === 'ask' ? 0 : p === 'land' ? a < 5 ? 1 : 0 : p === 'give' ? a < 3 ? 1 : a < 8 ? 2 : a < 12 ? 3 : 5 : 4;
  data = assets.views[key][idx];
 }
 stage.hidden = true;
 // The book and sky sequences already have their own backdrop.
 const visible = !['book', 'speech', 'close', 'up', 'intro', 'cards'].includes(p);
 on('#still', visible);
 if (visible && data !== lastStill) {
  lastStill = data;
  $('#still').src = data;
  fadeIn($('#still'), 420);
 }
}

function render(force = false) {
 const {time, phase: p, age: a, panX, panY} = state;
 const skyward = p === 'up' ? smooth(a / 3.4) : ['intro', 'cards', 'reach', 'return'].includes(p) ? 1 : 0;
 state.step = p === 'up' ? 1 : 0;
 state.travel = p === 'intro' ? 2 : p === 'up' ? 1 : 0;
 $('#lake').style.transform = 'translate(' + (-panX * 8) + 'px,' + (-panY * 6 + skyward * innerHeight * .19) + 'px) scale(' + (1 + skyward * .61) + ')';

 if (draw) {
  stage.style.opacity = 1;
  if (['book', 'speech', 'close'].includes(p)) pagePose(reduced && p === 'close' ? 3.1 : a);
  if (force || time - lastFrame > .028) {
   lastFrame = time;
   draw({
    ...state,
    phase: p === 'return' ? 'reach' : p,
    age: p === 'return' ? 4 + a : a,
    time: reduced ? 2 : time,
    dedication,
    speech: speechData,
    speechLineTime: lineTime
   });
  }
 } else {
  if (['book', 'speech', 'close'].includes(p)) pagePose(reduced && p === 'close' ? 3.1 : a);
  showStill();
 }
 sky({...state, reduced, time: reduced ? 1 : time});
}

function frame(now) {
 requestAnimationFrame(frame);
 if (!ready || paused || document.hidden || note.open) { last = now; return; }
 if (now - last < 31) return;
 const dt = Math.min(.36, (now - last) / 1000); last = now;
 if (dt > .085 && draw && ++slow === 12) draw.simplify();
 state.time += dt; state.age += dt;
 state.panX += (px - state.panX) * .078; state.panY += (py - state.panY) * .078;
 update(); render();
}

const jokes = ['I think he mistook the button for a biscuit.', 'Yep. Definitely a biscuit.', 'He’s saving the last bite.', 'So much for saving it.'];
function crumbs(x, y, count, magic = false) {
 if (reduced) return;
 for (let i = 0; i < count; i++) {
  const e = document.createElement('i'); e.className = magic ? 'spark' : 'crumb'; main.append(e);
  const dx = (Math.random() - .5) * (magic ? 270 : 97), dy = (magic ? -1 : 1) * (24 + Math.random() * (magic ? 135 : 50));
  e.style.left = x + 'px'; e.style.top = y + 'px';
  animate(e, [{opacity: 1}, {transform: 'translate(' + dx * .55 + 'px,-18px)', opacity: 1}, {transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.15)', opacity: 0}], 640 + Math.random() * 580, {easing: 'ease-out'}).onfinish = () => e.remove();
 }
}
function bite() {
 if (clicks + waiting >= 4 || paused || queued) return;
 if (biting) { waiting++; return; }
 clickTime = state.age; biting = true; clicks++; activeCue = 'down';
 rabbit.removeAttribute('hidden'); on('#joke', true);
 $('#joke').textContent = jokes[clicks - 1]; fadeIn($('#joke'), 550);
}
function chew() {
 const t = state.age - clickTime, final = clicks === 4;
 const dip = smooth(t / .52) * (1 - smooth((t - .58) / .44)), munch = Math.max(0, Math.sin((t - .5) * 17)) * (1 - smooth((t - 1.17) / .41));
 const x = (2.5 - clicks) * 16;
 rabbit.style.transform = 'translate(' + x + 'px,' + (dip * 32 + 3 * munch) + 'px) rotate(' + (x * .36 + 4 * munch) + 'deg) scale(' + (1 + .08 * munch) + ',' + (1 - .1 * munch) + ')';
 $('#mouth').style.opacity = Math.max(dip, munch);
 $('#mouth').style.transform = 'scaleY(' + (1 + .43 * dip - .8 * munch) + ')';
 if (t > .47 && activeCue === 'down') {
  activeCue = 'chew'; const edge = 100 - 23 * clicks;
  $('#cookie').style.clipPath = 'polygon(0 0,' + edge + '% 0,' + (edge - 4) + '% 13%,' + (edge + 2) + '% 26%,' + (edge - 3) + '% 44%,' + (edge + 4) + '% 60%,' + edge + '% 79%,' + (edge + 7) + '% 100%,0 100%)';
  const box = no.getBoundingClientRect(); crumbs(box.x + box.width * (edge + 7) / 100, box.y + 9, 14);
  rustle(.21, 1900, .25); chime([[81,78],[78,74],[76,71],[74,69]][clicks - 1]);
 }
 if (final && t > .68 && activeCue === 'chew') {
  activeCue = 'gulp'; $('#cookie').style.opacity = 0;
  animate(rabbit, [{scale: '1'}, {scale: '1.18 .82'}, {scale: '.92 1.13'}, {scale: '1'}, {scale: '.02', opacity: 0}], 1190);
  chime([66, 62, 81]);
 }
 if (t > (final ? 1.85 : 1.32)) {
  biting = false; no.dataset.bites = clicks;
  if (queued) { show('give'); return; }
  if (waiting) { waiting--; bite(); return; }
  if (final) {
   no.hidden = true; go.focus({preventScroll: true});
   animate(go, [{transform: 'translateX(-58px)'}, {transform: 'none'}], 500);
  }
 }
}
const wishes = [
 'I saw how much you put into this.',
 'I hope you get to sleep in tomorrow.',
 'Thanks for being my teammate.',
 'You kept going on the hard days, too.',
 'Here’s to a night with no more review notes.',
 'Let’s play again whenever you feel like it.',
 'I’m proud of you, Tine.'
];
function petal(x, y, n) {
 if (state.phase !== 'end') return;
 const pts = draw?.project() || [[.5, .27], [.32, .4], [.71, .4], [.32, .49], [.7, .49], [.5, .55], [.5, .43]].map(([a, b]) => [(small() ? a : .717 + (a - .5) * .72) * innerWidth, b * innerHeight]);
 const closest = pts.map(([a, b], i) => [Math.hypot(x - a, y - b), i]).sort((a, b) => a[0] - b[0])[0];
 if (n == null && closest[0] > Math.min(innerWidth, innerHeight) * .245) return;
 const index = n ?? closest[1]; state.pick = index; pickedAt = state.time;
 const [cx, cy] = pts[index]; crumbs(cx, cy, 30, true); chime([[62, 69], [66, 74], [69, 76], [71, 78], [74, 81], [78, 85], [81, 86]][index]);
 seen.add(index); const wish = $('#wish'); wish.textContent = wishes[index]; wish.hidden = false; toast = state.age + 4;
 fadeIn(wish, 430);
 $('#hint').textContent = seen.size === 7 ? 'All seven are yours, Tine.' : 'Tap a lily  ·  ' + seen.size + ' of 7 found';
}

function respond(ev) {
 if (!ready || paused || note.open) return;
 const p = state.phase;
 if (p === 'start') {
  const r = go.getBoundingClientRect();
  crumbs(r.left + r.width * 0.5, r.top + r.height * 0.5, 22, true);
  started = true; show('book');
 } else if (p === 'speech' && !action.hidden) show('close');
 else if (p === 'up' && !action.hidden) show('intro');
 else if (p === 'reach' && !action.hidden) {
  const r = action.getBoundingClientRect();
  crumbs(r.left + r.width * 0.5, r.top + r.height * 0.5, 20, true);
  show('return');
 } else if (p === 'ask') { if (biting) queued = true; else show('give'); }
 else if (p === 'end') letter.open();
}

function reset() {
 $('#fade').style.opacity = 0; gallery.style.opacity = 1; $('#skyText').style.opacity = 1; seen.clear();
 $('#hint').textContent = 'Tap a lily to read a note'; show('start');
}
function pause() { if (!$('#hold').hidden) { paused = !paused; controls(); } }

go.onclick = action.onclick = respond; no.onclick = bite;
$('#hold').onclick = pause; $('#home').onclick = reset;
$('#music').onclick = () => { started = true; sound = !sound; controls(); };
$('#listen').onclick = () => { if (!paused) show('speech'); };
$('#again').onclick = () => show('give');
$('#skip').onclick = () => { if (paused) return; $('#fade').style.opacity = 0; show('end'); };
$('#previous').onclick = () => { if (!paused) nextCard(-1); };
$('#forward').onclick = () => { if (!paused) nextCard(1); };
$('#thread').onclick = () => { if (paused) return; auto = !auto; turnAt = state.age; $('#thread').textContent = auto ? 'Pause cards' : 'Play all'; };
const letter = magicLetter(note, {chime, quiet, rustle, reduced});

main.onpointerdown = e => {
 if (!ready || paused || e.target.closest('button')) return;
 drag = [e.clientX, e.clientY]; main.setPointerCapture(e.pointerId);
};
main.onpointermove = e => {
 if (paused || reduced) return;
 px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
 if (!drag || state.phase !== 'end') return;
 state.turn = Math.max(-.98, Math.min(.98, (e.clientX - drag[0]) * .006));
 state.tilt = Math.max(-.48, Math.min(.48, (e.clientY - drag[1]) * .004));
};
main.onpointerup = e => {
 if (!drag) return;
 const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = null;
 if (state.phase === 'cards' && Math.abs(dx) > 36) nextCard(dx > 0 ? -1 : 1);
 else if (state.phase === 'up' && dy < -42) respond();
 else if (state.phase === 'end' && Math.hypot(dx, dy) < 10) petal(e.clientX, e.clientY);
};
main.onpointercancel = () => drag = null; main.onpointerleave = () => { px = py = 0; };
document.onkeydown = e => {
 if (note.open || !ready) return;
 if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); if (state.phase === 'start') respond(); else pause(); return; }
 if (paused) return;
 if (state.phase === 'cards' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) nextCard(e.key === 'ArrowLeft' ? -1 : 1);
 if (state.phase === 'up' && e.key === 'ArrowUp') respond();
 if (state.phase === 'end' && /^[1-7]$/.test(e.key)) petal(0, 0, +e.key - 1);
};
document.onvisibilitychange = () => { controls(); last = performance.now(); };
window.onresize = () => {
 if (!ready) return;
 if (state.phase === 'end' && !note.open) {
  letter.discard();
  letter.prepare();
 }
 requestAnimationFrame(() => render(true));
};

async function boot() {
 const bar = $('progress'), loader = $('#boot');
 $('#go').disabled = true; bar.value = 12;
 const warm = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
 $('.art img').src = assets.painting;
 const media = prepareAudio(assets.voice, assets.score).catch(() => false).then(available => {
  $('#music').hidden = !available;
 });
 const [, , , , lakeImg, paintingImg] = await Promise.all([
  document.fonts.load('32px Book'),
  document.fonts.load('32px Hand'),
  document.fonts.load('16px Sans'),
  document.fonts.load('italic 30px Book'),
  warm(assets.lake),
  warm(assets.painting),
  $('.art img').decode()
 ]);
 bar.value = 35;
 for (let i = 0; i < 5; i++) { await warm(assets.images[i]); bar.value += 7; }
 await media;
 try {
  draw = await createScene(stage, {...assets, lakeImg, paintingImg});
  main.classList.add('webgl-book', 'webgl-lake');
  bar.value = 90;
  // Keep loading to one shot. Other chapters share the same renderer and
  // can finish preparing when the viewer reaches them.
  draw(state);
  stage.addEventListener('webglcontextlost', () => {
   draw = null;
   main.classList.remove('webgl-book', 'webgl-lake');
   render(true);
  }, {once: true});
  await new Promise(requestAnimationFrame);
 } catch (err) {
  console.warn('Static camera views enabled', err); draw = null;
  main.classList.remove('webgl-book', 'webgl-lake');
  const key = small() ? 'portrait' : 'wide';
  for (const src of [...stills[key], ...assets.views[key]]) await warm(src);
 }
 ready = true; show('start'); bar.value = 100; $('#go').disabled = false;
 loader.style.opacity = 0; setTimeout(() => loader.hidden = true, 660);
 last = performance.now(); requestAnimationFrame(frame);
}
boot().catch(e => { $('#loading').textContent = 'Please reopen this file in Chrome or Safari.'; console.error(e); });
