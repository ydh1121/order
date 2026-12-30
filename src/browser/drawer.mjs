import {passRows as researchPassRows} from '../../web/passes.mjs';
import {mountConsultationCalendar} from './consultation-calendar.mjs';

/** Mount the existing consultation sheet over the real application parent.
 * Its released controller still owns loading, selection, time wheels and submit.
 * Only the duplicated example background is removed at this composition seam. */
export function mountResearchDrawer({container,scene,module,api,signal,onClose}){
  const document=container.ownerDocument,window=document.defaultView;
  if(module?.id!=='drawer'||typeof module.mount!=='function')throw Error('CONSULTATION_MODULE_MISSING');
  const selectionEntry=scene.state==='closed';
  const root=document.createElement('div');root.className='ds research-drawer';root.dataset.researchDrawer='';
  root.innerHTML=scene.html;
  const sheet=root.querySelector('.functional-drawer'),background=root.querySelector('.drawer-scene>.page');
  if(!sheet||!background)throw Error('CONSULTATION_MARKUP_CHANGED');
  const choices=background.querySelector('.consult-tickets'),message=background.querySelector('.consult-selection-message'),trigger=background.querySelector('[data-action="open-drawer"]');
  if(!choices||!message||!trigger)throw Error('CONSULTATION_SELECTION_CHANGED');
  const selection=document.createElement('section');selection.className='research-consult-selection';selection.setAttribute('aria-label','상담할 견적');
  selection.append(choices,message);
  if(selectionEntry){
    // A closed consultation route still owns its selection and opener. Keep
    // them in the real parent page while the same original sheet opens/closes.
    root.dataset.researchConsultEntry='';root.style.position='relative';root.style.inset='auto';root.style.pointerEvents='auto';
    selection.style.padding='24px 26px';selection.append(trigger);background.replaceWith(selection);
  }else{
    // Connected setup replaces the nested authored completion example. Keep
    // the selection owner on the sheet so its asynchronous load can finish.
    sheet.querySelector(':scope > h1,:scope > h2')?.after(selection);if(!sheet.contains(selection))sheet.append(selection);
    trigger.hidden=true;root.append(trigger);background.remove();
  }
  for(const el of root.querySelectorAll('#order-single')){el.removeAttribute('id');if(selectionEntry)el.style.minHeight='0';}
  for(const text of scene.styles||[]){const style=document.createElement('style');style.textContent=text;root.prepend(style);}
  const local=new window.AbortController();let closed=false,disposeShared,disposeModule,polish;
  // Archive-specific calendar overrides still belong to historical screens.
  for(const style of root.querySelectorAll('style')){
    const surface=api.calendarSource&&style.parentNode===root&&scene.styles?.includes(style.textContent);
    const rules=surface?style.textContent:style.textContent.replaceAll('.consult-date-dialog','.consult-date-dialog:not([data-order-calendar])');
    // The pass dialog belongs directly to the .ds scope root in the buyer frame.
    const scoped=api.calendarSource?rules.replace(/\.ds(?=[\s{])/g,':is(:scope,.ds)'):rules;
    style.textContent=api.calendarSource&&!surface?'@scope (.research-drawer){'+scoped+'}':scoped;
  }
  mountConsultationCalendar(root,local.signal,api.reduced,api.calendarSource);
  const dispose=()=>{if(closed)return;closed=true;local.abort();signal?.removeEventListener('abort',dispose);polish?.();disposeModule?.();disposeShared?.();window.ORDER_PRODUCT_UI?.dispose?.(root);root.remove();};
  if(signal?.aborted){dispose();return dispose;}
  signal?.addEventListener('abort',dispose,{once:true});
  const parent=selectionEntry?container.querySelector('#order-app-page'):null;
  if(parent)parent.prepend(root);else container.append(root);
  const reviewPass=selectionEntry&&api.reviewScenario&&api.adapter?.fixture?.useConsultationPass?module.reviewConsultationPass:null;
  if(reviewPass)api.adapter.fixture.useConsultationPass(reviewPass,local.signal);
  let targets=[];
  const contract=api.adapter?.consultation,consultation=contract?{...contract,async load(options){
    const [data,workspace]=await Promise.all([contract.load(options),typeof api.adapter.roleRequest==='function'?api.adapter.roleRequest('/workspace',null,options?.signal):Promise.resolve({})]);
    const passes=researchPassRows({},workspace);
    targets=(data.targets||[]).map(target=>{const quote=workspace.quotes?.find(quote=>quote.id===target.id),business=workspace.businesses?.find(business=>business.org_id===target.orgId&&business.site_id===target.siteId);
      const pass=reviewPass&&quote?.reviewPassId===reviewPass.id?reviewPass:passes.find(pass=>pass.quoteId===target.id)||researchPassRows({},{quotes:[{id:target.id,productName:target.label,businessName:target.label,lines:target.lines,expires_at:target.expiresAt}]})[0];
      const detail=pass.lines.length>1?pass.lines.map(line=>line[0]).join(' · ')+' · 복합 주문':target.detail;
      return {...target,detail,lines:quote?.lines||target.lines||[],date:quote?.issued_at||quote?.serviceDate||'',businessName:business?.businessName||target.label,pass};});return {...data,targets};
  }}:contract;
  const mountedApi={...api,screen:'drawer',consultation,signal:local.signal,
    mountConsultation,renderBooking:()=>module.render('booking'),
    select(screen,state,options){
      if(screen==='drawer'&&state==='closed'){
        // The released connected controller owns closing, focus restoration
        // and retained edits in the selection flow. Do not dispose its DOM.
        if(selectionEntry)return;
        if(onClose)return onClose();
      }
      return api.select(screen,state,options);
    }};
  // A selected QA example can show the receipt without issuing a booking.
  // In the actual form, only the existing successful request owns this state.
  const receiptExample=scene.state==='done'&&Boolean(api.reviewScenario&&api.adapter?.fixture);
  try{disposeShared=window.QAUI?.sharedMount?.(root,mountedApi);disposeModule=window.ORDER_PRODUCT_UI?.mount(module,root,scene.state,mountedApi)||module.mount(root,scene.state,mountedApi);polish=polishConsultation(root,()=>targets,local.signal,module.renderPassDetail,api.reduced,receiptExample);}
  catch(error){dispose();throw error;}
  // The shared drag handler cancels the synthetic click after a pull. The
  // consultation module also delegates every close action on the parent.
  // A long touch can omit that click entirely, so only consume a cancellation
  // from this drag. A subsequent tap or keyboard click must still close.
  const grip=sheet.querySelector('.drawer-handle');
  let startY=null,pulled=false;
  grip?.addEventListener('pointerdown',e=>{
    if(e.isPrimary&&e.button===0){startY=e.clientY;pulled=false;}
  },{signal:local.signal});
  grip?.addEventListener('pointerup',e=>{
    if(e.isPrimary&&startY!==null){pulled=Math.abs(e.clientY-startY)>=4;startY=null;}
  },{signal:local.signal});
  grip?.addEventListener('click',e=>{
    if(pulled&&e.detail>0&&e.defaultPrevented)e.stopPropagation();
    pulled=false;
  },{signal:local.signal});
  return dispose;
}

/** The original checkbox, memo and booking form never move. Only the existing
 * canonical detail moves into a top-layer dialog and returns to its own card. */
export function mountConsultationPassDetail(root,{signal,reduced=()=>false}={}){
  const document=root.ownerDocument,window=document.defaultView,controller=new window.AbortController();
  const dialog=document.createElement('dialog');dialog.className='consult-pass-dialog';dialog.setAttribute('aria-label','오더 패스 상세');
  const close=document.createElement('button');close.type='button';close.className='btn secondary consult-pass-close';close.textContent='패스 상세 닫기';
  const host=document.createElement('div');host.className='consult-pass-stage';dialog.append(host,close);root.append(dialog);
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');let active=null,revision=0,destroyed=false;
  const transform=(from,to)=>'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')';
  const canMove=(from,to)=>!reduced()&&!media?.matches&&from.width>0&&from.height>0&&to.width>0&&to.height>0;
  function cancelMotion(){revision++;active?.animation?.cancel();if(active)active.animation=null;}
  function finish(focus=true){
    if(!active)return;cancelMotion();const item=active;active=null;
    item.detail.hidden=true;item.card.append(item.detail);item.card.style.visibility=item.visibility;
    item.opener.setAttribute('aria-expanded','false');delete dialog.dataset.motion;
    if(dialog.open)dialog.close();
    if(focus&&item.opener.isConnected)item.opener.focus({preventScroll:true});
  }
  function run(item,frames,closing){
    const version=revision;dialog.dataset.motion=closing?'closing':'opening';
    item.animation=item.ticket.animate(frames,{duration:closing?280:380,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
    item.animation.finished.then(()=>{
      if(active!==item||revision!==version||destroyed)return;
      item.animation.cancel();item.animation=null;
      if(closing)finish();else dialog.dataset.motion='open';
    },()=>{});
  }
  function hide(){
    if(!active||dialog.dataset.motion==='closing')return;
    const item=active,painted=item.ticket.getBoundingClientRect();cancelMotion();
    dialog.dataset.motion='closing';
    const base=item.ticket.getBoundingClientRect(),target=item.card.getBoundingClientRect();
    if(!item.ticket.animate||!canMove(painted,target)||!base.width||!base.height){finish();return;}
    run(item,[{transform:transform(painted,base),opacity:1},{transform:transform(target,base),opacity:.65}],true);
  }
  function show(opener){
    if(destroyed)return;
    const card=opener.closest('.consult-ticket'),detail=card?.querySelector('.consult-ticket-detail'),ticket=detail?.querySelector('.ticket-detail');
    if(!card||!detail||!ticket)return;
    finish(false);const from=card.getBoundingClientRect(),item={card,detail,ticket,opener,visibility:card.style.visibility,animation:null};
    active=item;detail.hidden=false;host.append(detail);opener.setAttribute('aria-expanded','true');opener.setAttribute('aria-haspopup','dialog');
    // Measure the same overflow/layout state that owns the FLIP frames.
    // Changing it after measuring can change the ticket's available width.
    dialog.dataset.motion='opening';
    dialog.showModal();close.focus({preventScroll:true});
    const to=ticket.getBoundingClientRect();card.style.visibility='hidden';
    if(ticket.animate&&canMove(from,to))run(item,[{transform:transform(from,to),opacity:.65},{transform:'none',opacity:1}],false);
    else dialog.dataset.motion='open';
  }
  root.addEventListener('click',event=>{
    const opener=event.target.closest('[data-action="consult-ticket-detail"]');if(!opener)return;
    event.preventDefault();event.stopImmediatePropagation();show(opener);
  },{capture:true,signal:controller.signal});
  close.addEventListener('click',hide,{signal:controller.signal});
  dialog.addEventListener('cancel',event=>{event.preventDefault();event.stopPropagation();hide();},{signal:controller.signal});
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();hide();}},{signal:controller.signal});
  dialog.addEventListener('click',event=>{if(event.target===dialog)hide();},{signal:controller.signal});
  dialog.addEventListener('close',()=>{if(active&&!dialog.open)finish();},{signal:controller.signal});
  window.addEventListener('resize',()=>finish(),{signal:controller.signal});
  const motionChange=()=>{if(!active||!media?.matches)return;if(dialog.dataset.motion==='closing')finish();else{cancelMotion();dialog.dataset.motion='open';}};
  media?.addEventListener?.('change',motionChange);
  function destroy(){if(destroyed)return;destroyed=true;finish(false);controller.abort();media?.removeEventListener?.('change',motionChange);signal?.removeEventListener('abort',destroy);dialog.remove();}
  signal?.addEventListener('abort',destroy,{once:true});if(signal?.aborted)destroy();
  return {destroy,close:hide};
}

