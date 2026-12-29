import {mountIssuedPass,issuedPassCss} from './issued-pass.mjs';
import {quoteLockMarkup,mountQuoteLock,quoteLockCss} from './quote-controls.mjs';

// Render only the authorized customer projection. Transport and storage belong to the caller.
export function mountQuoteResult(host, options = {}) {
  const doc = host.ownerDocument;
  const clock = options.now || Date.now;
  const motion = () => !options.reducedMotion?.() && !doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node = (tag, cls, parent) => {
    const el = doc.createElement(tag);
    el.className = 'oq-' + cls;
    if (parent) parent.append(el);
    return el;
  };
  const text = (el, value) => {
    const next = value == null ? '' : String(value);
    if (el.textContent !== next) el.textContent = next;
  };
  const amount = value => {
    if (typeof value !== 'string' || !/^\d{1,100}(\.\d{1,12})?$/.test(value)) return '';
    const [whole, decimal] = value.split('.');
    const fraction = decimal?.replace(/0+$/, '');
    return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '');
  };
  const won = value => amount(value) ? amount(value) + ' 원' : '';
  const dated = value => {
    if (!Number.isFinite(value)) return '';
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(value);
    const fields = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return fields.year + '.' + fields.month + '.' + fields.day;
  };
  let model = null, selection = null, detailRequest = 0, timer = 0, counter = 0;
  let guideSeen = false, dialog = null, activeReel = null;
  const stage = node('article', 'screen');
  stage.setAttribute('data-order-result','');
  const brandFactory=options.brandFactory||doc.defaultView.OrderProductBrand;
  if(options.brand!==false&&(!brandFactory?.createOrderBrand||!brandFactory?.mountOrderBrandElement))throw new TypeError('Pass the canonical product brand factory.');
  const brand=options.brand===false?doc.createElement('div'):brandFactory.createOrderBrand(doc);
  brand.classList.add('oq-brand');brand.hidden=options.brand===false;stage.append(brand);
  let brandMenu=null;
  function syncBrand(context){
    if(brand.hidden){brandMenu?.destroy();brandMenu=null;return;}
    const supplied={...context,authenticated:context.authenticated===true,jelly:options.jelly||context.jelly,reducedMotion:()=>!motion()};
    if(!brandMenu)brandMenu=brandFactory.mountOrderBrandElement(brand,supplied);
    else brandMenu.update(supplied);
  }
  const heading = node('header','heading',stage);
  const lead = node('p','lead',heading), title = node('h2','title',heading);
  const number = node('span','number',heading), unitSpace = node('span','unit-space',heading), unit = node('span','unit',heading);
  const ending = node('p','ending',heading), sub = node('p','sub',heading);
  const swaps=new Map();
  function cancelSwap(line){
    const pending=swaps.get(line);
    if(!pending)return;
    swaps.delete(line);
    pending.animation.cancel();
  }
  function swapLine(line,next,animate,echo){
    if(echo&&swaps.get(line)?.value===next)return;
    cancelSwap(line);
    if(!animate||!line.animate||!line.textContent||!next||line.textContent===next){
      text(line,next);return;
    }
    const rest={opacity:1,transform:'translateY(0)',filter:'blur(0px)'};
    const off=y=>({opacity:0,transform:'translateY('+y+'px)',filter:'blur(2px)'});
    const timing={duration:150,easing:'ease-in-out'};
    const pending={value:next,animation:line.animate([rest,off(-4)],{...timing,fill:'forwards'})};
    swaps.set(line,pending);
    pending.animation.onfinish=()=>{
      if(swaps.get(line)!==pending)return;
      pending.animation.cancel();
      text(line,next);
      pending.animation=line.animate([off(4),rest],timing);
      pending.animation.onfinish=()=>{if(swaps.get(line)===pending)swaps.delete(line);};
    };
  }
  const meta = node('div','meta',stage);
  const dates = Array.from({length:3},()=>node('p','meta-line',meta));
  const plot = node('div','plot',stage);
  plot.setAttribute('role','group'); plot.setAttribute('aria-label','1회 납품가 비교');
  const series = {};
  for (const kind of ['current','proposed']) {
    const button = node('button','series',plot); button.type = 'button'; button.dataset.kind = kind;
    const graphLabel = node('span','graph-label',button);
    const name = node('span','name',graphLabel), price = node('strong','price',graphLabel);
    const priceValue = node('span','price-value',price), priceUnit = node('small','price-unit',price);
    const details = node('span','card-copy',button);
    const detailName = node('b','card-name',details), detailPrice = node('strong','card-price',details);
    const detailValue = node('span','card-value',detailPrice), detailUnit = node('small','card-unit',detailPrice);
    const annual = node('span','annual',details), rate = node('span','rate',details);
    const expiryNote = node('span','expiry-note',details), expiry = node('span',kind==='current'?'volume':'clock',details);
    if(kind==='proposed'){expiry.setAttribute('role','timer');expiry.setAttribute('aria-live','off');}
    const back = node('span','back-label',button);
    button.onclick = () => select(selection === kind ? null : kind);
    series[kind] = {button,name,priceValue,priceUnit,detailName,detailValue,detailUnit,annual,rate,expiryNote,expiry,back};
  }
  const guide = node('button','guide',stage); guide.type = 'button';
  text(guide,'눌러서 상세 가격 보기');
  guide.setAttribute('aria-label','그래프를 눌러 상세 가격을 확인하세요');
  function dismissGuide() {guideSeen = true; guide.hidden = true;}
  guide.onclick = dismissGuide;
  const notice = node('div','notice',stage);
  const note = node('p','note',notice), basis = node('p','basis',notice);
  const expiredDetails=node('button','expired-details',stage);expiredDetails.type='button';expiredDetails.hidden=true;
  text(expiredDetails,'견적 상세보기');expiredDetails.onclick=showExpiredDetails;
  const footer = node('footer','actions',stage);
  const first = node('button','secondary',footer), second = node('button','primary',footer);
  first.type = second.type = 'button';
  const stop = () => {
    clearTimeout(timer);cancelAnimationFrame(counter);
    activeReel?.remove();activeReel=null;series.proposed.priceValue.classList.remove('oq-rolling');
  };
  const clear = () => {
    clearExpiredDetails();detailRequest++;stop();brandMenu?.destroy();brandMenu=null;dialog?.close();
    model=null;selection=null;guide.hidden=true;
    cancelSwap(lead);cancelSwap(ending);host.replaceChildren(); delete host.dataset.state;
    // Remove sensitive text even from detached nodes owned by the controller.
    for(const el of [number,unitSpace,unit,lead,ending,sub,...dates,note,basis,...Object.values(series).flatMap(s => [s.name,s.priceValue,s.priceUnit,s.detailName,s.detailValue,s.detailUnit,s.annual,s.rate,s.expiry,s.expiryNote,s.back])]) text(el,'');
    delete stage.dataset.state;delete stage.dataset.kind;delete stage.dataset.selection;
    for(const {button} of Object.values(series)){
      button.removeAttribute('aria-label');button.removeAttribute('aria-pressed');
      delete button.dataset.front;delete button.dataset.accent;
      button.style.removeProperty('--level');button.style.removeProperty('--grow');
    }
  };

  function showResultDialog(own){
    own.addEventListener('click',event=>{
      if(event.target!==own)return;
      const rect=own.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)own.close();
    });
    if(doc.hasFocus()||doc.defaultView.navigator.userActivation?.isActive===true)own.showModal();
    else{
      const inert=own.getAttribute('inert');own.setAttribute('inert','');
      try{own.showModal();}
      finally{if(inert===null)own.removeAttribute('inert');else own.setAttribute('inert',inert);}
    }
  }
  function showExpiredDetails(){
    if(model?.state!=='expired'||dialog?.open)return;
    dialog=node('dialog','dialog',stage);
    dialog.setAttribute('aria-label','견적 상세보기');
    dialog.dataset.kind='previous';
    const ticket=node('article','previous-pass',dialog);
    const own=dialog,amounts=[];
    // Reuse only what the authorized history graph has already disclosed.
    for(const {button,name,priceValue} of Object.values(series)){
      if(!button.hidden&&priceValue.textContent)amounts.push({label:name.textContent,value:priceValue.textContent});
    }
    mountIssuedPass(doc,ticket,{amounts,validity:note.textContent,
      onClose:()=>own.close(),onConsult:()=>{own.close();options.onAction?.('consult');},
      onSame:()=>{own.close();options.onAction?.('same');}});
    own.addEventListener('close',()=>{ticket.textContent='';own.remove();if(dialog===own)dialog=null;},{once:true});
    showResultDialog(own);
  }
  function clearExpiredDetails(){
    if(dialog?.dataset.kind!=='previous')return;
    dialog.querySelector('.oq-previous-pass').textContent='';
    dialog.close();
  }

  function chooseConditions() {
    if (dialog?.open) return;
    const own=dialog=node('dialog','dialog',stage);
    dialog.classList.add('q1-sku-dialog','ui-transaction-group');
    dialog.dataset.kind='recompare';dialog.setAttribute('aria-label','어떤 조건으로 다시 비교할까요?');
    const label = node('p','dialog-title',dialog); text(label,'어떤 조건으로 다시 비교할까요?');
    for (const [kind,label] of [['new','새로운 견적'],['same','동일한 조건']]) {
      const button = node('button','choice',dialog); button.type='button'; text(button,label);
      button.classList.add('ui-transaction-action');
      if(kind==='same')button.classList.add('ui-transaction-action--primary');
      button.onclick=()=>{own.close();options.onAction?.(kind);};
    }
    own.addEventListener('close',()=>{own.remove(); if (dialog === own) dialog=null;},{once:true});
    showResultDialog(own);
  }
  async function select(kind) {
    if (!model || !['saving','equal','current-lower','offer'].includes(model.state)) return;
    const generation = ++detailRequest;
    if (!guide.hidden) dismissGuide();
    try {
      const fresh = options.onDetail ? await options.onDetail(kind) : model;
      if (generation !== detailRequest) return;
      show(fresh,kind);
      options.onSelected?.(kind);
    } catch (err) {
      if(generation!==detailRequest)return;
      const denied=[401,403].includes(err?.status)||err?.message==='ACCESS_REQUIRED';
      if(denied&&options.onLock){clear();options.onLock(err?.status);return;}
      show({state:denied?'unverified':'unavailable'});
    }
  }
  // Keep a historical graph only if these amounts were already displayed.
  function asExpired(m){
    const expired={state:'expired',issued:m.issued,end:m.end};
    if(model && model.state===m.state && model.end===m.end && model.issued===m.issued &&
       model.current===m.current && model.proposed===m.proposed){
      expired.historyGraph={state:m.state,current:m.current,proposed:m.proposed};
    }
    return expired;
  }
  stage.addEventListener('click',event=>{
    if(selection && !event.target.closest('button, a, input, select, textarea, dialog, [role="button"]'))select(null);
  });
  function tick() {
    clearTimeout(timer);
    if (!model || !Number.isFinite(model.end) || !['saving','equal','current-lower','offer'].includes(model.state)) return;
    const ms = model.end - clock();
    if (ms <= 0) {show(asExpired(model));return;}
    const seconds = Math.ceil(ms/1000);
    const pad = n => String(n).padStart(2,'0');
    text(series.proposed.expiry,Math.floor(seconds/86400)+'일 '+pad(Math.floor(seconds/3600)%24)+'시간 '+pad(Math.floor(seconds/60)%60)+'분 '+pad(seconds%60)+'초');
    timer = setTimeout(tick,Math.min(ms,1000));
  }
  function animatePrice(el,value) {
    const [whole,fraction=''] = value.split('.');
    const scale = 10n**BigInt(fraction.length), target = BigInt(whole+fraction);
    // Port the retained Transitions spinning-counter reel geometry to the graph's
    // single timeline. Money is still exact, including fractional/long prices.
    // The current-price element is never mounted to this decorative renderer.
    const reel=node('span','price-reel');reel.setAttribute('aria-hidden','true');
    el.after(reel);el.classList.add('oq-rolling');activeReel=reel;
    let columns=[];
    const start=performance.now();
    function renderReel(formatted,remainder){
      while(columns.length<formatted.length){
        const col=node('span','reel-cell',reel);const face=node('i','reel-face',col),next=node('i','reel-face',col);
        columns.push({col,face,next});
      }
      let position=0;
      for(let i=formatted.length-1;i>=0;i--){
        const ch=formatted[i],{col,face,next}=columns[i];
        if(!/\d/.test(ch)){col.dataset.separator=ch;face.hidden=next.hidden=true;continue;}
        delete col.dataset.separator;face.hidden=next.hidden=false;
        const fractional=position===0?remainder:0;
        // High places turn during the last fifth before their next decimal carry.
        const tail=position?Number(formatted.slice(i+1).replace(/\D/g,'').slice(0,3).padEnd(3,'0'))/1000:fractional;
        const turn=position?Math.max(0,(tail-.8)*5):fractional;
        for(const [cell,digit,delta] of [[face,Number(ch),turn],[next,(Number(ch)+1)%10,turn-1]]){
          cell.dataset.glyph=String(digit);
          const angle=Math.min(1,Math.abs(delta))*50*Math.PI/180;
          const lift=Math.sign(delta)*Math.sin(angle)/Math.sin(50*Math.PI/180)*.52;
          cell.style.transform='translateY('+(-lift).toFixed(3)+'em) scale('+(1-.3*Math.abs(delta)).toFixed(3)+')';
          cell.style.opacity=String(Math.max(0,1-Math.abs(delta)));
        }
        position++;
      }
    }
    function frame(t) {
      const elapsed=Math.min(1,Math.max(0,(t-start)/1200));
      const fractionDone=Math.round((1-(1-elapsed)**2)*1000000);
      const numerator=target*BigInt(fractionDone),n=numerator/1000000n;
      const formatted=amount(String(n/scale)+(fraction?'.'+String(n%scale).padStart(fraction.length,'0'):''));
      text(el,formatted);series.proposed.button.style.setProperty('--grow',String(fractionDone/1000000));
      if(fractionDone<1000000){renderReel(formatted,Number(numerator%1000000n)/1000000);counter=requestAnimationFrame(frame);}
      else {el.classList.remove('oq-rolling');reel.remove();activeReel=null;}
    }
    frame(start);
  }
  function show(raw,selected=null) {
    detailRequest++; stop();
    const prior = model, lastSelected = selection;
    const available = ['saving','equal','current-lower','offer'];
    let m = raw || {state:'unavailable'};
    if (available.includes(m.state) && Number.isFinite(m.end) && m.end<=clock()) m=asExpired(m);
    // A denied detail can follow an authorized price. Discard even the bar
    // proportions and use only the existing brand context for membership.
    const account=options.brandAccount||doc.defaultView.ORDER_BRAND_ACCOUNT_CONTEXT||{};
    if(m.state==='unverified'){
      clear();
      plot.setAttribute('aria-hidden','true');
      const audience=account.authenticated===true?'unverified':'guest';
      mountQuoteLock(host,quoteLockMarkup(audience),action=>options.onAction?.(action));
      return;
    }
    clearExpiredDetails();model=m;
    const active=available.includes(m.state), detail=active && (selected==='proposed' || selected==='current' && m.current!==undefined);
    selection=detail ? selected : null;
    if (stage.parentNode !== host) host.replaceChildren(stage);
    syncBrand(account);
    plot.setAttribute('aria-hidden','false');
    stage.dataset.state=host.dataset.state=m.state;
    expiredDetails.hidden=m.state!=='expired';
    plot.setAttribute('aria-label',m.state==='expired'?'만료된 견적의 발급 당시 납품가 비교':'1회 납품가 비교');
    stage.dataset.selection=selection||'';
    // The source uses a zoomed price axis. Its two original unequal states
    // span the same reference-relative range (reference is the current price).
    // Project other relative differences continuously; retain a 12% touch target
    // for tiny positive prices, while a genuinely free quote gets no visible bar.
    const graph=active?m:m.state==='expired'&&available.includes(m.historyGraph?.state)?m.historyGraph:null;
    const currentMoney=Number(graph?.current), proposedMoney=Number(graph?.proposed);
    const relativeSpread=currentMoney>0 && Number.isFinite(proposedMoney)
      ? Math.abs(proposedMoney-currentMoney)/currentMoney : 1;
    const shortLevel=Math.min(1,Math.max(.12,1-relativeSpread*5.38));
    const same=prior && prior.state===m.state && prior.proposed===m.proposed && prior.end===m.end && prior.current===m.current;
    const switched=detail && selection!==lastSelected && Boolean(prior) && same;
    if(prior && same && selection!==lastSelected)stage.setAttribute('data-morph','');else if(!prior || !same)stage.removeAttribute('data-morph');
    const reduced=!motion();
    stage.toggleAttribute('data-static',reduced || (!active && m.state!=='no-offer'));
    stage.dataset.kind=m.state==='saving'?'saving':m.state;
    const summaryTitles = {equal:'현재 납품가와\n가격이 동일해요','current-lower':'현재 납품가가\n더 낮아요',offer:'현재 가격 없이\n새 납품가를 확인해요',expired:'견적이 만료됐어요',recompare:'어떤 조건으로\n다시 비교할까요?','no-offer':'길을 잃으셨나요?',unavailable:'견적을 불러올 수 없어요',pending:'납품가를 비교하고 있어요'};
    const labels={equal:'거래 변경 혜택을 확인해 보세요','current-lower':'필요한 납품 조건을 요청해 주세요',offer:'이번 조건의 제안 납품가를 확인하세요.',expired:'새 견적으로 납품가를 확인해 보세요','no-offer':'표시할 견적을 찾을 수 없어요.',unavailable:'사업장과 견적 조건을 확인해 주세요.'};
    const saving = m.state==='saving', numeric=saving && Boolean(amount(m.difference));
    const currentSelected=selection==='current';
    const setHeading=(line,next)=>swapLine(line,next,switched&&!reduced,same&&selection===lastSelected&&!reduced);
    const subject = m.productLabel || '';
    setHeading(lead,numeric ? currentSelected ? '현재 납품가' : subject ? subject+(detail?', 이번 견적으로':' 구매가격') : '이번 견적으로' : '');
    text(number,numeric?amount(m.difference):''); text(unitSpace,numeric?' ':''); text(unit,numeric?'원':'');
    setHeading(ending,numeric?(currentSelected?'높은 가격이에요':'원가를 줄였어요'):'');
    text(title,numeric?'':summaryTitles[m.state]||'견적을 확인해 주세요'); text(sub,numeric?'':labels[m.state]);

    for(const [kind,s] of Object.entries(series)) {
      const rawValue=graph?.[kind];
      const formatted=amount(rawValue);
      s.button.hidden=!formatted;s.button.disabled=!active;
      if(!active && formatted)s.button.setAttribute('tabindex','-1');else s.button.removeAttribute('tabindex');
      const label=kind==='current'?'현재 납품가':graph?.state==='saving'?'최저가':graph?.state==='offer'?'제안 납품가':'검색된 가격';
      text(s.name,label); text(s.detailName,label); text(s.back,label);
      text(s.priceValue,formatted); text(s.detailValue,formatted);
      text(s.priceUnit,formatted?' 원':''); text(s.detailUnit,formatted?' 원':'');
      s.button.dataset.front=String(selection===kind);
      s.button.dataset.accent=String(kind===(graph?.state==='current-lower'?'current':'proposed'));
      s.button.setAttribute('aria-label',(kind==='proposed'?'제안 납품가':label)+' '+won(rawValue)+(!active?'':selection===kind?' 요약 보기':' 상세 보기'));
      s.button.setAttribute('aria-pressed',String(selection===kind));
      const high=graph?.state==='offer'||graph?.state==='equal'||(kind==='current'?graph?.state==='saving':graph?.state==='current-lower');
      s.button.style.setProperty('--level',Number(rawValue)===0?'0':high?'1':String(shortLevel));
      s.button.style.setProperty('--grow','1');
      const annual=active && saving && amount(m.annualSaving) ? '연간 약 '+won(m.annualSaving)+(kind==='current'?' 추가 지출':' 절감') : '';
      text(s.annual,annual);
      const rate=kind==='current' ? amount(m.unitDifference)?'한 판당 '+won(m.unitDifference)+' 더 비싼 가격':amount(m.currentPremium)?'최저가 대비 약 '+m.currentPremium+'% 비싸요':'' : amount(m.savingRate??m.rate)?'절감률 약 '+(m.savingRate??m.rate)+'%':'';
      text(s.rate,active && saving ? rate : '');
      text(s.expiryNote,kind==='proposed' && active && Number.isFinite(m.end)?'견적 만료 시 가격이 변동될 수 있어요':'');
      text(s.expiry,kind==='current'&&active&&formatted&&m.quantityLabel?'1회 납품 '+m.quantityLabel:'');
    }
    guide.style.setProperty('--offer-level',series.proposed.button.style.getPropertyValue('--level'));
    const freshGraph=active && !detail && !same && !reduced && amount(m.proposed);
    if (freshGraph) animatePrice(series.proposed.priceValue,m.proposed);
    for(const [i,v] of (selection==='proposed'?[[m.basis || (m.quantityLabel?'동일한 1회 납품 기준':''),m.quantityLabel].filter(Boolean).join(' / '),dated(m.issued)?'견적 기준일 '+dated(m.issued):'',dated(m.end)?'견적 만료일 '+dated(m.end):'']:['','','']).entries()) text(dates[i],v);
    text(note,active?saving?'최종 가격과 납품 조건은 공급처 확인이 필요해요.':'납품 요청 시 공급 증빙이 필요해요.':m.state==='expired'&&dated(m.end)?(
    Number.isFinite(m.issued)&&m.issued>=-8640000000000000&&m.issued<m.end
      ? '견적 유효기간\n'+dated(m.issued)+' ~ '+dated(m.end)
      : '견적 만료일 '+dated(m.end)):'');
    text(basis,active && Number.isSafeInteger(m.annualCount) && m.annualCount>0 ? '연 '+m.annualCount+'회 납품 기준' : '');
    const keepGuide=same && !guide.hidden;
    guide.hidden=!(active && !detail && !guideSeen && (keepGuide || options.guide===true || m.guide===true));
    if(!guide.hidden&&!keepGuide)options.onGuideSeen?.();
    const buttons=active || m.state==='expired' ? [['consult','상담 예약'],detail?['delivery','납품 요청']:['recompare','다시 비교하기']]:
      m.state==='recompare'?[['new','새로운 견적'],['same','동일한 조건']]:[['back','이전 페이지로 돌아가기']];
    [first,second].forEach((b,i)=>{const choice=buttons[i];b.hidden=!choice;if(!choice)return;
      text(b,choice[1]);b.dataset.action=choice[0];b.onclick=()=>choice[0]==='recompare'?chooseConditions():options.onAction?.(choice[0]);});
    tick();
  }
  return {show,clear,chooseConditions,gate:()=>show({state:'unverified'}),empty:()=>show({state:'no-offer'})};
}

