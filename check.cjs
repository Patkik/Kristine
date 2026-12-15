const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const errors=[];
 try{
 const p=await b.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(60000);p.on('pageerror',e=>{console.log(e);errors.push(e.message)});p.on('console',e=>{if(!e.text().includes('stall'))console.log(e.text().slice(0,155))});
 const file=require('node:url').pathToFileURL(process.cwd()+'/index.html').href;
 const shot=async name=>{if(process.env.PREVIEW)await p.screenshot({path:'.work/test-'+name+'.jpg',quality:80})};
 const click=async id=>p.locator('#'+id).click();
 const wait=async phase=>{await p.waitForSelector('main[data-mode="'+phase+'"]');console.log(phase);};
 const swipe=async(x,y,dx,dy)=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up()};
 await p.goto(file);await p.waitForSelector('#boot',{state:'hidden'});await shot('boot');await click('go');
 await wait('book');await p.waitForTimeout(19400);await shot('ink');
 await wait('speech');await p.waitForSelector('#action:visible');await shot('voice');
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
 await click('go');await p.waitForSelector('#note[open]:not([data-flight])');await shot('letter');await click('close');await p.waitForSelector('#note',{state:'hidden'});assert.equal(await p.locator('.piece').count(),0);await click('again');await click('skip');await click('home');
 await wait('start');assert.deepEqual(errors,[]);
 }finally{await b.close()}
})()
