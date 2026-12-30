import {directionArrow} from './notification-preferences-ui.mjs';
import {mountIssuedPass} from './issued-pass.mjs';

const previewLimit=3;
const units={tray:'판',pack:'팩',box:'상자',piece:'개'};
const seoul=ms=>new Date(ms+9*3600000).toISOString().slice(0,16).replaceAll('-','.').replace('T',' ');
const number=value=>value!=null&&/^\d+(?:\.\d+)?$/.test(String(value))&&Number.isFinite(Number(value))?
  Number(value).toLocaleString('ko-KR',{maximumFractionDigits:2}):'';

// Only the buyer's workspace projection may issue passes. Neither the local
// draft store nor completed orders can supply a quote or its price.
function issuedRows(source,now){
  if(!Array.isArray(source?.quotes))throw Error('QUOTE_LIST_UNAVAILABLE');
  const rows=[];
  for(const quote of source.quotes){
    const end=Date.parse(quote?.expires_at);
    if(!quote?.id||!Number.isFinite(end))continue;
    const business=quote.org_id&&quote.site_id&&source.businesses?.find(site=>site.org_id===quote.org_id&&site.site_id===quote.site_id);
    const site=business?.businessName||quote.businessName||'내 사업장';
    const items=quote.lines?.length?quote.lines:[{productName:quote.productName,quantity:quote.deliveryQty,unit:quote.unit}];
    const lines=items.map(line=>{
      const value=number(line.quantity),unit=units[line.unit];
      return {productName:line.productName||'계란 납품',quantity:value&&unit?value+unit:''};
    });
    const count=Math.max(lines.length,Number(quote.lineCount)||0);
    const product=lines[0].productName+(count>1?' 외 '+(count-1)+'개':'');
    const issued=Date.parse(quote.issued_at),expired=end<=now;
    rows.push({site,lines,product,quantity:count===1?lines[0].quantity:'',end,expired,
      issued:Number.isFinite(issued)?seoul(issued).slice(0,10):'',total:expired?'':number(quote.total)});
  }
  return rows;
}

