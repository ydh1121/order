import {ordersForDelivery} from './management.mjs';
import {directionArrow} from './notification-preferences-ui.mjs';

export function isCustomerSurface({screen,state}){
  return screen==='customer-orders'&&!['list','loading'].includes(state)||screen==='order-detail'||screen==='delivery-schedule'&&state!=='detail'||
    screen==='trade-documents'&&state!=='list'||screen==='consultation'&&state!=='choose';
}
export const orderStates={AWAITING_CASH:'payment',AWAITING_CARD:'card',PAID:'confirmed',DISPATCHED:'shipping',RECEIVED:'delivered',CANCELLED:'cancelled'};
export function orderDetailRoute(item){
  const key=orderStates[item.status];
  return {screen:'order-detail',state:key==='card'?'payment':key==='cancelled'?'cancel':key||'payment'};
}
export const labels={
  payment:'입금 대기',card:'결제 대기',partial:'일부 입금',checking:'입금 확인 요청',confirmed:'입금 확인 완료',
  shipping:'배송 중',delivered:'납품 완료',cancel:'취소 요청',cancelled:'주문 취소',refunded:'환불 완료'
};
export const money=n=>Number.isSafeInteger(n)?n.toLocaleString('ko-KR')+'원':'금액 확인 중';
export const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
export const openDeliveryOrders=items=>items.filter(row=>['AWAITING_CASH','AWAITING_CARD','PAID','DISPATCHED'].includes(row.status));
export function nextDeliveryItem(open,from=today()){
  return open.flatMap(row=>(row.lines?.length?row.lines:[row]).map(line=>({
    date:line.serviceDate||row.serviceDate,product:line.productName||row.product
  }))).filter(line=>/^\d{4}-\d{2}-\d{2}$/.test(line.date)&&line.date>=from)
    .sort((a,b)=>a.date.localeCompare(b.date))[0];
}
export const dayLabel=(day,short=false)=>{
  if(!day)return '일정 미정';
  const d=new Date(day.slice(0,10)+'T00:00:00Z');
  if(!Number.isFinite(d.valueOf()))return '일정 미정';
  const month=d.getUTCMonth()+1,date=d.getUTCDate(),weekday='일월화수목금토'[d.getUTCDay()];
  return short?month+'.'+date+' '+weekday:month+'월 '+date+'일 ('+weekday+')';
};
export const icons={
  wallet:'M3 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13 M21 11h-5a2 2 0 0 0 0 4h5',
  van:'M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0M4 9h5',
  doc:'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 0v6h6M8 12h7m-7 4h5',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4m8-4v4M3 10h18M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
  check:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
  clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 6v6l4 2',
  lock:'M7 10V7a5 5 0 0 1 10 0v3m-12 0h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM12 14v3',
  copy:'M8 8h11v13H8zM4 16H3V3h11v1'
};
export function ui(doc){
  const el=(name,cls='',text)=>{
    const item=doc.createElement(name);
    if(cls)item.className=cls;
    if(text!=null)item.textContent=text;
    return item;
  };
  const icon=key=>{
    const mark=el('span','cu-icon');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
    return mark;
  };
  const btn=(text,run,kind='secondary')=>{
    const b=el('button',kind==='plain'?'cu-plain':'btn '+kind,text);b.type='button';b.onclick=run;
    if(run===null)b.disabled=true;
    return b;
  };
  const box=(cls,...children)=>{const div=el('div',cls);div.append(...children.filter(Boolean));return div;};
  const facts=entries=>{
    const list=el('dl','cu-facts');
    for(const [k,v] of entries)if(v!=null&&v!=='')list.append(el('dt','',k),el('dd','',v));
    return list;
  };
  const style=(css=customerCss)=>{
    const node=el('style','',css);
    node.nonce=doc.querySelector('script[nonce],style[nonce]')?.nonce||'';
    return node;
  };
  return {el,icon,btn,box,facts,style};
}

// Share only the fields already visible in the selected document. No
// internal URL, access token, business contact or undisplayed record travels.
export function enableSharing(receipt){
  const win=receipt.ownerDocument.defaultView,{el,btn}=ui(receipt.ownerDocument);
  const notice=el('p','cu-note');notice.setAttribute('role','status');notice.hidden=true;
  const fallback=el('textarea','cu-field');fallback.readOnly=true;fallback.hidden=true;
  fallback.setAttribute('aria-label','공유할 문서 내용');
  receipt.append(notice,fallback);
  const clear=()=>{notice.hidden=fallback.hidden=true;notice.textContent='';fallback.value='';};
  const button=btn('문서 공유',async()=>{
    clear();
    const fields=[...receipt.querySelectorAll('dl dd')].filter(el=>!el.hasAttribute('data-document-id'));
    const text=['Order · '+receipt.querySelector('h2').textContent,...fields.map(el=>el.previousElementSibling.textContent+' '+el.textContent)].join('\n');
    const current=receipt.querySelector('[data-document-id]').textContent;
    const same=()=>receipt.isConnected&&!receipt.hidden&&receipt.querySelector('[data-document-id]').textContent===current;
    try{
      if(win.navigator.share){await win.navigator.share({title:'Order 거래 문서',text});return;}
      await win.navigator.clipboard.writeText(text);
      if(same()){notice.hidden=false;notice.textContent='문서 내용을 복사했어요.';}
    }catch(error){
      if(error.name==='AbortError'||!same())return;
      fallback.value=text;notice.hidden=fallback.hidden=false;
      notice.textContent='아래 내용을 복사해 공유해 주세요.';fallback.select();
    }
  });
  button.clear=clear;
  return button;
}
export function shiftDay(day,n) {
  return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}

// Extra fields are owned by the host and omitted from the customer form.
export function renderOrderOperations({status,select,button,reference=()=>'',confirm=()=>''}){
  return '<section class="ops-panel" data-purchase-operations hidden><header class="ops-panel-heading"><h2>주문 확인</h2></header>'+status('order-status')+
    '<form data-order-form novalidate>'+select('주문 선택','purchase-order',[['','주문 선택']],{'data-order-select':''})+
    '<dl><dt>상품</dt><dd data-order-product>—</dd><dt>주문 상태</dt><dd data-order-state>—</dd><dt>주문 금액</dt><dd data-order-amount>—</dd><dt>확인된 결제</dt><dd data-order-paid>—</dd></dl>'+
    reference()+'<div class="mf-actions">'+confirm()+
    button('카드 결제',{'data-order-action':'card',hidden:'',disabled:''},'primary')+
    button('수령 확인',{'data-order-action':'receive',hidden:'',disabled:''},'primary')+
    button('주문 취소',{'data-order-action':'cancel',hidden:'',disabled:''})+
    button('견적·영수증 보기',{'data-order-documents-open':'',disabled:''})+
    '</div></form><section data-order-documents hidden><h2>견적서·영수증</h2><dl><dt>주문번호</dt><dd data-document-id></dd><dt>상품</dt><dd data-document-product></dd><dt>주문 판수</dt><dd data-document-quantity></dd><dt>견적 금액</dt><dd data-document-total></dd><dt>결제 확인</dt><dd data-document-payment></dd></dl></section></section>';
}

export function prepareOrderPage(page,route,{signal,navigate,openPassOrder}){
  const doc=page.ownerDocument;
  const documents=route.screen==='trade-documents';
  const ops=page.querySelector('[data-purchase-operations]'),shell=ops?.closest('.page,[data-customer-screen=customer-orders]');
  if (!shell) throw Error('PURCHASE_OPERATIONS_MISSING');
  const head=doc.createElement('div'),title=doc.createElement('h1');
  head.className='page-title';title.textContent=documents?'거래 문서':'주문 내역';head.append(title);
  const actions=doc.createElement('div');actions.className='cu-order-actions';
  actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 20px';
  function button(label,run,primary=false) {
    const b=doc.createElement('button');b.type='button';b.className='btn '+(primary?'primary':'secondary');b.textContent=label;
    if(run)b.addEventListener('click',()=>run(b),{signal});else b.disabled=true;
    actions.append(b);
  }
  if (documents) {
    button('거래증빙 업로드',()=>navigate({screen:'proof',state:'empty'}),true);
    // Reading order documents should not surface payment/receipt mutations.
    for (const b of ops.querySelectorAll('[data-order-action]')) b.remove();
    const reference=ops.querySelector('[data-cash-reference]');if(reference)reference.style.display='none';
  } else {
    button('오더 패스로 주문',openPassOrder,true);
    button('내 오더 패스',navigate&&(()=>navigate({screen:'passes',state:'grid'})));
  }
  const status=ops.querySelector('[data-order-status]');
  status.textContent='주문을 불러오는 중이에요.';
  // The owner hides its form when there are no orders. Its live status must
  // stay visible for that response, for initial loading, and for a retry.
  ops.querySelector('header').remove();
  shell.replaceChildren(head,actions,status,ops);
  return shell;
}

