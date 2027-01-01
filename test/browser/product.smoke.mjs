import {approved0540,chooseQuantityUnit,superseded0540} from './approved-contract-helpers.mjs';
/** Actual Chromium + built product DOM. DNS/contact/address fixtures are synthetic.
 * Run after npm run build: node test/browser/product.smoke.mjs
 * No public QA host, provider success, mailbox ownership, OS or order acceptance.
 */
import assert from 'node:assert/strict';
import {closedAfterExplicitDiscard,discardPromptIfOpen} from './modal-test-helpers.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,realpath} from 'node:fs/promises';
import {dirname,resolve,join,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const dist=join(root,'dist'),evidence=resolve(process.env.ORDER_SMOKE_EVIDENCE_DIR||join(root,'browser-evidence/product'));
const key='order_q1_q4_v1';
const checks=[],pageErrors=[],network=[],externalBlocked=[],transportErrors=[];
const report={schemaVersion:1,classification:'ACTUAL_CHROMIUM_LOCAL_HTTP_PRODUCT_DOM_WITH_SYNTHETIC_DNS_AND_TEST_CONTACTS',
  browser:null,build:null,checks,pageErrors,network,externalBlocked,transportErrors,
  supersededExpectations:[{id:'P08',by:'MSG0528 C28-13/14',before:'Direct B150 after A60 retains 210 and blocks confirmation',current:'Completed direct B input is bounded to140; draft/cancel writes remain0. Already stored manual excess is preserved and blocked separately by N15.'}],
  notCovered:['LIVE_DNS','REAL_ADDRESS_PROVIDER','MAILBOX_OWNERSHIP','REAL_PRICE','ORDER_OR_PAYMENT','WINDOWS','IPHONE','CANONICAL_HTTPS_DEPLOYMENT'],status:'RUNNING'};
let server,browser,page,base;
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
async function check(id,fn){const row={id,status:'RUNNING'};checks.push(row);try{await fn();row.status='PASS';}catch(error){row.status='FAIL';row.error=String(error.stack||error);throw error;}}
async function storageSettled(){await page.waitForFunction(()=>document.documentElement.dataset.storageReady==='true'&&document.documentElement.dataset.storagePending!=='true');}
const persisted=async()=>{await storageSettled();return page.evaluate(storageKey=>JSON.parse(localStorage.getItem(storageKey)||'null')?.data??null,key);};
async function seedDurable(fixture){await storageSettled();const result=await page.evaluate(async fixture=>{const {createBrowserStorage}=await import('/storage.mjs');const adapter=createBrowserStorage(),loaded=await adapter.load();if(!loaded.ok)return loaded;return adapter.commit(fixture,{expectedRevision:loaded.revision,expectedToken:loaded.versionToken,transactionId:'product-fixture-'+crypto.randomUUID()});},fixture);assert.equal(result.ok,true,JSON.stringify(result));}
async function formReady(){await storageSettled();await page.locator('#page-form.active').waitFor({state:'visible'});assert.equal(new URL(page.url()).hash,'#/form');assert.equal(await page.locator('#page-form').evaluate(el=>el.inert||el.getAttribute('aria-hidden')==='true'),false);}
async function stage(name){await formReady();const trigger=page.locator(`.accordion-trigger[data-open="${name}"]`);if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();await page.waitForFunction(name=>document.querySelector(`#section-${name}`)?.dataset.open==='true'&&!document.querySelector(`#body-${name}>div`)?.inert,name);}
async function closed(id){await closedAfterExplicitDiscard(page,id);}
async function editSite(id){await stage('q3');const trigger=page.locator(`[id="q3-site-${id}"] > .accordion-trigger`);if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();await page.locator(`[data-site-edit="${id}"]`).click();await page.locator('#site-editor-dialog[open]').waitFor({state:'visible'});}
async function phoneState(){return page.evaluate(()=>{const c=OrderPhone.instance(document.getElementById('site-contact-phone'));return {value:c.get(),valid:c.parse().valid,contract:typeof c.contract==='function'?c.contract():null,parts:c.parts.filter(p=>!p.hidden).map(p=>p.value)};});}
async function phonePaste(text){await page.locator('#site-contact-phone').focus();await page.locator('#site-contact-phone').evaluate((el,text)=>{const data=new DataTransfer();data.setData('text/plain',text);el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));},text);}
async function emailReady(){await page.waitForFunction(()=>window.OrderEmailDomain&&OrderEmailDomain.isSuccess(OrderEmailDomain.status('qa@example.com')),{},{timeout:10000});}
async function assertActionSpacing(row){
 const buttons=row.locator('.code1-text-action');
 const [first,second]=await buttons.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
 assert.ok(first.width>=44&&first.height>=44&&second.width>=44&&second.height>=44,'both actions meet 44px targets');
 assert.ok(second.left-first.right>=7.5,'row actions retain an eight-pixel gap');
 assert.ok(Math.abs(first.y+first.height/2-second.y-second.height/2)<=2,'primary hit area and secondary action share a center line');
 assert.ok(await row.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'row fits its content width');
}
async function editAllocation(){await stage('q4');const toggle=page.locator('[data-q4-body-toggle="qa-line"]');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await page.locator('[data-edit-allocation="qa-allocation"]').click();await page.locator('#q4-regular-dialog[open]').waitFor();}
async function allocationSite(index){const trigger=page.locator(`[data-acc="site-${index}"]`);if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();}