export function mountSavedQuotePanel({container,repository,readIssued,onOpenDraft,onNavigate,state='list',push,signal,createOrderModeIcon,expiredPage='manage.quotes.expired'}={}){
  if(!container?.ownerDocument||typeof readIssued!=='function'||(repository&&[repository.list,onOpenDraft,createOrderModeIcon].some(f=>typeof f!=='function')))throw TypeError('SAVED_QUOTE_CONTEXT');
  const document=container.ownerDocument,window=document.defaultView,controller=new window.AbortController();
  const archive=state==='expired';
  const element=(tag,cls,text)=>{
    const node=document.createElement(tag);node.className=cls;if(text!=null)node.textContent=text;return node;
  };
  const button=(cls,label,fn)=>{
    const node=element('button',cls,label);node.type='button';node.dataset.obmItem='';node.onclick=fn;return node;
  };
  const arrow=control=>{
    const mark=element('span','obm-chevron');
    mark.dataset.orderArrowEnhanced='right';mark.setAttribute('aria-hidden','true');
    control.classList.add('t-learn');mark.append(directionArrow(document,'right'));return mark;
  };
  const listLabel=archive?'만료된 오더 패스':'이용 가능한 오더 패스';
  const root=element('section','saved-quote-panel'),status=element('p','sq-status'),body=element('div','sq-body');
  if(repository)root.dataset.draftSource='regular-stored-payload';
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const retry=button('sq-action','다시 불러오기',()=>{if(!busy)void refresh();});retry.hidden=true;
  root.append(body,status,retry);
  let disposed=false,busy=false,revision=0,expirationTimer;
  const dialogs=[];
  const alive=()=>!disposed&&!controller.signal.aborted&&root.parentNode===container;
  function dismiss(){
    const modal=dialogs.pop();if(modal.open)modal.close();
    modal.replaceChildren();modal.remove();
  }
  function dismissAll(){while(dialogs.length)dismiss();}
  function dispose(){
    if(disposed)return;disposed=true;revision++;window.clearTimeout(expirationTimer);
    dismissAll();controller.abort();signal?.removeEventListener('abort',dispose);root.remove();
  }
  dispose.dirty=()=>false;dispose.pending=()=>busy;
  dispose.inspect=()=>({disposed,pending:busy,source:repository?.source,rows:body.querySelectorAll('[data-saved-pass]').length});
  dispose.beforeLeave=()=>!dialogs.length;
  if(signal?.aborted){disposed=true;dispose.ready=Promise.resolve(false);return dispose;}
  signal?.addEventListener('abort',dispose,{once:true});container.replaceChildren(root);
  // The ticket sits above the complete list. Closing it must preserve the
  // filter, scroll position and focus until the list itself is dismissed.
  function prepareModal(modal,opener){
    const close=()=>{
      if(dialogs.at(-1)!==modal)return;
      dismiss();if(alive()&&opener.isConnected)opener.focus({preventScroll:true});
    };
    modal.onkeydown=event=>{
      event.stopPropagation();
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.target.matches('input')||!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
      const items=[...modal.querySelectorAll('[data-obm-item]')].filter(el=>!el.closest('[hidden]'));
      if(!items.length)return;
      event.preventDefault();
      const index=items.indexOf(document.activeElement);
      const target=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowUp'?-1:1)+items.length)%items.length;
      items[target].focus();
    };
    modal.oncancel=event=>{event.preventDefault();close();};
    modal.onclose=close;
    modal.onclick=event=>{if(event.target===modal)close();};
    modal.onpointerdown=event=>event.stopPropagation();
    function show(content){
      modal.append(content);dialogs.push(modal);root.append(modal);modal.showModal();
    }
    return {show,close};
  }
  function openTicket(pass,opener){
    if(!alive()||busy||dialogs.at(-1)?.classList.contains('oq-dialog'))return;
    if(!pass.expired&&pass.end<=Date.now()){void refresh();return;}
    const modal=element('dialog','oq-dialog'),ticket=element('article','oq-previous-pass');
    modal.dataset.kind='previous';modal.setAttribute('aria-label',pass.site+' 오더 패스');
    const validity='견적 유효기간\n'+(pass.issued?pass.issued+' ~ ':'')+seoul(pass.end)+(pass.issued?'':'까지');
    const {show,close}=prepareModal(modal,opener);
    mountIssuedPass(document,ticket,{subject:pass.product,quantity:pass.quantity,site:pass.site,lines:pass.lines,
      validity,expired:pass.expired,amounts:pass.total?[{label:'견적 금액',value:pass.total}]:[],onClose:close});
    show(ticket);
  }
  function message(kind,title,copy,action,fn){
    root.dataset.savedState=kind;
    const box=element('div','sq-message'),icon=element('span','sq-icon');
    icon.setAttribute('aria-hidden','true');
    box.append(icon,element('strong','sq-title',title));
    if(copy)box.append(element('p','sq-copy',copy));
    if(action)box.append(button('sq-action',action,fn));
    body.append(box);
  }
  function ticketList(items){
    const list=element('ul','sq-list');list.setAttribute('aria-label',listLabel);
    for(const row of items){
      const wrap=element('li','sq-entry'),card=button('sq-ticket',null,()=>openTicket(row,card));
      card.dataset.savedPass=archive?'expired':'active';card.setAttribute('aria-haspopup','dialog');
      const stub=element('span','sq-stub'),info=element('span','sq-info');
      const until=seoul(row.end);
      stub.append(element('span','sq-date',until.slice(5,10)),element('span','sq-deadline',archive?'만료':until.slice(11)+'까지'));
      info.append(element('strong','sq-site',row.site),element('span','sq-product',[row.product,row.quantity].filter(Boolean).join(' · ')));
      if(row.total)info.append(element('strong','sq-total',row.total+'원'));
      else if(row.issued)info.append(element('span','sq-issued',row.issued+' 발급'));
      card.append(stub,info,arrow(card));wrap.append(card);list.append(wrap);
    }
    return list;
  }
  function openAll(items,opener){
    if(!alive()||busy||dialogs.length)return;
    const modal=element('dialog','sq-all'),content=element('section','sq-all-content');
    modal.setAttribute('aria-label',listLabel+' 전체 보기');
    const header=element('header','sq-all-header'),title=element('h2','sq-all-title',listLabel);
    title.append(element('span','sq-number',items.length+'개'));
    const {show,close}=prepareModal(modal,opener);
    header.append(title,button('sq-all-close','닫기',close));content.append(header);
    const list=ticketList(items);
    if(items.length>previewLimit){
      const input=element('input','sq-search'),none=element('p','sq-empty-search','일치하는 패스가 없어요.');
      input.type='search';input.placeholder='사업장명이나 품목 검색';input.setAttribute('aria-label',input.placeholder);
      none.hidden=true;none.setAttribute('role','status');
      const normalize=text=>text.toLowerCase().replace(/\s+/g,'');
      const keys=items.map(row=>normalize([row.site,...row.lines.map(line=>line.productName)].join(' ')));
      input.oninput=()=>{
        const query=normalize(input.value);let matches=0;
        [...list.children].forEach((entry,i)=>{entry.hidden=!keys[i].includes(query);if(!entry.hidden)matches++;});
        none.hidden=matches>0;
      };
      content.append(input,none);
    }
    content.append(list);show(content);
  }
  function allButton(items){
    const open=button('sq-show-all','전체 보기',()=>openAll(items,open));
    open.dataset.openAllPasses=archive?'expired':'active';open.setAttribute('aria-haspopup','dialog');
    open.append(arrow(open));return open;
  }
  function paint(rows){
    const items=rows.filter(row=>row.expired===archive).sort((a,b)=>archive?b.end-a.end:a.end-b.end);
    const expiredCount=rows.length-items.length;
    root.dataset.savedState=archive?'expired':'list';
    const controls=element('div','sq-controls');
    if(items.length||expiredCount){
      const count=element('strong','sq-count',archive?'만료':'이용 가능');
      count.append(element('span','sq-number',items.length+'개'));controls.append(count);
      if(!archive&&expiredCount){
        const open=button('sq-archive','만료된 패스 '+expiredCount+'개',()=>{
          if(typeof push==='function')push(expiredPage,'만료된 오더 패스',open);
          else onNavigate?.({screen:'saved-quote',state:'expired'});
        });
        open.dataset.openExpiredPasses='';open.append(arrow(open));controls.append(open);
      }
      if(archive&&items.length)controls.append(allButton(items));
      body.append(controls);
    }
    if(!items.length){
      if(archive)message('expired-empty','만료된 패스가 없어요','유효기간이 지난 패스는 여기에 모여요.');
      else message('empty',expiredCount?'이용 가능한 패스가 없어요':'아직 오더 패스가 없어요',
        null,'견적 비교하기',()=>onNavigate?.({screen:'onboarding',state:'member-4'}));
      return;
    }
    body.append(ticketList(items.slice(0,previewLimit)));
    if(!archive&&items.length>previewLimit)body.append(allButton(items));
  }
  function addDrafts(records){
    const drafts=records.filter(record=>record.ok&&record.hasInput);
    if(records.some(record=>!record.ok)){status.textContent='작성 중인 내용을 불러오지 못했어요.';retry.hidden=false;}
    if(!drafts.length)return;
    const group=element('div','sq-drafts');
    for(const record of drafts){
      const mode=record.mode==='simple'?'간편 견적':'상세 견적';
      const resume=button('sq-resume',null,async()=>{
        if(!alive()||busy)return;busy=true;
        for(const button of group.children)button.disabled=true;
        try{
          const result=await onOpenDraft(record);
          if(alive()&&result?.ok===false){
            status.textContent=result.status==='CONFLICT'?'저장한 내용이 바뀌었어요. 다시 불러온 뒤 확인해 주세요.':result.status==='EDIT_PENDING'?'작성 중인 입력을 먼저 저장하거나 취소해 주세요.':'견적을 열지 못했어요. 현재 입력은 유지됩니다.';
            retry.hidden=false;
          }
        }catch(error){if(alive()&&error.name!=='AbortError'){status.textContent='견적을 열지 못했어요. 다시 시도해 주세요.';retry.hidden=false;}}
        finally{busy=false;if(alive())for(const button of group.children)button.disabled=false;}
      });
      resume.append(createOrderModeIcon(document,record.mode),element('span','sq-resume-label',mode+' 이어서 작성하기'),arrow(resume));
      resume.dataset.openQuoteDraft=record.mode;group.append(resume);
    }
    body.append(group);
  }
  async function refresh(){
    const current=++revision,valid=()=>alive()&&current===revision;
    window.clearTimeout(expirationTimer);dismissAll();body.replaceChildren();root.dataset.savedState='loading';
    status.textContent='오더 패스를 불러오고 있어요.';retry.hidden=true;
    try{
      const source=await readIssued(controller.signal);if(!valid())return false;
      const rows=issuedRows(source,Date.now());
      status.textContent='';paint(rows);
      const ends=rows.filter(row=>!row.expired).map(row=>row.end);
      if(ends.length){
        const delay=Math.max(1,Math.min(...ends)-Date.now());
        if(delay<=2147483647)expirationTimer=window.setTimeout(()=>{if(valid())void refresh();},delay);
      }
      if(repository&&!archive&&source.showDrafts!==false){
        try{
          const records=await repository.list({signal:controller.signal});
          if(valid())addDrafts(records);
        }catch(error){if(valid()&&error.name!=='AbortError'){status.textContent='작성 중인 내용을 불러오지 못했어요.';retry.hidden=false;}}
      }
      return valid();
    }catch(error){
      if(!valid()||error.name==='AbortError')return false;
      body.replaceChildren();status.textContent='';
      if([401,403].includes(error.status)||['NO_BUSINESS_MEMBERSHIP','ACCESS_DENIED','AUTHENTICATION_REQUIRED'].includes(error.message)){
        message('denied','오더 패스에 접근할 수 없어요','현재 계정에 이 사업장의 견적을 볼 권한이 없어요.',
          '계정 확인하기',()=>onNavigate?.({screen:'account-settings',state:'normal'}));
      }else{
        root.dataset.savedState='error';status.textContent='오더 패스를 불러오지 못했어요.';retry.hidden=false;
      }
      return false;
    }
  }
  dispose.refresh=refresh;dispose.ready=refresh();return dispose;
}

