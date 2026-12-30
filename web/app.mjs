import {createSavedBusinessBridge,mountBusinessSelection,resolveSiteRegion} from './business-directory.mjs';
import {q4Issue,inspectQ4Allocation,monthlyIssues} from './q4-validation.mjs';
import {createBrowserStorage,projectStoredPayload} from './storage.mjs';
import {bindNumericInputs} from './numeric-input.mjs';
import {bindQuantityMenu,mountToolbarSelect} from './quantity-menu.mjs';
import {createSpinningCounter} from './spinning-counter.mjs';
import {projectQ2Costs} from './q2-cost.mjs';
import {createQuoteRequestService} from '../src/engine/adapters/quote-request.mjs';
import {projectQuoteInput,quoteResultView,patchQuoteResult,projectProductResult,projectIssuedQuoteResult} from './quote-result.mjs';
import code1Jelly from './code1-jelly.mjs';
import * as OrderProductBrand from './brand.mjs';
import {mountMagneticAction} from './magnetic-action.mjs';
import {mountQuoteResult,quoteResultScreenCss} from './quote-result-screen.mjs';



import {calendarForecast} from '../src/engine/calculation/calendar-forecast.mjs';
import {compare,fromRatio,multiply} from '../src/engine/calculation/exact.mjs';
import {quantityUnit,quantityDisplayUnit,quantityInputText,quantityDisplayNote,numericInput,moneyDisplay,quantityLabel,validMonthlyQuantity,monthlyQuantityText,convertMonthlyUnit,currentPurchaseCost,totalPurchaseCost,exactDisplay,baseQuantity,quantityFactor,monthlyPlanSnapshot} from './quantity-contract.mjs';

