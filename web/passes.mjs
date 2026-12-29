const units={tray:'판',pack:'팩',box:'상자',piece:'개'};
const statuses={AWAITING_CASH:['입금 대기','review'],AWAITING_CARD:['결제 대기','review'],PAID:['결제 완료','active'],DISPATCHED:['배송 중','active'],RECEIVED:['수령 확인','active'],CANCELLED:['취소','expired']};
const quantity=(value,unit)=>Number.isFinite(Number(value))?Number(value).toLocaleString('ko-KR')+(units[unit]||'판'):'수량 확인';
const day=value=>String(value||'').slice(0,10).replaceAll('-','.');

/** Public display fields only. Neither an expired quote nor a role label can
 * grant receipt rights; those come from the current purchase actions. */
export function passRows(purchases={},workspace={},now=Date.now()){
  const rows=[],ordered=new Set(),businesses=workspace.businesses||[];
  const quotesById=new Map((workspace.quotes||[]).map(quote=>[quote.id,quote]));
  const siteFields=(org,site,label,business)=>({
    site:String(label),
    siteKey:site?JSON.stringify([org||null,site]):JSON.stringify([null,null,label]),
    siteHint:[business?.branchName,business?.siteName,business?.district,business?.region,business?.road,business?.address]
      .find(text=>typeof text==='string'&&text.trim()&&text.trim()!==label)?.trim()||''
  });
  for(const item of purchases.items||[]){
    if(!item?.id)continue;const [status,tone]=statuses[item.status]||['상태 확인','review'];ordered.add(item.quoteId);
    // Older receipts may have only a local site key. Prefer their linked quote
    // and only infer an organization from membership when the site is unique.
    const quote=quotesById.get(item.quoteId);
    const site=item.targetId||quote?.site_id;
    const org=item.buyerOrgId||(quote?.site_id===site?quote?.org_id:null);
    const candidates=businesses.filter(b=>b.site_id===site&&(!org||org===b.org_id));
    const business=candidates.length===1?candidates[0]:null;
    const location=siteFields(org||business?.org_id,site,business?.businessName||item.target||site||'내 사업장',business);
    const lines=(Array.isArray(item.lines)&&item.lines.length?item.lines:[{productName:item.product,quantity:item.quantity,unit:item.unit||'tray',serviceDate:item.serviceDate}]).map(line=>[String(line.productName||line.product||'주문 품목'),quantity(line.quantity,line.unit),line.serviceDate?'납품 '+day(line.serviceDate):'주문 내역']);
    rows.push({id:String(item.id),purchaseId:String(item.id),revision:item.revision,date:day(item.date||item.createdAt),...location,status,tone,lines,received:item.status==='RECEIVED',canReceive:item.status==='DISPATCHED'&&Array.isArray(item.actions)&&item.actions.includes('receive'),quoteId:item.quoteId||null});
  }
  for(const quote of workspace.quotes||[]){
    if(!quote?.id||ordered.has(quote.id))continue;
    const expired=Boolean(quote.expires_at)&&Date.parse(quote.expires_at)<=now,business=businesses.find(b=>b.org_id===quote.org_id&&b.site_id===quote.site_id);
    const lines=(Array.isArray(quote.lines)&&quote.lines.length?quote.lines:[{productName:quote.productName,quantity:quote.deliveryQty,unit:quote.unit,serviceDate:quote.serviceDate}]).map(line=>[String(line.productName||'발급 견적'),quantity(line.quantity,line.unit),line.serviceDate?'납품 '+day(line.serviceDate):'발급 견적']);
    rows.push({id:'quote:'+quote.id,quoteId:quote.id,date:day(quote.issued_at||quote.serviceDate),...siteFields(quote.org_id,quote.site_id,business?.businessName||quote.businessName||quote.site_id||'내 사업장',business),status:expired?'지난 견적':quote.deliveryState?'납품 요청':'발급 견적',tone:expired?'expired':quote.deliveryState?'booked':'review',lines,received:false,canReceive:false});
  }
  return rows;
}

