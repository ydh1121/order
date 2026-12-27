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
  const p=await browser.newPage({viewport:{width,height:h},hasTouch:width===390,reducedMotion:width===320?'reduce':'no-preference'});
  p.setDefaultTimeout(5000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    const request=route.request(),target=new URL(request.url());
    if(target.origin===url&&request.method()==='GET'&&!target.pathname.startsWith('/api/'))return route.continue();
    if(target.pathname!=='/api/order/features')errors.push(request.method()+' '+target.pathname);
    return route.abort();
  });
  await p.goto(url+'/');await p.waitForSelector('html[data-storage-ready=true]');
  await p.waitForFunction(()=>[...document.querySelectorAll('.intro-track img')].every(i=>i.naturalWidth>0));
  const shot=step=>p.screenshot({path:'browser-evidence/intro/'+width+'-'+step+'.png'});
  const dots=p.locator('[data-mf-intro]');
  const anchors=()=>p.locator('.intro-dots,#start,.intro-info').evaluateAll(list=>list.map(e=>e.getBoundingClientRect().top));
  const positions=await anchors();
  await shot(1);
  assert.equal(await p.locator('#start').innerText(),'로그인');
  assert.equal(await p.locator('#intro-signup').innerText(),'회원가입');
  assert.equal(await dots.count(),4);
  if(width>=481)assert.deepEqual(await p.locator('.header,#app').evaluateAll(l=>l.map(e=>e.clientWidth)),[432,432]);
  await p.mouse.move(width/2+90,240);await p.mouse.down();await p.mouse.move(width/2-100,240,{steps:12});await p.mouse.up();
  assert.equal(await dots.nth(1).getAttribute('aria-current'),'step');
  for(const i of [1,2,3]){
   await dots.nth(i).click();
   await p.locator('.intro-track').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
   assert.deepEqual(await anchors(),positions);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await shot(i+1);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
  const simple=p.locator('.intro-modes .simple'),detail=p.locator('.intro-modes .detail');
  assert.equal(await simple.innerText(),'간편 견적');
  assert.equal(await detail.innerText(),'상세 견적');
  const first=await simple.boundingBox(),second=await detail.boundingBox();
  const cards=await p.locator('.intro-modes').boundingBox();
  assert.equal(first.width,first.height);assert.equal(second.width,second.height);
  // A fractional mobile gutter can leave one Chromium layout unit to split.
  assert.ok(Math.abs(first.width-second.width)<=1/64);
  assert.equal(second.x-first.x-first.width,10);
  assert.equal(first.width+10+second.width,cards.width);
  await p.mouse.move(first.x+first.width*.4,first.y+first.height*.5);
  await p.mouse.down();await p.mouse.move(first.x+first.width*.4+120,first.y+first.height*.5,{steps:12});await p.mouse.up();
  assert.equal(await dots.nth(2).getAttribute('aria-current'),'step');
  await dots.nth(3).click();
  const company=p.locator('#order-company[open]');
  const open=async()=>{await p.locator('.intro-info').click();await company.waitFor();await company.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));};
  await open();await p.keyboard.press('Escape');await company.waitFor({state:'hidden'});
  await open();await company.locator('.company-handle button').click();await company.waitFor({state:'hidden'});
  await open();const rect=await company.boundingBox();assert.equal(rect.width,Math.min(width,480));
  await p.mouse.click(width>540?8:width/2,width>540?rect.y+65:rect.y-20);await company.waitFor({state:'hidden'});
  const access=p.locator('#guest-access[open]');
  const prompt=async(trigger,label)=>{
    await trigger.click();await access.waitFor();
    assert.equal(await access.locator('h2').innerText(),label);
    assert.equal(await access.locator('input,form,textarea').count(),0);
    assert.match(await access.innerText(),/아직 로그인과 회원가입을 이용할 수 없어요/);
    assert.equal(await access.locator('#guest-detailed').innerText(),'로그인 없이 상세 견적 보기');
    assert.equal(await p.locator('#page-form.active').count(),0);
  };
  const closed=async selector=>{
    await access.waitFor({state:'hidden'});
    await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),selector);
    assert.equal(await dots.nth(3).getAttribute('aria-current'),'step');
  };
  await prompt(p.locator('#intro-signup'),'회원가입');await p.keyboard.press('Escape');await closed('#intro-signup');
  await prompt(p.locator('#start'),'로그인');await p.goBack();await closed('#start');
  await prompt(detail,'로그인');
  await access.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
  await shot('guest');await p.locator('#guest-close').click();await closed('.intro-modes .detail');
  await simple.click();await p.locator('#page-form.active').waitFor();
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
  await p.locator('#intro-signup').click();await access.waitFor();
  assert.equal(await access.locator('#guest-detailed').isVisible(),false);
  await p.locator('#guest-close').click();await access.waitFor({state:'hidden'});
  await p.locator('#form-back').click();await p.locator('#page-home.active').waitFor();
  await prompt(p.locator('#start'),'로그인');await p.locator('#guest-detailed').click();
  await p.waitForURL(u=>u.hash==='#/form'&&!u.searchParams.has('mode'));
  await p.locator('#page-form.active').waitFor();
  await p.goto(url+'/');await p.waitForSelector('html[data-storage-ready=true]');
  await dots.nth(3).click();await prompt(detail,'로그인');
  await p.locator('#guest-detailed').click();await access.waitFor({state:'hidden'});
  await p.locator('#page-form.active').waitFor();assert.equal(new URL(p.url()).searchParams.has('mode'),false);
  await p.goBack();await p.locator('#page-home.active').waitFor();
  assert.equal(await access.count(),0);
  if(width===390){
    // A tap while the home fade finishes must still open the chosen mode.
    await simple.tap();await p.locator('#page-form.active').waitFor();
    assert.equal(new URL(p.url()).searchParams.get('mode'),'simple');
  }
  assert.deepEqual(errors,[]);console.log(width,positions);await p.close();
 }
}finally{await browser.close();}