// The purchase owner supplies only its selected order and permitted actions.
// It retains all requests, idempotency keys, revision checks and refreshes.
export function orderControls(shell,{read,adapter,onOrders,syncReference}){
  const section=shell.querySelector('[data-purchase-operations]');
  const field=selector=>section.querySelector(selector);
  const form=field('[data-order-form]'),select=field('[data-order-select]');
  const statusNames={AWAITING_CASH:'입금 확인 대기',AWAITING_CARD:'카드 결제 대기',PAID:'결제 확인',DISPATCHED:'배송 중',RECEIVED:'납품 완료',CANCELLED:'취소'};
  const sync=()=>{
    const {orders,item,actions}=read();
    section.hidden=!orders.length;form.inert=!item;
    if(item){
      field('[data-order-product]').textContent=item.product;
      field('[data-order-state]').textContent=statusNames[item.status]||item.status;
      field('[data-order-amount]').textContent=money(item.total);
      field('[data-order-paid]').textContent=money(item.paid);
    }
    for(const button of section.querySelectorAll('[data-order-action]')){
      button.hidden=!actions.includes(button.dataset.orderAction);
      button.disabled=button.hidden;
    }
    syncReference?.(actions);
    const documents=field('[data-order-documents-open]');
    if(documents)documents.disabled=!item||Array.isArray(item.actions)&&!actions.includes('documents');
  };
  const render=()=>{
    const {orders}=read(),selected=select.value||adapter?.selectedPurchaseId;
    select.replaceChildren();
    for(const item of orders){
      const option=shell.ownerDocument.createElement('option');
      option.value=item.id;
      option.textContent=item.product+' · '+(statusNames[item.status]||item.status)+' · '+item.id;
      select.append(option);
    }
    if(orders.some(item=>item.id===selected))select.value=selected;
    sync();onOrders(orders);
  };
  return {sync,render};
}

const tabs=[
  ['전체',()=>true],
  ['결제 대기',item=>['AWAITING_CASH','AWAITING_CARD'].includes(item.status)],
  ['진행 중',item=>['PAID','DISPATCHED'].includes(item.status)],
  ['완료',item=>item.status==='RECEIVED'],
  ['취소',item=>item.status==='CANCELLED']
];
const savedFilters=new WeakMap();
const status=item=>item.status==='PAID'?'결제 완료':labels[orderStates[item.status]]||'확인 중';

// The list is a view over the same order owner. The selected form moves
// between rows, so permissions, mutations, retries and document reads are
// never implemented by a second controller.
export function mountOrderHistory(shell,{adapter,navigate,signal}){
  const doc=shell.ownerDocument,win=doc.defaultView,{el,btn,box,style}=ui(doc);
  const ops=shell.querySelector('[data-purchase-operations]'),form=ops.querySelector('[data-order-form]');
  const select=form.querySelector('[data-order-select]'),open=form.querySelector('[data-order-documents-open]');
  const receipt=ops.querySelector('[data-order-documents]'),notice=shell.querySelector('[data-order-status]');
  const actions=shell.querySelector('.cu-order-actions');
  shell.classList.add('customer','cu-page','cu-history');shell.prepend(style());
  const owner=box('cu-order-owner',form,receipt);
  owner.hidden=true;ops.append(owner);
  select.closest('label').hidden=true;
  const share=enableSharing(receipt);receipt.append(box('cu-actions',share,btn('인쇄하기',()=>win.print())));
  actions.removeAttribute('style');actions.classList.add('cu-actions');
  const results=el('section','cu-rows'),summary=el('p','cu-note');
  summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');
  const search=el('input','cu-field');search.type='search';search.autocomplete='off';
  search.placeholder='상품명, 사업장, 주문 번호 검색';
  search.setAttribute('aria-label',search.placeholder);
  const bar=box('cu-tabs');
  bar.setAttribute('role','group');bar.setAttribute('aria-label','주문 상태');
  const tools=box('cu-group',search,bar,summary);
  ops.prepend(tools,results);
  let items=[],active=0,expanded=null,refresh=false;
  const scope=()=>[adapter.context?.actor?.id,adapter.context?.persona].join('|');
  const remembered=savedFilters.get(adapter);
  if(remembered?.scope===scope()){active=remembered.active;search.value=remembered.search;}
  const busy=()=>Boolean(form.querySelector('[data-busy=true]'))||form.inert;
  function dismiss(){
    owner.hidden=true;receipt.hidden=true;share.clear();ops.append(owner);
    if(expanded){expanded.setAttribute('aria-expanded','false');expanded.textContent='주문 관리';}
    expanded=null;
  }
  function selectOrder(item){
    if(signal.aborted||busy()||!items.includes(item))return false;
    select.value=item.id;
    if(select.value!==item.id)return false;
    select.dispatchEvent(new win.Event('change',{bubbles:true}));
    return true;
  }
  function card(item){
    const container=el('article','cu-order');container.dataset.state=item.status;
    const detail=btn('',()=>{
      if(!selectOrder(item))return;
      navigate(orderDetailRoute(item));
    },'plain');
    detail.classList.add('cu-order-open');
    const date=item.serviceDate&&item.status!=='CANCELLED'?dayLabel(item.serviceDate)+' 납품':dayLabel(item.createdAt)+' 주문';
    const product=el('strong','',item.product||'주문 상품');
    const line=el('span','cu-note',[item.target,(item.quantity??item.trays)+'판'].filter(Boolean).join(' · '));
    const amount=el('strong','',money(item.total));
    const badge=el('span','cu-count',status(item));
    const text=box('cu-order-line',box('cu-product',product,line),amount);
    const thumb=el('span','cu-tray');thumb.setAttribute('aria-hidden','true');
    for(let i=0;i<6;i++)thumb.append(el('i'));
    text.prepend(thumb);
    detail.append(box('cu-bar',el('span','cu-note',date),badge),text);
    const view=btn('거래 문서',open?()=>{
      if(!selectOrder(item))return;
      dismiss();container.append(owner);owner.hidden=false;form.hidden=true;
      if(open.disabled)return dismiss();
      open.click();
    }:null);
    const manage=btn('주문 관리',()=>{
      if(busy())return;
      if(expanded===manage)return dismiss();
      if(!selectOrder(item))return;
      dismiss();container.append(owner);owner.hidden=form.hidden=false;
      expanded=manage;manage.textContent='접기';manage.setAttribute('aria-expanded','true');
    });
    manage.setAttribute('aria-expanded','false');
    const controls=box('cu-actions',view,manage);
    container.append(detail,controls);
    return container;
  }
  function filter(){
    if(busy()||signal.aborted)return;
    dismiss();
    const query=search.value.trim().toLocaleLowerCase('ko-KR');
    savedFilters.set(adapter,{scope:scope(),active,search:search.value});
    for(const [i,button] of [...bar.children].entries())button.setAttribute('aria-pressed',String(i===active));
    const matches=items.filter(item=>tabs[active][1](item)&&[item.product,item.target,item.id].some(word=>String(word||'').toLocaleLowerCase('ko-KR').includes(query)));
    summary.textContent='주문 '+matches.length+'건';
    results.replaceChildren(...matches.map(card));
    if(!matches.length){
      results.append(box('cu-group',el('p','cu-note','조건에 맞는 주문이 없어요.'),btn('전체 주문 보기',()=>{active=0;search.value='';filter();})));
    }
  }
  search.oninput=filter;
  tabs.forEach(([title],i)=>bar.append(btn(title,()=>{active=i;filter();},'plain')));
  const sync=()=>{
    const pending=busy();
    if(refresh&&!pending){refresh=false;filter();}
    tools.inert=pending;
    for(const control of results.querySelectorAll('.cu-order-open,.cu-order>.cu-actions button'))control.disabled=pending||!control.onclick;
    if(receipt.hidden)share.clear();
    else if(receipt.querySelector('[data-document-id]').textContent!==select.value)receipt.hidden=true;
    else receipt.scrollIntoView?.({block:'nearest'});
    notice.classList.toggle('sr-only',notice.textContent==='저장된 주문 정보입니다.');
  };
  const observer=new win.MutationObserver(sync);
  observer.observe(receipt,{attributes:true,attributeFilter:['hidden']});
  observer.observe(form,{attributes:true,subtree:true,attributeFilter:['inert','data-busy']});
  observer.observe(notice,{childList:true});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  // Reconfirm consequential transitions against the current item; the actual
  // click, scope, idempotency key and revision stay with the product owner.
  let bypass=null;
  form.addEventListener('click',event=>{
    const button=event.target.closest('[data-order-action]');
    if(!button||bypass===button||!['cancel','receive'].includes(button.dataset.orderAction))return;
    event.preventDefault();event.stopImmediatePropagation();
    const item=items.find(item=>item.id===select.value);
    if(!item||button.disabled||button.hidden||busy())return;
    const cancel=button.dataset.orderAction==='cancel';
    const modal=el('dialog','cu-confirm');modal.setAttribute('aria-label',cancel?'주문 취소':'수령 확인');
    const close=()=>{
      if(modal.open)modal.close();
      modal.remove();
      if(button.isConnected)button.focus({preventScroll:true});
    };
    const confirm=btn(cancel?'주문 취소':'수령 확인',()=>{
      close();
      if(signal.aborted||!button.isConnected||items.find(row=>row.id===select.value)!==item||button.disabled||button.hidden||busy())return;
      bypass=button;
      try{button.click();}finally{bypass=null;}
    },'primary');
    modal.append(el('h2','',cancel?'주문을 취소할까요?':'상품을 받으셨나요?'),el('p','cu-note',item.product+' · '+item.quantity+'판 · '+money(item.total)),
      box('cu-actions',btn(cancel?'주문 유지':'돌아가기',close),confirm));
    modal.oncancel=event=>{event.preventDefault();close();};
    modal.onclick=event=>{if(event.target===modal)close();};
    shell.append(modal);modal.showModal();
  },{capture:true,signal});
  return {
    loading(){items=[];dismiss();results.replaceChildren();tools.hidden=true;},
    orders(rows){
      if(signal.aborted)return;
      items=rows.slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
      tools.hidden=!items.length;
      refresh=true;sync();
    }
  };
}

