// After the Last Exam. One audio clock for the four orchestral cues, Foley and narration.
let ctx, bus, master, scoreBus, current, voice, source, speech, pending = 0;
const tracks = new Map();
function note(key,when,vol,decay,soft=.024){
 if(!ctx||!key||!master)return;
 const start=ctx.currentTime+when;
 for(const [partial,level,life] of [[1,1,1],[2,.16,.62],[3.01,.064,.29]]){
  const wave=ctx.createOscillator(),env=ctx.createGain();
  wave.frequency.value=440*2**((key-69)/12)*partial;
  env.gain.setValueAtTime(0,start);
  env.gain.linearRampToValueAtTime(vol*level,start+soft);
  env.gain.exponentialRampToValueAtTime(.00001,start+decay*life);
  wave.connect(env).connect(bus);wave.start(start);wave.stop(start+decay*life+.08);
 }
}
export async function prepareAudio(uri, score) {
 const Audio = window.AudioContext || window.webkitAudioContext;
 if (!Audio) return false;
 ctx = new Audio();
 master = ctx.createGain();
 master.connect(ctx.destination);
 scoreBus = ctx.createGain();
 scoreBus.gain.value = .78;
 scoreBus.connect(master);
 bus = ctx.createGain();
 bus.gain.value = .31;
 const dry = ctx.createBiquadFilter();
 dry.frequency.value = 3100;
 bus.connect(dry).connect(master);
 const echo = ctx.createDelay();
 echo.delayTime.value = .32;
 const gain = ctx.createGain();
 gain.gain.value = .16;
 dry.connect(echo).connect(gain);
 gain.connect(echo);
 gain.connect(master);
 await ctx.suspend();
 const decode = data => {
  const raw = atob(data.split(',')[1]), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
  return ctx.decodeAudioData(bytes.buffer);
 };
 // Decode separately so a damaged cue cannot disable the voice track.
 await Promise.allSettled([
  decode(uri).then(buffer => voice = buffer),
  ...Object.entries(score).map(async ([id, data]) => tracks.set(id, await decode(data)))
 ]);
 return !!voice || tracks.size > 0;
}

export function cue(phase) {
 if (!ctx) return;
 const id = ({
  start: null, book: 'book', intro: 'memories', land: 'book', give: 'bloom', end: 'letter'
 })[phase];
 if (id === undefined || current?.id === id) return;
 const t = ctx.currentTime, fade = id ? 1.36 : .36;
 if (current) {
  const {node, level} = current;
  const gain = level.gain, volume = gain.value;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(volume, t);
  gain.linearRampToValueAtTime(0, t + fade);
  node.stop(t + fade + .03);
  current = null;
 }
 if (!id || !tracks.has(id)) return;
 const node = ctx.createBufferSource(), level = ctx.createGain();
 node.buffer = tracks.get(id);
 node.loop = true;
 level.gain.setValueAtTime(0, t);
 level.gain.linearRampToValueAtTime(1, t + (phase === 'book' ? .62 : fade));
 node.connect(level).connect(scoreBus);
 node.start(t);
 current = {node, level, id};
}
export function play(on, audible) {
 if (!ctx) return;
 master.gain.setTargetAtTime(audible ? 1 : 0, ctx.currentTime, .016);
 if (on) ctx.resume().catch(()=>{});
 else ctx.suspend();
}
export function quiet(low) {
 if (scoreBus) scoreBus.gain.setTargetAtTime(low ? .155 : .78, ctx.currentTime, low ? .115 : .55);
}
export function silence(){
 if(source){source.stop();source.disconnect();source=null}
}
export function speak(from,to){
 silence();if(!voice)return false;
 source=ctx.createBufferSource();source.buffer=voice;
 const fade=ctx.createGain(),start=ctx.currentTime+.03;
 fade.gain.setValueAtTime(0,start);fade.gain.linearRampToValueAtTime(.94,start+.025);
 fade.gain.setValueAtTime(.94,start+to-from-.028);
 fade.gain.linearRampToValueAtTime(0,start+to-from);
 source.connect(fade).connect(master);source.start(start,from,to-from);
 speech=start-from;pending=to;
 return true;
}
export function voiceTime(fallback){
 return source&&ctx.state==='running'?Math.min(pending,ctx.currentTime-speech):fallback
}
export function chime(notes){
 if(!ctx||ctx.state!=='running')return;
 notes.forEach((key,i)=>note(key,.128*i,.046,2.55));
}
export function rustle(seconds=.6,low=770,peak=.11){
 if(!ctx||ctx.state!=='running')return;
 const frame=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate),noise=frame.getChannelData(0);
 for(let i=0;i<noise.length;i++)noise[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/noise.length)**2;
 const paper=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
 filter.type='bandpass';filter.frequency.setValueAtTime(low*2,ctx.currentTime);
 filter.frequency.exponentialRampToValueAtTime(low*.6,ctx.currentTime+seconds);
 amp.gain.value=peak;paper.buffer=frame;paper.connect(filter).connect(amp).connect(master);paper.start();
}