function polishConsultation(root,readTargets,signal,renderPassDetail,reduced,receiptExample){
  const document=root.ownerDocument,window=document.defaultView,el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
  if(typeof renderPassDetail!=='function')throw Error('CONSULTATION_PASS_RENDERER_MISSING');
  const style=el('style');style.textContent=`.research-drawer .research-consult-selection>.consult-tickets{display:flex;flex-wrap:nowrap;gap:14px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;align-items:flex-start;padding:5px 3px 16px}.research-drawer[data-research-consult-entry] .research-consult-selection>.consult-tickets{max-height:none}.research-drawer .consult-tickets>.consult-ticket{flex:0 0 min(290px,82vw);border-radius:20px;border:1px solid #d9e1ec;padding:18px;background:#fff;scroll-snap-align:start;transition:background 200ms,border-color 200ms}.research-drawer .consult-ticket:has(input:checked){background:#edf3ff;border-color:#627fd5}.research-drawer .consult-ticket label{display:flex;gap:10px;align-items:flex-start}.research-drawer .consult-ticket label span{display:grid;gap:8px}.research-drawer .consult-ticket input{accent-color:#4969b4;flex:none}.research-drawer .consult-pass-dialog{position:fixed;inset:0;width:min(440px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 40px);height:max-content;margin:auto;padding:0;border:0;background:transparent;color:inherit;overflow:visible;pointer-events:auto}.research-drawer .consult-pass-dialog::backdrop{background:rgba(24,34,49,.34);backdrop-filter:blur(3px)}.research-drawer .consult-pass-stage{max-height:calc(100dvh - 112px);overflow:auto;overscroll-behavior:contain}.research-drawer .consult-pass-dialog:is([data-motion=opening],[data-motion=closing]) .consult-pass-stage{overflow:visible}.research-drawer .consult-pass-dialog .consult-ticket-detail:not([hidden]){animation:none;transform:none;margin:0;padding:0;border:0}.research-drawer .consult-pass-dialog .ticket-detail{width:100%;box-sizing:border-box;transform-origin:0 0;transition:none}.research-drawer .consult-pass-close{display:block;margin:14px auto 0;min-height:44px;background:#fff}.research-drawer .consult-complete{text-align:center;display:grid;justify-items:center;gap:14px;padding:40px 20px}.research-drawer .consult-complete p{margin:0;line-height:1.6}.research-drawer .consult-complete svg{width:64px;height:64px;color:#23875a}.research-drawer .drawer-close{display:none}@media(prefers-reduced-motion:reduce){.research-drawer .consult-ticket{transition:none}}`;
  // The info panel borrows the booking button without its original field styles.
  style.textContent+=consultationSheetCss+`
.research-drawer .consult-topics + button.booking-day{width:100%;border:0;text-align:left;color:inherit;cursor:pointer;margin-top:16px}`;
  root.prepend(style);
  const detailViewer=mountConsultationPassDetail(root,{signal,reduced});
  function update(){
    for(const input of root.querySelectorAll('[name="consult-pass"]')){
      const card=input.closest('.consult-ticket'),target=readTargets().find(target=>target.id===input.dataset.id);if(!card||!target||card.dataset.researchDetailed)continue;
      card.dataset.researchDetailed='true';const strong=card.querySelector('label strong');if(strong)strong.textContent=target.businessName;
      const detail=el('section',undefined,'consult-ticket-detail');detail.hidden=true;detail.innerHTML=renderPassDetail(target.pass);
      const button=el('button','패스 상세','btn text');button.type='button';button.dataset.action='consult-ticket-detail';button.setAttribute('aria-expanded','false');card.append(button,detail);
    }
    const saved=root.querySelector('[data-request-saved="true"]'),sheet=root.querySelector('.functional-drawer');if((saved||receiptExample)&&!sheet.querySelector('.consult-complete')){
      const notice=sheet.querySelector('.consult-request-message'),receipt=el('section',undefined,'consult-complete');
      if(receiptExample)receipt.setAttribute('aria-label','예약 완료 예시');
      for(const child of sheet.children)if(!child.matches('.drawer-handle')&&(child!==notice||receiptExample))child.hidden=true;
      const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');mark.setAttribute('viewBox','0 0 24 24');mark.setAttribute('fill','none');mark.setAttribute('stroke','currentColor');mark.setAttribute('stroke-width','1.8');mark.setAttribute('aria-hidden','true');mark.innerHTML='<circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/>';
      if(receiptExample)receipt.append(mark,el('span','예약 접수 예시 · 시간 확정 전','small muted'),el('h2','상담을 예약했어요'),el('p','예약시간 확정 후 담당자가 연락드릴 예정이에요'));
      else{
        const message=notice||el('p'),link=message.querySelector('a');
        message.textContent='상담 시간이 확정되면 담당자가 연락드려요.';
        receipt.append(mark,el('h2','상담을 요청했어요'),message);
        if(link)receipt.append(link);
      }
      sheet.append(receipt);
    }
  }
  const observer=new window.MutationObserver(update);observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-request-saved']});update();const dispose=()=>{observer.disconnect();detailViewer.destroy();};signal.addEventListener('abort',dispose,{once:true});return dispose;
}

