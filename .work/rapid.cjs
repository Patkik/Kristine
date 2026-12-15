const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({reducedMotion:'reduce',viewport:{width:375,height:812}});
p.on('pageerror',e=>console.log(e));p.on('console',e=>console.log(e.text().slice(0,150)));
const html=fs.readFileSync('index.html','utf8');
const code=fs.readFileSync('build.cjs','utf8').replace("entryPoints:['story.js']", "stdin:{contents:fs.readFileSync('.work/rapid-src.js','utf8'),resolveDir:process.cwd()}").replace("writeFileSync('index.html'","writeFileSync('.work/rapid.html'");
fs.writeFileSync('.work/rapid-src.js',fs.readFileSync('story.js','utf8').replace('draw=createScene(stage);','throw Error("test fallback");')+'\nwindow.viewScene=(q,t,i)=>{show(q);state.age=t;state.time=2;if(q==="cards")setCard(i);update();render(true);if(q==="speech")speech(8.13)};');
new Function('require',code)(require);
await p.goto(require('node:url').pathToFileURL(process.cwd()+'/.work/rapid.html').href);
await p.waitForSelector('#boot',{state:'hidden',timeout:60000});
const assert=require("node:assert/strict");
await p.evaluate(()=>window.viewScene("ask",1,0));
await p.evaluate(()=>{for(let i=0;i<5;i++)document.querySelector('#no').click()});
await p.waitForSelector('#no[data-bites="4"]',{state:'attached',timeout:20000});
assert.ok(await p.locator('#no').isHidden());console.log('Rapid taps OK');
await p.click('#go');await p.waitForSelector('[data-mode="give"]');
await p.evaluate(()=>window.viewScene("cards",0,0));
await p.click('#thread');
for(let i=1;i<=4;i++)await p.waitForSelector('#gallery[data-frame="'+i+'"]',{timeout:26000});
await p.waitForSelector('[data-mode="reach"]',{timeout:26000});console.log('Play all OK');
}finally{await b.close()}
})()
