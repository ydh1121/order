const screenTitles = {'delivery-schedule':'납품 일정','payment-settlements':'결제 및 정산'};
const purchaseStates = {AWAITING_CASH:'입금 대기',AWAITING_CARD:'결제 대기',PAID:'결제 완료',DISPATCHED:'배송 중',RECEIVED:'수령 완료',CANCELLED:'취소'};
const settlementStates = {SETTLEMENT_REVIEW:'정산 검토 대기',SETTLEMENT_REVIEWED:'정산 검토 완료'};
const methodName = method => ({cash:'계좌이체',card:'카드'}[method] || '미확인');
const money = amount => Number.isFinite(amount) ? new Intl.NumberFormat('ko-KR').format(amount)+'원' : '미확인';
const dayOf = raw => /^\d{4}-\d{2}-\d{2}/.test(raw || '') ? raw.slice(0,10) : '';
const dateLabel = date => date ? date.replaceAll('-','.') : '납품일 미정';
// A summary may only address records returned by its own account's body.
// Keep the selection out of the URL, browser history and HTML attributes.
const managementBodies=new WeakMap();

export function ordersForDelivery(purchases) {
  const appointments = [];
  for (const order of purchases) {
    if(order.status === 'CANCELLED') continue;
    const lines=order.lines?.length ? order.lines : [order];
    const occurrences=new Map();
    for(const line of lines){
      const product=line.productName || line.product || order.product;
      const quantity=line.quantity ?? line.deliveryQty ?? order.quantity,day=dayOf(line.serviceDate || order.serviceDate);
      const identity=JSON.stringify([order.id,day,line.lineId ?? line.id ?? [product,quantity]]);
      const index=occurrences.get(identity)||0;occurrences.set(identity,index+1);
      appointments.push({order,product,quantity,day,key:identity+':'+index});
    }
  }
  appointments.sort((a,b)=>(a.day || '9999').localeCompare(b.day || '9999') || a.order.id.localeCompare(b.order.id));
  return appointments;
}
function ui(doc) {
  const el=(tag,label,cls)=>{
    const node=doc.createElement(tag);if(label!==undefined)node.textContent=label;if(cls)node.className=cls;return node;
  };
  const button=(label,act)=>{const b=el('button',label,'btn secondary');b.type='button';b.addEventListener('click',act);return b;};
  const status=(text)=>{const p=el('p',text,'mgmt-status');p.setAttribute('role','status');return p;};
  const facts=entries=>{
    const dl=el('dl',undefined,'mgmt-facts');
    for(const [key,value] of entries){if(value===null||value===undefined||value==='')continue;const row=el('div');row.append(el('dt',key),el('dd',String(value)));dl.append(row);}
    return dl;
  };
  const record=(title,badge,expanded)=>{
    const item=el('details',undefined,'mgmt-row'),head=el('summary');
    head.append(el('strong',title),el('span',badge,'mgmt-badge'));item.append(head);item.open=expanded;return item;
  };
  return {el,button,status,facts,record};
}
function mount({container,screen,adapter,navigate,orderDetail,resumeKey,signal,preview},compact) {
  if(!screenTitles[screen] || !container?.ownerDocument || typeof adapter?.request!=='function')throw Error('MANAGEMENT_CONTEXT_REQUIRED');
  const doc=container.ownerDocument,life=new doc.defaultView.AbortController();
  const {el,button,status,facts,record}=ui(doc);
  const root=el('section',undefined,compact?'mgmt-summary':'mgmt-page');root.setAttribute('aria-label',screenTitles[screen]);container.replaceChildren(root);
  const isDelivery=screen==='delivery-schedule';
  const dispose=()=>{
    if(managementBodies.get(adapter)?.root===root)managementBodies.delete(adapter);
    life.abort();signal?.removeEventListener('abort',dispose);root.remove();
  };
  if(signal?.aborted){dispose();return dispose;}signal?.addEventListener('abort',dispose,{once:true});
  if(!compact)root.append(el('h1',screenTitles[screen]));
  const payments=el('section'),cases=el('section');
  root.append(payments);if(!isDelivery)root.append(cases);
  const alive=()=>!life.signal.aborted && root.parentNode===container;
  const recordKeys=new WeakMap();
  let nextCases=null,focusedKind=null;
  async function open(kind,key,depth=1){
    if(!alive()||!navigate)return;
    const prior=managementBodies.get(adapter);
    if(await navigate({screen,state:isDelivery?'detail':'list'})===false)return;
    const body=managementBodies.get(adapter);
    if(body?.screen===screen&&body.root.ownerDocument===doc)await body.reveal(kind,key,body===prior,depth);
  }
  async function reveal(kind,key,retained,depth){
    const section=kind==='settlements'?cases:payments;
    const active=()=>alive()&&managementBodies.get(adapter)?.root===root;
    if(!active())return;
    let target=section;
    if(key!=null){
      focusedKind=kind;
      await (section===cases?casesReady:ordersReady);
      if(!active())return;
      // A retained page may predate the panel. Re-read through the scoped
      // adapter before choosing a row, including after an account change.
      if(retained)await (section===cases?loadCases():loadPurchases());
      if(!active())return;
      const match=()=>[...section.querySelectorAll('details')].find(row=>recordKeys.get(row)===key);
      // A removed record should not force a scan of the whole account.
      for(let page=1;section===cases&&page<depth&&!match()&&nextCases;page++){
        await nextCases();
        if(!active())return;
      }
      const selected=match();
      for(const row of root.querySelectorAll('details'))row.open=row===selected;
      if(selected)target=selected.querySelector('summary');
      else if(!section.querySelector('[role=status]'))section.append(status('선택한 내역을 찾을 수 없어요.'));
    }
    if(target===section)target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView?.({block:'start',behavior:'instant'});
  }
  function addOrderLink(row,order) {
    if(!navigate)return;
    const actions=el('div',undefined,'mgmt-actions');
    actions.append(button('주문 상세',()=>{adapter.selectedPurchaseId=order.id;navigate(orderDetail?orderDetail(order,recordKeys.get(row)):{screen:'store-purchase',state:'select'});}));row.append(actions);
  }
  function failure(target,retry,error) {
    const text=error.status===403||error.status===401 ? (error.userMessage||'이 계정으로 확인할 수 없어요.') : '내역을 불러오지 못했어요.';
    const group=el('div');group.append(status(text));if(error.status!==403&&error.status!==401)group.append(button('다시 시도',()=>{group.remove();retry();}));target.append(group);
  }
  async function loadPurchases() {
    payments.replaceChildren();if(!compact)payments.append(el('h2',isDelivery?'주문별 납품일':'결제 내역'));
    const loading=status('불러오는 중이에요.');payments.append(loading);
    try{
      const result=await adapter.request('/purchases',null,life.signal);if(!alive())return;loading.remove();
      const orders=result.items || [];
      if(isDelivery) {
        const dated=ordersForDelivery(orders);
        if(compact){
          const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
          const upcoming=dated.filter(d=>d.day>=today && d.order.status!=='RECEIVED');
          if(preview)return preview({el,button,target:payments,open,kind:'delivery',count:upcoming.length,
            rows:upcoming.slice(0,2).map(d=>[dateLabel(d.day),d.product||'주문 상품',d.key])});
          if(upcoming.length){const next=upcoming[0];payments.append(el('strong',dateLabel(next.day)),el('p',next.product||'주문 상품'));}
          else payments.append(status('예정된 납품이 없어요.'));
          return;
        }
        let lastDay=null;
        for(const [index,entry] of dated.entries()){
          if(entry.day!==lastDay){payments.append(el('h3',dateLabel(entry.day),'mgmt-date'));lastDay=entry.day;}
          const row=record(entry.product||'주문 상품',purchaseStates[entry.order.status]||'상태 미확인',index===0);
          recordKeys.set(row,entry.key);
          row.append(facts([['주문 번호',entry.order.id],['수량',entry.quantity],['출고처',entry.order.shipmentOrigin],['운송장',entry.order.tracking]]));
          addOrderLink(row,entry.order);payments.append(row);
        }
        if(!dated.length)payments.append(status('등록된 납품 일정이 없어요.'));
      }else if(compact){
        const waiting=orders.filter(o=>['AWAITING_CASH','AWAITING_CARD'].includes(o.status));
        if(preview)return preview({el,button,target:payments,open,kind:'payments',count:waiting.length,
          rows:waiting.slice(0,2).map(o=>[o.product||'주문 상품',money(o.total),o.id])});
        payments.append(facts([['결제 대기',waiting.length+'건']]));
      }else{
        for(const [index,order] of orders.entries()){
          const row=record(order.product||'주문 상품',purchaseStates[order.status]||'상태 미확인',index===0&&focusedKind!=='settlements');
          recordKeys.set(row,order.id);
          row.append(facts([['주문 번호',order.id],['결제 수단',methodName(order.paymentMethod)],['주문 금액',money(order.total)],['결제 금액',money(order.paid)],...(order.refunded ? [['환불 금액',money(order.refunded)]] : [])]));
          addOrderLink(row,order);payments.append(row);
        }
        if(!orders.length)payments.append(status('결제 내역이 없어요.'));
      }
    }catch(error){if(alive()){loading.remove();failure(payments,loadPurchases,error);}}
  }
  async function loadCases(cursor='',seen=new Set()) {
    if(!cursor){nextCases=null;cases.replaceChildren();if(!compact)cases.append(el('h2','정산 검토'));}
    const loading=status('불러오는 중이에요.');cases.append(loading);
    try{
      if(compact){
        const data=await adapter.roleRequest('?settlements=summary',null,life.signal);
        if(!alive())return;loading.remove();
        const count=Number.isSafeInteger(data.pending)?data.pending:(data.cases || []).filter(item=>item.kind==='delivery' && item.state==='SETTLEMENT_REVIEW').length;
        if(preview){
          const rows=[],seen=new Set();let page=data,depth=1;
          // The summary endpoint owns the count. Pull only enough member-scoped
          // pages to show two pending items, never re-counting completed reviews.
          while(rows.length<Math.min(count,2)){
            if(!page.cases)page=await adapter.roleRequest('?settlements=1&context=1',null,life.signal);
            if(!alive())return;
            for(const entry of page.cases||[]){
              if(entry.kind!=='delivery'||entry.state!=='SETTLEMENT_REVIEW'||seen.has(entry.id))continue;
              seen.add(entry.id);rows.push([entry.businessName||entry.site_id||'정산 내역',dayOf(entry.updated_at)||entry.settlement_id||entry.id,entry.id,depth]);
              if(rows.length>=2)break;
            }
            if(!page.next||seen.has('after:'+page.next)||rows.length>=Math.min(count,2))break;
            seen.add('after:'+page.next);depth++;
            page=await adapter.roleRequest('?settlements=1&context=1&after='+encodeURIComponent(page.next),null,life.signal);
          }
          if(alive())return preview({el,button,target:cases,open,kind:'settlements',count,rows});
          return;
        }
        cases.append(facts([['정산 검토 대기',count+'건'+(!Number.isSafeInteger(data.pending)&&data.next?' 이상':'')]]));return;
      }
      const data=await adapter.roleRequest('?settlements=1&context=1'+(cursor?'&after='+encodeURIComponent(cursor):''),null,life.signal);
      if(!alive())return;loading.remove();
      for(const item of data.cases || []){
        if(item.kind!=='delivery' || !settlementStates[item.state] || seen.has(item.id))continue;
        seen.add(item.id);
        const row=record(item.businessName || item.site_id || '정산 내역',settlementStates[item.state],false);
        recordKeys.set(row,item.id);
        row.append(facts([['검토 번호',item.settlement_id || item.id],['주문 번호',item.order_id],['갱신일',dayOf(item.updated_at)]]));cases.append(row);
      }
      if(data.next && data.next>cursor){
        const more=button('정산 내역 더 보기',()=>nextCases?.());cases.append(more);
        nextCases=()=>{nextCases=null;more.remove();return loadCases(data.next,seen);};
      }else if(!seen.size)cases.append(status('정산 검토 내역이 없어요.'));
    }catch(error){if(alive()){loading.remove();failure(cases,()=>loadCases(cursor,seen),error);}}
  }
  const ordersReady=loadPurchases(),casesReady=isDelivery?null:loadCases();
  if(!compact){
    managementBodies.set(adapter,{root,screen,reveal});
    if(resumeKey!=null)void reveal(isDelivery?'delivery':'payments',resumeKey,false,1);
  }
  dispose.ready=Promise.all(isDelivery?[ordersReady]:[ordersReady,casesReady]);
  return dispose;
}
export function mountManagement(options) {return mount(options,false);}
export function mountManagementSummary(options) {return mount(options,true);}

