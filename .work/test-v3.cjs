const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:390,height:844}});
const err=[];p.on('pageerror',e=>{err.push(String(e));console.log(e)});p.on('console',e=>{if(!e.text().includes('stall'))console.log(e.text().slice(0,300))});
const code=fs.readFileSync('build.cjs','utf8').replace("entryPoints:['story.js']", "stdin:{contents:fs.readFileSync('.work/v3-src.js','utf8'),resolveDir:process.cwd()}").replace("writeFileSync('index.html'","writeFileSync('.work/v3.html'");
const isLetter=process.argv.includes('letter');
fs.writeFileSync('.work/v3-src.js',fs.readFileSync('story.js','utf8').replace('requestAnimationFrame(frame);','return;').replace('draw=createScene(stage);',isLetter?'throw Error("test fallback");':'draw=createScene(stage);')+'\nwindow.viewScene=(q,t,i)=>{show(q);state.age=t;state.time=t;if(q==="cards")setCard(i);update();render(true)};');
new Function('require',code)(require);
await p.goto(require('node:url').pathToFileURL(process.cwd()+'/.work/v3.html').href);
await p.waitForSelector('#boot',{state:'hidden',timeout:80000});
const shot=async id=>{await p.screenshot({path:'.work/v3'+id+'.jpg',quality:90})};
if(isLetter){
 await p.evaluate(()=>viewScene('end',2));
 for(const [i,w,h] of [[1,390,844],[2,320,568],[3,1100,680]]){
  await p.setViewportSize({width:w,height:h});
  await p.click('#go');await p.waitForTimeout(780);await shot('in'+i);
  await p.waitForSelector('#note[open]:not([data-flight])');
  await shot('full'+i);
  if(i===1)await p.click('#close');if(i===2)await p.keyboard.press('Escape');if(i===3)await p.mouse.click(10,10);
  await p.waitForTimeout(670);await shot('out'+i);
  await p.waitForSelector('#note',{state:'hidden'});
  assert.equal(await p.locator('.piece').count(),0);console.log('finished letter',i)
 }
}else{
 for(let [name,t] of [['ask',1],['land',3],['reach',3.9],['reach',5.2],['give',6.3],['give',10.5],['give',12]]){
 await p.evaluate(([q,a])=>{if(q==='reach')viewScene('cards',2,4);viewScene(q,a)},[name,t]);await p.waitForTimeout(940);
 await shot(name+Math.floor(t));console.log(name,t);
 }
}
assert.deepEqual(err,[]);
}finally{await b.close()}
})()
