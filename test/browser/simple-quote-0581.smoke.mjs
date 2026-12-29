/** MSG0583 candidate browser contract (file name retained for the existing CI entry). The normal built main.mjs selects
 * ?mode=simple; no replacement app, auth provider, calculator or backend.
 * CI owns browser launch. These checks do not authorize merge or deployment. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {dirname,resolve,join,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chooseQuantityUnit} from './approved-contract-helpers.mjs';
import {closedAfterExplicitDiscard} from './modal-test-helpers.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),dist=join(root,'dist');
const evidence=resolve(process.env.ORDER_SIMPLE0581_EVIDENCE_DIR||join(root,'browser-evidence/simple-quote-0581'));
const SIMPLE_KEY='order_simple_prework_0581',DETAIL_KEY='order_q1_q4_v1',LEGACY_KEY='order_v015R2_draft';
const SNAPSHOT='MASTER-UI-MOTION-FEEDBACK-20261112-R1',hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const report={schemaVersion:1,message:'MSG0583',snapshot:SNAPSHOT,status:'NOT_RUN',classification:'ACTUAL_BUILT_PR17_SIMPLE_CANDIDATE_NATIVE_STORAGE_OFFICIAL_REGION_REFERENCE_SYNTHETIC_IME_NO_PROVIDER',checks:[],pageErrors:[],unexpectedNetwork:[],captures:[],
 notCovered:['REAL_AUTH_PROVIDER','BUSINESS_VERIFICATION','REAL_CONSULTATION_OR_CUSTOMER_CONTACT','REAL_QUOTE_BACKEND','USER_OS','REAL_IME_DEVICE','VISUAL_ACCEPTANCE','APPROVED_QA_SHELL_BINDING','MAIN_MERGE','PRODUCTION_DEPLOYMENT']};
report.supersedes={SQ01:'S83_01 detailed regression retained',SQ02:'S83_02 simple add action removed; detailed add retained',SQ03:'S83_09 namespace isolation retained',SQ04:'S83_02_06 explicit current successful interest event only',SQ05:'S83_07_08 separate raw unknown monthly budget and known arithmetic',SQ06:'S83_12_15 official two-level choices replace new freeform values; legacy raw preserved',SQ07:'S83_16 same FLEX raw intent inline',SQ08:'S83_16 same FIXED/ONCE intent inline',SQ09:'S83_17 child calendar open/nav/cancel zero retained',SQ10:'REMOVED parent order dialog; S83_18 selection commits directly',SQ11:'S83_18_19 direct selected day or complete Enter/blur one; duplicate zero',SQ12:'S83_21 missing cost and unknown budget cannot prove quote',SQ13:'REMOVED customer add/auth path; no fabricated hidden-button auth coverage',SQ14:'S83_19 partial date inline',SQ15:'S83_11_12 confirmed positive count; transient blank writes zero and stable identities retained'};
let browser,server,base,browserTime;
const ready=p=>p.waitForFunction(()=>document.documentElement.dataset.storageReady==='true'&&document.documentElement.dataset.storagePending!=='true');
const envelope=(p,key=SIMPLE_KEY)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),key);
const raw=(p,key=SIMPLE_KEY)=>p.evaluate(key=>localStorage.getItem(key),key);
const writes=(p,key=SIMPLE_KEY)=>p.evaluate(key=>window.__simple0581Writes.filter(row=>row.key===key).length,key);
const inspect=p=>p.evaluate(()=>window.OrderSimpleQuoteReview.inspect());
async function stage(p,key){const trigger=p.locator(`.accordion-trigger[data-open="${key}"]`);if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();await p.waitForFunction(key=>document.querySelector(`#section-${key}`)?.dataset.open==='true'&&!document.querySelector(`#body-${key}>div`)?.inert,key);}
async function start(p,mode='simple'){
 const simple=mode==='simple',entry=new URL(p.url());
 assert.equal(entry.searchParams.get('mode'),simple?'simple':null);
 await p.locator('[data-mf-intro="4"]').click();
 await p.locator(simple?'.intro-modes .simple':'.intro-modes .detail').click();
 if(!simple)assert.equal(await p.locator('#guest-access[open],#guest-detailed').count(),0);
 await p.locator('#page-form.active').waitFor();
 assert.equal(new URL(p.url()).search,entry.search);
 assert.equal(new URL(p.url()).hash,'#/form');
 assert.equal(await p.locator('html').getAttribute('data-quote-mode')==='simple',simple);
}
async function known(p,{quantity='17',price='8000'}={}){
 await start(p);
 for(const [field,value]of [['housing','4'],['size','특란'],['pack','30']])await p.locator(`[data-pick="${field}"][data-value="${value}"]`).click();
 await p.locator('[data-line-qty]').waitFor();await p.locator('[data-line-qty]').fill(quantity);await p.locator('[data-line-price]').fill(price);
 await p.waitForFunction(({key,quantity,price})=>{const e=JSON.parse(localStorage.getItem(key)||'null');return document.documentElement.dataset.storagePending!=='true'&&e?.data.lines.length===1&&e.data.lines[0].qty===quantity&&e.data.lines[0].price===price;},{key:SIMPLE_KEY,quantity,price});
}
const moneyText=async locator=>(await locator.locator('.order-counter-value').count()?locator.locator('.order-counter-value'):locator).innerText();
const simple=async p=>(await envelope(p)).data.simpleQuote;
const waitSimple=(p,path,value)=>p.waitForFunction(({key,path,value})=>{let current=JSON.parse(localStorage.getItem(key)||'null')?.data.simpleQuote;for(const part of path.split('.'))current=current?.[part];return document.documentElement.dataset.storagePending!=='true'&&JSON.stringify(current)===JSON.stringify(value);},{key:SIMPLE_KEY,path,value});
async function unknown(p){await start(p);await p.locator('#simple-spec-unknown').click();await waitSimple(p,'specUnknown',true);assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');}
async function unknownQ2(p,qty='23'){await unknown(p);assert.equal(await p.locator('#q1-next').isVisible(),false);await stage(p,'q2');await p.locator('[data-simple-unknown-qty]').fill(qty);await waitSimple(p,'unknownMonthly.qty',qty);}
async function editSku(p){await stage(p,'q1');await p.locator('#added-lines [data-edit]').click();await p.locator('#sku-dialog[open]').waitFor();}
async function confirmSku(p){await p.locator('#commit-sku').click();await p.locator('#sku-dialog').waitFor({state:'hidden'});await ready(p);}
async function switchUnknown(p){await editSku(p);await p.locator('#simple-spec-unknown').click();await confirmSku(p);await waitSimple(p,'specUnknown',true);}
const shared=p=>p.locator('#simple-shared-region-host');
async function selectRegion(p,rootCode='1100000000',leafCode='1168000000',host=shared(p)){
 const query=host.locator('[data-region-query="root"]');await query.fill('');
 // Clearing an already empty input may emit no input event; use its real list toggle.
 if(await query.getAttribute('aria-expanded')!=='true')await host.locator('[data-region-toggle="root"]').click();
 await host.locator('[data-region-list="root"]').waitFor({state:'visible'});await host.locator(`[data-region-option="${rootCode}"]`).click();
 if(rootCode!==leafCode)await host.locator(`[data-region-option="${leafCode}"]`).click();await ready(p);
}
async function region(p,{count='1',rootCode='1100000000',leafCode='1168000000'}={}){await stage(p,'q3');await p.locator('#simple-site-count').fill(count);await p.locator('#simple-site-count').press('Enter');await ready(p);await selectRegion(p,rootCode,leafCode);await waitSimple(p,'sharedRegionSelection.leafCode',leafCode);}
async function order(p,kind='ONCE',basis=''){await stage(p,'q4');await p.locator(`[data-simple-kind="${kind}"]`).click();await waitSimple(p,'orderKind',kind);if(basis){await p.locator(`[data-simple-basis="${basis}"]`).click();await waitSimple(p,'flexBasis',basis);}}
async function dateField(p){const field=p.locator('#simple-preferred-date[data-order-date-field][data-readonly="false"]');assert.equal(await field.count(),1,'one real inline editable date owner');return field;}
async function dateParts(p){const field=await dateField(p);return Object.fromEntries(await Promise.all(['year','month','day'].map(async key=>[key,await field.locator(`[data-order-date-part="${key}"]`).inputValue()])));}
async function clearPreferredDay(p){
 const field=await dateField(p);
 assert.equal(await p.locator('#simple-date-clear').count(),0);
 const day=field.locator('[data-order-date-part="day"]');
 await day.fill('');await day.press('Enter');
 await waitSimple(p,'preferredDate','');
}
async function chooseDate(p,key=null){const field=await dateField(p);await field.locator('[data-order-calendar-open]').click();const day=p.locator(key?`#order-common-calendar[open] [data-order-calendar-key="${key}"]`:'#order-common-calendar[open] [data-order-calendar-key]:not([disabled])').first();const selected=await day.getAttribute('data-order-calendar-key');assert.match(selected,/^\d{4}-\d{2}-\d{2}$/);await day.click();await p.locator('#order-common-calendar').waitFor({state:'hidden'});await waitSimple(p,'preferredDate',selected);return selected;}
function legacyEnvelope({count='0',unknown=true,interest=false}={}){return {schemaVersion:9,generation:'qa-schema9-original',revision:7,state:'data',data:{lines:[{id:'legacy-simple-line',housing:'4',size:'대란',pack:'30',qty:'6050',qtyUnit:'each',qtyDisplayUnit:'tray',price:'10000'}],current:'legacy-simple-line',locations:[],allocations:[],open:'q1',allocationRevision:0,simpleQuote:{version:'provisional-0581-1',snapshotId:'ORDER-PARTIAL-20261112-063305-R1',specUnknown:unknown,consultationInterest:interest,monthlyScope:'UNCONFIRMED',siteCount:count,regionsDiffer:false,sharedRegion:'서울특별시 관악구 신림동',sites:[],orderKind:'ONCE',flexBasis:'MONTH',preferredDate:''}},receipts:[],migration:null,updatedAt:1794430000000};}
async function seedLegacy(p,value){await p.goto(base+'/__simple0583-fixture');await p.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:SIMPLE_KEY,value});await p.goto(base+'/?mode=simple#/home');await ready(p);}
async function holdSave(p){await p.evaluate(()=>{window.__qaLockHeld=false;window.__qaHeldLock=navigator.locks.request('order-simple-prework-0581',()=>new Promise(resolve=>{window.__qaReleaseLock=resolve;window.__qaLockHeld=true;}));});await p.waitForFunction(()=>window.__qaLockHeld===true);}
async function releaseSave(p){await p.evaluate(async()=>{window.__qaReleaseLock();await window.__qaHeldLock;});await ready(p);}
async function noFalseProof(p){const view=await inspect(p),purchase=view.document.groups.find(group=>group.id==='purchase'),comparison=view.document.groups.find(group=>group.id==='comparison');assert.equal(view.verdict.proofBlocked,true);assert.equal(comparison.currentCost,null);assert.equal(comparison.quoteCost,null);assert.equal(comparison.proof.amountAllowed,false);assert.equal(view.input.authentication,'UNKNOWN');assert.equal(view.input.businessVerification,'UNKNOWN');return {view,purchase,comparison};}
async function capture(p,id){const file=id+'.png';await p.screenshot({path:join(evidence,file),fullPage:true});report.captures.push(file);}
async function check(id,fn,{mode='simple',width=390,authenticated=mode==='detailed'}={}){
 const row={id,status:'RUNNING'},context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});report.checks.push(row);let p;
 try{
  context.on('page',tab=>tab.on('pageerror',error=>report.pageErrors.push({id,error:String(error)})));
  if(authenticated)await context.addInitScript(()=>{window.ORDER_BRAND_ACCOUNT_CONTEXT={authenticated:true};});
  await context.addInitScript(({clock,keys})=>{
   const NativeDate=Date,instant=NativeDate.parse(clock);window.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[instant]));}static now(){return instant;}};
   window.__simple0581Writes=[];const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){const result=original.call(this,key,value);if(this===localStorage&&keys.includes(String(key)))window.__simple0581Writes.push({key:String(key)});return result;};
  },{clock:browserTime,keys:[SIMPLE_KEY,DETAIL_KEY]});
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===base&&request.method()==='GET'){
    if(authenticated&&url.pathname==='/api/order/features')return route.fulfill({json:{orderMenu:true}});
    return route.continue();
   }
   report.unexpectedNetwork.push({id,method:request.method(),url:url.origin+url.pathname});return route.abort('blockedbyclient');
  });
  p=await context.newPage();p.setDefaultTimeout(12000);await p.goto(`${base}/${mode==='simple'?'?mode=simple':''}#/home`);await ready(p);await p.bringToFront();
  await fn({p,context,row});row.status='PASS';
 }catch(error){row.status='FAIL';row.error=String(error.stack||error);process.exitCode=1;if(p)await p.screenshot({path:join(evidence,id+'-FAIL.png'),fullPage:true}).catch(()=>{});}
 finally{await context.close();await writeFile(join(evidence,'progress.json'),JSON.stringify(report,null,2)+'\n');console.log(id+' '+row.status);}
}

try{
 await mkdir(evidence,{recursive:true});report.build=JSON.parse(await readFile(join(dist,'build-identity.json'),'utf8'));assert.equal(report.build.scope,'INTEGRATED_PRODUCT');
 const referenceBytes=await readFile(join(dist,'assets/iana-reference.json')),reference=JSON.parse(referenceBytes),collected=Date.parse(reference.manifest?.collectedAt);assert.ok(Number.isFinite(collected));browserTime=new Date(collected+1000).toISOString();
 report.clock={asOf:browserTime,basis:'CURRENT_BUILT_IANA_COLLECTED_AT_PLUS_1000MS',ianaVersion:reference.manifest.version,ianaSha256:hash(referenceBytes)};
 report.sourceHashes=[];for(const path of ['test/browser/simple-quote-0581.smoke.mjs','web/main.mjs','web/app.mjs','web/simple-quote-ui.mjs','web/calculator-period.mjs','web/simple-quote-contract.mjs','web/storage.mjs','web/date-field.mjs','web/simple-region-ui.mjs','web/quote-mode-switch.mjs','web/region-reference.mjs','web/date-field.css']){const bytes=await readFile(join(root,path));report.sourceHashes.push({path,bytes:bytes.length,sha256:hash(bytes)});}
 const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2'},actual=await realpath(dist);
 server=createServer(async(req,res)=>{try{assert.equal(req.method,'GET');const url=new URL(req.url,'http://localhost');if(url.pathname==='/__simple0583-fixture'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end('<!doctype html><title>Test-only storage setup</title>');return;}const path=await realpath(resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname)));if(!path.startsWith(actual+sep))throw Error('PATH_OUTSIDE_DIST');res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','cache-control':'no-store'}).end(await readFile(path));}catch{res.writeHead(404).end('Not found');}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});report.runtime={browser:browser.version(),node:process.version,platform:process.platform};report.status='RUNNING';


 for(const [mode,width] of [['simple',390],['detailed',1440]]){
  await check('S85_FORM_RETURN_'+mode.toUpperCase(),async({p,row})=>{
   const prefix=mode==='simple'?'?mode=simple&':'?';
   await p.goto(base+'/'+prefix+'step=review#/form');await ready(p);
   await p.locator('#page-form.active').waitFor();
   assert.equal(await p.locator('.quote-tools,#form-back,#input-review-open,#input-review-dialog,#input-review-save,#input-review-result').count(),0);
   assert.equal(await p.locator('#quote-mode-switch').isVisible(),false);
   assert.equal(await p.locator('#page-form').getByRole('button',{name:/^(처음으로(?: 돌아가기)?|입력 내용 검토|(?:상세|간편) 견적으로 전환)$/}).count(),0);
   const sections=p.locator('#page-form > .stack > .accordion');
   assert.deepEqual(await sections.evaluateAll(nodes=>nodes.map(el=>el.id)),['section-q1','section-q2','section-q3','section-q4']);
   if(mode==='simple'){
    assert.equal(await p.locator('#save-checkpoint').isDisabled(),true);
    const initial=await raw(p),n=await writes(p);
    await p.locator('#save-checkpoint').evaluate(button=>button.onclick());
    assert.equal(await raw(p),initial);assert.equal(await writes(p),n);
    assert.equal(await p.locator('#to-result').innerText(),'미완료 항목 4개 확인');
   }
   assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');
   assert.equal(new URL(p.url()).searchParams.has('step'),false);
   for(const [name,value] of [['housing','4'],['size','특란'],['pack','30']]){
    await p.locator('[data-pick="'+name+'"][data-value="'+value+'"]').click();
   }
   await ready(p);
   await p.goto(base+'/'+prefix+'step=q2#/form');await ready(p);
   await p.waitForFunction(()=>document.querySelector('#section-q2').dataset.open==='true');
   await p.locator('[data-line-qty]').fill('17');await p.locator('[data-line-price]').fill('8000');await ready(p);
   const key=mode==='simple'?SIMPLE_KEY:DETAIL_KEY,before=await raw(p,key);
   async function checkPurchase(){
    assert.equal(await p.locator('[data-line-qty]').inputValue(),'17');
    assert.equal(await p.locator('[data-line-qty-unit]').inputValue(),'tray');
    assert.equal((await p.locator('[data-line-price]').inputValue()).replaceAll(',',''),'8000');
    assert.match(await moneyText(p.locator('#q2-total')),/136,000/);
   }
   await p.locator('#q2-back').click();await p.waitForFunction(()=>document.querySelector('#section-q1').dataset.open==='true');
   await stage(p,'q2');await checkPurchase();
   assert.equal(await raw(p,key),before);await capture(p,'form-return-'+mode+'-'+width);
   await p.goto(base+'/'+prefix+'step=review#/form');await ready(p);
   assert.equal(new URL(p.url()).searchParams.has('step'),false);
   assert.equal(await p.locator('dialog[open]').count(),0);
   const save=p.locator('#save-checkpoint'),result=p.locator('#to-result');
   if(mode==='simple'){
    const n=await writes(p),partial=await raw(p);
    assert.deepEqual(await sections.evaluateAll(nodes=>nodes.filter(el=>el.dataset.complete==='false').map(el=>el.id)),['section-q3','section-q4']);
    assert.equal(await save.isDisabled(),true);
    await save.evaluate(button=>button.onclick());
    assert.equal(await raw(p),partial);assert.equal(await writes(p),n);
   }else{
    await save.click();
    await p.waitForFunction(()=>document.querySelector('#checkpoint-status').dataset.state==='saved');
   }
   await p.reload();await ready(p);
   await stage(p,'q2');await checkPurchase();
   assert.match(await result.innerText(),/^미완료 항목 \d+개 확인$/);
   await result.click();
   assert.equal(await p.locator('#page-result').isVisible(),false);
   assert.match(await p.locator('#to-result').innerText(),/미완료|확인/);
   if(mode==='simple'){
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.equal(await p.locator('#simple-region-root').evaluate(input=>document.activeElement===input),true,
     'The result action must leave focus on the first missing region');
   }
   row.observed={width,mode,groups:4,q1Guard:true,restoredQuantity:'17판',packPrice:'8000',incompleteSaveBlocked:mode==='simple',saveReceipt:mode==='detailed',invalidResultBlocked:true};
  },{mode,width});
 }
 await check('SIMPLE_COMPLETED_CHECKPOINT_AND_TRANSIENT_EDIT',async({p})=>{
  await known(p);await region(p);await order(p);await ready(p);
  const n=await writes(p),before=await envelope(p);
  assert.equal(await p.locator('#save-checkpoint').isEnabled(),true);
  assert.equal(await p.locator('#page-form > .stack > .accordion[data-complete=true]').count(),4);
  assert.equal(await p.locator('#to-result').innerText(),'납품가 비교 결과 보기');
  await p.locator('#save-checkpoint').click();
  await p.waitForFunction(()=>document.querySelector('#checkpoint-status').dataset.state==='saved');
  assert.equal(await writes(p),n+1);
  const saved=await envelope(p);assert.equal(saved.revision,before.revision+1);
  assert.deepEqual(saved.data.lines,before.data.lines);assert.deepEqual(saved.data.simpleQuote,before.data.simpleQuote);
  await stage(p,'q3');
  assert.ok(await p.locator('#add-site').isHidden(),'guest simple mode uses the region selector');
  await p.locator('#simple-site-count').fill('');
  await p.locator('#simple-site-count').blur();
  assert.equal(await p.locator('#simple-site-count').inputValue(),'');
  assert.equal(await p.locator('#simple-site-count').getAttribute('aria-invalid'),'true');
  await p.locator('#simple-regions-differ').click();
  assert.equal(await p.locator('#simple-regions-differ').isChecked(),false);
  assert.equal(await p.locator('#save-checkpoint').isDisabled(),true);
  assert.equal(await p.locator('#to-result').innerText(),'미완료 항목 1개 확인');
  await p.locator('#save-checkpoint').evaluate(button=>button.onclick());
  assert.equal(await writes(p),n+1);assert.deepEqual(await envelope(p),saved);
  await p.reload();await ready(p);
  assert.equal(await p.locator('#save-checkpoint').isEnabled(),true);
 });
 await check('SIMPLE_WHEEL_REQUIRES_FOCUS_AND_POINTER',async({p})=>{
  await known(p);await region(p);await stage(p,'q4');
  const method=p.locator('#simple-order-kinds [role=listbox]'),basis=p.locator('#simple-flex-basis [role=listbox]');
  const before=await raw(p),n=await writes(p);
  await method.focus();await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');
  assert.ok(await method.evaluate(n=>n===document.activeElement&&n.matches(':focus-visible')&&
    getComputedStyle(n.closest('.period-track'),'::before').outlineStyle==='none'));
  assert.equal(await p.locator('dialog[open]').count(),0);
  assert.equal(await raw(p),before);assert.equal(await writes(p),n);
  await method.blur();await method.hover();await p.mouse.wheel(0,100);
  await p.waitForTimeout(300); // Let native snap and the 115ms scroll fallback finish.
  assert.equal(await raw(p),before);assert.equal(await writes(p),n);
  await method.focus();await method.hover();await p.mouse.wheel(0,100);await waitSimple(p,'orderKind','FLEX');
  const selected=await raw(p);
  await basis.hover();await p.mouse.wheel(0,100);await p.waitForTimeout(300);
  assert.equal(await raw(p),selected);assert.equal(await writes(p),n+1);
  assert.equal((await simple(p)).flexBasis,'DAILY');
  await basis.focus();await basis.hover();await p.mouse.wheel(0,100);await waitSimple(p,'flexBasis','TWO_THREE_DAYS');
  assert.equal(await writes(p),n+2);
 },{width:1440});
 await check('SIMPLE_Q4_HEADING_TOGGLES_WITHOUT_SUBMITTING',async({p})=>{
  await known(p);await region(p);await stage(p,'q4');
  const heading=p.locator('#section-q4 > .accordion-trigger[data-open=q4]'),final=p.locator('#to-result');
  const method=p.locator('#simple-order-kinds [role=listbox]'),basis=p.locator('#simple-flex-basis [role=listbox]');
  async function toggle(key,open){
   if(key)await p.keyboard.press(key);else await heading.click();
   await p.waitForFunction(open=>document.querySelector('#section-q4').dataset.open===String(open),open);
   await p.evaluate(async()=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await frame();
    await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.target?.matches?.('.t-acc-panel')).map(a=>a.finished));
    await frame();await frame();await frame();
   });
   assert.ok(await heading.evaluate(el=>document.activeElement===el));
  }
  const empty=await raw(p),n=await writes(p);
  await toggle(null,false);await toggle('Enter',true);await toggle('Space',false);
  assert.equal(await raw(p),empty);assert.equal(await writes(p),n);
  assert.equal(await method.locator('[aria-selected=true]').count(),0);
  assert.notEqual(await method.getAttribute('aria-invalid'),'true');
  await final.click();
  assert.ok(await method.evaluate(el=>document.activeElement===el&&el.getAttribute('aria-invalid')==='true'));
  assert.equal(await p.locator('#err-q4').textContent(),'주문 유형을 선택해주세요');
  assert.equal(await p.locator('#simple-order-kinds .period-placeholder').textContent(),await p.locator('#err-q4').textContent());
  assert.equal(await raw(p),empty);
  await p.locator('[data-simple-kind="FLEX"]').click();await waitSimple(p,'orderKind','FLEX');
  await toggle(null,false);
  assert.equal(await basis.locator('[aria-selected=true]').getAttribute('data-simple-basis'),'DAILY');
  assert.notEqual(await basis.getAttribute('aria-invalid'),'true');
  assert.deepEqual(await basis.locator('[role=option]').allTextContents(),['매일','2 ~ 3일','1주 단위','2주 단위','월 단위']);
  await toggle('Enter',true);
  assert.equal(await writes(p),n+1);
  await p.locator('[data-simple-basis="WEEK"]').click();await waitSimple(p,'flexBasis','WEEK');
  const selected=await raw(p);
  await toggle(null,false);await toggle('Space',true);
  assert.equal(await basis.locator('[aria-selected=true]').getAttribute('data-simple-basis'),'WEEK');
  assert.notEqual(await basis.getAttribute('aria-invalid'),'true');
  assert.equal(await raw(p),selected);assert.equal(await writes(p),n+2);
  assert.equal(await p.locator('#page-result.active,dialog[open]').count(),0);
 });
 await check('SIMPLE_FLEX_INCOMPLETE_AND_CHECKPOINT_RETRY',async({p})=>{
  await known(p);await region(p);await order(p,'FLEX');
  assert.equal((await simple(p)).flexBasis,'DAILY');
  // A previously saved incomplete input stays pending until explicitly corrected.
  const unfinished=await envelope(p);
  unfinished.data.simpleQuote.flexBasis='';
  await p.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SIMPLE_KEY,raw:JSON.stringify(unfinished)});
  await p.reload();await ready(p);
  assert.equal(await raw(p),JSON.stringify(unfinished));
  assert.equal(await writes(p),0);
  const checkpoint=p.locator('#save-checkpoint'),result=p.locator('#to-result');
  assert.equal(await checkpoint.isDisabled(),true);
  assert.equal(await result.innerText(),'미완료 항목 1개 확인');
  await result.click();
  assert.equal(await p.locator('#page-result.active').count(),0);
  assert.match(await p.locator('#err-q4').textContent(),/주문 주기를 선택해 주세요/);
  assert.equal(await p.locator('#section-q4').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  assert.equal(await p.locator('#section-q4').getAttribute('data-open'),'true');
  const basis=p.locator('#simple-flex-basis [role=listbox]');
  assert.equal(await basis.getAttribute('aria-invalid'),'true');
  assert.equal(await basis.evaluate(node=>document.activeElement===node),true);
  assert.equal(await basis.locator('[aria-selected=true]').count(),0);
  await p.locator('[data-simple-basis="MONTH"]').click();await waitSimple(p,'flexBasis','MONTH');
  const original=await raw(p),n=await writes(p);
  await p.evaluate(key=>{
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){
    if(this===localStorage&&k===key){Storage.prototype.setItem=set;throw new DOMException('Synthetic quota failure','QuotaExceededError');}
    return set.call(this,k,v);
   };
  },SIMPLE_KEY);
  await checkpoint.click();await p.waitForFunction(()=>document.querySelector('#checkpoint-status').dataset.state==='failed');
  assert.equal(await raw(p),original);assert.equal(await writes(p),n);
  assert.equal(await checkpoint.isEnabled(),true);await checkpoint.click();
  await p.waitForFunction(()=>document.querySelector('#checkpoint-status').dataset.state==='saved');
  assert.equal(await writes(p),n+1);assert.equal((await simple(p)).flexBasis,'MONTH');
 },{width:320});
 await check('S83_01_DETAILED_DEFAULT_MULTI_SKU_CURRENT_WRITE_SCHEMA10',async({p})=>{
  assert.notEqual(await p.locator('html').getAttribute('data-quote-mode'),'simple');await start(p,'detailed');
  for(const [field,value]of [['housing','4'],['size','특란'],['pack','30']])await p.locator(`[data-pick="${field}"][data-value="${value}"]`).click();
  await p.locator('[data-line-qty]').fill('17');await p.locator('[data-line-price]').fill('8000');await ready(p);
  assert.equal((await envelope(p,DETAIL_KEY)).schemaVersion,10);assert.equal((await envelope(p,DETAIL_KEY)).data.lines[0].qty,'17');assert.equal(await raw(p),null);
  await stage(p,'q1');await p.locator('#add-line').click();await p.locator('#sku-dialog[open]').waitFor();assert.equal(await p.locator('#simple-site-count').count(),0);
 },{mode:'detailed'});
 await check('S83_02_UNKNOWN_SELECTION_STAYS_Q1_OPTIONAL_INTEREST_NO_ADD',async({p})=>{
  await unknown(p);assert.equal(await p.locator('#added-lines .sku-entry').count(),1);assert.equal(await p.locator('#simple-consultation-interest').isChecked(),false);assert.equal(await p.locator('#add-line').isVisible(),false);
  const state=(await envelope(p)).data;assert.equal(state.lines.length,1);for(const key of ['housing','size','pack','price'])assert.equal(state.lines[0][key],'');
  assert.equal(state.simpleQuote.siteCount,'1');assert.equal(state.simpleQuote.siteCountConfirmed,true);assert.equal(state.simpleQuote.version,'provisional-0583-1');
  await capture(p,'candidate-q1-unknown-390');assert.equal(await p.locator('#q1-next').isVisible(),false);await stage(p,'q2');await p.locator('[data-simple-unknown-qty]').waitFor({state:'visible'});assert.equal((await simple(p)).consultationInterest,false);
 });
 await check('S83_03_EXPLICIT_CHECK_WAITS_FOR_MATCHING_SUCCESS',async({p})=>{
  await unknown(p);await holdSave(p);await p.locator('#simple-consultation-interest').check();await p.waitForFunction(()=>document.documentElement.dataset.storagePending==='true');assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');assert.equal((await simple(p)).consultationInterest,false);
  await releaseSave(p);await waitSimple(p,'consultationInterest',true);await p.waitForFunction(()=>document.querySelector('#section-q2').dataset.open==='true');
  await stage(p,'q1');await p.locator('#simple-consultation-interest').uncheck();await waitSimple(p,'consultationInterest',false);assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');
 });
 await check('S83_04_RAPID_CHECK_UNCHECK_INVALIDATES_LATE_ADVANCE',async({p})=>{
  await unknown(p);await holdSave(p);await p.locator('#simple-consultation-interest').check();await p.locator('#simple-consultation-interest').uncheck();await releaseSave(p);await waitSimple(p,'consultationInterest',false);assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');
 });
 await check('S83_05_FAILED_SAVE_NEVER_ADVANCES_OR_CLAIMS_ACCEPTED',async({p})=>{
  await unknown(p);const before=await raw(p),n=await writes(p);await p.evaluate(key=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)throw new DOMException('Synthetic test storage quota failure','QuotaExceededError');return original.call(this,k,v);};},SIMPLE_KEY);
  await p.locator('#simple-consultation-interest').check();await p.waitForFunction(()=>document.documentElement.dataset.storageStatus==='WRITE_FAILED');await ready(p);assert.equal(await raw(p),before);assert.equal(await writes(p),n);assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');assert.equal((await inspect(p)).authStatus,'UNAVAILABLE');
 });
 await check('S83_06_RESTORE_PRECHECKED_AND_EDITOR_CANCEL_CONFIRM',async({p})=>{
  await seedLegacy(p,legacyEnvelope({count:'1',interest:true}));const legacy=await raw(p);await start(p);assert.equal(await p.locator('#simple-consultation-interest').isChecked(),true);assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');assert.equal(await raw(p),legacy);assert.equal(await writes(p),0);
  await p.locator('#simple-consultation-interest').uncheck();await waitSimple(p,'consultationInterest',false);await editSku(p);const before=await raw(p),n=await writes(p);await p.locator('#simple-consultation-interest').check();assert.equal(await raw(p),before);await p.locator('#cancel-sku').click();await closedAfterExplicitDiscard(p,'sku-dialog');assert.equal(await raw(p),before);assert.equal(await writes(p),n);
  await editSku(p);await p.locator('#simple-consultation-interest').check();assert.equal(await p.locator('#section-q1').getAttribute('data-open'),'true');await confirmSku(p);await waitSimple(p,'consultationInterest',true);assert.equal(await writes(p),n+1);await p.waitForFunction(()=>document.querySelector('#section-q2').dataset.open==='true');
 });
 await check('S83_07_UNKNOWN_RAW_UNITS_OPTIONAL_BUDGET_NUMERIC_IME',async({p,row})=>{
  await unknownQ2(p,'23');assert.equal(await p.locator('#q2-lines legend').count(),0);assert.equal(await p.locator('[data-line-price]').count(),0);assert.equal(await p.locator('#q2-total').isVisible(),false);assert.match(await p.locator('#section-q2 .qcopy strong').innerText(),/예상 구매량/);
  for(const unit of ['tray','pack','each']){await chooseQuantityUnit(p.locator('[data-line-qty-unit]'),unit);await waitSimple(p,'unknownMonthly.unit',unit);assert.equal((await simple(p)).unknownMonthly.qty,'23');assert.equal((await inspect(p)).input.monthly.unit,unit);}
  const input=p.locator('[data-simple-unknown-qty]'),before=await raw(p),n=await writes(p);await input.evaluate(el=>{el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));el.value='24';el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:'24',isComposing:true}));});assert.equal(await raw(p),before);assert.equal(await writes(p),n);await input.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'24'})));await waitSimple(p,'unknownMonthly.qty','24');
  assert.equal((await simple(p)).unknownMonthly.budget,'');await p.locator('#section-q3 > .accordion-trigger[data-open=q3]').click();await p.locator('#simple-site-count').waitFor({state:'visible'});await stage(p,'q2');await p.locator('[data-simple-monthly-budget]').fill('999999999999');await waitSimple(p,'unknownMonthly.budget','999999999999');
  const {view,purchase}=await noFalseProof(p);assert.equal(view.input.monthly.price,'');assert.equal(view.input.product.line.pack,'');assert.equal(purchase.currentPurchaseTotal,null);assert.equal(purchase.monthlyBudget,'999999999999');
  row.budgetLayout=[];
  for(const width of [320,390,768]){
   await p.setViewportSize({width,height:900});await p.locator('[data-simple-monthly-budget]').scrollIntoViewIfNeeded();
   await p.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
   const measured=await p.locator('#q2-lines').evaluate(list=>{
    const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    return {viewport:innerWidth,stack:list.dataset.numberStack,card:box(document.getElementById('section-q2')),panel:box(list.querySelector('.line-panel')),pageOverflow:document.documentElement.scrollWidth>innerWidth+1,
     fields:[...list.querySelectorAll('[data-q2-field]')].map(field=>{const input=field.querySelector('input'),control=input.closest('.input-unit'),unit=control.querySelector(':scope > span'),r=unit.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),style=getComputedStyle(input);return {kind:field.dataset.q2Field,value:input.value,field:box(field),control:box(control),input:box(input),unit:box(unit),unitText:(unit.querySelector('.ui-quantity-label')||unit).textContent.trim(),unitVisible:!!hit&&unit.contains(hit),inputClientWidth:input.clientWidth,inputScrollWidth:input.scrollWidth,font:{shorthand:style.font,style:style.fontStyle,weight:style.fontWeight,size:style.fontSize,family:style.fontFamily}};})};
   });
   assert.equal(measured.pageOverflow,false);if(width===390){assert.equal(measured.stack,'true','max budget must stack at390');assert.ok(measured.fields.find(field=>field.kind==='budget').field.top>=measured.fields.find(field=>field.kind==='qty').field.bottom-1,'390 budget is actually below quantity');}
   for(const field of measured.fields){
    for(const [name,rect]of Object.entries({control:field.control,input:field.input,unit:field.unit})){
     assert.ok(rect.width>0&&rect.height>0,`${width} ${field.kind} ${name} has size`);
     for(const [container,outer]of Object.entries({field:field.field,panel:measured.panel,card:measured.card,viewport:{left:0,right:width}}))assert.ok(rect.left>=outer.left-1&&rect.right<=outer.right+1,`${width} ${field.kind} ${name} inside ${container}`);
    }
    assert.ok(field.input.right<=field.unit.left+1,`${width} ${field.kind} value and unit do not overlap`);assert.equal(field.unitVisible,true,`${width} ${field.kind} unit is not clipped`);assert.ok(field.inputScrollWidth<=field.inputClientWidth+2,`${width} ${field.kind} input shows all digits`);
   }
   const budget=measured.fields.find(field=>field.kind==='budget');assert.equal(budget.value.replaceAll(',',''),'999999999999');assert.equal(budget.unitText,'원');assert.equal((await simple(p)).unknownMonthly.budget,'999999999999');assert.equal((await inspect(p)).input.monthly.budget,'999999999999');
   row.budgetLayout.push(measured);await capture(p,'candidate-unknown-budget-'+width);
  }
 });
 await check('S83_08_KNOWN_AND_UNKNOWN_MEMORIES_STAY_SEPARATE',async({p,context})=>{
  await known(p);const knownLine=(await envelope(p)).data.lines[0];assert.match(await moneyText(p.locator('#q2-total')),/136,000/);await chooseQuantityUnit(p.locator('[data-line-qty-unit]'),'each');await ready(p);assert.equal((await envelope(p)).data.lines[0].qty,'17');assert.equal((await p.locator('[data-line-qty]').inputValue()).replaceAll(',',''),'510');
  const dormant=(await envelope(p)).data.lines[0];await switchUnknown(p);await stage(p,'q2');assert.equal(await p.locator('#q2-lines .line-subtotal').count(),0);assert.equal(await p.locator('#q2-aggregate').isVisible(),false);assert.equal(await p.locator('#q2-aggregate').evaluate(el=>el.getBoundingClientRect().height),0);await p.locator('[data-simple-unknown-qty]').fill('23');await chooseQuantityUnit(p.locator('[data-line-qty-unit]'),'pack');await p.locator('[data-simple-budget]').fill('200000');await waitSimple(p,'unknownMonthly.budget','200000');assert.deepEqual((await envelope(p)).data.lines[0],dormant);
  await editSku(p);await p.locator('#simple-known-edit').click();await confirmSku(p);await waitSimple(p,'specUnknown',false);assert.deepEqual((await envelope(p)).data.lines[0],dormant);await stage(p,'q2');assert.match(await moneyText(p.locator('#q2-total')),/136,000/);assert.equal((await envelope(p)).data.lines[0].id,knownLine.id);
  await switchUnknown(p);assert.deepEqual((await simple(p)).unknownMonthly,{qty:'23',unit:'pack',budget:'200000'});await noFalseProof(p);const saved=await envelope(p);
  const restoredFields=async page=>{await stage(page,'q2');assert.equal((await page.locator('[data-simple-unknown-qty]').inputValue()).replaceAll(',',''),'23');assert.equal(await page.locator('[data-line-qty-unit]').inputValue(),'pack');assert.equal((await page.locator('[data-simple-monthly-budget]').inputValue()).replaceAll(',',''),'200000');assert.deepEqual(await envelope(page),saved);assert.equal(await writes(page),0);};
  await p.reload();await ready(p);await restoredFields(p);const tab=await context.newPage();await tab.goto(base+'/?mode=simple#/form');await ready(tab);await restoredFields(tab);await tab.close();
 });
 await check('S83_09_DETAILED_NAMESPACE_AND_SESSION_ISOLATION',async({p,context})=>{
  const seed={lines:[{id:'detail-existing',housing:'4',size:'대란',pack:'20',qty:'31',qtyUnit:'each',price:'7000'}],current:'detail-existing',locations:[],allocations:[],open:'q1',allocationRevision:0};
  const result=await p.evaluate(async({seed,legacyKey})=>{const {createBrowserStorage}=await import('/storage.mjs'),store=createBrowserStorage(),loaded=await store.load();const result=await store.commit(seed,{expectedRevision:loaded.revision,expectedToken:loaded.versionToken,transactionId:'candidate0583-detailed-isolation'});if(result.ok)sessionStorage.setItem(legacyKey,JSON.stringify(seed));return result;},{seed,legacyKey:LEGACY_KEY});assert.equal(result.ok,true);
  const detail=await raw(p,DETAIL_KEY),legacy=await p.evaluate(key=>sessionStorage.getItem(key),LEGACY_KEY);await p.reload();await ready(p);assert.equal(await raw(p),null);await known(p);assert.equal(await raw(p,DETAIL_KEY),detail);assert.equal(await p.evaluate(key=>sessionStorage.getItem(key),LEGACY_KEY),legacy);
  // A legacy detailed link must not expose the saved member draft to the guest.
  const guest=await raw(p);
  await p.goto(base+'/?step=review#/form');await ready(p);await p.locator('#guest-access[open]').waitFor();
  assert.equal(new URL(p.url()).hash,'#/home');
  assert.equal(await p.locator('#guest-detailed,#page-form.active,#page-result.active').count(),0);
  assert.equal(await raw(p,DETAIL_KEY),detail);assert.equal(await raw(p),guest);assert.equal(await writes(p,DETAIL_KEY),0);
  const tab=await context.newPage();await tab.addInitScript(()=>{window.ORDER_BRAND_ACCOUNT_CONTEXT={authenticated:true};});
  await tab.goto(base+'/#/form');await ready(tab);await tab.locator('#page-form.active').waitFor();assert.equal(await raw(tab,DETAIL_KEY),detail);assert.equal((await envelope(tab,DETAIL_KEY)).data.lines[0].id,'detail-existing');await tab.close();
 });
 await check('S83_10_SCHEMA9_READ_ZERO_WRITES_EXPLICIT_SCHEMA10_UPGRADE',async({p,context})=>{
  await seedLegacy(p,legacyEnvelope());const before=await raw(p);assert.equal((await envelope(p)).schemaVersion,9);assert.equal(await writes(p),0);let view=await inspect(p);assert.equal(view.state.siteCount,'1');assert.equal(view.state.siteCountConfirmed,false);assert.equal(view.state.legacySiteCount,'0');assert.equal(view.state.unknownMonthly.budget,'');assert.equal(view.state.sharedRegion,'서울특별시 관악구 신림동');assert.equal(view.state.sharedRegionSelection,null);
  await p.reload();await ready(p);assert.equal(await raw(p),before);assert.equal(await writes(p),0);const tab=await context.newPage();await tab.goto(base+'/?mode=simple#/home');await ready(tab);assert.equal(await raw(tab),before);assert.equal(await writes(tab),0);await tab.close();await p.bringToFront();
  await start(p);assert.equal(await p.locator('#q1-next').isVisible(),false);await stage(p,'q2');await p.locator('[data-simple-unknown-qty]').fill('23');await waitSimple(p,'unknownMonthly.qty','23');const saved=await envelope(p);assert.equal(saved.schemaVersion,10);assert.equal(saved.data.lines[0].price,'10000');assert.equal(saved.data.simpleQuote.unknownMonthly.budget,'');assert.equal(saved.data.simpleQuote.siteCountConfirmed,false);assert.equal(saved.data.simpleQuote.sharedRegionSelection,null);assert.equal(saved.data.simpleQuote.sharedRegion,'서울특별시 관악구 신림동');assert.equal(await writes(p),1);await p.reload();await ready(p);assert.equal((await envelope(p)).schemaVersion,10);assert.deepEqual(await envelope(p),saved);assert.equal(await writes(p),0);
 });
 await check('S83_11_DEFAULT_COUNT_TRANSIENT_BLANK_ZERO_NO_WRITE',async({p})=>{
  await known(p);await stage(p,'q3');const field=p.locator('#simple-site-count'),before=await raw(p),n=await writes(p);assert.equal(await field.inputValue(),'1');
  await field.focus();await p.keyboard.press('Tab');await ready(p);
  assert.equal(await raw(p),before);assert.equal(await writes(p),n);
  await field.fill('');assert.equal(await field.inputValue(),'');assert.equal(await raw(p),before);assert.equal(await writes(p),n);await field.fill('0');assert.equal(await raw(p),before);assert.equal(await writes(p),n);assert.notEqual((await inspect(p)).q3InputValid,true);
  await field.fill('2');await field.press('Enter');await waitSimple(p,'siteCount','2');assert.equal((await simple(p)).siteCountConfirmed,true);assert.equal((await simple(p)).sites.length,0);
  for(const count of ['501','99999']){
   await field.fill(count);await field.press('Enter');await waitSimple(p,'siteCount',count);
   const saved=await raw(p);await p.locator('#simple-regions-differ').click();await ready(p);
   assert.equal(await p.locator('#simple-regions-differ').isChecked(),false);
   assert.equal(await p.locator('#err-q3').innerText(),'지역별 입력은 500곳까지 가능해요.');
   assert.equal((await simple(p)).sites.length,0);assert.equal(await raw(p),saved);
  }
 });
 await check('S83_12_STABLE_SITE_IDENTITIES_DISTRICTS_AND_EXPLICIT_SHRINK',async({p})=>{
  await known(p);await region(p,{count:'2'});await p.locator('#simple-regions-differ').check();await ready(p);let sites=(await simple(p)).sites;assert.equal(sites.length,2);
  for(const [i,rootCode,leafCode]of [[0,'1100000000','1114000000'],[1,'2600000000','2611000000']])await selectRegion(p,rootCode,leafCode,p.locator(`[data-simple-site-region-host="${sites[i].id}"]`));
  const original=(await simple(p)).sites;assert.deepEqual(original.map(s=>s.regionSelection.leafCode),['1114000000','2611000000']);assert.notEqual(original[0].id,original[1].id);
  const field=p.locator('#simple-site-count');
  await field.fill('501');await p.locator('#simple-regions-differ').click();await ready(p);
  assert.equal(await p.locator('#simple-regions-differ').isChecked(),true);
  assert.equal(await field.getAttribute('aria-invalid'),'true');assert.deepEqual((await simple(p)).sites,original);
  for(const value of ['','1','12']){await field.fill(value);await ready(p);assert.deepEqual((await simple(p)).sites.slice(0,2),original);}assert.equal((await simple(p)).sites.length,12);await field.fill('1');await ready(p);assert.equal((await simple(p)).sites.length,12);await field.press('Tab');await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).data.simpleQuote.sites.length===1,SIMPLE_KEY);await ready(p);assert.deepEqual((await simple(p)).sites,[original[0]]);
  await p.locator('#simple-regions-differ').uncheck();await ready(p);await p.locator('#simple-regions-differ').check();await ready(p);assert.deepEqual((await simple(p)).sites,[original[0]]);const saved=await raw(p);await p.reload();await ready(p);assert.equal(await raw(p),saved);
 });
 await check('S83_12_REGION_RECOVERY_AFTER_CLOSING_THE_LIST',async({p})=>{
  await known(p);await stage(p,'q3');
  const count=p.locator('#simple-site-count'),next=p.locator('#q3-next');
  const expectMissing=async input=>{
   await next.click();await ready(p);
   await p.waitForFunction(el=>el===document.activeElement,await input.elementHandle(),{timeout:3000});
   assert.equal(await input.getAttribute('aria-invalid'),'true');
   assert.equal(await input.getAttribute('aria-describedby'),'err-q3');
   assert.equal(await p.locator('#err-q3').isVisible(),true);
   assert.equal(await p.locator('#section-q3').getAttribute('data-open'),'true');
  };
  await count.fill('');await expectMissing(count);
  await count.fill('2');await count.press('Enter');await ready(p);
  const host=shared(p),root=host.locator('[data-region-query=root]'),leaf=host.locator('[data-region-query=leaf]');
  await expectMissing(root);
  await host.locator('[data-region-toggle=root]').click();
  await host.locator('[data-region-option="1100000000"]').click();
  await leaf.press('Tab');await expectMissing(leaf);
  assert.equal(await root.inputValue(),'서울특별시');
  assert.equal((await simple(p)).sharedRegionSelection,null);
  await p.locator('#simple-regions-differ').check();await ready(p);
  const sites=p.locator('[data-simple-site-region-host]');
  await selectRegion(p,'1100000000','1168000000',sites.first());
  await expectMissing(sites.nth(1).locator('[data-region-query=root]'));
  await selectRegion(p,'1100000000','1174000000',sites.nth(1));
  await next.click();await p.waitForFunction(()=>document.querySelector('#section-q4').dataset.open==='true');
  await stage(p,'q3');
  assert.deepEqual((await simple(p)).sites.map(s=>s.regionSelection.leafCode),['1168000000','1174000000']);
  assert.equal(await sites.locator('[aria-invalid=true]').count(),0);
 });
 await check('S83_13_REGION_CHO_SEONG_KEYBOARD_QUERY_ZERO_SELECTION_ONE',async({p})=>{
  await known(p);await stage(p,'q3');const host=shared(p),root=host.locator('[data-region-query="root"]'),n=await writes(p),before=await raw(p);await root.fill('ㅅㅇ');assert.equal(await host.locator('[data-region-option="1100000000"]').count(),1);await root.press('Enter');assert.equal(await raw(p),before);await root.press('ArrowDown');assert.equal(await raw(p),before);await root.press('Enter');assert.equal(await writes(p),n);assert.equal((await simple(p)).sharedRegionSelection,null);
  const leaf=host.locator('[data-region-query="leaf"]');await leaf.fill('ㄱㄴ');await leaf.press('ArrowDown');await leaf.press('Enter');await waitSimple(p,'sharedRegionSelection.leafCode','1168000000');assert.equal(await writes(p),n+1);assert.equal((await simple(p)).sharedRegion,'서울특별시 강남구');assert.equal((await simple(p)).sharedRegionSelection.rootCode,'1100000000');
 });
 await check('S83_14_REGION_IME_NO_RESULT_ESCAPE_TAB_DO_NOT_COMMIT',async({p})=>{
  await known(p);await stage(p,'q3');await p.locator('#simple-site-count').press('Enter');await ready(p);const host=shared(p),input=host.locator('[data-region-query="root"]'),before=await raw(p),n=await writes(p);
  await input.evaluate(el=>{el.focus();el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));el.value='서울';el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,inputType:'insertCompositionText',data:'서울'}));el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:229,isComposing:true,bubbles:true}));});assert.equal(await raw(p),before);assert.equal((await inspect(p)).regions[0].composing,true);
  await input.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'서울'})));assert.equal(await writes(p),n);await input.press('Escape');assert.equal(await input.getAttribute('aria-expanded'),'false');await input.fill('없는지역999');await host.locator('[data-region-empty="root"]').waitFor({state:'visible'});assert.equal(await host.locator('[data-region-option]').count(),0);await input.press('Tab');assert.equal(await writes(p),n);assert.equal((await simple(p)).sharedRegionSelection,null);assert.equal((await inspect(p)).q3InputValid,false);
  await selectRegion(p);const committed=await raw(p);await input.fill('부산');assert.equal(await host.locator('[data-region-query="leaf"]').isDisabled(),true);assert.equal(await raw(p),committed);await input.fill('서울특별시');assert.equal(await host.locator('[data-region-query="leaf"]').isDisabled(),false);assert.equal(await host.locator('[data-region-query="leaf"]').inputValue(),'강남구');assert.equal(await raw(p),committed);await input.fill('부산');await p.locator('#q3-next').click();assert.equal(await p.locator('#section-q3').getAttribute('data-open'),'true');assert.equal(await raw(p),committed);assert.equal((await simple(p)).sharedRegionSelection.rootCode,'1100000000');
 });
 await check('S83_15_OFFICIAL_EXCEPTIONS_LONG_LABELS_LAYOUT_320_390',async({p,row})=>{
  await known(p);await stage(p,'q3');const host=shared(p);await selectRegion(p,'3611000000','3611000000');assert.equal(await host.locator('[data-region-query="leaf"]').isVisible(),false);assert.equal((await simple(p)).sharedRegionSelection.leafLabel,'');
  for(const [rootCode,leafCode,label]of [['5000000000','5013000000','서귀포시'],['2800000000','2871000000','강화군'],['4100000000','4111700000','수원시 영통구']]){await selectRegion(p,rootCode,leafCode);assert.equal((await simple(p)).sharedRegionSelection.leafLabel,label);}
  row.layout=[];for(const width of [320,390]){await p.setViewportSize({width,height:900});await host.locator('[data-region-query="root"]').fill('전남광주');const option=host.locator('[data-region-option="1200000000"]');assert.equal(await option.innerText(),'전남광주통합특별시');await option.scrollIntoViewIfNeeded();const measure=await option.evaluate(el=>{const r=el.getBoundingClientRect(),l=el.closest('[data-region-list]').getBoundingClientRect(),s=getComputedStyle(el),visible=el.ownerDocument.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {viewport:innerWidth,rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},list:{left:l.left,right:l.right,top:l.top,bottom:l.bottom},font:s.fontFamily,fontSize:s.fontSize,hit:!!visible&&el.contains(visible),overflow:document.documentElement.scrollWidth>innerWidth+1};});assert.ok(measure.rect.left>=-1&&measure.rect.right<=width+1);assert.ok(measure.hit,'option is not clipped by an ancestor');assert.equal(measure.overflow,false);row.layout.push(measure);await capture(p,'candidate-region-long-root-'+width);await option.click();await host.locator('[data-region-option="1211000000"]').click();await ready(p);await selectRegion(p,'4100000000','4111700000');assert.equal(await host.locator('[data-region-query="leaf"]').inputValue(),'수원시 영통구');await capture(p,'candidate-region-compound-'+width);}
 });
 await check('R85_MODE_SWITCH_CANCEL_IMPORT_RESTORE',async({p})=>{
  await known(p,{quantity:'6050',price:'10000'});const source=(await envelope(p)).data.lines[0];
  const opener=p.locator('.order-menu-trigger'),dialog=p.locator('#quote-mode-dialog');
  async function assertModeEntry(){
   await p.locator('#section-q1[data-open="true"] > .accordion-trigger[aria-expanded="true"]:focus').waitFor();
   assert.equal(new URL(p.url()).searchParams.has('step'),false);
  }
  async function openMode(label){
   await opener.click();
   await p.locator('#order-mode-menu').getByRole('menuitem',{name:label,exact:true}).click();
   await dialog.waitFor();
   assert.equal(await dialog.locator('#quote-mode-description').innerText(),'간편 견적과 상세 견적은 각각 마지막으로 작성한 내용만 저장돼요.');
  }
  await openMode('상세 견적');assert.equal(await dialog.locator('[data-mode-option]').isChecked(),false);
  await dialog.locator('[data-mode-cancel]').click();await dialog.waitFor({state:'hidden'});
  await p.locator('.order-menu-trigger:focus').waitFor();assert.equal(await raw(p,DETAIL_KEY),null);
  assert.deepEqual((await envelope(p)).data.lines,[source]);
  await openMode('상세 견적');await dialog.locator('[data-mode-option]').check();await dialog.locator('[data-mode-confirm]').click();
  await p.waitForURL(url=>!url.searchParams.has('mode'));await ready(p);
  await assertModeEntry();
  const copied=(await envelope(p,DETAIL_KEY)).data;assert.deepEqual(copied.lines,[source]);assert.equal(Object.hasOwn(copied,'simpleQuote'),false);
  await p.reload();await ready(p);assert.deepEqual((await envelope(p,DETAIL_KEY)).data.lines,[source]);
  await openMode('간편 견적');assert.equal(await dialog.locator('[data-mode-option]').isChecked(),false);
  await dialog.locator('[data-mode-confirm]').click();await p.waitForURL(url=>url.searchParams.get('mode')==='simple');await ready(p);
  await assertModeEntry();
  assert.deepEqual((await envelope(p)).data.lines,[source]);assert.deepEqual((await envelope(p,DETAIL_KEY)).data.lines,[source]);
 },{authenticated:true});
 await check('R85_E02_E03_REGION_OVERLAY_AND_TARGETS',async({p,row})=>{
  await known(p);await stage(p,'q3');await selectRegion(p,'4100000000','4111700000');
  const host=shared(p),leaf=host.locator('[data-region-query="leaf"]');
  const control=host.locator('[data-region-toggle="leaf"]');
  const bodyNext=()=>p.locator('#q3-next').evaluate(el=>el.getBoundingClientRect().top+scrollY);
  row.widths=[];
  for(const width of [320,390,768,1440]){
   await p.setViewportSize({width,height:820});await control.scrollIntoViewIfNeeded();
   const before=await bodyNext();const saved=await raw(p);
   const label=await leaf.evaluate(el=>{
    const s=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d');
    ctx.font=[s.fontWeight,s.fontSize,s.fontFamily].join(' ');
    return {actual:el.value,available:el.clientWidth-parseFloat(s.paddingInlineStart)-parseFloat(s.paddingInlineEnd),needed:ctx.measureText(el.value).width};
   });
   assert.equal(label.actual,'수원시 영통구');assert.ok(label.available+1>=label.needed,'selected label must fit');
   await control.click();const opened=await bodyNext();assert.ok(Math.abs(opened-before)<=1,'opening must not shift following control');
   const menu=host.locator('.simple-region-overlay:visible');
   const rect=await menu.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,height:r.height,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};});
   assert.ok(rect.hit&&rect.height>=44&&rect.left>=0&&rect.right<=width+1&&rect.top>=0&&rect.bottom<=821);
   await capture(p,'r85-region-overlay-'+width);
   await leaf.press('Escape');assert.equal(await leaf.getAttribute('aria-expanded'),'false');
   assert.ok(Math.abs(await bodyNext()-before)<=1);assert.equal(await raw(p),saved);
   const target=await control.boundingBox();assert.ok(target.width>=44&&target.height>=44);
   row.widths.push({width,label,before,opened,rect,target});
  }
 });
 await check('S83_16_INLINE_FLEX_WEEK_MONTH_FIXED_ONCE_RAW_INTENT',async({p,row})=>{
  await known(p);await order(p,'FLEX','WEEK');assert.equal(await p.locator('#simple-order-dialog,#simple-order-edit').count(),0);await order(p,'FLEX','MONTH');assert.equal((await simple(p)).flexBasis,'MONTH');await order(p,'FIXED');
  assert.deepEqual(await p.locator('#simple-flex-basis [role=option]').allTextContents(),['1주 단위','2주 단위','월 단위']);
  assert.equal((await simple(p)).flexBasis,'MONTH');
  await p.locator('[data-simple-basis="FORTNIGHT"]').click();await waitSimple(p,'flexBasis','FORTNIGHT');
  await order(p,'ONCE');assert.equal((await simple(p)).flexBasis,'');
  await order(p,'FIXED');assert.equal((await simple(p)).flexBasis,'WEEK');
  await order(p,'ONCE');
  const period=p.locator('#simple-flex-basis [role=listbox]');
  assert.equal(await period.getAttribute('aria-disabled'),'true');
  assert.equal(await period.getAttribute('aria-label'),'주문 주기 · 주기 없음');
  assert.equal(await period.evaluate(el=>el.tabIndex),-1);
  assert.equal(await period.textContent(),'');
  assert.equal(await period.locator('[role=option]').count(),0);
  const data=(await envelope(p)).data;assert.equal(data.simpleQuote.preferredDate,'');assert.equal(data.simpleQuote.monthlyScope,'UNCONFIRMED');assert.deepEqual(data.allocations,[]);assert.deepEqual(data.locations,[]);for(const field of ['frequencyPerWeek','intervalWeeks','cadence','visitCount','deliveryQty'])assert.equal(Object.hasOwn(data.simpleQuote,field),false);row.dateStyle=await p.locator('#simple-preferred-date').evaluate(el=>({font:getComputedStyle(el.querySelector('input')).fontFamily,fontSize:getComputedStyle(el.querySelector('input')).fontSize,smallToken:getComputedStyle(el).getPropertyValue('--type-small').trim(),fontWeight:getComputedStyle(el.querySelector('input')).fontWeight,parts:[...el.querySelectorAll('input')].map(x=>({part:x.dataset.orderDatePart,width:x.getBoundingClientRect().width,height:x.getBoundingClientRect().height,color:getComputedStyle(x).color})),calendarWidth:el.querySelector('[data-order-calendar-open]').getBoundingClientRect().width}));assert.equal(row.dateStyle.calendarWidth,44);assert.equal(row.dateStyle.fontWeight,'650');assert.ok(row.dateStyle.parts.every(x=>x.width>0&&x.height===36));await capture(p,'candidate-inline-q4-1440');await p.setViewportSize({width:390,height:900});await capture(p,'candidate-inline-q4-390');
 },{width:1440});
 await check('S83_17_INLINE_CALENDAR_OPEN_NAV_CLOSE_ZERO',async({p})=>{
  await known(p);await order(p);const before=await raw(p),n=await writes(p),parts=await dateParts(p);await (await dateField(p)).locator('[data-order-calendar-open]').click();const next=p.locator('#order-common-calendar[open] [data-order-calendar-nav="1"]'),month=await p.locator('#order-calendar-title').innerText();assert.equal(await next.isEnabled(),true);await next.click();assert.notEqual(await p.locator('#order-calendar-title').innerText(),month);await p.locator('#order-common-calendar[open] [data-order-calendar-close]').click();await p.locator('#order-common-calendar').waitFor({state:'hidden'});assert.equal(await raw(p),before);assert.equal(await writes(p),n);assert.deepEqual(await dateParts(p),parts);await p.locator('#section-q4 > .accordion-trigger[data-open=q4]').click();await p.waitForFunction(()=>document.querySelector('#section-q4').dataset.open==='false');assert.equal(await raw(p),before);assert.equal(await writes(p),n);
 });
 await check('S83_18_SELECTED_DATE_ONE_SAME_ZERO_RELOAD_NEW_TAB_ZERO',async({p,context,row})=>{
  await known(p);await order(p);const before=await envelope(p),n=await writes(p),selected=await chooseDate(p);const saved=await envelope(p);assert.equal(saved.revision,before.revision+1);assert.equal(await writes(p),n+1);await chooseDate(p,selected);assert.equal(await writes(p),n+1);assert.deepEqual(await envelope(p),saved);await p.reload();await ready(p);assert.deepEqual(await envelope(p),saved);assert.equal(await writes(p),0);
  const tab=await context.newPage();await tab.goto(base+'/?mode=simple#/form');await ready(tab);assert.deepEqual(await envelope(tab),saved);assert.equal(await writes(tab),0);await stage(tab,'q4');assert.equal((await inspect(tab)).state.preferredDate,selected);await tab.close();row.selectedDate=selected;
 });
 await check('S83_19_PARTIAL_DATE_BLOCKS_NEXT_CLEAR_ONE_COMPLETE_ENTER_ONE',async({p})=>{
  await known(p);await order(p);const selected=await chooseDate(p),before=await raw(p),n=await writes(p),field=await dateField(p);await field.locator('[data-order-date-part="month"]').fill('');await field.locator('[data-order-date-part="month"]').press('Enter');assert.equal(await raw(p),before);assert.equal(await writes(p),n);await p.locator('#section-q4 > .accordion-trigger[data-open=q4]').click();assert.equal(await p.locator('#section-q4').getAttribute('data-open'),'true');assert.equal((await dateParts(p)).month,'');assert.equal(await raw(p),before);
  await field.locator('[data-order-date-part="month"]').fill(String(Number(selected.split('-')[1])));
  await clearPreferredDay(p);assert.equal(await writes(p),n+1);
  await clearPreferredDay(p);await ready(p);assert.equal(await writes(p),n+1);
  const [year,month,day]=selected.split('-');for(const [part,value]of Object.entries({year,month,day}))await field.locator(`[data-order-date-part="${part}"]`).fill(String(Number(value)));await field.locator('[data-order-date-part="day"]').press('Enter');await waitSimple(p,'preferredDate',selected);assert.equal(await writes(p),n+2);await field.locator('[data-order-date-part="day"]').press('Enter');await ready(p);assert.equal(await writes(p),n+2);
 });
 await check('DATE_CLEAR_PRESERVES_FIRST_CLICK_AT_SCROLL_END',async({p})=>{
  await p.setViewportSize({width:390,height:844});
  await known(p);await order(p);await chooseDate(p);
  await clearPreferredDay(p);
  const before=await simple(p);
  await p.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
  await p.locator('#section-q4 > .accordion-trigger[data-open=q4]').click();
  await p.waitForFunction(()=>document.querySelector('.accordion-trigger[data-open=q4]').getAttribute('aria-expanded')==='false');
  assert.deepEqual(await simple(p),before,'leaving the empty date field keeps the quote intact');
 });
 await check('S83_20_STALE_INLINE_DATE_COMMIT_PRESERVES_WINNING_TRANSACTION',async({p})=>{
  await known(p);await order(p);const selected=await chooseDate(p);await clearPreferredDay(p);const field=await dateField(p),[year,month,day]=selected.split('-');for(const [part,value]of Object.entries({year,month,day}))await field.locator(`[data-order-date-part="${part}"]`).fill(String(Number(value)));
  const winner=await p.evaluate(async key=>{const {createBrowserStorage}=await import('/storage.mjs'),store=createBrowserStorage({key,lockName:'order-simple-prework-0581',migrateLegacy:false}),loaded=await store.load(),data=structuredClone(loaded.data);data.simpleQuote.consultationInterest=true;return await store.commit(data,{expectedRevision:loaded.revision,expectedToken:loaded.versionToken,transactionId:'candidate0583-other-writer'});},SIMPLE_KEY);assert.equal(winner.ok,true);const winningRaw=await raw(p),n=await writes(p);await field.locator('[data-order-date-part="day"]').press('Enter');await p.waitForFunction(()=>document.documentElement.dataset.storageStatus==='CONFLICT');await ready(p);assert.equal(await raw(p),winningRaw);assert.equal(await writes(p),n);assert.equal((await simple(p)).preferredDate,'');assert.equal((await simple(p)).consultationInterest,true);assert.deepEqual(await dateParts(p),{year:String(Number(year)),month:String(Number(month)),day:String(Number(day))});assert.equal(await p.locator('#section-q4').getAttribute('data-open'),'true');
 });
 await check('S83_21_UNKNOWN_BUDGET_AND_MISSING_COST_NEVER_PROVE_QUOTE',async({p})=>{
  await unknownQ2(p);await p.locator('[data-simple-budget]').fill('200000');await waitSimple(p,'unknownMonthly.budget','200000');await region(p);await order(p);const before=await raw(p),n=await writes(p);const {view,purchase}=await noFalseProof(p);assert.equal(view.input.monthly.scope,'UNCONFIRMED');assert.equal(purchase.currentPurchaseTotal,null);assert.equal(purchase.monthlyBudget,'200000');await p.locator('#to-result').click();await p.locator('#page-result.active').waitFor();await p.locator('#receipt .oq-lock').waitFor();assert.equal(await p.locator('#result-detail-content').innerHTML(),'');assert.equal(await p.locator('#result-details').isVisible(),false);assert.equal(await raw(p),before);assert.equal(await writes(p),n);assert.doesNotMatch(await p.locator('#receipt').innerText(),/주문 확정|재고 확보|납품 보장|가입 완료/);await capture(p,'candidate-unknown-unresolved-result-390');
 });
 await check('S83_22_KNOWN_MISSING_PRICE_UNCONFIRMED_SCOPE_NO_FALSE_QUOTE',async({p})=>{
  await known(p,{price:''});await region(p);await order(p,'FLEX','WEEK');
  const price=p.locator('[data-line-price]'),save=p.locator('#save-checkpoint'),result=p.locator('#to-result');
  for(const value of ['','0']){
   if(value)await price.fill(value);
   await ready(p);
   const before=await raw(p),n=await writes(p),{view,purchase}=await noFalseProof(p);
   assert.equal(view.input.monthly.price,value);assert.equal(purchase.currentPurchaseTotal,null);
   assert.deepEqual(view.verdict.stages.q2.issues,['CURRENT_PRICE_REQUIRED']);
   assert.equal(await save.isDisabled(),true);assert.equal(await p.locator('#input-review-save').count(),0);
   await save.evaluate(button=>button.onclick());
   assert.equal(await result.innerText(),'미완료 항목 1개 확인');
   await result.click();await price.waitFor({state:'visible'});
   assert.equal(await p.locator('#page-result').isVisible(),false);
   assert.equal(await p.locator('#section-q2').getAttribute('data-open'),'true');
   assert.ok(await price.evaluate(el=>document.activeElement===el&&el.getAttribute('aria-invalid')==='true'));
   assert.notEqual(await p.locator('[data-line-qty]').getAttribute('aria-invalid'),'true');
   assert.match(await p.locator('#err-q2').innerText(),/현재 구매가격을 확인해 주세요/);
   assert.equal(await p.locator('#section-q2 [role="alert"]:visible:not(.ui-feedback-sr)').count(),1);
   assert.equal(await raw(p),before);assert.equal(await writes(p),n);
  }
  await price.fill('8000');await price.blur();await ready(p);
  assert.notEqual(await price.getAttribute('aria-invalid'),'true');assert.equal(await p.locator('#err-q2').isVisible(),false);
  assert.equal(await p.locator('#section-q2 [role="alert"]:visible:not(.ui-feedback-sr)').count(),0);
  assert.equal(await save.isEnabled(),true);assert.equal(await result.innerText(),'납품가 비교 결과 보기');
  assert.match(await moneyText(p.locator('#q2-total')),/136,000/);
  const corrected=await raw(p);await noFalseProof(p);await result.click();await p.locator('#page-result.active').waitFor();
  await p.locator('#receipt .oq-lock').waitFor();assert.equal(await p.locator('#result-detail-content').innerHTML(),'');assert.equal(await p.locator('#result-details').isVisible(),false);
  assert.equal(await raw(p),corrected);
  const consult=p.locator('#receipt .oq-lock[data-state=guest] [data-action=consult]');
  await consult.click();
  await p.locator('#guest-access[open] [data-auth-screen=login]').waitFor();
  assert.equal(await p.locator('#result-action-notice[open]').count(),0);
  await p.keyboard.press('Escape');
  await p.locator('#guest-access[open]').waitFor({state:'hidden'});
  await p.waitForFunction(()=>document.activeElement?.matches('#receipt [data-action=consult]'));
  assert.equal(await raw(p),corrected);
 });

 await check('S83_23_PENDING_Q4_NEXT_DATE_COMPOSITION_WITHOUT_TEXT_STAYS_LOCAL',async({p})=>{
  await known(p);await order(p,'FLEX','MONTH');const n=await writes(p),parts=await dateParts(p);await holdSave(p);await p.locator('[data-simple-kind="FIXED"]').click();await p.waitForFunction(()=>document.documentElement.dataset.storagePending==='true');await p.locator('#section-q4 > .accordion-trigger[data-open=q4]').click();
  const year=(await dateField(p)).locator('[data-order-date-part="year"]');await year.evaluate(el=>{el.focus();el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));});assert.deepEqual(await dateParts(p),parts);await releaseSave(p);await waitSimple(p,'orderKind','FIXED');assert.equal(await p.locator('#section-q4').getAttribute('data-open'),'true');assert.equal(await writes(p),n+1);assert.equal((await simple(p)).preferredDate,'');
  await year.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:''})));await ready(p);assert.equal(await writes(p),n+1);
 });
 await check('S83_24_PENDING_Q3_NEXT_NEW_QUERY_NEVER_ADVANCES_OLD_INTENT',async({p})=>{
  await known(p);await region(p);const selected=(await simple(p)).sharedRegionSelection,n=await writes(p);await holdSave(p);await p.locator('#simple-site-count').fill('2');await p.waitForFunction(()=>document.documentElement.dataset.storagePending==='true');await p.locator('#q3-next').click();await shared(p).locator('[data-region-query="root"]').fill('부산');await releaseSave(p);await waitSimple(p,'siteCount','2');assert.equal(await p.locator('#section-q3').getAttribute('data-open'),'true');assert.equal(await shared(p).locator('[data-region-query="root"]').inputValue(),'부산');assert.deepEqual((await simple(p)).sharedRegionSelection,selected);assert.equal(await writes(p),n+1);assert.equal((await inspect(p)).q3InputValid,false);
 });
 report.status=report.checks.every(row=>row.status==='PASS')&&!report.pageErrors.length&&!report.unexpectedNetwork.length?'PASS_SCOPED_BUILT_SIMPLE_CANDIDATE':'FAIL';if(report.status==='FAIL')process.exitCode=1;
}catch(error){report.status='FAIL';report.error=String(error.stack||error);process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await mkdir(evidence,{recursive:true});await writeFile(join(evidence,'simple-quote-0581.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,checks:report.checks.length,failed:report.checks.filter(row=>row.status==='FAIL').map(row=>row.id),pageErrors:report.pageErrors,unexpectedNetwork:report.unexpectedNetwork,error:report.error,evidence:join(evidence,'simple-quote-0581.json')},null,2));}