// The existing product owner's select and document reader stay authoritative.
// Mount the common menu after its options arrive. No duplicate account read.
export function mountDocumentList(shell,{bindToolbarMenu,mountToolbarSelect,signal}){
  const doc=shell.ownerDocument,win=doc.defaultView,{el,icon,box,style,btn}=ui(doc);
  const ops=shell.querySelector('[data-purchase-operations]'),select=ops.querySelector('[data-order-select]');
  const status=shell.querySelector('[data-order-status]'),open=ops.querySelector('[data-order-documents-open]');
  const receipt=ops.querySelector('[data-order-documents]');
  shell.classList.add('customer','cu-library');shell.prepend(style());
  const actions=shell.querySelector('.cu-order-actions');
  actions.removeAttribute('style');
  const upload=actions.querySelector('button');upload.className='cu-plain';upload.prepend(icon('doc'));
  shell.querySelector('.page-title').append(actions);
  const title=el('h2','','주문별 문서');
  const count=el('span','cu-count');
  const heading=box('cu-bar',title,count);
  ops.before(heading);
  const hint=el('p','cu-note','주문을 선택해 견적서와 영수증 발급 상태를 확인하세요.');
  heading.before(hint);
  const issued=el('dd');
  issued.setAttribute('role','status');
  ops.querySelector('[data-order-form] dl').append(el('dt','','영수증'),issued);
  receipt.querySelector('h2').textContent='견적서';
  open.classList.replace('secondary','primary');
  const print=btn('인쇄하기',()=>win.print());
  const share=enableSharing(receipt);
  const controls=box('cu-actions',print,share);
  receipt.append(controls);
  let release,items=[];
  const sync=()=>{
    const loaded=!ops.hidden&&select.options.length>0&&!ops.querySelector('form').inert;
    const item=loaded&&items.find(order=>order.id===select.value);
    const allowed=item&&(!Array.isArray(item.actions)||item.actions.includes('documents'));
    // Only a receipt reference from the order owner confirms issuance.
    // The document reader remains authoritative for the payment details.
    const hasReceipt=allowed&&item.receiptId;
    const label=hasReceipt?'견적서와 영수증 보기':'견적서 보기';
    if(open.textContent!==label)open.textContent=label;
    if(!allowed&&!open.disabled)open.disabled=true;
    const state=!item?'':!allowed?'열람 권한 없음':hasReceipt?'발급 완료':
      ['AWAITING_CASH','AWAITING_CARD'].includes(item.status)?'결제 확인 후 열람 가능':'문서에서 확인';
    if(issued.textContent!==state)issued.textContent=state;
    count.textContent=loaded?select.options.length+'건':'';
    heading.hidden=hint.hidden=!loaded;
    status.classList.toggle('sr-only',loaded&&(!status.textContent||status.textContent==='저장된 주문 정보입니다.'));
    if(loaded&&!release&&mountToolbarSelect){
      select.setAttribute('aria-label','주문 선택');
      release=mountToolbarSelect(select,bindToolbarMenu,'customer-order-documents');
    }
    // A slow response to the previous selection must never label this order.
    if(!receipt.hidden&&(!allowed||receipt.querySelector('[data-document-id]').textContent!==select.value))receipt.hidden=true;
    if(receipt.hidden)share.clear();
  };
  // A retry or a new selection must not retain the prior read's alert or paper.
  const resetRead=()=>{
    if(!receipt.hidden)receipt.hidden=true;
    if(status.getAttribute('role')==='alert'){
      status.textContent='';status.classList.remove('field-error');status.setAttribute('role','status');
    }
  };
  const observer=new win.MutationObserver(changes=>{
    sync();
    // The reader disables its button while loading. Never scroll a stale result or interrupt another field.
    if(!receipt.hidden&&changes.some(change=>change.target===receipt)&&
      (doc.activeElement===open||doc.activeElement===doc.body))receipt.scrollIntoView?.({block:'nearest'});
  });
  open.addEventListener('click',resetRead,{signal});
  ops.addEventListener('change',()=>{resetRead();sync();},{signal});
  observer.observe(open,{attributes:true,attributeFilter:['disabled']});
  observer.observe(ops,{attributes:true,attributeFilter:['hidden','inert']});
  observer.observe(select,{childList:true});observer.observe(receipt,{attributes:true,attributeFilter:['hidden']});
  observer.observe(status,{childList:true});sync();
  signal.addEventListener('abort',()=>{observer.disconnect();release?.();},{once:true});
  return orders=>{
    items=orders;
    const counts=new Map();
    const summaries=orders.map(item=>{
      const state=item.status==='PAID'?'결제 완료':labels[orderStates[item.status]];
      const label=[dayLabel(item.createdAt||item.serviceDate,true),(item.quantity??item.trays)+'판',money(item.total),state].filter(Boolean).join(' · ');
      counts.set(label,(counts.get(label)||0)+1);
      return label;
    });
    for(const [index,label] of summaries.entries()){
      const option=select.options[index];
      option.textContent=counts.get(label)>1?label+' · '+option.value:label;
    }
  };
}

// Scope support replies to the buyer and balance. Never write a payment marker into an order.
const paymentChecks=new WeakMap();