export function installPassCollection(win=window,bindToolbarMenu,{mountToolbarSelect,adjustRows,sourceName=()=>'service'}={}){
  const active=new Set();
  // One in-memory return to the same account's order. No pass data in the URL.
  let returning;
  function mount(root,state,api,renderer){
    const document=root.ownerDocument,controller=new win.AbortController(),signal=controller.signal,adapter=api.adapter,pending=new Map();let disposeRuntime,disposeSort,disposed=false,generation=0;
    const dispose=()=>{if(disposed)return;disposed=true;generation++;controller.abort();api.signal?.removeEventListener('abort',dispose);disposeSort?.();disposeRuntime?.();active.delete(dispose);};active.add(dispose);api.signal?.addEventListener('abort',dispose,{once:true});
    // Keep the host's existing styles across loading, retry and data paints.
    const sourceStyles=[...root.querySelectorAll('style')];
    const live=()=>!disposed&&!signal.aborted;
    const paint=(state,rows)=>{
      disposeSort?.();disposeRuntime?.();renderer.setRows(rows);root.innerHTML=renderer.render(state);root.prepend(...sourceStyles);
      if(root.querySelector('.pass-search')){
        const style=document.createElement('style');
        style.textContent=`
          .ds .pass-search .quote-search-row{gap:8px;padding:16px 0;scroll-margin-block:8px calc(88px + env(safe-area-inset-bottom))}
          .ds .pass-search .quote-search-row:focus-visible{outline:2px solid var(--order-control-active,#315de6);outline-offset:2px}
          .ds .pass-search .row-copy{overflow-wrap:anywhere;word-break:keep-all}
          .ds .pass-search :is(.pass-branch,.row-copy small){color:#52616f;font-size:14px;font-weight:500;line-height:1.5}
          .ds .pass-search .row-end>span{display:grid;justify-items:end;gap:4px}
          .ds .pass-search .pass-state{font-size:14px;font-weight:600;padding:4px 8px}
        `;
        root.prepend(style);
      }
      let resume;
      if(renderer.screen==='passes'){
        const reminder=root.querySelector('.expired-reminder');
        if(reminder)root.querySelector('.pass-stage').before(reminder);
        if(state!=='loading'){
          if(returning?.adapter===adapter&&returning.id===adapter.selectedPurchaseId&&rows.some(row=>row.purchaseId===returning.id))resume=returning;
          returning=undefined;
        }
        const style=document.createElement('style');
        style.textContent=`
          .ds .passes-page .pass-stage{isolation:isolate}
          .ds .passes-page .pass-stage:not(.is-deck):not(.pass-loading):not([hidden]){
            display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;height:auto
          }
          .ds .passes-page .pass-stage:not(.is-deck):not(.pass-loading)>.order-pass{
            position:relative;inset:auto;width:100%
          }
          .ds .passes-page .expired-reminder{position:static;gap:8px;padding:8px 12px}
          .ds .passes-page .expired-reminder button{min-height:44px}
          .ds .passes-page .expired-reminder button:focus-visible{outline:2px solid white;outline-offset:2px}
          .ds .passes-page .pass-toolbar{
            display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:8px 0
          }
          .ds .passes-page .pass-toolbar>.order-pass-sort{display:flex;flex:1 1 144px;align-items:center;gap:8px;min-width:0;white-space:nowrap}
          .ds .passes-page .order-toolbar-field{width:132px;max-width:100%}
          .ds .passes-page .pass-view{display:inline-flex;flex:none;width:auto;align-items:center}
          .ds .passes-page .pass-view button{width:44px;min-height:44px;padding:0}
          .ds .passes-page .pass-view button[aria-pressed=true]{background:#fff;box-shadow:0 1px 4px #172d561a;color:#2452c3}
          .ds .passes-page .site-chips{
            flex-wrap:nowrap;align-items:center;gap:8px;max-width:100%;overflow-x:auto;
            margin:0 0 16px;padding:0;scrollbar-width:none;scroll-snap-type:x proximity;overscroll-behavior-inline:contain
          }
          .ds .passes-page .site-chips button{
            flex:0 0 auto;align-items:center;max-width:min(100%,240px);min-height:44px;
            padding:8px 12px;border-radius:999px;white-space:nowrap;scroll-snap-align:start
          }
          #order-single .passes-page{padding:24px;box-sizing:border-box}
          #order-single .passes-page .page-title{margin:0 0 16px}
          #order-single .passes-page h1{margin:0;font-family:inherit;font-size:20px;font-weight:700;line-height:1.4;letter-spacing:-.035em}
          .ds .passes-page .collection-search{background:#f2f4f6;border-radius:12px;padding-inline:16px}
          .ds .passes-page .collection-search>summary{min-height:48px;font-size:14px;font-weight:600;gap:8px;color:#455362}
          /* The account panel already supplies a heading and horizontal inset. */
          :is(#order-single,body[data-member-tools]) .obm-panel .passes-page{padding:8px 0 16px}
          :is(#order-single,body[data-member-tools]) .obm-panel .passes-page .page-title:not(:has(button,a)){display:none}
          .ds .passes-page .order-pass-sort{font-size:14px;color:#52616f}
          .ds .passes-page .pass-view{border:0;border-radius:12px;padding:4px;gap:0;background:#f2f4f6}
          .ds .passes-page .pass-view button{border:0;border-radius:9px;background:transparent;color:#576675}
          .ds .passes-page .site-chips button{border:0;background:#f2f4f6;color:#455362;font-size:14px;font-weight:600}
          .ds .passes-page .site-chips button[aria-pressed=true]{background:#eaf0ff;color:#214fc1}
          .ds .passes-page .site-chips::-webkit-scrollbar{display:none}
          #order-app-page .passes-page:has(>.pass-toolbar){display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;align-content:start;gap:16px 8px}
          #order-app-page .passes-page:has(>.pass-toolbar)>*{grid-column:1/-1;margin-block:0}
          #order-app-page .passes-page>.pass-toolbar{display:contents}
          #order-app-page .passes-page:has(>.pass-toolbar)>.page-title{grid-area:1/1;margin:0}
          #order-app-page .passes-page .pass-view{grid-area:1/2;justify-self:end}
          #order-app-page .passes-page .order-pass-sort{grid-column:2;justify-content:end;font-size:0;gap:0}
          #order-app-page .passes-page .order-toolbar-field{width:116px}
          #order-app-page .passes-page>.collection-search:not([open]){grid-column:1;padding-inline:12px;white-space:nowrap}
          #order-app-page .passes-page .collection-search[open]+.pass-toolbar .order-pass-sort{grid-column:1/-1}
          @media(max-width:355px){#order-single #order-app-page .passes-page{padding-inline:16px}}

          .ds .passes-page .order-pass{display:flex;flex-direction:column;align-items:stretch;box-sizing:border-box;min-width:0;mask-image:radial-gradient(circle 5px at 0 calc(100% - var(--pass-stub,44px)),transparent 94%,black 100%),radial-gradient(circle 5px at 100% calc(100% - var(--pass-stub,44px)),transparent 94%,black 100%);mask-composite:intersect;border:0;border-radius:16px;background:#f5f7fa;padding:12px 12px 0;color:#191f28}
          .ds .passes-page .pass-stage:not(.is-deck)>.order-pass{height:auto;min-height:208px}
          .ds .passes-page .pass-stage:not(.is-deck)>.order-pass .pass-marks{width:min(129px,calc(100% - 40px))}
          .ds .passes-page .order-pass>.row:first-child{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:4px 8px;align-items:center}
          .ds .passes-page .order-pass .pass-state{font-size:13px;line-height:18px;font-weight:600;padding:4px 8px;border-radius:6px}
          .ds .passes-page .order-pass .pass-date{font-size:13px;line-height:20px;color:#52616f;font-variant-numeric:tabular-nums;white-space:nowrap}
          .ds .passes-page .order-pass h2{margin:12px 0 4px;font-size:16px;line-height:1.4;letter-spacing:-.035em;word-break:keep-all;overflow-wrap:anywhere}
          .ds .passes-page .order-pass>p{font-size:14px;line-height:1.45;margin:0;color:#52616f;word-break:keep-all;overflow-wrap:anywhere}
          .ds .passes-page .order-pass .pass-quantity{margin:4px 0 12px;font-size:21px;overflow-wrap:anywhere;line-height:1.3;letter-spacing:-.035em}
          .ds .passes-page .order-pass .pass-perforation{position:static;inset:auto;margin:auto 0 0;border:0;border-top:1px dashed #ccd4de}
          .ds .passes-page .order-pass>.row:last-child{position:static;inset:auto}
          .ds .passes-page .pass-open{display:flex;justify-content:space-between;align-items:center;gap:4px;width:100%;min-height:44px;padding:0;border:0;background:transparent;color:#3159c8;font:inherit;font-size:15px;font-weight:600;text-align:start}
          .ds .passes-page .pass-branch{display:block;font-size:14px;line-height:1.5;font-weight:500;color:#52616f}
          .ds .passes-page .pass-stage.is-deck:not([hidden]){
            display:grid;grid-template-columns:minmax(0,1fr);height:auto;margin:8px 0 24px;filter:drop-shadow(0 4px 10px #23364f14)
          }
          .ds .passes-page .pass-stage.is-deck>.order-pass{
            grid-area:1/1;position:relative;inset:auto;display:grid;grid-template-columns:minmax(0,1fr) fit-content(50%);
            grid-template-rows:auto auto 1fr 1px auto;align-items:center;column-gap:8px;
            width:100%;height:auto;min-height:0;padding:16px 16px 0;background:white;
            border:1px solid #dce3ec;visibility:visible;cursor:pointer;--pass-stub:53px;box-shadow:none;
            transform:translateY(calc(min(var(--stack),2)*8px)) scaleX(calc(1 - min(var(--stack),2)*.056));
          }
          .ds .passes-page .pass-stage.is-deck>.order-pass:not([inert]){background:#fff}
          .ds .passes-page .expanded-pass>.ticket-detail{scroll-margin-block:16px}
          .ds .passes-page .ticket-detail .pass-cut span{font-size:13px;color:#52616f}
          .ds .passes-page .pass-stage.is-deck>.order-pass[inert]{
            background:color-mix(in srgb,#e7eef8,#cad7e9 calc((var(--stack) - 1)*100%));
            border-color:#bccce1;mask:none;opacity:clamp(0,3 - var(--stack),1)
          }
          .ds .passes-page .is-deck .order-pass[inert]>*{visibility:hidden}
          .ds .passes-page .is-deck .order-pass>.row:first-child{grid-column:1/-1;justify-content:space-between}
          .ds .passes-page .is-deck .order-pass .pass-state{font-size:15px;font-weight:700;line-height:22px}
          .ds .passes-page .is-deck .order-pass .pass-date{font-size:14px;line-height:22px}
          .ds .passes-page .is-deck .order-pass h2{grid-column:1/-1;margin:16px 0 4px;font-size:21px;line-height:1.4;font-weight:700}
          .ds .passes-page .is-deck .pass-branch{display:inline;margin-inline-start:4px;font-size:15px}
          .ds .passes-page .is-deck .order-pass>p{font-size:16px;line-height:1.5;color:#394858}
          .ds .passes-page .is-deck .order-pass .pass-quantity{margin:0;font-size:23px;line-height:1.4;font-weight:700;text-align:end;font-variant-numeric:tabular-nums}
          .ds .passes-page .pass-stage .order-pass .pass-quantity.pass-note{color:#52616f;font-size:15px;font-weight:500;line-height:1.5}
          .ds .passes-page .is-deck .order-pass .pass-perforation{grid-area:4/1/5/-1;width:100%;margin:0}
          .ds .passes-page .is-deck .order-pass .pass-perforation::before,.ds .passes-page .is-deck .order-pass .pass-perforation::after{content:none}
          .ds .passes-page .is-deck .order-pass .pass-marks{grid-area:5/1;margin:0!important}
          .ds .passes-page .is-deck .order-pass>.row:last-child{grid-area:5/2}
          .ds .passes-page .is-deck .pass-open{gap:4px;min-height:52px;font-size:16px;white-space:nowrap;color:#2352ca}
          .ds .passes-page .is-deck .pass-open svg{color:inherit}
          .ds .passes-page .is-deck .order-pass:is(:hover,:focus-within) .pass-open{text-decoration:underline;text-underline-offset:4px}
          .ds .passes-page .is-deck .order-pass>p,.ds .passes-page .is-deck .pass-quantity{padding-bottom:16px}
          .ds .passes-page .deck-controls:not([hidden]){display:flex;justify-content:center;align-items:center;gap:8px}
          .ds .passes-page .deck-controls .btn{min-width:48px;min-height:44px;padding:8px 12px;color:#35485d;background:#f2f4f6;font-size:15px;font-weight:600}
          .ds .passes-page .deck-position{min-width:48px;text-align:center;color:#455362;font-size:15px;font-variant-numeric:tabular-nums}
          .ds .passes-page .pass-stage[hidden]+.deck-controls{display:none}
          #order-app-page .passes-page .pass-stage.is-deck:has(>[inert])+.deck-controls{margin-top:16px}
          .ds .passes-page .expanded-pass .ticket-detail,.ds .passes-page .empty-ticket{background:#f5f7fa;border-radius:16px}
          .ds .passes-page .expanded-pass .ticket-item{padding:8px 0;gap:4px 8px}
          .ds .passes-page .expanded-pass .ticket-item small{font-size:14px;color:#52616f}
          .ds .passes-page .expanded-pass .pass-state{font-size:14px;font-weight:600;padding:4px 8px}
          .ds .passes-page .expanded-pass>.ticket-detail h2{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin-block:16px 4px;font-size:21px;overflow-wrap:anywhere}
          .ds .passes-page .expanded-pass>.btn{min-height:44px;font-size:14px}
          .ds .passes-page .expanded-pass:not([hidden]){display:flex;flex-wrap:wrap;gap:8px}
          .ds .passes-page .expanded-pass>:not(button){width:100%}
          .ds .passes-page .empty-ticket .btn{background:var(--order-control-active,#315de6);color:white;border:0}
        `;
        root.prepend(style);
        const sort=root.querySelector('[data-sort]');
        if(sort){
          const label=sort.closest('label');
          if(label){const field=document.createElement('div');field.className='order-pass-sort';field.append(...label.childNodes);label.replaceWith(field);}
          if(resume)for(const option of sort.options)option.selected=option.dataset.option===resume.sort;
          disposeSort=mountToolbarSelect?.(sort,bindToolbarMenu,'order-pass-sort','spring');
        }
      }
      const remember=(id,view,site,sort)=>{
        adapter.selectedPurchaseId=id;
        returning={adapter,id,view,site,sort};
      };
      disposeRuntime=renderer.mount(root,state,{...api,signal,passReceipt:receive,remember,resume});
      root.dataset.passDataSource=sourceName(adapter);
    };
    async function receive(pass,button){
      if(!live()||!pass.canReceive||!pass.purchaseId||!Number.isSafeInteger(pass.revision))throw Error('수령 확인 가능한 주문을 다시 불러와 주세요.');
      const key=pass.purchaseId+':'+pass.revision;let command=pending.get(key);
      if(!command){command={action:'receive',id:pass.purchaseId,expectedRevision:pass.revision,requestKey:win.crypto.randomUUID()};pending.set(key,command);}
      const request=async({signal:motionSignal=signal}={})=>{
        const result=await adapter.request('/purchases',command,win.AbortSignal.any?win.AbortSignal.any([signal,motionSignal]):signal);
        if(!live()||motionSignal.aborted)throw new win.DOMException('Aborted','AbortError');
        const item=result?.item;
        if(item?.id!==command.id||item.status!=='RECEIVED'||!Number.isSafeInteger(item.revision)||item.revision!==command.expectedRevision+1)throw Error('수령 결과를 확인하지 못했어요. 다시 시도해 주세요.');
        return item;
      };
      const item=api.motion?.run?await api.motion.run(button,request,{labels:{pending:'수령 확인 중',success:'수령 확인',error:'다시 시도'}}):await request();
      if(!live())throw new win.DOMException('Aborted','AbortError');
      pending.delete(key);return item;
    }
    async function load(){
      const own=++generation;root.dataset.passDataState='loading';
      const placeholders=Array.from({length:3},(_,i)=>({id:'loading-'+i,date:'----.--.--',site:'사업장 견적',status:'불러오는 중',tone:'review',lines:[['주문 품목','—','납품일']]}));
      paint(renderer.screen==='passes'?'loading':'empty',placeholders);
      const stage=root.querySelector('.pass-stage,.pass-search');stage?.setAttribute('aria-busy','true');
      let loading;if(renderer.screen==='search')loading=win.ORDER_COMMON_MOTION?.skeleton(stage);
      try{
        const [purchases,workspace]=await Promise.all([adapter.request('/purchases',null,signal),typeof adapter.roleRequest==='function'?adapter.roleRequest('/workspace',null,signal):Promise.resolve({quotes:[],businesses:[]})]);
        if(!live()||own!==generation)return;
        loading?.destroy();
        let rows=passRows(purchases,workspace);
        if(adjustRows)rows=adjustRows(rows,api,adapter,renderer,state);
        const actual=renderer.screen==='passes'?(rows.length?(state==='deck'?'deck':'grid'):'empty'):(state==='detail'&&!rows.length?'empty':state);
        paint(actual,rows);root.dataset.passDataState='ready';
      }catch(error){
        if(!live()||own!==generation)return;loading?.destroy();disposeSort?.();disposeRuntime?.();disposeRuntime=null;root.dataset.passDataState='error';
        const login=error.status===401||error.code==='AUTHENTICATION_REQUIRED';
        const group=document.createElement('div');group.className='page passes-page';group.style.cssText='display:flex;flex-direction:column;justify-content:flex-start;gap:8px;padding:24px;min-height:0';
        const notice=document.createElement('p');notice.setAttribute('role','alert');notice.style.cssText='width:100%;margin:0 0 8px;text-align:center';notice.textContent=adapter.message?.(error)||'오더 패스를 불러오지 못했어요.';
        const retry=document.createElement('button');retry.type='button';retry.className='btn secondary';retry.textContent='다시 불러오기';retry.addEventListener('click',load,{signal});
        group.append(notice,retry);
        if(login&&api.select){
          const signIn=document.createElement('button');signIn.type='button';signIn.className='btn primary';signIn.textContent='로그인';
          signIn.addEventListener('click',()=>api.select('login','empty'),{signal});group.append(signIn);
        }
        root.replaceChildren(...sourceStyles,group);
      }finally{loading?.destroy();}
    }
    if(api.signal?.aborted){dispose();return dispose;}const ready=load();dispose.ready=ready;return dispose;
  }
  return {mount,destroy(){for(const dispose of [...active])dispose();}};
}