// The research owner supplies the booking contract. The isolated buyer supplies
// the same form and read-only targets, never a submission transport.
export function mountConsultation(root,s,api){
  const document=root.ownerDocument,w=document.defaultView;
  const c=new w.AbortController(),signal=c.signal,common=w.ORDER_COMMON_MOTION||(api.bindWheel&&consultationMotion(w,api.bindWheel)),connected=api.mode==='product'||typeof api.consultation?.load==='function';
  const sheet=root.querySelector('.functional-drawer'),handle=root.querySelector('.drawer-handle'),trigger=root.querySelector('[data-action="open-drawer"]'),dim=root.querySelector('.drawer-dim');
  let hour=11,minute=0,pending=false,loaded=!connected,available=[],wheels=[],panel;
  let notice=sheet.querySelector('.consult-request-message');
  if(!notice){notice=document.createElement('p');notice.className='consult-request-message';notice.setAttribute('role','status');sheet.append(notice);}
  const say=text=>{notice.textContent=text;};
  function topics(){
    if(sheet.querySelector('.consult-topics'))return;
    const fields=document.createElement('div');fields.className='consult-fields';
    fields.innerHTML='<fieldset class="consult-topics"><legend>상담 항목</legend>'+['납품 조건','상품 문의','견적 문의'].map(t=>'<label><input type="checkbox" name="topic"> '+t+'</label>').join('')+'</fieldset><label class="consult-memo">요청 사항<textarea rows="3" maxlength="300"></textarea></label>';
    const heading=sheet.querySelector('h1,h2');if(heading)heading.after(fields);else sheet.append(fields);
  }
  function booking(){
    if(!sheet.querySelector('.wheel-picker')){
      const template=document.createElement('template');template.innerHTML=api.renderBooking();
      for(const part of template.content.querySelectorAll('.functional-drawer>.booking-day,.functional-drawer>.wheel-picker,.functional-drawer>.selected-time,.functional-drawer>[data-action="request-booking"]'))if(!part.matches('.booking-day')||!sheet.querySelector('[data-action=choose-consult-date]'))sheet.insertBefore(part,notice);
    }
    if(connected&&!sheet.querySelector('input[name="desiredDate"],[data-action="choose-consult-date"]')){
      const existing=sheet.querySelector('.booking-day');if(existing)existing.remove();
      const label=document.createElement('label');label.className='consult-date-field';label.textContent='희망 상담일';const date=document.createElement('input');date.type='date';date.name='desiredDate';date.required=true;
      const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));date.min=[parts.year,parts.month,parts.day].join('-');label.append(date);sheet.querySelector('.wheel-picker').before(label);
    }
    sheet.querySelector('[data-action="show-wheel"]')?.remove();mountWheels();
    const submit=sheet.querySelector('[data-action="request-booking"]');
    if(submit&&api.consultation?.readOnly)submit.disabled=true;
  }
  function label(){
    const buttons=root.querySelectorAll('[data-minute]');for(const b of buttons)b.disabled=hour===18&&Number(b.dataset.minute)>0;
    if(hour===18&&minute!==0)minute=0;
    const minutes=wheels.find(item=>item.part==='minute');minutes?.control.refresh();minutes?.control.set(minute);
    const text=root.querySelector('.selected-time');if(text)text.textContent=`${hour<12?'오전':'오후'} ${hour%12||12}시 ${String(minute).padStart(2,'0')}분`;
  }
  function mountWheels(){
    for(const col of sheet.querySelectorAll('.wheel-column')){
      if(col.dataset.consultWheel)continue;col.dataset.consultWheel='true';
      const part=col.querySelector('[data-hour]')?'hour':'minute';
      if(common){const control=common.wheel(col,{value:part==='hour'?hour:minute,signal,onChange:value=>{if(part==='hour')hour=Number(value);else minute=Number(value);label();}});wheels.push({part,control});}
      else {col.tabIndex=0;col.addEventListener('click',e=>{const button=e.target.closest('[role=option]');if(!button||button.disabled)return;for(const item of col.querySelectorAll('[role=option]'))item.setAttribute('aria-selected',String(item===button));if(part==='hour')hour=Number(button.dataset.hour);else minute=Number(button.dataset.minute);label();},{signal});}
    }
  }
  if(connected){sheet.querySelector('.empty')?.remove();const sampleLabel=root.querySelector('.nav-sample');if(sampleLabel){if(api.adapter?.fixture)sampleLabel.textContent='검토용 견적·상담 데이터';else sampleLabel.remove();}topics();booking();}
  else mountWheels();
  if(api.paintChoice)for(const input of sheet.querySelectorAll('input[name=topic]'))api.paintChoice(input);
  if(common)panel=common.bottomPanel(sheet,{trigger,handle,signal,dim,open:s!=='closed',onClose:()=>api.select('drawer','closed')});
  async function load(){
    if(!connected)return;
    const area=root.querySelector('.consult-tickets');area.replaceChildren();trigger.disabled=true;
    say('상담할 견적을 불러오는 중입니다.');
    try{
      if(typeof api.consultation?.load!=='function')throw new Error('CONSULTATION_NOT_CONNECTED');
      const response=await api.consultation.load({signal});if(signal.aborted)return;
      available=(response.targets||[]).filter(target=>!target.expiresAt||Date.parse(target.expiresAt)>Date.now());
      for(const target of available){
        const line=document.createElement('article');line.className='consult-ticket';const choice=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.name='consult-pass';input.dataset.id=target.id;
        const text=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('small');name.textContent=target.label;detail.textContent=target.detail||'';text.append(name,detail);choice.append(input,text);api.paintChoice?.(input);line.append(choice);area.append(line);
      }
      if(!available.length){const empty=document.createElement('p');empty.textContent='연결할 발급 견적 없이 일반 상담을 요청할 수 있습니다.';area.append(empty);}
      loaded=true;trigger.disabled=false;say('');
    }catch(error){if(error.name==='AbortError')return;loaded=false;trigger.disabled=false;say('상담 정보를 불러오지 못했습니다. 다시 시도해 주세요.');const retry=document.createElement('button');retry.type='button';retry.textContent='상담 정보 다시 불러오기';retry.onclick=load;area.append(retry);}
  }
  load();
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action;
    if(a==='consult-ticket-detail'){const line=b.closest('.consult-ticket'),detail=line.querySelector('.consult-ticket-detail');detail.hidden=!detail.hidden;b.setAttribute('aria-expanded',String(!detail.hidden));}
    if(a==='open-drawer'){
      if(connected){if(!loaded){await load();return;}if(available.length&&!root.querySelector('[name="consult-pass"]:checked')){root.querySelector('.consult-selection-message').textContent='상담할 견적을 선택해 주세요.';root.querySelector('[name="consult-pass"]')?.focus();return;}panel?.set(true);}
      else api.select('drawer','info');
    }
    if(a==='show-wheel'){if(connected)booking();else api.select('drawer','booking');}
    if(a==='close-drawer'){if(panel)panel.set(false);else api.select('drawer','closed');}
    if(a!=='request-booking'||pending||api.consultation?.readOnly)return;
    if(!connected&&!api.consultation?.request){api.demoSuccess?.(b,()=>api.select('drawer','done'));return;}
    if(!loaded){say('상담할 견적 정보를 먼저 불러와 주세요.');return;}
    const desiredDate=sheet.querySelector('[name="desiredDate"]')?.value||root.querySelector('[data-action="choose-consult-date"] strong')?.textContent;
    const dateInput=sheet.querySelector('[name="desiredDate"]');if(dateInput&&!dateInput.reportValidity())return;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(desiredDate||'')){say('희망 상담일을 선택해 주세요.');root.querySelector('[data-action="choose-consult-date"]')?.focus();return;}
    const hourControl=wheels.find(item=>item.part==='hour')?.control;
    const minuteControl=wheels.find(item=>item.part==='minute')?.control;
    if(hourControl&&minuteControl){
      hour=Number(hourControl.value());minute=Number(minuteControl.value());
      hourControl.set(hour);label();
    }
    const payload={targets:[...root.querySelectorAll('[name="consult-pass"]:checked')].map(input=>input.dataset.id),subject:[...sheet.querySelectorAll('[name="topic"]:checked')].map(input=>input.parentElement.textContent.trim()).join(', ')||'견적 문의',memo:sheet.querySelector('.consult-memo textarea')?.value||'',desiredDate,desiredTime:String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')};
    if(available.length&&!payload.targets.length){say('상담할 견적을 선택해 주세요.');return;}
    const locked=[...sheet.querySelectorAll('input,textarea,button,select')].map(el=>[el,el.disabled]),wheelArea=sheet.querySelector('.wheel-picker'),priorInert=wheelArea?.inert;
    pending=true;for(const [el]of locked)el.disabled=true;if(wheelArea)wheelArea.inert=true;b.setAttribute('aria-busy','true');say('상담 요청을 저장하는 중입니다.');
    try{
      if(typeof api.consultation?.request!=='function')throw new Error('CONSULTATION_NOT_CONNECTED');
      const task=()=>api.consultation.request(payload,{signal});const response=api.motion?.run?await api.motion.run(b,task):await task();
      if(signal.aborted)return;if(response?.ok===false)throw new Error(response.error||'CONSULTATION_FAILED');
      say('상담 요청을 접수했습니다. 담당자 확인 후 안내됩니다.');b.textContent='상담 요청 접수됨';b.dataset.requestSaved='true';
      const caseId=response?.case?.id||response?.caseId;if(caseId){const link=document.createElement('a');link.textContent='접수한 상담 보기';link.href='/ia?view=roles-r3&menu=consult&case='+encodeURIComponent(caseId);notice.append(document.createTextNode(' '),link);}
    }catch(error){if(error.name==='AbortError')return;say(['AMBIGUOUS_BUSINESS_SCOPE','CONSULTATION_SCOPE_MISMATCH','BUSINESS_SELECTION_REQUIRED'].includes(error.message)?'같은 사업장의 견적만 선택해 주세요. 여러 사업장 상담은 나누어 요청해 주세요.':'상담 요청을 저장하지 못했습니다. 입력은 유지되어 있습니다. 다시 시도해 주세요.');}
    finally{pending=false;b.removeAttribute('aria-busy');if(!signal.aborted){for(const [el,disabled]of locked)el.disabled=disabled;if(wheelArea)wheelArea.inert=priorInert;if(b.dataset.requestSaved)b.disabled=true;
      else if(sheet.dataset.open==='true'){
        notice.tabIndex=-1;notice.focus({preventScroll:true});notice.scrollIntoView?.({block:'nearest'});
      }}}
  },{signal});
  return()=>c.abort();
}