export function mountCustomerOperations(page,route,{adapter,navigate,canNavigate,signal,renderContent}){
  const doc=page.ownerDocument,win=doc.defaultView,life=new win.AbortController();
  const {el,btn,box,facts,icon,style}=ui(doc);
  const {screen,state}=route;
  const root=el('section','customer cu-page');
  root.dataset.customerScreen=screen;root.dataset.customerState=state;
  page.replaceChildren(style(),root);
  const dispose=()=>{life.abort();root.remove();signal?.removeEventListener('abort',dispose);};
  if(signal?.aborted){dispose();return dispose;}
  signal?.addEventListener('abort',dispose,{once:true});
  const alive=()=>!life.signal.aborted&&root.parentNode===page;
  const go=(screen,state)=>navigate&&(!canNavigate||canNavigate(screen,state))?()=>navigate({screen,state}):null;
  const home=go('store-home','normal'),orders=go('customer-orders','list'),documents=go('trade-documents','list');
  const booking=go('consultation','choose');
  const action=(label,run)=>btn(label,run,'primary');
  const note=message=>el('p','cu-note',message);
  const group=(...children)=>box('cu-group',...children);
  const row=(...children)=>box('cu-actions',...children);
  const heading=text=>el('h2','',text);
  // Detail, change and request results can switch views within one route.
  const showPage=(...children)=>{
    const previous=root.querySelector('h1');
    root.replaceChildren(...children);
    if(!previous)return;
    const title=root.querySelector('h1');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    if(doc.scrollingElement)doc.scrollingElement.scrollTop=0;
  };
  const render=(title,...children)=>showPage(el('h1','',title),...children.filter(Boolean));
  const hero=(glyph,label,value,body,tone='')=>
    box('cu-hero '+tone,box('cu-hero-top',icon(glyph),el('span','',label)),el('strong','',value),body&&note(body));
  const result=(glyph,title,body,...actions)=>{
    const content=box('cu-result',icon(glyph),el('h1','',title),note(body),...actions);
    content.setAttribute('role','status');showPage(content);
  };
  const denied=()=>result('lock','문서를 볼 권한이 없어요','주문한 사업장으로 전환하거나 담당자에게 권한을 요청해 주세요.',action('내 문서로 돌아가기',documents));
  const empty=()=>screen==='trade-documents'
    ?result('doc','발급된 문서가 없어요','주문하면 견적서가 생기고 결제가 확인되면 영수증을 볼 수 있어요.',action('주문 내역 보기',orders))
    :screen==='delivery-schedule'
    ?result('calendar','예정된 납품이 없어요','납품일이 정해지면 달력에서 일정을 확인할 수 있어요.',action('주문 내역 보기',orders))
    :result('wallet','주문을 찾을 수 없어요','주문 내역에서 다시 선택해 주세요.',action('주문 내역 보기',orders));
  const failure=error=>{
    if(!alive())return;
    if([401,403].includes(error?.status)){
      if(screen==='trade-documents')return denied();
      return result('lock','계정을 확인해 주세요','주문한 계정으로 로그인하면 내역을 확인할 수 있어요.',action('내 사업장',home));
    }
    result('clock','불러오지 못했어요','연결 상태를 확인하고 다시 시도해 주세요.',action('다시 시도',load));
  };
  // A consultation writes a support request only. Never feed a payment,
  // delivery, cancellation or document result back into the account.
  function request(label,read,title,detail,after,onSaved,payment){
    const status=note('');status.setAttribute('role','alert');status.hidden=true;
    const form=el('form','cu-request');
    let busy=false;
    const submit=action(label,()=>{});submit.type='submit';
    const connected=typeof adapter.consultation?.request==='function';
    if(!connected){status.hidden=false;status.textContent='지금은 문의를 접수할 수 없어요.';}
    const sync=()=>{submit.disabled=!connected||busy||!read();};
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(!connected||busy||!alive())return;
      const input=read();if(!input)return;
      busy=true;sync();submit.textContent='보내는 중…';status.hidden=true;
      const scope=form.closest('.cu-edit')||form;scope.inert=true;
      // Leaving the screen mid-request does not prove the request failed.
      payment?.checks.set(payment.key,'unknown');
      let saved;
      try{
        saved=await adapter.consultation.request(input,{signal:life.signal});
        if(!saved?.id||saved.status!=='OPEN')throw Error('UNCONFIRMED');
      }catch(error){
        const invalidScope=['BUSINESS_SELECTION_REQUIRED','CONSULTATION_TARGET_CHANGED'].includes(error?.message);
        const rejected=invalidScope||error?.status>=400&&error.status<500&&error.status!==408;
        if(payment&&rejected)payment.checks.delete(payment.key);
        if(!alive())return;
        if(payment&&!rejected)return orderView(payment.item);
        status.hidden=false;status.textContent=payment&&invalidScope&&error.userMessage?error.userMessage:
          payment?'입금 확인 요청을 보내지 못했어요. 주문 내역을 확인해 주세요.':
          screen==='delivery-schedule'?'변경 요청을 보내지 못했어요. 희망일을 유지했으니 다시 시도해 주세요.':
          screen==='trade-documents'?'접수 여부를 확인하지 못했어요. 재발급 사유는 유지했어요.':
          '요청을 보내지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.';
        scope.inert=false;busy=false;submit.textContent=label;sync();
        if(payment||screen==='delivery-schedule'||screen==='trade-documents')submit.focus();
        return;
      }
      payment?.checks.set(payment.key,saved.status);
      if(!alive())return;
      const summary=onSaved?.(saved,input);
      result('check',title,detail,summary,action(after[0],after[1]));
    });
    form.append(status,submit);sync();return {form,sync};
  }
  function recurringView(items){
    const item=items.find(row=>row.recurring&&row.status!=='CANCELLED');
    if(!item)return result('calendar','정기발주가 없어요','정기 납품을 원하시면 상담으로 일정을 조율해 주세요.',action('상담 예약',booking),btn('주문 내역',orders));
    return result('calendar','정기발주 관리','담당자에게 납품 일정 변경을 요청해 주세요.',action('상담 예약',booking),btn('주문 내역',orders));
  }

  const dateChoice=(day,choose)=>{
    const choice=btn(dayLabel(day,true).replace(/ (.)$/,' ($1)'),choose);
    choice.setAttribute('aria-label',dayLabel(day));
    return choice;
  };

  function orderView(item,key,refundNote){
    key??=item.status==='AWAITING_CASH'&&item.paid>0?'partial':item.status==='CANCELLED'&&Number.isSafeInteger(item.refunded)&&item.refunded>0?'refunded':orderStates[item.status];
    const due=Number.isSafeInteger(item.total)&&Number.isSafeInteger(item.paid)?Math.max(0,item.total-item.paid):null;
    // The order owner records paid before refunds. An unknown amount is not zero.
    const net=key==='refunded'&&Number.isSafeInteger(item.paid)&&Number.isSafeInteger(item.refunded)&&item.refunded>0&&item.paid>=item.refunded?item.paid-item.refunded:null;
    const label=key==='refunded'&&net!==0?'환불 금액':key==='confirmed'&&item.paymentMethod==='card'?'결제 확인 완료':labels[key]||'상태 확인 중';
    const progress=['payment','confirmed','shipping','delivered'];
    const pending=key==='partial'||key==='checking';
    const stage=pending?1:Math.max(progress.indexOf(key),0),ended=['cancel','refunded','cancelled'].includes(key);
    const steps=el('ol','cu-progress');
    steps.setAttribute('aria-label','주문 진행 상태');
    const paymentStep=key==='partial'?'일부 입금':key==='checking'?'확인 중':'결제 확인';
    if(!ended)for(const [i,name] of ['주문 접수',paymentStep,'배송 중','납품 완료'].entries()){
      const step=el('li',i===stage&&pending?'pending':i<=stage?'passed':'',name);
      if(i===stage)step.setAttribute('aria-current','step');
      steps.append(step);
    }
    const [value,body]=({
      payment:[money(due),'입금 계좌는 판매자가 보낸 확정 명세에서 확인해 주세요.'],
      partial:[money(due),'총 '+money(item.total)+' 중 '+money(item.paid)+'을 확인했어요.'],
      checking:['입금을 확인하고 있어요','이미 입금하셨다면 다시 보내지 마세요.'],
      card:[money(due),'주문 내역에서 카드 결제를 이어갈 수 있어요.'],
      confirmed:['납품을 준비하고 있어요','납품 예정일은 '+dayLabel(item.serviceDate)+'이에요.'],
      shipping:[dayLabel(item.serviceDate)+' 도착 예정',item.tracking?'운송장 '+item.tracking:'출고처에서 납품처로 이동하고 있어요.'],
      delivered:['납품을 마쳤어요','상품에 문제가 있다면 상담을 신청해 주세요.'],
      cancel:['취소 요청을 확인하고 있어요','판매자 확인 전까지 주문은 유지돼요.'],
      cancelled:['주문이 취소됐어요','주문 내역에서 다른 주문을 확인할 수 있어요.'],
      refunded:[money(item.refunded),refundNote||'환불 내역은 결제 수단에서 확인해 주세요.']
    })[key]||[money(item.total),'주문 내역을 확인해 주세요.'];
    const info=hero(stage>=2?'van':ended?'clock':'wallet',
      label+(['payment','partial'].includes(key)?' · 남은 금액':''),value,body,key==='delivered'?'cu-done':'');
    if(!ended)info.append(steps);
    const select=run=>run===null?null:()=>{adapter.selectedPurchaseId=item.id;run();};
    const amount=facts([['주문 금액',money(item.total)],[key==='refunded'?'환불 전 결제액':'확인된 결제',money(item.paid)],
      ['환불 금액',item.refunded?money(item.refunded):null],['환불 후 결제액',key==='refunded'?money(net):null]]);
    const copy=btn('복사',async()=>{
      try{await win.navigator.clipboard.writeText(item.id);copy.textContent='복사됨';}
      catch{copy.textContent='번호를 길게 눌러 복사해 주세요';}
    },'plain');
    copy.prepend(icon('copy'));
    const id=box('cu-id',el('span','','주문 번호 '+item.id),copy);
    const product=group(heading(item.product||'주문 상품'),note((item.quantity??item.trays)+'판 · '+dayLabel(item.serviceDate)),amount);
    const shipping=facts([['납품처',item.target],['출고처',item.shipmentOrigin],['운송장',item.tracking],['결제 수단',({cash:'계좌이체',card:'카드'})[item.paymentMethod]]]);
    const buttons=row(btn('주문 내역',select(orders)),btn('거래 문서',select(documents)));
    let primary;
    if(['payment','partial'].includes(key)){
      const scope=JSON.stringify([adapter.context?.actor?.id,adapter.context?.persona,item.id,item.revision,item.total,item.paid]);
      if(!paymentChecks.has(adapter))paymentChecks.set(adapter,new Map());
      const checks=paymentChecks.get(adapter),prior=checks.get(scope);
      if(prior){
        const message=note(prior==='OPEN'?'입금 확인을 요청했어요. 판매자가 확인하기 전까지 결제 상태는 바뀌지 않아요.':
          '입금 확인 요청의 접수 여부를 확인하지 못했어요. 이미 입금한 금액은 다시 보내지 마세요.');
        message.setAttribute('role',prior==='OPEN'?'status':'alert');
        primary=group(message,action('문의 내역 확인',go('help-center','history')));
      }else{
        const reply=request('입금 확인 요청',()=>({subject:'입금 확인 요청',memo:'주문 번호 '+item.id}),
          '입금 확인을 요청했어요','판매자가 확인하기 전까지 결제 상태는 바뀌지 않아요.',['주문 내역',select(orders)],
          ()=>facts([['주문 번호',item.id],['확인된 결제',money(item.paid)],['남은 금액',money(due)]]),{checks,key:scope,item});
        primary=group(reply.form,note('입금액이 반영되지 않았다면 판매자에게 확인을 요청해 주세요.'));
      }
    }else if(key==='delivered')primary=action('납품 문제 상담',booking);
    else if(['shipping','confirmed'].includes(key))primary=action('납품 일정 보기',select(go('delivery-schedule','calendar')));
    render('주문 상세',id,box('cu-columns',box('cu-stack',info,primary),box('cu-stack',product,shipping,buttons)));
  }

  function deliveryView(rows,{initial,changeDates}={}){
    if(!rows.length)return empty();
    const focused=initial||rows.find(r=>r.order.id===adapter.selectedPurchaseId)||rows.find(r=>r.day>=today())||rows[0];
    const detail=(entry,mode='detail')=>{
      const order=entry.order;
      const choices=mode!=='paused'&&mode!=='cutoff'&&entry.day>today()&&!['DISPATCHED','RECEIVED'].includes(order.status)
        ?changeDates?.(entry):null;
      const permitted=choices?.length>0;
      const status=mode==='change'&&permitted?'현재 납품일':mode==='paused'?'납품 일시 중단':mode==='cutoff'?'변경 마감':labels[orderStates[order.status]]||'일정 확인';
      const text=mode==='paused'?'중단한 일정에는 상품이 배송되지 않아요. 다시 받으려면 상담을 신청해 주세요.':
        mode==='cutoff'?'출고 준비가 시작돼 날짜를 바꿀 수 없어요. 긴급한 변경은 담당자와 상담해 주세요.':entry.product+' · '+entry.quantity+'판';
      const overview=hero(mode==='paused'?'clock':'van',status,dayLabel(entry.day),text,permitted?'':'cu-muted');
      const info=group(heading('납품 정보'),facts([['상품',entry.product],['수량',entry.quantity+'판'],['납품처',order.target],['출고처',order.shipmentOrigin],['주문 번호',order.id],['운송장',order.tracking]]));
      const list=()=>calendar(entry.day);
      const goOrder=()=>{
        adapter.selectedPurchaseId=order.id;
        const key=orderStates[order.status];
        navigate({screen:'order-detail',state:key==='card'?'payment':key||'payment'});
      };
      if(mode==='change'&&permitted){
        const identity=[['납품처',order.target],['주문 번호',order.id]];
        overview.append(facts(identity));
        const picks=box('cu-picks'),summary=note('변경을 원하는 날짜를 선택해 주세요.');
        summary.setAttribute('role','status');
        let chosen;
        const reply=request('변경 요청하기',()=>chosen&&{subject:'납품일 변경 요청',memo:order.id+' · '+entry.day+' → '+chosen,desiredDate:chosen},
          '납품일 변경을 요청했어요','판매자가 확정하기 전까지 기존 납품일이 유지돼요.',['기존 일정 보기',list],
          (saved,input)=>facts([...identity,['현재 납품일',dayLabel(entry.day)],['변경 희망일',dayLabel(input.desiredDate)]]));
        for(const day of choices){
          const pick=dateChoice(day,()=>{
            chosen=day;
            for(const item of picks.children)item.setAttribute('aria-pressed',String(item===pick));
            summary.textContent=dayLabel(day)+'로 변경을 요청할 수 있어요.';
            reply.sync();
          });
          pick.setAttribute('aria-pressed','false');picks.append(pick);
        }
        const edit=box('cu-stack cu-edit',heading('변경 희망일'),picks,
          group(summary,note('판매자가 확정하기 전까지 기존 납품일이 유지돼요.')),
          reply.form,btn('기존 일정 유지',()=>detail(entry),'plain'));
        return render('납품일 변경',box('cu-columns',overview,edit));
      }
      const actions=group(permitted?action('납품일 변경 요청',()=>detail(entry,'change')):action('납품 상담 신청',booking),row(btn('월간 일정',list),btn('주문 상세',goOrder)));
      render('납품 상세',box('cu-columns',overview,box('cu-stack',info,actions)));
    };
    function calendar(initial){
      const days=el('div','cu-days'),side=el('div','cu-stack'),title=heading(''),summary=el('span','cu-count');
      title.setAttribute('aria-live','polite');
      days.setAttribute('role','group');days.setAttribute('aria-label','날짜별 납품');
      let selected=initial;
      const refresh=(day,focus=false)=>{
        selected=day;
        const month=day.slice(0,7),first=month+'-01',offset=new Date(first+'T00:00:00Z').getUTCDay();
        const monthRows=rows.filter(row=>row.day.startsWith(month));
        title.textContent=month.slice(0,4)+'년 '+Number(month.slice(5))+'월';
        summary.textContent='납품 '+monthRows.length+'건';
        days.replaceChildren();
        for(const text of '일월화수목금토')days.append(el('span','cu-weekday',text));
        for(let i=0;i<offset;i++)days.append(el('span'));
        const scheduled=new Set(monthRows.map(row=>row.day));
        let active;
        for(let d=first;d.startsWith(month);d=shiftDay(d,1)){
          const date=d,button=btn(String(Number(date.slice(8))),()=>refresh(date,true),'plain');
          if(scheduled.has(date))button.classList.add('cu-scheduled');
          if(date===selected)active=button;
          button.setAttribute('aria-label',dayLabel(date)+(scheduled.has(date)?' 납품 일정 있음':''));
          button.setAttribute('aria-pressed',String(date===selected));
          button.tabIndex=date===selected?0:-1;
          days.append(button);
        }
        const found=monthRows.filter(entry=>entry.day===day);
        const line=heading(dayLabel(day)+(found.length?' · 납품 '+found.length+'건':''));
        line.setAttribute('aria-live','polite');side.replaceChildren(line);
        if(!found.length){
          const next=rows.find(row=>row.day>day)||rows.at(-1);
          side.append(note('이 날짜에는 납품 일정이 없어요.'),btn(dayLabel(next.day)+' 일정 보기',()=>refresh(next.day,true)));
        }
        for(const entry of found){
          const card=btn('',()=>detail(entry),'plain');card.classList.add('cu-shipment');
          card.append(box('cu-bar',el('strong','',entry.product||'주문 상품'),el('span','cu-count',entry.quantity+'판')),
            note([entry.order.target,labels[orderStates[entry.order.status]]].filter(Boolean).join(' · ')));
          if(found.length>1)card.append(note('주문 번호 '+entry.order.id));
          card.append(el('span','cu-link','납품 상세 보기 ›'));
          side.append(card);
        }
        if(focus){
          active?.focus({preventScroll:true});
          side.querySelector('.cu-shipment')?.scrollIntoView?.({block:'nearest',behavior:'instant'});
        }
      };
      const move=n=>{
        const d=new Date(selected.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);
        const first=d.toISOString().slice(0,10);
        refresh(rows.find(r=>r.day.startsWith(first.slice(0,7)))?.day||first);
      };
      const prev=btn('',()=>move(-1),'plain'),next=btn('',()=>move(1),'plain');
      for(const [control,direction,label] of [[prev,'left','이전 달'],[next,'right','다음 달']]){
        control.setAttribute('aria-label',label);
        control.classList.add('t-learn');
        control.dataset.orderArrowEnhanced=direction;
        control.append(directionArrow(doc,direction));
      }
      days.onkeydown=event=>{
        const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if(!offset)return;
        event.preventDefault();refresh(shiftDay(selected,offset),true);
      };
      const calendar=box('cu-calendar',box('cu-month',prev,box('cu-bar',title,summary),next),days);
      showPage(box('cu-bar',el('h1','','납품 일정'),btn('주문 내역',orders,'plain')),box('cu-columns',calendar,side));
      refresh(initial);
    }
    if(state==='calendar'||state==='default')calendar(focused.day);
    else detail(focused,state);
  }

  function documentView(item,record,{kind,label,notice,printLabel,reissue}){
    if(record.purchaseId&&record.purchaseId!==item.id)return denied();
    const quote=record.quote||record.order;
    if(!quote)return empty();
    const date=(quote.issuedAt||item.createdAt||'').slice(0,10);
    const receipt=group(box('cu-bar',icon('doc'),el('span','cu-count',label)),
      heading(kind),note(date.replaceAll('-','.')+' · '+item.id),
      facts([['공급받는 자',item.target],['출고처',item.shipmentOrigin],['품목',quote.product||item.product],
        ['수량',(quote.quantity??item.quantity)+'판'],['판당 단가',money(quote.unitPrice??item.unitPrice)]]),
      box('cu-sum',el('span','','합계'),el('strong','',money(quote.total??item.total))),
      note(notice));
    receipt.classList.add('cu-paper');
    const openReissue=()=>{
      const reason=el('textarea','cu-field');reason.required=true;reason.maxLength=300;reason.rows=4;
      reason.placeholder='재발급이 필요한 이유를 적어 주세요.';
      const field=el('label','cu-label','재발급 사유 (필수)');field.append(reason);
      const reply=request('문의 보내기',()=>reason.value.trim()&&{subject:kind+' 재발급 요청',memo:item.id+' · '+reason.value.trim()},
        '재발급 문의를 접수했어요','기존 발급 상태는 그대로예요. 담당자가 재발급 가능 여부를 확인한 뒤 연락드려요.',['문서 목록',documents],
        ()=>facts([['문서 종류',kind],['주문 번호',item.id],['문서 구분',label]]));
      reason.oninput=reply.sync;
      render('재발급 문의',box('cu-columns',receipt,box('cu-stack cu-edit',field,reply.form,btn('문서 목록',documents))));
    };
    if(reissue)return openReissue();
    render('거래 문서',box('cu-columns',receipt,box('cu-group cu-print-actions',row(action(printLabel,()=>win.print()),btn('재발급 문의',openReissue)),btn('문서 목록',documents,'plain'))));
  }

  function consultationForm({days,slots,phone='',email='',unavailableDay,chosenTime,bindEmail}){
    let date=days[0],time;
    const dateChoices=box('cu-picks'),timeChoices=box('cu-picks cu-slots'),summary=note('');
    timeChoices.setAttribute('aria-live','polite');summary.setAttribute('role','status');
    const number=el('input','cu-field'),mail=el('input','cu-field');
    number.type='tel';number.name='consult-phone';number.autocomplete='tel';number.required=true;number.maxLength=15;
    number.placeholder='010-0000-0000';mail.type='email';mail.name='consult-email';mail.autocomplete='email';mail.maxLength=120;
    number.value=phone;mail.value=email;
    const phoneField=el('label','cu-label','연락처 (필수)'),mailField=el('label','cu-label','이메일 (선택)');
    const phoneError=note('연락처를 확인해 주세요.'),emailError=note('이메일 주소를 확인해 주세요.');
    phoneError.classList.add('cu-error');emailError.classList.add('cu-error');
    phoneField.append(number,phoneError);mailField.append(mail,emailError);
    const validPhone=()=>/^0(?:10\d{8}|[2-6]\d{7,9}|70\d{8}|1[16789]\d{7,8})$/.test(number.value.replace(/[- ]/g,''));
    // The shared contact control changes type=email to text. Use its syntax
    // contract, not a domain proof, for this optional contact detail.
    const validEmail=()=>!mail.value||(win.OrderEmail?.parse(mail.value).valid??
      (mail.type==='email'&&mail.validity.valid&&/\..+$/.test(mail.value.split('@')[1]||'')));
    const reply=request('상담 예약 요청',()=>date&&time&&validPhone()&&validEmail()&&{
      subject:'전화 상담 예약',desiredDate:date,desiredTime:time,
      memo:['연락처 '+number.value,mail.value&&'이메일 '+mail.value].filter(Boolean).join('\n')
    },'상담을 요청했어요','상담 시간이 확정되면 담당자가 연락드려요.',['내 사업장',home]);
    const sync=()=>{
      phoneError.hidden=validPhone();emailError.hidden=validEmail();
      number.setAttribute('aria-invalid',String(!phoneError.hidden));
      mail.setAttribute('aria-invalid',String(!emailError.hidden));
      summary.textContent=!time?'상담할 시간을 선택해 주세요.':
        !validPhone()?'연락처를 입력하면 예약을 요청할 수 있어요.':
        !validEmail()?'이메일을 수정하거나 비워 주세요.':dayLabel(date)+' '+time+' · 전화 상담';
      reply.sync();
    };
    number.oninput=mail.oninput=sync;
    bindEmail?.(mail,sync);
    reply.form.prepend(phoneField,mailField,summary);
    const contact=box('cu-stack',reply.form);
    const choose=day=>{
      date=day;time=null;timeChoices.replaceChildren();
      const unavailable=day===unavailableDay;
      for(const [index,button] of [...dateChoices.children].entries())button.setAttribute('aria-pressed',String(days[index]===day));
      contact.hidden=unavailable;
      if(unavailable)timeChoices.append(box('cu-group cu-none',note('예약 가능한 시간이 없어요.'),days.length>1&&btn('다른 날짜 보기',()=>{choose(days[1]);dateChoices.children[1].focus();})));
      else for(const slot of slots){
        const button=btn(slot,()=>{
          time=slot;
          for(const item of timeChoices.children)item.setAttribute('aria-pressed',String(item===button));
          sync();
        });
        button.setAttribute('aria-pressed','false');timeChoices.append(button);
      }
      sync();
    };
    for(const day of days)dateChoices.append(dateChoice(day,()=>choose(day)));
    choose(date);
    if(chosenTime)timeChoices.children[slots.indexOf(chosenTime)]?.click();
    render('상담 예약',box('cu-columns cu-edit',box('cu-stack',heading('상담 희망일'),dateChoices,heading('희망 시간'),timeChoices),contact));
  }

  async function load(){
    if(!alive())return;
    const loading=note('불러오는 중이에요.');loading.setAttribute('role','status');root.replaceChildren(loading);
    try{
      if(adapter.context?.actor?.authenticated===false)return failure({status:401});
      if(screen==='consultation'&&!renderContent)return result('calendar','상담을 예약해 주세요','상담할 견적과 희망 시간을 선택해 주세요.',action('상담 일정 선택',booking));
      if(screen==='customer-orders'&&state==='error')return result('clock','주문 내역을 불러오지 못했어요','연결 상태를 확인한 뒤 다시 시도해 주세요.',action('다시 시도',orders),btn('내 사업장',home));
      if(screen==='customer-orders'&&state==='empty')return result('wallet','첫 주문을 시작해 보세요','견적을 받고 오더 패스로 주문하면 진행 상황을 여기서 확인할 수 있어요.',action('견적 받기',go('onboarding','member-4')),btn('내 오더 패스',go('passes','grid')));
      if(screen==='trade-documents'&&state==='denied')return denied();
      if(state==='empty')return empty();
      if(screen==='trade-documents'&&!renderContent)return result('doc','주문을 선택해 주세요','주문별로 발급된 문서를 확인할 수 있어요.',action('거래 문서 보기',documents));
      const {items=[]}=screen==='consultation'?{}:await adapter.request('/purchases',null,life.signal);
      if(!alive())return;
      if(!items.length&&screen!=='customer-orders'&&screen!=='consultation')return empty();
      if(renderContent)return await renderContent({
        items,btn,box,facts,action,note,group,row,heading,render,hero,result,request,
        empty,denied,home,orders,booking,alive,signal:life.signal,orderView,deliveryView,documentView,consultationForm
      });
      if(screen==='customer-orders'&&state==='list'){
        // This projection has no payment, receipt, cancellation or document transport.
        // Reuse the order owner's card, selection, search and filters without action grants.
        root.innerHTML=renderOrderOperations({
          status:()=>'<p class="muted" data-order-status role="status" aria-live="polite"></p>',
          select:()=>'<label hidden><select data-order-select></select></label>',
          button:()=>''
        });
        const shell=prepareOrderPage(page,route,{signal:life.signal});
        const history=mountOrderHistory(shell,{adapter,navigate,signal:life.signal});
        const select=shell.querySelector('[data-order-select]');
        const controls=orderControls(shell,{adapter,onOrders:history.orders,
          read:()=>({orders:items,item:items.find(item=>item.id===select.value),actions:[]})});
        select.onchange=()=>{adapter.selectedPurchaseId=select.value;controls.sync();};
        controls.render();
        shell.querySelector('[data-order-status]').textContent=items.length?'저장된 주문 정보입니다.':'조건에 맞는 주문이 없어요.';
        return;
      }
      if(screen==='customer-orders')return recurringView(items);
      if(screen==='delivery-schedule')return deliveryView(ordersForDelivery(items).filter(entry=>/^\d{4}-\d{2}-\d{2}$/.test(entry.day)));
      const selected=items.find(item=>item.id===adapter.selectedPurchaseId);
      return selected?orderView(selected):empty();
    }catch(error){failure(error);}
  }
  dispose.ready=load();
  return dispose;
}