import {installRegularQuoteUI,CODE1_UI,CODE1_ORDER_VALIDATION,CODE1_ORDER_ERRORS} from './common-ui.mjs';
import {regionSelection,listRegionRoots,listRegionLeaves} from './region-reference.mjs';
import {addressFields,addressStatus,addressLines} from './address-contract.mjs';
import {createAddressEditor} from './address-ui.mjs';
import {choiceCheck,mountQuoteLock,quoteLockMarkup,mountQuoteModePresentation,paintOneTimeOrders,focusQuoteStage,simpleSkuAction,showAddressReselection,focusQuotePhoneField,siteHeading,deliveryActions,deliverySubtitle,deliverySummary,bindSimplePriceViewport} from './quote-controls.mjs';
import {blankSimpleQuote,projectSimpleQuote,upgradeSimpleQuote,
projectSimpleInput,inspectSimpleQuote as inspectSimpleDraft} from './simple-quote-contract.mjs';
import {evaluateDate} from './order-date.mjs';
import {dateModeOptions} from './q4-date.mjs';
import {bindQuoteModeSwitch} from './quote-mode-switch.mjs';
import {createSimpleQuoteUI} from './simple-quote-ui.mjs';
import {calculatorPeriods} from './calculator-period.mjs';
import {buildQuoteDocumentModel} from './quote-document.mjs';
export function createOrderApp({quoteProvider=null,issuedQuotes=null,quoteMode='detailed',onAuthRequest=null,onModeRequest=null,environment=null}={}){
installRegularQuoteUI(environment);
const document=environment?.document??globalThis.document;
const window=environment?.window??globalThis.window;
const history=environment?.history??globalThis.history;
const location=environment?.location??globalThis.location;
const setTimeout=environment?.setTimeout??globalThis.setTimeout.bind(globalThis);
const clearTimeout=environment?.clearTimeout??globalThis.clearTimeout.bind(globalThis);
const requestAnimationFrame=environment?.requestAnimationFrame??globalThis.requestAnimationFrame.bind(globalThis);
const queueMicrotask=environment?.queueMicrotask??globalThis.queueMicrotask.bind(globalThis);
const IntersectionObserver=environment?.IntersectionObserver??globalThis.IntersectionObserver;
const MutationObserver=environment?.MutationObserver??globalThis.MutationObserver;
const matchMedia=environment?.matchMedia??globalThis.matchMedia.bind(globalThis);

const simpleMode=quoteMode==='simple';
const member=()=>environment?.isMember?environment.isMember()===true:document.querySelector('header.header .brand')?.__orderAccountMenu?.inspect().authenticated===true;
const unverifiedDraft=site=>environment?.unverifiedDraft?.(site)===true;
const locksUnissued=()=>typeof environment?.readQuotePreview==='function';
let q4ReviewUI=null,simpleUI=null;
let simpleConsultationGeneration=0,skuConsultationAdvance=false;
const simpleUnknown=()=>simpleMode&&S.simpleQuote.specUnknown;
const $=id=>document.getElementById(id),w=n=>moneyDisplay(n)+'원';const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=n=>/^[1-9]\d*$/.test(String(n))&&Number.isSafeInteger(+n); const sum=(a,b)=>{let n=Number(a)*Number(b);return Number.isSafeInteger(n)&&n>=0?n:null};const DAYS=['월','화','수','목','금','토','일'];const H=['1','2','3','4'],SZ=['왕란','특란','대란','중란','소란'],PK=['10','20','30'];const unit=x=>String(x)==='30'?'판':'팩';const selected=l=>l?.housing&&l?.size&&l?.pack;const sku=l=>selected(l)?`${l.housing}번 · ${l.size} · ${l.pack}구`:'';
const empty=()=>({id:'sku-'+(crypto.randomUUID?.()||Math.random().toString(36).slice(2)),housing:'',size:'',pack:'',qty:'',price:''});
const blank=()=>({lines:[],current:null,locations:[],allocations:[],stage:'home',open:'q1',...(simpleMode?{simpleQuote:blankSimpleQuote()}:{})});
let S=blank(),editing=empty(),addingSku=false,editorMode='initial';
let skuConfirmationPending=false,skuDialogReturnFocus=null,skuDialogReturnSelector=null,skuDialogScrollY=0,skuRestoreCurrent=null;
let pendingSkuDelete=null,skuEditSnapshot=null,skuDraftBaseline=null,skuSaveRevision=0;
function showQ1Modal(dialog){
 const restore=dialog.id==='sku-dialog'?()=>skuDialogReturnFocus?.isConnected?skuDialogReturnFocus:skuDialogReturnSelector?document.querySelector(skuDialogReturnSelector):null:document.activeElement;
 return window.OrderModalShell.open(dialog,{variant:'compact',role:dialog.id==='sku-dialog'?'editor':'confirm',history:true,returnFocus:restore});
}
function hideQ1Modal(dialog,complete){window.OrderModalShell.close(dialog,{after:complete});}
function syncQ1ModalScrollLock(){window.OrderModalShell.sync();}
const showComma=n=>{const raw=numericInput(n);return raw===null?String(n??''):raw.replace(/\B(?=(\d{3})+(?!\d))/g,',');};
// v0.15R2 independent delivery domain: quote lines are purchasing items;
// allocations are separate logistics destinations (do not multiply buyer qty).
const ident=(prefix)=>`${prefix}-${crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}`;
const blankSite=()=>({id:ident('loc'),name:'',...addressFields(),status:'NONE',contactPhone:'',email:'',storePhone:'',addressState:'EMPTY',basicInfoDraft:true});
const blankAllocation=(lineId,locationId)=>({id:ident('alloc'),lineId,locationId,qty:'',mode:'FLEX',modeExplicit:false,freq:1,days:[],intervalWeeks:1,cycleCount:1,scheduleDetail:'count',weekPlans:[],qtySource:'auto',suggestedQty:null,variableQty:false,qtyMin:'',qtyMax:'',qualityTest:false,advanced:{contactChannels:['phone','sms','kakao'],orderProcess:'store',storeOffDays:[],memo:'',flexOrderProcess:'store',fixedOrderProcess:'seller',weekend:'ask',holiday:'ask',substituteHoliday:'ask',storeOffPolicy:'ask'}});
const locationById=id=>S.locations.find(l=>l.id===id);
const allocationById=id=>S.allocations.find(a=>a.id===id);
const siteName=loc=>loc?.name||loc?.road||'사업장';
const deliveryLabel=a=>a.mode==='FIXED'?(()=>{const r=OrderRepeatContract.fromAllocation(a);return r.cadence?.kind==='CONSULT'?'정기 주문 · 협의':r.cadence?.kind==='INTERVAL_DAYS'?'정기 주문 · '+r.period+'마다 1회':r.period==='매월'?'정기 주문 · 매월 '+(OrderRepeatContract.monthValue(r.date).valid?OrderRepeatContract.monthValue(r.date).display:'날짜 미입력'):'정기 주문 · '+r.period+' · 매주 '+r.frequency+(r.legacyReviewRequired?' (횟수 재확인)':'');})():a.mode==='ONCE'?'1회 주문':'소진 시 주문';

// Q3 completeness means every SKU has an assigned, valid site; not merely 1 allocation.
const addressComplete=()=>S.locations.length>0&&S.locations.every(siteValid);
const allocationValid=a=>{
 if(!lineById(a.lineId)||!locationById(a.locationId)||!siteValid(locationById(a.locationId)))return false;
 return !q4ReviewVerdict(S).fieldErrors.some(issue=>issue.stage==='q4'&&issue.lineId===a.lineId&&(!issue.siteId||issue.siteId===a.locationId));
};
const siteValid=site=>window.OrderSiteContract.valid(site);
const deliveryComplete=()=>addressComplete()&&S.allocations.length>0&&!orderVerdict('full').fieldErrors.some(e=>e.stage==='q4');
const shippingRows=()=>S.lines.flatMap(l=>S.allocations.filter(a=>a.lineId===l.id).map(a=>({line:l,allocation:a,site:locationById(a.locationId)})));
function ensureMigration(data){
 const d=blank();d.lines=(data.lines||[]).map((l,i)=>({...l,id:String(l.id||ident('legacy')),qty:String(l.qty||''),qtyUnit:l.qtyUnit||(String(l.pack)==='30'?'tray':'pack'),price:String(l.price||'')}));
 if(simpleMode)d.simpleQuote=upgradeSimpleQuote(data.simpleQuote??blankSimpleQuote(),{line:d.lines[0]??null});
 d.locations=Array.isArray(data.locations)?data.locations:[];d.allocations=Array.isArray(data.allocations)?data.allocations:[];
 if(!d.locations.length&&data.address?.road){const l={...blankSite(),...data.address,name:'기본 사업장'};d.locations.push(l);d.allocations=d.lines.map(x=>({...blankAllocation(x.id,l.id),qty:String(x.drop||''),mode:data.delivery?.mode||'FLEX',freq:Number(data.delivery?.freq)||1,days:data.delivery?.days||[]}));}
 d.locations=d.locations.filter(x=>x&&x.id);d.allocations=d.allocations.filter(a=>a&&d.lines.some(l=>l.id===a.lineId)&&d.locations.some(loc=>loc.id===a.locationId));
 d.allocationRevision=Number.isSafeInteger(data.allocationRevision)&&data.allocationRevision>=0?data.allocationRevision:0;d.current=data.current||null;d.open=data.open??'q1';if(!d.lines.length&&data.bodyCheckpoint)d.bodyCheckpoint=structuredClone(data.bodyCheckpoint);return d;
}

// Visible allocation mapping is derived, never stored as a separate source of truth.
function siteAssignmentSummary(){
 return S.lines.map(l=>`${itemIdentity(l)} → ${S.allocations.filter(a=>a.lineId===l.id).map(a=>siteName(locationById(a.locationId))).join('·')||'납품지 미지정'}`).join('\n');
}

// One durable owner; screen navigation never writes product data.
const storage=createBrowserStorage({...environment?.storageOptions,...(simpleMode?{key:'order_simple_prework_0581',lockName:'order-simple-prework-0581',migrateLegacy:false}:{})}),storageHydration=simpleMode||member()?storage.load():null;
let storageRevision=null,storageToken=null,storageReady=false,storagePending=0,storageFailure=null;
let storageEpoch=0,uncertainWrite=null;
let storageTail=Promise.resolve(),lastCommitted=structuredClone(S),inlineDraft=false,storageMessage='';
let checkpointAttempt=null,checkpointReceipt=null,checkpointFeedbackTimer=null;
$('app').inert=true;
const storageText=result=>result.uncertain?'저장 결과를 확인하지 못했습니다. 다시 저장하거나 새로고침 후 확인해 주세요.':result.status==='CONFLICT'?'저장된 내용이 달라졌어요. 입력한 내용을 확인해 주세요.':result.status==='CORRUPT'||result.status==='UNSUPPORTED'?'저장된 입력을 불러올 수 없습니다. 입력을 초기화한 후 다시 시도해 주세요.':'입력을 저장하지 못했습니다. 다시 시도해 주세요.';
function storageFeedback(result,id='form-error'){
 if(result.status==='CANCELLED')return;
 const node=$(id)||$('form-error');storageMessage=storageText(result);node.textContent=storageMessage;node.hidden=false;node.classList.remove('ui-feedback-sr');node.setAttribute('role','alert');
 $('retry-input-save').hidden=!inlineDraft||result.status==='CONFLICT';
}
function storagePaint(){if(environment?.disposed)return;reconcileQuoteInput();document.documentElement.dataset.storagePending=String(storagePending>0);$('save-checkpoint').disabled=!storageReady||!!checkpointAttempt?.pending;if(storageReady)refreshCompletionBadges();}
function save(candidate=S,{publish=true,canCommit=()=>true,errorId='form-error',transactionId=ident('save'),receiptReplay=false}={}){
 if(transactionId!==checkpointAttempt?.transactionId)clearCheckpointStatus();
 const snapshot=structuredClone(candidate),epoch=storageEpoch,allowed=()=>epoch===storageEpoch&&canCommit();storagePending++;storagePaint();
 const run=async()=>{
  if(!allowed())return {ok:false,status:'CANCELLED'};
  if(!receiptReplay)snapshot.allocationRevision=(lastCommitted.allocationRevision||0)+1;
  let result,fingerprint;
  try{fingerprint=JSON.stringify(projectStoredPayload(snapshot));if(uncertainWrite?.fingerprint===fingerprint)transactionId=uncertainWrite.transactionId;result=await storage.commit(snapshot,{expectedRevision:storageRevision,expectedToken:storageToken,transactionId,canCommit:allowed});}
  catch{result={ok:false,status:'WRITE_FAILED'};}
  document.documentElement.dataset.storageStatus=result.status;
  if(result.ok){storageRevision=result.revision;storageToken=result.versionToken;lastCommitted=structuredClone(result.data);
   if(publish)S={...snapshot,allocationRevision:result.data.allocationRevision};else S.allocationRevision=result.data.allocationRevision;
   uncertainWrite=null;storageFailure=null;if($('form-error').textContent===storageMessage)err('form-error','');$('retry-input-save').hidden=true;
   window.OrderEmailLifecycle?.reconcile();
  }else if(result.status!=='CANCELLED'){
   if(result.uncertain)uncertainWrite={fingerprint,transactionId};
   // A failed popup remains a draft. Cancelling it restores the prior confirmed state.
   if(!publish||result.uncertain||['CONFLICT','CORRUPT','UNSUPPORTED','UNAVAILABLE'].includes(result.status))storageFailure=result;
   storageFeedback(result,errorId);if(storageFailure===result&&errorId!=='form-error')storageFeedback(result);
  }
  return {...result,transactionId};
 };
 const result=storageTail.then(run,run);storageTail=result.catch(()=>{});
 return result.finally(()=>{storagePending--;if(!storagePending&&!storageFailure)inlineDraft=false;storagePaint();});
}
// A body checkpoint uses this same serial/revisioned owner. Private editor drafts
// never enter its projection; the sole extra field is the initial inline Q1 pick.
function bodyCheckpoint(){
 const candidate=structuredClone(S);delete candidate.bodyCheckpoint;
 if(!candidate.lines.length&&editorMode==='initial')candidate.bodyCheckpoint={version:'1.0.0',q1Selection:Object.fromEntries(['id','housing','size','pack'].map(key=>[key,String(editing[key]??'')]))};
 return candidate;
}
function checkpointSignature(candidate){const payload=projectStoredPayload(candidate);delete payload.allocationRevision;return JSON.stringify(payload);}
function paintCheckpointButton(state){
 const button=$('save-checkpoint');button.dataset.state=state;button.setAttribute('aria-label',state==='pending'?'저장 중':state==='saved'?'저장됨':'임시저장');
 if(state==='pending')button.setAttribute('aria-busy','true');else button.removeAttribute('aria-busy');
}
function clearCheckpointStatus(){clearTimeout(checkpointFeedbackTimer);checkpointFeedbackTimer=null;paintCheckpointButton('idle');const status=$('checkpoint-status');status.hidden=true;status.textContent='';status.dataset.state='idle';status.classList.remove('ui-feedback-sr');delete status.dataset.revision;delete status.dataset.transaction;}
function showCheckpointReceipt(receipt){
 clearTimeout(checkpointFeedbackTimer);paintCheckpointButton('saved');const status=$('checkpoint-status');status.hidden=false;status.classList.add('ui-feedback-sr');status.textContent='저장됨';status.dataset.state='saved';status.dataset.revision=String(receipt.revision);status.dataset.transaction=receipt.transactionId;
 // Only the receipt presentation expires. Success itself is reached solely by
 // the real serialized storage result above, never by elapsed time.
 checkpointFeedbackTimer=setTimeout(()=>{if(checkpointReceipt===receipt&&status.dataset.state==='saved'){paintCheckpointButton('idle');status.hidden=true;}},1400);
}
$('save-checkpoint').onclick=async()=>{
 if(!storageReady||checkpointAttempt?.pending||siteEditing||skuDraftActive()||deliveryDraft||q4AssignmentDraft||document.querySelector('dialog[open]'))return;
 // Explicit simple estimates require all four stages. Automatic draft recovery
 // and mode switching deliberately keep their own partial-input policy.
 if(simpleMode&&!orderValidationProjection().canCheckpoint)return;
 const candidate=bodyCheckpoint(),signature=checkpointSignature(candidate);
 const replay=checkpointReceipt?.signature===signature&&checkpointReceipt.revision===storageRevision?checkpointReceipt:null;
 const attempt={pending:true,transactionId:replay?.transactionId||ident('checkpoint'),signature,epoch:storageEpoch};checkpointAttempt=attempt;
 clearCheckpointStatus();paintCheckpointButton('pending');const status=$('checkpoint-status');status.hidden=false;status.textContent='';status.dataset.state='pending';
 const result=await save(replay?.data||candidate,{publish:false,transactionId:attempt.transactionId,receiptReplay:!!replay,canCommit:()=>checkpointAttempt===attempt&&attempt.epoch===storageEpoch&&checkpointSignature(bodyCheckpoint())===signature});
 attempt.pending=false;storagePaint();if(checkpointAttempt!==attempt)return;
 if(result.ok){
  if(candidate.bodyCheckpoint)S.bodyCheckpoint=structuredClone(candidate.bodyCheckpoint);else delete S.bodyCheckpoint;
  checkpointReceipt={signature,revision:result.revision,transactionId:result.transactionId,data:structuredClone(result.data)};if((!simpleMode||complete())&&checkpointSignature(bodyCheckpoint())===signature)showCheckpointReceipt(checkpointReceipt);else clearCheckpointStatus();
 }else if(result.status==='CANCELLED')clearCheckpointStatus();
 else{paintCheckpointButton('idle');status.classList.remove('ui-feedback-sr');status.hidden=false;status.textContent=storageText(result);status.dataset.state=result.status==='CONFLICT'?'conflict':'failed';delete status.dataset.revision;delete status.dataset.transaction;}
};

if(!environment)mountQuoteModePresentation(document.body,window);
bindQuoteModeSwitch({
 menuTrigger:environment?.menuTrigger,
 simple:simpleMode,dialog:$('quote-mode-dialog'),trigger:$('quote-mode-switch'),shell:window.OrderModalShell,
 source:bodyCheckpoint,guard:opener=>{
  if(!guardPendingEdits('mode-switch'))return false;
  if(!simpleMode||member())return true;
  if(environment?.requestDetailedLogin)environment.requestDetailedLogin();
  else onAuthRequest?.({opener,afterLogin:()=>$('quote-mode-switch').click()});
  return false;
 },detailedStore:()=>{
  const local=createBrowserStorage(environment?.storageOptions);
  return environment?.draftSync?.destinationStore(local)??local;
 },
 saveCurrent:async canCommit=>{
  async function checkpoint(){
  const candidate=bodyCheckpoint(),signature=checkpointSignature(candidate);
  if(checkpointSignature(lastCommitted)===signature){
   const latest=await storage.inspectCurrent();
   if(!latest.ok)return latest;
   return latest.revision===storageRevision&&latest.versionToken===storageToken?{ok:true}:{ok:false,status:'CONFLICT'};
  }
  return save(candidate,{publish:false,canCommit:()=>canCommit()&&checkpointSignature(bodyCheckpoint())===signature,errorId:'quote-mode-error'});
  }
  const result=await checkpoint();
  if(!result.ok||!canCommit()||!environment?.draftSync)return result;
  return environment?.draftSync.flush({isCurrent:canCommit});
 },
 navigate:toSimple=>{if(onModeRequest)return onModeRequest(toSimple);const target=new URL(location.href);if(toSimple)target.searchParams.set('mode','simple');else target.searchParams.delete('mode');target.searchParams.set('step','q1');target.hash='/form';location.assign(target.href);},
 preference:{get:()=>{try{return location.protocol!=='file:'&&(environment?.localStorage??window.localStorage).getItem(environment?.modeNoticeKey??'order_quote_mode_notice_v1')==='dismissed';}catch{return false;}},set:()=>{try{if(location.protocol!=='file:')(environment?.localStorage??window.localStorage).setItem(environment?.modeNoticeKey??'order_quote_mode_notice_v1','dismissed');}catch{}}}
});
// Explicit reset is a revisioned tombstone, never removeItem plus legacy fallback.
let resetAttempt=null;
$('retry-input-save').onclick=()=>{if(inlineDraft&&!storagePending)void save(S,{publish:false});};
const resetDialog=$('reset-input-confirm');
function cancelReset(){if(resetAttempt)resetAttempt.cancelled=true;OrderModalShell.close(resetDialog);}
$('reset-input').onclick=()=>{
 if(!storageReady||siteEditing||skuDraftActive()||deliveryDraft||q4AssignmentDraft||document.querySelector('dialog[open]'))return;
 resetAttempt=null;err('reset-input-error','');OrderModalShell.open(resetDialog,{variant:'compact',history:true,returnFocus:$('reset-input'),initialFocus:()=>resetDialog.querySelector('[data-reset-cancel]')});
};
resetDialog.querySelector('[data-reset-cancel]').onclick=cancelReset;OrderModalShell.bind(resetDialog,cancelReset);
resetDialog.querySelector('[data-reset-confirm]').onclick=async()=>{
 if(resetAttempt?.pending)return;const attempt={pending:true,cancelled:false,transactionId:resetAttempt?.transactionId||ident('reset')};resetAttempt=attempt;storageEpoch++;checkpointAttempt=null;checkpointReceipt=null;clearCheckpointStatus();storagePending++;storagePaint();
 const run=async()=>{let result;try{result=await storage.reset({expectedRevision:storageRevision,expectedToken:storageToken,transactionId:attempt.transactionId,canCommit:()=>resetAttempt===attempt&&!attempt.cancelled&&resetDialog.open&&!resetDialog.classList.contains('is-closing')});}catch{result={ok:false,status:'WRITE_FAILED'};}
  document.documentElement.dataset.storageStatus=result.status;
  if(result.ok){settleQ2Costs();storageRevision=result.revision;storageToken=result.versionToken;S=blank();lastCommitted=structuredClone(S);editing=empty();editorMode='initial';addingSku=false;inlineDraft=false;uncertainWrite=null;storageFailure=null;simpleConsultationGeneration++;skuConsultationAdvance=false;simpleUI?.resetLocal();err('form-error','');$('retry-input-save').hidden=true;OrderEmailLifecycle.reconcile();OrderModalShell.close(resetDialog,{after:()=>changeOpen('q1')});}
  else if(result.status!=='CANCELLED'){if(result.uncertain||['CONFLICT','CORRUPT','UNSUPPORTED','UNAVAILABLE'].includes(result.status))storageFailure=result;storageFeedback(result,'reset-input-error');}return result;
 };
 const result=storageTail.then(run,run);storageTail=result.catch(()=>{});await result;attempt.pending=false;storagePending--;storagePaint();
};
let current='home';
let quoteInputRevision=0,quoteInputSignature=null,quoteSnapshot=null;
// Provisional monthly scope cannot be sent as a proven detailed quote request.
const quoteService=createQuoteRequestService({provider:simpleMode?null:quoteProvider,onChange:snapshot=>{quoteSnapshot=snapshot;if(current==='result')paintQuoteResult();}});
function reconcileQuoteInput(){
 const input=simpleMode?projectSimpleInput(S):projectQuoteInput(S),signature=JSON.stringify(input);
 if(signature!==quoteInputSignature){quoteInputSignature=signature;quoteInputRevision++;quoteService.reconcileRevision(quoteInputRevision);}
 return input;
}
// A host may supply its own issued-quote reader and destinations. The public
// entry supplies neither. Markup and URL parameters never opt into history.
const privateProduct=typeof issuedQuotes?.read==='function'&&typeof issuedQuotes.navigate==='function'?issuedQuotes:null;
const issuedId=()=>{const raw=new URLSearchParams(location.search).get('quote');return privateProduct&&raw&&/^[a-z0-9_-]{1,128}$/i.test(raw)?raw:null;};
let issuedRequest=null;
const resultStyle=document.createElement('style');resultStyle.textContent=quoteResultScreenCss;document.head.append(resultStyle);
const guideKey='order_result_graph_guide_v1';
const isolatedResult=()=>location.protocol==='file:'||document.documentElement.dataset.qaLabStorage==='ISOLATED_MEMORY';
// The public quote page has no account, reservation or order transport. Keep
// the current result open and offer a way back to the same mode's inputs.
async function explainResultAction(action){
 const trigger=$('receipt').querySelector('[data-action="'+action+'"]');
 if(action==='consult'&&trigger?.closest?.('.oq-lock[data-state="guest"]')&&!member()&&typeof onAuthRequest==='function')
   return onAuthRequest({action,opener:trigger});
 if(action==='consult'&&trigger?.closest?.('.oq-lock[data-state="unverified"]')&&member()&&typeof environment?.openConsultation==='function'){
   if(await environment.openConsultation(trigger))return;
 }
 const [title,message]={
  verify:['지금은 사업자 확인을 할 수 없어요','회원가입과 사업자 확인 기능이 아직 연결되지 않아 실제 납품가를 조회할 수 없어요.'],
  consult:['지금은 상담을 예약할 수 없어요','상담 요청은 전송되지 않았어요. 입력한 구매 조건은 다시 확인할 수 있어요.'],
  delivery:['지금은 납품을 요청할 수 없어요','주문이 접수되지 않았어요. 입력한 납품 조건을 확인하거나 수정할 수 있어요.']
 }[action];
 const shell=window.OrderModalShell;
 let dialog=$('result-action-notice');
 if(!dialog){
  dialog=document.createElement('dialog');
  dialog.id='result-action-notice';dialog.className='q1-sku-dialog t-modal';
  dialog.setAttribute('aria-labelledby','result-action-title');
  dialog.setAttribute('aria-describedby','result-action-message');
  dialog.innerHTML='<div class="q1-confirm"><h2 id="result-action-title"></h2><div class="q1-confirm-message"><p id="result-action-message"></p></div>'+
   '<div class="ui-transaction-group"><button type="button" class="ui-transaction-action" data-result-close>닫기</button>'+
   '<button type="button" class="ui-transaction-action ui-transaction-action--primary" data-result-inputs>입력 내용 보기</button></div></div>';
  document.body.append(dialog);
  dialog.querySelector('[data-result-close]').onclick=()=>shell.close(dialog);
 }
 if(dialog.open)return;
 $('result-action-title').textContent=title;
 $('result-action-message').textContent=message;
 const prior=history.state;
 shell.open(dialog,{variant:'compact',role:'confirm',history:true,returnFocus:trigger||document.activeElement,
  initialFocus:()=>dialog.querySelector('[data-result-close]')});
 const entry=history.state;
 dialog.querySelector('[data-result-inputs]').onclick=()=>shell.close(dialog,{after:()=>{
  // With reduced motion the shell can finish before its history.back().
  // Let that traversal retire the dialog entry before pushing the form.
  const start=performance.now();
  function resume(){
   if(dialog.open)return;
   if(entry!==prior&&history.state===entry&&performance.now()-start<1000)requestAnimationFrame(resume);
   else show('form');
  }
  resume();
 }});
}
const resultHost=$('receipt');
const resultScreen=mountQuoteResult(resultHost,{
 brand:!environment?.externalHeader,onLock:status=>showLockedResult(status),
 jelly:code1Jelly,magneticAction:mountMagneticAction,brandFactory:OrderProductBrand,
 get brandAccount(){return window.ORDER_BRAND_ACCOUNT_CONTEXT||{};},
 get guide(){try{return isolatedResult() || (environment?.localStorage??window.localStorage).getItem(guideKey)!=='seen';}catch{return true;}},
 onGuideSeen(){if(!isolatedResult()){try{(environment?.localStorage??window.localStorage).setItem(guideKey,'seen');}catch{}}},
 onDetail:async()=>issuedId()?readIssuedResult(issuedId()):projectProductResult(quoteService.snapshot()),
 onAction(action){
   if(action==='signup'){onAuthRequest?.();return;}
   if(['consult','delivery','verify'].includes(action)){
     if(privateProduct)privateProduct.navigate(action,action==='verify'?null:issuedId());
     else if(action==='verify'&&typeof onAuthRequest==='function')onAuthRequest();
     else explainResultAction(action);
     return;
   }
   if(issuedId() && action==='same'){
     // Server-scoped quote history retains the issued conditions when the browser has no original input draft.
     privateProduct.navigate(action,issuedId());return;
   }
   const leaving=issuedId();
   if(leaving&&!environment){const url=new URL(location.href);url.searchParams.delete('quote');history.replaceState(history.state,'',url);}
   show('form');
   if(action==='new'){
     moveToInputStage('q1');
     const hasInput=S.lines.length||S.locations.length||S.allocations.length||editing.housing||editing.size||editing.pack
       ||(simpleMode&&JSON.stringify(S.simpleQuote)!==JSON.stringify(blankSimpleQuote()));
     if(hasInput)$('reset-input').click();
   }
 }
});
async function readIssuedResult(id){
 const response=await privateProduct.read(id,{signal:issuedRequest?.signal});
 if(!response.ok)throw Object.assign(new Error('QUOTE_READ_FAILED'),{status:response.status});
 const data=await response.json();
 if(data.id!==id)throw Error('QUOTE_MISMATCH');
 const view=projectIssuedQuoteResult(data);
 if(view.state==='unavailable'&&data.status==='ISSUED'&&Date.parse(data.issuedAt)<Date.parse(data.expiresAt)
    &&data.response?.status==='OK'&&data.response.completion==='COMPLETE'&&Array.isArray(data.response.quotes)&&!data.response.quotes.length)return {state:'no-offer'};
 return view.state==='expired'&&data.historyGraph?{...view,historyGraph:data.historyGraph}:view;
}
async function loadIssuedResult(id){
 issuedRequest?.abort();const request=new AbortController();issuedRequest=request;
 if(environment&&!member()){showLockedResult(401);return;}
 resultScreen.show({state:'pending'});
 try{const model=await readIssuedResult(id);if(!request.signal.aborted)resultScreen.show(model);}
 catch(error){if(!request.signal.aborted){if([401,403].includes(error.status))showLockedResult(error.status);else resultScreen.show({state:'unavailable'});}}
}
function paintQuoteResult(){
 if(issuedId()||current!=='result'||locksUnissued())return;
 const model=projectProductResult(quoteSnapshot);
 if(model.state==='unverified')clearInvoice();
 else{
  if(!$('quote-outcome-value'))renderInvoice();
  $('result-details').hidden=false;
 }
 patchQuoteResult(document,quoteResultView(quoteSnapshot,{currentPurchaseTotal:buyerTotal()}));
 resultScreen.show(model);
}
function clearInvoice(){
 $('result-details').hidden=true;$('result-details').open=false;$('result-detail-content').replaceChildren();
}
let lockedPreviewRequest=null;
function showLockedResult(status,submit=false){
 lockedPreviewRequest?.abort();
 const request=new AbortController();lockedPreviewRequest=request;
 resultScreen.clear();
 const guest=status===401||!member();
 const render=preview=>quoteLockMarkup(guest?'guest':'unverified',preview);
 const update=mountQuoteLock(resultHost,render(null),action=>{
   if(action==='consult'){
     if(privateProduct)privateProduct.navigate(action,issuedId());
     else explainResultAction(action);
   }else onAuthRequest?.(action);
 });
 const read=environment?.readQuotePreview;
 if(read)Promise.resolve(read({quoteId:issuedId(),state:S,submit,signal:request.signal})).then(preview=>{
   if(!request.signal.aborted&&current==='result'&&preview)update(render(preview));
 }).catch(()=>{});
}
function clearPrivateResult(){lockedPreviewRequest?.abort();lockedPreviewRequest=null;issuedRequest?.abort();issuedRequest=null;clearInvoice();resultScreen.clear();}
window.addEventListener('pagehide',()=>{quoteService.detach();clearPrivateResult();});
document.addEventListener('visibilitychange',()=>{
 if(current!=='result')return;if(!issuedId()){if(!document.hidden&&locksUnissued())showLockedResult();return;}
 if(document.hidden)clearPrivateResult();else void loadIssuedResult(issuedId());
});
window.addEventListener('pageshow',e=>{if(!e.persisted||current!=='result')return;if(issuedId())void loadIssuedResult(issuedId());else fromHash();});
// Field-owned error state, never animate or paint the entire accordion/dialog.
function legacyErrorState(id,message,missingChoices=message?.includes('난각번호')){
 if(id==='err-q4'&&simpleMode)simpleUI?.paintOrderFeedback(!!message);
 const candidates=id==='err-q1'?[...document.querySelectorAll('#sku-editor .picks')]:id==='err-q2'?[...document.querySelectorAll('#q2-lines input')]:id==='err-q3'?[...document.querySelectorAll('#site-editor input:not([type=hidden]),#q3-address-slot')]:[];
 for(const target of candidates){
  for(const control of [target,...target.querySelectorAll('[data-pick]')]){control.removeAttribute('aria-invalid');control.removeAttribute('aria-describedby');control.classList.remove('legacy-error-shake');}
  if(id==='err-q1')target.previousElementSibling?.removeAttribute('data-order-invalid');
 }
 if(!message)return;
 let invalid=[];
 if(id==='err-q1'&&missingChoices)invalid=[!editing.housing?$('picks-housing'):null,!editing.size?$('picks-size'):null,!editing.pack?$('picks-pack'):null].filter(Boolean);
 if(id==='err-q2'&&simpleMode){
  invalid=simpleVerdict().fieldErrors.filter(i=>i.stage==='q2').map(i=>$(i.fieldKey+'-'+i.lineId));
 }else if(id==='err-q2')invalid=S.lines.flatMap(l=>[!validMonthlyQuantity(l)?document.getElementById('qty-'+l.id):null,!valid(l.price)?document.getElementById('price-'+l.id):null]).filter(Boolean);
 if(id==='err-q3'&&siteEditing){invalid=OrderSiteContract.issues(siteEditing).filter(i=>!OrderSiteContract.isAwaiting(i)).map(i=>$(q3FieldId(i.key))).filter(Boolean);}
 for(const target of invalid){
  if(!target||target.closest('[hidden]'))continue;
  target.setAttribute('aria-invalid','true');target.setAttribute('aria-describedby',id);
  const controls=id==='err-q1'?[...target.querySelectorAll('[data-pick]')]:[target];
  if(id==='err-q1')target.previousElementSibling?.setAttribute('data-order-invalid','true');
  for(const control of controls){control.setAttribute('aria-invalid','true');control.setAttribute('aria-describedby',id);if(id!=='err-q2'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){control.classList.remove('legacy-error-shake');void control.offsetWidth;control.classList.add('legacy-error-shake');control.addEventListener('animationend',()=>control.classList.remove('legacy-error-shake'),{once:true});}}
 }
}
const err=(id,message,missingChoices=false)=>{
 const node=$(id);if(!node)return;
 if(id==='err-q1')node.toggleAttribute('data-missing-choices',!!message&&missingChoices);
 if(id==='err-q2')node.classList.toggle('ui-feedback-sr',!simpleMode);
 node.textContent=message||'';node.hidden=!message;legacyErrorState(id,message,missingChoices);
 if(id==='err-q2')refreshCompletionBadges();
};
function missingSpecification(message='난각번호·계란 크기·포장을 모두 선택해 주세요.'){
 err('err-q1',message,true);
 const first=$('sku-editor').querySelector('.picks[aria-invalid=true] [data-pick]');
 first?.focus({preventScroll:true});first?.scrollIntoView({block:'nearest',behavior:'instant'});
 return !!first;
}
const lineById=id=>S.lines.find(x=>String(x.id)===String(id));
const orderVerdict=(scope='full',target=null,confirmation=null)=>simpleMode?simpleVerdict():q4ReviewVerdict(S,confirmation);
function inspectSimpleQuote(state){
 const verdict=inspectSimpleDraft(state),{q4}=verdict.stages,simple=state.simpleQuote;
 // Empty is optional. An existing date can expire between save and restore.
 if(q4.ready&&simple.preferredDate){
  const mode=simple.orderKind==='ONCE'?'ONCE':'FIXED';
  if(!evaluateDate({date:simple.preferredDate,now:new Date(),...dateModeOptions(mode).policyOptions}).selectable){
   q4.issues.push('PREFERRED_DATE_INVALID');q4.ready=false;
  }
 }
 verdict.readyToAdvance=verdict.readyToAdvance&&q4.ready;
 return verdict;
}
function simpleVerdict(){
 const v=inspectSimpleQuote(S);
 const messages={q1:'계란 규격을 선택해 주세요.',q2:'월 구매량을 확인해 주세요.',q3:'사업장 수와 지역을 확인해 주세요.',q4:'주문 유형을 선택해주세요'};
 const details={PREFERRED_DATE_INVALID:'납품 희망 시기를 확인해 주세요.',CURRENT_PRICE_REQUIRED:'현재 구매가격을 확인해 주세요.',REGION_REQUIRED:'납품받을 지역을 선택해 주세요.',SITE_COUNT_REQUIRED:'사업장 수를 확인해 주세요.',FLEX_BASIS_REQUIRED:'주문 주기를 선택해 주세요.'};
 return {valid:v.readyToAdvance,confirmations:[],fieldErrors:Object.entries(v.stages).flatMap(([stage,value])=>value.issues.map(code=>({
  stage,fieldKey:code==='CURRENT_PRICE_REQUIRED'?'price':code==='PREFERRED_DATE_INVALID'?'preferredDate':stage==='q2'?'qty':stage,issueId:`simple:${stage}:${code}`,lineId:stage==='q2'?S.lines[0]?.id:undefined,message:details[code]||messages[stage]
 })))};
}
const buyerTotal=()=>simpleUnknown()?null:totalPurchaseCost(S.lines);

let pageSeq=0,emailGateAttempt=null;
// MSG0478: a single sequential, opacity-only page transition owner.
let routeAnimation=null;
function show(page,record=true,{emailProofs=null}={}){
 if(page!=='home'&&!simpleMode&&!member())return false;
 if(page!==current&&!guardPendingEdits('page'))return false;
 if(page==='result'&&!issuedId()&&!complete(emailProofs)){if(simpleMode&&current==='form'){requestValidationFeedback('result');return false;}page='form';err('form-error','구매조건을 먼저 모두 입력해 주세요.');}
 const prior=current,previous=$('page-'+prior),dest=$('page-'+page);
 if(prior==='form'&&page!=='form')settleQ2Costs();
 if(prior==='result'&&page!=='result'){quoteService.detach();clearPrivateResult();}
 const seq=++pageSeq,ready=seq>1&&prior!==page&&page!=='qa'&&prior!=='qa';
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 routeAnimation?.cancel();routeAnimation=null;
 const cleanup=node=>{node.classList.remove('active','leaving','entering');node.inert=true;node.setAttribute('aria-hidden','true');node.style.opacity='';};
 for(const p of ['home','form','result']){const n=$('page-'+p);if(n!==previous&&n!==dest)cleanup(n);}
 current=page;$('app').hidden=page==='qa';if($('qa-route'))$('qa-route').hidden=page!=='qa';
 if(page==='result' && issuedId()){
  clearInvoice();
  $('email-notice').hidden=true;void loadIssuedResult(issuedId());
 }else if(page==='result' && locksUnissued()){
  $('result-details').hidden=true;$('result-details').open=false;$('result-detail-content').replaceChildren();
  $('email-notice').hidden=true;showLockedResult(undefined,prior==='form');
 }else if(page==='result'){
  $('result-details').hidden=false;
  const input=reconcileQuoteInput();
  $('email-notice').hidden=true;
  if(prior!==page||quoteSnapshot?.inputRevision!==quoteInputRevision||['IDLE','STALE','DETACHED'].includes(quoteSnapshot?.status))quoteService.start({input,inputRevision:quoteInputRevision});
  else paintQuoteResult();
 }
 if(page==='form'){
   render();
   if(record&&prior==='result')environment?.notify?.({page,step:S.open,resultReturn:true});
 }
 const showDestination=()=>{if(seq!==pageSeq)return;
  if(previous&&previous!==dest)cleanup(previous);
  dest.classList.add('active');dest.classList.remove('leaving');dest.inert=false;dest.removeAttribute('aria-hidden');dest.style.opacity='';
  if(page==='form'){
   paintQ2Costs();
   // A member can enter from the introduction without a new document boot.
   if(ready&&prior==='home')openRequestedInput();
  }
  if(!ready||reduce){dest.classList.remove('entering');return;}
  dest.classList.add('entering');routeAnimation=dest.animate([{opacity:0},{opacity:1}],{duration:135,easing:'ease-out'});
  const mine=routeAnimation;mine.finished.then(()=>{if(seq===pageSeq&&routeAnimation===mine){dest.classList.remove('entering');routeAnimation=null;}},()=>{});
 };
 if(ready&&!reduce){previous.classList.add('leaving');previous.inert=true;previous.setAttribute('aria-hidden','true');
  routeAnimation=previous.animate([{opacity:1},{opacity:0}],{duration:90,easing:'ease-in'});
  const mine=routeAnimation;mine.finished.then(()=>{if(seq===pageSeq&&routeAnimation===mine){routeAnimation=null;showDestination();}},()=>{});
 }else showDestination();
 if(record&&location.hash!==`#/${page}`)history.pushState({},'',`#/${page}`);
 window.scrollTo({top:0,behavior:'instant'});return true;
}
function skuDraftActive(){return editorMode==='edit'||editorMode==='new'}
function complete(emailProofs=null){const v=simpleMode?simpleVerdict():q4ReviewVerdict(S,null,emailProofs);return q2Numeric.inspect().valid&&!storagePending&&!storageFailure&&!inlineDraft&&simpleUI?.inspect().q3InputValid!==false&&v.valid&&!v.confirmations.length&&!skuDraftActive()&&!siteFocusDirty()&&!siteEditingDirty()&&!q4DraftActive()&&!simpleUI?.hasDraft()}
function changeOpen(target,persist=true){if(target!==S.open&&!guardPendingEdits(target==='q2'?'q2-repair':'step'))return false;S.open=target;render();environment?.notify?.({mode:quoteMode,page:current,step:S.open});return true;}
function pickGroup(id,field,values){
 const widths={'왕란':24,'특란':22,'대란':20,'중란':18,'소란':16};
 $(id).innerHTML=values.map(t=>{
  const egg=field==='size'?`<span class="q1-egg-space" aria-hidden="true"><svg class="q1-egg" style="--egg-width:${widths[t]}px" viewBox="0 0 30 36" focusable="false"><defs><clipPath id="order-egg-inner-${widths[t]}"><path d="M15 3C9 3 4.6 11.5 4.6 20.7C4.6 28.7 9.3 33 15 33S25.4 28.7 25.4 20.7C25.4 11.5 21 3 15 3Z"/></clipPath></defs><path class="egg-shape" d="M15 3C9 3 4.6 11.5 4.6 20.7C4.6 28.7 9.3 33 15 33S25.4 28.7 25.4 20.7C25.4 11.5 21 3 15 3Z" vector-effect="non-scaling-stroke" clip-path="url(#order-egg-inner-${widths[t]})"/></svg></span>`:'';
  return `<button type="button" class="pick ui-choice ${field==='size'?'ui-choice--tile':'ui-choice--pill'}" data-pick="${field}" data-value="${esc(t)}" aria-pressed="${String(editing[field]===t)}">${egg}<span>${esc(t)}${field==='pack'?'구':''}</span></button>`;
 }).join('');
}
function lineSubtotal(l){return simpleUnknown()?null:currentPurchaseCost(l)}
function itemIdentity(l){return simpleMode&&S.simpleQuote.specUnknown?'계란 규격 미확인':sku(l)}
function labelLine(l,i){return itemIdentity(l)}
function editLine(id){let l=lineById(id);if(!l)return;editing={...l};S.current=l.id;addingSku=false;changeOpen('q1')}
// MSG0303: source-of-truth for *stored* stage completion. Open/closed and unsaved
// editor drafts do not recolor the badge; drafts do independently block result CTA.
function storedStageCompletion(verdict=orderVerdict('full')){
 const errors=verdict.fieldErrors;return {q1:!errors.some(e=>e.stage==='q1')&&S.lines.length>0,
  q2:!errors.some(e=>['q1','q2'].includes(e.stage))&&S.lines.length>0,
  q3:!errors.some(e=>['q1','q2','q3'].includes(e.stage))&&S.lines.length>0,
  q4:!errors.length&&!verdict.confirmations.length&&(simpleMode?inspectSimpleQuote(S).stages.q4.ready:S.allocations.length>0)};
}
function orderIssueLabel(issue){
 const line=lineById(issue.lineId),site=locationById(issue.siteId),number=S.lines.findIndex(l=>l.id===issue.lineId)+1;
 const product=line?`${number}번 · ${line.size} · ${line.pack}구`:issue.stage.toUpperCase();
 const loc=site?` / ${siteName(site)}`:'';
 return `${product}${loc} — ${issue.message}`;
}
// MSG0505: committed validity, active editing, pending proof and exposed errors
// are distinct projections. A draft may block navigation without being an error.
function orderEditingScopes(){
 const scopes=[];if(!q2Numeric.inspect().valid)scopes.push({owner:'numeric',stage:'q2',stages:['q2','q3','q4']});
 if(simpleUI?.inspect().q3InputValid===false)scopes.push({owner:'simple-count',stage:'q3',stages:['q3','q4']});
 if(simpleUI?.hasDraft())scopes.push({owner:'simple-order',stage:'q4',stages:['q4']});
 if(skuDraftActive())scopes.push({owner:'sku',stage:'q1',lineId:editing.id,isNew:editorMode==='new',stages:['q1','q2','q3','q4']});
 if(siteEditing)scopes.push({owner:'site',stage:'q3',siteId:siteEditing.id,isNew:!siteEditOriginal,stages:['q3','q4']});
 if(deliveryDraft||q4AssignmentDraft)scopes.push({owner:'delivery',stage:'q4',lineId:q4ReviewContext?.lineId||q4AssignmentDraft?.lineId||deliveryDraft?.lineId,stages:['q4']});
 return scopes;
}
function orderIssueUnderEdit(issue,scopes=orderEditingScopes()){
 return scopes.some(scope=>scope.owner==='sku'
  ?(['q1','q2','q4'].includes(issue.stage)&&issue.lineId===scope.lineId||scope.isNew&&issue.stage==='q1'&&!issue.lineId&&!S.lines.length)
  :scope.owner==='site'?['q3','q4'].includes(issue.stage)&&issue.siteId===scope.siteId
  :issue.stage==='q4'&&issue.lineId===scope.lineId);
}
function orderPageBlockers(scopes=orderEditingScopes()){
 return scopes.map(scope=>({stage:scope.stage,lineId:scope.lineId,siteId:scope.siteId,issueId:'block:'+scope.stage+':edit',blocker:true,kind:'editing'}));
}
let orderPageIssues=[];
function orderValidationProjection(scope='full'){
 const verdict=orderVerdict(scope),seen=new Set(),issues=[];
 for(const issue of verdict.fieldErrors){const key=[issue.stage,issue.lineId||'',issue.siteId||'',issue.fieldKey||issue.field||issue.issueId].join('|');if(seen.has(key))continue;seen.add(key);issues.push({...issue,groupKey:key});}
 const editingScopes=orderEditingScopes(),editingBlockers=orderPageBlockers(editingScopes);
 const pendingIssues=issues.filter(OrderSiteContract.isAwaiting),actionableErrors=issues.filter(i=>!OrderSiteContract.isAwaiting(i));
 const visibleErrors=simpleMode?[...actionableErrors]:actionableErrors.filter(i=>!orderIssueUnderEdit(i,editingScopes));
 // A partial date, quantity or region may temporarily hide a previously valid
 // value. Count the affected question once without changing the saved answer.
 if(simpleMode)for(const {owner,stage} of editingScopes){
  if(!['numeric','simple-count','simple-order'].includes(owner)||visibleErrors.some(issue=>issue.stage===stage))continue;
  visibleErrors.push({stage,fieldKey:stage,issueId:'simple:editing:'+stage,blocker:true,message:'입력한 내용을 확인해 주세요.'});
 }
 const exposedErrors=orderErrorExposure?visibleErrors:visibleErrors.filter(issue=>
  issue.stage==='q4'?environment?.showMissingOrder:issue.stage==='q2'&&!$('err-q2').hidden&&(!simpleMode||issue.message===$('err-q2').textContent));
 const stored=storedStageCompletion(verdict),stageStates=Object.fromEntries(['q1','q2','q3','q4'].map(stage=>{
  const editing=editingScopes.some(x=>x.stages.includes(stage)),awaiting=pendingIssues.some(x=>x.stage===stage),confirmation=verdict.confirmations.some(x=>(x.stage||'q4')===stage);
  return [stage,{valid:!issues.some(x=>x.stage===stage),storedComplete:stored[stage],complete:stored[stage]&&!editing&&!awaiting&&!confirmation&&!storagePending&&!storageFailure&&!inlineDraft,editing,awaiting,confirmation,errorExposed:exposedErrors.some(x=>x.stage===stage)}];
 }));
 const counts=Object.fromEntries(['q1','q2','q3','q4'].map(q=>[q,visibleErrors.filter(x=>x.stage===q).length]));
 const ready=verdict.valid&&!verdict.confirmations.length&&!editingBlockers.length&&!storagePending&&!inlineDraft;
 const canCheckpoint=!simpleMode||(ready&&(!storageFailure||storageFailure.status==='WRITE_FAILED'));
 return {...verdict,fieldErrors:issues,issues,pendingIssues,actionableErrors,visibleErrors,exposedErrors,editingScopes,editingBlockers,stageStates,counts,errorExposure:orderErrorExposure,canCheckpoint,valid:ready&&!storageFailure};
}
function openSiteActionConfirm({kind,id,trigger}){
 const lineMode=kind==='line-unlink',assignment=lineMode?q4AssignmentDraft:null;
 if(lineMode){if(!assignment||assignment.lineId!==id||!$('q4-assignment-dialog').open)return;}else if(!guardPendingEdits(kind))return;
 const line=lineMode?lineById(id):null,site=lineMode?null:kind==='site'?locationById(id):locationById(allocationById(id)?.locationId),allocation=kind==='unlink'?allocationById(id):null;
 if(lineMode?!line:!site||kind==='unlink'&&!allocation)return;
 const readTarget=()=>lineMode?JSON.stringify([lineById(id),S.allocations.filter(a=>a.lineId===id)]):JSON.stringify([locationById(site.id),allocation?allocationById(allocation.id):null,S.allocations.filter(a=>a.locationId===site.id)]);
 const snapshot=readTarget(),title=lineMode?'모든 연결을 해제할까요?':kind==='site'?siteName(site)+'을 삭제할까요?':'품목 연결을 해제할까요?',body=lineMode?itemIdentity(line)+'의 사업장 연결과 납품 설정을 모두 해제합니다. 사업장 정보와 다른 품목의 설정은 유지됩니다.':kind==='site'?'이 사업장의 정보와 연결된 납품 설정이 삭제됩니다.':siteName(site)+'에서 '+itemIdentity(lineById(allocation.lineId))+'의 납품 설정을 해제합니다.';
 let d=$('q3-action-confirm');if(!d){d=document.createElement('dialog');d.id='q3-action-confirm';d.className='q1-sku-dialog';d.setAttribute('aria-labelledby','q3-action-confirm-title');d.innerHTML='<div class="q1-confirm"><h2 id="q3-action-confirm-title"></h2><div id="q3-action-confirm-body"></div><p id="q3-action-confirm-failure" role="alert" hidden></p><div class="ui-transaction-group"><button type="button" class="ui-transaction-action" data-q3-confirm-cancel>취소</button><button type="button" class="ui-transaction-action" data-q3-confirm-apply></button></div></div>';document.body.append(d);}
 if(d.open)return;let settled=false,pending=false;
 $('q3-action-confirm-title').textContent=title;if(lineMode)$('q3-action-confirm-body').innerHTML='<p class="ui-confirm-identity">'+esc(itemIdentity(line))+'</p><div class="ui-confirm-copy"><p>연결된 사업장의 납품 설정을 모두 해제합니다.</p><p>사업장 정보와 다른 품목의 설정은 유지됩니다.</p></div>';else $('q3-action-confirm-body').textContent=body;$('q3-action-confirm-failure').hidden=true;const apply=d.querySelector('[data-q3-confirm-apply]');apply.textContent=kind==='site'?'삭제':'해제';apply.classList.toggle('ui-transaction-action--danger',kind==='site');apply.classList.toggle('ui-transaction-action--primary',kind!=='site');apply.disabled=false;
 const close=()=>{settled=true;OrderModalShell.close(d,{after:()=>{renderAddress();renderDelivery();refreshCompletionBadges();if(lineMode&&q4AssignmentDraft===assignment)paintQ4Assignment();}});};
 d.querySelector('[data-q3-confirm-cancel]').onclick=close;apply.onclick=async()=>{if(settled||pending)return;if(readTarget()!==snapshot||lineMode&&(q4AssignmentDraft!==assignment||assignment.lineId!==id)){$('q3-action-confirm-failure').textContent='대상 정보가 변경되었습니다. 취소 후 다시 확인해 주세요.';$('q3-action-confirm-failure').hidden=false;return;}
  pending=true;apply.disabled=true;const candidate=structuredClone(S);
  if(lineMode)candidate.allocations=candidate.allocations.filter(a=>a.lineId!==id);
  else if(kind==='site'){candidate.locations=candidate.locations.filter(x=>x.id!==site.id);candidate.allocations=candidate.allocations.filter(a=>a.locationId!==site.id);}else candidate.allocations=candidate.allocations.filter(a=>a.id!==allocation.id);
  const result=await save(candidate,{errorId:'q3-action-confirm-failure',canCommit:()=>!settled&&d.open&&readTarget()===snapshot&&(!lineMode||q4AssignmentDraft===assignment)});pending=false;
  if(!result.ok){apply.disabled=false;return;}if(lineMode){assignment.selected=[];assignment.originalIds=[];}close();};
 OrderModalShell.bind(d,close);OrderModalShell.open(d,{variant:'compact',role:'confirm',history:true,returnFocus:()=>trigger?.isConnected?trigger:lineMode?$('q4-assignment-next'):document.querySelector(`#q3-site-${CSS.escape(site.id)} > .accordion-trigger`)||$('add-site'),initialFocus:()=>d.querySelector('[data-q3-confirm-cancel]')});
}
function renderOrderPageFeedback({shake=false}={}){
 const surface=$('allocations-delivery');if(!surface)return;
 surface.querySelectorAll('.order-saved-issue').forEach(n=>n.remove());
 surface.querySelectorAll('.allocation-item[data-order-error-row]').forEach(n=>{n.removeAttribute('data-order-error-row');n.removeAttribute('tabindex');n.classList.remove('code1-validation-shake');});
 $('order-incomplete-list')?.remove();$('review-incomplete')?.remove();
 const projection=orderValidationProjection(),issues=projection.exposedErrors;orderPageIssues=issues;paintPageFieldIssues(issues,{shake,projection});paintStageCompletion(projection);
 for(const row of surface.querySelectorAll('.allocation-item')){const a=allocationById(row.dataset.allocation),issue=issues.find(x=>a&&x.stage==='q4'&&x.lineId===a.lineId&&x.siteId===a.locationId);if(issue)row.dataset.orderErrorRow='true';}
}

// One native input animation per field. Formatting, composition and selection stay with their existing controllers.
const entryMotion=new Map(),entryComposition=new WeakSet();
function animateEntry(input,deleting){
 if(environment?.handlesEntryMotion)return;
 if(document.hidden||!input?.matches?.('input:not([type=checkbox]):not([type=radio])')||!input.closest('#page-form,#site-editor-dialog,#address-editor-dialog,#q4-regular-dialog')||!input.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 entryMotion.get(input)?.cancel();
 const animation=input.animate([{translate:'0 0'},{translate:deleting?'0 1.25px':'0 -1.25px',offset:.38},{translate:'0 0'}],{duration:210,easing:'cubic-bezier(.22,1,.36,1)'});
 entryMotion.set(input,animation);
 animation.finished.then(()=>{if(entryMotion.get(input)===animation)entryMotion.delete(input);},()=>{});
}
document.addEventListener('compositionstart',e=>entryComposition.add(e.target));
document.addEventListener('compositionend',e=>{entryComposition.delete(e.target);animateEntry(e.target,false);});
document.addEventListener('input',e=>{if(!e.isComposing&&!entryComposition.has(e.target))animateEntry(e.target,e.inputType?.startsWith('delete'));});
const cancelEntryMotion=()=>{for(const animation of entryMotion.values())animation.cancel();entryMotion.clear();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelEntryMotion();});
window.addEventListener('pagehide',cancelEntryMotion);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',cancelEntryMotion);
function orderShake(target){
 if(!target||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 target.classList.remove('code1-validation-shake');void target.offsetWidth;target.classList.add('code1-validation-shake');
 target.addEventListener('animationend',()=>target.classList.remove('code1-validation-shake'),{once:true});
}
function navigateOrderIssue(issue,{animate=true}={}){
 if(issue?.stage==='q1'&&editorMode==='initial'&&!S.lines.length&&!selected(editing)&&!(simpleMode&&editing.specUnknown)){
  if(S.open!=='q1'&&!changeOpen('q1'))return false;
  return missingSpecification(issue.message);
 }
 if(!issue)return false;if(OrderSiteContract.isAwaiting(issue)){window.OrderEmailLifecycle?.retry();return false;}
 if(simpleMode){
  if(S.open!==issue.stage&&!changeOpen(issue.stage))return false;
  const target=issue.stage==='q1'?document.querySelector('#sku-editor:not([hidden]) [data-pick],#added-lines [data-edit]')
   :issue.stage==='q2'?$(issue.fieldKey+'-'+issue.lineId)
   :issue.issueId==='simple:q3:REGION_REQUIRED'?simpleUI.revealRegions()||$('simple-site-count')
   :issue.stage==='q3'?$('simple-site-count')
   :issue.fieldKey==='preferredDate'?document.querySelector('#simple-preferred-date [data-order-date-part=day]'):issue.issueId==='simple:q4:FLEX_BASIS_REQUIRED'?document.querySelector('#simple-flex-basis [role=listbox]')
   :document.querySelector('#simple-order-kinds [role=listbox]');
  err('err-'+issue.stage,issue.message||'입력을 확인해 주세요.');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',behavior:'instant'});if(animate)orderShake(target);return !!target;
 }
 if(issue.blocker){const x=issue.stage==='q4'?'q4-regular-dialog':issue.stage==='q1'?'sku-dialog':'site-editor';document.getElementById(x)?.focus?.();return true}
 if(issue.stage==='q4'){
  if(S.open!=='q4'&&!changeOpen('q4'))return false;
  const saved=S.allocations.find(a=>a.lineId===issue.lineId&&(!issue.siteId||a.locationId===issue.siteId));
  if(!saved){
   if(!issue.lineId)return false;
   const select=document.querySelector(`[data-q4-select-sites="${CSS.escape(issue.lineId)}"]`);
   if(!select)return false;
   q4BodySetExpanded(select.closest('.q4-body-item'),true);
   openQ4Assignment(issue.lineId,select);return true;
  }
  const edit=document.querySelector(`[data-q4-edit-line="${CSS.escape(saved.lineId)}"]`);
  if(!edit)return false;
  q4BodySetExpanded(edit.closest(".q4-body-item"),true);openRegularQ4(saved.id,edit);
  requestAnimationFrame(()=>q4ReviewUI.validate());return true;
 }
 if(S.open!==issue.stage&&!changeOpen(issue.stage))return false;
 requestAnimationFrame(()=>{
  const target=CODE1_ORDER_ERRORS.findTarget(issue,document);
  const action=issue.stage==='q1'?document.querySelector(`[data-edit="${CSS.escape(issue.lineId||'')}"]`):issue.stage==='q3'?document.querySelector(`[data-site-edit="${CSS.escape(issue.siteId||'')}"]`):null;
  if(action)action.click();
  requestAnimationFrame(()=>{CODE1_ORDER_ERRORS.applyAll(orderValidationProjection().actionableErrors.filter(x=>x.stage===issue.stage),document,{persist:false});CODE1_ORDER_ERRORS.navigateTo(issue,document,{animate})});
 });return true;
}
function requestValidationFeedback(action='finish',scope='full'){
 orderErrorExposure=true;const verdict=orderValidationProjection(scope);renderOrderPageFeedback();paintStageCompletion();updateResultCTA();
 if(verdict.valid)return true;const first=verdict.actionableErrors[0];if(verdict.pendingIssues.length)window.OrderEmailLifecycle?.retry();if(first)navigateOrderIssue(first,{animate:true});else if(verdict.confirmations.length){const line=verdict.confirmations[0].lineId,a=S.allocations.find(x=>x.lineId===line);if(a){openRegularQ4(a.id,document.querySelector(`[data-edit-allocation="${CSS.escape(a.id)}"]`));requestAnimationFrame(()=>q4ReviewUI.validate());}}
 return false;
}
function paintStageCompletion(projection=orderValidationProjection()){
 for(const q of ['q1','q2','q3','q4']){
  const btn=document.querySelector(`.accordion-trigger[data-open="${q}"]`);if(!btn)continue;
  const state=projection.stageStates[q],section=btn.closest('.t-acc'),isComplete=state.complete,hasError=state.errorExposed;
  section.dataset.complete=String(isComplete);section.dataset.storedComplete=String(state.storedComplete);section.dataset.editing=String(state.editing);section.dataset.awaiting=String(state.awaiting);section.dataset.confirmation=String(state.confirmation);section.dataset.valid=String(state.valid);
  section.dataset.orderErrorStage=String(hasError);section.dataset.error=String(hasError);
  const icon=btn.querySelector(':scope > .stage-check');if(icon){icon.classList.add('ui-completion');
   const retaining=inlineDraft&&storagePending&&!storageFailure&&
     state.storedComplete&&state.valid&&!state.editing&&!state.awaiting&&!state.confirmation&&
     ['saved-valid','draft-valid'].includes(icon.dataset.state);
   const preview=q==='q3'&&!state.editing&&!orderErrorExposure&&projection.stageStates.q2.complete&&
     S.locations.length>0&&S.locations.every(unverifiedDraft);
   const ink=hasError?'invalid':isComplete?'saved-valid':(retaining||preview)?'draft-valid':'empty';
   if(icon.dataset.state!==ink)icon.dataset.state=ink;}
  btn.classList.toggle('is-done',isComplete);section.dataset.status=hasError?'error':S.open===q?'active':isComplete?'done':'pending';
 }
}
// MSG0298: closed headers retain their fixed title and disclosure chevron.
function updateResultCTA(){
 const button=$('to-result');if(!button)return;const p=orderValidationProjection();button.disabled=!!emailGateAttempt;button.removeAttribute('aria-disabled');button.dataset.actionState=p.valid?'result':'review';
 const label=emailGateAttempt?'확인 중':p.valid?'납품가 비교 결과 보기':p.visibleErrors.length?`미완료 항목 ${p.visibleErrors.length}개 확인`:'입력 내용 확인';if(button.textContent!==label)button.textContent=label;
 const checkpoint=$('save-checkpoint');
 checkpoint.disabled=!storageReady||!!checkpointAttempt?.pending||!p.canCheckpoint;
 if(!p.canCheckpoint&&checkpoint.dataset.state==='saved')clearCheckpointStatus();
 $('review-incomplete')?.remove();$('order-incomplete-list')?.remove();
 const owners=[];
 for(const stage of ['q1','q2','q3','q4']){
  const root=$('section-'+stage),trigger=root?.querySelector(':scope > .accordion-trigger'),title=trigger?.querySelector(':scope > .qcopy > strong');if(!title)continue;
  owners.push({key:stage,title,depth:0,available:true,matches:i=>i.stage===stage});
  if(stage==='q3')for(const site of S.locations){const child=$('q3-site-'+site.id),head=child?.querySelector(':scope > .accordion-trigger'),childTitle=head?.querySelector(':scope > .qcopy > strong');if(childTitle)owners.push({key:'q3|'+site.id,title:childTitle,depth:1,available:trigger.getAttribute('aria-expanded')==='true',matches:i=>i.stage==='q3'&&i.siteId===site.id});}
  if(stage==='q4')for(const item of root.querySelectorAll('[data-q4-body-line]')){const id=item.dataset.q4BodyLine,childTitle=item.querySelector('.q4-body-heading > button .q4-body-title'),mainOpen=trigger.getAttribute('aria-expanded')==='true';owners.push({key:'q4|'+id,title:childTitle,depth:1,available:mainOpen,matches:i=>i.stage==='q4'&&i.lineId===id});
   for(const row of item.querySelectorAll('[data-allocation]')){const a=allocationById(row.dataset.allocation);if(a)owners.push({key:'q4|'+id+'|'+a.locationId,title:row.querySelector('.q4-body-site-title'),depth:2,available:mainOpen&&item.dataset.expanded==='true',matches:i=>i.stage==='q4'&&i.lineId===id&&i.siteId===a.locationId});}
  }
 }
 OrderErrorBadges.paint(owners,p.exposedErrors);
 paintPageFieldIssues(p.exposedErrors,{projection:p});paintStageCompletion(p);
}
// MSG0313: check persisted values BEFORE entering a destructive save branch.
function skuInvalidationPlan(prev,next){
 const entries=[];
 if(!prev||!next)return {entries,kind:'none'};
 const packChanged=String(prev.pack)!==String(next.pack);
 const identityChanged=packChanged||prev.housing!==next.housing||prev.size!==next.size;
 if(!identityChanged)return {entries,kind:'none'};
 const take=(field,id,before)=>{if(before!==undefined&&before!==null&&String(before).trim()!=='')entries.push({field,id,before:String(before),after:''});};
 if(packChanged)take('lines.qty',prev.id,prev.qty);
 take('lines.price',prev.id,prev.price);
 if(packChanged)for(const a of S.allocations.filter(a=>a.lineId===prev.id))take('allocations.qty',a.id,a.qty);
 return {entries,kind:packChanged?'pack':'identity'};
}
function skuInvalidationCopy(plan){
 if(plan.kind==='identity')return '계란 정보를 변경하면 기존 구매단가를 다시 입력해야 합니다.';
 const fields=new Set(plan.entries.map(x=>x.field));
 const nouns=[];
 if(fields.has('lines.qty'))nouns.push('구매량');
 if(fields.has('lines.price'))nouns.push('가격');
 if(fields.has('allocations.qty'))nouns.push('납품수량');
 return `포장을 바꾸면 기존 ${nouns.join('·')}이 초기화됩니다.`;
}
function openSkuDialog(trigger){
 skuDraftBaseline=JSON.stringify(editing);skuSaveRevision++;skuConsultationAdvance=false;
 const dialog=$('sku-dialog');skuDialogReturnFocus=trigger||document.activeElement;
 skuDialogReturnSelector=trigger?.dataset?.edit?`[data-edit="${CSS.escape(String(trigger.dataset.edit))}"]`:trigger?.id?`#${CSS.escape(trigger.id)}`:null;
 skuDialogScrollY=window.scrollY;
 dialog.setAttribute('aria-label',editorMode==='edit'?'계란 정보 수정':'계란 추가 선택');
 dialog.removeAttribute('aria-labelledby');dialog.removeAttribute('aria-describedby');
 showQ1Modal(dialog);syncQ1ModalScrollLock();
 if(!environment||environment.canFocus())requestAnimationFrame(()=>{if(environment&&!environment.canFocus())return;const target=simpleMode&&editing.specUnknown?$('simple-known-edit'):$('picks-housing').querySelector('button[aria-pressed="true"]')||$('picks-housing').querySelector('button');target?.focus({preventScroll:true});});
}
function closeSkuDialog(after){
 const dialog=$('sku-dialog');
 hideQ1Modal(dialog,()=>{
  skuConfirmationPending=false;syncQ1ModalScrollLock();
  after?.();

 });
}
function openSkuDeleteDialog(id,button){
 if($('sku-dialog').open||$('sku-delete-dialog').open)return;
 const target=lineById(id);if(!target)return;
 pendingSkuDelete={id:target.id,focus:button,scrollY:window.scrollY};
 $('sku-delete-identity').textContent=itemIdentity(target);
 showQ1Modal($('sku-delete-dialog'));syncQ1ModalScrollLock();
 requestAnimationFrame(()=>$('sku-delete-cancel').focus({preventScroll:true}));
}
async function closeSkuDeleteDialog(commit=false){
 const ctx=pendingSkuDelete;if(!ctx||$('sku-delete-dialog').classList.contains('is-closing')||commit&&ctx.pending)return;
 if(commit){
  const target=lineById(ctx.id);
  if(!target){closeSkuDeleteDialog(false);return;}
  const candidate=structuredClone(S);candidate.lines=candidate.lines.filter(l=>l.id!==ctx.id);candidate.allocations=candidate.allocations.filter(a=>a.lineId!==ctx.id);
  if(candidate.current===ctx.id)candidate.current=candidate.lines[0]?.id||null;candidate.open='q1';ctx.pending=true;
  const result=await save(candidate,{errorId:'sku-delete-error',canCommit:()=>pendingSkuDelete===ctx&&!ctx.cancelled&&$('sku-delete-dialog').open});ctx.pending=false;
  if(!result.ok)return;
  editing=empty();addingSku=false;editorMode=S.lines.length?null:'initial';
 }else ctx.cancelled=true;
 hideQ1Modal($('sku-delete-dialog'),()=>{
  pendingSkuDelete=null;syncQ1ModalScrollLock();
  if(commit)render();
  requestAnimationFrame(()=>{
   window.scrollTo({top:ctx.scrollY,behavior:'instant'});
   const candidate=commit?document.querySelector(`[data-remove="${CSS.escape(String(S.lines[0]?.id||''))}"]`)||(simpleMode?null:$('add-line'))||document.querySelector('#section-q1 .accordion-trigger'):ctx.focus?.isConnected?ctx.focus:document.querySelector(`[data-remove="${CSS.escape(String(ctx.id))}"]`);
   candidate?.focus({preventScroll:true});
  });
 });
}
function showSkuConfirmation(plan){
 skuConfirmationPending=true;
 $('sku-confirm-copy').textContent=skuInvalidationCopy(plan);
 $('sku-confirm').hidden=false;
 $('sku-editor').hidden=true;
 $('sku-dialog').setAttribute('aria-labelledby','sku-confirm-title');$('sku-dialog').setAttribute('aria-describedby','sku-confirm-copy');$('sku-dialog').removeAttribute('aria-label');
 requestAnimationFrame(()=>$('sku-confirm-title').focus({preventScroll:true}));
}
function backFromSkuConfirmation(){
 skuConfirmationPending=false;$('sku-confirm').hidden=true;
 $('sku-dialog').removeAttribute('aria-labelledby');$('sku-dialog').removeAttribute('aria-describedby');$('sku-dialog').setAttribute('aria-label',editorMode==='edit'?'계란 정보 수정':'계란 추가 선택');$('sku-editor').hidden=false;
 requestAnimationFrame(()=>$('commit-sku').focus({preventScroll:true}));
}
function cancelSkuEditor(){
 skuSaveRevision++;skuSaving=false;skuConsultationAdvance=false;simpleConsultationGeneration++;
 const snapshot=skuEditSnapshot;addingSku=false;
 editing=empty();S.current=snapshot?snapshot.current:skuRestoreCurrent??S.lines[0]?.id??null;skuRestoreCurrent=null;skuEditSnapshot=null;editorMode=S.lines.length?null:'initial';
 if(snapshot)S.open=snapshot.open;
 err('err-q1','');closeSkuDialog(()=>{render();if(snapshot?.error)err('err-q1',snapshot.error);});
}
function savedPurchaseTags(line){
 const labels=[];
 if(simpleUnknown()){
  const {qty,unit:monthlyUnit}=S.simpleQuote.unknownMonthly;
  if(qty)labels.push(`월 예상 ${showComma(qty)}${({each:'개',tray:'판',pack:'팩'})[monthlyUnit]||''}`);
 }else{
  if(validMonthlyQuantity(line))labels.push(`월 ${monthlyQuantityText(line)}${quantityLabel(line)}`);
  if(valid(line.price)){
   const total=lineSubtotal(line);
   labels.push(total===null?`${unit(line.pack)}당 ${w(Number(line.price))}`:`월 구매액 ${w(total)}`);
  }
 }
 return labels.length?`<div class="sku-data saved-quantity-tags">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</div>`:'';
}

function savedRowActions(label,edit,remove,id,editLabel='수정',removeLabel='삭제',className=''){
 return `<div class="code1-text-actions saved-row-actions ${className}">
  ${CODE1_UI.textAction(editLabel,edit,esc(id),false,esc(label+' '+editLabel))}
  ${CODE1_UI.textAction(removeLabel,remove,esc(id),true,esc(label+' '+removeLabel))}
  <button type="button" class="saved-actions-toggle" data-saved-actions-toggle aria-label="${esc(label)} 작업 더 보기" aria-expanded="false">···</button>
 </div>`;
}

function render(){reconcileQuoteInput();if(editorMode==='initial'&&S.lines.length)editorMode=null;
 pickGroup('picks-housing','housing',H);pickGroup('picks-size','size',SZ);pickGroup('picks-pack','pack',PK);
 if($('err-q1').hasAttribute('data-missing-choices')){
  if(selected(editing)||editing.specUnknown||!editorMode)err('err-q1','');
  else legacyErrorState('err-q1',$('err-q1').textContent,true);
 }
 if(simpleMode)renderSimpleQ1();
 for(const q of ['q1','q2','q3','q4']){
  const exp=S.open===q,btn=document.querySelector(`.accordion-trigger[data-open="${q}"]`);
  btn.setAttribute('aria-expanded',String(exp));
  $('section-'+q).dataset.open=String(exp);
  $('body-'+q).firstElementChild.inert=!exp;
 }
 paintStageCompletion();
 updateResultCTA();
 const priorEditor=$('sku-editor');
 if(editorMode==='initial'&&priorEditor.parentElement?.id==='sku-dialog-slot')$('add-controls').after(priorEditor);
 $('added-lines').hidden=!S.lines.length;$('add-controls').hidden=!!editorMode||simpleMode;
 $('added-lines').innerHTML=S.lines.map(line=>`<div class="sku-entry" data-saved-row role="group" aria-label="${esc(itemIdentity(line))}" data-line-id="${esc(line.id)}"><div class="sku-entry-copy"><div class="sku-name">${esc(itemIdentity(line))}</div>${savedPurchaseTags(line)}</div>${simpleMode?simpleSkuAction(CODE1_UI.textAction,esc(line.id),esc(itemIdentity(line)+' 수정')):savedRowActions(itemIdentity(line),'edit','remove',line.id,'수정','삭제','sku-entry-actions')}</div>`).join('');
 const node=$('sku-editor');node.hidden=!editorMode||skuConfirmationPending;
 if(editorMode){
  const previous=lineById(editing.id);
  // No visible editor title; dialog accessible name is assigned on opening.
  $('commit-sku').hidden=editorMode==='initial';$('commit-sku').textContent=editorMode==='edit'?'저장':'추가';
  $('cancel-sku').hidden=editorMode==='initial';
  if(editorMode!=='initial')$('sku-dialog-slot').append(node);
  else $('add-controls').after(node);
 }else $('add-controls').after(node);
 $('sku-confirm').hidden=!skuConfirmationPending;
 renderQ2();if(simpleMode)simpleUI.render();else{renderAddress();renderDelivery();}$('q1-step-actions').hidden=simpleMode||!S.lines.length||!!editorMode;if(orderErrorExposure)renderOrderPageFeedback();
}
function renderSimpleQ1(){
 const editor=$('sku-editor'),actions=editor.querySelector('.sku-editor-actions');
 if(!$('simple-spec-unknown')){
  const button=document.createElement('button');button.id='simple-spec-unknown';button.type='button';button.className='ui-copy-action simple-spec-unknown';button.textContent='어떤 걸 골라야 할지 잘 모르겠어요';actions.before(button);
  button.onclick=()=>{editing.specUnknown=true;if(editing.consultationInterest===undefined)editing.consultationInterest=S.simpleQuote.consultationInterest;skuConsultationAdvance=false;if(editorMode==='initial')void upsertSku();
   else{
    if($('err-q1').hasAttribute('data-missing-choices'))err('err-q1','');
    render();
    $('simple-known-edit').focus({preventScroll:true});
   }};
  const selected=document.createElement('div');selected.id='simple-unknown-selection';selected.innerHTML='<h2>계란 규격 미확인</h2><button class="ui-copy-action ui-copy-action--primary" data-copy-align="end" type="button" id="simple-known-edit">규격 선택</button>';button.before(selected);
  $('simple-known-edit').onclick=()=>{editing.specUnknown=false;skuConsultationAdvance=false;render();requestAnimationFrame(()=>$('picks-housing').querySelector('button')?.focus({preventScroll:true}));};
 }
 const editingUnknown=!!editing.specUnknown;
 for(const group of editor.querySelectorAll(':scope > .subheading,:scope > .picks'))group.hidden=editingUnknown;
 $('simple-unknown-selection').hidden=!editingUnknown;$('simple-spec-unknown').hidden=editingUnknown;
 if(!$('simple-consultation-interest')){
  const row=document.createElement('label');row.id='simple-consultation-row';row.className='q4-check-row order-choice-row';row.innerHTML='<input type="checkbox" id="simple-consultation-interest"><span class="q4-check-icon order-choice-mark" aria-hidden="true">'+choiceCheck+'</span><span class="q4-check-copy">상담을 요청하고 싶어요</span>';$('added-lines').after(row);
  $('simple-consultation-interest').onchange=async event=>{
   const checked=event.target.checked;
   if(editorMode==='edit'){editing.consultationInterest=checked;skuConsultationAdvance=checked;return;}
   if(!S.simpleQuote.specUnknown||!S.lines.length)return;
   const sequence=++simpleConsultationGeneration,sourcePage=current,sourceStage=S.open;S.simpleQuote.consultationInterest=checked;inlineDraft=true;
   const result=await save(S,{publish:false,canCommit:()=>sequence===simpleConsultationGeneration&&current===sourcePage&&S.open===sourceStage&&S.simpleQuote.specUnknown&&S.simpleQuote.consultationInterest===checked&&!skuDraftActive()});
   if(!result.ok||sequence!==simpleConsultationGeneration||current!==sourcePage||S.open!==sourceStage)return;
   if(checked&&S.simpleQuote.specUnknown&&!editorMode){if(changeOpen('q2'))navigateRegularStage('q2');}else render();
  };
 }
 const inEditor=editorMode==='edit';if(inEditor)actions.before($('simple-consultation-row'));else $('added-lines').after($('simple-consultation-row'));
 $('simple-consultation-row').hidden=inEditor?!editingUnknown:!S.lines.length||!S.simpleQuote.specUnknown;
 $('simple-consultation-interest').checked=inEditor?!!editing.consultationInterest:S.simpleQuote.consultationInterest;
 document.querySelector('#section-q2 .qcopy strong').textContent=simpleUnknown()?'예상 구매량':'현재 구매량과 가격';
}
const lineDemandNote=line=>!simpleUnknown()&&valid(line.pack)?quantityDisplayNote(line):'';
const q2QuantityText=line=>simpleUnknown()?S.simpleQuote.unknownMonthly.qty:quantityInputText(line);
const q2DisplayUnit=line=>simpleUnknown()?S.simpleQuote.unknownMonthly.unit:quantityDisplayUnit(line);
const q2UnitLabel=line=>simpleUnknown()?(({each:'개',tray:'판',pack:'팩'})[q2DisplayUnit(line)]||'단위 선택'):q2DisplayUnit(line)==='each'?'개':unit(line.pack);
function syncQ2Tracks(){
 const list=$('q2-lines');if(!list?.clientWidth)return;
 const measure=input=>{const canvas=syncQ2Tracks.canvas||(syncQ2Tracks.canvas=document.createElement('canvas')),context=canvas.getContext('2d'),style=getComputedStyle(input);
  // The font shorthand can serialize empty with tabular numerals. Use its
  // actual longhands so canvas cannot silently keep the default 10px font.
  context.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].filter(Boolean).join(' ');return context.measureText(input.value||'0').width;};
 const quantities=[...list.querySelectorAll('[data-line-qty]')],prices=[...list.querySelectorAll('[data-line-price],[data-simple-budget]')];
 const qtyWidth=Math.max(140,...quantities.map(input=>measure(input)+44+24));
 const priceWidth=Math.max(0,...prices.map(input=>measure(input)+(input.nextElementSibling?.getBoundingClientRect().width||30)+18));
 list.dataset.numberStack=String(qtyWidth+28+priceWidth>list.clientWidth);
 list.style.setProperty('--ui-q2-quantity-track',Math.min(qtyWidth,Math.max(140,list.clientWidth-180))+'px');
}
window.addEventListener('resize',syncQ2Tracks);document.fonts?.ready.then(syncQ2Tracks);
const q2CostCounters=new Map();
const q2LineRenderKey=line=>JSON.stringify([line.id,itemIdentity(line),q2DisplayUnit(line),q2QuantityText(line),simpleUnknown()?S.simpleQuote.unknownMonthly.budget:String(line.price??'')]);
function settleQ2Costs(){for(const counter of q2CostCounters.values())counter.settle();}
function releaseQ2Cost(output){q2CostCounters.get(output)?.destroy();q2CostCounters.delete(output);}
function paintQ2Costs(editing=false){
 const list=$('q2-lines'),total=$('q2-aggregate');
 if(simpleUnknown()){for(const [output,counter]of q2CostCounters){counter.hide();const area=output.closest('.line-subtotal')||total;if(area){area.hidden=true;area.dataset.costVisible='false';}}total.hidden=true;total.dataset.costVisible='false';return;}
 const view=projectQ2Costs(S.lines,id=>{
  const panel=[...list.children].find(node=>node.dataset.lineId===String(id));
  const quantity=panel?.querySelector('[data-line-qty]'),price=panel?.querySelector('[data-line-price]'),unit=panel?.querySelector('[data-line-qty-unit]');
  return quantity&&price?{quantity:q2Numeric.inspectInput(quantity),price:q2Numeric.inspectInput(price),unit:unit?.value}:null;
 });
 const paint=(output,area,cost)=>{
  if(!output||!area)return;
  let counter=q2CostCounters.get(output);if(!counter){counter=createSpinningCounter(output,{view:environment?.window});q2CostCounters.set(output,counter);}
  if(cost===null){counter.hide();area.hidden=true;area.dataset.costVisible='false';return;}
  area.hidden=false;area.dataset.costVisible='true';counter.set(w(cost),{editing,visible:current==='form'&&$('page-form').classList.contains('active')&&S.open==='q2'});
 };
 for(const row of view.rows){const output=list.querySelector(`[data-line-subtotal="${CSS.escape(String(row.id))}"]`);paint(output,output?.closest('.line-subtotal'),row.cost);}
 paint($('q2-total'),total,view.total);
 for(const [output,counter]of q2CostCounters)if(!output.isConnected){counter.destroy();q2CostCounters.delete(output);}
}
function stampQ2Line(line){const panel=$('q2-lines').querySelector(`[data-line-id="${CSS.escape(String(line.id))}"]`);if(panel)panel.dataset.q2RenderKey=q2LineRenderKey(line);}
function updateQ2Unit(line){
 const panel=$('q2-lines').querySelector(`[data-line-id="${CSS.escape(String(line.id))}"]`);if(!panel)return;
 q2Numeric.replace(panel.querySelector('[data-line-qty]'),q2QuantityText(line),{notify:false});
 panel.querySelector('.ui-quantity-label').textContent=q2UnitLabel(line);
 panel.querySelector('[data-line-demand]').textContent=lineDemandNote(line);
 stampQ2Line(line);q2UnitMenu.refresh();paintQ2Costs();syncQ2Tracks();
}
window.addEventListener('pagehide',settleQ2Costs);
function q2LineMarkup(line){
 const unknown=simpleUnknown(),id=esc(line.id),displayUnit=q2DisplayUnit(line),quantityLabel=unknown?'월 예상 구매량':'월 구매량',units=unknown?[['each','개'],['tray','판'],['pack','팩']]:[['each','개'],[String(line.pack)==='30'?'tray':'pack',unit(line.pack)]];
 const budget=unknown?S.simpleQuote.unknownMonthly.budget:line.price;
 return `<fieldset class="line-panel" data-line-id="${id}" data-simple-unknown="${unknown}">${unknown?'':`<legend>${esc(itemIdentity(line))}</legend>`}<div class="pair">
 <div class="numeric-field ui-egg-field" data-q2-field="qty"><label for="qty-${id}">${quantityLabel}</label><div class="input-unit ui-egg-number"><input id="qty-${id}" data-line-qty="${id}" ${unknown?'data-simple-unknown-qty=""':''} type="text" inputmode="numeric" value="${esc(showComma(q2QuantityText(line)))}" placeholder="0" step="${unknown?'1':displayUnit==='each'?esc(line.pack||'1'):'1'}"><span class="ui-quantity-choice" data-open="false"><span class="ui-quantity-label" aria-hidden="true">${q2UnitLabel(line)}</span><svg class="ui-quantity-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg><button type="button" class="ui-quantity-trigger" role="combobox" id="q2-unit-trigger-${id}" aria-label="${quantityLabel} 단위" aria-haspopup="listbox" aria-expanded="false" aria-controls="order-quantity-menu" data-unit-trigger="${id}"></button><select class="ui-quantity-unit" aria-label="${quantityLabel} 단위" data-line-qty-unit="${id}" hidden aria-hidden="true" tabindex="-1">${!units.some(([value])=>value===displayUnit)?'<option value="" selected disabled>단위 확인</option>':''}${units.map(([value,label])=>`<option value="${value}" ${value===displayUnit?'selected':''}>${label}</option>`).join('')}</select></span></div><p class="muted q2-demand-note" data-line-demand="${id}"${unknown?' hidden':''}>${esc(lineDemandNote(line))}</p><p class="code1-q2-field-error ui-feedback-sr" id="q2-error-qty-${id}" role="alert" hidden></p></div>
 <div class="numeric-field ui-egg-field" data-q2-field="${unknown?'budget':'price'}"><label for="${unknown?'budget':'price'}-${id}">${unknown?'월 예산':'현재 구매가격'}</label><div class="input-unit ui-egg-number"><input id="${unknown?'budget':'price'}-${id}" ${unknown?'data-simple-budget':'data-line-price'}="${id}" ${unknown?'data-simple-monthly-budget=""':''} type="text" inputmode="numeric" value="${esc(showComma(budget))}" placeholder="0"><span>${unknown?'원':'원/'+unit(line.pack)}</span></div><p class="code1-q2-field-error ui-feedback-sr" id="q2-error-${unknown?'budget':'price'}-${id}" role="alert" hidden></p></div></div>
 ${unknown?'':`<div class="line-subtotal" hidden data-cost-visible="false"><span>현재 월 구매비용</span><output data-line-subtotal="${id}"></output></div>`}</fieldset>`;
}
function renderQ2(){
 const gate=$('q2-prerequisite'),preview=gate.firstElementChild;
 gate.hidden=S.lines.length>0;
 if(gate.hidden)preview.replaceChildren();
 else if(!preview.firstElementChild){
  // The disabled preview lives outside the bound list and has no saved line.
  preview.innerHTML=q2LineMarkup({id:'preview',pack:'30',qty:'',price:'',qtyUnit:'tray'});
  preview.querySelector('fieldset').disabled=true;
  // A reset must leave zero bound lines, including for form-wide selectors.
  for(const node of preview.querySelectorAll('*')){
   for(const key of Object.keys(node.dataset)){
    if(key.startsWith('line')||key.startsWith('simple')||key==='unitTrigger')delete node.dataset[key];
   }
  }
  preview.querySelector('legend')?.remove();
  err('err-q2','');
 }
 q2UnitMenu.close();
 const list=$('q2-lines'),existing=new Map([...list.children].map(node=>[node.dataset.lineId,node]));
 const rows=S.lines.map(line=>{const previous=existing.get(String(line.id)),key=q2LineRenderKey(line);if(previous?.dataset.q2RenderKey===key)return previous;const template=document.createElement('template');template.innerHTML=q2LineMarkup(line);const node=template.content.firstElementChild;node.dataset.q2RenderKey=key;return node;});
 for(const old of [...list.children])if(!rows.includes(old)){releaseQ2Cost(old.querySelector('[data-line-subtotal]'));old.remove();}
 rows.forEach((node,i)=>{if(list.children[i]!==node)list.insertBefore(node,list.children[i]||null);});
 if(!simpleMode)paintOneTimeOrders(rows,S.allocations);
 q2Numeric.refresh();q2UnitMenu.refresh();paintQ2Costs();syncQ2Tracks();
 if(orderErrorExposure)paintPageFieldIssues(orderValidationProjection().exposedErrors);
}
function paintPageFieldIssues(issues,{shake=false,projection=orderValidationProjection()}={}){
 const scopes=projection.editingScopes;
 // Q2 uses its existing one-pixel underline and a helper below the same input group.
 const current=new Map(issues.filter(i=>i.stage==='q2'&&i.lineId&&['qty','price'].includes(i.fieldKey)).map(i=>[i.lineId+'|'+i.fieldKey,i]));
 document.querySelectorAll('#q2-lines .numeric-field[data-q2-field]').forEach(group=>{
  const panel=group.closest('[data-line-id]'),id=panel?.dataset.lineId,kind=group.dataset.q2Field,issue=current.get(id+'|'+kind),input=group.querySelector('input'),note=group.querySelector('.code1-q2-field-error');
  group.dataset.orderInvalid=String(!!issue);
  const underline=group.querySelector('.input-unit');if(underline)underline.dataset.orderInvalid=String(!!issue);
  if(input){if(issue){input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',note.id);}else{input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');input.classList.remove('code1-validation-shake');}}
  if(note){note.textContent=issue?.message||'';note.hidden=!issue;}
  if(issue&&shake)orderShake(underline||input);
 });

 // Q3 summary fields consume the SAME exposed verdict as the CTA/editor.
 for(const site of S.locations){const root=$('q3-site-'+site.id);if(!root)continue;const own=issues.filter(i=>i.stage==='q3'&&i.siteId===site.id),bad=own.length>0;
  const editing=scopes.some(x=>x.owner==='site'&&x.siteId===site.id),complete=siteValid(site)&&!editing;root.dataset.editing=String(editing);root.dataset.error=String(bad);root.dataset.orderErrorStage=String(bad);root.dataset.complete=String(complete);root.dataset.state=bad?'error':complete?'complete':'empty';
  const check=root.querySelector(':scope > .accordion-trigger > .ui-completion');if(check)check.dataset.state=bad?'invalid':complete?'saved-valid':!editing&&!orderErrorExposure&&unverifiedDraft(site)?'draft-valid':'empty';
  const fields=new Set(own.map(i=>i.fieldKey||String(i.field||'').split(':').at(-1)));
  for(const group of root.querySelectorAll('[data-q3-summary-field]')){const invalid=fields.has(group.dataset.q3SummaryField);group.dataset.orderInvalid=String(invalid);group.setAttribute('aria-invalid',String(invalid));}
  for(const group of root.querySelectorAll('[data-q3-summary-value],[data-q3-summary-label]')){const key=group.dataset.q3SummaryValue||group.dataset.q3SummaryLabel;group.dataset.orderInvalid=String(fields.has(key));}
 }

 // Q4 saved rows consume the same stage/line/site/field keys as editor and CTA.
 for(const item of document.querySelectorAll('#section-q4 [data-q4-body-line]')){const id=item.dataset.q4BodyLine,rows=S.allocations.filter(a=>a.lineId===id),editing=scopes.some(x=>x.lineId===id||x.owner==='site'&&rows.some(a=>a.locationId===x.siteId));item.dataset.editing=String(editing);item.dataset.error=String(issues.some(i=>i.stage==='q4'&&(!i.lineId||i.lineId===id)));item.dataset.complete=String(!editing&&rows.length>0&&rows.every(allocationValid)&&!projection.fieldErrors.some(i=>i.stage==='q4'&&(!i.lineId||i.lineId===id)));}
 for(const row of document.querySelectorAll('#section-q4 [data-allocation]')){const a=allocationById(row.dataset.allocation);if(!a)continue;const own=issues.filter(i=>i.stage==='q4'&&i.lineId===a.lineId&&i.siteId===a.locationId),bad=own.length>0;row.dataset.orderErrorRow=String(bad);row.setAttribute('aria-invalid',String(bad));
  const fields=new Set(own.map(i=>i.fieldKey||String(i.field||'').split(':').at(-1)));
  for(const el of row.querySelectorAll('[data-q4-summary-fields]')){const keys=el.dataset.q4SummaryFields.split(' '),invalid=keys.some(k=>k==='repeat'? [...fields].some(f=>f==='repeat'||['repeat-contract','frequency','monthDay','date','legacy','period'].includes(f)||f.startsWith('weekdays-')):fields.has(k));el.dataset.orderInvalid=String(invalid);el.setAttribute('aria-invalid',String(invalid));}
 }
}