function clockIcon(parent){
  const ns='http://www.w3.org/2000/svg',doc=parent.ownerDocument;
  const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('account-symbol');path.setAttribute('d','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2');svg.append(path);
  return svg;
}

export function managementPreview({el,button,target,open,kind,count,rows}){
  const delivery=kind==='delivery';
  const label=({delivery:'예정된 납품',payments:'결제 대기',settlements:'정산 검토 대기'})[kind];
  target.className='account-preview';target.dataset.kind=kind;
  const heading=el('header');
  const total=button(count+'건',()=>open(kind));total.className='account-count-link';
  total.setAttribute('aria-label',label+' '+count+'건 보기');
  heading.append(el('h3',label),total);target.append(heading);
  if(!count){
    const empty=el('p',delivery?'예정된 납품이 없어요.':kind==='payments'?'결제를 기다리는 주문이 없어요.':'검토를 기다리는 정산이 없어요.');
    if(delivery)empty.prepend(clockIcon(target));
    target.append(empty);
  }
  for(const [title,meta,key,depth] of rows.slice(0,2)){
    const row=el('article'),link=button('',()=>open(kind,key,depth));
    link.className='account-record-link';
    link.append(el('strong',title),el('span',meta));
    row.append(link);target.append(row);
  }
}

export function mountManagementPanel({id,container,adapter,signal,onNavigate,preview=managementPreview}){
  if(id!=='manage.delivery'&&id!=='manage.payments')throw Error('MANAGEMENT_PANEL_REQUIRED');
  const {el,button}=ui(container.ownerDocument);
  const delivery=id==='manage.delivery',screen=delivery?'delivery-schedule':'payment-settlements';
  const summary=el('section');
  const cta=button(delivery?'납품일정 상세 보기':'결제 및 정산 상세 보기',()=>onNavigate?.({screen,state:delivery?'detail':'list'}));
  container.replaceChildren(summary,cta);
  const dispose=mountManagementSummary({container:summary,adapter,screen,signal,preview,navigate:onNavigate});
  const close=()=>{dispose();cta.remove();summary.remove();};
  close.ready=dispose.ready;
  return close;
}

