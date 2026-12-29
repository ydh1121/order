// Serialized into both product entry points. All prices and orders come from the
// signed adapter (or its isolated QA transport), including quantity changes.
export function openPassOrder({root, trigger, adapter, signal, onPasses}) {
  const doc=root.ownerDocument, win=doc.defaultView;
  if(signal?.aborted||!adapter)return;
  const existing=root.querySelector('#pass-order-dialog');
  if(existing){existing.querySelector('[data-close]').focus();return;}
  const dialog=doc.createElement('dialog');
  dialog.id='pass-order-dialog';
  dialog.setAttribute('aria-labelledby','pass-order-title');
  dialog.innerHTML=`<header><h2 id="pass-order-title">오더 패스로 주문</h2><button type="button" data-close aria-label="닫기" autofocus>×</button></header>
    <section data-cart hidden><label data-pass-field>오더 패스<select data-pass></select></label><label data-line-field>주문 품목<select data-line></select></label>
    <div class="po-item"><div><strong data-name></strong><small data-min></small></div><button type="button" data-add>담기</button><div class="po-stepper" data-stepper hidden>
      <button type="button" data-minus aria-label="수량 줄이기"></button><output data-count aria-live="polite"></output><button type="button" data-plus aria-label="수량 늘리기">+</button></div></div>
    <label data-payment-field>결제 방법<select data-payment><option value="cash">계좌 입금</option><option value="card">카드</option></select></label></section>
    <div data-summary hidden><span>납품 예정일</span><b data-date></b><span>주문 금액</span><strong data-total></strong></div>
    <p data-status role="status"></p><footer><button type="button" data-action hidden></button><button type="button" data-passes hidden>내 오더 패스 보기</button></footer>`;
  root.append(dialog);
  const get=k=>dialog.querySelector('[data-'+k+']'), controller=new win.AbortController();
  const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal:controller.signal});
  const amounts=new Intl.NumberFormat('ko-KR'), unitNames={tray:'판',pack:'팩',box:'상자',piece:'개'};
  const pendingByAdapter=openPassOrder.pendingByAdapter??=new WeakMap();
  let passes=[], count=0, quote=null, previewKey=null, busy=false, phase='loading', holdTimer=0, holdRepeat=0, repeating=false, disposed=false;
  let command=pendingByAdapter.get(adapter)||null;
  const selected=()=>passes[Number(get('pass').value)];
  const offer=()=>selected()?.offers[Number(get('line').value)];
  function options(select,labels){select.replaceChildren(...labels.map((label,i)=>new win.Option(label,String(i))));}
  function stopHold(){win.clearTimeout(holdTimer);win.clearInterval(holdRepeat);}
  function dismiss(restore=true){
    if(disposed)return;
    disposed=true;stopHold();controller.abort();signal?.removeEventListener('abort',leave);
    if(dialog.open)dialog.close();dialog.remove();
    if(restore&&trigger?.isConnected)win.queueMicrotask(()=>{if(!doc.querySelector('dialog[open]'))trigger.focus({preventScroll:true});});
  }
  const leave=()=>dismiss(false);
  function close(){if(!busy||phase!=='submit')dismiss();}
  listen(get('close'),'click',close);
  listen(dialog,'cancel',event=>{event.preventDefault();close();});
  listen(dialog,'close',()=>dismiss());
  listen(dialog,'click',event=>{
    if(event.target!==dialog)return;
    const box=dialog.getBoundingClientRect();
    if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close();
  });
  listen(root,'r3-onboarding-state',leave);listen(root,'order:research-leave',leave);
  signal?.addEventListener('abort',leave,{once:true});
  listen(get('passes'),'click',()=>{dismiss(false);onPasses?.();});
  function status(message){get('status').textContent=message;get('status').hidden=!message;}
  const trash='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></svg>';
  function paint(){
    const current=offer(), editing=phase==='cart', review=phase==='review'||phase==='submit';
    get('cart').hidden=!editing&&!review;
    const readOnly=busy||Boolean(command);
    for(const field of ['pass','line','payment','minus','plus','add'])get(field).disabled=readOnly;
    get('close').disabled=busy&&phase==='submit';
    get('line-field').hidden=!selected()||selected().offers.length<2;
    get('payment-field').hidden=!count;
    if(current){
      const min=current.minQuantity, unit=unitNames[current.unit]||current.unit||'개';
      get('name').textContent=current.label;
      get('min').textContent='최소 '+amounts.format(min)+unit;
      get('count').textContent=amounts.format(count)+unit;
      get('add').hidden=count>0;get('stepper').hidden=!count;
      get('minus').innerHTML=count===min?trash:'−';
      get('minus').setAttribute('aria-label',count===min?'품목 빼기':'수량 줄이기');
      get('plus').disabled=readOnly||count>=10000000;
    }
    get('summary').hidden=!quote||!review;
    if(quote){get('total').textContent=amounts.format(quote.total)+'원';get('date').textContent=quote.serviceDate.replaceAll('-','.');}
    const action=get('action');action.hidden=!['cart','review','submit','retry','resume','done'].includes(phase);
    action.textContent=phase==='done'?'닫기':phase==='retry'?'다시 불러오기':phase==='resume'?'주문 결과 확인':review?(busy?'접수 중…':command?'주문 결과 확인':'주문 접수'):(busy?'금액 확인 중…':'주문 금액 확인');
    action.disabled=busy||(editing&&(!count||adapter.orderReadOnly===true));
    get('passes').hidden=!onPasses||!['empty','done'].includes(phase);
  }
  function changeQuantity(delta){
    if(busy||command||!offer())return;
    const min=offer().minQuantity;
    count=delta>0?(count?Math.min(count+1,10000000):min):(count<=min?0:count-1);
    quote=null;previewKey=null;phase='cart';status('');paint();
  }
  listen(get('add'),'click',()=>{changeQuantity(1);get('plus').focus();});
  for(const [key,delta] of [['minus',-1],['plus',1]]){
    const btn=get(key);
    listen(btn,'pointerdown',event=>{
      stopHold();repeating=false;if(event.button!==0||btn.disabled)return;
      btn.setPointerCapture?.(event.pointerId);
      holdTimer=win.setTimeout(()=>{repeating=true;changeQuantity(delta);holdRepeat=win.setInterval(()=>{if(!count||btn.disabled)stopHold();else changeQuantity(delta);},100);},410);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])listen(btn,type,stopHold);
    listen(btn,'click',event=>{if(!repeating||event.detail===0)changeQuantity(delta);repeating=false;if(!count)get('add').focus();});
  }
  function choosePass(){options(get('line'),selected()?.offers.map(item=>item.label)||[]);resetLine();}
  function resetLine(){count=0;quote=null;previewKey=null;phase='cart';status('');paint();}
  listen(get('pass'),'change',choosePass);listen(get('line'),'change',resetLine);
  const known={PASS_UNAVAILABLE:'패스가 만료되었거나 주문 가능한 규격이 변경됐어요.',OFFER_UNAVAILABLE:'이 규격은 지금 주문할 수 없어요.',QUOTE_EXPIRED_OR_CHANGED:'주문 금액의 유효기간이 지났어요. 다시 확인해 주세요.',ACCESS_DENIED:'이 사업장의 주문 권한이 필요해요.',NO_BUSINESS_MEMBERSHIP:'인증된 사업장이 필요해요.',BUSINESS_VERIFICATION_REQUIRED:'사업장 인증 후 주문할 수 있어요.'};
  const errorText=e=>known[e?.message]||'요청을 확인하지 못했어요. 다시 시도해 주세요.';
  async function load(){
    busy=true;phase='loading';status('오더 패스를 불러오는 중…');paint();
    try{
      const result=await adapter.request('/pass-order-options',null,controller.signal);
      if(disposed)return;
      passes=result.passes;
      if(passes.length){
        const labels=passes.map(pass=>[pass.site,pass.issuedAt?.slice(0,10).replaceAll('-','.')].filter(Boolean).join(' · '));
        const seen=new Map();
        options(get('pass'),labels.map((label,i)=>{
          if(labels.indexOf(label)===labels.lastIndexOf(label))return label;
          const index=(seen.get(label)||0)+1;seen.set(label,index);
          return label+' · '+passes[i].offers[0].label+' ('+index+')';
        }));
        choosePass();
      }else{phase='empty';status('지금 주문할 수 있는 오더 패스가 없어요.');}
    }catch(error){if(!disposed){phase='retry';status(errorText(error));}}
    finally{busy=false;if(!disposed)paint();}
  }
  async function advance(){
    if(busy||disposed||adapter.orderReadOnly===true&&phase!=='retry')return;
    if(phase==='done'){dismiss();return;}
    if(phase==='retry'){await load();return;}
    busy=true;
    try{
      if(phase==='cart'){
        const current=offer(), pass=selected();if(!current||!count)return;
        previewKey??=win.crypto.randomUUID();paint();status('');
        const result=await adapter.request('/purchase-quote',{requestKey:previewKey,expectedRevision:0,sourcePassId:pass.id,siteId:pass.siteId,offerId:current.id,quantity:count},controller.signal);
        if(disposed)return;
        if(!result?.quoteId||result.offerId!==current.id||result.quantity!==count||!Number.isSafeInteger(result.total)||result.total<0||!/^\d{4}-\d{2}-\d{2}$/.test(result.serviceDate))throw Error('INVALID_QUOTE');
        quote=result;phase='review';return;
      }
      if(!command){
        command={requestKey:win.crypto.randomUUID(),action:'create',expectedRevision:0,channel:'store',sourcePassId:selected().id,siteId:selected().siteId,offerId:offer().id,quantity:count,paymentMethod:get('payment').value,serviceDate:quote.serviceDate,acceptedQuoteId:quote.quoteId};
        pendingByAdapter.set(adapter,command);
      }
      phase='submit';paint();status('');
      const {item}=await adapter.request('/purchases',command,controller.signal);
      if(!item?.id||item.sourcePassId!==command.sourcePassId||item.quoteId!==command.acceptedQuoteId||item.quantity!==command.quantity||item.status!==(command.paymentMethod==='cash'?'AWAITING_CASH':'AWAITING_CARD'))throw Error('UNCONFIRMED_PURCHASE');
      pendingByAdapter.delete(adapter);command=null;
      if(disposed)return;
      adapter.selectedPurchaseId=item.id;phase='done';status('주문이 접수됐어요. '+(item.paymentMethod==='cash'?'입금 대기':'카드 결제 대기'));
    }catch(error){
      if(disposed)return;
      if(command&&error.status>=400&&error.status<500){
        pendingByAdapter.delete(adapter);command=null;quote=null;previewKey=null;phase=passes.length?'cart':'retry';
      }else if(command){phase='resume';}
      status(errorText(error));
    }finally{busy=false;if(!disposed)paint();}
  }
  listen(get('action'),'click',advance);
  dialog.showModal();get('close').focus({preventScroll:true});
  if(command){phase='resume';status('직전 주문의 접수 결과를 확인해 주세요.');paint();}else load();
}