function updateLineSpend(){const l=lineById(S.current);$('line-total').textContent=l&&lineSubtotal(l)!==null?w(lineSubtotal(l)):'—';}
// Owns Q3 and Q4 only. v0.15R1 Q1/Q2 layout code remains from baseline.
let siteDirectory=environment?.siteDirectory??null;
let siteEditing=null;let siteEditOriginal=null;let siteDraftBaseline=null;let siteEditGeneration=0;let primarySiteId=null;let focusedDetailDraft=null;let siteManagementOpen=false;let connectingLineId=null;let editingAllocationId=null;let deliveryDraft=null;
const q3Expanded=new Map();let q3EditorReturn=null,q3EditorSelector='#add-site',q4AssignmentDraft=null;const addressTrace=[];
const addressMarkup=site=>addressLines(site).map(line=>`<span>${esc(line)}</span>`).join('');
const addressEditor=createAddressEditor({
 document,service:environment?.addressService,
 getParent:()=>siteEditing&&$('site-editor-dialog').open&&!$('site-editor-dialog').classList.contains('is-closing')?{siteId:siteEditing.id,generation:siteEditGeneration,site:siteEditing}:null,
 onInvalid:control=>orderShake(control),
 onConfirm:({siteId,generation,address})=>{
  if(!siteEditing||siteEditing.id!==siteId||siteEditGeneration!==generation||!$('site-editor-dialog').open||q3SaveBusy)return false;
  if(siteEditOriginal&&!locationById(siteId))return false;
  Object.assign(siteEditing,addressFields(address));siteEditing.addressState=addressStatus(siteEditing).state;
  q3PaintAddress();q3SyncSaveAction();
  const exposed=[...$('site-editor-dialog').querySelectorAll('[data-q3-field][data-error="true"]')].map(g=>g.dataset.q3Field);
  q3PaintErrors(OrderSiteContract.issues(siteEditing).filter(i=>exposed.includes(i.key)),{focus:false});refreshCompletionBadges();return true;
 }
});
function deliveryQuantityMarkup(line,allocation,review=false){
 const tag=label=>`<span class="saved-quantity-tag">${esc(label)}</span>`;
 if(!line)return review?{monthly:null,perDelivery:null}:'회당 수량 미설정';
 const suffix=unit(line.pack);
 const split=q4SitesForLine(allocation.lineId).length>=2;
 if(allocation.mode==='ONCE'&&split){
  const quantity=`1회 ${allocation.oneTimeDeliveryQty||'미입력'}${suffix}`;
  const onceQuantity=valid(allocation.oneTimeDeliveryQty)?tag(quantity):null;
  return review?{perDelivery:onceQuantity}:onceQuantity||esc(quantity);
 }
 let perDelivery=review?null:'회당 수량 미설정';
 if(!split||valid(allocation.qty)){
  if(allocation.variableQty&&valid(allocation.qtyMin)&&valid(allocation.qtyMax))perDelivery=tag(`1회 ${allocation.qtyMin}~${allocation.qtyMax}${suffix}`);
  else if(valid(allocation.qty))perDelivery=tag(`1회 ${allocation.qty}${suffix}`);
 }
 if(allocation.mode==='ONCE')return review?{perDelivery}:perDelivery;
 const monthly=monthlyPlanSnapshot(line,allocation);
 const monthlyLabel=monthly.status==='VALID'?tag(`월 ${showComma(monthly.qty)}${suffix}`):review?null:'월 수량 —';
 return review?{monthly:monthlyLabel,perDelivery}:`${monthlyLabel} · ${perDelivery}`;
}
function renderAddress(){if(simpleMode){simpleUI.render();return;}
 const host=$('q3-sites');if(!host)return;const ids=new Set(S.locations.map(s=>s.id));for(const id of q3Expanded.keys())if(!ids.has(id))q3Expanded.delete(id);
 host.innerHTML=S.locations.map(site=>{
  const savedItems=S.allocations.filter(a=>a.locationId===site.id&&a.modeExplicit===true&&a.q4Review?.version==='0460');
  const itemCount=new Set(savedItems.map(a=>a.lineId)).size;
  const address=String(site.road||'').trim()?`<div class="q3-address-value ui-location-lines" data-q3-summary-value="address">${addressMarkup(site)}</div>`:'<div class="q3-address-value" data-q3-summary-value="address">소재지 미입력</div>';
  const contactCopy=S.locations.length>1?`<button class="ui-copy-action q3-contact-copy-action" data-copy-align="start" type="button" data-contact-copy="${esc(site.id)}">${OrderIcons.svg('clone')}<span>다른 사업장에 연락처 복사</span></button>`:'';
  const actions=savedRowActions(siteName(site),'site-edit','site-delete',site.id,'수정','삭제','q3-site-actions');
  const contacts=`<div class="q3-contact-grid"><div class="q3-contact-cell" data-q3-summary-field="contactPhone"><span class="q3-info-label">담당자</span><span>${esc(site.contactPhone||'—')}</span></div><div class="q3-contact-cell" data-q3-summary-field="storePhone"><span class="q3-info-label">대표번호</span><span>${esc(site.storePhone||'—')}</span></div><div class="q3-contact-cell q3-contact-cell--email" data-q3-summary-field="email"><span class="q3-info-label">이메일</span><span>${esc(site.email||'—')}</span></div>${contactCopy}</div>`;
  const items=itemCount?`<section class="q3-products-frame" aria-label="납품받을 품목"><h4 class="q3-delivered-title"><span>납품받을 품목</span><span class="q3-product-count">${itemCount}종</span></h4>${savedItems.map(a=>{const line=lineById(a.lineId);return `<div class="q3-delivered-item" data-saved-row data-q3-item="${esc(a.id)}"><div class="q3-item-copy"><strong>${esc(itemIdentity(line))}</strong><span>${esc(deliveryLabel(a))}</span><span data-q3-summary-fields="monthly qty min max">${deliveryQuantityMarkup(line,a)}</span></div>${savedRowActions(itemIdentity(line),'q3-q4-edit','q3-unlink',a.id,'수정','해제')}</div>`;}).join('')}</section>`:'';
  return CODE1_UI.accordion({id:'q3-site-'+site.id,label:siteHeading(siteName(site),itemCount,esc),content:`<div class="q3-information-group"><div class="q3-address-row" data-saved-row><div><h4 class="q3-information-title q3-info-label" data-q3-summary-label="address">사업장 소재지</h4>${address}</div>${actions}</div>${contacts}</div>${items}`,complete:siteValid(site),expanded:q3Expanded.get(site.id)||false,extraClass:'q3-site-accordion'});
 }).join('');$('q3-empty').hidden=S.locations.length>0;
 if(!orderErrorExposure&&environment?.unverifiedDraft)for(const row of S.locations){
   if(!unverifiedDraft(row)||siteEditing?.id===row.id)continue;
   const check=$('q3-site-'+row.id)?.querySelector(':scope > .accordion-trigger > .ui-completion');
   if(check)check.dataset.state='draft-valid';
 }
 if(!simpleMode)$('q3-next').hidden=!S.locations.length;
}

