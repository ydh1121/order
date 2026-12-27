// Run against the static result of npm run build.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const url=process.env.ORDER_TEST_BASE;
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url),'Use a local build server');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
await mkdir('browser-evidence/intro',{recursive:true});
try{
 for(const width of [390,1440,320,768]){
  const h=width===320?620:844;
  const p=await browser.newPage({viewport:{width,height:h},reducedMotion:width===320?'reduce':'no-preference'});
  p.setDefaultTimeout(5000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+'/');await p.waitForSelector('html[data-storage-ready=true]');
  await p.waitForFunction(()=>[...document.querySelectorAll('.intro-track img')].every(i=>i.naturalWidth>0));
  const shot=step=>p.screenshot({path:'browser-evidence/intro/'+width+'-'+step+'.png'});
  const dots=p.locator('[data-mf-intro]');
  const anchors=()=>p.locator('.intro-dots,#start,.intro-info').evaluateAll(list=>list.map(e=>e.getBoundingClientRect().top));
  const positions=await anchors();
  await shot(1);
  if(width>=521)assert.deepEqual(await p.locator('.header,#app').evaluateAll(l=>l.map(e=>e.clientWidth)),[432,432]);
  await p.mouse.move(width/2+90,240);await p.mouse.down();await p.mouse.move(width/2-100,240,{steps:12});await p.mouse.up();
  assert.equal(await dots.nth(1).getAttribute('aria-current'),'step');
  for(const i of [1,2,3]){
   await dots.nth(i).click();
   await p.locator('.intro-track').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
   assert.deepEqual(await anchors(),positions);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await shot(i+1);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
  const first=await p.locator('.intro-modes a').first().boundingBox();
  await p.mouse.move(first.x+first.width*.4,first.y+first.height*.5);
  await p.mouse.down();await p.mouse.move(first.x+first.width*.4+120,first.y+first.height*.5,{steps:12});await p.mouse.up();
  assert.equal(await dots.nth(2).getAttribute('aria-current'),'step');
  await dots.nth(3).click();
  const company=p.locator('#order-company[open]');
  const open=async()=>{await p.locator('.intro-info').click();await company.waitFor();await company.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));};
  await open();await p.keyboard.press('Escape');await company.waitFor({state:'hidden'});
  await open();await p.locator('.company-handle button').click();await company.waitFor({state:'hidden'});
  await open();const rect=await company.boundingBox();assert.equal(rect.width,Math.min(width,480));
  await p.mouse.click(width>540?8:width/2,width>540?rect.y+65:rect.y-20);await company.waitFor({state:'hidden'});
  await p.locator('.intro-modes a').first().click();await p.locator('#page-form.active').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('mode'),'simple');
  await shot('simple');
  await p.addInitScript(()=>{
    window.introShownBeforeForm=false;
    function check(){
      if(!location.hash.endsWith('/form')||document.querySelector('#page-form.active'))return;
      const el=document.querySelector('#app:has(>#page-home.active)');
      if(el&&Number(getComputedStyle(el).opacity)>0)window.introShownBeforeForm=true;
      requestAnimationFrame(check);
    }
    requestAnimationFrame(check);
  });
  await p.reload();await p.locator('#page-form.active').waitFor();
  assert.equal(await p.evaluate(()=>window.introShownBeforeForm),false);
  await p.goto(url+'/');await p.locator('#start').click();
  await p.locator('#page-form.active').waitFor();assert.equal(new URL(p.url()).searchParams.has('mode'),false);
  assert.deepEqual(errors,[]);console.log(width,positions);await p.close();
 }
}finally{await browser.close();}