// A display-only pass imprint. No customer details, claim token or redemption
// endpoint are encoded. Interleaved 2 of 5 uses one pair of digits per ten runs.
export function passMarks(id){
  if(!id)return '';
  let hash=0;
  for(const c of String(id))hash=(hash*31+c.codePointAt(0))%1000000;
  const digits=String(hash).padStart(6,'0');
  const itf=['11221','21112','12112','22111','11212','21211','12211','11122','21121','12121'];
  let runs='1111';
  for(let pair=0;pair<6;pair+=2){
    for(let index=0;index<5;index++)runs+=itf[digits[pair]][index]+itf[digits[pair+1]][index];
  }
  runs+='211';
  let bars='',x=69;
  for(let i=0;i<runs.length;i++){
    const width=Number(runs[i]);
    if(i%2===0)bars+='M'+x+' 2h'+width+'v16h-'+width+'Z';
    x+=width;
  }
  return '<svg class="pass-marks" viewBox="0 0 129 20" width="129" height="20" style="display:block;max-width:100%;flex:none;margin:0 0 10px" role="img" aria-label="order.ooo · 계란 · 오더 패스 바코드">'+
    '<text data-pass-logo x="0" y="15" fill="#191f28" font-size="15" font-weight="850" letter-spacing="-.65">Order.</text>'+
    '<g data-pass-material="egg"><path fill="#ffae00" d="M53 2c-3 0-6 6-6 10a6 6 0 0 0 12 0c0-4-3-10-6-10Z"/><path d="M52 6q-2 2-2 5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></g>'+
    '<path data-pass-barcode fill="#20272b" d="'+bars+'"/></svg>';
}