// Explicit restore fixture reaches Q4 while real address entry remains a separate gate.
function q4Fixture(){
 const holiday={days:[],none:true,irregular:false,conflict:'협의 후 조정',weekend:'협의 후 조정',holiday:'협의 후 조정',subholiday:'협의 후 조정',request:''};
 const repeat={period:'매주',frequency:'1회',date:'',dateMode:'custom',weeklyCheck:false,weekdays:{},weekOpen:0,semantics:'per-week-v1',legacyReviewRequired:false};
 return {allocationRevision:0,lines:[{id:'qa-line',housing:'4',size:'특란',pack:'30',qty:'120',price:'8000'}],current:'qa-line',open:'q4',
 locations:[{id:'qa-site',name:'합성 QA 사업장',road:'합성 주소 — 실제 공급자 조회 아님',detail:'합성 상세',postal:'00000',contactPhone:'010-2345-6789',email:'qa@example.com',storePhone:'',status:'QA_SYNTHETIC',providerId:'QA_SYNTHETIC_NOT_PROVIDER',addressState:'PRESENT_REQUIRES_PROVIDER_POLICY',basicInfoDraft:false,mailboxVerified:false}],
 allocations:[{id:'qa-allocation',lineId:'qa-line',locationId:'qa-site',mode:'FLEX',modeExplicit:true,qty:'10',monthlyDemandQty:'120',variableQty:false,qtyMin:'',qtyMax:'',qualityTest:false,
 advanced:{contactChannels:['phone'],fixedOrderProcess:'seller',flexOrderProcess:'store',storeOffDays:[],storeOffNone:true,storeOffPolicy:'ask',weekend:'ask',holiday:'ask',substituteHoliday:'ask'},
 q4Review:{version:'0460',pack:'30',profile:'FLEX',activeHoliday:holiday,activeRepeat:repeat,common:{contact:{phone:true,sms:false,kakao:false,email:false},process:'shop',quality:false,holiday,repeat}}}]};
}
function multiSiteFixture(){
 const fixture=q4Fixture();fixture.lines[0].qty='200';fixture.lines[0].qtyUnit='tray';
 fixture.locations.push({...structuredClone(fixture.locations[0]),id:'qa-site-b',name:'합성 QA 사업장 B'});
 Object.assign(fixture.allocations[0],{monthlyDemandQty:'',monthlyDemandUnit:'each',monthlyDemandSource:'manual',monthlyDemandBasis:'package-plan',monthlyPlanQty:'50',monthlyPlanUnit:'tray',monthlyPlanSource:'manual',monthlyAllocationContract:'2.0.0'});
 fixture.allocations.push({...structuredClone(fixture.allocations[0]),id:'qa-allocation-b',locationId:'qa-site-b',monthlyDemandQty:'',monthlyDemandBasis:'unknown',monthlyDemandSource:'derived',monthlyPlanQty:'',monthlyPlanSource:'derived'});
 return fixture;
}

