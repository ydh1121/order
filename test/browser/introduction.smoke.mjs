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
  let memberAdapter=false;
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    const request=route.request(),target=new URL(request.url());
    if(target.origin===url&&request.method()==='GET'&&!target.pathname.startsWith('/api/'))return route.continue();
    if(memberAdapter&&target.origin===url&&target.pathname==='/api/order/features'&&request.method()==='GET')return route.fulfill({json:{orderMenu:true}});
    if(target.pathname!=='/api/order/features')errors.push(request.method()+' '+target.pathname);
    return route.abort();
  });
  let release;
  const hold=new Promise(resolve=>{release=resolve;});
  await p.route('**/main.mjs',async r=>{await hold;return r.fallback();},{times:1});
  await p.goto(url+'/',{waitUntil:'commit'});
  await p.locator('header.header .brand').waitFor({state:'attached'});
  await p.evaluate(()=>document.fonts.ready);
  const firstHeader=p.locator('header.header');
  const reserved=await firstHeader.boundingBox();
  assert.equal(await firstHeader.isVisible(),false);
  assert.equal(await p.locator('#app').evaluate(el=>getComputedStyle(el).opacity),'0');
  release();await p.waitForSelector('html[data-storage-ready=true]');
  assert.equal(await firstHeader.isVisible(),true);
  assert.deepEqual(await firstHeader.boundingBox(),reserved);
  await p.evaluate(()=>document.fonts.ready);
  const shot=step=>p.screenshot({path:'browser-evidence/intro/'+width+'-'+step+'.png'});
  const intro=p.locator('#order-app-page .ob');
  const dots=intro.locator('.ob-pages [data-mf-intro]');
  const anchors=()=>intro.locator('.ob-pages,#start,footer [data-company-open]').evaluateAll(list=>list.map(e=>e.getBoundingClientRect().top));
  const positions=await anchors();assert.equal(positions.length,3);
  const guidance=[
   ['우리 사업장에 맞는\n계란 최저가를 알아보세요','초기 창업자, 일반 매장 뿐만 아니라\n엔터프라이즈급 사업장까지 지원해요'],
   ['최저가에\n놀라지 마세요','가격 거품을 최대한 걷어내고\n국내 최대 규모의 농장에서 직접 배송해요'],
   ['다수 사업장도\n간편하게 견적하세요','사업장이 많거나 지역이 달라도\n자동으로 합산해서 견적을 알려드려요']
  ];
  const captions=[
   '1일 출하량 약 12만 구 이상 규모난각번호 1번, 2번 합산 기준',
   '당사 1일 출하량 약 120,000 구 이상난각번호 1번, 2번 합산 기준전국 1일 평균 : 약 16,000구'
  ];
  // Only the current slide remains mounted after each transition.
  const checkSlide=async step=>{
    const main=intro.locator('.ob-main.step-'+step);
    await main.waitFor();
    assert.equal(await dots.nth(step-1).getAttribute('aria-current'),'step');
    assert.equal(await intro.locator('.ob-pages [aria-current]').count(),1);
    await p.waitForFunction(()=>{
      const nav=document.querySelector('#order-app-page .ob-pages');
      const dot=nav.querySelector('[aria-current]'),pill=nav.querySelector('.ob-active-pill');
      const x=pill.getBoundingClientRect(),d=dot.getBoundingClientRect();
      return Math.abs(x.width-25)<.1&&Math.abs(x.left+x.width/2-d.left-d.width/2)<1;
    });
    assert.deepEqual(await main.locator('.ob-copy > :is(h1,h2,p)').allInnerTexts(),
      step===4?['견적 모드를\n선택해 주세요']:guidance[step-1]);
    assert.deepEqual(await main.locator('.ob-art-caption').allTextContents(),step<=2?[captions[step-1]]:[]);
    if(step<4){
      const art=main.locator('img[data-intro-art]');
      assert.equal(await art.count(),1);
      await art.evaluate(img=>img.decode());
      assert.ok(await art.evaluate(img=>img.naturalWidth>0&&img.naturalHeight>0));
    }
  };
  await checkSlide(1);await shot(1);
  assert.equal(await p.locator('#start').innerText(),'로그인');
  assert.equal(await p.locator('#intro-signup').innerText(),'회원가입');
  assert.equal(await dots.count(),4);
  if(width>=481){
    // The header has the same 24px gutters as the home wrapper. Its contents
    // and the slide share the 432px column, including the brand's left edge.
    const frame=await firstHeader.evaluate(el=>{
      const {left,width}=el.getBoundingClientRect(),style=getComputedStyle(el);
      const brand=el.querySelector('.brand'),signup=el.querySelector('#intro-signup');
      return {box:[left,width,style.paddingInlineStart,style.paddingInlineEnd],
        start:brand.getBoundingClientRect().left,end:signup.getBoundingClientRect().right};
    });
    assert.deepEqual(frame.box,[width/2-240,480,'24px','24px']);
    const slide=await intro.locator('.ob-stage > .ob-main').boundingBox();
    const columns=[[frame.start,frame.end-frame.start],[slide.x,slide.width]];
    assert.deepEqual(columns,[[width/2-216,432],[width/2-216,432]]);
  }
  await p.mouse.move(width/2+90,240);await p.mouse.down();await p.mouse.move(width/2-100,240,{steps:12});await p.mouse.up();
  for(const i of [1,2,3]){
   if(i>1)await dots.nth(i).click();
   await checkSlide(i+1);
   assert.deepEqual(await anchors(),positions);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await shot(i+1);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
  const simple=p.locator('.ob-mode-grid .ob-mode.card.simple'),detail=p.locator('.ob-mode-grid .ob-mode.card.detail');
  assert.equal(await simple.innerText(),'간편 견적');
  assert.equal(await detail.innerText(),'상세 견적');
  const first=await simple.boundingBox(),second=await detail.boundingBox();
  const cards=await intro.locator('.ob-mode-grid').boundingBox();
  assert.equal(first.width,first.height);assert.equal(second.width,second.height);
  // A fractional mobile gutter can leave one Chromium layout unit to split.
  assert.ok(Math.abs(first.width-second.width)<=1/64);
  assert.equal(second.x-first.x-first.width,10);
  assert.equal(first.width+10+second.width,cards.width);
  await p.mouse.move(first.x+first.width*.4,first.y+first.height*.5);
  await p.mouse.down();await p.mouse.move(first.x+first.width*.4+120,first.y+first.height*.5,{steps:12});await p.mouse.up();
  await checkSlide(3);
  await dots.nth(3).click();await checkSlide(4);
  const company=p.getByRole('dialog',{name:'사업자 정보',exact:true});
  const grip=company.locator('.ob-grip[data-company-close]');
  const companyReady=async()=>{
    await grip.waitFor();
    await company.locator('[data-company-close]:focus').waitFor();
    // Focus is immediate. Measure the open position only after the entrance.
    await company.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    assert.equal(await company.getAttribute('aria-modal'),'true');
  };
  const open=async()=>{
    await intro.locator('footer [data-company-open]').click();
    await companyReady();
    assert.ok(await intro.locator('.ob-stage').evaluate(el=>el.inert));
  };
  await open();await p.keyboard.press('Escape');await company.waitFor({state:'hidden'});
  await open();await grip.click();await company.waitFor({state:'hidden'});
  await open();const rect=await company.boundingBox();assert.equal(rect.width,width);
  assert.equal(await company.locator('dl dt').count(),8);
  assert.equal(await company.locator('nav button').count(),4);
  assert.equal(await company.locator('dd').last().innerText(),'Cloudflare');
  for(const topic of ['required','privacy']){
    const opener=company.locator('[data-mf-go="terms/'+topic+'"]');
    await opener.click();
    const reader=p.locator('#guest-access[data-policy-reader][open]');
    await reader.waitFor();
    await reader.locator('.auth-sheet').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    assert.equal(await reader.locator('[data-term][aria-pressed=true]').getAttribute('data-term'),topic);
    await reader.locator('.terms-body[aria-busy=false]').waitFor();
    assert.equal(await reader.locator('.policy-edition strong').innerText(),topic==='privacy'?'개인정보 처리방침':'오더 서비스 이용약관');
    assert.equal(await reader.locator('input,form,.bottom-actions,#guest-detailed:visible').count(),0);
    assert.equal(await reader.locator('[data-policy-section]').count(),topic==='privacy'?12:45);
    assert.equal(await reader.locator('.policy-toggle').evaluate(el=>getComputedStyle(el).letterSpacing),'-0.28px');
    const ticks=reader.locator('.pm-scroll-tick');
    await ticks.first().waitFor({state:'attached'});
    assert.equal(await ticks.evaluateAll(nodes=>nodes.every(el=>el.getBoundingClientRect().height===28)),true);
    await reader.locator('.policy-toggle').click();
    await p.keyboard.press('Escape');
    await p.keyboard.press('Tab');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await p.waitForFunction(el=>{
      const frame=el.closest('.terms-body');
      return Math.abs(el.getBoundingClientRect().top-frame.getBoundingClientRect().top-16)<1.6;
    },await reader.locator('[data-policy-section] h3').nth(1).elementHandle());
    assert.equal(await ticks.nth(1).evaluate(el=>el===document.activeElement&&el.tabIndex===0),true);
    await p.keyboard.press('Home');
    await p.keyboard.press('Shift+Tab');
    assert.equal(await reader.locator('.policy-toggle').evaluate(el=>el===document.activeElement),true);
    await reader.locator('.policy-toggle').click();
    await reader.locator('.policy-index button').nth(7).click();
    assert.equal(await reader.locator('[data-policy-section] h3').nth(7).evaluate(el=>el===document.activeElement),true);
    assert.ok(await reader.locator('.terms-body').evaluate(el=>el.scrollTop>0));
    assert.equal((await reader.locator('.policy-thumb').boundingBox()).height,36);
    assert.equal((await reader.locator('[data-term=optional]').boundingBox()).height,44);
    await reader.locator('[data-term=optional]').click();
    assert.equal(await reader.locator('[data-term=optional]').getAttribute('aria-pressed'),'true');
    await reader.locator('.terms-body[aria-busy=false]').waitFor();
    assert.equal(await reader.locator('.policy-edition strong').innerText(),'마케팅 수신 동의 및 기타 고지');
    assert.equal(await reader.locator('[data-policy-section]').count(),16);
    await p.keyboard.press('Escape');
    await reader.waitFor({state:'hidden'});await company.waitFor();
    await p.waitForFunction(el=>el===document.activeElement,await opener.elementHandle());
  }
  const moveGrip=async(dy,target=grip,panel=company)=>{
    const box=await target.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:7});await p.mouse.up();
    if(panel)await panel.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
  };
  await moveGrip(-62);assert.equal(await company.getAttribute('data-sheet-snap'),'open');
  await moveGrip(48);assert.equal(await company.getAttribute('data-sheet-snap'),'peek');
  await moveGrip(-88);assert.equal(await company.getAttribute('data-sheet-snap'),'open');
  await p.mouse.click(width/2,rect.y-20);await company.waitFor({state:'hidden'});
  const access=p.locator('#guest-access[open]');
  await open();
  await company.locator('[data-action=delivery-policy]').click();
  await company.locator('[data-mf-go="help-center/contact"]').click();
  const gate=p.locator('.service-center [data-mf-go="login/empty"]');
  await gate.click();await access.waitFor();
  await p.keyboard.press('Escape');await access.waitFor({state:'hidden'});
  await p.locator('.service-center .cu-result button:last-of-type').click();
  await intro.locator('footer [data-company-open]').waitFor();
  const prompt=async(trigger,label)=>{
    await trigger.click();await access.waitFor();
    assert.equal(await access.locator('.sheet-title h1').innerText(),label==='로그인'?label:'Order 시작하기');
    assert.equal(await access.getAttribute('aria-label'),label);
    assert.equal(await access.locator('[name=email],[name=password]').count(),2);
    for(const field of await access.locator('[name=email],[name=password]').all()){
      const hint=await field.evaluate(el=>{const s=getComputedStyle(el,'::placeholder');return [s.fontSize,s.fontWeight,getComputedStyle(el).lineHeight]});
      assert.deepEqual(hint,['16px','400','24px']);
    }
    assert.equal(await access.locator('[data-action^=social-]').count(),3);
    assert.equal(await access.locator('form').getAttribute('method'),'dialog');
    assert.equal(await access.locator('#guest-message').count(),0);
    assert.equal(await access.locator('.sheet-handle[aria-hidden="true"]').count(),1);
    assert.equal(await access.locator('.sheet-handle button,#guest-close').count(),0);
    assert.equal(await access.locator('#access-content ~ *').count(),0);
    assert.doesNotMatch(await access.innerText(),/계정 연결을 준비하고 있어요|입력 내용은 전송하거나 저장하지 않아요|돌아가기/);
    assert.equal(await access.locator('#guest-detailed').count(),0);
    assert.equal(await p.locator('#page-form.active').count(),0);
  };
  const closed=async selector=>{
    await access.waitFor({state:'hidden'});
    await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),selector);
    assert.equal(await dots.nth(3).getAttribute('aria-current'),'step');
  };
  await prompt(p.locator('#intro-signup'),'회원가입');
  if(width===320){
    const field=access.locator('input[name=password]');
    await field.click();
    for(const type of ['text','password']){
      await access.locator('[data-action=password-visibility]').click();
      assert.equal(await field.getAttribute('type'),type);
      assert.equal(await field.evaluate(el=>el.closest('.input-shell').scrollTop),0);
    }
  }
  await p.keyboard.press('Escape');await closed('#intro-signup');
  await prompt(p.locator('#start'),'로그인');
  const password=access.locator('input[name=password]');
  const endPadding=()=>password.evaluate(el=>getComputedStyle(el).paddingRight);
  assert.equal(await endPadding(),'78px');
  await access.locator('[data-action=submit-login]').click();
  await access.locator('[name=email]:focus').waitFor();
  const email=access.locator('[name=email]'),options=access.locator('.ui-email-suggestions [role=option]');
  const motion=await email.evaluate(el=>{
    const field=el.closest('.t-input');
    return [field.classList.contains('is-error'),getComputedStyle(field).animationName,matchMedia('(prefers-reduced-motion: reduce)').matches];
  });
  assert.deepEqual(motion.slice(0,2),[true,motion[2]?'none':'t-input-shake']);
  // Pasting uses the shared editor rather than a native input event.
  await email.evaluate(el=>{
    const data=new DataTransfer();data.setData('text/plain','sample@na');
    el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
  });
  assert.equal(await email.getAttribute('aria-invalid'),'false');
  assert.equal(await email.getAttribute('aria-expanded'),'true');
  assert.deepEqual(await options.allTextContents(),['sample@naver.com','sample@nate.com']);
  await email.press('ArrowDown');assert.equal(await email.getAttribute('aria-activedescendant'),await options.first().getAttribute('id'));
  await email.press('Enter');assert.equal(await email.inputValue(),'sample@naver.com');
  assert.equal(await email.getAttribute('aria-expanded'),'false');
  assert.equal(await email.getAttribute('data-domain-state'),'UNCHECKED');
  assert.equal(await email.getAttribute('aria-busy'),'false');
  assert.equal(await access.locator('.ui-email-field .ui-feedback-sr').textContent(),'');
  assert.equal(await p.evaluate(async()=> (await window.OrderEmailDomain.inspect()).startedRequests),0);
  assert.equal(await password.getAttribute('aria-invalid'),'true');
  assert.equal(await endPadding(),'78px');
  await access.locator('[data-action=reset-password]').click();
  const lookup=access.locator('[data-action=lookup]'),choices=access.locator('#access-lookup[open]');
  await lookup.click();await choices.waitFor();
  assert.equal(await choices.locator('[data-choose]').count(),3);
  await choices.locator('[data-choose=social]').click();
  assert.equal(await choices.locator('[data-provider]:visible').count(),3);
  await choices.locator('[data-provider=kakao]:focus').waitFor();
  await choices.locator('[data-provider=naver]').click();
  assert.match(await choices.locator('[data-lookup-state]').innerText(),/네이버 연결을 잠시 사용할 수 없어요/);
  await choices.locator('[data-back]').click();
  await choices.locator('[data-choose=passkey]:focus').waitFor();
  assert.equal(await choices.locator('[data-lookup-state]').innerText(),'');
  if(width===390)await p.touchscreen.tap(4,10);else await p.mouse.click(4,10);
  assert.equal(await choices.isVisible(),true);
  await p.keyboard.press('Escape');await choices.waitFor({state:'hidden'});
  await p.locator('[data-action=lookup]:focus').waitFor();
  await p.goBack();await closed('#start');
  await prompt(detail,'로그인');
  await access.locator('.auth-sheet').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
  await shot('guest');
  const handle=access.locator('.sheet-handle');
  if(width===390)await handle.tap();else await handle.click();
  assert.equal(await access.isVisible(),true);
  if(width===390){
    const sheet=access.locator('.auth-sheet');
    for(const [dy,state] of [[-62,'open'],[76,'peek'],[-158,'open']]){
      await moveGrip(dy,handle,sheet);
      assert.equal(await sheet.getAttribute('data-sheet-snap'),state);
      assert.equal(await p.evaluate(()=>getSelection().isCollapsed),true);
    }
    await moveGrip(400,handle,null);
    await closed('.ob-mode-grid .ob-mode.card.detail');
    await prompt(detail,'로그인');
  }
  await p.keyboard.press('Escape');await closed('.ob-mode-grid .ob-mode.card.detail');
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
  await access.locator('.sheet-dim').click({position:{x:5,y:5}});await access.waitFor({state:'hidden'});
  await p.locator('#quote-company').click();
  await company.waitFor();
  assert.equal(await grip.evaluate(el=>el===document.activeElement),true);
  await p.keyboard.press('Escape');await company.waitFor({state:'hidden'});
  await p.locator('#quote-company:focus').waitFor();
  assert.equal(await p.locator('.quote-tools,#form-back,#input-review-open,#input-review-dialog,#quote-mode-switch:visible,.order-menu-trigger:visible').count(),0);
  await p.goto(new URL('#/home',p.url()).href);await p.locator('#page-home.active').waitFor();
  await dots.nth(3).click();await prompt(detail,'로그인');
  assert.equal(await p.locator('#quote-mode-dialog[open],#guest-detailed').count(),0);
  await p.keyboard.press('Escape');await closed('.ob-mode-grid .ob-mode.card.detail');
  assert.equal(new URL(p.url()).searchParams.get('mode'),'simple');
  await prompt(p.locator('#start'),'로그인');await p.keyboard.press('Escape');await access.waitFor({state:'hidden'});
  for(const target of ['/?step=review#/form','/#/result']){
    await p.goto(url+target);await access.waitFor();
    assert.equal(new URL(p.url()).hash,'#/home');
    assert.equal(await p.locator('#guest-detailed,#page-form.active,#page-result.active').count(),0);
    await p.keyboard.press('Escape');await access.waitFor({state:'hidden'});
  }
  await dots.nth(3).click();await prompt(detail,'로그인');
  await p.goBack();await closed('.ob-mode-grid .ob-mode.card.detail');
  assert.equal(await access.count(),0);
  if(width===390||width===1440){
    // A tap while the home fade finishes must still open the chosen mode.
    if(width===390)await simple.tap();else await simple.click();
    await p.locator('#page-form.active').waitFor();
    assert.equal(new URL(p.url()).searchParams.get('mode'),'simple');
    await p.goBack();await p.locator('#page-home.active').waitFor();
    assert.equal(await dots.nth(3).getAttribute('aria-current'),'step');
    assert.equal(await p.locator('#guest-access[open]').count(),0);

    // Use the full product shell and a test account context, never a live session.
    memberAdapter=true;
    await p.addInitScript(()=>{window.ORDER_BRAND_ACCOUNT_CONTEXT={authenticated:true,unread:1,canAccess:id=>!['profile.connections','manage.dashboard'].includes(id)};});
    await p.goto(url+'/');await p.locator('#intro-member-simple:visible').waitFor();
    assert.equal(await p.locator('#start').isVisible(),false);
    await dots.nth(2).click();await dots.nth(3).click();
    await simple.waitFor();
    assert.equal(await intro.locator('.ob-tasks .ob-mode').count(),0);
    assert.equal(await intro.locator('.ob-pages').count(),0);
    await p.keyboard.press('ArrowLeft');
    await intro.locator('.ob-tasks #intro-member-simple.inline').waitFor();
    assert.equal(await dots.nth(2).getAttribute('aria-current'),'step');
    const toggle=p.locator('.order-menu-trigger');
    await toggle.click();
    const menu=p.locator('#order-mode-menu');
    await menu.evaluate(e=>Promise.allSettled(e.getAnimations().map(m=>m.finished)));
    const settled=await menu.boundingBox();
    assert.ok(settled&&settled.width===168&&Math.abs(settled.height-110.2)<.1);
    assert.equal(settled.x,width===390?26:504);assert.equal(settled.y,57);
    assert.equal(await menu.locator('button svg').count(),2);
    await p.keyboard.press('ArrowDown');await p.keyboard.press('Escape');
    assert.ok(await toggle.evaluate(e=>document.activeElement===e));
    assert.equal(await toggle.locator(':scope > .brand-word').count(),1);
    await p.keyboard.press('Tab');await p.locator('.obm-trigger:focus').waitFor();
    await toggle.click();await menu.getByText('상세 견적',{exact:true}).click();
    await p.locator('#page-form.active').waitFor();
    assert.equal(await access.count(),0);
    assert.equal(new URL(p.url()).searchParams.has('mode'),false);
    await toggle.click();await menu.getByText('간편 견적',{exact:true}).click();
    await p.locator('#quote-mode-dialog[open]').waitFor();
    await p.keyboard.press('Escape');await p.locator('.order-menu-trigger:focus').waitFor();
    await p.goto(url+'/');await p.locator('#intro-member-simple:visible').waitFor();
    await dots.nth(3).click();await detail.click();
    await p.locator('#page-form.active .accordion-trigger[data-open="q1"]:focus').waitFor();
    assert.equal(await p.locator('#section-q1 .accordion-trigger .t-acc-chevron svg').first().evaluate(e=>getComputedStyle(e).color),'rgb(97, 115, 135)');
    assert.match(await p.locator('#quote-company').evaluate(e=>getComputedStyle(e).fontFamily),/^Pretendard/);
    await p.goto(url+'/');await p.locator('#intro-member-simple:visible').click();
    await p.locator('#page-form.active').waitFor();
    assert.equal(new URL(p.url()).searchParams.get('mode'),'simple');
  }
  assert.deepEqual(errors,[]);console.log(width,positions);await p.close();
 }
}finally{await browser.close();}