export function passBadge(p,esc){return '<span class="pass-state tone-'+esc(p.tone)+'">'+esc(p.status)+'</span>';}

export function renderPassDetail(p,esc,passMarks,passBadge,site=esc(p.site)){
  return `<article class="nav-ticket ticket-detail tone-${esc(p.tone)}"><div class="row between"><strong>오더 패스</strong>${passBadge(p,esc)}</div><h2>${site}</h2><p>${esc(p.date)}</p>${passMarks(p.id)}<div class="pass-perforation"></div>${p.lines.map(([sku,qty,mode])=>`<div class="ticket-item"><strong>${esc(sku)}</strong><span>${esc(qty)}</span><small>${esc(mode)}</small></div>`).join('')}</article>`;
}

/** A partial tear is only a gesture preview. The stub can leave the ticket
 * only after the existing receipt request validates its acknowledgement. */
export function mountPassTearMotion(root,{signal,confirm,reduced=()=>false}){
  const document=root.ownerDocument,window=document.defaultView,media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const style=document.createElement('style');style.textContent=`.expanded-pass{position:relative}.expanded-pass .pass-perforation:has(.pass-cut){position:relative;display:grid;place-items:center;height:48px;margin-block:14px;border:0}.expanded-pass .pass-perforation:has(.pass-cut)::before{content:"";position:absolute;inset:50% 0 auto;border-top:1px dashed #b7c3d4}.expanded-pass .pass-perforation>.pass-cut{position:relative;width:auto;max-width:calc(100% - 36px);min-height:44px;display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 8px;padding:8px 12px;border-radius:24px;border:1px dashed #8c9db8;background:#f7f9fc;touch-action:pan-y;user-select:none;-webkit-user-select:none}.pass-tear-preview{position:absolute;pointer-events:none;z-index:6;overflow:visible}.pass-tear-preview>.ticket-detail{position:absolute!important;inset:0;margin:0!important;width:100%!important;height:100%!important;box-sizing:border-box;transform-origin:0 50%;pointer-events:none}`;root.prepend(style);
  style.textContent+='.passes-page .site-chips button{display:inline-flex;align-items:baseline;gap:.25em;min-width:0;max-width:100%}.passes-page .pass-site-name,.passes-page .pass-site-hint{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.passes-page .pass-site-hint{flex:none;max-width:52%}';
  let area=null,drag=null,preview=null,suppressClick=false;
  const moving=()=>!reduced()&&!media?.matches;
  function reset(){
    const item=preview;preview=null;if(!item)return;
    item.ticket.style.opacity=item.opacity;item.animation?.cancel();item.layer.remove();item.resolve?.();
  }
  function create(){
    if(preview)return preview;if(!area||!moving())return null;
    const ticket=area.querySelector('.ticket-detail'),cut=ticket?.querySelector('.pass-perforation'),box=ticket?.getBoundingClientRect(),parent=area.getBoundingClientRect();
    if(!box?.width||!box.height||!cut)return null;
    const scale=parent.width&&area.offsetWidth?parent.width/area.offsetWidth:1,width=box.width/scale,height=box.height/scale,split=(cut.getBoundingClientRect().top+cut.getBoundingClientRect().height/2-box.top)/scale;
    const layer=document.createElement('div');layer.className='pass-tear-preview';layer.setAttribute('aria-hidden','true');layer.inert=true;layer.dataset.phase='preview';
    Object.assign(layer.style,{left:(box.left-parent.left)/scale+'px',top:(box.top-parent.top)/scale+'px',width:width+'px',height:height+'px'});
    const halves=['upper','lower'].map(part=>{const clone=ticket.cloneNode(true);clone.dataset.passTearPart=part;clone.removeAttribute('id');for(const child of clone.querySelectorAll('[id]'))child.removeAttribute('id');clone.inert=true;layer.append(clone);return clone;});
    const item={ticket,layer,upper:halves[0],lower:halves[1],width,height,split,opacity:ticket.style.opacity,animation:null,resolve:null};preview=item;
    area.append(layer);ticket.style.opacity='0';return item;
  }
  function draw(progress,direction=1){
    const item=create();if(!item)return;progress=Math.max(0,Math.min(.88,progress));
    const edge=[];for(let x=0;x<item.width;x+=8)edge.push(x+'px '+(item.split+(x<progress*item.width?(Math.round(x/8)%2?3:-3):0))+'px');edge.push(item.width+'px '+item.split+'px');
    item.upper.style.clipPath='polygon(0 0,100% 0,'+edge.slice().reverse().join(',')+')';
    item.lower.style.clipPath='polygon('+edge.join(',')+',100% 100%,0 100%)';
    item.lower.style.transform='translate('+direction*progress*18+'px,'+progress*10+'px) rotate('+direction*progress*4+'deg)';item.layer.dataset.progress=String(progress);
  }
  function attach(next){
    reset();area=next;const cut=area.querySelector('[data-action="tear-ticket"]'),line=area.querySelector('.ticket-detail .pass-perforation');if(cut&&line)line.append(cut);
  }
  root.addEventListener('pointerdown',event=>{
    const cut=event.target.closest('[data-action="tear-ticket"]');if(!cut||cut.disabled||!event.isPrimary||event.button!==0)return;
    reset();drag={cut,id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};suppressClick=false;cut.setPointerCapture?.(event.pointerId);
  },{signal});
  root.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(Math.abs(dy)>=24&&Math.abs(dy)>Math.abs(dx)){drag=null;reset();return;}
    if(Math.abs(dx)<3)return;drag.moved=true;event.preventDefault();draw(Math.abs(dx)/48,Math.sign(dx)||1);
  },{signal});
  root.addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y,accepted=Math.abs(dx)>=48&&Math.abs(dy)<24;
    suppressClick=drag.moved;drag=null;if(accepted){draw(.82,Math.sign(dx)||1);confirm();}else reset();
  },{signal});
  root.addEventListener('pointercancel',()=>{suppressClick=Boolean(drag?.moved);drag=null;reset();},{signal});
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if(action==='tear-ticket'){
      if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();return;}
      draw(.25);
    }else if(['cancel-tear','close-ticket'].includes(action))reset();
  },{capture:true,signal});
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&area?.querySelector('.tear-confirm:not([hidden])'))reset();},{capture:true,signal});
  const stop=()=>{drag=null;reset();};window.addEventListener('resize',stop,{signal});
  signal.addEventListener('abort',()=>{stop();style.remove();},{once:true});
  function complete(){
    if(!moving()){reset();return Promise.resolve();}
    draw(.88);const item=preview;if(!item?.lower.animate){reset();return Promise.resolve();}
    item.layer.dataset.phase='acknowledged';
    return new Promise(resolve=>{
      item.resolve=resolve;item.animation=item.lower.animate([{transform:item.lower.style.transform,opacity:1},{transform:'translate(44px,110px) rotate(14deg)',opacity:0}],{duration:380,easing:'cubic-bezier(.22,.7,.3,1)',fill:'both'});
      item.animation.finished.then(()=>{if(preview===item)reset();else resolve();},()=>{if(preview===item)reset();else resolve();});
    });
  }
  return {attach,reset,complete};
}