try{
 await mkdir(evidence,{recursive:true});
 const identity=JSON.parse(await readFile(join(dist,'build-identity.json'),'utf8'));
 assert.equal(identity.scope,'INTEGRATED_PRODUCT','Build the integrated product first; engine-only output is not a webpage');
 assert.equal(identity.canonicalUrl,'https://order-ooo.pages.dev/');report.build={commitSha:identity.commitSha,uxHandoff:identity.uxHandoff};
 const realDist=await realpath(dist);
 server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');const relative=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
   const file=await realpath(resolve(dist,'.'+relative));if(!file.startsWith(realDist+sep))throw Error('PATH_OUTSIDE_DIST');
   const bytes=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'}).end(bytes);
  }catch{res.writeHead(404,{'content-type':'text/plain'}).end('Not found');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});report.browser=browser.version();
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await context.route('**/*',async route=>{
  try{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===base){assert.equal(request.method(),'GET','product smoke must not send writes');return await route.continue();}
  if(['cloudflare-dns.com','dns.google'].includes(url.hostname)){
   const name=url.searchParams.get('name'),type=url.searchParams.get('type');
   assert.ok(name&&!name.includes('@'),'DNS receives domain only');
   const typeId={A:1,MX:15,AAAA:28}[type];assert.ok(typeId,'unexpected DNS type');network.push({name,type,fixture:true});
   let answers=[];
   if(name==='example.com'&&type==='MX')answers=[{name,type:15,TTL:60,data:'10 mx.example.com.'}];
   else if(name==='mx.example.com'&&type==='A')answers=[{name,type:1,TTL:60,data:'192.0.2.1'}];
   else if(name!=='mx.example.com')throw Error('UNDECLARED_DNS_FIXTURE:'+name+'/'+type);
   return await route.fulfill({status:200,headers:{'content-type':'application/dns-json','access-control-allow-origin':'*','cache-control':'no-store'},body:JSON.stringify({Status:0,Question:[{name,type:typeId}],Answer:answers,Authority:answers.length?[]:[{name:'example.com',type:6,TTL:60,data:'ns.example.com. hostmaster.example.com. 1 60 60 60 60'}]})});
  }
  externalBlocked.push(url.origin+url.pathname);return await route.abort('blockedbyclient');
  }catch(error){transportErrors.push(String(error.stack||error));await route.abort('failed').catch(()=>{});}
 });
 page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>pageErrors.push(String(error)));
 await page.goto(base);await storageSettled();await page.locator('#start').waitFor();
 await check('P01_F00_Q1_Q2_REAL_DOM',async()=>{
  await page.locator('#start').click();
  await page.locator('#guest-access[open]').waitFor();
  const sheet=page.locator('#guest-access[open]');
  assert.equal(await page.locator('#page-form.active').count(),0);
  assert.equal(await sheet.locator('form[method=dialog]').count(),1);
  assert.equal(await sheet.locator('[data-action^=social-]').count(),3);
  const submit=sheet.locator('[data-action=submit-login]');
  await submit.click();
  const email=sheet.locator('[name=email]'),password=sheet.locator('[name=password]');
  await page.waitForFunction(()=>document.activeElement===document.querySelector('#guest-access [name=email]'));
  assert.equal(await email.getAttribute('aria-invalid'),'true');
  assert.equal(await password.getAttribute('aria-invalid'),'true');
  // Only synthetic values. No client-side login, transport or saved credentials.
  const attempts=[];
  const observe=request=>attempts.push({
    method:request.method(),sample:request.url()===base+'/service-policies.json',
    noBody:request.postData()===null,noReferrer:!request.headers().referer
  });
  page.on('request',observe);
  assert.equal(await sheet.locator('[data-action=password-visibility]').isVisible(),false);
  // The inline copy times out. The field remains invalid until editing.
  await sheet.locator('.field.is-error:not(.shows-message) [name=password]').waitFor({state:'attached',timeout:9000});
  assert.equal(await sheet.locator('[data-action=password-visibility]').isVisible(),false);
  await email.fill('sample@na');
  const suggestions=sheet.locator('[data-email-suggestion]');
  assert.deepEqual(await suggestions.allTextContents(),['sample@naver.com','sample@nate.com']);
  await email.press('ArrowDown');
  // A refocused field still owns its selection when the 120 ms blur delay expires.
  await email.evaluate(input=>{ input.blur(); input.focus(); });
  await page.waitForTimeout(160);
  assert.equal(await email.getAttribute('aria-expanded'),'true');
  await email.press('Enter');
  assert.equal(await email.inputValue(),'sample@naver.com');
  assert.equal(await email.getAttribute('aria-expanded'),'false');
  await email.fill('synthetic-member@example.com');
  await password.fill('local-input-sentinel');
  const eye=sheet.locator('[data-action=password-visibility]');
  await eye.click();assert.equal(await password.getAttribute('type'),'text');
  assert.equal(await eye.getAttribute('aria-label'),'비밀번호 숨기기');
  await eye.click();assert.equal(await password.getAttribute('type'),'password');
  assert.equal(await eye.getAttribute('aria-label'),'비밀번호 표시');
  await submit.click();
  assert.match(await sheet.locator('.access-notice').innerText(),/연결되지 않았/);
  assert.ok(await sheet.locator('[data-auth-feedback]').evaluate(el=>
    el.getBoundingClientRect().top>=el.parentElement.querySelector('.auth-footer').getBoundingClientRect().bottom));
  assert.equal(await page.locator('.header [data-authenticated=true]').count(),0);
  const provider=sheet.locator('[data-action=social-kakao]'),issue=sheet.locator('[data-provider-issue]');
  await provider.click();await issue.waitFor();
  assert.match(await issue.innerText(),/카카오 연결을 잠시 사용할 수 없어요/);
  await issue.locator('button:focus').waitFor();
  await page.keyboard.press('Escape');await issue.waitFor({state:'hidden'});
  await sheet.locator('[data-action=social-kakao]:focus').waitFor();
  assert.equal(await email.inputValue(),'synthetic-member@example.com');
  assert.equal(await page.locator('.header [data-authenticated=true]').count(),0);
  await sheet.locator('[data-action=reset-password]').click();
  const reset=sheet.locator('[data-action=send-reset]');
  assert.equal(await email.inputValue(),'');
  assert.equal(await password.count(),0);
  await sheet.locator('[name=recovery-method]').last().press('ArrowUp');
  assert.equal(await reset.innerText(),'임시 비밀번호 받기');
  await email.fill('sample@example.invalid');await email.press('Enter');
  assert.match(await sheet.locator('.access-notice').innerText(),/보내지 않았/);
  assert.equal(await sheet.locator('[data-action=login]').count(),0);
  await page.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
  await page.locator('#start:focus').waitFor();
  await page.locator('#start').click();await sheet.waitFor();
  assert.equal(await sheet.locator('.sheet-title h1').innerText(),'로그인');
  assert.equal(await email.inputValue(),'');assert.equal(await password.inputValue(),'');
  await sheet.locator('[data-action=signup]').click();
  assert.equal(await sheet.locator('.sheet-title h1').innerText(),'Order 시작하기');
  await password.focus();
  await page.keyboard.press('Tab');
  assert.equal(await eye.evaluate(el=>el===document.activeElement&&getComputedStyle(el).outlineStyle!=='none'),true);
  const passwordLabel=password.locator('..').locator('.float-caption');
  assert.equal(await passwordLabel.locator('.float-hint').isVisible(),false);
  assert.equal(await passwordLabel.locator('.float-name').isVisible(),true);
  await eye.click();
  assert.equal(await password.getAttribute('type'),'text');
  await eye.click();
  assert.equal(await password.getAttribute('type'),'password');
  await sheet.locator('[data-action=submit-signup]').click();
  assert.match(await sheet.locator('.inline-field-state').last().innerText(),/10자 이상/);
  const consent=sheet.locator('[name=required-consent]');
  const notice=sheet.locator('[name=privacy-ack]');
  const invalidMark=async input=>{
   assert.equal(await input.getAttribute('aria-invalid'),'true');
   const feedback=sheet.locator('[data-consent-feedback]');
   assert.equal(await feedback.evaluate(e=>e.hidden),false);
   assert.equal(await feedback.textContent(),input===consent?'필수 약관에 동의해 주세요.':'개인정보 수집 및 이용 안내를 확인해 주세요.');
   await page.waitForFunction(el=>{
    const mark=el.nextElementSibling,style=getComputedStyle(mark);
    return mark.offsetWidth===20&&style.borderTopColor==='rgb(211, 52, 67)'&&getComputedStyle(el.closest('label')).color===(el.name==='required-consent'?'rgb(217, 45, 62)':'rgb(211, 52, 67)');
   },await input.elementHandle(),{timeout:2500});
   const text=input.locator('..').locator('span');
   assert.equal(await text.evaluate(el=>getComputedStyle(el).color),input===consent?'rgb(217, 45, 62)':'rgb(211, 52, 67)');
   await input.check();
   assert.equal(await feedback.evaluate(e=>e.hidden),true);
   assert.notEqual(await input.getAttribute('aria-invalid'),'true');
  };
  await invalidMark(consent);
  await sheet.locator('[data-action=submit-signup]').click();
  assert.notEqual(await notice.getAttribute('aria-invalid'),'true');
  await email.fill('synthetic-member@example.com');
  await password.fill('Example-Only123');
  await sheet.locator('[data-action=submit-signup]').click();
  await invalidMark(notice);
  await email.fill('');await password.fill('');
  await consent.uncheck();
  assert.equal(await notice.count(),0);
  await consent.check();
  assert.equal(await notice.isChecked(),false);
  await consent.uncheck();
  assert.equal(await notice.count(),0);
  await sheet.locator('[data-action=submit-signup]').click();
  assert.equal(await password.getAttribute('aria-invalid'),'true');
  const terms=sheet.locator('[data-action=open-terms]');
  await terms.hover();
  assert.deepEqual(await terms.evaluate(b=>[getComputedStyle(b).filter,getComputedStyle(b.querySelector('svg')).color]),
    ['none','rgb(49, 93, 230)'],'the consent arrow uses the shared hover color without a brightness filter');
  assert.deepEqual(attempts,[]);
  await terms.click();
  await sheet.locator('.terms-body[aria-busy=false]').waitFor();
  const disabledDone=sheet.locator('.terms-page button.primary');
  assert.ok(await disabledDone.isDisabled());
  await disabledDone.hover();
  await page.mouse.down();
  try {
   assert.deepEqual(await disabledDone.evaluate(async b=>{
    await Promise.all(b.getAnimations().map(a=>a.finished));
    const s=getComputedStyle(b);
    return [s.backgroundColor,s.scale,s.transform,s.userSelect];
   }),['rgb(49, 93, 230)','none','none','auto'],'disabled consent must not react like an available action or start selecting policy text');
  } finally {await page.mouse.up();}
  await sheet.locator('[data-term=privacy]').click();
  assert.equal(await sheet.locator('[data-term=privacy]').getAttribute('aria-pressed'),'true');
  await sheet.locator('[data-action=back]').click();
  assert.equal(await terms.evaluate(n=>n===document.activeElement),true);
  assert.equal(await sheet.locator('[aria-invalid=true]').count(),0);
  assert.equal(await sheet.locator('[name=password]').inputValue(),'');
  assert.equal(await eye.getAttribute('aria-label'),'비밀번호 표시');
  const rules=sheet.locator('.meter-label');
  assert.equal(await rules.innerText(),'비밀번호를 입력해 주세요');
  await password.fill('Ab!');
  await sheet.locator('[data-action=submit-signup]').click();
  assert.equal(await rules.locator('[data-requirement=missing]').count(),2);
  await terms.click();
  await sheet.locator('.terms-body[aria-busy=false]').waitFor();
  await sheet.locator('[data-action=back]').click();
  assert.equal(await password.inputValue(),'Ab!');
  assert.equal(await rules.locator('[data-requirement=met]').count(),2);
  assert.equal(await rules.locator('[data-requirement=pending]').count(),2);
  await sheet.locator('[data-action=submit-signup]').click();
  assert.equal(await rules.locator('[data-requirement=missing]').count(),2);
  await password.fill('');
  await terms.click();
  const policyCheck=sheet.locator('[name=terms-check]');
  await sheet.locator('.terms-body[aria-busy=false]').waitFor();
  await sheet.locator('[data-term=optional]').click();
  await sheet.locator('.terms-body[aria-busy=false]').waitFor();
  await sheet.locator('[data-action=terms-done]').click();
  await sheet.locator('[data-term=required][aria-pressed=true]').waitFor();
  await sheet.locator('[data-terms-feedback]:not([hidden])').waitFor({state:'attached'});
  assert.equal(await policyCheck.getAttribute('aria-invalid'),'true');
  await page.waitForFunction(el=>getComputedStyle(el.nextElementSibling).backgroundColor==='rgb(255, 240, 242)',await policyCheck.elementHandle(),{timeout:2500});
  assert.equal(await sheet.locator('[data-terms-feedback]').evaluate(el=>
    el.textContent.includes('필수 약관에 동의해 주세요.')&&el.offsetWidth===1&&el.offsetHeight===1),true);
  for(const [topic,articles]of [['required',45],['privacy',12]]){
   assert.equal(await sheet.locator('[data-term][aria-pressed=true]').getAttribute('data-term'),topic);
   await sheet.locator('.terms-body[aria-busy=false]').waitFor();
   assert.equal(await sheet.locator('[data-policy-section]').count(),articles);
   assert.equal(await sheet.locator('[data-action=terms-done]').isDisabled(),true);
   await policyCheck.click();
  }
  assert.equal(await sheet.locator('[data-term=optional]').getAttribute('aria-pressed'),'true');
  await sheet.locator('.terms-body[aria-busy=false]').waitFor();
  assert.equal(await sheet.locator('[data-policy-section]').count(),16);
  assert.equal(await policyCheck.isChecked(),false);
  await sheet.locator('[data-action=terms-done]').click();
  const offer=sheet.locator('[data-opt-choice]');
  await offer.waitFor();assert.equal(await offer.locator('h2').innerText(),'정보를 놓치지 마세요!');
  await offer.locator('[data-action=skip-notices]').click();
  assert.equal(await consent.isChecked()&&await notice.isChecked(),true);
  assert.equal(await sheet.locator('[name=marketing-consent]').isChecked(),false);
  assert.equal(await sheet.locator('[name=ad-use]').isChecked(),false);
  assert.deepEqual(attempts,[{method:'GET',sample:true,noBody:true,noReferrer:true}]);
  page.off('request',observe);
  assert.equal(await page.evaluate(()=>/local-input-sentinel|synthetic-member/.test(JSON.stringify([location.href,history.state,localStorage,sessionStorage]))),false);
  assert.equal(await page.locator('#page-form.active').count(),0);
  assert.equal(await page.locator('#guest-detailed').count(),0);
  await page.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
  assert.equal(await page.locator('#page-home.active').isVisible(),true);
  await page.addInitScript(()=>{window.ORDER_BRAND_ACCOUNT_CONTEXT={authenticated:true};});
  await page.goto(base);await storageSettled();
  await page.locator('#intro-member-detailed').click();await formReady();assert.equal(await page.locator('#page-home').evaluate(el=>el.inert&&el.getAttribute('aria-hidden')==='true'),true);
  for(const [field,value]of [['housing','4'],['size','특란'],['pack','30']])await page.locator(`[data-pick="${field}"][data-value="${value}"]`).click();
  await page.locator('[data-line-qty]').fill('120');await page.locator('[data-line-price]').fill('8000');
  assert.equal((await persisted()).lines[0].qty,'120');assert.equal((await persisted()).lines[0].price,'8000');
  assert.match(await page.locator('#q2-total').innerText(),/960,000/);
  await chooseQuantityUnit(page.locator('[data-line-qty-unit]'),'each');
  assert.equal((await persisted()).lines[0].qtyUnit,'tray');assert.equal((await persisted()).lines[0].qty,'120');assert.equal((await persisted()).lines[0].qtyDisplayUnit,'each');assert.equal(await page.locator('[data-line-qty]').inputValue(),'3,600');
  assert.match(await page.locator('#q2-total').innerText(),/960,000/,'unit changes preserve 3,600 eggs and the original current purchase cost');
  await chooseQuantityUnit(page.locator('[data-line-qty-unit]'),'tray');assert.equal((await persisted()).lines[0].qty,'120');assert.match(await page.locator('#q2-total').innerText(),/960,000/);
  await chooseQuantityUnit(page.locator('[data-line-qty-unit]'),'each');await page.locator('[data-line-qty]').fill('50');await chooseQuantityUnit(page.locator('[data-line-qty-unit]'),'tray');
  const fractional=(await persisted()).lines[0];assert.equal(fractional.qty,'50');assert.equal(fractional.qtyUnit,'each');assert.equal(fractional.qtyDisplayUnit,'tray');assert.equal(fractional.qtyExact,undefined);
  assert.equal(await page.locator('[data-line-qty]').inputValue(),'2');assert.match(await page.locator('#q2-total').innerText(),(approved0540?/16,000/:/13,333/),'50 eggs retain exact proportional cost with HALF_UP whole-won display');
  await page.reload();await stage('q2');assert.equal(await page.locator('[data-line-qty]').inputValue(),'2');assert.equal((await persisted()).lines[0].qty,'50');
  await chooseQuantityUnit(page.locator('[data-line-qty-unit]'),'each');assert.equal((await persisted()).lines[0].qty,'50');await page.locator('[data-line-qty]').fill('3600');await chooseQuantityUnit(page.locator('[data-line-qty-unit]'),'tray');assert.equal((await persisted()).lines[0].qty,'3600');assert.equal(await page.locator('[data-line-qty]').inputValue(),'120');
  await page.locator('#section-q3 > .accordion-trigger[data-open=q3]').click();await page.locator('#add-site').click();await page.locator('#site-editor-dialog[open]').waitFor();
 });
 await check('P02_PHONE_KEYBOARD_02_EXPLICIT_3',async()=>{
  await page.locator('#site-name').fill('합성 QA 사업장 A');
  for(const id of ['site-store-phone','site-contact-phone']){
   const field=page.locator('#site-editor .ui-phone-shell[data-phone-for="'+id+'"]');
   await field.click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),id,'empty area of either phone field must start editing');
  }
  await page.keyboard.type('02');
  await page.locator('#site-contact-phone-part2').focus();await page.keyboard.type('234');await page.keyboard.press('Tab');await page.keyboard.type('5678');
  const state=await phoneState();assert.equal(state.value,'02-234-5678');assert.equal(state.valid,true);assert.equal(state.contract?.status,'VALID','product must mount core-backed adapter');
 });
 await check('P03_PHONE_070_PLUS82_REPRESENTATIVE_SYNTHETIC_PASTE',async()=>{
  await phonePaste('07023456789');assert.deepEqual((await phoneState()).parts,['070','2345','6789']);
  const middle=page.locator('#site-contact-phone-part2');await middle.fill('234');assert.equal((await phoneState()).valid,false,'070 middle3 never completed');
  await phonePaste('+82 10 2345 6789');assert.deepEqual((await phoneState()).parts,['010','2345','6789']);
  await page.locator('#site-contact-phone-part3').focus();await page.locator('#site-contact-phone-part3').evaluate(el=>{el.setSelectionRange(1,3);const data=new DataTransfer();data.setData('text/plain','12345678');el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));});
  assert.equal((await phoneState()).value,'010-2345-6789','invalid partial paste must not truncate or overwrite a complete number');
  assert.deepEqual(await page.locator('#site-contact-phone-part3').evaluate(el=>[el.selectionStart,el.selectionEnd]),[1,3]);
  await page.locator('#site-store-phone').evaluate(el=>{const data=new DataTransfer();data.setData('text/plain','15881234');el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));});
  assert.equal(await page.evaluate(()=>OrderPhone.get(document.getElementById('site-store-phone'))),'1588-1234');
 });
 await check('P04_Q3_SAVE_CANCEL_RELOAD_SYNTHETIC_DNS_ADDRESS_PENDING',async()=>{
  await page.locator('#site-email').fill('qa@example.com');await page.locator('#site-name').focus();await emailReady();
  await page.locator('#save-site').click();await closed('site-editor-dialog');
  const saved=(await persisted()).locations;assert.equal(saved.length,1);assert.equal(saved[0].contactPhone,'010-2345-6789');assert.equal(saved[0].storePhone,'1588-1234');assert.equal(saved[0].road,'');assert.equal(saved[0].basicInfoDraft,true,'address pending is not false product completion');
  await editSite(saved[0].id);await page.locator('#site-name').fill('취소할 합성 변경');await page.locator('#cancel-site').click();await closed('site-editor-dialog');assert.deepEqual((await persisted()).locations,saved);
  await page.reload();await stage('q3');assert.deepEqual((await persisted()).locations,saved);
  await editSite(saved[0].id);assert.equal((await phoneState()).value,'010-2345-6789');await page.locator('#cancel-site').click();await closed('site-editor-dialog');
 });
 await check('P04B_FIELD_ERROR_DESCRIPTION_AND_FOCUS_WITHOUT_LAYOUT_SHIFT',async()=>{
  const site=(await persisted()).locations[0];await editSite(site.id);
  const email=page.locator('#site-email'),group=page.locator('#site-editor [data-q3-field="email"]');
  const before=await group.evaluate(el=>el.getBoundingClientRect().height);
  await email.fill('not-an-email');await page.locator('#save-site').click();
  assert.equal(await email.getAttribute('aria-invalid'),'true');
  const note=page.locator('#'+await email.getAttribute('aria-describedby'));
  assert.match(await note.textContent(),/이메일/);
  const metrics=await note.evaluate(el=>({clip:getComputedStyle(el).clipPath,height:el.getBoundingClientRect().height}));
  assert.equal(metrics.clip,'inset(50%)');assert.ok(metrics.height<=1);
  assert.equal(await group.evaluate(el=>el.getBoundingClientRect().height),before);
  assert.equal(await email.evaluate(el=>el===document.activeElement),true);
  await page.locator('#cancel-site').click();await closed('site-editor-dialog');
 });
 await check('P05_Q4_SYNTHETIC_RESTORE_CANCEL_ATOMICITY',async()=>{
  const fixture=q4Fixture();await seedDurable(fixture);await page.reload();await page.locator('[data-open="q4"]').waitFor();await emailReady();
  const prior=(await persisted()).allocations;await editAllocation();await page.locator('[data-qty="0:base"]').fill('11');await page.locator('#q4-regular-cancel').click();await closed('q4-regular-dialog');assert.deepEqual((await persisted()).allocations,prior);
 });
 await check('P06_Q4_SYNTHETIC_RESTORE_SAVE_AND_RELOAD',async()=>{
  await editAllocation();await page.locator('[data-qty="0:base"]').fill('12');await page.locator('#q4-regular-save').click();await closed('q4-regular-dialog');
  assert.equal((await persisted()).allocations[0].qty,'12');await page.reload();await editAllocation();assert.equal(await page.locator('[data-qty="0:base"]').inputValue(),'12');
  const field=page.locator('[data-qty="0:base"]'),descriptor=await field.getAttribute('aria-describedby');
  const note=page.locator('[data-quantity-error="0:base"]');
  assert.ok(descriptor);
  assert.equal(await note.getAttribute('id'),descriptor);
  assert.equal(await note.isVisible(),false);
  await field.fill('');await page.locator('#q4-regular-save').click();
  assert.equal(await field.getAttribute('aria-invalid'),'true');
  assert.equal(await field.getAttribute('aria-describedby'),descriptor);
  assert.ok(await note.evaluate(el=>el.offsetHeight>1&&el.textContent.includes('수량')));
  assert.equal((await persisted()).allocations[0].qty,'12');
  await field.fill('12');await field.press('Tab');
  assert.equal(await field.getAttribute('aria-invalid'),'false');
  assert.equal(await note.isVisible(),false);
  await page.locator('#q4-regular-cancel').click();await closed('q4-regular-dialog');
 });
 await check('P07_Q4_MONTH_31_AND_LAST_REMAIN_DISTINCT_CANCELLED',async()=>{
  const prior=(await persisted()).allocations;await editAllocation();await page.locator('[data-choice="delivery"][data-value="FIXED"]').click();
  const modalFields=page.locator('#q4-regular-fields');
  const controlLayout=()=>modalFields.evaluate(root=>Array.from(root.querySelectorAll('input,button')).filter(el=>el.getClientRects().length).map(el=>[el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight]));
  const layout=await controlLayout();
  await page.locator('[data-combo="period"]').click();
  const overlay=page.locator('#qa-dropdown-host');
  assert.equal(await overlay.evaluate(el=>getComputedStyle(el).position),'absolute');
  assert.deepEqual(await controlLayout(),layout,'opening period menu leaves the fields in their original positions');
  await overlay.locator('[data-combo-choice="period"][data-value="매월"]').click();
  const date=page.locator('[data-month-date="date"]');await date.fill('32');assert.equal(await date.inputValue(),'31');await date.press('Enter');
  await page.locator('[data-combo="date"]').click();await page.locator('[data-combo-choice="date"][data-value="말일"]').click();assert.equal(await date.inputValue(),'말일');
  await page.locator('#q4-regular-cancel').click();await closed('q4-regular-dialog');assert.deepEqual((await persisted()).allocations,prior);
 });
 await check('P07B_Q3_Q4_SAVED_QUANTITIES_CONTACT_ACTIONS_AND_SPACING',async()=>{
  const fixture=multiSiteFixture();
  Object.assign(fixture.allocations[0],{variableQty:true,qtyMin:'8',qtyMax:'12'});
  Object.assign(fixture.allocations[1],{mode:'ONCE',oneTimeDeliveryQty:'17'});
  await seedDurable(fixture);await page.reload();await emailReady();
  const originalViewport=page.viewportSize();
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:844});
   await stage('q3');
   assert.deepEqual(await page.evaluate(()=>{
    const root=document.documentElement,style=getComputedStyle(root);
    return [root.getBoundingClientRect().width,style.scrollbarGutter,style.scrollbarWidth];
   }),[width,'auto','none'],'Q3 keeps the approved viewport without reserved desktop rails');
   const q3Quantities=[];
   for(const allocation of fixture.allocations){
    const card=page.locator(`#q3-site-${allocation.locationId}`);
    const toggle=card.locator(':scope > .accordion-trigger');
    if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
    assert.equal(await card.locator('.q3-contact-grid [data-contact-copy]').count(),1);
    assert.equal(await card.locator('.q3-address-row [data-site-edit]').count(),1);
    const item=card.locator(`[data-q3-item="${allocation.id}"]`);
    q3Quantities.push(await item.locator('[data-q3-summary-fields]').innerText());
    await assertActionSpacing(item);
   }
   assert.deepEqual(q3Quantities,['월 50판 · 1회 8~12판','1회 17판']);
   await page.locator('#q3-sites').screenshot({path:join(evidence,`q3-saved-cards-${width}.png`)});
   await stage('q4');
   const toggle=page.locator('[data-q4-body-toggle="qa-line"]');
   if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
   for(const [index,allocation] of fixture.allocations.entries()){
    const row=page.locator(`[data-allocation="${allocation.id}"]`);
    const quantities=await row.locator('.allocation-quantity .saved-quantity-tag').allTextContents();
    assert.deepEqual(quantities,q3Quantities[index].split(' · '),'the Q4 tags match every Q3 quantity, in order');
    const target=row.locator('[data-delete-allocation]');
    assert.equal(await target.innerText(),'해제');
    const area=await target.boundingBox(),copy=await row.locator('.allocation-summary-copy').boundingBox();
    assert.ok(area.width>=44&&area.height>=44&&area.x-copy.x-copy.width>=7.5,'unlink retains its 44px target and 8px gap from the summary');
    assert.ok(await row.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'delivery row fits its content width');
   }
   await page.locator('#allocations-delivery').screenshot({path:join(evidence,`q4-saved-rows-${width}.png`)});
  }
  await page.setViewportSize(originalViewport);
 });
 await check('P07C_SAVED_STACK_GESTURES_EDIT_TAGS_AND_CANCEL',async()=>{
  const fixture=multiSiteFixture();
  fixture.open='q1';await seedDurable(fixture);await page.reload();await emailReady();await stage('q1');
  const prior=await persisted();
  const sku=page.locator('[data-line-id="qa-line"]');
  assert.deepEqual(await sku.locator('.saved-quantity-tags>span').allTextContents(),['월 200판','월 구매액 1,600,000원']);
  async function swipe(target,dx,dy){
   await target.scrollIntoViewIfNeeded();
   const box=await target.boundingBox();
   const x=box.x+box.width/2,y=box.y+box.height/2;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:5});await page.mouse.up();
  }
  for(const [name,selector] of [['q1','[data-edit="qa-line"]'],['q3','[data-site-edit="qa-site"]'],['q4','[data-q4-edit-line="qa-line"]']]){
   await stage(name);
   if(name!=='q1'){
    const toggle=name==='q3'?page.locator('#q3-site-qa-site > .accordion-trigger'):page.locator('[data-q4-body-toggle="qa-line"]');
    if(name==='q4'){
     if(await toggle.getAttribute('aria-expanded')==='true')await toggle.click();
     await swipe(toggle,-50,2);
     assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    }else if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
   }
   const primary=page.locator(selector);
   if(name==='q4'){
    const commands=page.locator('.q4-item-controls button');
    assert.deepEqual(await commands.allTextContents(),['수정하기','납품 사업장 변경']);
    for(const action of await commands.all())assert.ok((await action.boundingBox()).height>=44);
    const summary=page.locator('[data-allocation="qa-allocation"] .allocation-summary');
    assert.equal(await summary.getAttribute('data-saved-open'),'true');
    await summary.locator('.allocation-summary-copy').click();
    assert.equal(await page.locator('dialog[open]').count(),0,'the site summary is read-only');
    await summary.locator('[data-delete-allocation]').click();
    await page.locator('#q4-delete-confirm[open]').waitFor();
    assert.deepEqual(await page.locator('#q4-delete-confirm').evaluate(el=>{
      const s=getComputedStyle(el);
      return [s.fontFamily.includes('Pretendard'),s.fontSize,s.lineHeight,s.letterSpacing];
    }),[true,'16px','24px','-0.4px']);
    await page.locator('#q4-delete-cancel').click();await closed('q4-delete-confirm');
   }else{
    const row=primary.locator('xpath=ancestor::*[@data-saved-row][1]');
    await swipe(primary,-50,2);
    assert.equal(await row.getAttribute('data-saved-open'),'true');
    assert.equal(await page.locator('dialog[open]').count(),0);
    await swipe(primary,50,2);
    assert.equal(await row.getAttribute('data-saved-open'),'false');
   }
   await primary.click();
   const dialog={q1:'sku-dialog',q3:'site-editor-dialog',q4:'q4-regular-dialog'}[name];
   await page.locator('#'+dialog+'[open]').waitFor();
   await page.locator({q1:'#cancel-sku',q3:'#cancel-site',q4:'#q4-regular-cancel'}[name]).click();await closed(dialog);
  }
  assert.deepEqual((await persisted()).allocations,prior.allocations,'revealing an action and cancelling edits leave the saved allocations unchanged');
  fixture.lines[0].qty='';fixture.lines[0].price='';await seedDurable(fixture);await page.reload();await stage('q1');
  assert.equal(await page.locator('[data-line-id="qa-line"] .saved-quantity-tags').count(),0);
 });
 await check('P08_C28_Q4_MULTISITE_DERIVED_REMAINDER_DIRECT_CAP_CANCEL',async()=>{
  const fixture=multiSiteFixture();await seedDurable(fixture);await page.reload();await emailReady();
  const prior=(await persisted()).allocations;await editAllocation();
  assert.equal(await page.locator('[data-qty="0:monthly"]').inputValue(),'50');assert.equal(await page.locator('[data-qty="1:monthly"]').inputValue(),'150');
  assert.equal(await page.locator('[data-field-group="1-monthly"]').getAttribute('data-quantity-source'),'derived');
  assert.match(await page.locator('[data-monthly-feedback="0"]').innerText(),/남은 수량 :.*150판/);assert.match(await page.locator('[data-monthly-feedback="0"]').innerText(),/전체 수량 :.*총200판/);
  await allocationSite(0);await page.locator('[data-qty="0:monthly"]').fill('60');assert.equal(await page.locator('[data-qty="1:monthly"]').inputValue(),'140');assert.deepEqual((await persisted()).allocations,prior);
  await allocationSite(1);await page.locator('[data-qty="1:monthly"]').fill('150');
  assert.equal(await page.locator('[data-qty="1:monthly"]').inputValue(),'140','MSG0528 bounds direct B input by the same 200-package budget less manual A60');
  assert.deepEqual(await page.evaluate(()=>OrderQ4Review.draft.values.map(v=>v.monthly)),['60','140']);assert.equal(await page.locator('#q4-regular-dialog').evaluate(el=>el.open),true);assert.deepEqual((await persisted()).allocations,prior,'upper correction remains an unconfirmed parent draft');
  await page.locator('#q4-regular-cancel').click();await closed('q4-regular-dialog');assert.deepEqual((await persisted()).allocations,prior);
 });
 await check('P09_Q4_MULTISITE_CONFIRM_DERIVED_SAVE_RELOAD',async()=>{
  await editAllocation();await allocationSite(0);await page.locator('[data-qty="0:monthly"]').fill('60');assert.equal(await page.locator('[data-qty="1:monthly"]').inputValue(),'140');
  await page.locator('#q4-regular-save').click();await closed('q4-regular-dialog');
  const saved=(await persisted()).allocations;assert.deepEqual(saved.map(a=>a.monthlyPlanQty),['60','140']);assert.deepEqual(saved.map(a=>a.monthlyPlanUnit),['tray','tray']);assert.deepEqual(saved.map(a=>a.qty),['10','10'],'monthly distribution never overwrites per-delivery quantity');
  await page.reload();await emailReady();assert.deepEqual((await persisted()).allocations,saved);await editAllocation();assert.equal(await page.locator('[data-qty="0:monthly"]').inputValue(),'60');assert.equal(await page.locator('[data-qty="1:monthly"]').inputValue(),'140');
  await page.locator('#q4-regular-cancel').click();await closed('q4-regular-dialog');
 });
 await check('P10_CONTACT_COPY_SELECT_REVIEW_CANCEL_CONFIRM_RELOAD',async()=>{
  const fixture=multiSiteFixture();fixture.open='q3';
  Object.assign(fixture.locations[1],{contactPhone:'070-2345-6789',email:'qa-target@example.com',storePhone:'02-234-5678',road:'',detail:'',postal:'',addressState:'ADDRESS_UI_PENDING',basicInfoDraft:true});
  await seedDurable(fixture);await page.reload();await emailReady();await stage('q3');
  const source=page.locator('#q3-site-qa-site > .accordion-trigger');if(await source.getAttribute('aria-expanded')!=='true')await source.click();
  const prior=await persisted();
  const openCopy=async()=>{await page.locator('[data-contact-copy="qa-site"]').click();const dialog=page.locator('#q3-contact-copy');await dialog.waitFor({state:'visible'});assert.equal(await dialog.getAttribute('data-copy-stage'),'select');return dialog;};
  const selectCopy=async dialog=>{for(const field of ['contactPhone','email']){await dialog.locator(`label:has([data-contact-copy-field="${field}"])`).click();assert.equal(await dialog.locator(`[data-contact-copy-field="${field}"]`).isChecked(),true);}await dialog.locator('label:has([data-contact-copy-target="qa-site-b"])').click();assert.equal(await dialog.locator('[data-contact-copy-target="qa-site-b"]').isChecked(),true);assert.deepEqual(await persisted(),prior,'selecting copy fields and targets cannot write committed state');};
  const reviewCopy=async dialog=>{await selectCopy(dialog);await dialog.locator('[data-copy-apply]').click();assert.equal(await dialog.getAttribute('data-copy-stage'),'review');assert.deepEqual(await dialog.locator('[data-copy-value="before"] dd').allTextContents(),['070-2345-6789','qa-target@example.com']);assert.deepEqual(await dialog.locator('[data-copy-value="after"] dd').allTextContents(),['010-2345-6789','qa@example.com']);assert.deepEqual(await persisted(),prior,'reviewing contact changes cannot write committed state');};
  let dialog=await openCopy();await selectCopy(dialog);await dialog.locator('[data-copy-cancel]').click();await closed('q3-contact-copy');await dialog.waitFor({state:'detached'});assert.deepEqual(await persisted(),prior,'cancel in selection leaves all committed fields unchanged');
  dialog=await openCopy();await reviewCopy(dialog);await dialog.locator('[data-copy-cancel]').click();await closed('q3-contact-copy');await dialog.waitFor({state:'detached'});assert.deepEqual(await persisted(),prior,'cancel in review leaves all committed fields unchanged');
  dialog=await openCopy();await reviewCopy(dialog);await dialog.locator('[data-copy-apply]').click();await dialog.waitFor({state:'detached'});
  const confirmed=await persisted(),expected=structuredClone(prior);expected.locations[1].contactPhone='010-2345-6789';expected.locations[1].email='qa@example.com';expected.allocationRevision=prior.allocationRevision+1;
  assert.deepEqual(confirmed,expected,'one confirmation updates only the selected target fields in a single save');
  assert.notEqual(confirmed.locations[1].mailboxVerified,true);assert.equal(confirmed.locations[1].basicInfoDraft,true);assert.equal(confirmed.locations[1].addressState,'ADDRESS_UI_PENDING');
  assert.equal(await page.locator('#q3-site-qa-site-b').getAttribute('data-complete'),'false');assert.equal(await page.locator('#section-q3').getAttribute('data-complete'),'false','copying contacts must not complete an address-pending site');
  await page.reload();await emailReady();await stage('q3');assert.deepEqual((await persisted()).locations,expected.locations);assert.deepEqual((await persisted()).allocations,expected.allocations);
  assert.equal(await page.locator('#q3-site-qa-site-b').getAttribute('data-complete'),'false');assert.equal(await page.locator('#section-q3').getAttribute('data-complete'),'false');
 });
 await check('B01_CODE1_GUEST_RANDOM_MOTION_AND_REST_INTERVAL',async()=>{
  const brandPage=await context.newPage();
  try{
   await brandPage.emulateMedia({reducedMotion:'no-preference'});await brandPage.goto(base);
   const brand=brandPage.locator('.header>.brand'),svg=brand.locator('svg.brand-mark[data-code1-jelly]');
   await brand.scrollIntoViewIfNeeded();await brandPage.waitForFunction(()=>document.documentElement.dataset.storageReady==='true');
   await svg.evaluate(el=>{window.__orderBrandTrace=[];el.addEventListener('code1:statechange',e=>window.__orderBrandTrace.push(e.detail));});
   await brand.press('Enter');
   await brandPage.waitForFunction(()=>window.__orderBrandTrace.some(s=>s.playing));
   await brandPage.waitForFunction(()=>window.__orderBrandTrace.some(s=>!s.playing&&s.nextIn>=9900&&s.nextIn<=15000));
   assert.equal(await brandPage.locator('[role=menu]:visible').count(),0);
  }finally{await brandPage.close();}
 });
 await check('P11_BROWSER_ERRORS_NETWORK_SCOPE_AND_MOBILE_OVERFLOW',async()=>{
  assert.deepEqual(pageErrors,[]);assert.deepEqual(externalBlocked,[]);assert.deepEqual(transportErrors,[]);assert.ok(network.length>0,'the DNS transport fixture must actually have been exercised');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 });
 report.status='PASS';
}catch(error){report.status='FAIL';report.error=String(error.stack||error);process.exitCode=1;if(page)await page.screenshot({path:join(evidence,'failure.png'),fullPage:true}).catch(()=>{});
}finally{
 await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));
 await mkdir(evidence,{recursive:true});await writeFile(join(evidence,'product.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}