const managementFocus = `:is(#order-single,body[data-member-tools]) :is(
  [data-obm-page="profile"] .obm-heading,
  .mgmt-page .mgmt-row>summary,
  .opening-date-sheet .wheel-column,
  .saved-quote-panel :is(.sq-archive,.sq-search,.sq-ticket,.sq-all-close,.oq-pass-close,.oq-pass-flip),
  .mgmt-business :is([data-action="research-business-address-search"],[data-action="business-body-cancel"])
):focus-visible:not(:where([aria-invalid=true],.is-error,.has-error,.is-over,[aria-invalid=true] *,.is-error *,.has-error *))`;

export const managementCss = `
.mgmt-page,.mgmt-summary{color:var(--text,#172433);min-width:0;font:400 15px/1.55 var(--font,Pretendard,sans-serif);letter-spacing:normal}
.mgmt-page{box-sizing:border-box;width:min(100%,680px);margin-inline:auto;padding:20px 20px 48px}
.mgmt-page h1{font-size:28px;font-weight:750;line-height:1.35;letter-spacing:-.055em;margin:0}
.mgmt-page h2{font-size:20px;font-weight:700;line-height:1.4;letter-spacing:-.035em;margin:0}.mgmt-page>section+section{margin-top:24px}
.mgmt-date,.obm-panel .account-preview h3{font-size:16px;font-weight:700;line-height:1.5;letter-spacing:-.03em;margin:0}.mgmt-row{border-bottom:1px solid #e4e9ef}
.mgmt-row>summary{display:flex;gap:8px;align-items:center;min-height:64px;cursor:pointer;list-style:none}
.mgmt-row>summary::-webkit-details-marker{display:none}.mgmt-row>summary:after{content:'';box-sizing:border-box;flex:none;width:7px;height:7px;border-right:2px solid #66788c;border-bottom:2px solid #66788c;transform:rotate(45deg);margin:0 4px 4px}
.mgmt-row[open]>summary:after{transform:rotate(225deg);margin-bottom:-3px}
.mgmt-row>summary strong{margin-right:auto;overflow-wrap:anywhere;font-size:15px}.mgmt-badge{background:#edf2ff;color:#2c4fbb;border-radius:20px;padding:4px 9px;font-size:12px;white-space:nowrap}
.mgmt-facts{display:grid;gap:16px;padding:14px;margin:0;background:#f5f7fa;border-radius:12px;font-size:14px;line-height:1.45}
.mgmt-facts>div{display:flex;gap:12px;align-items:baseline;justify-content:space-between}.mgmt-facts dt{color:#6b7684}.mgmt-facts dd{margin:0;font-weight:600;text-align:right;overflow-wrap:anywhere;min-width:0}
.mgmt-page .mgmt-facts dt,.mgmt-summary .mgmt-facts dt{flex:none;white-space:nowrap}
.mgmt-page .mgmt-facts dd,.mgmt-summary .mgmt-facts dd{word-break:keep-all}
.mgmt-summary .mgmt-facts{display:grid;grid-template-columns:minmax(0,1fr);width:100%}
.mgmt-summary .mgmt-facts>div,.mgmt-page .mgmt-facts>div{min-width:0}
.mgmt-page .mgmt-facts{display:grid;grid-template-columns:minmax(0,1fr)}
.mgmt-actions{display:flex;justify-content:flex-end;padding:8px 0 12px}.mgmt-status{font-size:14px;color:#526579;margin:12px 0}
.mgmt-summary{display:grid;gap:6px}.mgmt-summary p{margin:4px 0}.mgmt-summary .mgmt-facts{background:none;padding:5px 0}
.mgmt-page .btn.secondary,.mgmt-summary .btn.secondary,.obm-panel-content:has(.mgmt-summary)>.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:12px 18px;border:0;border-radius:14px;font:inherit;font-size:15px;font-weight:650;line-height:1.35;cursor:pointer;text-align:center;word-break:keep-all;background:var(--surface,#f2f4f6);color:var(--workspace-ink-secondary,#333d4b)}
@media(prefers-reduced-motion:no-preference){
 :is(.mgmt-page,.mgmt-summary,.obm-panel-content:has(.mgmt-summary)) .btn{transition-property:scale,background-color,color,border-color;transition-duration:var(--duration-quick,150ms)}
 :is(.mgmt-page,.mgmt-summary,.obm-panel-content:has(.mgmt-summary)) .btn:active{scale:var(--action-press-scale,.98)}
}
.obm-panel .account-preview .account-symbol{display:inline-block;flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;color:inherit}
.obm-panel .mgmt-summary{display:grid;gap:12px;margin-bottom:16px}
.obm-panel .account-preview{background:transparent;padding:0}
.obm-panel .account-preview header{display:flex;align-items:center;gap:4px;justify-content:space-between;margin-bottom:4px}
.obm-panel .account-preview button{color:inherit;border:0;background:transparent;font:inherit;cursor:pointer}
.obm-panel .account-preview .account-count-link{display:flex;align-items:center;gap:8px;width:auto;min-height:44px;min-width:44px;padding:4px 8px;color:var(--panel-muted,#596577);font-size:16px;font-weight:600}
.obm-panel .account-preview button::after{content:'';width:8px;height:8px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(45deg);box-sizing:border-box}
.obm-panel .account-preview article+article{margin-top:8px}
.obm-panel .account-preview .account-record-link{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 12px;width:100%;min-height:72px;text-align:left;overflow-wrap:anywhere;border-radius:12px;border:1px solid #e1e5eb;padding:12px 16px}
.obm-panel .account-preview .account-record-link::after{grid-column:2;grid-row:1/3;color:var(--panel-muted,#596577)}
.obm-panel .account-preview button:is(:hover,:focus-visible){color:#263854;border-color:#8995a5}
.obm-panel .account-preview button:focus-visible{outline:revert;outline-offset:revert}
.obm-panel .account-preview strong{font-size:16px;line-height:20px;font-weight:650}
.obm-panel .account-preview :is(span,p){font-size:12px;color:var(--panel-muted,#596577);line-height:20px}
.obm-panel .account-preview p{display:flex;align-items:center;gap:8px;margin:8px 0}
.obm-panel .obm-panel-content:has(.mgmt-summary)>.btn{width:100%;min-height:48px;font-size:16px;background:#222832;color:white}
/* Match the reviewed account panels without changing invalid fields or menu navigation. */
@media(forced-colors:none){
  ${managementFocus}{outline:revert;outline-offset:revert}
  ${managementFocus}:where(.sq-ticket){outline-offset:-2px}
}
@media(forced-colors:active){
  ${managementFocus}{outline:2px solid Highlight;outline-offset:2px}
  ${managementFocus}:where(.sq-search,summary){outline-offset:-2px}
}
`;
