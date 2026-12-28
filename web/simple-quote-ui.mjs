/* MSG0583 candidate body adapter. Shared region/date/numeric controls edit raw
 * intent; the app remains the only durable storage and transaction owner. */
import {dateFieldMarkup,bindDateField} from './date-field.mjs';
import {dateModeOptions} from './q4-date.mjs';
import {bindNumericInputs} from './numeric-input.mjs';
import {inspectSimpleQuote} from './simple-quote-contract.mjs';
import {bindCalculatorPeriod} from './calculator-period.mjs';
import {bindSimpleRegion} from './simple-region-ui.mjs';
const kinds={FLEX:'소진 시 주문',FIXED:'정기 주문',ONCE:'1회 주문'};
const regionError='납품받을 지역을 선택해 주세요.';
export function createSimpleQuoteUI({bridge}){
 const document=bridge.document??globalThis.document;
 const maxCount=bridge.sharedCountLimit??500;
 const $=id=>document.getElementById(id),get=()=>bridge.getState().simpleQuote;
 const regionOwners=new Map();let mounted=false,numeric=null,latestWrite=Promise.resolve({ok:true}),q3Pending=false,q4Pending=false,localGeneration=0,forceSync=false;
 let period=null,countDraft=false,countEdited=false;
 let date=null,dateMode=null,dateBaselineParts=null,dateDirty=false,dateLocalValue='',dateListeners=[],dateFinalizing=false;
 const notify=()=>{refreshDateClear();bridge.notify?.();};
 const id=()=>`simple-site-${crypto.randomUUID()}`;
 function write(next){
  const unchanged=JSON.stringify(next)===JSON.stringify(get()),prior=latestWrite;let request;
  try{request=bridge.write(next);}catch{request={ok:false,status:'WRITE_FAILED'};}
  latestWrite=Promise.all([prior,Promise.resolve(request).catch(()=>({ok:false,status:'WRITE_FAILED'}))]).then(([,result])=>result??(unchanged?{ok:true,status:'UNCHANGED'}:{ok:false,status:'WRITE_RESULT_REQUIRED'}));return latestWrite;
 }
 async function settled(){let request,result;do{request=latestWrite;result=await request;}while(request!==latestWrite);return result;}
 function onCountBlur(event){
   if(event.relatedTarget!==$('q3-next')&&(countEdited||!countValid()))finishCount();
  }
 function mount(){
  if(mounted)return;mounted=true;document.documentElement.dataset.quoteMode='simple';
  if(bridge.addSite)$('add-site').onclick=bridge.addSite;
  else $('add-site').closest('.add-row').hidden=true;
  $('q3-empty').hidden=true;
  $('q3-sites').innerHTML='<div class="simple-quote-fields"><div class="numeric-field ui-egg-field simple-count-field"><label for="simple-site-count">사업장 수</label><div class="input-unit ui-egg-number"><input id="simple-site-count" type="text" aria-describedby="err-q3" inputmode="numeric" autocomplete="off" value="1" min="1" max="500" step="1"><span>개</span></div></div><label class="q4-check-row"><input id="simple-regions-differ" type="checkbox"><span class="q4-check-icon" aria-hidden="true">✓</span><span class="q4-check-copy">사업장 위치가 여러 곳이에요</span></label><div id="simple-shared-region-host"></div><div id="simple-site-regions" class="simple-quote-fields"></div></div>';
  $('simple-site-count').max=String(maxCount);
  numeric=bindNumericInputs($('q3-sites'),{selector:'#simple-site-count',options:()=>({grouped:true,allowEmpty:true,allowZero:false,maxDigits:String(maxCount).length,min:1,max:get().regionsDiffer?500:maxCount,step:1})});
  $('simple-site-count').addEventListener('input',event=>{if(event.isComposing||event.orderNumeric?.accepted!==true)return;countEdited=true;applyCount(event.orderNumeric.value,{shrink:['step-key','step-wheel'].includes(event.orderNumeric.phase)});});
  // The submit handler validates the count. A blur error here would move its button before click.
  // Leaving the prefilled count must not create an empty site or confirm a legacy draft.
  $('simple-site-count').addEventListener('focus',()=>{countEdited=false;});
  $('simple-site-count').addEventListener('blur',onCountBlur);
  $('simple-site-count').addEventListener('keydown',event=>{if(event.key!=='Enter'||event.isComposing||event.keyCode===229)return;event.preventDefault();event.stopPropagation();finishCount();});
  $('q3-sites').addEventListener('numericstatechange',notify);
  $('simple-regions-differ').onchange=event=>{const next=structuredClone(get());next.regionsDiffer=event.target.checked;
   const countField=$('simple-site-count'),count=numeric.read(countField);
   if(!count.valid||!allowedCount(count.value,false)||!numeric.inspect().valid){
    event.target.checked=get().regionsDiffer;finishCount();countField.focus();return;
   }
   if(next.regionsDiffer&&Number(count.value||next.siteCount)>500){
    event.target.checked=false;bridge.error('err-q3','지역별 입력은 500곳까지 가능해요.');countField.focus();return;
   }
   if(!next.regionsDiffer&&Number(count.value)>500){next.siteCount=count.value;countDraft=false;}
   bridge.error('err-q3','');countField.setAttribute('aria-invalid','false');
   if(next.regionsDiffer){
    const view=regionOwners.get('shared').inspect();
    if(!view.editing&&!view.composing&&!next.sharedRegion&&!next.sharedRegionSelection&&!next.sites.length)bridge.expandKnownSites?.(next);
    numeric.replace(countField,next.siteCount,{history:"append"});
   }
   growSites(next,Number(next.siteCount));
   const first=next.sites[0];
   if(first){
    if(next.regionsDiffer&&(next.sharedRegion||next.sharedRegionSelection)){
     first.region=next.sharedRegion;first.regionSelection=next.sharedRegionSelection;
    }else{
     next.sharedRegion=first.region;next.sharedRegionSelection=first.regionSelection;
    }
   }
   write(next);renderRegions(next);notify();};
  $('q3-next').onclick=async()=>{
   if(q3Pending)return;q3Pending=true;const generation=localGeneration,openingStage=bridge.getState().open;
   try{const completion=finishCount(),intent=q3Intent();const finished=await completion;if(!finished.ok){if(generation===localGeneration&&!countValid())focusQ3();return;}const saved=await settled();if(!saved.ok||intent!==q3Intent()||generation!==localGeneration||bridge.getState().open!==openingStage||!bridge.guard('simple-q3-next'))return;
    if(!q3InputValid()||!inspectSimpleQuote(bridge.getState()).stages.q3.ready){focusQ3();return;}bridge.error('err-q3','');closeRegions();bridge.openStage('q4');
   }finally{q3Pending=false;}
  };
  $('allocations-delivery').innerHTML='<div class="simple-quote-fields simple-inline-order"><section class="qa-form-section"><div class="simple-order-picker"><div id="simple-order-kinds"></div><div id="simple-flex-basis"></div></div></section><section class="qa-form-section"><div id="simple-date-slot"></div><button type="button" class="ui-copy-action" id="simple-date-clear">희망일 지우기</button><p class="ui-field-error ui-feedback-sr" id="simple-order-error" role="alert" hidden></p></section></div>';
  period=bindCalculatorPeriod($('simple-order-kinds'),$('simple-flex-basis'),kinds,(orderKind,flexBasis)=>{
   write({...get(),orderKind,flexBasis});bridge.error('err-q4','');paintOrder();renderDate();notify();
  },bridge.periodOptions);
  if(bridge.clearByDay){$('simple-date-clear').remove();return;}
  $('simple-date-clear').onclick=()=>{if(!date)return;date.sync('');dateLocalValue='';dateBaselineParts=JSON.stringify(date.parts());dateDirty=false;date.setError('');bridge.error('simple-order-error','');write({...get(),preferredDate:''});notify();};
  $('simple-date-clear').addEventListener('blur',event=>{
   // Do not move the pressed control between pointer down and click at the end of the page.
   const next=event.relatedTarget;
   if(next?.matches?.(':active'))next.addEventListener('click',refreshDateClear,{once:true,capture:true});
   else refreshDateClear();
  });
 }
 function refreshDateClear(){
  const clear=$('simple-date-clear');
  if(clear)clear.hidden=!dateDirty&&!get().preferredDate&&!date?.value&&document.activeElement!==clear;
 }
 async function finishOrder(){
   if(q4Pending)return;q4Pending=true;const generation=localGeneration,openingStage=bridge.getState().open;
   try{const completion=finishDate(),intent=q4Intent();const valid=await completion;if(!valid.ok)return;const saved=await settled();if(!saved.ok||intent!==q4Intent()||generation!==localGeneration||bridge.getState().open!==openingStage||!bridge.guard('simple-q4-next'))return;
    // Folding the section preserves unselected wheels. The final action validates them.
    bridge.openStage('');
   }finally{q4Pending=false;}
 }
 function growSites(next,count){if(count>500||(!next.regionsDiffer&&bridge.sharedCountLimit))return;while(next.sites.length<count)next.sites.push({id:id(),region:'',regionSelection:null});}
 const allowedCount=(value,differ=get().regionsDiffer)=>/^[1-9]\d*$/.test(value)&&Number(value)<=(differ?500:maxCount);
 function countValid(){
  const parsed=numeric.read($('simple-site-count'));
  return numeric.inspect().valid&&parsed.valid&&allowedCount(parsed.value)&&parsed.value===get().siteCount;
 }
 function applyCount(value,{shrink=false}={}){
  countDraft=!allowedCount(value);
  if(value===''){notify();return Promise.resolve({ok:false,status:'INCOMPLETE_COUNT'});}
  if(countDraft){$('simple-site-count').setAttribute('aria-invalid','true');bridge.error('err-q3',get().regionsDiffer?'지역별 입력은 500곳까지 가능해요.':'사업장 수는 1개부터 '+maxCount+'개까지 입력해 주세요.');notify();return Promise.resolve({ok:false,status:'INVALID_COUNT'});}
  $('simple-site-count').setAttribute('aria-invalid','false');bridge.error('err-q3','');const next=structuredClone(get()),count=Number(value);next.siteCount=value;next.siteCountConfirmed=true;
  if(shrink)next.sites=next.sites.slice(0,count);growSites(next,count);const result=write(next);renderRegions(next);notify();return result;
 }
 function finishCount(){
  const field=$('simple-site-count');if(!numeric?.inspect().valid){bridge.error('err-q3','사업장 수를 확인해 주세요.');return Promise.resolve({ok:false,status:'INVALID_COUNT'});}
  const parsed=numeric.read(field);if(parsed.value===''){field.setAttribute('aria-invalid','true');bridge.error('err-q3','사업장 수를 확인해 주세요.');notify();return Promise.resolve({ok:false,status:'INCOMPLETE_COUNT'});}
  return parsed.valid?applyCount(parsed.value,{shrink:true}):Promise.resolve({ok:false,status:'INVALID_COUNT'});
 }
 function activeRegions(){const value=get();return value.regionsDiffer?value.sites.map((site,index)=>regionOwners.get(index?site.id:'shared')).filter(Boolean):[regionOwners.get('shared')].filter(Boolean);}
 function q3Intent(){return JSON.stringify({state:get(),count:$('simple-site-count')?.value,regions:activeRegions().map(owner=>{const {rootQuery,leafQuery,composing,editing,selection}=owner.inspect();return {rootQuery,leafQuery,composing,editing,selection};})});}
 function dateEditing(){return dateDirty||date?.inspect().valid===false;}
 function q4Intent(){return JSON.stringify({state:get(),parts:date?.parts(),dirty:dateDirty,numeric:date?.inspect()});}
 function q3InputValid(){return !mounted||countValid()&&activeRegions().every(owner=>{const view=owner.inspect();return !view.editing&&!view.composing;});}
 function revealRegions(announce=true){
  const missing=activeRegions().map(owner=>owner.reveal()).find(Boolean);
  if(missing&&announce){
   bridge.error('err-q3',regionError);
   for(const input of $('q3-sites').querySelectorAll('[data-region-query][aria-invalid=true]'))input.setAttribute('aria-describedby','err-q3');
  }
  return missing;
 }
 function focusQ3(){
  const count=$('simple-site-count');
  if(!countValid()){count.focus();return;}
  const target=revealRegions()||count;
  target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function closeRegions(){for(const owner of regionOwners.values())owner.close();}
 function selectionText(selection){return selection.rootCode===selection.leafCode?selection.rootLabel:selection.rootLabel+' '+selection.leafLabel;}
 function regionOwner(host,key,label,value,raw){
  let controller=regionOwners.get(key);
  if(!controller){
   const bound=bindSimpleRegion(host,{idPrefix:host.dataset.simpleSiteRegionHost?'simple-site-'+host.dataset.simpleSiteRegionHost:'simple-region',label,value,legacyText:raw,onSelect:selection=>{
    const next=structuredClone(get());if(key==='shared'){next.sharedRegionSelection=selection;next.sharedRegion=selectionText(selection);
     if(next.regionsDiffer&&next.sites[0]){
      next.sites[0].region=next.sharedRegion;next.sites[0].regionSelection=selection;
     }}else{const row=next.sites.find(site=>site.id===key);if(!row)return;row.regionSelection=selection;row.region=selectionText(selection);}write(next);notify();
   },onDraftChange(){
     if($('err-q3').textContent===regionError&&q3InputValid()&&inspectSimpleQuote(bridge.getState()).stages.q3.ready)bridge.error('err-q3','');
     notify();
    }});controller={...bound,host};regionOwners.set(key,controller);
  }else {controller.setLabel(label);controller.setValue(value,{legacyText:raw,force:forceSync});}
  return controller;
 }
 function renderRegions(value){
  const shared=$('simple-shared-region-host');
  const first=value.regionsDiffer?value.sites[0]:null,others=value.sites.slice(1);
  if(first)shared.dataset.simpleSiteRegionHost=first.id;else delete shared.dataset.simpleSiteRegionHost;
  const label=bridge.businessName?.(first?.id||(value.sites.length===1?value.sites[0].id:''))||'사업장 1';
  regionOwner(shared,'shared',label,first?first.regionSelection:value.sharedRegionSelection,first?first.region:value.sharedRegion);
  const sites=$('simple-site-regions');sites.hidden=!value.regionsDiffer||!others.length;const ids=new Set(others.map(site=>site.id));
  for(const [key,owner]of regionOwners)if(key!=='shared'&&!ids.has(key)){owner.destroy();owner.host.remove();regionOwners.delete(key);}
  others.forEach((site,index)=>{
   let host=regionOwners.get(site.id)?.host;if(!host){host=document.createElement('div');host.dataset.simpleSiteRegionHost=site.id;sites.append(host);}if(sites.children[index]!==host)sites.insertBefore(host,sites.children[index]||null);
   regionOwner(host,site.id,bridge.businessName?.(site.id)||'사업장 '+(index+2),site.regionSelection,site.region);
  });
 }
 function paintOrder(){
  const value=get();period(value.flexBasis,value.orderKind);paintOrderFeedback(!$('err-q4').hidden);
 }
 function paintOrderFeedback(show){
  if(!mounted)return;
  const value=get();
  for(const [id,missing] of [['simple-order-kinds',!value.orderKind],['simple-flex-basis',value.orderKind==='FLEX'&&!value.flexBasis]]){
   const field=$(id).querySelector('[role=listbox]');
   if(!field)continue;
   field.setAttribute('aria-invalid',String(!!show&&missing));
   if(show&&missing)field.setAttribute('aria-describedby','err-q4');else field.removeAttribute('aria-describedby');
  }
 }
 function disposeDate(){for(const [node,type,listener]of dateListeners)node.removeEventListener(type,listener);dateListeners=[];date?.destroy();date=null;}
 function renderDate(){
  const mode=get().orderKind==='ONCE'?'ONCE':'FIXED';
  if(date&&dateMode===mode){if(!dateDirty&&date.value!==get().preferredDate){date.sync(get().preferredDate);dateLocalValue=date.value;dateBaselineParts=JSON.stringify(date.parts());}return;}
  const raw=date?.parts(),dirty=dateDirty,local=dateDirty?dateLocalValue:get().preferredDate,baseline=dateBaselineParts;disposeDate();dateMode=mode;
  $('simple-date-slot').innerHTML=dateFieldMarkup({id:'simple-preferred-date',label:'납품 희망 시기',required:false,value:local});
  const root=$('simple-preferred-date');date=bindDateField(root,{getDate:()=>get().preferredDate,getParts:raw?()=>raw:null,policyOptions:dateModeOptions(mode).policyOptions,onChange:(value,result)=>{
   dateLocalValue=value||'';if(value&&get().orderKind)bridge.error('err-q4','');if(result?.source==='calendar'){date.setError('');dateDirty=false;dateBaselineParts=JSON.stringify(date.parts());bridge.error('simple-order-error','');write({...get(),preferredDate:dateLocalValue});}
   else dateDirty=JSON.stringify(date.parts())!==dateBaselineParts;
   notify();
  }});
  dateLocalValue=date.value;dateBaselineParts=raw&&dirty?baseline:JSON.stringify(date.parts());dateDirty=dirty;
  const on=(type,listener)=>{root.addEventListener(type,listener);dateListeners.push([root,type,listener]);};
  on('input',event=>{if(event.target.matches('[data-order-date-part]')){dateDirty=JSON.stringify(date.parts())!==dateBaselineParts;notify();}});
  on('numericstatechange',()=>{dateDirty=JSON.stringify(date.parts())!==dateBaselineParts;notify();});
  // Date owner handles normalization first. Its Enter stopPropagation does not
  // prevent this same-root listener; calendar opening is never a save boundary.
  on('keydown',event=>{if(event.key==='Enter'&&event.target.matches('[data-order-date-part]')&&!event.isComposing&&event.keyCode!==229)void finishDate();});
  on('focusout',event=>{if(!event.target.matches('[data-order-date-part]')||root.contains(event.relatedTarget)||event.relatedTarget?.id==='simple-date-clear'||event.relatedTarget?.closest?.('#order-common-calendar')||$('order-common-calendar')?.open)return;void finishDate();});
 }
 async function finishDate(){
  if(!date||dateFinalizing)return {ok:!dateEditing()};dateFinalizing=true;
  try{
   const result=date.commit(),parts=date.parts(),changed=JSON.stringify(parts)!==dateBaselineParts,value=date.value;
   if(bridge.clearByDay&&get().preferredDate&&changed&&!parts.day&&parts.year&&parts.month&&date.inspect().valid){
    date.sync('');date.setError('');dateLocalValue='';dateBaselineParts=JSON.stringify(date.parts());dateDirty=false;
    const saved=write({...get(),preferredDate:''});notify();return await saved;
   }
   const incomplete=!value&&changed,invalid=!date.inspect().valid||result?.status==='invalid'||result?.status==='editing'||incomplete||value&&!date.repaint()?.selectable;
   if(invalid){dateDirty=changed;date.setError('날짜를 확인해 주세요.');notify();return {ok:false,status:'INVALID_DATE'};}
   if(!changed&&value===get().preferredDate){dateDirty=false;notify();return {ok:true,status:'UNCHANGED'};}
   dateLocalValue=value;dateBaselineParts=JSON.stringify(parts);dateDirty=false;date.setError('');bridge.error('simple-order-error','');notify();return await write({...get(),preferredDate:value});
  }finally{dateFinalizing=false;}
 }
 function focusDraft(){const field=$('simple-preferred-date');const inputs=[...field?.querySelectorAll('[data-order-date-part]')||[]];(inputs.find(input=>!input.value)||inputs.at(-1))?.focus({preventScroll:true});}
 function resetLocal(){localGeneration++;countDraft=false;closeRegions();for(const owner of regionOwners.values())owner.destroy();regionOwners.clear();$('simple-site-regions')?.replaceChildren();disposeDate();dateMode=null;dateDirty=false;dateBaselineParts=null;dateLocalValue='';forceSync=true;}
 function render(){mount();const value=get();if(forceSync||!countDraft&&document.activeElement!==$('simple-site-count'))numeric.replace($('simple-site-count'),value.siteCount);$('simple-regions-differ').checked=value.regionsDiffer;renderRegions(value);paintOrder();renderDate();refreshDateClear();forceSync=false;}
 return Object.freeze({
  destroy(){$('simple-site-count')?.removeEventListener('blur',onCountBlur);period?.destroy();resetLocal();numeric?.destroy();},
  refreshLabels(){if(mounted)renderRegions(get());},
  showDateError(){date?.setError('날짜를 확인해 주세요.');},
  render,resetLocal,paintOrderFeedback,focusDraft,focusQ3,revealRegions,finishOrder,hasDraft:dateEditing,inspect:()=>({draft:dateEditing()?{preferredDate:dateLocalValue,parts:date?.parts()}:null,dateParts:date?.parts()??null,q3InputValid:q3InputValid(),regions:activeRegions().map(owner=>owner.inspect()),state:structuredClone(get()),authStatus:'UNAVAILABLE',lastHandoff:null}),resumeAuth:()=>({ok:false,status:'UNAVAILABLE'})});
}