// Q4 body view-state only. Saved business data, modal state and validation remain unchanged.
const q4BodyExpanded=new Map();
function q4BodySetExpanded(item,expanded){
 if(!item)return;
 const key=item.dataset.q4BodyLine,trigger=item.querySelector('[data-q4-body-toggle]');
 const panel=item.querySelector('.q4-body-panel'),inner=panel?.firstElementChild;
 if(!trigger||!panel||!inner)return;
 q4BodyExpanded.set(key,expanded);item.dataset.expanded=String(expanded);
 trigger.setAttribute('aria-expanded',String(expanded));
 if(!expanded&&inner.contains(document.activeElement))trigger.focus({preventScroll:true});
 inner.inert=!expanded;panel.setAttribute('aria-hidden',String(!expanded));updateResultCTA();
}
function renderDelivery(){
 const surface=$('allocations-delivery');
 const keys=new Set(S.lines.map(l=>String(l.id)));
 for(const key of q4BodyExpanded.keys())if(!keys.has(key))q4BodyExpanded.delete(key);
 const projection=orderValidationProjection(),q4Errors=projection.fieldErrors.filter(issue=>issue.stage==='q4');
 surface.innerHTML=S.lines.map(l=>{
  const rows=S.allocations.filter(a=>a.lineId===l.id),key=String(l.id);
  const expanded=q4BodyExpanded.get(key)===true;
  const issues=q4Errors.filter(issue=>issue.lineId===l.id||!issue.lineId);
  const edited=projection.editingScopes.some(x=>x.lineId===l.id||x.owner==='site'&&rows.some(a=>a.locationId===x.siteId));
  const complete=!edited&&rows.length>0&&rows.every(allocationValid)&&issues.length===0;
  const error=projection.exposedErrors.some(issue=>issue.stage==='q4'&&(!issue.lineId||issue.lineId===l.id));
  const id='q4-body-'+encodeURIComponent(key);
  const content=rows.map(a=>{
  const name=siteName(locationById(a.locationId));
  const saved=a.modeExplicit||a.q4Review?.version==='0460';
  const actions='<span class="q4-site-unlink code1-text-actions">'+CODE1_UI.textAction('해제','delete-allocation',esc(a.id),saved,esc(name+' 연결 해제'))+'</span>';
  const fields=saved?deliveryQuantityMarkup(l,a,true):{monthly:null,perDelivery:null};
  return `<div class="allocation-item q4-body-site" data-allocation="${esc(a.id)}"><div class="allocation-summary"${saved?' data-saved-row':''}><div class="allocation-summary-copy"><h4 class="q4-body-site-title">${esc(name)}</h4>${addressLines(locationById(a.locationId)).length?`<span class="q4-body-site-detail ui-location-lines">${addressMarkup(locationById(a.locationId))}</span>`:''}</div>${actions}${deliverySummary(saved?esc(deliveryLabel(a)):null,fields)}</div></div>`;
  }).join('')||'';
  return `<div class="delivery-product q4-body-item" data-q4-body-line="${esc(key)}" data-expanded="${expanded}" data-complete="${complete}" data-error="${error}"><h3 class="q4-body-heading"><button type="button" class="q4-body-toggle" id="${esc(id)}-header" data-q4-body-toggle="${esc(key)}" aria-expanded="${expanded}" aria-controls="${esc(id)}-panel"><span class="q4-body-heading-copy"><strong class="q4-body-title">${esc(itemIdentity(l))}</strong>${deliverySubtitle(rows)}</span><span class="q4-body-chevron" aria-hidden="true">${CODE1_UI.chevron}</span></button></h3><div class="q4-body-panel" id="${esc(id)}-panel" role="region" aria-labelledby="${esc(id)}-header" aria-hidden="${!expanded}"><div class="q4-body-panel-inner"${expanded?'':' inert'}>${content}${deliveryActions(key,rows,esc,OrderIcons)}</div></div></div>`;
 }).join('');
 updateResultCTA();
}