export const consultationSheetCss=`
/* The shared wheel uses 44px rows. Put the selected hour, minute and
   highlight on the same center line within the booking sheet. */
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .wheel-picker{margin:8px 0 0;height:144px}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .wheel-column.r3-wheel{height:100%!important;min-height:0}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .wheel-highlight{top:calc(50% - 22px)}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-topics{
 display:flex;align-items:center;flex-wrap:wrap;gap:8px;border:0;margin:0;padding:0
}
:is(#order-single,body[data-member-tools]) .research-drawer .consult-topics legend{font-size:15px;font-weight:650;margin-bottom:8px}
:is(#order-single,body[data-member-tools]) .research-drawer .consult-topics label.order-choice-row{
 display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:8px;min-height:44px;
 flex:1 1 auto;box-sizing:border-box;margin:0;font-size:14px;line-height:20px;white-space:nowrap;
 border-radius:12px;border:1px solid #e2e8ef;background:white
}
:is(#order-single,body[data-member-tools]) .research-drawer .consult-topics label:has(input:checked){color:#2854d8;background:#f1f5ff;border-color:#315de6}
:is(#order-single,body[data-member-tools]) .research-drawer .consult-topics label i{flex:none;width:18px;height:18px}
:is(#order-single,body[data-member-tools]) .research-drawer .consult-memo{margin-top:16px;font-weight:650;font-size:15px}
:is(#order-single,body[data-member-tools]) .research-drawer .consult-memo textarea{font-size:16px;min-height:76px;height:80px;line-height:24px;padding:12px 16px}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .research-consult-selection{margin:16px 0 0}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-ticket:only-child{flex-basis:100%}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-ticket{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-radius:16px}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-ticket>label{margin:0;flex:1;min-width:0;padding:0}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-ticket label>span{gap:4px}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-ticket .btn.text{padding:8px 4px;min-width:0;min-height:44px;flex:none;width:auto;margin:0;color:#2854d8;font-size:14px}
:is(#order-single,body[data-member-tools]) .research-drawer .functional-drawer .consult-ticket>[hidden]{display:none!important}
`;