export const savedQuoteCss=`
html:has(.saved-quote-panel>dialog[open]){overflow:hidden;scrollbar-gutter:auto}
:is(#order-single,body[data-member-tools]) .saved-quote-panel{min-width:0;padding:0 4px;color:#20272b;font-family:var(--font);letter-spacing:-.025em}
:is(#order-single,body[data-member-tools]) .saved-quote-panel :is(.sq-body,.sq-list,.sq-entry,.sq-status,.sq-copy){list-style:none;margin:0;padding:0;min-width:0}
:is(#order-single,body[data-member-tools]) .saved-quote-panel :is(.sq-action,.sq-archive,.sq-resume,.sq-ticket,.sq-show-all,.sq-all-close){font:600 14px/1.45 var(--font);letter-spacing:inherit;cursor:pointer;padding:0;border:0;min-height:44px;text-align:left;box-shadow:none;color:inherit;background:transparent}
:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-controls{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 8px;min-height:44px;margin:0 2px 8px}
:is(#order-single,body[data-member-tools]) .sq-controls .sq-count{font-size:14px;font-weight:650}
:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-number{margin-left:5px;color:#315de6;font-variant-numeric:tabular-nums}
:is(#order-single,body[data-member-tools]) .sq-body :is(button.sq-archive,button.sq-show-all){font-size:13px;color:#53627a;display:flex;align-items:center;gap:4px;padding:0 2px}
:is(#order-single,body[data-member-tools]) .sq-body>button.sq-show-all{margin:4px 0 0 auto}
:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-list{display:grid;gap:10px}
:is(#order-single,body[data-member-tools]) .sq-list button.sq-ticket{--sq-stub-width:72px;--sq-edge:#dce1e9;display:grid;grid-template-columns:var(--sq-stub-width) minmax(0,1fr) 20px;align-items:center;width:100%;gap:10px;padding-right:10px;background:white;border-radius:15px;overflow:hidden;min-height:96px;position:relative;
mask:radial-gradient(circle at var(--sq-stub-width) 0,transparent 4px,#000 5px) top /100% 51% no-repeat,radial-gradient(circle at var(--sq-stub-width) 100%,transparent 4px,#000 5px) bottom /100% 51% no-repeat}
/* Paint one uninterrupted edge above both the filled stub and the body. */
:is(#order-single,body[data-member-tools]) .sq-list button.sq-ticket::after{content:'';position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px var(--sq-edge);pointer-events:none}
:is(#order-single,body[data-member-tools]) .sq-stub{position:relative;display:grid;align-content:center;justify-items:center;gap:3px;align-self:stretch;color:white;background:var(--blue,#315de6);font-variant-numeric:tabular-nums}
/* The ticket mask clips the inner radius of both arcs, leaving a 1px rim. */
:is(#order-single,body[data-member-tools]) .sq-stub::after{content:'';position:absolute;inset-block:0;right:-6px;width:12px;pointer-events:none;background:radial-gradient(circle at 50% 0,var(--sq-edge) 5px,transparent 6px),radial-gradient(circle at 50% 100%,var(--sq-edge) 5px,transparent 6px)}
:is(#order-single,body[data-member-tools]) .sq-stub .sq-date{font-size:15px;font-weight:700}
:is(#order-single,body[data-member-tools]) .sq-stub .sq-deadline{font-size:11px;font-weight:550}
:is(#order-single,body[data-member-tools]) .sq-info{min-width:0;display:grid;gap:2px;padding-block:13px}
:is(#order-single,body[data-member-tools]) .sq-info>*{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
:is(#order-single,body[data-member-tools]) .sq-info .sq-site{color:#20272b;font-size:15px;font-weight:700}
:is(#order-single,body[data-member-tools]) .sq-info .sq-product,:is(#order-single,body[data-member-tools]) .sq-info .sq-issued{font-size:13px;font-weight:500;color:#526176}
:is(#order-single,body[data-member-tools]) .sq-info .sq-total{white-space:normal;overflow-wrap:anywhere;word-break:keep-all;font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;color:#244fc9}
:is(#order-single,body[data-member-tools]) [data-saved-pass=expired] .sq-stub{background:#ebeff4;color:#526176}
:is(#order-single,body[data-member-tools]) dialog.sq-all[open]{position:fixed;inset:0;margin:auto;width:min(420px,calc(100% - 32px));height:max-content;max-height:calc(100dvh - 40px);padding:0;border:0;border-radius:22px;overflow:auto;background:white;color:inherit;text-align:left;overscroll-behavior:contain}
:is(#order-single,body[data-member-tools]) dialog.sq-all::backdrop{background:rgb(22 31 49 / 38%);backdrop-filter:blur(7px)}
:is(#order-single,body[data-member-tools]) .sq-all-content{padding:0 16px 16px}
:is(#order-single,body[data-member-tools]) .sq-all-header{display:flex;position:sticky;top:0;z-index:1;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;background:white}
:is(#order-single,body[data-member-tools]) .sq-all-header .sq-all-title{margin:0;font:700 16px/1.45 var(--font);letter-spacing:inherit}
:is(#order-single,body[data-member-tools]) .sq-all-header button.sq-all-close{min-width:44px;text-align:center;color:#53627a}
:is(#order-single,body[data-member-tools]) .sq-all .sq-entry{scroll-margin-top:64px}
:is(#order-single,body[data-member-tools]) .sq-all .sq-search{display:block;width:100%;min-width:0;min-height:44px;margin:0 0 12px;padding:10px 12px;border-radius:12px;border:0;background:#f2f4f6;color:#20272b;font:500 14px/1.45 var(--font)}
:is(#order-single,body[data-member-tools]) .sq-body .sq-message{padding:24px 8px 12px;text-align:center;word-break:keep-all}
:is(#order-single,body[data-member-tools]) .sq-message .sq-title{display:block;font-size:16px;font-weight:700;line-height:1.5}
:is(#order-single,body[data-member-tools]) .sq-message .sq-copy,:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-status,:is(#order-single,body[data-member-tools]) .sq-all .sq-empty-search{margin:6px 0;font-size:13px;font-weight:450;color:#526176;line-height:1.6}
:is(#order-single,body[data-member-tools]) .sq-message .sq-icon{display:block;width:52px;height:34px;border-radius:8px;background:#e5edff;margin:0 auto 20px;position:relative;transform:scaleX(-1) rotate(-8deg);mask:radial-gradient(circle 4px at 36px 0,transparent 3px,#000 4px) top/100% 51% no-repeat,radial-gradient(circle 4px at 36px 100%,transparent 3px,#000 4px) bottom/100% 51% no-repeat}
:is(#order-single,body[data-member-tools]) .sq-icon::before,:is(#order-single,body[data-member-tools]) .sq-icon::after{content:'';position:absolute}
:is(#order-single,body[data-member-tools]) .sq-icon::before{left:8px;top:12px;width:18px;height:3px;border-radius:9px;background:#4669d5;box-shadow:0 7px #92b1ff}
:is(#order-single,body[data-member-tools]) .sq-icon::after{left:35px;inset-block:3px;border-left:2px dashed #92b1ff}
:is(#order-single,body[data-member-tools]) [data-saved-state=denied] .sq-icon{width:34px;height:28px;margin-top:10px;mask:none;transform:none;background:#dbe2eb;border-radius:7px}
:is(#order-single,body[data-member-tools]) [data-saved-state=denied] .sq-icon::before{left:7px;top:-12px;width:20px;height:15px;box-sizing:border-box;border:3px solid #617387;border-bottom:0;border-radius:12px 12px 0 0;background:none;box-shadow:none;z-index:-1}
:is(#order-single,body[data-member-tools]) [data-saved-state=denied] .sq-icon::after{width:4px;height:10px;top:9px;left:15px;border:none;background:#617387;border-radius:8px}
:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-action{margin-top:16px;min-height:46px;width:100%;background:#315de6;color:white;border-radius:12px;text-align:center}
/* Own both gaps here. The 52×34 ticket tilts 3.5px above its layout box. */
:is(#order-single,body[data-member-tools]) .obm-panel .obm-panel-head:has(+ .obm-panel-content [data-saved-state=empty] .sq-message:first-child){margin-bottom:0}
:is(#order-single,body[data-member-tools]) [data-saved-state=empty] .sq-message{--sq-empty-gap:32px;padding-top:calc(var(--sq-empty-gap) + 3.5px)}
:is(#order-single,body[data-member-tools]) [data-saved-state=empty] .sq-message .sq-action{margin-top:var(--sq-empty-gap)}
:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-drafts{margin-top:12px;padding:6px 3px 0;border-top:1px solid #e8edf3}
:is(#order-single,body[data-member-tools]) .sq-drafts button.sq-resume{display:grid;grid-template-columns:1lh minmax(0,1fr) 20px;gap:8px;align-items:center;font-size:13px;width:100%;padding-right:2px;color:#475872}
:is(#order-single,body[data-member-tools]) .sq-resume .research-order-icon{width:1lh;height:1lh}
:is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-status:empty{display:none}
@media(pointer:coarse),(max-width:600px){:is(#order-single,body[data-member-tools]) .sq-all .sq-search{font-size:16px}}
@media(max-width:359px){:is(#order-single,body[data-member-tools]) .sq-info .sq-total{font-size:15px}}
@media(hover:hover){
  :is(#order-single,body[data-member-tools]) .saved-quote-panel :is(button.sq-archive,button.sq-show-all,button.sq-resume,button.sq-all-close):hover,:is(#order-single,body[data-member-tools]) .saved-quote-panel button:hover .obm-chevron{color:var(--blue,#315de6)}
  :is(#order-single,body[data-member-tools]) .sq-list button.sq-ticket[data-saved-pass=expired]:hover{--sq-edge:#a6b4cb}
  :is(#order-single,body[data-member-tools]) .sq-list button.sq-ticket[data-saved-pass=active]:hover{--sq-edge:var(--blue,#315de6)}
  :is(#order-single,body[data-member-tools]) .saved-quote-panel .sq-action:hover{background:#214cd2}
}
@media(forced-colors:active){
  :is(#order-single,body[data-member-tools]) .saved-quote-panel button:focus-visible{outline:2px solid Highlight;outline-offset:-2px}
  :is(#order-single,body[data-member-tools]) .sq-list button.sq-ticket{mask:none;border:1px solid ButtonText}
  :is(#order-single,body[data-member-tools]) .sq-stub::after{content:none}
}
`;