function invoiceDetails(stats){
 const buyRows=S.lines.map((l,i)=>{
  const sub=lineSubtotal(l),label=itemIdentity(l),unitName=quantityLabel(l);
  return `<div class="invoice-row invoice-buy" role="row"><span class="invoice-item">${esc(label)}</span><span class="invoice-meta">월 ${validMonthlyQuantity(l)?esc(monthlyQuantityText(l)):'—'}${unitName} · ${valid(l.price)?w(Number(l.price)):'입력 필요'}/${unit(l.pack)}</span><strong>${sub===null?'입력 필요':w(sub)}</strong></div>`;
 }).join('');
 const groups=S.locations.map(site=>({site,allocations:S.allocations.filter(a=>a.locationId===site.id)})).filter(x=>x.allocations.length);
 let bySite=groups.map(({site,allocations})=>`<div class="result-site-group invoice-site"><strong>${esc(siteName(site))}</strong><div class="site-delivery-address ui-location-lines">${addressMarkup(site)}</div>${allocations.map(a=>{const l=lineById(a.lineId);return l?`<div class="invoice-row invoice-assignment"><span>${esc(itemIdentity(l))}</span><strong>1회 ${valid(a.mode==='ONCE'&&S.allocations.filter(x=>x.lineId===a.lineId).length>=2?a.oneTimeDeliveryQty:a.qty)?esc(Number(a.mode==='ONCE'&&S.allocations.filter(x=>x.lineId===a.lineId).length>=2?a.oneTimeDeliveryQty:a.qty).toLocaleString('ko-KR')):'입력 필요'}${unit(l.pack)}</strong></div>`:''}).join('')}</div>`).join('');
 let terms=shippingRows().map(({line,allocation:a,site})=>`<div class="invoice-term"><span>${esc(siteName(site))} · ${esc(itemIdentity(line))}</span><strong>${esc(deliveryLabel(a))}</strong><span>1회 ${valid(a.mode==='ONCE'&&q4SitesForLine(a.lineId).length>=2?a.oneTimeDeliveryQty:a.qty)?esc(Number(a.mode==='ONCE'&&q4SitesForLine(a.lineId).length>=2?a.oneTimeDeliveryQty:a.qty).toLocaleString('ko-KR')):'입력 필요'}${unit(line.pack)}</span></div>`).join('');
 if(simpleMode){const documentModel=buildQuoteDocumentModel({state:S,snapshot:quoteService.snapshot(),inputRevision:quoteInputRevision,observedAt:Date.now()}),region=documentModel.groups.find(g=>g.id==='assignment').regionIntent,order=documentModel.groups.find(g=>g.id==='terms').orderIntent;
  bySite=region.regionsDiffer?region.sites.map((site,i)=>`<div class="invoice-row"><span>사업장 ${i+1}</span><span>${esc(site.region)}</span></div>`).join(''):`<div class="invoice-row"><span>${esc(region.siteCount)}개 사업장</span><span>${esc(region.sharedRegion)}</span></div>`;
  const basis=calculatorPeriods.choices[order.kind]?.find(([id])=>id===order.flexBasis)?.[1];
  const title={FLEX:'소진 시 주문',FIXED:basis?'정기 주문':'정기 주문 · 협의',ONCE:'1회 주문'}[order.kind]||'입력 필요';terms=`<div class="invoice-term"><strong>${esc(title)}</strong>${basis?`<span>${esc(basis)}</span>`:''}${order.preferredDate?`<span>${esc(order.preferredDate)}</span>`:''}</div>`;
 }
 const comparison='<div class="invoice-row invoice-compare"><span id="quote-current-label">입력한 월 구매비용</span><strong id="quote-current-value">비교 조건 확인 필요</strong></div><div class="invoice-row invoice-compare"><span>납품비용</span><strong id="quote-supply-value">비교 조건 확인 필요</strong></div><div class="invoice-row invoice-compare"><span>비용 차이</span><strong id="quote-detail-difference-value">비교 조건 확인 필요</strong></div><p class="invoice-pending" id="quote-detail-status">실제 공급가와 비용 조건 확인이 필요합니다.</p>';
 return `<section class="invoice-block r1-buyer-lines"><h2>구매 내역</h2><div role="table" aria-label="계란별 구매 내역">${buyRows}</div><div class="invoice-total"><span>월 구매비용 합계</span><strong>${stats.buyer===null?'입력 필요':w(stats.buyer)}</strong></div></section><section class="invoice-block delivery-detail-card"><h2>납품지별 배정</h2>${bySite||'<p class="invoice-pending">등록된 납품지가 없습니다.</p>'}</section><section class="invoice-block invoice-terms"><h2>납품 조건</h2>${terms||'<p class="invoice-pending">설정된 납품 조건이 없습니다.</p>'}</section><section class="invoice-block invoice-comparison"><h2>비용 비교</h2>${comparison}</section>`;
}


function renderInvoice(){
 const stats={buyer:buyerTotal()};
 // The inputs behind this result remain inspectable in their own invoice.
 const status='<p id="quote-outcome" class="invoice-row"><span id="quote-outcome-label"></span><strong id="quote-outcome-value"></strong></p><p id="quote-result-status" role="status"></p>';
 $('result-detail-content').innerHTML=invoiceDetails(stats)+status;
}

function errorAt(q,msg){changeOpen(q);err('err-'+q,msg,q==='q1'&&editorMode==='initial'&&!S.lines.length)}
let skuSaving=false;
async function upsertSku(confirmed=false){
 if(skuSaving)return;
 if($('sku-dialog').classList.contains('is-closing'))return;
 if(!selected(editing)&&!(simpleMode&&editing.specUnknown)){missingSpecification();return;}
 const index=S.lines.findIndex(l=>l.id===editing.id),prev=index>=0?S.lines[index]:null;
 if(simpleMode&&index<0&&S.lines.length)return;
 const duplicate=S.lines.find(l=>l.id!==editing.id&&l.housing===editing.housing&&l.size===editing.size&&l.pack===editing.pack);
 if(duplicate){err('err-q1','이미 추가한 계란 규격입니다. 다른 규격을 선택해 주세요.');return;}
 const copy={...editing},plan=skuInvalidationPlan(prev,copy),candidate=structuredClone(S),draftFingerprint=JSON.stringify(editing),draftOwner=editing,wasConfirming=skuConfirmationPending,saveRevision=++skuSaveRevision,sourcePage=current,sourceStage=S.open;
 if(simpleMode){candidate.simpleQuote.specUnknown=!!copy.specUnknown;candidate.simpleQuote.consultationInterest=copy.consultationInterest??candidate.simpleQuote.consultationInterest;delete copy.specUnknown;delete copy.consultationInterest;if(!valid(copy.pack))copy.qtyUnit='each';}
 if(plan.entries.length&&!confirmed){showSkuConfirmation(plan);return;}
 if(prev&&(prev.housing!==copy.housing||prev.size!==copy.size||prev.pack!==copy.pack)){
  if(prev.pack!==copy.pack){delete copy.qtyExact;delete copy.qtyDisplayUnit;copy.qty='';copy.qtyUnit=String(copy.pack)==='30'?'tray':'pack';copy.price='';candidate.allocations.filter(a=>a.lineId===copy.id).forEach(a=>{
   // A new SKU package size invalidates its package counts, not an independently known demand in each.
   const oldDemand=monthlyPlanSnapshot(prev,a).demandBase;
   a.qty='';a.oneTimeDeliveryQty='';a.qtyMin='';a.qtyMax='';a.deliveryQtyUnit=String(copy.pack)==='30'?'tray':'pack';delete a.deliveryPlan;
   if(a.monthlyAllocationContract==='2.0.0'){
    a.monthlyPlanQty='';a.monthlyPlanUnit=a.deliveryQtyUnit;a.monthlyPlanSource='manual';
    if(a.monthlyDemandBasis!=='known'){a.monthlyDemandQty='';a.monthlyDemandUnit='each';a.monthlyDemandSource='derived';a.monthlyDemandBasis='unknown';delete a.monthlyDemandExact;}
   }else if(oldDemand){const value=fromRatio(oldDemand);if(value.d===1n){a.monthlyDemandQty=String(value.n);a.monthlyDemandUnit='each';delete a.monthlyDemandExact;}}
   if(a.q4Review?.draft)a.q4Review.draft.values={};
  });}
  else copy.price='';
 }
 if(simpleMode&&!valid(copy.pack))copy.qtyUnit='each';
 if(index>=0)candidate.lines[index]=copy;else candidate.lines.push(copy);
 candidate.current=copy.id;const wasInitial=editorMode==='initial',advanceUnknown=simpleMode&&candidate.simpleQuote.specUnknown&&candidate.simpleQuote.consultationInterest&&skuConsultationAdvance;candidate.open=advanceUnknown||wasInitial&&!(simpleMode&&candidate.simpleQuote.specUnknown)?'q2':'q1';delete candidate.bodyCheckpoint;skuSaving=true;
 const result=await save(candidate,{errorId:'err-q1',canCommit:()=>saveRevision===skuSaveRevision&&current===sourcePage&&S.open===sourceStage&&editing===draftOwner&&JSON.stringify(editing)===draftFingerprint&&skuConfirmationPending===wasConfirming&&(!$('sku-dialog').classList.contains('is-closing'))});if(saveRevision!==skuSaveRevision)return;skuSaving=false;
 if(!result.ok)return;
 editing=empty();addingSku=false;skuRestoreCurrent=null;skuEditSnapshot=null;editorMode=null;skuConsultationAdvance=false;
 err('err-q1','');closeSkuDialog(()=>render());
 if(!wasInitial)requestAnimationFrame(()=>$('added-lines').querySelector(`[data-line-id="${CSS.escape(String(copy.id))}"] button`)?.focus({preventScroll:true}));
}
function finishAddress(){if(!guardPendingEdits('q3-next'))return;if(!S.locations.length)return err('err-q3','사업장을 먼저 추가해 주세요.');return withStoredEmailProofs('q3-next',proofs=>{const bad=S.locations.find(site=>OrderSiteContract.issues(site,{emailProof:proofs.get(site.id)}).length);if(bad){const issues=OrderSiteContract.issues(bad,{emailProof:proofs.get(bad.id)});if(issues.every(OrderSiteContract.isAwaiting)){refreshCompletionBadges();return false;}err('err-q3',issues[0].message);editSite(bad.id);q3PaintErrors(issues);return false;}err('err-q3','');if(changeOpen('q4'))navigateRegularStage('q4');return true;});}
function openDetailed(){
 if(!member())return;
 if(simpleMode||!storageHydration){
  if(onModeRequest)return onModeRequest(false);
  const target=new URL(location.href);
  target.searchParams.delete('mode');
  target.searchParams.delete('quote');
  target.hash='/form';
  location.assign(target.href);
  return;
 }
 if(!S.lines.length)S.open='q1';
 show('form');
}
$('result-edit').onclick=()=>{if(issuedId()){const url=new URL(location.href);url.searchParams.delete('quote');history.replaceState(history.state,'',url);}show('form');};
// Both forms use the adjacent section headings. Keep each validation owner.
$('q2-prerequisite-action').onclick=backToSpec;
document.querySelectorAll('.accordion-trigger[data-open]').forEach(b=>b.addEventListener('click',()=>{
 const target=b.dataset.open;
 if(S.open==='q2'&&target==='q1')return backToSpec();
 // Opening a section is not a submission. Keep incomplete rows editable and
 // use the same transaction guard as every other header. Final validation stays on the CTA.
 if(S.open==='q2'&&target==='q3'&&S.lines.length){
  if(changeOpen('q3'))navigateRegularStage('q3');
  return;
 }
 if(simpleMode&&S.open==='q4'&&target==='q4')return simpleUI.finishOrder();
 // A detail heading toggles in place. Only explicit next or submit actions move focus.
 changeOpen(S.open===target?'':target);
}));
$('picks-housing').onclick=$('picks-size').onclick=$('picks-pack').onclick=e=>{
 const b=e.target.closest('[data-pick]');if(!b)return;
 const field=b.dataset.pick,value=b.dataset.value;
 editing[field]=value;if(simpleMode)editing.specUnknown=false;render();
 if(editorMode==='initial')clearCheckpointStatus();
 if(editorMode==='initial'&&selected(editing)){upsertSku();return;}
 requestAnimationFrame(()=>document.querySelector(`[data-pick="${CSS.escape(field)}"][data-value="${CSS.escape(value)}"]`)?.focus({preventScroll:true}));
};
for(const id of ['picks-housing','picks-size','picks-pack'])$(id).addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 const b=e.target.closest('[data-pick]');if(!b)return;
 const options=[...$(id).querySelectorAll('[data-pick]')],i=options.indexOf(b);
 if(i<0)return;e.preventDefault();
 const delta=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
 options[(i+delta+options.length)%options.length].click();
});$('commit-sku').onclick=()=>upsertSku(false);
$('q2-lines').addEventListener('change',event=>{
 const id=event.target.dataset.lineQtyUnit;if(!id)return;const line=lineById(id);if(!line)return;
 const allowed=simpleUnknown()?['each','tray','pack']:valid(line.pack)?['each',String(line.pack)==='30'?'tray':'pack']:['each'];
 if(!allowed.includes(event.target.value)||q2DisplayUnit(line)===event.target.value)return;
 if(simpleUnknown())S.simpleQuote.unknownMonthly.unit=event.target.value;else Object.assign(line,convertMonthlyUnit(line,event.target.value));
 inlineDraft=true;void save(S,{publish:false});updateQ2Unit(line);refreshCompletionBadges();
});
if (simpleMode) bindSimplePriceViewport($('q2-lines'), window);
const q2UnitMenu=bindQuantityMenu($('q2-lines'),environment);
function q2NumericOptions(input){
 // A durable reset replaces S before the old rendered controls are removed.
 // Those controls can still be inspected while completion state is refreshed.
 const line=input.dataset.lineQty?lineById(input.dataset.lineQty):null;
 return {grouped:true,allowEmpty:true,allowZero:true,maxDigits:12,step:!simpleUnknown()&&line&&quantityDisplayUnit(line)==='each'?(line.pack||1):1};
}
const q2Numeric=bindNumericInputs($('q2-lines'),{selector:'input[data-line-qty],input[data-line-price],input[data-simple-budget]',options:q2NumericOptions});
$('q2-lines').addEventListener('numericstatechange',()=>{paintQ2Costs();refreshCompletionBadges();});
$('q2-lines').addEventListener('input',event=>{
 const input=event.target,id=input.dataset.lineQty||input.dataset.linePrice||input.dataset.simpleBudget;if(!id)return;
 const line=lineById(id),digits=event.orderNumeric?.value;if(!line||digits===undefined||event.isComposing)return;
 if(simpleUnknown()){
  if(input.dataset.lineQty)S.simpleQuote.unknownMonthly.qty=digits;
  else if(input.dataset.simpleBudget)S.simpleQuote.unknownMonthly.budget=digits;
  else return;
 }else{
  if(input.dataset.lineQty){const previousUnit=quantityUnit(line);for(const allocation of S.allocations.filter(a=>a.lineId===line.id))if(!allocation.monthlyDemandUnit)allocation.monthlyDemandUnit=previousUnit;delete line.qtyExact;line.qtyUnit=quantityDisplayUnit(line);}
  line[input.dataset.lineQty?'qty':'price']=digits;if(input.dataset.lineQty)q4InvalidateSiteDemand(id);
 }
 const demand=document.querySelector(`[data-line-demand="${CSS.escape(String(id))}"]`);if(demand)demand.textContent=lineDemandNote(line);stampQ2Line(line);paintQ2Costs(true);
 if(!$('err-q2').hidden){
  if(simpleMode)err('err-q2',simpleVerdict().fieldErrors.find(issue=>issue.stage==='q2')?.message||'');
  else if(buyerTotal()!==null)err('err-q2','');
  else legacyErrorState('err-q2',$('err-q2').textContent);
 }
 refreshCompletionBadges();if(orderErrorExposure)renderOrderPageFeedback();syncQ2Tracks();inlineDraft=true;void save(S,{publish:false});
});