export const passOrderCss=`
#pass-order-dialog{box-sizing:border-box;position:fixed;inset:0;width:min(456px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);padding:24px;margin:auto;border:0;border-radius:20px;background:#fff;color:#20272b;box-shadow:0 20px 64px #1824342e;font-family:inherit;font-size:15px}
#pass-order-dialog::backdrop{background:rgb(22 29 36 / 38%);backdrop-filter:blur(3px)}
#pass-order-dialog [hidden]{display:none!important}
#pass-order-dialog *{box-sizing:border-box}
#pass-order-dialog header,#pass-order-dialog .po-item,#pass-order-dialog .po-stepper{display:flex;align-items:center;justify-content:space-between}
#pass-order-dialog header{background:white;color:inherit;padding:0;margin:0 0 20px}
#pass-order-dialog h2{margin:0;font-size:21px;line-height:30px;letter-spacing:-.7px;font-weight:740}
#pass-order-dialog button,#pass-order-dialog select{font:inherit;color:inherit;cursor:pointer}
#pass-order-dialog button{display:grid;place-items:center;border:0;padding:0}
#pass-order-dialog [data-close]{width:40px;height:40px;border-radius:50%;background:transparent;color:#586574;font-size:26px;font-weight:400}
#pass-order-dialog label{display:grid;gap:6px;font-size:13px;line-height:20px;font-weight:650}
#pass-order-dialog select{width:100%;min-width:0;padding:9px 12px;min-height:44px;border:1px solid #ced6df;border-radius:10px;background:white;text-overflow:ellipsis}
#pass-order-dialog [data-cart]{display:grid;gap:14px}
#pass-order-dialog .po-item{padding:14px;gap:10px;background:#f5f7fa;border-radius:14px}
#pass-order-dialog .po-item>div:first-child{min-width:0;display:grid;gap:3px}
#pass-order-dialog .po-item strong{font-size:14px;line-height:21px;overflow-wrap:anywhere}
#pass-order-dialog .po-item small{font-size:12px;line-height:18px;color:#586574}
#pass-order-dialog [data-add],#pass-order-dialog .po-stepper{flex:none;min-height:44px;border-radius:22px;background:#e5ebff;color:#254fc9;font-weight:700}
#pass-order-dialog [data-add]{min-width:66px}
#pass-order-dialog .po-stepper button{width:40px;height:44px;background:transparent;font-size:20px;font-weight:500;touch-action:manipulation;user-select:none}
#pass-order-dialog output{min-width:30px;text-align:center;font-size:13px;font-variant-numeric:tabular-nums}
#pass-order-dialog [data-summary]{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:baseline;border-top:1px solid #e7ebf0;margin-top:16px;padding:16px 0 0;font-size:13px;color:#596879}
#pass-order-dialog [data-summary] :is(strong,b){text-align:right;color:#20272b}
#pass-order-dialog [data-summary] strong{font-size:22px}
#pass-order-dialog [data-status]{font-size:14px;line-height:22px;margin:16px 0;color:#566474}
#pass-order-dialog footer{display:grid;gap:4px;padding:0;background:transparent}
#pass-order-dialog [data-action],#pass-order-dialog [data-passes]{width:100%;min-height:46px;border-radius:10px;font-size:15px;font-weight:700}
#pass-order-dialog [data-action]{margin-top:20px;background:#315dde;color:white}
#pass-order-dialog [data-action]:disabled{background:#edf0f4;color:#657181}
#pass-order-dialog [data-passes]{background:#f0f3f7;color:#364454}
#pass-order-dialog button:disabled,#pass-order-dialog select:disabled{cursor:default;opacity:1}
#pass-order-dialog :focus-visible{outline:0}@media(forced-colors:active){#pass-order-dialog :focus-visible{outline:2px solid Highlight;outline-offset:2px}}
@media(max-width:360px){#pass-order-dialog{padding:16px}#pass-order-dialog .po-item{padding:10px;gap:6px}#pass-order-dialog .po-stepper button{width:36px}}
@media(prefers-reduced-motion:no-preference){#pass-order-dialog .po-stepper{animation:po-step-in .18s ease-out}@keyframes po-step-in{from{opacity:.3;transform:scale(.88);transform-origin:right}to{opacity:1;transform:scale(1)}}}
`;

