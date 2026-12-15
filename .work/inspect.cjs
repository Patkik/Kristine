const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({reducedMotion:'reduce',viewport:{width:1060,height:700}});
p.on('pageerror',e=>console.log(e));p.on('console',e=>console.log(e.text().slice(0,150)));
const html=fs.readFileSync('index.html','utf8');
const code=fs.readFileSync('build.cjs','utf8').replace("entryPoints:['story.js']", "stdin:{contents:fs.readFileSync('.work/shots-src.js','utf8'),resolveDir:process.cwd()}").replace("writeFileSync('index.html'","writeFileSync('.work/shots.html'");
fs.writeFileSync('.work/shots-src.js',fs.readFileSync('story.js','utf8').replace('requestAnimationFrame(frame);','return;').replace('draw=createScene(stage);','throw Error("test fallback");')+'\nwindow.viewScene=(q,t,i)=>{show(q);state.age=t;state.time=2;if(q==="cards")setCard(i);update();render(true);if(q==="speech")speech(8.13)};');
new Function('require',code)(require);
await p.goto(require('node:url').pathToFileURL(process.cwd()+'/.work/shots.html').href);
await p.waitForSelector('#boot',{state:'hidden',timeout:60000});
for(let phone of [true,false]){
 if(phone)await p.setViewportSize({width:360,height:740});
 for(let [name,t,i=0] of [['book',24.7],['speech',7.4],['ask',4],['land',2],['cards',.8],['cards',6,1],['reach',4],['end',2]]){
 await p.evaluate(args=>window.viewScene(...args),[name,t,i]);await p.waitForTimeout(200);
 await p.screenshot({path:'.work/new'+phone+name+i+'.jpg'});
 }
}
}finally{await b.close()}
})()
