const {chromium}=require('playwright');(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:900,height:640}});
 await p.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href);
 p.setDefaultTimeout(45000);
 const tap=async id=>{await p.click('#'+id);await p.waitForTimeout(620)};
 await tap('go');await tap('forward');await tap('forward');
 for(let i=0;i<4;i++){await tap('no');await p.waitForTimeout(500);if(i===2)await p.screenshot({path:'.work/fixBunny.png'})}
 await tap('go');await p.waitForSelector('[data-scene="5"]');
 await p.waitForTimeout(1750);await p.screenshot({path:'.work/fixShot.png'});
 console.log(await p.evaluate(()=>[document.querySelector('main').scrollTop,document.querySelector('main').scrollLeft,document.querySelector('#stage').getBoundingClientRect().toJSON()]))
 }finally{await b.close()}
})()
