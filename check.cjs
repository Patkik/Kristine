const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:[process.env.FALLBACK ? '--disable-webgl' : '--enable-unsafe-swiftshader']});
 const errors=[];
 try{
 const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:process.env.FALLBACK?'reduce':'no-preference'});
 await p.addInitScript(()=>{
  window.cues=[];
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer?.duration>9){
    window.audioClock=this.context;
    window.cues.push({duration:this.buffer.duration,loop:this.loop,offset:args[1]||0});
   }
   return start.apply(this,args);
  };
 });
 p.setDefaultTimeout(60000);p.on('pageerror',e=>{console.log(e);errors.push(e.message)});p.on('console',e=>{if(!e.text().includes('stall'))console.log(e.text().slice(0,155))});
 const file=require('node:url').pathToFileURL(process.cwd()+'/index.html').href;
 const shot=async name=>{if(process.env.PREVIEW)await p.screenshot({path:'.work/test-'+name+'.jpg',quality:80})};
 const click=async id=>p.locator('#'+id).click();
 const wait=async phase=>{await p.waitForSelector('main[data-mode="'+phase+'"]');console.log(phase);};
 const swipe=async(x,y,dx,dy)=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up()};
 await p.goto(file);await p.waitForSelector('#boot',{state:'hidden'});await shot('boot');
 assert.equal(await p.locator('main.webgl-book').count(),process.env.FALLBACK?0:1);
 await click('music');assert.equal(await p.locator('#music').getAttribute('aria-pressed'),'false');
 await click('music');assert.equal(await p.locator('#music').getAttribute('aria-pressed'),'true');
 await click('go');
 await wait('book');
 await p.waitForFunction(()=>window.audioClock?.state==='running');
 await click('hold');await p.waitForFunction(()=>window.audioClock.state==='suspended');
 await click('hold');await p.waitForFunction(()=>window.audioClock.state==='running');
 if(process.env.PREVIEW)await p.waitForTimeout(19400);await shot('ink');
 await wait('speech');await p.waitForSelector('#action:visible');await shot('voice');
 await click('listen');await p.waitForSelector('#action:visible');
 await click('action');await wait('up');await p.waitForSelector('#action:visible');await shot('up');
 await swipe(180,520,0,-160);await wait('intro');await wait('cards');
 for(let i=0;i<5;i++){
 await p.waitForTimeout(1320);await shot('pic'+i);if(i===0)await swipe(280,390,-145,0);else await click('forward');
 }
 await wait('reach');await p.waitForSelector('#action:visible');await shot('reach');await click('action');
 await wait('land');await wait('ask');await p.waitForTimeout(840);await shot('ask');
 for(let j=1;j<=4;j++){await click('no');await p.waitForSelector('#no[data-bites="'+j+'"]',{state:'attached',timeout:15000});console.log('bite',j);await shot('bite'+j)}
 assert.ok(await p.locator('#no').isHidden());await click('go');
 await wait('give');await p.waitForTimeout(10100);await shot('give');await wait('bloom');await wait('end');
 await p.waitForTimeout(1700);await p.mouse.click(195,382);await p.waitForTimeout(650);await shot('wish');assert.ok(await p.locator('#wish').isVisible());
 const notes=new Set();
 for(let i=1;i<=7;i++){
  await p.keyboard.press(String(i));
  notes.add(await p.locator('#wish').textContent());
 }
 assert.equal(notes.size,7);
 assert.match(await p.locator('#hint').textContent(),/All seven/);
 const cues=await p.evaluate(()=>window.cues);
 assert.deepEqual(cues.filter(c=>!c.loop).map(c=>c.offset),[.89,.89,8.13]);
 const tracks=cues.filter(c=>c.loop).map(c=>c.duration);
 assert.equal(tracks.length,5);
 [36,48,36,30.6,40].forEach((d,i)=>assert.ok(Math.abs(tracks[i]-d)<.15));
 console.log('Verified four score cues, voice replay and all seven messages');
 const letterReady=()=>p.waitForSelector('#note[open]:not([data-flight])');
 const letterGone=async()=>{
  await p.waitForSelector('#note',{state:'hidden'});
  assert.equal(await p.locator('#note[data-flight], #note .pieces, #note .piece, #note canvas').count(),0);
 };
 await click('go');await letterReady();await shot('letter');
 assert.equal(await p.locator('#close').evaluate(button=>document.activeElement===button),true);
 await p.locator('#note>.paper').evaluate(el=>el.scrollTop=el.scrollHeight);
 await click('close');await letterGone();
 // Interrupt an entrance while the pieces are still moving.
 await click('go');await p.keyboard.press('Escape');await letterGone();
 await click('go');await p.setViewportSize({width:390,height:660});await letterReady();
 assert.equal(await p.locator('#note>.paper').evaluate(el=>el.scrollTop),0);
 await p.mouse.click(3,3);await p.setViewportSize({width:390,height:844});await letterGone();
 console.log('Verified letter, early exit, resize and animation cleanup');
 await click('again');await click('skip');await click('home');
 await wait('start');assert.deepEqual(errors,[]);
 }finally{await b.close()}
})()