/** Own the shortcut only while this collection and its active surface are visible. */
export function mountPassPaletteShortcut(root,signal){
  const doc=root.ownerDocument;
  const details=root.querySelector('.collection-search');
  const input=details?.querySelector('input');
  if(!input)return;
  const hidden='[hidden],[inert],[aria-hidden="true"]';
  const editor='input,textarea,select,[role="textbox"],[role="combobox"]';
  const overlays='[popover],dialog[open],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]';
  const visible=element=>!element.closest(hidden)&&element.getClientRects().length>0&&doc.defaultView.getComputedStyle(element).visibility==='visible';
  doc.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()!=='k'||event.ctrlKey===event.metaKey||event.altKey||event.shiftKey||event.repeat||event.isComposing||event.defaultPrevented)return;
    if(event.composedPath().some(node=>node.isContentEditable||node.matches?.(editor)))return;
    if(!details.isConnected||!visible(details))return;
    for(const layer of doc.querySelectorAll(overlays)){
      if(!layer.contains(details)&&visible(layer))return;
    }
    event.preventDefault();
    details.open=true;
    input.focus();
  },{signal});
}

/** One ordered, account-scoped collection. The host supplies the existing
 * UI primitives, deck gestures and navigation. No data lives in this module. */
export function createWalletRenderer(w,U,controls,{screen='passes',searchQuery}={}){
  const {esc,icon,button}=U, {document,AbortController}=w;
  let passes=[], sites=[], dictionary=[];
  function setRows(rows){
    passes=rows;sites=siteChoices();
    dictionary=[...new Set(passes.flatMap(p=>[p.site,p.date,p.status,...p.lines.flatMap(([sku,,mode])=>[sku,mode])]))];
  }
  const keyForSite=pass=>pass.siteKey||JSON.stringify([null,null,pass.site]);
  function siteChoices(){
    const bySite=new Map(passes.map(pass=>[keyForSite(pass),pass]));
    const groups=new Map();
    for(const [key,pass] of bySite){
      if(!groups.has(pass.site))groups.set(pass.site,[]);
      groups.get(pass.site).push(key);
    }
    for(const group of groups.values())group.sort();
    return Array.from(bySite,([key,pass])=>{
      const group=groups.get(pass.site);
      let hint='';
      if(group.length>1||pass.site==='전체'){
        const uniqueHint=pass.siteHint&&group.filter(id=>bySite.get(id).siteHint===pass.siteHint).length===1;
        hint=uniqueHint?pass.siteHint:'사업장 '+(group.indexOf(key)+1);
      }
      return [key,pass.site,hint];
    });
  }

  function passSite(p){
    const hint=sites.find(([key])=>key===keyForSite(p))?.[2];
    return esc(p.site)+(hint?' <span class="pass-branch">'+esc(hint)+'</span>':'');
  }
  const passById=id=>passes.find(p=>p.id===id);
  const summary=p=>p.lines.map(line=>line[0]).join(' · ');
  const expireNotice=()=>'<aside class="expired-reminder" role="status"><span>지난 견적은 가격이 달라질 수 있어요.<br>새 견적을 확인해 주세요.</span><button data-action="dismiss-expired">확인했어요</button></aside>';
  function brandDots(){return '<span class="pass-dots" aria-hidden="true"><i></i><i></i><i></i></span>';}
  function roleButton(menu,label){return button(label,'work-'+menu,'text');}
  const badge=p=>passBadge(p,esc);
  function passCard(p,index){return `<article class="order-pass nav-ticket tone-${esc(p.tone)}" data-pass-id="${esc(p.id)}" style="--index:${index}" tabindex="0"><div class="row between">${badge(p)}<time class="pass-date">${p.purchaseId?"주문":"견적"} · ${esc(p.date)}</time></div><h2>${passSite(p)}</h2><p>${esc(summary(p))}</p><strong class="pass-quantity${p.lines[0][1]==="수량 확인"||p.lines.length>1?" pass-note":""}">${p.lines.length>1?'복합 주문':esc(p.lines[0][1])}</strong>${passMarks(p.id)}<div class="pass-perforation"></div><div class="row between"><button class="pass-open t-learn" data-action="pass-detail" aria-label="${esc(p.site)} ${esc(p.date)} ${p.purchaseId?"주문":"견적"} 상세 보기"><span>상세 보기</span>${icon('next',18)}</button></div></article>`;}
  const ticketDetail=p=>renderPassDetail(p,esc,passMarks,passBadge,passSite(p));
  function collectionPicker(){return `<div class="pass-toolbar"><label>정렬 <select aria-label="오더 패스 정렬" data-sort><option data-option="recent">최근 날짜순</option><option data-option="old">이전 날짜순</option><option data-option="site">사업장순</option></select></label><div class="segmented pass-view"><button data-view="grid" aria-label="격자 보기">${icon('grid',18)}</button><button data-view="deck" aria-label="카드 넘기기">${icon('deck',18)}</button></div></div>${sites.length>1?`<div class="site-chips" aria-label="사업장 필터">${[['전체','전체',''],...sites].map(([key,label,hint],i)=>`<button data-site="${esc(key)}" title="${esc(hint?label+' · '+hint:label)}" aria-pressed="${i===0}"><span class="pass-site-name">${esc(label)}</span>${hint?`<span class="pass-site-hint"> · ${esc(hint)}</span>`:''}</button>`).join('')}</div>`:''}`;}
  const matches=(p,terms)=>terms.every(t=>[p.site,p.date,p.status,...p.lines.flat()].some(v=>v.includes(t)));
  function tag(text){return `<button class="search-tag" data-tag="${esc(text)}" aria-label="${esc(text)} 태그 제거"><span class="pass-tag-label">${esc(text)}</span>${icon('close',16)}</button>`;}
  function quoteRow(p){return `<button class="quote-search-row t-learn" data-detail="${esc(p.id)}"><span class="row-copy"><strong>${passSite(p)}</strong><small>${esc(summary(p))} · ${p.lines.length>1?p.lines.length+"개 품목":esc(p.lines[0][1])}</small></span><span class="row-end"><span>${badge(p)}<time>${esc(p.date)}</time></span>${icon('next',16)}</span></button>`;}
  function results(terms,items=passes){
    const rows=items.filter(p=>matches(p,terms));
    return `<div class="row between results-label"><h2>${terms.length||items!==passes?'검색 결과':'최근 견적'}</h2><span class="muted small">${rows.length}개</span></div>${rows.map(quoteRow).join('')||'<p class="muted">이 태그를 모두 포함하는 오더 패스가 없어요.</p><button type="button" class="btn text" data-action="clear-tags">태그 지우기</button>'}`;
  }
  function palette({terms=[],keyword='',suggestions=false,items=passes}={}){
    return `<section class="pass-search"><div class="search-input-wrap"><div class="tag-field"><div class="tag-list">${terms.map(tag).join('')}</div><input role="combobox" aria-label="오더 패스 검색 태그" aria-autocomplete="list" aria-expanded="${suggestions}" placeholder="${terms.length?'':'견적 검색'}" value="${esc(keyword)}"><button class="icon-btn" data-action="run-search" aria-label="검색 태그 선택">${icon('search',20)}</button></div><div class="tag-suggestions scrollbar-select t-dropdown ${suggestions?'is-open':''}" role="listbox" aria-label="검색 태그" ${suggestions?'':'inert'}>${(suggestions?dictionary.filter(t=>t&&t.includes(keyword)):dictionary).map(t=>`<button role="option" data-suggestion="${esc(t)}">${esc(t)}</button>`).join('')}</div></div><div class="search-results" aria-live="polite">${results(terms,items)}</div><div data-search-detail hidden></div></section>`;
  }
  function roleLinks(root,signal,api){
    root.addEventListener('click',event=>{
      const action=event.target.closest('button')?.dataset.action;
      if(action?.startsWith('work-'))api.select('role-work',action.slice(5));
    },{signal});
  }
  function wirePalette(root,signal){
    const input=root.querySelector('.tag-field input'),suggest=root.querySelector('.tag-suggestions');
    if(!input)return;
    const tagList=root.querySelector('.tag-list'),result=root.querySelector('.search-results'),detail=root.querySelector('[data-search-detail]');
    const ids=()=>[...tagList.querySelectorAll('[data-tag]:not([data-r3-removing])')].map(b=>b.dataset.tag);
    suggest.id=U.uid('pass-suggestions');input.setAttribute('aria-controls',suggest.id);
    const popup=w.ORDER_COMMON_MOTION?.dropdown(suggest,{trigger:input,signal});
    function show(open){if(popup)popup.set(open);else{suggest.classList.toggle('is-open',open);suggest.inert=!open;input.setAttribute('aria-expanded',String(open));}}
    function options(){return dictionary.filter(t=>!ids().includes(t)&&t.includes(input.value.trim()));}
    function refresh(){input.placeholder=ids().length?'':'견적 검색';result.innerHTML=results(ids());detail.hidden=true;result.hidden=false;}
    function populate(){suggest.innerHTML=options().map(t=>`<button role="option" data-suggestion="${esc(t)}">${esc(t)}</button>`).join('');show(Boolean(options().length));}
    function add(value){
      if(!value||ids().includes(value))return;
      const template=document.createElement('template');template.innerHTML=tag(value);const chip=template.content.firstElementChild;
      if(w.ORDER_COMMON_MOTION)w.ORDER_COMMON_MOTION.tagInsert(tagList,chip);else tagList.append(chip);
      input.value='';refresh();show(false);input.focus();
    }
    function removeTag(chip){
      if(!chip)return;
      if(w.ORDER_COMMON_MOTION)w.ORDER_COMMON_MOTION.tagRemove(chip,{complete:refresh});else chip.remove();refresh();input.focus();
    }
    let composing=false;
    input.addEventListener('compositionstart',()=>{composing=true;show(false);},{signal});
    input.addEventListener('compositionend',()=>{composing=false;populate();},{signal});
    input.addEventListener('input',e=>{if(!composing&&!e.isComposing)populate();},{signal});
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.suggestion)add(b.dataset.suggestion);
      if(b.dataset.tag)removeTag(b);
      if(b.dataset.action==='clear-tags'){tagList.replaceChildren();input.value='';show(false);refresh();input.focus();}
      if(b.dataset.action==='run-search'){if(input.value.trim())add(options()[0]||input.value.trim());else populate();input.focus();}
      if(b.dataset.detail){const p=passById(b.dataset.detail);if(!p)return;detail.innerHTML=ticketDetail(p)+roleButton('quotes','내 사업장의 견적')+button('목록으로','back-results','secondary');result.hidden=true;detail.hidden=false;detail.querySelector('button').focus();}
      if(b.dataset.action==='back-results'){refresh();input.focus();}
    },{signal});
    root.addEventListener('focusout', e=>{if(!e.relatedTarget || !root.querySelector('.search-input-wrap')?.contains(e.relatedTarget))show(false);},{signal});
    root.addEventListener('keydown',e=>{
      if(e.isComposing||e.keyCode===229)return;
      const optionsList=[...suggest.querySelectorAll('button')];
      if(e.target===input&&e.key==='Backspace'&&!input.value&&ids().length){e.preventDefault();removeTag([...tagList.querySelectorAll('[data-tag]:not([data-r3-removing])')].at(-1));return;}
      if(e.target===input&&e.key==='Enter'){e.preventDefault();if(input.value.trim()){const first=options()[0];add(first||input.value.trim());}return;}
      if(e.target===input&&e.key==='ArrowDown'){e.preventDefault();populate();suggest.querySelector('button')?.focus();return;}
      if(suggest.contains(e.target)&&['ArrowDown','ArrowUp'].includes(e.key)&&optionsList.length){e.preventDefault();optionsList[(optionsList.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+optionsList.length)%optionsList.length].focus();}
      if(e.key==='Escape'&&(suggest.contains(e.target)||e.target===input)){show(false);input.focus();}
    },{signal});
  }

  function render(s){return `<div class="page passes-page"><div class="page-title"><h1>내 오더 패스</h1></div>${s==='empty'?`<div class="empty"><div class="nav-ticket empty-ticket"><span class="empty-ticket-brand">Order. ${brandDots()}</span>${button('최저가 알아보기','new-quote')}</div><h2>아직 저장된 견적이 없어요</h2></div>`:s==='loading'?`<div class="pass-stage pass-loading" role="status" aria-label="오더 패스 불러오는 중">${passes.map((pass,index)=>passCard(pass,index).replace('<div class="pass-perforation">','<span class="loading-ticket-brand" aria-hidden="true">'+brandDots()+'</span><div class="pass-perforation">')).join('')}</div><style>.pass-loading .pass-marks{display:none!important}.pass-loading .order-pass{position:relative}.pass-loading .order-pass[data-r3-skeleton=pending]>.loading-ticket-brand{opacity:1!important}.pass-loading .loading-ticket-brand{position:absolute;inset:0;display:grid;place-items:center;z-index:6;pointer-events:none}.pass-loading .loading-ticket-brand .pass-dots{display:flex;gap:5px}.pass-loading .loading-ticket-brand .pass-dots i{display:block;width:14px;height:14px;border-radius:50%;background:#d3d9e1}</style>`:`<details class="collection-search"><summary>${icon('search',18)} 오더 패스 검색</summary>${palette()}</details>${collectionPicker()}<div class="pass-stage ${s==='deck'?'is-deck':''}">${passes.map(passCard).join('')}</div><div class="deck-controls" ${s==='deck'?'':'hidden'}>${button('이전','deck-prev','secondary')}<span class="deck-position" aria-live="polite"></span>${button('다음','deck-next','secondary')}</div><div class="expanded-pass" hidden></div>${expireNotice()}`}</div>`;}
  function mount(root,s,api){
    const controller=new AbortController(),signal=controller.signal,stage=root.querySelector('.pass-stage');
    const layout=stage&&controls.deckLayout(stage,{signal});let initialStage=true;
    if(s==='loading'&&stage){const skeletons=[...stage.querySelectorAll('.order-pass')].map(card=>w.ORDER_COMMON_MOTION?.skeleton(card));signal.addEventListener('abort',()=>{for(const skeleton of skeletons)skeleton?.destroy();},{once:true});return()=>controller.abort();}
    wirePalette(root,signal);roleLinks(root,signal,api);
    const received=new Set(passes.filter(p=>p.received).map(p=>p.id));
    let view=s==='deck'?'deck':'grid',site='전체',sort='recent',current=0,dismissed=false,selected=null;
    function getRows(){
      return passes.filter(p=>site==='전체'||keyForSite(p)===site).sort((a,b)=>{
        const grouped=Number(received.has(a.id))-Number(received.has(b.id));
        if(grouped)return grouped;
        if(sort==='site')return a.site.localeCompare(b.site,'ko')||b.date.localeCompare(a.date);
        return sort==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date);
      });
    }
    function renderStage(rebuild){
      if(!stage)return;
      const paint=()=>renderStageContent(rebuild);if(layout)layout.update(paint,{animate:!initialStage});else paint();initialStage=false;
    }
    function renderStageContent(rebuild){
      if(!stage)return;const rows=getRows();
      if(rebuild){
        const existing=new Map([...stage.children].map(card=>[card.dataset.passId,card]));
        rows.forEach((row,i)=>{
          let card=existing.get(row.id);
          if(!card){const hold=document.createElement('div');hold.innerHTML=passCard(row,i);card=hold.firstElementChild;}
          existing.delete(row.id);card.style.setProperty('--index',i);stage.append(card);
        });
        existing.forEach(card=>card.remove());
      }
      stage.classList.toggle('is-deck',view==='deck');let idx=0;
      for(const card of stage.children){const offset=(idx-current+rows.length)%rows.length;card.style.setProperty('--stack',offset);
        card.style.setProperty('--deck-turn',offset===0?'0deg':(offset%2===1?-2.5:1.7)+'deg');
        if(received.has(card.dataset.passId)){card.classList.add('ticket-received');card.querySelector('.pass-state').textContent='수령 확인';}card.style.zIndex=String(10-offset);card.inert=view==='deck'&&offset>0;idx++;}
      root.querySelector('.deck-controls').hidden=view!=='deck'||rows.length<2;
      root.querySelector('.deck-position').textContent=(current+1)+' / '+rows.length;
      root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(view===b.dataset.view)));
      root.querySelectorAll('[data-site]').forEach(b=>b.setAttribute('aria-pressed',String(site===b.dataset.site)));
      root.querySelector('.expired-reminder').hidden=dismissed||!rows.some(p=>p.tone==='expired');
    }
    function move(step){const count=getRows().length;current=(current+step+count)%count;renderStage(false);}
    function open(id){
      const p=passById(id);if(!p)return;selected=id;
      const area=root.querySelector('.expanded-pass');
      const cut=p.canReceive&&!received.has(id)?'<button type="button" data-action="tear-ticket" class="pass-cut">✂ 수령 확인하기<span>옆으로 당겨 절취</span></button>':'';
      area.innerHTML=ticketDetail(p)+cut+(received.has(id)?'<p role="status">수령 확인한 오더 패스</p>':'')+
        '<section class="tear-confirm" role="alertdialog" aria-label="납품 수령 확인" hidden><strong>납품이 완료됐나요?</strong><p>수령 확인 후 절취한 패스는 복원할 수 없어요.</p>'+
        button('취소','cancel-tear','secondary')+button('수령 확인','confirm-tear','primary')+'</section>'+
        roleButton('quotes','내 사업장의 견적')+roleButton('delivery','납품 상태 확인')+button('목록으로','close-ticket','secondary');
      tearMotion.attach(area);
      const delivery=area.querySelector('[data-action="work-delivery"]');
      if(!p.purchaseId)delivery.remove();
      else delivery.onclick=()=>api.remember?.(p.purchaseId,view,site,sort);
      area.hidden=false;stage.hidden=true;
      area.querySelector('[data-action="tear-ticket"],[data-action="work-quotes"]').focus({preventScroll:true});
      area.querySelector('.ticket-detail').scrollIntoView?.({block:'nearest',behavior:'instant'});
    }
    function toggleCut(confirming){
      const area=root.querySelector('.expanded-pass'),dialog=area.querySelector('.tear-confirm');
      if(!dialog)return;
      dialog.hidden=!confirming;
      if(confirming)dialog.querySelector('button').focus();else area.querySelector('[data-action="tear-ticket"]')?.focus();
    }
    const tearMotion=mountPassTearMotion(root,{signal,confirm:()=>toggleCut(true),reduced:()=>api.reduced?.()===true});
    function close(){
      tearMotion.reset();
      root.querySelector('.expanded-pass').hidden=true;
      stage.hidden=false;
      const target=view==='deck'?stage.children[current]:[...stage.children].find(card=>card.dataset.passId===selected);
      target?.focus();}
    root.addEventListener('change',e=>{if(e.target.matches('[data-sort]')){sort=e.target.selectedOptions[0]?.dataset.option||'recent';current=0;if(stage.hidden)close();renderStage(true);}},{signal});
    root.addEventListener('click',async e=>{
      const b=e.target.closest('button'),card=e.target.closest('[data-pass-id]');if(card)open(card.dataset.passId);
      if(!b)return;const a=b.dataset.action;if(a==='new-quote')api.select('q1','before');
      if(a==='dismiss-expired'){dismissed=true;renderStage(false);}
      if(a==='close-ticket')close();
      if(a==='tear-ticket')toggleCut(true);
      if(a==='cancel-tear')toggleCut(false);
      if(a==='confirm-tear'&&passById(selected)?.canReceive&&!received.has(selected)){
          if(!api.passReceipt){api.onUnavailable?.('confirm-tear');api.toast?.('아직 연결되지 않은 기능이에요.');return;}
          if(b.disabled)return;const pass=passById(selected),area=root.querySelector('.expanded-pass'),dialog=area.querySelector('.tear-confirm');
          let message=dialog.querySelector('[data-receipt-message]');if(!message){message=document.createElement('p');message.dataset.receiptMessage='';message.setAttribute('role','status');dialog.append(message);}message.textContent='';
          const locked=[...area.querySelectorAll('button')].map(button=>[button,button.disabled]);for(const [button] of locked)button.disabled=true;
          try{const item=await api.passReceipt(pass,b);if(signal.aborted)return;await tearMotion.complete();if(signal.aborted)return;pass.received=true;pass.canReceive=false;pass.revision=item.revision;pass.status='수령 확인';received.add(pass.id);current=0;renderStage(true);close();api.toast?.('수령 확인을 저장했어요.');}
          catch(error){tearMotion.reset();if(!signal.aborted&&error.name!=='AbortError')message.textContent=api.adapter?.message?.(error)||error.message||'수령 확인을 저장하지 못했어요. 다시 시도해 주세요.';}
          finally{if(!signal.aborted)for(const [button,disabled] of locked)button.disabled=disabled;}
      }
      if(b.dataset.view||b.dataset.site){
        if(stage.hidden)close();view=b.dataset.view||view;
        if(b.dataset.site){site=b.dataset.site;current=0;}
        renderStage(Boolean(b.dataset.site));
      }
      if(a==='deck-prev')move(-1);if(a==='deck-next')move(1);
    },{signal});
    if(stage)controls.swipeDeck(stage,{
      enabled:()=>view==='deck',top:()=>stage.children[current],step:move,signal
    });
    mountPassPaletteShortcut(root,signal);
    root.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.querySelector('.tear-confirm:not([hidden])')){e.preventDefault();toggleCut(false);return;}if(!stage?.contains(e.target))return;if(view==='deck'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);stage.children[current].focus();}else if(e.key==='Enter'&&e.target.matches('[data-pass-id]')){e.preventDefault();open(e.target.dataset.passId);}},{signal});
    if(api.resume){
      const previous=api.resume;
      view=previous.view;sort=previous.sort;
      if(sites.some(([key])=>key===previous.site))site=previous.site;
      const index=getRows().findIndex(row=>row.purchaseId===previous.id);
      if(index>=0)current=index;
    }
    renderStage(true);
    if(api.resume)open(api.resume.id);
    return()=>controller.abort();
  }

  function renderSearch(state){
    const query=searchQuery?.(state,passes,dictionary,matches)||{};
    const selected=passById(query.selectedId);
    return `<div class="page quote-search-page"><div class="page-title"><h1>${selected?'견적 상세':'견적 검색'}</h1></div>${selected?ticketDetail(selected)+button('목록으로','search-back','secondary'):palette(query)}</div>`;
  }
  function mountSearch(root,s,api){
    const c=new AbortController();wirePalette(root,c.signal);roleLinks(root,c.signal,api);
    root.querySelector('[data-action="search-back"]')?.addEventListener('click',()=>api.select('search','empty'),{signal:c.signal});
    return()=>c.abort();
  }
  return screen==='search'?{screen,render:renderSearch,mount:mountSearch,setRows}:{screen,render,mount,setRows};
}