const scope=':is(#order-app-page,#member-view) .customer';
export const customerCss=`
${scope}{
  --cu-blue:#2854d8;--cu-gray:#5b697d;--cu-line:#e3e9f1;--cu-bg:#f3f5f8;
  --cu-section-gap:16px;--cu-control-gap:8px;
  color:#192230;letter-spacing:-.02em;font-size:15px;line-height:1.5;overflow-wrap:anywhere;
  font-variant-numeric:tabular-nums;box-sizing:border-box;min-width:0
}
${scope}.cu-page,${scope}.cu-library{
  width:100%;max-width:none;margin:0 auto;padding:16px var(--customer-inset,26px) calc(108px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;gap:24px;min-height:0
}
${scope} :is(h1,h2,p,dl,dt,dd,ol,li,form,.page-title){margin:0;padding:0}
${scope} h1{font-size:26px;line-height:36px;letter-spacing:-.05em;font-weight:750}
${scope} h2{font-size:18px;line-height:26px;letter-spacing:-.035em;font-weight:700}
${scope} :is(p,.cu-note){color:var(--cu-gray);font-size:14px;line-height:21px;word-break:keep-all;overflow-wrap:anywhere}
${scope} :is([hidden],.cu-none[hidden]){display:none!important}
${scope} :is(.cu-group,.cu-stack,.cu-request,.cu-columns){display:flex;flex-direction:column;gap:12px;min-width:0}
${scope} .cu-columns,${scope} .cu-stack{gap:var(--cu-section-gap)}
@media(min-width:481px){
 ${scope}.cu-page .cu-columns{display:flex;flex-direction:column;align-items:stretch;gap:20px}
}
${scope} .cu-stack>.cu-group+.cu-facts{border-top:1px solid var(--cu-line);padding-top:var(--cu-section-gap)}
${scope} .cu-group>h2+.cu-note{margin-top:-8px}
${scope} :is(.cu-bar,.cu-hero-top,.cu-id,.cu-month,.cu-actions,.cu-sum,.page-title){display:flex;align-items:center;justify-content:space-between;gap:var(--cu-control-gap)}
${scope} .cu-id{font-size:13px;color:var(--cu-gray);margin-top:-24px;min-height:40px;user-select:text}
${scope} .cu-id+.cu-columns{margin-top:-16px}
:is(#order-single,body)[data-member-tools] ${scope} .cu-id+.cu-columns .cu-actions{padding-inline-end:64px}
${scope} .cu-icon{display:inline-grid;place-items:center;flex:none;line-height:0;vertical-align:middle}
${scope} .cu-icon svg{width:22px;height:22px}
${scope} .cu-plain{border:0;background:none;border-radius:10px;color:var(--cu-blue);min-height:42px;padding:8px 4px;font:inherit;font-weight:600;letter-spacing:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:var(--cu-control-gap)}
${scope} .cu-plain .cu-icon svg{width:16px;height:16px}
${scope} .cu-id button{font-size:13px;flex:none;max-width:45%}
${scope} .btn{width:100%;flex:1 1 0;display:flex;align-items:center;justify-content:center;min-height:50px;font-size:15px;font-weight:650;border:0;border-radius:14px;padding:12px;letter-spacing:-.02em;line-height:22px}
${scope} .btn.primary{background:#315de6;color:white}
${scope} .btn.secondary{background:#f0f3f7;color:#344156}
${scope} .btn:disabled{background:#edf0f5;color:#7c899b;opacity:1;cursor:default}
${scope} .cu-actions{gap:var(--cu-control-gap);flex-wrap:wrap}
${scope} .cu-hero{display:flex;flex-direction:column;gap:8px;border-radius:20px;padding:16px;background:#eff4ff;--accent:var(--cu-blue)}
${scope} .cu-hero.cu-done{background:#edf9f4;--accent:#137557}
${scope} .cu-hero.cu-muted{background:var(--cu-bg);--accent:#485974}
${scope} .cu-hero-top{color:var(--accent);font-size:14px;font-weight:650;justify-content:flex-start;gap:8px}
${scope} .cu-hero>strong{font-size:23px;line-height:32px;letter-spacing:-.045em;font-weight:750;word-break:keep-all}
${scope} .cu-hero p{color:#485974;margin:0}
${scope} .cu-progress{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:12px;list-style:none;gap:4px}
${scope} .cu-progress li{text-align:center;color:#45536a;font-size:13px;position:relative;word-break:keep-all}
${scope} .cu-progress li::before{content:'';display:block;width:100%;background:#d7e0ee;height:5px;border-radius:8px;margin-bottom:8px}
${scope} .cu-progress li.passed::before{background:var(--accent)}
${scope} .cu-progress li.pending::before{background:transparent;box-shadow:inset 0 0 0 1.5px var(--accent)}
${scope} .cu-progress li[aria-current]{color:var(--accent);font-weight:700}
${scope} .cu-facts,${scope}.cu-library dl{display:grid;grid-template-columns:minmax(64px,auto) minmax(0,1fr);gap:12px 16px;align-items:baseline;font-size:15px;line-height:22px}
${scope} dt{color:var(--cu-gray);font-weight:450}
${scope} dd{text-align:right;overflow-wrap:anywhere;color:#212c3d;font-weight:600}
${scope} .cu-count{display:inline-flex;align-items:center;color:var(--cu-blue);background:#edf3ff;border-radius:30px;padding:4px 8px;min-height:26px;font-size:13px;font-weight:650;white-space:nowrap}
${scope} .cu-result{display:flex;flex-direction:column;align-items:center;gap:var(--cu-section-gap);text-align:center;padding-top:clamp(32px,9vh,112px);max-width:360px;margin:0 auto;width:100%}
${scope}:is([data-customer-screen=order-detail],[data-customer-screen=delivery-schedule],[data-customer-screen=trade-documents],[data-customer-screen=customer-orders]) button:focus-visible{outline:revert;outline-offset:revert}
${scope} .cu-result>.cu-facts{width:100%;box-sizing:border-box;text-align:left;background:var(--cu-bg);padding:16px;border-radius:16px}
${scope} .cu-result>.cu-icon{border-radius:50%;padding:18px;background:#ecf2ff;color:var(--cu-blue);margin-bottom:4px}
${scope} .cu-result>.cu-icon svg{width:34px;height:34px}
${scope} .cu-result>h1{font-size:23px;line-height:32px;word-break:keep-all}
${scope} .cu-result p{max-width:265px;margin-bottom:8px;font-size:15px;line-height:23px}
${scope} .cu-label{display:flex;flex-direction:column;gap:var(--cu-control-gap);font-size:14px;font-weight:600}
${scope} .cu-field{appearance:none;box-sizing:border-box;background:#f1f4f8;display:block;width:100%;min-height:54px;border:1px solid transparent;border-radius:14px;color:inherit;font:inherit;letter-spacing:inherit;line-height:24px;font-size:16px;font-weight:500;padding:12px 16px;resize:vertical}
${scope} .cu-field:focus{border-color:var(--cu-blue);outline:0;background:#fff;box-shadow:inset 0 0 0 1px var(--cu-blue)}
${scope} .cu-field[aria-invalid=true]{border-color:#c13145}
${scope} :is(.cu-error,p[role=alert]){color:#ba263c;font-weight:500}
${scope} .cu-picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--cu-control-gap)}
${scope} .cu-picks .btn{min-width:0;border:1px solid transparent;line-height:22px;padding:8px 4px;font-size:15px;word-break:keep-all}
${scope} .cu-picks .btn[aria-pressed=true]{color:white;background:var(--cu-blue);border-color:var(--cu-blue)}
${scope} .cu-slots{grid-template-columns:repeat(2,minmax(0,1fr))}
${scope} .cu-none{grid-column:1/-1;text-align:center}
${scope} :is(.cu-stack,.cu-group)>h2+.cu-picks{margin-top:-8px}
${scope} .cu-stack .cu-request{margin-top:-4px}
${scope} .cu-calendar{border:1px solid var(--cu-line);border-radius:20px;padding:8px;min-width:0}
${scope} .cu-month .cu-count::before{content:"";display:inline-block;vertical-align:middle;width:5px;height:5px;border-radius:50%;background:currentColor;margin-inline-end:4px}
${scope} .cu-month .cu-bar{flex-wrap:wrap;justify-content:center}
${scope} .cu-month h2{white-space:nowrap}
${scope} .cu-month button{flex:none;width:44px;height:44px;font-weight:500;font-size:26px;line-height:28px}
${scope} .cu-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));align-items:center;justify-items:center;row-gap:4px}
${scope} .cu-days .cu-weekday{color:var(--cu-gray);font-size:13px;line-height:32px}
${scope} .cu-days button{color:#364357;font-size:14px;font-weight:500;line-height:20px;width:min(100%,44px);min-width:0;position:relative;min-height:40px}
${scope} .cu-days :nth-child(7n+1){color:#c34552}
${scope} .cu-days button.cu-scheduled{color:var(--cu-blue);font-weight:700;background:#edf3ff}
${scope} .cu-days button.cu-scheduled:after{content:'';position:absolute;bottom:4px;left:50%;transform:translateX(-50%);border-radius:50%;width:5px;height:5px;background:currentColor}
${scope} .cu-days button[aria-pressed=true]{background:#315de6;color:#fff}
${scope} .cu-shipment{background:#f4f7fb;flex-direction:column;align-items:stretch;padding:16px;gap:8px;text-align:left;border-radius:16px;color:inherit}
/* Give the floating member button its own lane beside the last actions.
   The page already reserves scroll padding for the same button. */
:is(#order-single,body)[data-member-tools] ${scope}[data-customer-screen=trade-documents] :is(.cu-edit,.cu-print-actions),
:is(#order-single,body)[data-member-tools] ${scope}[data-customer-screen=delivery-schedule] :is(.cu-calendar+.cu-stack>button,.cu-stack>.cu-group+.cu-group,.cu-edit>.cu-plain),
:is(#order-single,body)[data-member-tools] ${scope}:is([data-customer-screen=delivery-schedule],[data-customer-screen=consultation]) .cu-request>.btn{margin-inline-end:64px;width:auto}
@media(max-height:680px){
 :is(#order-single,body)[data-member-tools] ${scope}:is([data-customer-screen=delivery-schedule],[data-customer-screen=order-detail]) .cu-columns .cu-facts,
 :is(#order-single,body)[data-member-tools] ${scope}[data-customer-screen=trade-documents] .cu-paper>p:last-child,
 :is(#order-single,body)[data-member-tools] ${scope}[data-customer-screen=customer-orders] :is(.cu-actions,.cu-edit>.btn){margin-inline-end:64px;width:auto}
 :is(#order-single,body)[data-member-tools] ${scope} .cu-result>.cu-facts+.btn{width:calc(100% - 64px);align-self:flex-start}
}
${scope} .cu-shipment strong{font-weight:700;font-size:17px}
${scope} .cu-shipment .cu-note{font-weight:450}
${scope} .cu-link{font-weight:650;color:var(--cu-blue);font-size:14px}
${scope} .cu-paper{background:#fff;border:1px solid var(--cu-line);padding:16px;border-radius:18px;box-shadow:0 5px 16px rgba(30,54,90,.04)}
${scope} .cu-paper h2{font-size:22px;line-height:32px}
${scope} .cu-paper .cu-facts{padding:16px 0;border-block:1px dashed #d4dce9;margin:8px 0}
${scope} .cu-paper .cu-icon{background:#eef3ff;color:var(--cu-blue);padding:9px;border-radius:12px}
${scope} .cu-sum strong{font-weight:750;font-size:23px;color:var(--cu-blue);letter-spacing:-.04em}
${scope} .cu-paper>p:last-child{font-size:13px}
${scope}.cu-library .page-title{margin-bottom:0;flex-wrap:wrap;gap:var(--cu-control-gap)}
${scope}.cu-library .cu-order-actions button{font-size:14px}
${scope}.cu-library .page-title+.cu-note{margin-top:-16px}
${scope}.cu-library [data-purchase-operations]{display:flex;flex-direction:column;border:0;padding:0;margin:0;gap:24px;box-shadow:none}
${scope}.cu-library [data-order-form]{display:flex;flex-direction:column;gap:var(--cu-section-gap)}
${scope}.cu-library .order-toolbar-trigger{min-height:56px;height:auto;width:100%;padding:12px 16px;border-radius:14px;text-align:left}
#customer-order-documents{font-family:var(--font,Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans KR",sans-serif)}
${scope}.cu-library .ui-quantity-label,#customer-order-documents [role=option]>span{min-width:0;white-space:normal;overflow-wrap:anywhere;word-break:keep-all;line-height:20px}
${scope}.cu-library [data-order-form] .mf-actions{margin:0}
${scope}.cu-library [data-order-documents]{background:#f4f7fb;padding:16px;border-radius:16px;display:grid;gap:var(--cu-section-gap)}
${scope}.cu-library [data-order-documents] button{background:white}
${scope} :is([data-order-documents],.cu-request,.cu-actions,.cu-field){scroll-margin-bottom:calc(82px + env(safe-area-inset-bottom))}
${scope}.cu-history .cu-tray i{pointer-events:none}
${scope}.cu-library .cu-group .cu-actions button{padding-inline:8px}
${scope}.cu-history .cu-order-actions{margin:0}
${scope}.cu-history .cu-order-actions button{padding:8px;min-height:46px;font-size:14px}
${scope}.cu-history [data-purchase-operations]{border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:16px;box-shadow:none}
${scope}.cu-history .cu-tabs{display:flex;gap:var(--cu-control-gap);flex-wrap:wrap;align-items:center}
${scope}.cu-history .cu-tabs button{border-radius:24px;background:var(--cu-bg);color:#4c5b72;min-height:38px;font-size:14px;flex:1 0 auto;padding:4px 8px;white-space:nowrap}
${scope}.cu-history .cu-tabs button[aria-pressed=true]{background:#244fd2;color:white}
${scope}.cu-history .cu-rows{display:grid;gap:var(--cu-section-gap)}
${scope}.cu-history .cu-order{border:1px solid var(--cu-line);border-radius:18px;padding:16px;display:grid;gap:var(--cu-section-gap);min-width:0}
${scope}.cu-history .cu-order-open{display:grid;gap:var(--cu-section-gap);padding:0;text-align:left;color:inherit;justify-content:stretch}
${scope}.cu-history .cu-order-open:hover{background:none}
${scope}.cu-history .cu-order-open :is(.cu-product,.cu-note){font-size:14px;font-weight:500}
${scope}.cu-history .cu-order-line{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}
${scope}.cu-history .cu-order-line::after{content:'';flex:none;border-width:1.7px 1.7px 0 0;border-style:solid;border-color:#8591a1;width:7px;height:7px;transform:rotate(45deg);margin-left:-4px}
${scope}.cu-history .cu-order-line>strong{font-weight:700;font-size:16px}
${scope}.cu-history .cu-product{display:grid;gap:4px;flex:1 1 auto}
${scope}.cu-history .cu-product strong{font-size:16px;line-height:22px;color:#1c273b}
${scope}.cu-history .cu-product .cu-note{font-size:13px}
${scope}.cu-history .cu-tray{position:relative;isolation:isolate;transform:rotate(-8deg);display:grid;grid-template-columns:repeat(3,13px);grid-template-rows:repeat(2,12px);margin:0 4px 6px 2px}
${scope}.cu-history .cu-tray i{height:17px;width:13px;border-radius:52% 52% 48% 48%/64% 64% 36% 36%;background:radial-gradient(ellipse at 32% 28%,#ffefd3 4%,#f4bb79 52%,#cc7a43 90%);box-shadow:0 2px 4px #71310024}
${scope}.cu-history .cu-tray:after{content:'';position:absolute;inset:80% -2px -7px;border-radius:3px 3px 7px 7px;background:linear-gradient(#9aafe2,#728ac1);box-shadow:0 4px 8px #2339731f}
${scope}.cu-history .cu-order>.cu-actions button{min-height:42px;padding:8px;font-size:14px;border-radius:12px}
${scope}.cu-history .cu-order-owner{background:#f4f7fb;padding:16px;border-radius:14px}
${scope}.cu-history :is([data-order-form],[data-order-documents]){display:grid;gap:16px}
${scope}.cu-history dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:var(--cu-control-gap);font-size:14px}
${scope}.cu-history .cu-order-owner .mf-actions{display:flex;gap:8px;flex-wrap:wrap;margin:0}
${scope}.cu-history .cu-order-owner .btn{min-height:44px;flex-basis:120px;font-size:14px;padding:8px}
${scope}.cu-history .cu-order-owner .btn.secondary{background:white}
${scope}.cu-history .cu-confirm{width:min(360px,calc(100vw - 36px));margin:auto;border:0;border-radius:20px;background:white;padding:24px;color:inherit}
${scope}.cu-history .cu-confirm .cu-note{margin:8px 0 24px}
${scope}.cu-history .cu-confirm::backdrop{background:rgba(24,33,50,.36);backdrop-filter:blur(4px)}
${scope}[data-customer-screen=order-detail] .cu-facts{row-gap:var(--cu-control-gap)}
${scope}[data-customer-screen=delivery-schedule]>.cu-bar{margin-top:-16px}
${scope}.cu-history .cu-order[data-state=RECEIVED] .cu-count{color:#137557;background:#eaf8f1}
${scope}.cu-history .cu-order[data-state=CANCELLED] .cu-count{color:#5c697b;background:#eff1f4}
${scope}.cu-history .cu-order:is([data-state=AWAITING_CASH],[data-state=AWAITING_CARD]) .cu-count{color:#925109;background:#fff3dc}
${scope}.cu-history .cu-order[data-state=CANCELLED] .cu-tray{filter:grayscale(.95)}
${scope}.cu-history .cu-order-open>.cu-order-line,${scope}.cu-history .cu-order-line>*{min-width:0}
${scope}.cu-history .cu-order-line>strong{max-width:45%;word-break:keep-all}
${scope}.cu-page .cu-request [role=alert]{margin:0}
${scope}.cu-page .cu-hero p{margin:0}

@media(max-width:360px){
 ${scope}.cu-history .cu-tabs{gap:4px}
 ${scope}.cu-history .cu-tabs button{padding:4px;font-size:13px}
 ${scope}.cu-history .cu-order{padding:12px}
 ${scope}.cu-history .cu-order-line{gap:8px}
 ${scope}.cu-history .cu-order-line .cu-tray{display:none}
}
@media(max-width:360px){
 ${scope}.cu-page,${scope}.cu-library{padding-inline:16px}
 ${scope} .cu-hero>strong{font-size:21px}
 ${scope} .cu-calendar{padding:4px}
 ${scope} .cu-month{gap:0}
 ${scope} .cu-month .cu-bar{gap:4px}
 ${scope} .cu-month h2{font-size:16px}
}
@media(hover:hover){
 ${scope} .cu-plain:not([aria-pressed=true]):hover{background:#eaf0ff}
 ${scope} .btn.secondary:not([aria-pressed=true]):hover{background:#e6edf8}
}
@media(forced-colors:active){
 ${scope} [aria-pressed=true]{outline:2px solid Highlight}
 ${scope} .cu-progress .passed{color:Highlight}
}
@media print{
 body:has(.customer .cu-paper,.customer [data-order-documents]:not([hidden])) :is(#order-app-header,#order-app-status,.header>[data-app-back],.pm-gooey-menu,.cu-print-actions,.cu-edit,.customer>h1,.cu-library>.page-title,.cu-library>.cu-note,.cu-library>.cu-bar,.cu-library [data-order-form],.cu-library button,.cu-library [data-order-documents]>.cu-group,.cu-history .cu-order-actions,.cu-history .page-title,.cu-history [data-purchase-operations]>.cu-group,.cu-history article:not(:has([data-order-documents]:not([hidden]))),.cu-history button,.cu-history form,.cu-history [data-order-status]){display:none!important}
 ${scope}.cu-page .cu-columns{display:block}
 ${scope} .cu-paper{box-shadow:none}
}
`;