$('q1-next').onclick=()=>{if(!guardPendingEdits('q1-next'))return;const bad=(simpleMode?simpleVerdict():CODE1_ORDER_VALIDATION.validateOrderDraft(S,{scope:'full'})).fieldErrors.find(x=>x.stage==='q1');if(bad){errorAt('q1',bad.message);return;}err('err-q1','');if(changeOpen('q2'))navigateRegularStage('q2');};
let regularStageEpoch=0;
function cancelRegularStageNavigation(){regularStageEpoch++;}if(environment)window.addEventListener('focusin',cancelRegularStageNavigation,{capture:true});
// A user who already focused a field during expansion owns that focus.
$('page-form').addEventListener('focusin',cancelRegularStageNavigation);
window.addEventListener('wheel',cancelRegularStageNavigation,{passive:true});window.addEventListener('touchstart',cancelRegularStageNavigation,{passive:true});window.addEventListener('pointerdown',cancelRegularStageNavigation,{passive:true});
function navigateRegularStage(q){const seq=++regularStageEpoch,focusAtRequest=environment?document.body.ownerDocument.activeElement:null;requestAnimationFrame(()=>{const animations=[...document.querySelectorAll('#page-form .t-acc-panel')].flatMap(e=>e.getAnimations());Promise.allSettled(animations.map(a=>a.finished)).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>{if(seq!==regularStageEpoch||$('q4-regular-dialog').open)return;if(environment){for(let boundary=document.body;boundary;boundary=boundary.parentElement)if(boundary.hidden||boundary.inert)return;const owner=document.body.ownerDocument;const collapsed=owner.activeElement===owner.body&&focusAtRequest?.closest('[inert]');if(current!=='form'||document.querySelector('dialog[open]')||owner.activeElement!==focusAtRequest&&!collapsed)return;}const target=q?document.querySelector(`#section-${q}>.accordion-trigger`):$('to-result');if(!target)return;target.scrollIntoView({block:'nearest',behavior:'instant'});if(environment?.canFocus?.()!==false)focusQuoteStage(target);});});}
function backToSpec(){if(guardPendingEdits('q2-back'))moveToInputStage('q1');}
function bindSavedRowActions(root){
 let gesture=null,opened=null,suppressClick=null;
 function setOpen(row,open){
  if(opened&&opened!==row)setOpen(opened,false);
  row.dataset.savedOpen=String(open);
  row.querySelector('[data-saved-actions-toggle]').setAttribute('aria-expanded',String(open));
  opened=open?row:null;
 }
 root.addEventListener('pointerdown',event=>{
  suppressClick=null;
  const row=event.target.closest('[data-saved-row]');
  if(opened&&opened!==row)setOpen(opened,false);
  if(!row?.querySelector('[data-saved-actions-toggle]')||!event.isPrimary||event.button!==0||event.target.closest('[data-saved-actions-toggle],.saved-row-actions .code1-text-action:nth-child(2)'))return;
  gesture={row,id:event.pointerId,x:event.clientX,y:event.clientY,horizontal:false};
 });
 root.addEventListener('pointermove',event=>{
  if(!gesture||event.pointerId!==gesture.id)return;
  const dx=Math.abs(event.clientX-gesture.x),dy=Math.abs(event.clientY-gesture.y);
  if(!gesture.horizontal&&dy>9&&dy>=dx){suppressClick=gesture.row;gesture=null;return;}
  if(dx>10&&dx>dy*1.4)gesture.horizontal=true;
 });
 root.addEventListener('pointercancel',()=>{gesture=null;});
 root.addEventListener('pointerup',event=>{
  if(!gesture||event.pointerId!==gesture.id)return;
  const {row,x,y,horizontal}=gesture;gesture=null;
  const dx=event.clientX-x,dy=event.clientY-y;
  if(!horizontal||Math.abs(dx)<36||Math.abs(dx)<Math.abs(dy)*1.4)return;
  suppressClick=row;setOpen(row,dx<0);
 });
 root.addEventListener('click',event=>{
  const row=event.target.closest('[data-saved-row]');
  if(!row)return;
  if(suppressClick===row&&event.detail>0){
   suppressClick=null;event.preventDefault();event.stopPropagation();return;
  }
  const toggle=event.target.closest('[data-saved-actions-toggle]');
  if(toggle){
   setOpen(row,true);
   row.querySelector('.saved-row-actions .code1-text-action:nth-child(2)').focus({preventScroll:true});
   event.stopPropagation();return;
  }
  if(opened===row&&event.target.closest('.saved-row-actions .code1-text-action:first-child')){
   setOpen(row,false);event.stopPropagation();
  }
 },true);
 root.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&opened){
   const toggle=opened.querySelector('[data-saved-actions-toggle]');
   setOpen(opened,false);
   if(toggle.getClientRects().length)toggle.focus({preventScroll:true});
   event.preventDefault();
  }
 });
 // The discovery hint runs only once in a touch session and only when a row is in view.
 if(!matchMedia('(pointer: coarse)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches||!window.IntersectionObserver)return;
 try{if((environment?.sessionStorage??window.sessionStorage).getItem('order_saved_row_hint_v1'))return;}catch{}
 const visible=new IntersectionObserver(entries=>{
  const row=entries.find(entry=>entry.isIntersecting&&entry.intersectionRatio>=.7&&!entry.target.closest('[inert]'))?.target;
  if(!row)return;
  visible.disconnect();changes.disconnect();
  try{(environment?.sessionStorage??window.sessionStorage).setItem('order_saved_row_hint_v1','seen');}catch{}
  row.classList.add('saved-row-hint');
 },{threshold:.7});
 const observeRows=()=>{visible.disconnect();root.querySelectorAll('[data-saved-row]').forEach(row=>visible.observe(row));};
 const changes=new MutationObserver(observeRows);
 changes.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['inert']});observeRows();
}
bindSavedRowActions($('page-form'));
const releaseClosedRows=mountClosedQuoteRows($('page-form'));
$('added-lines').addEventListener('click',e=>{
 const b=e.target.closest('[data-edit],[data-remove]');if(!b)return;
 if(b.dataset.remove){openSkuDeleteDialog(b.dataset.remove,b);return;}
 const l=lineById(b.dataset.edit);if(!l||!guardPendingEdits('sku-edit'))return;skuEditSnapshot={current:S.current,open:S.open,error:$('err-q1').textContent};skuRestoreCurrent=S.current;editing={...l,...(simpleMode?{specUnknown:S.simpleQuote.specUnknown,consultationInterest:S.simpleQuote.consultationInterest}:{})};S.current=l.id;addingSku=false;editorMode='edit';skuConfirmationPending=false;changeOpen('q1',false);openSkuDialog(b);
});
const beginAdditionalSku=()=>{if(!guardPendingEdits('sku-add'))return;if(simpleMode)return;const fromButton=document.activeElement;skuEditSnapshot={current:S.current,open:S.open,error:$('err-q1').textContent};skuRestoreCurrent=S.current;editing=empty();addingSku=true;S.current=null;editorMode='new';skuConfirmationPending=false;changeOpen('q1',false);openSkuDialog(fromButton);};
$('add-line').textContent='계란 추가';$('reset-input').innerHTML=OrderIcons.svg('eraser')+'<span>입력 초기화</span>';
$('add-line').onclick=beginAdditionalSku;
$('cancel-sku').onclick=()=>OrderModalShell.requestClose($('sku-dialog'),'cancel');
$('sku-confirm-back').onclick=backFromSkuConfirmation;
$('sku-confirm-commit').onclick=()=>upsertSku(true);
window.OrderModalShell.bind($('sku-dialog'),cancelSkuEditor,{editable:true,isDirty:()=>editorMode==='edit'&&JSON.stringify(editing)!==skuDraftBaseline,beforeClose:()=>{if(skuConfirmationPending){backFromSkuConfirmation();return false;}return true;},onExitIntent:()=>{skuSaveRevision++;skuSaving=false;}});
$('sku-delete-cancel').onclick=()=>closeSkuDeleteDialog(false);
$('sku-delete-commit').onclick=()=>closeSkuDeleteDialog(true);
window.OrderModalShell.bind($('sku-delete-dialog'),()=>closeSkuDeleteDialog(false));


// Q3 parent owns the durable transaction; address selection edits only its child draft.
function siteFocusDirty(){return false;}
function siteEditingDirty(){return !!siteEditing;}
function q4DraftActive(){return !!deliveryDraft||!!q4AssignmentDraft||!!simpleUI?.hasDraft();}
function refreshCompletionBadges(){paintStageCompletion();updateResultCTA();}
function guardPendingEdits(destination){
 if(!storageReady)return false;
 if(simpleUI?.inspect().q3InputValid===false){simpleUI.focusQ3();return false;}
 if(current==='form'&&destination!=='q2-repair'&&!q2Numeric.inspect().valid){[...$('q2-lines').querySelectorAll('input')].find(input=>!q2Numeric.read(input).valid)?.focus({preventScroll:true});return false;}
 if(storagePending||storageFailure){if(storageFailure)storageFeedback(storageFailure);return false;}
 if(simpleUI?.hasDraft()){simpleUI.focusDraft();return false;}
 if($('sku-delete-dialog').open){$('sku-delete-cancel').focus({preventScroll:true});return false;}
 if($('sku-dialog').open&&skuDraftActive()){err('err-q1','계란 규격을 저장하거나 취소한 후 이동해 주세요.');($('sku-confirm').hidden?$('commit-sku'):$('sku-confirm-commit')).focus({preventScroll:true});return false;}
 if(siteEditing){$('site-editor-error').textContent='사업장 편집을 저장하거나 취소한 후 이동해 주세요.';$('site-name').focus({preventScroll:true});return false;}
 if(document.querySelector('.ui-copy-dialog[open]')){document.querySelector('.ui-copy-dialog[open] [data-copy-cancel]')?.focus({preventScroll:true});return false;}
 if(q4DraftActive()){if($('q4-assignment-dialog').open)$('q4-assignment-cancel').focus({preventScroll:true});else $('q4-regular-save').focus({preventScroll:true});return false;}
 return true;
}
function q3FieldId(key){return {name:'site-name',address:'q3-address-slot',contactPhone:'site-contact-phone',email:'site-email',storePhone:'site-store-phone'}[key];}
function q3ReadInputs(){if(!siteEditing)return;for(const [key,id] of [['name','site-name'],['contactPhone','site-contact-phone'],['email','site-email'],['storePhone','site-store-phone']])siteEditing[key]=key.endsWith('Phone')?OrderPhone.get($(id)):$(id).value;}
function q3PaintAddress(){
 const trigger=$('q3-address-slot'),hasAddress=!!String(siteEditing?.road||'').trim();
 trigger.innerHTML=hasAddress?`${OrderIcons.svg('search')}<span class="ui-location-lines">${addressMarkup(siteEditing)}</span>`:`${OrderIcons.svg('search')}<span>소재지 검색</span>`;
 trigger.classList.toggle('ui-field-trigger--multiline',hasAddress);trigger.setAttribute('aria-label',hasAddress?'사업장 소재지 변경: '+addressLines(siteEditing).join(', '):'소재지 검색');
 showAddressReselection(trigger,addressStatus(siteEditing).issue,siteEditing?.road);
}
function q3PaintErrors(issues,{focus=true}={}){
 issues=issues.filter(i=>!OrderSiteContract.isAwaiting(i));const dialog=$('site-editor-dialog');dialog.querySelectorAll('[data-q3-field]').forEach(g=>{const issue=issues.find(i=>i.key===g.dataset.q3Field),input=$(q3FieldId(g.dataset.q3Field));g.dataset.error=String(!!issue);input?.setAttribute('aria-invalid',String(!!issue));if(g.dataset.q3Field.endsWith('Phone'))OrderPhone.instance(input)?.setInvalid(!!issue);
  const note=g.querySelector('.ui-field-error');if(!note)return;note.classList.add('ui-feedback-sr');note.textContent=issue?.key==='email'&&issue?.code==='INVALID_SYNTAX'?'이메일 형식을 확인해 주세요.':issue?.message||'';note.hidden=!issue;note.id='q3-'+g.dataset.q3Field+'-error';if(issue)input?.setAttribute('aria-describedby',note.id);else input?.removeAttribute('aria-describedby');
 });if(focus&&issues.length){const el=$(q3FieldId(issues[0].key));el?.scrollIntoView({block:'nearest',behavior:'instant'});el?.focus({preventScroll:true});orderShake(el?.closest('.ui-phone-shell')||el);}
}
function q3MountEditor(trigger){
 siteDirectory?.reset(!siteEditOriginal);
 addressEditor.invalidate();siteEditGeneration++;
 const dialog=$('site-editor-dialog');q3EditorReturn=trigger||document.activeElement;q3EditorSelector=siteEditOriginal?`[data-site-edit="${CSS.escape(siteEditOriginal)}"]`:'#add-site';
 $('site-editor-title').textContent=siteEditOriginal?'사업장 수정':'사업장 추가';
 OrderPhone.mount($('site-contact-phone'));OrderPhone.mount($('site-store-phone'));OrderEmailUI.mount($('site-email'));
 for(const [key,id] of [['name','site-name'],['contactPhone','site-contact-phone'],['email','site-email'],['storePhone','site-store-phone']]){if(key.endsWith('Phone'))OrderPhone.set($(id),siteEditing[key]||'');else if(key==='email')OrderEmailUI.instance($(id)).reset(String(siteEditing[key]||''));else $(id).value=String(siteEditing[key]||'');}
 q3ReadInputs();siteDraftBaseline=JSON.stringify(siteEditing);
 q3PaintAddress();
 q3SyncSaveAction();$('site-editor-error').textContent='';q3PaintErrors([]);
 OrderModalShell.open(dialog,{variant:'compact',history:true,returnFocus:()=>q3EditorReturn?.isConnected?q3EditorReturn:document.querySelector(q3EditorSelector),initialFocus:()=>$('site-name')});refreshCompletionBadges();
}
function addSite(){if(!guardPendingEdits('site-add'))return;siteEditOriginal=null;siteEditing=blankSite();q3MountEditor(document.activeElement);}
function editSite(id){if(!guardPendingEdits('site-edit'))return;const site=locationById(id);if(!site)return;siteEditOriginal=id;siteEditing=JSON.parse(JSON.stringify(site));q3MountEditor(document.activeElement);}
function closeSiteEditor(){addressEditor.invalidate();siteEditGeneration++;OrderEmailUI.instance($('site-email'))?.cancel();siteEditing=null;siteEditOriginal=null;q3SaveRevision++;q3SaveBusy=false;$('save-site').disabled=false;OrderModalShell.close($('site-editor-dialog'),{after:()=>{renderAddress();if(!simpleMode)renderDelivery();refreshCompletionBadges();if(q4AssignmentDraft)paintQ4Assignment();}});}
let q3SaveRevision=0,q3SaveBusy=false;
function q3SyncSaveAction(){const button=$('save-site');if(!siteEditing){button.disabled=false;return;}const value=$('site-email').value,parsed=OrderEmail.parse(value),proof=OrderEmailUI.instance($('site-email'))?.proof?.()||OrderEmailDomain.status(value),checking=$('site-email').dataset.domainState==='CHECKING';
 const draft=!addressStatus(siteEditing).valid||parsed.valid&&!OrderEmailDomain.isSuccess(proof)&&!OrderEmailDomain.isHard(proof);
 if(siteDirectory)$('site-save-directory').disabled=q3SaveBusy;
 button.dataset.saveIntent=draft?'draft':'valid';button.textContent=q3SaveBusy||checking?'확인 중':'저장';button.disabled=q3SaveBusy||checking;
}
async function saveSite(){
 if(!siteEditing||q3SaveBusy||addressEditor.isOpen)return false;OrderPhone.instance($('site-contact-phone'))?.commit();OrderPhone.instance($('site-store-phone'))?.commit();q3ReadInputs();const data=JSON.parse(JSON.stringify(siteEditing));data.name=String(data.name||'').trim();for(const k of ['contactPhone','email','storePhone'])data[k]=String(data[k]||'');
 const issues=OrderSiteContract.issues(data,{address:false,allowUnverified:true});if(issues.length){q3PaintErrors(issues);return false;}
 const intent=$('save-site').dataset.saveIntent||'valid',fingerprint=JSON.stringify(siteEditing),id=data.id,storedFingerprint=JSON.stringify(S.locations.find(x=>x.id===data.id)||null),revision=++q3SaveRevision;q3SaveBusy=true;q3SyncSaveAction();
 try{
  const emailProof=await OrderEmailUI.instance($('site-email')).check();
  if(revision!==q3SaveRevision||!siteEditing||siteEditing.id!==id||JSON.stringify(siteEditing)!==fingerprint||emailProof?.discarded)return false;
  if(JSON.stringify(S.locations.find(x=>x.id===id)||null)!==storedFingerprint){$('site-editor-error').textContent='사업장 정보가 변경되었습니다. 취소 후 다시 열어 주세요.';return false;}
  const confirmedIssues=OrderSiteContract.issues(data,{address:false,allowUnverified:intent==='draft',emailProof});if(confirmedIssues.length){q3PaintErrors(confirmedIssues);return false;}
  const currentProof=OrderEmailDomain.isCurrent(emailProof,data.email)?emailProof:OrderEmailDomain.status(data.email);
  data.emailDomainState=currentProof.state;data.mailboxVerified=false;
  data.addressState=addressStatus(data).state;data.basicInfoDraft=!addressStatus(data).valid||!OrderEmailDomain.isSuccess(currentProof);
  if(intent!=='draft'&&data.basicInfoDraft){q3PaintErrors([{key:'email',code:'DOMAIN_UNCONFIRMED',message:'현재 이메일 주소를 확인할 수 없습니다.'}]);return false;}
  const index=S.locations.findIndex(x=>x.id===data.id);if(siteEditOriginal&&index<0){$('site-editor-error').textContent='사업장이 변경되었습니다. 취소 후 다시 열어 주세요.';return false;}
  const useDirectory=!siteEditOriginal&&siteDirectory?.checked;
  const current=()=>revision===q3SaveRevision&&!!siteEditing&&siteEditing.id===id&&JSON.stringify(siteEditing)===fingerprint&&(intent==='draft'||OrderEmailDomain.isCurrent(emailProof,data.email))&&(!useDirectory||member()&&siteDirectory.checked);
  if(useDirectory){
    const profile={name:data.name,...addressFields(data),regionSelection:resolveSiteRegion(data,listRegionRoots,listRegionLeaves,regionSelection),
      contactName:'',contactPhone:data.contactPhone,storePhone:data.storePhone,email:data.email};
    const businessId=await siteDirectory.save(profile,current);
    if(!businessId||!current())return false;
    data.id='saved-'+businessId;
    $('section-q3').dispatchEvent(new window.Event('order-q3-account-ready'));
  }
  const candidate={...S,locations:index<0?[...S.locations,data]:S.locations.map(x=>x.id===data.id?data:x)};
  if(simpleMode){
    const next=appendSimpleSite(S.simpleQuote,data,resolveSiteRegion(data,listRegionRoots,listRegionLeaves,regionSelection),()=>ident('simple-site'));
    if(!next){$('site-editor-error').textContent='지역별 입력은 500곳까지 가능해요.';return false;}
    candidate.simpleQuote=projectSimpleQuote(next);
  }
  const result=await save(candidate,{errorId:'site-editor-error',canCommit:current});
  if(!result.ok)return false;q3Expanded.set(data.id,true);closeSiteEditor();if(!simpleMode)renderDelivery();return true;
 }finally{if(revision===q3SaveRevision){q3SaveBusy=false;q3SyncSaveAction();}}
}
$('add-site').onclick=addSite;$('save-site').onclick=saveSite;$('cancel-site').onclick=()=>OrderModalShell.requestClose($('site-editor-dialog'),'cancel');$('site-editor-close').onclick=()=>OrderModalShell.requestClose($('site-editor-dialog'),'close');
$('q3-address-slot').onclick=()=>{
      if(!siteEditing||q3SaveBusy||!addressEditor.open($('q3-address-slot')))return;
      environment?.onAddressOpen?.(siteEditing,addressStatus(siteEditing));
};
OrderModalShell.bind($('site-editor-dialog'),closeSiteEditor,{editable:true,discardCopy:()=>siteEditOriginal?null:{title:'입력을 취소할까요?',description:'입력한 내용이 저장되지 않습니다.',confirmLabel:'입력 취소'},isDirty:()=>{q3ReadInputs();return !!siteEditing&&JSON.stringify(siteEditing)!==siteDraftBaseline;},onExitIntent:()=>{q3SaveRevision++;q3SaveBusy=false;OrderEmailUI.instance($('site-email'))?.cancelPending();q3SyncSaveAction();}});
$('site-editor-dialog').addEventListener('input',e=>{if(!e.target.matches('input'))return;q3ReadInputs();const g=e.target.closest('[data-q3-field]');if(g?.dataset.error==='true'){const issue=OrderSiteContract.issues(siteEditing,{address:false}).find(i=>i.key===g.dataset.q3Field);if(!issue){g.dataset.error='false';e.target.removeAttribute('aria-invalid');g.querySelector('.ui-field-error').hidden=true;}}});
$('site-editor').addEventListener('click',focusQuotePhoneField);
$('site-editor-dialog').addEventListener('order-phone-input',()=>{q3ReadInputs();if(!siteEditing)return;const exposed=[...$('site-editor-dialog').querySelectorAll('[data-q3-field][data-error="true"]')].map(g=>g.dataset.q3Field);q3PaintErrors(OrderSiteContract.issues(siteEditing,{address:false,allowUnverified:true}).filter(i=>exposed.includes(i.key)),{focus:false});});
$('site-editor-dialog').addEventListener('order-email-state',()=>{if(siteEditing){q3ReadInputs();q3SyncSaveAction();const exposed=$('site-editor-dialog').querySelector('[data-q3-field="email"]').dataset.error==='true';if(exposed)q3PaintErrors(OrderSiteContract.issues(siteEditing,{address:false,allowUnverified:true}),{focus:false});}refreshCompletionBadges();});
$('q3-sites').addEventListener('click',e=>{
 const t=e.target.closest('.q3-site-accordion > .accordion-trigger');if(t){const owner=t.parentElement,id=owner.id.slice('q3-site-'.length),open=t.getAttribute('aria-expanded')!=='true';q3Expanded.set(id,open);OrderDisclosure.set(owner,open);updateResultCTA();return;}
 const edit=e.target.closest('[data-site-edit]');if(edit){editSite(edit.dataset.siteEdit);return;}
 const copy=e.target.closest('[data-contact-copy]');if(copy){openContactCopy(copy.dataset.contactCopy,copy);return;}
 const q4=e.target.closest('[data-q3-q4-edit]');if(q4){if(!guardPendingEdits('q3-q4-edit'))return;openRegularQ4(q4.dataset.q3Q4Edit,q4);return;}
 const unlink=e.target.closest('[data-q3-unlink]');if(unlink){openSiteActionConfirm({kind:'unlink',id:unlink.dataset.q3Unlink,trigger:unlink});return;}
 const del=e.target.closest('[data-site-delete]');if(del){openSiteActionConfirm({kind:'site',id:del.dataset.siteDelete,trigger:del});}

});
const CONTACT_COPY_FIELDS=[['storePhone','매장 대표번호'],['contactPhone','담당자 전화번호'],['email','이메일']];
function contactCopyCheckbox(key,label,attrs,{multiline=false}={}){return `<label class="q4-check-row order-choice-row${multiline?' q4-check-row--multiline':''}"><input type="checkbox" ${attrs}><span class="q4-check-icon order-choice-mark" aria-hidden="true">${choiceCheck}</span><span class="q4-check-copy">${esc(label)}</span></label>`;}
function openContactCopy(sourceId,trigger){
 if(!guardPendingEdits('contact-copy'))return;const source=locationById(sourceId);if(!source||S.locations.length<2)return;
 const validField=(key,value)=>String(value??'').trim()!==''&&(key==='email'?OrderSiteContract.email(value):OrderSiteContract.phone(value));
 const fields=CONTACT_COPY_FIELDS.map(([key,label])=>OrderCopyDialog.contactField({key,label,value:source[key]??''})).join('');
 const targets=S.locations.filter(x=>x.id!==sourceId).map(x=>contactCopyCheckbox(x.id,siteName(x),`data-contact-copy-target="${esc(x.id)}"`,{multiline:true})).join('');
 const dialog=OrderCopyDialog.create({id:'q3-contact-copy',title:siteName(source)+' 연락처 복사',fields,targets,applyLabel:'적용',presentation:'contact'});document.body.append(dialog);
 const feedback=dialog.querySelector('#qa-copy-feedback');feedback.classList.add('ui-feedback-sr');
 let copyRevision=0;let stage='select',review=null,applied=false,pending=false,closed=false,observed=JSON.stringify(source);
 const sourceView=()=>{const live=locationById(sourceId);for(const [key] of CONTACT_COPY_FIELDS){const value=dialog.querySelector(`[data-copy-source-value="${key}"]`);if(value)value.textContent=String(live?.[key]??'');}};
 const collect=()=>{const live=locationById(sourceId),keys=[...dialog.querySelectorAll('[data-contact-copy-field]:checked')].map(e=>e.dataset.contactCopyField),ids=[...dialog.querySelectorAll('[data-contact-copy-target]:checked')].map(e=>e.dataset.contactCopyTarget);
  const valid=!!live&&keys.length>0&&ids.length>0&&keys.every(k=>CONTACT_COPY_FIELDS.some(f=>f[0]===k)&&validField(k,live[k]))&&ids.every(id=>id!==sourceId&&!!locationById(id));
  const patches=valid?ids.map(id=>{const target=locationById(id);return {id,name:siteName(target),snapshot:JSON.stringify(target),changes:keys.filter(key=>String(target[key]??'')!==String(live[key]??'')).map(key=>({key,label:CONTACT_COPY_FIELDS.find(f=>f[0]===key)[1],before:String(target[key]??''),after:String(live[key]??'')}))};}).filter(p=>p.changes.length):[];
  return {valid,keys,ids,patches,sourceSnapshot:live?JSON.stringify(live):'',targetSnapshots:ids.map(id=>[id,JSON.stringify(locationById(id))])};
 };
 const syncSelection=()=>{const live=locationById(sourceId);if(JSON.stringify(live)!==observed){observed=JSON.stringify(live);sourceView();}
  dialog.querySelectorAll('[data-contact-copy-field]').forEach(box=>{box.disabled=!live||!validField(box.dataset.contactCopyField,live[box.dataset.contactCopyField]);if(box.disabled)box.checked=false;});
  dialog.querySelectorAll('[data-contact-copy-target]').forEach(box=>{const target=locationById(box.dataset.contactCopyTarget);box.disabled=!target||target.id===sourceId;if(target)box.closest('label').querySelector('.q4-check-copy').textContent=siteName(target);if(box.disabled)box.checked=false;});
  const v=collect();dialog.querySelector('[data-copy-apply]').disabled=!v.valid||!v.patches.length;dialog.querySelector('#qa-copy-count').textContent=v.keys.length+'개';return v;
 };
 function selectStage(){stage='select';review=null;dialog.dataset.copyStage='select';dialog.setAttribute('aria-label',(locationById(sourceId)?siteName(locationById(sourceId)):'')+' 연락처 복사');dialog.querySelector('.qa-copy-title').textContent=dialog.getAttribute('aria-label');dialog.querySelector('.qa-copy-accordion-area').hidden=false;dialog.querySelector('.qa-copy-target-group').hidden=false;const preview=dialog.querySelector('[data-copy-preview]');preview.innerHTML='';preview.classList.remove('ui-copy-review');dialog.querySelector('[data-copy-apply]').textContent='적용';dialog.querySelector('.qa-copy-scroll').scrollTop=0;sourceView();syncSelection();}
 function reviewStage(v){review={...v};stage='review';dialog.dataset.copyStage='review';dialog.setAttribute('aria-label','연락처 변경 확인');dialog.querySelector('.qa-copy-title').textContent='연락처 변경 확인';dialog.querySelector('.qa-copy-accordion-area').hidden=true;dialog.querySelector('.qa-copy-target-group').hidden=true;
  const preview=dialog.querySelector('[data-copy-preview]');preview.classList.add('ui-copy-review');preview.innerHTML=OrderCopyDialog.renderReview(v.patches,{prefix:'q3-contact-review',presentation:'contact'});
  dialog.querySelector('[data-copy-apply]').textContent='확인';dialog.querySelector('[data-copy-apply]').disabled=!v.patches.length;dialog.querySelector('.qa-copy-scroll').scrollTop=0;preview.querySelector('.ui-copy-review-heading')?.focus({preventScroll:true});
 }
 const close=()=>{closed=true;dialog.querySelector('[data-copy-apply]').disabled=true;return OrderModalShell.close(dialog,{after:()=>dialog.remove()});};
 dialog.addEventListener('change',()=>{if(stage==='select')syncSelection();});
 dialog.addEventListener('click',async e=>{
  if(closed)return;
  if(e.target.closest('[data-copy-cancel]')){OrderModalShell.requestClose(dialog,'cancel');return;}
  const toggle=e.target.closest('[data-copy-accordion]');if(toggle){OrderDisclosure.set(toggle.closest('[data-ui-subaccordion]'),toggle.getAttribute('aria-expanded')!=='true');return;}
  if(!e.target.closest('[data-copy-apply]')||applied||pending)return;
  if(stage==='select'){const v=syncSelection();if(v.valid&&v.patches.length)reviewStage(v);return;}
  const current=collect();const intact=review&&current.valid&&JSON.stringify(locationById(sourceId))===review.sourceSnapshot&&review.targetSnapshots.every(([id,snapshot])=>id!==sourceId&&JSON.stringify(locationById(id))===snapshot)&&JSON.stringify(current.keys)===JSON.stringify(review.keys)&&JSON.stringify(current.ids)===JSON.stringify(review.ids)&&review.patches.every(p=>p.changes.every(c=>validField(c.key,c.after)));
  if(!intact){selectStage();dialog.querySelector('[data-copy-cancel]').focus({preventScroll:true});return;}
  const patchById=new Map(review.patches.map(p=>[p.id,p]));
  const staged=S.locations.map(site=>{const patch=patchById.get(site.id);if(!patch)return site;const next=JSON.parse(JSON.stringify(site));patch.changes.forEach(c=>next[c.key]=c.after);return next;});
  if(review.patches.some(p=>!staged.some(s=>s.id===p.id))) {selectStage();return;}
  pending=true;dialog.querySelector('[data-copy-apply]').disabled=true;const base=JSON.stringify(S.locations),attempt=++copyRevision;
  const result=await save({...S,locations:staged},{errorId:'qa-copy-feedback',canCommit:()=>attempt===copyRevision&&!closed&&dialog.open&&JSON.stringify(S.locations)===base});if(attempt!==copyRevision)return;pending=false;
  if(!result.ok){if(!closed)dialog.querySelector('[data-copy-apply]').disabled=false;return;}applied=true;renderAddress();renderDelivery();refreshCompletionBadges();close();
 });
 OrderModalShell.bind(dialog,close,{editable:true,isDirty:()=>stage==='review'||collect().keys.length>0||collect().ids.length>0,onExitIntent:()=>{copyRevision++;pending=false;dialog.querySelector('[data-copy-apply]').disabled=false;}});OrderModalShell.open(dialog,{variant:'copy',role:'editor',history:true,returnFocus:()=>document.querySelector(`[data-contact-copy="${CSS.escape(sourceId)}"]`),initialFocus:()=>dialog.querySelector('[data-copy-cancel]')});selectStage();
}
function paintQ4Assignment(){const c=q4AssignmentDraft;if(!c)return;const container=$('q4-assignment-options'),shape=S.locations.map(s=>s.id).join('|');
 if(container.dataset.shape!==shape){container.dataset.shape=shape;container.innerHTML=S.locations.map(site=>`<div class="q4-assignment-row" data-assignment-row="${esc(site.id)}">${contactCopyCheckbox(site.id,siteName(site),`data-assignment-site="${esc(site.id)}"`,{multiline:true})}</div>`).join('');}
 for(const site of S.locations){const row=container.querySelector(`[data-assignment-row="${CSS.escape(site.id)}"]`),box=row.querySelector('input'),selected=c.selected.includes(site.id);
  // Selection owns stable identity only; Q3 completeness remains in the final verdict.
  box.checked=selected;box.disabled=!String(site.id||'').trim();row.dataset.error='false';box.removeAttribute('aria-invalid');
  row.querySelector('.q4-check-copy').textContent=siteName(site);
 }
 $('q4-assignment-clear').hidden=!S.allocations.some(a=>a.lineId===c.lineId);$('q4-assignment-clear').innerHTML=OrderIcons.svg('linkOff')+'<span>모든 연결 해제</span>';
}
function requestAssignmentProof(siteId,force=false){const c=q4AssignmentDraft,site=locationById(siteId),parsed=OrderEmail.parse(site?.email);if(!c||!parsed.valid||c.checking.has(siteId))return;const token=site.email;
 c.checking.add(siteId);paintQ4Assignment();OrderEmailDomain.validate(parsed.domain,{force,signal:c.controller.signal}).then(()=>{if(q4AssignmentDraft!==c)return;c.checking.delete(siteId);paintQ4Assignment();if(locationById(siteId)?.email===token)refreshCompletionBadges();});
}
function openQ4Assignment(lineId,trigger){if(!guardPendingEdits('q4-assignment'))return;const line=lineById(lineId);if(!line)return;
 const selected=S.allocations.filter(a=>a.lineId===lineId).map(a=>a.locationId);q4AssignmentDraft={lineId,selected:[...selected],originalIds:[...selected],trigger,checking:new Set(),controller:new AbortController(),exposed:false,transitioning:false};
 $('q4-assignment-title').textContent=itemIdentity(line)+' 납품 사업장';$('q4-assignment-error').textContent='';delete $('q4-assignment-options').dataset.shape;paintQ4Assignment();
 OrderModalShell.open($('q4-assignment-dialog'),{variant:'compact',role:'selection',history:true,returnFocus:()=>trigger?.isConnected?trigger:document.querySelector(`[data-q4-select-sites="${CSS.escape(lineId)}"]`)});
 // One proof request per relevant site on entry; never a renderer-side network loop.
 for(const site of S.locations)if(!OrderSiteContract.basicIssues(site).length&&!OrderEmailDomain.isSuccess(OrderEmailDomain.status(site.email)))requestAssignmentProof(site.id);
 refreshCompletionBadges();
}
function closeQ4Assignment(){q4AssignmentDraft?.controller.abort();q4AssignmentDraft=null;OrderModalShell.close($('q4-assignment-dialog'));refreshCompletionBadges();}
$('q4-assignment-cancel').onclick=()=>OrderModalShell.requestClose($('q4-assignment-dialog'),'cancel');OrderModalShell.bind($('q4-assignment-dialog'),closeQ4Assignment,{editable:true,isDirty:()=>!!q4AssignmentDraft&&JSON.stringify([...q4AssignmentDraft.selected].sort())!==JSON.stringify([...q4AssignmentDraft.originalIds].sort())});
$('q4-assignment-options').addEventListener('change',e=>{const c=q4AssignmentDraft,box=e.target.closest('[data-assignment-site]');if(!c||!box)return;const id=box.dataset.assignmentSite;c.selected=box.checked?[...new Set([...c.selected,id])]:c.selected.filter(x=>x!==id);paintQ4Assignment();});
$('q4-assignment-next').onclick=()=>{const c=q4AssignmentDraft;if(!c||c.transitioning)return;const ids=[...c.selected],bad=ids.find(id=>!String(id||'').trim()||!locationById(id));
 if(!ids.length||bad){c.exposed=true;$('q4-assignment-error').textContent=bad?'사업장 연결을 다시 확인해 주세요.':'납품 사업장을 선택해 주세요.';paintQ4Assignment();const target=bad?$('q4-assignment-options').querySelector(`[data-assignment-site="${CSS.escape(bad)}"]`):$('q4-assignment-options').querySelector('input:not(:disabled)');target?.focus({preventScroll:true});orderShake(target?.closest('.q4-assignment-row')||$('q4-assignment-options'));return;}
 // Incomplete Q3 records may own delivery drafts. Completion and result gates
 // still consume the unchanged strict parent verdict, including mail proof.
 const allocations=ids.map(id=>JSON.parse(JSON.stringify(S.allocations.find(a=>a.lineId===c.lineId&&a.locationId===id)||blankAllocation(c.lineId,id))));c.transitioning=true;c.controller.abort();q4AssignmentDraft=null;
 OrderModalShell.close($('q4-assignment-dialog'),{immediate:true,after:()=>beginQ4Context(c.lineId,allocations,allocations[0].id,c.trigger,true)});
};
$('q4-assignment-clear').onclick=()=>{const c=q4AssignmentDraft;if(!c)return;openSiteActionConfirm({kind:'line-unlink',id:c.lineId,trigger:$('q4-assignment-clear')});};
$('allocations-delivery').addEventListener('click',e=>{const select=e.target.closest('[data-q4-select-sites]');if(select){openQ4Assignment(select.dataset.q4SelectSites,select);return;}const toggle=e.target.closest('[data-q4-body-toggle]');if(toggle){q4BodySetExpanded(toggle.closest('.q4-body-item'),toggle.getAttribute('aria-expanded')!=='true');return;}const b=e.target.closest('[data-edit-allocation]');if(b){q4BodySetExpanded(b.closest('.q4-body-item'),true);openRegularQ4(b.dataset.editAllocation,b);return;}const del=e.target.closest('[data-delete-allocation]');if(del&&allocationById(del.dataset.deleteAllocation)){q4DeleteCandidateId=del.dataset.deleteAllocation;q4DeleteReturn=del;const line=allocationById(q4DeleteCandidateId);$('q4-delete-context').textContent=itemIdentity(lineById(line.lineId))+' · '+siteName(locationById(line.locationId));showQ1Modal($('q4-delete-confirm'));}});