// The isolated buyer has no global UI bootstrap. Bind the same released panel
// and backdrop to this drawer only, using the product's existing wheel control.
function consultationMotion(win,wheel){
 const doc=win.document,media=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 const reduced=()=>media?.matches===true||doc.hidden;
 const cleanups=new Set(),backdrops=new WeakMap(),liveAnimations=new Set();let serial=0;
 const uid=prefix=>'r3-'+prefix+'-'+(++serial);
 const time=(el,key,fallback)=>{const raw=win.getComputedStyle(el).getPropertyValue(key).trim(),n=parseFloat(raw);return Number.isFinite(n)?n*(raw.endsWith('ms')?1:1000):fallback;};
 const ease=(el,key,fallback='cubic-bezier(.22,1,.36,1)')=>win.getComputedStyle(el).getPropertyValue(key).trim()||fallback;
 const animation=(el,frames,options={})=>{
  if(reduced()||!el.animate)return null;
  const a=el.animate(frames,options);liveAnimations.add(a);a.finished.then(()=>liveAnimations.delete(a),()=>liveAnimations.delete(a));return a;
 };
 const finish=(a,fn)=>{if(a)a.finished.then(fn,()=>{});else fn();};
 function backdrop(dim,{signal}={}){
  if(!dim)return null;if(backdrops.has(dim))return backdrops.get(dim);
  const original=Object.fromEntries(['opacity','transition'].map(key=>[key,{value:dim.style.getPropertyValue(key),priority:dim.style.getPropertyPriority(key)}]));
  let flight=null,phase=0,closed=false;
  // The underlying opacity is the destination, so a shorter fade cannot fall
  // back to an opaque scrim while its sheet is still finishing its exit.
  dim.style.setProperty('transition','none');
  function set(next,{duration=280,easing='ease-out',immediate=false,from}={}){
   if(closed)return;
   const opacity=from??(dim.hidden?0:Number(win.getComputedStyle(dim).opacity)||0),to=next?1:0,gen=++phase;
   flight?.cancel();flight=null;dim.hidden=false;dim.style.opacity=String(to);
   flight=!immediate&&opacity!==to?animation(dim,[{opacity},{opacity:to}],{duration,easing,fill:'both'}):null;
   const active=flight;
   finish(active,()=>{if(closed||phase!==gen)return;dim.style.opacity=String(to);active?.cancel();if(flight===active)flight=null;});
  }
  function hide(){if(closed)return;++phase;dim.hidden=true;flight?.cancel();flight=null;}
  function destroy(){if(closed)return;closed=true;++phase;flight?.cancel();flight=null;for(const [key,state]of Object.entries(original))if(state.value)dim.style.setProperty(key,state.value,state.priority);else dim.style.removeProperty(key);signal?.removeEventListener('abort',destroy);backdrops.delete(dim);cleanups.delete(destroy);}
  const control={set,hide,destroy};backdrops.set(dim,control);signal?.addEventListener('abort',destroy,{once:true});cleanups.add(destroy);return control;
 }

 function bottomPanel(panel,{trigger,handle,signal,onClose,open=false,dim}={}){
  const controller=new win.AbortController();let showing=false,phase=0,flight=null,drag=null,savedOverflow,priorFocus,background=new Map(),ownsDim=!dim,suppressClick=false,ownsHandle=!handle;
  const original={role:panel.getAttribute('role'),modal:panel.getAttribute('aria-modal'),open:panel.getAttribute('data-open'),transform:panel.style.transform,inert:panel.inert};
  if(!dim){dim=doc.createElement('div');dim.className='r3-panel-dim';panel.before(dim);}else dim.classList.add('r3-panel-dim');
  const shade=backdrop(dim,{signal:controller.signal});
  panel.classList.add('r3-bottom-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');if(!panel.id)panel.id=uid('panel');
  if(trigger){trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-haspopup','dialog');}
  if(!handle){handle=doc.createElement('button');handle.type='button';handle.className='r3-panel-handle';handle.setAttribute('aria-label','패널 닫기');panel.prepend(handle);}
  const focusables=()=>[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')].filter(el=>!el.hidden&&!el.closest('[hidden],[inert]'));
  function release(){if(savedOverflow!==undefined){doc.documentElement.style.overflow=savedOverflow;savedOverflow=undefined;}for(const [el,state]of background)el.inert=state;background.clear();}
  function lock(){if(savedOverflow!==undefined)return;savedOverflow=doc.documentElement.style.overflow;doc.documentElement.style.overflow='hidden';for(let child=panel,parent=panel.parentElement;parent;child=parent,parent=parent.parentElement){for(const el of parent.children)if(el!==child&&el!==dim&&!['STYLE','SCRIPT','HEAD'].includes(el.tagName)){background.set(el,el.inert);el.inert=true;}if(parent===doc.body)break;}}
  function currentY(){const transform=win.getComputedStyle(panel).transform;try{return new win.DOMMatrixReadOnly(transform).m42;}catch{return 0;}}
  function set(next,{focus=true,notify=true,immediate=false}={}){
   const wasHidden=panel.hidden,from=wasHidden?(panel.getBoundingClientRect().height||win.innerHeight):currentY();const gen=++phase;flight?.cancel();showing=next;panel.hidden=false;
   shade.set(next,{duration:time(panel,next?'--panel-open-dur':'--panel-close-dur',next?350:230),easing:ease(panel,'--panel-slide-ease'),immediate});
   dim.classList.toggle('is-closed',!next);panel.inert=!next;trigger?.setAttribute('aria-expanded',String(next));panel.dataset.open=String(next);
   if(next){if(!priorFocus)priorFocus=doc.activeElement;lock();}
   const height=panel.getBoundingClientRect().height||win.innerHeight;panel.style.transform='none';
   flight=!immediate?animation(panel,[{transform:`translate3d(0,${from}px,0)`},{transform:`translate3d(0,${next?0:height}px,0)`}],{duration:time(panel,next?'--panel-open-dur':'--panel-close-dur',next?350:230),easing:ease(panel,'--panel-slide-ease'),fill:'both'}):null;
   if(next&&focus)(focusables().find(el=>el!==handle)||handle)?.focus({preventScroll:true});
   finish(flight,()=>{if(phase!==gen)return;flight?.cancel();flight=null;panel.style.transform='none';if(!next){panel.hidden=true;shade.hide();release();if(focus)(trigger?.isConnected?trigger:priorFocus)?.focus?.({preventScroll:true});priorFocus=null;if(notify)onClose?.();}});
  }
  const on=(el,type,fn,extra={})=>el.addEventListener(type,fn,{...extra,signal:controller.signal});
  on(dim,'click',()=>set(false));on(handle,'click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();return;}if(!drag)set(false);});
  on(panel,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();set(false);}else if(e.key==='Tab'){const items=focusables(),first=items[0],last=items.at(-1);if(e.shiftKey&&doc.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&doc.activeElement===last){e.preventDefault();first?.focus();}}});
  on(handle,'pointerdown',e=>{if(e.button!==0||e.isPrimary===false||!showing)return;const initial=currentY();flight?.cancel();panel.style.transform=`translate3d(0,${initial}px,0)`;drag={id:e.pointerId,y:e.clientY,initial,start:e.timeStamp,offset:initial};handle.setPointerCapture?.(e.pointerId);});
  on(handle,'pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const raw=drag.initial+e.clientY-drag.y;drag.moved ||= Math.abs(e.clientY-drag.y)>=4;drag.offset=Math.max(0,raw);panel.style.transform=`translate3d(0,${drag.offset}px,0)`;e.preventDefault();});
  const end=e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(!d.moved)return;suppressClick=true;if(!d.offset)return;const closing=e.type==='pointerup'&&(d.offset>panel.getBoundingClientRect().height*.35||d.offset>40&&d.offset/Math.max(1,e.timeStamp-d.start)>.6);set(!closing,{focus:closing});};on(handle,'pointerup',end);on(handle,'pointercancel',end);
  function destroy(){++phase;controller.abort();flight?.cancel();release();panel.hidden=true;panel.inert=original.inert;panel.classList.remove('r3-bottom-panel');panel.style.transform=original.transform;for(const [key,value]of [['role',original.role],['aria-modal',original.modal],['data-open',original.open]])if(value===null)panel.removeAttribute(key);else panel.setAttribute(key,value);dim.hidden=true;if(ownsDim)dim.remove();if(ownsHandle)handle.remove();cleanups.delete(destroy);}
  signal?.addEventListener('abort',destroy,{once:true});cleanups.add(destroy);panel.hidden=true;dim.hidden=true;if(open)set(true);return {set,get open(){return showing;},destroy};
 }

 return {bottomPanel,wheel:(column,options)=>wheel(column,options,{cleanups,uid})};
}
