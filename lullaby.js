// The original four-bar theme, with a gently delayed upper octave.
let ctx,bus,echo,n=0,next=0,voice,source,muted=false,master,speech,pending=0;
const chords=[[50,57,61,66],[45,52,61,64],[47,54,57,62],[43,50,59,62]];
const tune=[78,81,85,83,81,76,73,76,74,78,81,85,83,79,78,76];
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
function schedule(){
 if(!ctx||ctx.state!=='running')return;
 next=Math.max(next,ctx.currentTime);
 while(next<ctx.currentTime+.27){
  const bar=Math.floor(n/8)%4,step=n%8,beat=next-ctx.currentTime,h=chords[bar];
  if(!step)h.forEach((k,i)=>note(k,beat+i*.057,.031,3.88,.052));
  if(step%2===0)note(tune[(n/2)%16],beat+.018,.048,2.12);
  else note(h[[1,2,3,2][(step-1)/2]]+12,beat,.019,1.65);
  next+=.389;n++;
 }
}

export async function prepareAudio(uri){
 if(!window.AudioContext)return;
 ctx=new AudioContext();
 master=ctx.createGain();master.connect(ctx.destination);
 bus=ctx.createGain();bus.gain.value=.61;
 const dry=ctx.createBiquadFilter();dry.frequency.value=2250;bus.connect(dry).connect(master);
 echo=ctx.createDelay();echo.delayTime.value=.584;
 const gain=ctx.createGain();gain.gain.value=.19;
 dry.connect(echo).connect(gain);gain.connect(echo);gain.connect(master);
 await ctx.suspend();
 const bytes=Uint8Array.from(atob(uri.split(',')[1]),c=>c.charCodeAt(0));
 voice=await ctx.decodeAudioData(bytes.buffer);
 setInterval(schedule,125);
}
export function play(on,audible){
 if(!ctx)return;
 master.gain.setTargetAtTime(audible?1:0,ctx.currentTime,.016);
 if(on)ctx.resume().then(schedule).catch(()=>{});else ctx.suspend();
}
export function quiet(low){if(ctx)bus.gain.setTargetAtTime(low?.154:.61,ctx.currentTime,.31)}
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