// MSG0325: regular page allocation editor. The separate planning QA HTML is never embedded.
let q4DeleteCandidateId=null,q4DeleteReturn=null;


let q4SiteDemandDraft=null,q4OnceDraft=null,q4SuspendedDraft=null,q4ValidationAttempted=false,orderErrorExposure=false;
const q4SitesForLine=id=>S.allocations.filter(a=>a.lineId===id);
function q4InvalidateSiteDemand(lineId){ /* Derived monthly drafts recalculate on open; saved delivery quantities are independent. */ }
















// MSG0340: seed checkbox state on mount; animate only an actual false -> true event
// on the same live input. Restored state, rebuilt DOM and sibling changes never animate.




const q4ValidInteger=v=>/^[1-9]\d*$/.test(String(v??''))&&Number.isSafeInteger(Number(v));
// MSG0540: Q2/Q4 share the approved twelve-digit integer input contract.
const q4ValidAmount=v=>q4ValidInteger(v)&&String(v).length<=12;





function openRegularQ4(id,trigger){return q4ReviewOpen(id,trigger);}

function closeRegularQ4(){q4ReviewUI.close();}







































// Align the portaled menu to its own trigger while the dialog scrolls/resizes.


$('q4-delete-cancel').onclick=()=>{hideQ1Modal($('q4-delete-confirm'),()=>{q4DeleteCandidateId=null;q4DeleteReturn?.focus({preventScroll:true});});};
$('q4-delete-confirm').addEventListener('cancel',e=>{e.preventDefault();$('q4-delete-cancel').click();});
let q4DeleteSaving=false;
$('q4-delete-commit').onclick=async()=>{if(!q4DeleteCandidateId||q4DeleteSaving)return;const id=q4DeleteCandidateId;q4DeleteSaving=true;const result=await save({...S,allocations:S.allocations.filter(a=>a.id!==id)},{errorId:'q4-delete-error',canCommit:()=>q4DeleteCandidateId===id&&$('q4-delete-confirm').open&&!$('q4-delete-confirm').classList.contains('is-closing')});q4DeleteSaving=false;if(!result.ok)return;q4DeleteCandidateId=null;hideQ1Modal($('q4-delete-confirm'),()=>{render();document.querySelector('#allocations-delivery')?.focus({preventScroll:true});});};
let q4PendingConfirmation=null;
const q4OnceConfirmDialog=document.createElement('dialog');q4OnceConfirmDialog.id='q4-once-month-confirm';q4OnceConfirmDialog.className='q1-sku-dialog q1-delete-dialog t-modal';
q4OnceConfirmDialog.innerHTML='<h2 id="q4-once-confirm-heading">1회 주문 수량 확인</h2><p id="q4-once-confirm-description"></p><div id="q4-once-confirm-sites"></div><p>이번 1회 주문 수량이 월 사용량 이상입니다. 입력한 수량이 맞나요?</p><div class="sku-delete-actions ui-transaction-group"><button type="button" class="ui-transaction-action" id="q4-once-return">수정하기</button><button type="button" class="ui-transaction-action ui-transaction-action--primary" id="q4-once-approve">맞습니다, 저장</button></div>';
document.body.append(q4OnceConfirmDialog);
















$('q3-next').onclick=finishAddress;


$('page-form').addEventListener('click',e=>{if(e.target.id==='review-incomplete'){requestValidationFeedback('review');return;}const b=e.target.closest('[data-issue-id]');if(!b||!b.closest('#order-incomplete-list'))return;const issue=orderPageIssues.find(x=>x.issueId===b.dataset.issueId);navigateOrderIssue(issue)});
// TTL0 is usable only inside this current action; no global or durable PASS is created.
async function withStoredEmailProofs(action,consume){
 if(emailGateAttempt||!guardPendingEdits(action))return false;
 const attempt={controller:new AbortController(),fingerprint:JSON.stringify(S),revision:storageRevision,token:storageToken};emailGateAttempt=attempt;updateResultCTA();
 try{
  const entries=await Promise.all(S.locations.map(async site=>{const parsed=OrderEmail.parse(site.email);return [site.id,parsed.valid?await OrderEmailDomain.validate(parsed.domain,{raw:site.email,signal:attempt.controller.signal}):null];}));
  if(emailGateAttempt!==attempt||attempt.controller.signal.aborted||attempt.fingerprint!==JSON.stringify(S)||attempt.revision!==storageRevision||attempt.token!==storageToken||!guardPendingEdits(action))return false;
  const proofs=new Map(entries);return consume(proofs);
 }finally{attempt.controller.abort();if(emailGateAttempt===attempt)emailGateAttempt=null;updateResultCTA();}
}
$('to-result').onclick=()=>{if(!guardPendingEdits('result')){if(simpleMode){orderErrorExposure=true;refreshCompletionBadges();}return;}if(simpleMode){if(!simpleVerdict().valid)return requestValidationFeedback('result');return show('result');}if(orderValidationProjection().actionableErrors.length)return requestValidationFeedback('result');return withStoredEmailProofs('result',proofs=>{const verdict=q4ReviewVerdict(S,null,proofs);if(!verdict.valid||verdict.confirmations.length)return requestValidationFeedback('result');err('form-error','');return show('result',true,{emailProofs:proofs});});};



function fromHash(event){
 if(event?.state?.memberView&&document.querySelector('#member-view :is([data-customer-screen="order-detail"],[data-customer-screen="delivery-schedule"],[data-customer-screen="customer-orders"],[data-service-screen="help-center"])'))return;
 if(event?.defaultPrevented||document.querySelector('dialog[open]'))return;
 if(!simpleMode&&!member()){
  const url=new URL(location.href);
  const requested=['#/form','#/result'].includes(url.hash)||['review','q2'].includes(url.searchParams.get('step'));
  if(requested){
   url.searchParams.delete('step');url.searchParams.delete('quote');url.hash='/home';
   history.replaceState({},'',url.href);
  }
  show('home',false);
  if(requested)onAuthRequest?.({afterLogin:openDetailed});
  return;
 }
 if(!guardPendingEdits('browser-back')){history.replaceState({},'',`#/${current}`);return;}let name=location.hash.replace('#/','');if(name==='result'&&!issuedId()&&!complete())show('form',false);else show(['home','form','result'].includes(name)?name:'home',false)}window.addEventListener('popstate',fromHash);