// Standalone hosts lack the native select styling from the shared motion sheet.
export const orderSelectCss=String.raw`@scope (#pass-order-dialog,#egg-market-chart){
@supports(appearance:base-select) and selector(::picker(select)){
 select:not([multiple]):not([size]),select:not([multiple]):not([size])::picker(select){appearance:base-select}
 select:not([multiple]):not([size])::picker(select){transform-origin:var(--r3-menu-origin,top) left;position-try-fallbacks:flip-block;opacity:0;transform:scale(var(--dropdown-pre-scale,.97));border:1px solid #cbd4df;border-radius:10px;padding:4px;max-height:min(20rem,45dvh);overflow:auto;transition:opacity var(--dropdown-close-dur,150ms) ease-out,transform var(--dropdown-close-dur,150ms) var(--dropdown-ease,ease-out),display var(--dropdown-close-dur,150ms) allow-discrete,overlay var(--dropdown-close-dur,150ms) allow-discrete}
 select:not([multiple]):not([size])::picker(select):popover-open{opacity:1;transform:scale(1);transition-duration:var(--dropdown-open-dur,250ms)}
 @starting-style{select:not([multiple]):not([size])::picker(select):popover-open{opacity:0;transform:scale(var(--dropdown-pre-scale,.97))}}
}
}`;