export const quoteResultScreenCss = `
[data-order-result]{--blue:#315de6;--ink:#20272b;--grey:#535f70;--muted:#7a879a;--pad:clamp(16px,6.4%,24px);--tall:clamp(122px,28.63svh,237px);--detail:clamp(164px,32.25svh,267px);position:relative;display:block;isolation:isolate;box-sizing:border-box;width:100%;max-width:590px;height:clamp(640px,100svh,920px);margin:0 auto;padding:0;background:#fff;color:var(--ink);font:400 16px/1.5 var(--font,Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans KR",sans-serif);text-align:center}
[data-order-result] *,[data-order-result] *::before{box-sizing:border-box}
[data-order-result] [hidden]{display:none!important}
[data-order-result] :where(p,h2,footer){margin:0;padding:0;border:0;background:none}
[data-order-result] button{appearance:none;border:0;cursor:pointer;font:inherit;text-transform:none;letter-spacing:inherit;box-shadow:none}
@media(forced-colors:active){[data-order-result] button:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
[data-order-result] .oq-brand{position:absolute;left:24px;right:24px;top:0;width:auto;height:78px;text-align:left;z-index:1}
[data-order-result] .oq-heading{position:absolute;left:var(--pad);right:var(--pad);top:clamp(80px,13.4%,122px);padding:0;display:block;text-align:center;color:var(--ink);font:inherit;background:none}
[data-order-result] .oq-heading>*{padding:0;margin:0;color:inherit}
[data-order-result] .oq-lead{font-size:16px;font-weight:700;line-height:24px;margin-bottom:6px}
[data-order-result] .oq-title,[data-order-result] .oq-ending{font-size:27px;font-weight:700;line-height:1.46;white-space:pre-line;letter-spacing:-.045em}
[data-order-result] .oq-number{display:inline;font-size:44px;font-weight:700;letter-spacing:-.035em;line-height:56px;color:var(--blue);font-variant-numeric:tabular-nums}
[data-order-result] .oq-unit{font-size:28px;font-weight:700;line-height:1;color:var(--blue)}
[data-order-result][data-selection=current] :is(.oq-number,.oq-unit){color:#e53a2b}
[data-order-result] .oq-ending{margin-top:8px}
[data-order-result] .oq-sub{font-size:14px;color:var(--grey);margin:15px 0 0}
[data-order-result] :is(.oq-lead,.oq-title,.oq-number,.oq-unit,.oq-ending,.oq-sub,.oq-rate,.oq-annual,.oq-clock,.oq-expiry-note,.oq-meta-line):empty{display:none}
[data-order-result] .oq-plot{position:absolute;left:var(--pad);right:var(--pad);bottom:170px;height:var(--detail);isolation:isolate;pointer-events:none}
[data-order-result] .oq-series{position:absolute;bottom:0;width:53px;height:calc(var(--tall)*var(--level)*var(--grow));margin:0;padding:0;background:#dadada;color:var(--grey);border:0 solid transparent;border-radius:10px 10px 0 0;pointer-events:auto;box-shadow:0 15px 35px rgba(52,76,123,.035);overflow:visible;min-height:0;max-width:none}
[data-order-result] .oq-series[data-accent=true]{background:var(--blue);color:var(--blue)}
[data-order-result] .oq-series[data-kind=current]{left:calc(50% - 68.5px)}
[data-order-result] .oq-series[data-kind=proposed]{left:calc(50% + 16.5px)}
[data-order-result][data-state=offer][data-selection=""] .oq-series[data-kind=proposed]{left:calc(50% - 26.5px)}
[data-order-result][data-state=offer][data-selection=proposed] .oq-series[data-front=true]{left:15%}
[data-order-result] .oq-graph-label{position:absolute;display:grid;gap:2px;min-width:max-content;bottom:calc(100% + 11px);line-height:20px;font-weight:700}
[data-order-result] [data-kind=current] .oq-graph-label{right:0;text-align:right}
[data-order-result] [data-kind=proposed] .oq-graph-label{left:0;text-align:left}
[data-order-result] .oq-name,[data-order-result] .oq-back-label{font-size:13px;letter-spacing:-.035em}
[data-order-result] .oq-price{font-size:16px;letter-spacing:-.035em;line-height:20px}
[data-order-result] .oq-rolling{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
[data-order-result] .oq-price-reel{display:inline-flex;align-items:center;height:1.25em;vertical-align:bottom;font-variant-numeric:tabular-nums}
[data-order-result] .oq-reel-cell{position:relative;width:1ch;height:1.25em;display:inline-grid;place-items:center;overflow:hidden}
[data-order-result] .oq-reel-cell[data-separator]{width:auto}[data-order-result] .oq-reel-cell[data-separator]::before{content:attr(data-separator)}
[data-order-result] .oq-reel-face{position:absolute;inset:0;display:grid;place-items:center;font:inherit;will-change:transform,opacity}[data-order-result] .oq-reel-face::before{content:attr(data-glyph)}
[data-order-result] .oq-price-unit{font-size:10px;margin-left:1px}
[data-order-result] .oq-card-copy,[data-order-result] .oq-back-label{display:none;position:absolute;inset:0;opacity:0;visibility:hidden;pointer-events:none}
[data-order-result][data-morph]:not([data-static]) .oq-series{transition:height .39s cubic-bezier(.25,.74,.2,1),width .39s cubic-bezier(.25,.74,.2,1),left .39s cubic-bezier(.25,.74,.2,1),border-radius .36s,background-color .34s,border-color .34s}
[data-order-result]:not([data-selection=""]) .oq-graph-label{display:none}
[data-order-result]:not([data-selection=""]) .oq-series{border-radius:18px}
[data-order-result]:not([data-selection=""]) [data-kind=current]{left:0;background:#dadada;color:var(--grey)}
[data-order-result]:not([data-selection=""]) [data-kind=proposed]{background:var(--blue);color:white}
[data-order-result]:not([data-selection=""]) [data-front=false]{height:calc(var(--detail)*.6592)}
[data-order-result][data-selection=proposed] [data-front=false]{width:38.55%}
[data-order-result][data-selection=current] [data-front=false]{left:52%;width:48%}
[data-order-result]:not([data-selection=""]) [data-front=false] .oq-back-label{display:flex;align-items:center;visibility:visible;opacity:1;font-weight:700}
[data-order-result] [data-kind=current] .oq-back-label{justify-content:flex-start;padding-left:6%}
[data-order-result] [data-kind=proposed] .oq-back-label{justify-content:flex-end;padding-right:20%}
[data-order-result]:not([data-selection=""]) [data-front=true]{z-index:2;height:var(--detail);width:70%;border:3px solid;box-shadow:0 10px 24px rgba(44,87,184,.1)}
[data-order-result][data-selection=proposed] [data-kind=proposed]{left:30%;background:white;color:var(--blue);border-color:var(--blue)}
[data-order-result][data-selection=current] [data-kind=current]{left:0;background:#f1f3f6;color:var(--grey);border-color:#818995}
[data-order-result] [data-front=true] .oq-card-copy{display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:1;visibility:visible;padding:8px;line-height:1.45}
[data-order-result][data-morph]:not([data-static]) [data-front=true] .oq-card-copy{animation:oq-detail-in .18s ease-out .39s backwards}
@keyframes oq-detail-in{from{opacity:0;visibility:hidden;transform:translateY(3px)}to{opacity:1;visibility:visible;transform:none}}
[data-order-result] .oq-card-name{font-size:17px;letter-spacing:-.045em;white-space:nowrap}
[data-order-result] .oq-card-price{font-size:27px;letter-spacing:-.045em;line-height:40px;font-weight:700;margin:6px 0 5px;overflow-wrap:anywhere}
[data-order-result] .oq-card-unit{font-size:17px}
[data-order-result] .oq-annual,[data-order-result] .oq-rate{font-size:12px;margin-top:4px;white-space:normal}
[data-order-result] .oq-rate{margin-top:11px}
[data-order-result] [data-kind=proposed] .oq-card-name{color:var(--ink)}
[data-order-result] [data-kind=proposed] .oq-card-copy{justify-content:flex-start;padding-top:clamp(7px,2.7svh,22px)}
[data-order-result] [data-kind=proposed] .oq-card-price{margin:6px 0 1px}
[data-order-result] .oq-expiry-note{position:absolute;bottom:25.8%;font-size:9px;color:var(--muted)}
[data-order-result] .oq-clock{position:absolute;bottom:7.5%;left:7.7%;right:7.7%;height:16%;min-height:26px;border-radius:10px;display:grid;place-items:center;color:#fff;background:var(--blue);font-size:12px;font-weight:700;white-space:nowrap}
[data-order-result] .oq-meta{position:absolute;background:none;top:auto;bottom:calc(178px + var(--detail));right:var(--pad);text-align:right;font-size:11px;line-height:18px;color:var(--muted)}
[data-order-result] .oq-meta-line{margin:0;font:inherit}
[data-order-result] .oq-meta-line:last-child{color:var(--blue)}
[data-order-result] .oq-guide{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(178px + var(--tall) + 58px);border-radius:16px;padding:5px 11px;white-space:nowrap;color:white;background:#374359;font-size:12px;min-height:34px}
[data-order-result] .oq-notice{position:absolute;bottom:108px;left:var(--pad);right:var(--pad);color:var(--muted);font-size:12px;line-height:18px}
[data-order-result] .oq-notice p{margin:0;font:inherit}
[data-order-result] .oq-notice .oq-basis{font-size:10px;line-height:14px;min-height:14px;margin-top:7px}
[data-order-result] .oq-actions{position:absolute;left:var(--pad);right:var(--pad);bottom:30px;display:flex;gap:10px;align-items:center;background:transparent;padding:0;margin:0}
[data-order-result] .oq-actions button{flex:1;min-width:0;height:54px;margin:0;padding:0 6px;border-radius:12px;font:700 17px/1.3 var(--font,Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans KR",sans-serif);letter-spacing:-.045em}
[data-order-result] .oq-secondary{background:#f1f3f6;color:#353e4a}
[data-order-result] .oq-primary{background:var(--blue);color:white}
[data-order-result] .oq-dialog:not([open]){display:none}
[data-order-result] .oq-dialog[data-kind=recompare]{position:fixed;inset:0;margin:auto;max-height:min(92dvh,var(--ui-modal-max-block,92dvh));height:max-content;overflow:auto;overscroll-behavior:contain;box-shadow:0 16px 58px rgb(20 30 48 / 26%);background:#fff;border:0;color:var(--ui-title-color);transform-origin:center}
[data-order-result] .oq-dialog[data-kind=recompare]::backdrop{background:var(--ui-modal-backdrop);backdrop-filter:blur(4px)}
@media(prefers-reduced-motion:no-preference){[data-order-result] .oq-dialog[data-kind=recompare]::backdrop{transition:backdrop-filter var(--ui-modal-fade-open) var(--ui-ease)}}
[data-order-result] .oq-dialog-title{grid-column:1/-1;margin:0;font-weight:var(--type-weight-title);word-break:keep-all}
[data-order-result] .oq-choice{font-size:var(--type-body);font-weight:var(--ui-transaction-weight);line-height:1.4;white-space:nowrap}
[data-order-result] .oq-choice:first-of-type{background:#f1f3f6;color:#20272a}
@media(hover:hover){[data-order-result] .oq-choice:first-of-type:not(:disabled):hover{background:#e7ecf3}}
@media(max-height:720px){[data-order-result] .oq-meta{bottom:calc(164px + var(--detail))}[data-order-result] .oq-heading{top:74px}[data-order-result] .oq-number{font-size:38px;line-height:44px}[data-order-result] .oq-plot{bottom:156px}[data-order-result] .oq-expiry-note{display:none}[data-order-result] .oq-card-price{font-size:22px;line-height:28px}[data-order-result] .oq-annual,[data-order-result] .oq-rate{margin-top:2px}}
@media(prefers-reduced-motion:reduce){[data-order-result] .oq-series,[data-order-result] .oq-card-copy{animation:none!important;transition:none!important}}
[data-order-result].oq-screen[data-state=no-offer] .oq-heading{top:17.75%}
[data-order-result].oq-screen[data-state=no-offer] .oq-sub{display:none}
[data-order-result].oq-screen[data-state=no-offer]::after{
  content:"";position:absolute;left:50%;top:49.4%;transform:translate(-50%,-50%);
  width:22px;height:104px;pointer-events:none;
  background:center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 104'%3E%3Cg fill='%23ffbc70'%3E%3Cpath d='M11 0C4.6 0 .1 5.1 .4 11.4L5 61.7c.3 3.7 2.6 6.3 6 6.3s5.8-2.6 6.1-6.3l4.5-50.3C22 5.1 17.4 0 11 0Z'/%3E%3Ccircle cx='10.5' cy='94' r='9.2'/%3E%3C/g%3E%3C/svg%3E");
}
/* The back card's visible strip is already sized and centered for its label. */
[data-order-result].oq-screen:not([data-selection=""]) [data-front=false] .oq-back-label{flex-direction:column;gap:4px;align-items:center}
[data-order-result].oq-screen .oq-back-label::after{content:"";display:block;flex:none;width:13px;height:13px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'/%3E%3C/svg%3E") center/contain no-repeat}
[data-order-result].oq-screen .oq-name,[data-order-result].oq-screen .oq-back-label{font-weight:400}
[data-order-result].oq-screen[data-selection=proposed] [data-kind=current] .oq-back-label{right:22.178988%;justify-content:center;padding:0;text-align:center}
[data-order-result].oq-screen[data-selection=current] [data-kind=proposed] .oq-back-label{left:37.5%;justify-content:center;padding:0;text-align:center}
/* Expired prices use the issuing graph's original palette and scale. */
[data-order-result].oq-screen[data-state=expired] .oq-heading{top:111px}
[data-order-result].oq-screen[data-state=expired] .oq-plot{top:262px;bottom:auto;height:304px;max-height:calc(100% - 262px - 194px - 36px - 12px)}
[data-order-result].oq-screen[data-state=expired] .oq-series[hidden]+.oq-series[data-kind=proposed]{left:calc(50% - 26.5px)}
[data-order-result].oq-screen[data-state=expired] .oq-series:disabled{cursor:default;opacity:1}
[data-order-result].oq-screen .oq-guide{
  left:calc(50% + 10px);bottom:calc(170px + var(--tall)*var(--offer-level) + 73px);
  transform:none;width:max-content;max-width:calc(50% - 18px);min-height:32px;
  padding:7px 13px;border-radius:15px;font-size:12px;line-height:18px;z-index:1;
  filter:drop-shadow(0 3px 5px rgb(22 31 49 / 12%));
}
[data-order-result].oq-screen .oq-guide::after{
  content:"";position:absolute;top:calc(100% - 1px);left:23px;width:20px;height:10px;
  background:inherit;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 10'%3E%3Cpath d='M0 0h20C14 1 13 6 11 9Q10 10.5 9 9C7 6 6 1 0 0Z'/%3E%3C/svg%3E") center / contain no-repeat;
}
@media(max-height:720px){[data-order-result].oq-screen .oq-guide{bottom:calc(156px + var(--tall)*var(--offer-level) + 73px)}}
@media(prefers-reduced-motion:no-preference){
  [data-order-result].oq-screen[data-morph][data-selection=proposed]:not([data-static]) .oq-meta{
    animation:oq-detail-in .18s ease-out .39s backwards;
  }
}
[data-order-result].oq-screen :is(.oq-meta,.oq-notice){color:#6a778a}
[data-order-result].oq-screen .oq-number{letter-spacing:-2.54px}
[data-order-result].oq-screen .oq-unit-space:not(:empty){font-size:44px;font-weight:700;line-height:56px;letter-spacing:-1.54px;white-space:pre}
[data-order-result].oq-screen .oq-unit{letter-spacing:0}
/* The savings chip and expiry row have independent roles. Keep the timer
   and its helper in normal flow so short screens never stack them on top. */
[data-order-result].oq-screen [data-front=true] .oq-card-copy{
  padding:clamp(8px,2.2svh,18px) 8px clamp(8px,1.6svh,14px);justify-content:center
}
[data-order-result].oq-screen[data-state=saving] .oq-card-name{
  display:flex;align-items:center;justify-content:center;gap:6px;color:var(--ink)
}
[data-order-result].oq-screen[data-state=saving] .oq-card-name::before{
  content:"";display:block;width:24px;height:21px;
  background:center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 40'%3E%3Cpath d='M7 7h16l15 15-14 14L7 19z' fill='%23b4c7ff' transform='rotate(-14 22 21)'/%3E%3Cpath d='M5 11q0-3 3-3h14q2 0 4 2l11 11q3 3 0 6L26 38q-2 2-5 0L7 24q-2-2-2-4Z' fill='%23315de6'/%3E%3Ccircle cx='13' cy='15' r='3' fill='white'/%3E%3Ccircle cx='35' cy='14' r='11' fill='%23ffb51d'/%3E%3Cpath d='M35 8v12m-5-5 5 5 5-5' fill='none' stroke='white' stroke-width='2.7' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
}
[data-order-result].oq-screen[data-state=saving] [data-kind=current] .oq-card-name::before{
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 40'%3E%3Cpath d='M7 7h16l15 15-14 14L7 19z' fill='%23bcc7d6' transform='rotate(-14 22 21)'/%3E%3Cpath d='M5 11q0-3 3-3h14q2 0 4 2l11 11q3 3 0 6L26 38q-2 2-5 0L7 24q-2-2-2-4Z' fill='%23535f70'/%3E%3Ccircle cx='13' cy='15' r='3' fill='white'/%3E%3Ccircle cx='35' cy='14' r='11' fill='%23e53a2b'/%3E%3Cpath d='M35 20V8m-5 5 5-5 5 5' fill='none' stroke='white' stroke-width='2.7' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
}
@media(min-height:786px){
  [data-order-result].oq-screen[data-state=saving] .oq-card-name{flex-direction:column;gap:3px}
  [data-order-result].oq-screen[data-state=saving] .oq-card-name::before{height:29px;width:35px}
}
[data-order-result].oq-screen :is(.oq-annual,.oq-rate){word-break:keep-all;text-wrap:balance;overflow-wrap:anywhere}
[data-order-result].oq-screen .oq-rate:not(:empty){
  display:inline-flex;align-items:center;gap:5px;padding:5px 10px;margin-top:10px;
  background:#315de6;color:#fff;border-radius:18px;font-weight:600
}
[data-order-result].oq-screen [data-kind=current] .oq-rate:not(:empty){background:#111;color:#fff}
[data-order-result].oq-screen [data-kind=current] .oq-rate::before{transform:scaleY(-1)}
[data-order-result].oq-screen :is(.oq-rate,.oq-clock,.oq-volume)::before{
  content:"";display:block;flex:none;width:16px;height:16px;background:currentColor;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3 6 7 7 4-4 7 8m0-7v7h-7'/%3E%3C/svg%3E") center / contain no-repeat
}
[data-order-result].oq-screen [data-kind=proposed] .oq-expiry-note{
  position:static;order:1;margin:5px 0 0;color:#626f82;font-size:10px
}
[data-order-result].oq-screen :is(.oq-clock,.oq-volume):not(:empty){
  position:static;display:flex;justify-content:center;align-items:center;gap:6px;
  margin-top:auto;width:90%;height:auto;min-height:30px;border-top:1px dashed #d3dbea;
  padding-top:10px;background:none;border-radius:0;color:#34445b;font-size:15px;
  font-variant-numeric:tabular-nums;letter-spacing:-.02em;pointer-events:none
}
[data-order-result].oq-screen .oq-volume:empty{display:none}
[data-order-result].oq-screen .oq-volume:not(:empty){
  white-space:normal;word-break:keep-all;overflow-wrap:anywhere;font-weight:700;
  border-top-color:#c5cedb;margin-bottom:10px
}
[data-order-result].oq-screen .oq-volume::before{
  transform:translateY(-1px);
  mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='m3 7 9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5'/%3E%3C/svg%3E")
}
[data-order-result].oq-screen .oq-clock::before{
  mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9.5'/%3E%3Cpath d='M12 6v6l4 2'/%3E%3C/svg%3E")
}
@media(max-height:720px),(max-width:359px){
  [data-order-result].oq-screen .oq-volume:not(:empty){margin-bottom:0}
  [data-order-result].oq-screen [data-front=true] .oq-card-copy{padding:6px}
  [data-order-result].oq-screen .oq-rate:not(:empty){padding:3px 8px;margin-top:5px}
  [data-order-result].oq-screen :is(.oq-clock,.oq-volume):not(:empty){font-size:13px;padding-top:4px;width:96%;gap:4px}
}
@media(max-width:359px){
  [data-order-result].oq-screen .oq-rate:not(:empty){padding-inline:5px;gap:3px}
  [data-order-result].oq-screen :is(.oq-annual,.oq-rate){letter-spacing:-.035em}
}
@media(max-height:720px){[data-order-result].oq-screen .oq-unit-space:not(:empty){font-size:38px;line-height:44px}}
[data-order-result].oq-screen :is(.oq-number,.oq-unit){transition:color 230ms ease}
[data-order-result].oq-screen :is(.oq-unit,.oq-price-unit,.oq-card-unit){white-space:pre}
@media(prefers-reduced-motion:reduce){[data-order-result].oq-screen :is(.oq-number,.oq-unit){transition:none}}
:is(#receipt,[data-state]) > [data-order-result] .oq-dialog[data-kind=recompare][open]{width:min(320px,calc(100% - 32px));max-width:calc(100% - 32px);padding:28px 24px 24px;column-gap:10px;row-gap:28px;border-radius:20px}
:is(#receipt,[data-state]) > [data-order-result] .oq-dialog[data-kind=recompare] .oq-dialog-title{font-size:18px;line-height:26px;text-align:center}
:is(#receipt,[data-state]) > [data-order-result] .oq-dialog[data-kind=recompare] .oq-choice{min-height:48px}
[data-order-result].oq-screen[data-state=expired] .oq-notice{bottom:194px;font-size:12px;line-height:18px}
[data-order-result].oq-screen[data-state=expired] .oq-note{white-space:pre-line}
[data-order-result].oq-screen[data-state=expired] .oq-basis:empty{display:none}
[data-order-result].oq-screen .oq-expired-details{position:absolute;left:50%;bottom:149px;transform:translate(-50%,50%);min-height:44px;padding:0;background:none;color:#535f70;font-size:14px;line-height:18px;white-space:nowrap;text-decoration:none}
@media(max-height:720px){[data-order-result].oq-screen[data-state=expired] .oq-heading{top:94px}[data-order-result].oq-screen[data-state=expired] .oq-plot{top:220px;max-height:calc(100% - 430px)}[data-order-result].oq-screen[data-state=expired] .oq-notice{bottom:166px}[data-order-result].oq-screen .oq-expired-details{bottom:135px}}
@keyframes oq-result-error-enter{
  0%,28%,100%{transform:translate(-50%,-50%)}
  7%{transform:translate(-50%,-58%) rotate(-5deg)}
  14%{transform:translate(-50%,-48%) rotate(4deg) scale(1.03,.97)}
  21%{transform:translate(-50%,-53%) rotate(-2deg)}
}
@media(prefers-reduced-motion:no-preference){
  [data-order-result][data-state=no-offer]:not([data-static])::after{animation:oq-result-error-enter 2.3s ease-in-out infinite}
}
`+issuedPassCss+quoteLockCss;