// MSG0460: explicit regular-state boundary. No provider, price or DB writes.
let q4ReviewContext=null,q4ReviewPending=null,q4ReviewCommitCount=0;
const q4ReviewClone=x=>JSON.parse(JSON.stringify(x));
function q4ReviewIssue(a,key,message){return q4Issue(a,key,message);}
function q4ReviewAllocationIssues(a,all=S.allocations,line=lineById(a.lineId)){return inspectQ4Allocation(a,{all,line,repeatContract:OrderRepeatContract});}
function q4ReviewVerdict(source=S,confirmation=null,emailProofs=null){return CODE1_ORDER_VALIDATION.validateOrderDraft(source,{scope:'full',confirmedFingerprint:confirmation,emailProofs});}
function q4ReviewOpen(id,trigger){if(deliveryDraft||q4AssignmentDraft)return false;const a=allocationById(id);if(!a)return false;return beginQ4Context(a.lineId,S.allocations.filter(x=>x.lineId===a.lineId),id,trigger,false);}
function beginQ4Context(lineId,allocations,id,trigger,selectionPending=false){
 const line=lineById(lineId);if(!line||!allocations.length)return false;const locations=allocations.map(a=>locationById(a.locationId));if(locations.some(x=>!x))return false;
 const selector=trigger?.dataset.q3Q4Edit?`[data-q3-q4-edit="${CSS.escape(id)}"]`:trigger?.dataset.q4SelectSites?`[data-q4-select-sites="${CSS.escape(lineId)}"]`:`[data-q4-edit-line="${CSS.escape(lineId)}"]`;
 q4ReviewContext={openingAllocations:q4ReviewClone(allocations),id,lineId,ids:allocations.map(a=>a.id),selectionPending,signature:JSON.stringify([line,S.allocations.filter(a=>a.lineId===lineId),S.locations]),returnSelector:selector,trigger,scrollY:scrollY};
 deliveryDraft=q4ReviewClone(allocations.find(a=>a.id===id)||allocations[0]);editingAllocationId=id;
 q4ReviewUI.open({previewMissing:environment?.showMissingOrder,exposeMissing:environment?.showMissingOrder||orderErrorExposure,revision:S.allocationRevision||0,line:q4ReviewClone(line),allocations:q4ReviewClone(allocations),locations:q4ReviewClone(locations),selectedIndex:Math.max(0,allocations.findIndex(a=>a.id===id)),returnSelector:selector});$('q4-regular-dialog').dataset.entryOrigin=trigger?.dataset.q3Q4Edit?'q3':'q4';$('q4-regular-save').textContent=trigger?.dataset.q3Q4Edit?'적용':'저장';refreshCompletionBadges();return true;
}
function q4ReviewClosed(){q4ReviewContext=null;deliveryDraft=null;editingAllocationId=null;q4ReviewPending=null;q4ValidationAttempted=false;q4SiteDemandDraft=null;q4OnceDraft=null;if(q4OnceConfirmDialog.open)OrderModalShell.close(q4OnceConfirmDialog,{immediate:true});err('err-q4','');renderDelivery();renderAddress();refreshCompletionBadges();}
async function q4ReviewCommit(patches,confirmedFingerprint=null,canCommit=()=>true){
 const c=q4ReviewContext;if(!c)return {ok:false,message:'열린 납품 조건이 없습니다.'};if(!canCommit())return {ok:false,status:'CANCELLED',message:'입력이 변경되었습니다. 다시 저장해 주세요.'};
 const current=S.allocations.filter(a=>a.lineId===c.lineId),line=lineById(c.lineId),locations=current.map(a=>locationById(a.locationId));
 if(JSON.stringify([line,current,S.locations])!==c.signature)return {ok:false,message:'상위 입력이 변경되었습니다. 취소 후 다시 열어 주세요.'};
 if(patches.length!==c.ids.length||patches.some(a=>!c.ids.includes(a.id)||a.lineId!==c.lineId||c.openingAllocations.find(open=>open.id===a.id)?.locationId!==a.locationId))return {ok:false,message:'사업장 연결을 다시 확인해 주세요.'};
 if(new Set(patches.map(a=>a.id)).size!==patches.length||new Set(patches.map(a=>a.locationId)).size!==patches.length||patches.some(a=>!locationById(a.locationId)))return {ok:false,message:'사업장 연결이 올바르지 않습니다.'};
 const staged=[...S.allocations.filter(a=>a.lineId!==c.lineId).map(q4ReviewClone),...patches.map(q4ReviewClone)];
 const candidate={...S,allocations:staged},verdict=q4ReviewVerdict(candidate,confirmedFingerprint);
 // Delivery-draft saving does not promote incomplete Q3 data. The full verdict
 // is still required by badges, completion and the final result gate.
 const blocking=verdict.fieldErrors.filter(e=>e.stage!=='q3'&&(e.stage!=='q4'||e.lineId===c.lineId));
 if(blocking.length)return {ok:false,message:blocking[0].message,issues:blocking};
 const warning=verdict.confirmations.find(w=>w.lineId===c.lineId);
 if(warning){q4ReviewPending={patches:q4ReviewClone(patches),warning,canCommit};
  $('q4-once-confirm-description').textContent=`${itemIdentity(line)} · 월 사용량 ${warning.monthly}${warning.baseUnit==='each'?'개':unit(line.pack)} · 이번 납품 총 ${warning.total}${warning.baseUnit==='each'?'개':unit(line.pack)}`;
  $('q4-once-confirm-sites').textContent=warning.sites.map(x=>`${x.name} ${x.qty}${unit(line.pack)}`).join(' · ');
  showQ1Modal(q4OnceConfirmDialog);return {ok:false,confirmation:true};
 }
 if(confirmedFingerprint)staged.filter(a=>a.lineId===c.lineId&&a.mode==='ONCE').forEach(a=>a.onceConfirmedFingerprint=confirmedFingerprint);
 // The only committed-state assignment; repeated Save clicks cannot apply again after closing.
 const result=await save({...S,allocations:staged},{errorId:'q4-commit-error',canCommit:()=>canCommit()&&q4ReviewContext===c&&(!confirmedFingerprint||q4ReviewPending?.warning.fingerprint===confirmedFingerprint&&q4OnceConfirmDialog.open&&!q4OnceConfirmDialog.classList.contains('is-closing'))&&$('q4-regular-dialog').open&&!$('q4-regular-dialog').classList.contains('is-closing')&&JSON.stringify([lineById(c.lineId),S.allocations.filter(a=>a.lineId===c.lineId),S.locations])===c.signature});
 if(!result.ok)return {...result,message:result.status==='CANCELLED'?'저장을 취소했습니다.':storageText(result)};q4ReviewCommitCount++;q4ReviewPending=null;return {ok:true};
}
async function q4ReviewIsCurrent(){
 const context=q4ReviewContext,revision=storageRevision,token=storageToken,epoch=storageEpoch;
 if(!context||!storageReady||storagePending||storageFailure)return false;
 let current;try{current=await storage.inspectCurrent();}catch{return false;}
 return current.ok&&q4ReviewContext===context&&storageEpoch===epoch&&storageRevision===revision&&storageToken===token&&!storagePending&&!storageFailure&&current.revision===revision&&current.versionToken===token;
}
window.OrderRegularQ4Bridge=Object.freeze({
 isCurrent:q4ReviewIsCurrent,
 allocationContext:lineId=>{const id=lineId||q4ReviewContext?.lineId;const allocations=q4ReviewContext?.selectionPending&&id===q4ReviewContext.lineId?q4ReviewContext.openingAllocations:S.allocations.filter(a=>a.lineId===id);return q4ReviewClone({line:lineById(id),allocations,locations:S.locations,revision:S.allocationRevision||0});},
 inspect:patches=>{const line=lineById(patches[0]?.lineId);return [...patches.flatMap(a=>q4ReviewAllocationIssues(a,patches)||[]),...(line?monthlyIssues(S,line,patches):[])];},open:q4ReviewOpen,commit:q4ReviewCommit,closed:q4ReviewClosed,
 get commitCount(){return q4ReviewCommitCount;},get committed(){return q4ReviewClone(S);},
 forecast({allocation,quantity,rangeMin,rangeMax,variable,repeat,period,frequency,date,monthly}){
  const line=lineById(allocation.lineId)||q4ReviewContext&&lineById(q4ReviewContext.lineId),now=OrderDatePolicy.today();
  const weekDays=['월','화','수','목','금','토','일'];
  const packed=OrderRepeatContract.serialize(repeat||{period,frequency,date,weeklyCheck:false,weekdays:{}});
  const plans=(packed.ok?packed.value.weekPlans:[]).map(plan=>(plan.weekdays||[]).map(day=>weekDays.indexOf(day)+1));
  const intent=OrderRepeatContract.monthValue(date);
  const schedule=period==='매월'?{kind:'MONTHLY',day:intent.valid?(intent.value==='last'?'last':Number(intent.value)):null}:period==='매주'?{kind:'WEEKLY',weekdays:plans[0]||[]}:{kind:'CYCLE',weekPlans:plans,anchorDate:allocation.cycleAnchorDate};
  const policy=allocation.calendarPolicy; // Only explicitly approved policy is forwarded; no four-week or holiday default.
  const result=calendarForecast({year:now.year,month:now.month,mode:allocation.mode,quantity:String(quantity),...(variable?{range:{min:String(rangeMin),max:String(rangeMax)}}:{}),schedule,calendarPolicy:policy});
  if(result.status!=='VALID'||!line||!validMonthlyQuantity(line)||!['10','20','30'].includes(String(line.pack)))return {resolved:false,status:allocation.mode==='FLEX'?'실제 주문 일정에 따라 달라집니다.':'납품일·휴무일 적용 기준 확인 필요',evidence:result};
  const low=fromRatio(result.normalized.low),high=fromRatio(result.normalized.high),demand=baseQuantity(line,monthly),factor=quantityFactor(line,String(line.pack)==='30'?'tray':'pack');
  const lowDelta=compare(multiply(low,factor),demand),highDelta=compare(multiply(high,factor),demand),comparison=lowDelta===0&&highDelta===0?'equal':highDelta<0?'short':lowDelta>0?'over':'range';
  return {resolved:true,low:exactDisplay(result.normalized.low),high:exactDisplay(result.normalized.high),comparison,status:comparison==='equal'?'월 사용량과 동일':comparison==='short'?'월 사용량보다 미달':comparison==='over'?'월 사용량보다 초과':'납품 수량 범위에 따라 달라집니다.',evidence:result};
 }

});
$('q4-once-return').onclick=()=>{q4ReviewPending=null;window.OrderModalShell.close(q4OnceConfirmDialog,{after:()=> $('q4-regular-save').focus({preventScroll:true})});};
let onceSaving=false;
$('q4-once-approve').onclick=async()=>{if(!q4ReviewPending||onceSaving)return;onceSaving=true;const p=q4ReviewPending,r=await q4ReviewCommit(p.patches,p.warning.fingerprint,p.canCommit);onceSaving=false;if(!q4OnceConfirmDialog.open||!r.ok&&q4ReviewPending!==p)return;if(r.ok){window.OrderModalShell.close(q4OnceConfirmDialog,{immediate:true,after:()=>q4ReviewUI.complete()});}else if(!r.confirmation){q4ReviewPending=null;window.OrderModalShell.close(q4OnceConfirmDialog,{immediate:true,after:()=>q4ReviewUI.commitError(r)});}};
window.OrderModalShell.bind(q4OnceConfirmDialog,()=> $('q4-once-return').click());


/* MSG0494: restored data is rechecked independently of any editor. One timer,
   two concurrent domain jobs, three transient attempts, no render-side polling.
   Proof is session-memory evidence, never a persisted PASS string. */
window.OrderEmailLifecycle=Object.freeze((()=>{
 const jobs=new Map();let timer=0,paintQueued=false,stopped=false,booted=false,lastRetry=0;
 function domains(){return new Set(S.locations.filter(site=>!unverifiedDraft(site)).map(site=>OrderEmail.parse(site.email)).filter(p=>p.valid).map(p=>p.domain));}
 function paint(){if(paintQueued||!booted)return;paintQueued=true;queueMicrotask(()=>{paintQueued=false;paintStageCompletion();updateResultCTA();renderOrderPageFeedback();if(q4AssignmentDraft)paintQ4Assignment();if(siteEditing){q3SyncSaveAction();if($('site-editor-dialog').querySelector('[data-error="true"]'))q3PaintErrors(OrderSiteContract.issues(siteEditing,{address:false}),{focus:false});}});}
 function schedule(){clearTimeout(timer);timer=0;if(stopped||[...jobs.values()].filter(j=>j.running).length>=2)return;const active=domains();let next=Infinity;for(const [domain,j]of jobs){if(!active.has(domain)){jobs.delete(domain);continue;}if(!j.running&&j.attempts<3)next=Math.min(next,j.at);}
  if(Number.isFinite(next))timer=setTimeout(pump,Math.max(100,next-Date.now()));}
 function pump(){if(stopped)return;const active=domains();let running=[...jobs.values()].filter(j=>j.running).length;for(const [domain,j]of jobs){if(!active.has(domain)||j.running||j.attempts>=3||j.at>Date.now()||running>=2)continue;
   const proof=OrderEmailDomain.peek(domain);if((OrderEmailDomain.isSuccess(proof)||OrderEmailDomain.isHard(proof))&&proof.expiresAt>Date.now()){j.at=proof.expiresAt+1;continue;}
   j.running=true;j.attempts++;running++;paint();OrderEmailDomain.validate(domain,{force:proof.state==='UNKNOWN'}).then(r=>{j.running=false;if(jobs.get(domain)!==j||!domains().has(domain))return;const p=OrderEmailDomain.peek(domain);
    if(OrderEmailDomain.isSuccess(p)||OrderEmailDomain.isHard(p)){j.attempts=0;j.at=Math.max(Date.now()+1000,p.expiresAt||Date.now()+1000);}else j.at=Date.now()+[0,1500,5000][Math.min(j.attempts,2)];paint();schedule();});
  }paint();schedule();}
 function reconcile(){if(!booted||stopped)return;const active=domains();for(const domain of active)if(!jobs.has(domain)){const p=OrderEmailDomain.peek(domain);jobs.set(domain,{running:false,attempts:0,at:p.expiresAt&&p.expiresAt>Date.now()?p.expiresAt:Date.now()});}for(const domain of jobs.keys())if(!active.has(domain))jobs.delete(domain);schedule();}
 function retry(){if(Date.now()-lastRetry<1500)return;lastRetry=Date.now();for(const [domain,j]of jobs){const p=OrderEmailDomain.peek(domain);if(!OrderEmailDomain.isSuccess(p)&&!OrderEmailDomain.isHard(p)&&!j.running){j.attempts=0;j.at=Date.now();}}reconcile();}
 OrderEmailDomain.subscribe(()=>{paint();reconcile();});
 window.addEventListener('online',retry);window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(timer);});window.addEventListener('pageshow',()=>{if(stopped){stopped=false;reconcile();}});
 return {boot(){booted=true;reconcile();},reconcile,retry,inspect:()=>({booted,stopped,timerScheduled:!!timer,jobCount:jobs.size,running:[...jobs.values()].filter(j=>j.running).length,attemptCounts:[...jobs.values()].map(j=>j.attempts)})};
})());

if(simpleMode){
 simpleUI=createSimpleQuoteUI({onAuthRequest,bridge:{
  document,addSite:member()?addSite:null,
  businessName:id=>locationById(id)?.name||savedBusinessBridge.nameFor(id),
  expandKnownSites:value=>savedBusinessBridge.expandKnownSites(value),getState:()=>S,write(value){const next=projectSimpleQuote(value);if(JSON.stringify(next)===JSON.stringify(S.simpleQuote))return storageTail;S.simpleQuote=next;inlineDraft=true;return save(S,{publish:false});},commit(value,options){return save({...S,simpleQuote:projectSimpleQuote(value)},options);},guard:guardPendingEdits,openStage(q){if(changeOpen(q)&&q)navigateRegularStage(q);},error:err,refresh:render,notify:refreshCompletionBadges,signature:()=>JSON.stringify(projectSimpleInput(S)),revision:()=>{reconcileQuoteInput();return quoteInputRevision;}}});
 window.OrderSimpleQuoteReview=Object.freeze({inspect:()=>({...simpleUI.inspect(),input:projectSimpleInput(S),verdict:inspectSimpleQuote(S),revision:storageRevision,inputRevision:quoteInputRevision,document:buildQuoteDocumentModel({state:S,snapshot:quoteService.snapshot(),inputRevision:quoteInputRevision,observedAt:Date.now()})}),resumeAuth:value=>simpleUI.resumeAuth(value)});
}
const quoteDocument=()=>buildQuoteDocumentModel({state:S,snapshot:quoteService.snapshot(),inputRevision:quoteInputRevision,observedAt:Date.now()});
function moveToInputStage(stage){if(changeOpen(stage))navigateRegularStage(stage);}
function openRequestedInput(){
 if(current!=='form')return;
 const url=new URL(location.href),step=url.searchParams.get('step');
 // Legacy review links return to the restored form.
 if(step==='review'||step==='q2'||step==='q1'){
  url.searchParams.delete('step');history.replaceState(history.state,'',url.href);
 }
 // A confirmed mode change starts at the first question. A reload keeps its saved stage.
 if(step==='q1'){moveToInputStage('q1');return;}
 if(step==='q2'){
  if(!guardPendingEdits('q2-repair'))return;
  const issue=orderVerdict().fieldErrors.find(error=>error.stage==='q1');
  if(issue){errorAt('q1',issue.message);navigateRegularStage('q1');return;}
  moveToInputStage('q2');return;
 }
 if(environment?.canFocus?.()!==false&&document.activeElement===document.body&&!document.querySelector('dialog[open]')){
  const header=document.querySelector('#page-form .accordion-trigger[aria-expanded="true"]');
  if(header)focusQuoteStage(header);
 }
}
window.OrderValidationState=Object.freeze({snapshot:()=>JSON.parse(JSON.stringify(orderValidationProjection())),line:id=>JSON.parse(JSON.stringify(lineById(id)||null))});window.__orderReviewBoot=async()=>{
 if(!storageHydration){
  // A guest may open the introduction, never hydrate a detailed draft.
  $('app').inert=false;
  document.documentElement.dataset.storageReady='true';
  document.documentElement.dataset.storagePending='false';
  fromHash();
  return;
 }
 const restored=await storageHydration;storageRevision=restored.revision;storageToken=restored.versionToken;document.documentElement.dataset.storageStatus=restored.status;if(restored.ok&&restored.data){S=ensureMigration(restored.data);lastCommitted=structuredClone(S);editorMode=S.lines.length?null:'initial';if(editorMode==='initial'&&S.bodyCheckpoint)editing={...empty(),...S.bodyCheckpoint.q1Selection};}else if(!restored.ok)storageFailure=restored;storageReady=true;$('app').inert=false;render();fromHash();if(storageFailure)storageFeedback(storageFailure);OrderEmailLifecycle.boot();document.documentElement.dataset.storageReady='true';storagePaint();openRequestedInput();

 const account=window.ORDER_BRAND_ACCOUNT_CONTEXT,adapter=account?.memberAdapter;
 if(!environment?.externalHeader&&member()&&adapter?.roleRequest&&account.openBusiness){
  if(!simpleMode)siteDirectory=adapter.mountSiteDirectory?.(document);
  mountBusinessSelection({savedBusinessBridge},{document,window,member:true,simple:simpleMode,
   mountFilter:select=>mountToolbarSelect(select,bindQuantityMenu,'saved-business-filter'),
   manageHref:location.href,openBusinessDirectory:account.openBusiness,requestAnimationFrame:fn=>requestAnimationFrame(fn),
   async readBusinesses(){
    const {businesses}=await adapter.roleRequest('/businesses',null);
    if(!member()||!Array.isArray(businesses))throw Error('AUTH');
    return businesses;
   }
  });
 }
};

const quoteDraftBridge=Object.freeze({
 snapshot:()=>projectStoredPayload(bodyCheckpoint()),project:projectStoredPayload,
 hasInput:value=>!!value.simpleQuote&&JSON.stringify(projectSimpleQuote(value.simpleQuote))!==JSON.stringify(blankSimpleQuote()),
 canSave:()=>storageReady&&!storagePending&&!storageFailure&&!siteEditing&&!skuDraftActive()&&!deliveryDraft&&!q4AssignmentDraft&&!simpleUI?.hasDraft()&&!document.querySelector('dialog[open]'),
 async restore(value,{isCurrent=()=>true}={}){
  if(!isCurrent()||document.querySelector('dialog[open]')||!guardPendingEdits('server-draft-load'))return {ok:false,status:'EDIT_PENDING'};
  const before=checkpointSignature(bodyCheckpoint()),candidate=ensureMigration(projectStoredPayload(value));
  const result=await save(candidate,{errorId:'form-error',canCommit:()=>isCurrent()&&checkpointSignature(bodyCheckpoint())===before});
  if(result.ok){editing=empty();editorMode=S.lines.length?null:'initial';if(editorMode==='initial'&&S.bodyCheckpoint)editing={...empty(),...S.bodyCheckpoint.q1Selection};simpleUI?.resetLocal();render();}
  return result;
 }
});
const originalQuoteSave=save;save=(...args)=>originalQuoteSave(...args).then(result=>{if(result.ok)document.dispatchEvent(new CustomEvent('order-quote-committed'));return result;});
const savedBusinessBridge=createSavedBusinessBridge({
 getState:()=>S,guard:guardPendingEdits,save,render,blankSite,addressFields,addressStatus,projectSimpleQuote,
 resetSimple:()=>simpleUI?.resetLocal(),hasDraft:()=>simpleUI?.hasDraft()||simpleUI?.inspect().regions.some(r=>r.editing||r.composing),
 refreshLabels:()=>simpleUI?.refreshLabels(),simpleMode,regionSelection,
 resolveSiteRegion:profile=>resolveSiteRegion(profile,listRegionRoots,listRegionLeaves,regionSelection)
});

let disposed=false;
environment?.connectEditor?.({
 document,window,quoteMode,simpleMode,guardPendingEdits,blank,empty,blankSite,blankAllocation,regionSelection,
 get state(){return S;},get page(){return current;},get siteEditing(){return siteEditing;},get simpleUI(){return simpleUI;},
 addressFields,quoteDraftBridge,show,q4BodyExpanded,changeOpen,err,$,q3ReadInputs,q3PaintAddress,q3SyncSaveAction,
 addSite,editSite,q3PaintErrors,openRegularQ4,simpleVerdict,orderVerdict,errorAt
});
const modalShell=window.OrderModalShell;
function prepareNavigation(){
  return !disposed&&!storagePending&&!document.querySelector('dialog[open]');
}
// A user checkpoint must pass the same checks as a new comparison. Draft
// synchronization and mode changes still retain partial, recoverable input.
function allowCheckpoint(){
  if(!simpleMode||complete())return true;
  if(guardPendingEdits('save-checkpoint'))requestValidationFeedback('save-checkpoint');
  return false;
}
async function flushDraft(){
  if(disposed||!storageReady||!guardPendingEdits('save-draft'))return {ok:false,status:'EDIT_PENDING'};
  return save(bodyCheckpoint(),{errorId:'form-error',canCommit:()=>!disposed});
}
const editor=Object.freeze({
  snapshot:()=>projectStoredPayload(bodyCheckpoint()),
  inspect:()=>disposed?{mode:quoteMode,disposed:true}:({mode:quoteMode,page:current,step:S.open,ready:storageReady,pending:storagePending,
    storageStatus:storageFailure?.status??'READY',validation:orderValidationProjection()}),
  canLeave:()=>!disposed&&guardPendingEdits('route'),
  prepareNavigation:prepareNavigation,
  async save(){
    if(disposed||!storageReady)return {ok:false,status:'EDIT_PENDING'};
    if(!allowCheckpoint())return {ok:false,status:'INCOMPLETE_QUOTE'};
    return flushDraft();
  },
  flushDraft:flushDraft,
  navigate({step=null,page='form'}={}){
    if(disposed||!['home','form','result'].includes(page))return false;
    if(!prepareNavigation())return false;
    if(step==='review')step=simpleMode?'q2':'q4';
    if(!show(page,false))return false;
    if(page==='form'&&['q1','q2','q3','q4'].includes(step)){
      if(!changeOpen(step))return false;navigateRegularStage(step);
    }
    environment?.notify?.({mode:quoteMode,page:current,step:S.open});return true;
  },
  dispose(){
    if(disposed)return;disposed=true;
    releaseClosedRows();
    pageSeq++;regularStageEpoch++;storageEpoch++;siteEditGeneration++;q3SaveRevision++;skuSaveRevision++;
    routeAnimation?.cancel();routeAnimation=null;
    issuedRequest?.abort();emailGateAttempt?.controller.abort();quoteService.detach();
    addressEditor.invalidate();simpleUI?.destroy?.();q2Numeric.destroy();q2UnitMenu.close();
    for(const counter of q2CostCounters.values())counter.destroy();q2CostCounters.clear();
    q4ReviewUI?.destroy?.();resultScreen.clear();resultStyle.remove();
    modalShell.destroy();
    environment?.dispose?.();
  }
});

return Object.freeze({editor,quoteDraftBridge,savedBusinessBridge,regularBridge:window.OrderRegularQ4Bridge,quoteService,simpleReview:window.OrderSimpleQuoteReview,quoteDocument,connectQ4(controller){if(q4ReviewUI)throw Error('Q4_ALREADY_CONNECTED');q4ReviewUI=controller;},boot:window.__orderReviewBoot,openDetailed,showHome:()=>show('home')});
}

/** A closed regular header reveals its existing, scoped actions. The existing
 * delete/unlink buttons still own their confirmations and stored transactions. */
function mountClosedQuoteRows(root){
  const win=root.ownerDocument.defaultView,controller=new win.AbortController(),signal=controller.signal;
  let gesture=null,suppress=null;const revealed=new Set();
  const closeRows=except=>{for(const row of revealed){if(row===except)continue;row.dataset.savedOpen='false';row.querySelector('[data-saved-actions-toggle]')?.setAttribute('aria-expanded','false');revealed.delete(row);}};
  const headerFor=target=>target.closest('.q3-site-accordion>.accordion-trigger[aria-expanded=false],.q4-body-toggle[aria-expanded=false]');
  root.addEventListener('pointerdown',event=>{
    suppress=null;closeRows(event.target.closest('[data-saved-row]'));if(event.button!==0||event.isPrimary===false)return;
    const header=headerFor(event.target);if(!header)return;
    gesture={header,id:event.pointerId,x:event.clientX,y:event.clientY};
  },{signal});
  root.addEventListener('pointermove',event=>{
    if(!gesture||event.pointerId!==gesture.id)return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    if(Math.abs(dy)>9&&Math.abs(dy)>=Math.abs(dx)){gesture=null;return;}
    if(dx < -10&&Math.abs(dx)>Math.abs(dy)*1.4)event.preventDefault();
  },{signal,passive:false});
  root.addEventListener('pointercancel',()=>{gesture=null;},{signal});
  root.addEventListener('pointerup',event=>{
    if(!gesture||event.pointerId!==gesture.id)return;
    const {header,x,y}=gesture;gesture=null;
    const dx=event.clientX-x,dy=event.clientY-y;
    if(dx > -36||Math.abs(dx)<Math.abs(dy)*1.4)return;
    const id=header.id,card=header.closest('.q3-site-accordion,.q4-body-item'),cardId=card?.id,line=card?.dataset.q4BodyLine;
    header.click();
    const current=cardId?root.querySelector('[id="'+win.CSS.escape(cardId)+'"]'):line?root.querySelector('[data-q4-body-line="'+win.CSS.escape(line)+'"]'):card;
    const currentHeader=id?root.querySelector('[id="'+win.CSS.escape(id)+'"]'):current?.querySelector('.accordion-trigger,.q4-body-toggle');
    if(!current||currentHeader?.getAttribute('aria-expanded')!=='true')return;
    suppress=currentHeader;let firstAction=null;
    for(const row of current.querySelectorAll('[data-saved-row]')){
      const unlink=row.querySelector('.q4-site-unlink [data-delete-allocation]');
      if(unlink){row.dataset.savedOpen='true';revealed.add(row);firstAction??=unlink;continue;}
      const toggle=row.querySelector('[data-saved-actions-toggle]'),action=row.querySelector('.saved-row-actions>.code1-text-action:nth-child(2)');
      if(!toggle||!action)continue;
      row.dataset.savedOpen='true';toggle.setAttribute('aria-expanded','true');revealed.add(row);firstAction??=action;
    }
    firstAction?.focus({preventScroll:true});event.preventDefault();
  },{signal});
  root.addEventListener('click',event=>{
    if(suppress&&event.detail>0&&suppress.contains(event.target)){event.preventDefault();event.stopImmediatePropagation();suppress=null;}
  },{signal,capture:true});
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&revealed.size){closeRows();event.preventDefault();}},{signal});
  return ()=>{gesture=null;suppress=null;closeRows();controller.abort();};
}

// A fresh form has one empty slot. Further additions retain existing selections
// and convert a scalar count to individual rows only within the existing limit.
function appendSimpleSite(value,site,selection,makeId){
  const count=Number(value.siteCount);
  const empty=count===1&&!value.sites.length&&!value.sharedRegion&&!value.sharedRegionSelection;
  if(!empty&&count>=500)return null;
  const sites=[];
  for(let i=0;!empty&&i<count;i++){
    const row=value.sites[i];
    sites.push(value.regionsDiffer&&row?row:{id:row?.id||makeId(),region:value.sharedRegion,regionSelection:value.sharedRegionSelection});
  }
  const region=selection?[selection.rootLabel,selection.leafLabel].filter(Boolean).join(' '):'';
  sites.push({id:site.id,region,regionSelection:selection});
  return {...value,siteCount:String(sites.length),siteCountConfirmed:true,legacySiteCount:null,regionsDiffer:sites.length>1,
    sharedRegion:sites[0].region,sharedRegionSelection:sites[0].regionSelection,sites};
}
