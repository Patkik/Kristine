const {chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:1280,height:760},reducedMotion:'reduce'});
 p.on('console',m=>console.log(m.text().slice(0,550)));
 p.on('pageerror',e=>console.log(e));
 await p.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href);
 await p.waitForTimeout(450);
 for(const size of [{width:1280,height:760},{width:390,height:844}]){
 await p.setViewportSize(size);
 for(let i of [0,4,1,2,3]){
 await p.locator('#progress button').nth(i).click({timeout:4000});await p.waitForTimeout(220);
 await p.screenshot({path:'.work/'+size.width+'-'+i+'.png'});
 }
 }
 }finally{await b.close()}
})()
