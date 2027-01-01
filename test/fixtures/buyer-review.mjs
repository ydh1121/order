// Only in the isolated buyer build. The public entry never imports this file.
// All member state is synthetic. The host can retain only expiry and read state.
import {createOrderApp as boot} from '../../web/app.mjs';
import {mountOrderMenu} from '../../web/order-menu.mjs';
import {mountQuoteModePresentation,bindWheel,choiceCheck} from '../../web/quote-controls.mjs';
import {mountIntroduction as mount,developmentPolicies} from '../../web/introduction.mjs';
import {reviewPolicy} from './service-policies.mjs';
import {ordersForDelivery} from '../../web/management.mjs';
import {installAvatar,mountSiteDirectoryChoice,prepareBusinessLogo,touchFieldCss} from '../../web/business-directory.mjs';
import {directionArrow,validNotificationPreferences} from '../../web/notification-preferences-ui.mjs';
import {installPassCollection,createWalletRenderer,renderPassDetail,passMarks,passBadge} from '../../web/passes.mjs';
import {mountResearchDrawer,mountConsultation} from '../../src/browser/drawer.mjs';
import {KR_HOLIDAY_SNAPSHOT} from '../../src/engine/reference/kr-holidays.mjs';
import {bindQuantityMenu,mountToolbarSelect} from '../../web/quantity-menu.mjs';
import {createCustomerControls} from '../../src/browser/r3-customer-controls.mjs';
import {createScrollMotion} from '../../web/bottom-sheet.mjs';
import {createQuickTools,createGooey,positionQuickTools,quickToolsColumn,quickToolsBaseCss,quickToolsCss,quickToolsBadgeCss} from '../../src/browser/quick-tools.mjs';
import {openEggMarketChart} from '../../src/browser/egg-market-chart.mjs';
import {eggMarketChartCss} from '../../src/browser/egg-market-chart-style.mjs';
import {openPassOrder,passOrderCss,orderSelectCss} from '../../src/browser/pass-order.mjs';

const url=new URL(location.href);
if(window.parent===window||window.origin!=='null'||url.pathname!=='/ia'
  ||url.searchParams.get('view')!=='member-review'||url.searchParams.get('frame')!=='1'
  ||!(url.origin==='https://order-ia-portal.pages.dev'
    ||url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))){
  throw Error('MEMBER_REVIEW_REQUIRES_OWNER_HOST');
}
const {port1:owner,port2}=new MessageChannel();
const initial=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('MEMBER_REVIEW_HOST_UNAVAILABLE')),8000);
  owner.onmessage=({data})=>{
    if(typeof data?.active!=='boolean'||typeof data.unread!=='boolean')return;
    clearTimeout(timer);resolve(data);
  };
  window.parent.postMessage('ORDER_MEMBER_REVIEW_V1',location.origin,[port2]);
});
const buyer='buyer@example.com';
let code='',ended=false;
// Use the owner's existing buyer examples once per signed-in frame. Only
// the read flag crosses back. Edits and preferences live in this frame.
let ready=false,requested=false,examples,preferences,resolveReady;
let deviceAlerts=false,modeNoticeDismissed=false;
const session=new AbortController();
const logos=new Map();
let picture='';
const accountData={revision:0,capabilities:{emailLogin:true},profile:{name:'테스트 구매 회원',email:buyer,phone:'010-0000-0000',connections:[]}};
let chartId=0,pendingChart;
const memberAdapter={
  profilePanels:true,orderReadOnly:true,localFile:true,
  get contactHistory(){return !ended&&account.authenticated?examples?.contactHistory:undefined;},
  currentDevice:()=>!ended&&account.authenticated===true,
  async readMarketChart(chart,{signal}){
    check(signal);
    const id=++chartId;
    return new Promise((resolve,reject)=>{
      const stop=AbortSignal.any([signal,session.signal]);
      const cancel=()=>{pendingChart=null;reject(stop.reason);};
      stop.addEventListener('abort',cancel,{once:true});
      pendingChart=data=>{
        if(data.id!==id)return;
        stop.removeEventListener('abort',cancel);pendingChart=null;
        if(data.chart)resolve(data.chart);else reject(Error('OFFLINE_REVIEW_ONLY'));
      };
      owner.postMessage({chart,id});
    });
  },
  async mountPriceGuide(container,state,{signal,navigate,back,begin}){
    await memberAdapter.ready;
    if(ended||signal.aborted||!account.authenticated)return;
    // Only the retained three catalogue pages and their scoped styles can be mounted.
    // Check the exact string before parsing it. No fallback to supplied markup or URLs.
    const source=examples.priceGuide;
    if(typeof source!=='string'||!crypto.subtle)return back.click();
    const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
    if(ended||signal.aborted||!account.authenticated)return;
    const hash=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('');
    if(hash!=='6e679a29c5f9088ae72c67a3ccf49896d52819d6882895864ca505a7eaca9c55')return back.click();
    const {pages,style}=JSON.parse(source);
    if(!Object.hasOwn(pages,state))return back.click();
    const page=new DOMParser().parseFromString(pages[state],'text/html').querySelector('main');
    const css=container.ownerDocument.createElement('style');
    css.textContent=style;
    container.dataset.priceGuide='';
    container.replaceChildren(css,page);
    for(const tab of page.querySelectorAll('[data-mf-state]')){
      const next=tab.dataset.mfState;
      if(next===state)tab.setAttribute('aria-current','page');
      else tab.addEventListener('click',()=>navigate({screen:'price-policy',state:next}),{signal});
    }
    page.querySelector('[data-mf-go="q1/before"]').addEventListener('click',begin,{signal});
  },
  profilePhoto:()=>({read:()=>picture,write(value){check(session.signal);picture=value||'';return '';}}),
  prepareBusinessFields(fields,signal){
    check(signal);
    return prepareBusinessLogo(fields,{adapter:memberAdapter,signal,
      readLogo:id=>logos.get(id)||'',
      writeLogo(id,value){check(signal);if(value)logos.set(id,value);else logos.delete(id);}
    });
  },
  mountSiteDirectory(root){
    return mountSiteDirectoryChoice(root,{adapter:memberAdapter,signal:session.signal,
      active:()=>!ended&&account.authenticated===true});
  },
  ready:new Promise(resolve=>{resolveReady=resolve;}),request,roleRequest:request,
  mountNotificationPush({mountDevice}){
    if(ended||!account.authenticated)return;
    return mountDevice({state:'review',checked:deviceAlerts,onChange(value){
      if(ended||!account.authenticated)return false;
      deviceAlerts=value;return true;
    }});
  }
};
const replay=new Map();
function requestExamples(){
  if(!ready||!account.authenticated||ended||requested)return;
  requested=true;
  owner.postMessage('examples');
}
function receiveExamples(value){
  if(!requested||examples||!account.authenticated||ended)return;
  if(!['quotes','businesses','purchases','cases','notifications'].every(key=>Array.isArray(value?.[key]))||
    !validNotificationPreferences(value.preferences))return;
  examples=value;
  if(Array.isArray(examples.calendar?.rows)){
    // Reuse only the date projection for lines returned by this buyer's read.
    memberAdapter.deliveryPage=({items,deliveryView,signal})=>{
      check(signal);
      const dates=new Map(examples.calendar.rows.map(row=>[row.key,row]));
      const rows=ordersForDelivery(items).map(row=>({...row,day:dates.get(row.key)?.day??row.day}));
      return deliveryView(rows,{initial:rows.find(row=>row.key===examples.calendar.initial),changeDates:row=>dates.get(row.key)?.choices});
    };
  }
  if(initial.active&&!initial.unread){
    for(const item of examples.notifications)if(!item.readAt){item.readAt=item.createdAt;item.revision++;}
  }
  preferences={preferences:value.preferences,revision:0,updatedAt:null,delivery:{webPush:false}};
  resolveReady();
  mountBuyerTools();
}
function endSession(){
  ended=true;session.abort();code='';account.authenticated=false;account.unread=0;
  delete memberAdapter.deliveryPage;
  picture='';accountData.profile=null;
  deviceAlerts=modeNoticeDismissed=false;examples=preferences=null;replay.clear();logos.clear();resolveReady();
}
function check(signal){
  if(ended||signal?.aborted)throw new DOMException('Review ended','AbortError');
  if(!account.authenticated)throw Error('AUTHENTICATION_REQUIRED');
}
async function request(path,body,signal){
  check(signal);await memberAdapter.ready;check(signal);
  if(body==null){
    if(path==='/account')return structuredClone(accountData);
    if(path==='/pass-order-options'&&examples.passOrderOptions)return structuredClone(examples.passOrderOptions);
    if(path==='/purchases')return {items:structuredClone(examples.purchases)};
    if(path==='/notifications')return {items:structuredClone(examples.notifications)};
    if(path==='/notification-preferences')return structuredClone(preferences);
    if(path==='?settlements=summary')return {pending:examples.cases.filter(row=>row.kind==='delivery'&&row.state==='SETTLEMENT_REVIEW').length};
    if(path==='?settlements=1&context=1')return {cases:structuredClone(examples.cases),next:null};
    if(path==='/businesses'||path==='/workspace'){
      const businesses=structuredClone(examples.businesses.filter(row=>!row.deleted));
      return path==='/workspace'?{businesses,quotes:structuredClone(examples.quotes)}:{businesses};
    }
    throw Error('OFFLINE_REVIEW_ONLY');
  }
  if(typeof body.requestKey!=='string'||!body.requestKey)throw Error('INVALID_INPUT');
  const key=body.requestKey,signature=JSON.stringify([path,body]),prior=replay.get(key);
  if(prior){
    if(prior.signature!==signature)throw Error('IDEMPOTENCY_CONFLICT');
    return structuredClone(prior.result);
  }
  const now=new Date().toISOString(),revision=current=>{
    if(body.expectedRevision!==current)throw Error('REVISION_CONFLICT');
    return current+1;
  };
  let result;
  if(path==='/account'&&body.action==='update'){
    const {name,phone}=body.profile??{};
    if(typeof name!=='string'||!name.trim()||name.length>80||typeof phone!=='string'||phone.length>24)throw Error('INVALID_PROFILE');
    accountData.revision=revision(accountData.revision);
    accountData.profile={...accountData.profile,name:name.trim(),phone:phone.trim()};
    result=structuredClone(accountData);
  }else if(path==='/businesses'){
    const {id,profile,deleted}=body;
    if(typeof id!=='string'||!id||typeof deleted!=='boolean'||typeof profile?.name!=='string'||!profile.name.trim()||
      profile.postal&&!/^\d{5}$/.test(profile.postal)||profile.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email))throw Error('INVALID_PROFILE');
    const old=examples.businesses.find(row=>row.id===id);
    if(deleted&&!old)throw Error('NOT_FOUND');
    result={id,profile:structuredClone(profile),deleted,revision:revision(old?.revision??0),updatedAt:now};
    examples.businesses=[result,...examples.businesses.filter(row=>row.id!==id)];
  }else if(path==='/notifications'&&body.action==='read'){
    const item=examples.notifications.find(row=>row.id===body.id);
    if(!item)throw Error('NOT_FOUND');
    item.revision=revision(item.revision);item.readAt=now;
    result={id:item.id,revision:item.revision,readAt:item.readAt};
    account.unread=examples.notifications.filter(row=>!row.readAt).length;
    if(!account.unread)owner.postMessage('read');
  }else if(path==='/notification-preferences'&&body.action==='update'){
    if(!validNotificationPreferences(body.preferences))throw Error('INVALID_NOTIFICATION_PREFERENCES');
    result=preferences={...preferences,preferences:{...body.preferences},revision:revision(preferences.revision),updatedAt:now};
  }else throw Error('OFFLINE_REVIEW_ONLY');
  replay.set(key,{signature,result});
  return structuredClone(result);
}
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(path,body,abort)=>{
  if(body!==null||!['/purchases','/workspace'].includes(path))throw Error('OFFLINE_REVIEW_ONLY');
  check(abort);
  return structuredClone(examples.wallet[path.slice(1)]);
};

// Both wallet views use the same buyer-only examples. The consultation form
// receives only a reader. No request method or reservation state exists here.
async function openBuyerConsultation(opener,signal){
  await memberAdapter.ready;
  if(signal.aborted||!account.authenticated||!opener.isConnected)return true;
  const source=examples.consultation;
  if(typeof source!=='string'||!crypto.subtle)return false;
  const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
  if(signal.aborted||!account.authenticated||!opener.isConnected)return true;
  const hash=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!=='7b78a3dc7ba7c1d504b26675d5daff691e1b2626a93eec16d4d8ef394ac90dca')return false;
  if(document.querySelector('[data-research-drawer]'))return true;
  const {info,booking,style}=JSON.parse(source);
  const adapter={roleRequest:read,consultation:{readOnly:true,load({signal}){
    const workspace=read('/workspace',null,signal);
    return {targets:(workspace.quotes||[]).map(q=>({id:q.id,label:q.productName||'발급 견적',detail:[q.businessName,q.serviceDate].filter(Boolean).join(' · '),expiresAt:q.expires_at,orgId:q.org_id,siteId:q.site_id}))};
  }}};
  const module={id:'drawer',mount:mountConsultation,render:()=>booking,
    renderPassDetail:pass=>renderPassDetail(pass,esc,passMarks,passBadge)};
  const dispose=mountResearchDrawer({container:document.body,scene:{html:info,state:'info',styles:[style]},module,signal,
    api:{mode:'product',adapter,bindWheel,calendarSource:KR_HOLIDAY_SNAPSHOT,
      reduced:()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      paintChoice(input){
        input.parentElement.classList.add('order-choice-row');
        input.insertAdjacentHTML('afterend','<i class="order-choice-mark" aria-hidden="true">'+choiceCheck+'</i>');
      }},
    onClose(){dispose();if(opener.isConnected)opener.focus({preventScroll:true});}
  });
  return true;
}
async function mountBuyerPasses(container,signal){
  check(signal);await memberAdapter.ready;check(signal);
  const source=examples.passStyle;
  if(typeof source!=='string'||!crypto.subtle)throw Error('PASS_STYLE_UNAVAILABLE');
  const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
  check(signal);
  const hash=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!=='c40967691235f22d2ce331eae98faff9ea07cd0c2f793e1f8e659d4e993d6570')throw Error('PASS_STYLE_UNAVAILABLE');
  const doc=container.ownerDocument,root=doc.createElement('div'),style=doc.createElement('style');
  root.className='product-panel-body research-scene-panel ds';
  root.dataset.appScreen='passes';root.dataset.appState='grid';
  style.textContent=source;root.append(style);container.replaceChildren(root);

  // Only the wallet primitives from the reviewed product-ui createSharedUi.
  const icon = (name, size=22) => {
    if(name==='next')return directionArrow(doc,'right').outerHTML;
    const paths={close:'M6 6l12 12M18 6L6 18',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',file:'M7 3h7l5 5v13H5V3zM14 3v6h5M8 13h8M8 17h6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',deck:'M6 3h15v17H6zM3 7v15h14'};
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.file}"/></svg>`;
  };
  const renderButton=(text,action,kind='primary',extra='')=>`<button type="button" class="btn ${kind}" data-action="${esc(action)}" ${extra}>${text}</button>`;
  let elementSequence=0;
  const uid=(prefix='field')=>`qa-${String(prefix).replace(/[^a-z0-9_-]/gi,'-')}-${++elementSequence}`;
  const renderer=createWalletRenderer(window,{esc,icon,uid,button(text,action,kind,extra){
    // Preserve the detail's focus target without opening other work areas.
    if(action==='work-quotes')extra='aria-disabled="true"';
    if(['work-delivery','new-quote','confirm-tear'].includes(action))extra='disabled';
    return renderButton(text,action,kind,extra);
  }},createCustomerControls());
  const collection=installPassCollection(window,bindQuantityMenu,{
    mountToolbarSelect,sourceName:()=>'qa-fixture',adjustRows:rows=>rows.map(row=>({...row,canReceive:false}))
  });
  const dispose=collection.mount(root,'grid',{
    signal,adapter:{request:read,roleRequest:read},select:()=>false,
    reduced:()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
  },renderer);
  session.signal.addEventListener('abort',dispose,{once:true,signal});
  await dispose.ready;
  return dispose;
}
// The product header is outside #page-home. Keep one dial across changes
// between the retained intro, form and the buyer's own full-page views.
let updateNotice;
function mountBuyerTools(){
  const root=document.body,app=document.getElementById('app');
  const menu=document.querySelector('header.header .brand').__orderAccountMenu;
  if(!menu||!menu.inspect().authenticated||ended)return;
  const style=document.createElement('style');
  // Scope the original shell rules to this frame's document-level owner.
  const body=quickToolsBadgeCss
    .replace('html:has(#order-single[data-member-tools])','html:has(body[data-member-tools]):not(:has(body>.research-drawer))')
    .replaceAll('#order-single[data-member-tools]','body[data-member-tools]:not(:has(#app:not([hidden]) #page-home.active,>.research-drawer))')
    .replaceAll('#order-app-quote','#app');
  style.textContent=quickToolsBaseCss+(quickToolsCss+body).replaceAll('#order-single','body[data-member-tools]')
    +eggMarketChartCss+passOrderCss+orderSelectCss+
    'body>:is(#pass-order-dialog,#egg-market-chart,[data-product-gooey]){font:var(--type-label)/1.55 var(--font);letter-spacing:normal}'+
    'body[data-member-tools]:has(>.research-drawer)>[data-product-gooey]{display:none}'+
    'html:has(body>:is(#pass-order-dialog,#egg-market-chart)[open],body[data-member-tools]>.research-drawer){overflow:hidden;scrollbar-gutter:auto}'+
    '@media(min-width:481px){body[data-member-tools]{'+quickToolsColumn+'}}'+
    '@media(any-pointer:coarse){@scope (#pass-order-dialog,#egg-market-chart,.research-scene-panel[data-app-screen=passes]){'+touchFieldCss+'}}';
  document.head.append(style);
  const {mountDial}=createQuickTools({mountGooey:createGooey(window,createScrollMotion(window)),openEggMarketChart,openPassOrder});
  const api={adapter:memberAdapter,applicationHeader:{menu,subscribe(fn){updateNotice=fn;return ()=>{updateNotice=null;};}},
    readMarketChart:memberAdapter.readMarketChart,reduced:()=>matchMedia('(prefers-reduced-motion: reduce)').matches};
  let nav,life,home;
  function clear(){life?.abort();nav?.remove();}
  function sync(){
    const intro=!app.hidden&&document.getElementById('page-home').classList.contains('active');
    if(home===intro||ended)return;
    clear();home=intro;life=new AbortController();
    nav=document.createElement('nav');nav.className=intro?'ob-quick':'research-quick';nav.setAttribute('aria-label','빠른 메뉴');
    root.append(nav);
    mountDial(root,nav,api,life);
    if(!intro)positionQuickTools(root,nav,life);
  }
  const observer=new MutationObserver(sync);
  observer.observe(app,{attributeFilter:['hidden']});
  observer.observe(document.getElementById('page-home'),{attributeFilter:['class']});
  session.signal.addEventListener('abort',()=>{observer.disconnect();clear();style.remove();},{once:true});
  sync();
}
const account={
  memberAdapter,onStateChange(snapshot){updateNotice?.(snapshot);},
  authenticated:initial.active,unread:initial.active&&initial.unread?1:0,
  canAccess:id=>!['profile.connections','manage.dashboard'].includes(id),
  renderPanel({id,container,signal}){
    if(id==='manage.research.passes.grid'&&!ended&&account.authenticated===true&&!signal.aborted)
      return mountBuyerPasses(container,signal);
  },
  navigate(id){
    if(id!=='profile.logout'||ended||!account.authenticated)return;
    endSession();
    document.body.inert=true;
    document.body.hidden=true; // The parent removes the frame after pagehide cleanup.
    owner.postMessage('signed-out');
  }
};
// The private build hides the general LAB toolbar. Use its existing, offline
// responses for signed-in buyers so a site can be reviewed through Q3.
// A new, signed-out frame always starts with both unavailable again.
function useBuyerExamples(){
  if(!account.authenticated||ended)return;
  installAvatar(window);
  for(const [id,value] of [['qa-lab-address','synthetic'],['qa-lab-dns','example-route']]){
    const control=document.getElementById(id);
    control.value=value;
    if(control.value!==value)throw Error('MEMBER_REVIEW_EXAMPLE_UNAVAILABLE');
    control.dispatchEvent(new Event('change'));
  }
}
useBuyerExamples();
window.ORDER_BRAND_ACCOUNT_CONTEXT=account;
// The real feature endpoint is never contacted, regardless of the current role.
window.fetch=async path=>{
  if(path==='/api/order/features')return Response.json({orderMenu:account.authenticated});
  throw TypeError('OFFLINE_REVIEW_ONLY');
};

// The first member form is opened by the owner. Subsequent switches re-use
// the editor and its two in-memory draft keys inside this one opaque frame.
// No input, address, or session value is sent to the parent.
let app,remount;
const template=initial.active?[...document.querySelectorAll('#page-form,#page-result,body>dialog:not(#guest-access)')].map(node=>node.cloneNode(true)):[];
async function onModeRequest(simple){
  if(ended)return;
  const quoteMode=simple?'simple':'detailed';
  if(!initial.active){owner.postMessage(quoteMode);return;}
  if(!account.authenticated)return;
  app.editor.dispose();
  for(const node of template)document.getElementById(node.id).replaceWith(node.cloneNode(true));
  delete document.documentElement.dataset.quoteMode;
  document.documentElement.dataset.storageReady='false';
  await remount(quoteMode);
  if(!ended)app.editor.navigate({page:'form',step:'q1'});
}
export function createOrderApp(options){
  if(!initial.active)return boot({...options,onModeRequest});
  // Same listener lifetime as the research workspace. Disposing a form must
  // leave the account, its buttons and the other mode's stored draft alone.
  const life=new AbortController(),{signal}=life;
  const scope=object=>object&&new Proxy(object,{get(target,key){
    if(key==='addEventListener')return (type,listener,settings)=>{
      const opts=typeof settings==='boolean'?{capture:settings}:settings;
      target.addEventListener(type,listener,{...opts,signal:opts?.signal?AbortSignal.any([signal,opts.signal]):signal});
    };
    if(key==='fonts'||key==='visualViewport')return scope(target[key]);
    const value=Reflect.get(target,key,target);
    return typeof value==='function'&&!/^[A-Z]/.test(String(key))?value.bind(target):value;
  }});
  const menu=mountOrderMenu({simple:options.quoteMode==='simple',switchMode:()=>document.getElementById('quote-mode-switch').click()});
  const release=mountQuoteModePresentation(document.body,window);
  const dialogs=new Set(document.querySelectorAll('body>dialog'));
  const environment={
    document:scope(document),window:scope(window),
    // Keep only the switch preference in this frame, across editor remounts.
    modeNoticeKey:'modeNotice',
    localStorage:{
      getItem:key=>key==='modeNotice'&&modeNoticeDismissed?'dismissed':null,
      setItem(key,value){if(!ended&&key==='modeNotice')modeNoticeDismissed=value==='dismissed';}
    },
    openConsultation:opener=>openBuyerConsultation(opener,AbortSignal.any([signal,session.signal])),
    menuTrigger:()=>document.getElementById('order-trigger'),showModal:dialog=>dialog.showModal(),
    canFocus:()=>!signal.aborted&&(document.hasFocus()||navigator.userActivation?.isActive===true),
    get disposed(){return signal.aborted;},
    dispose(){
      life.abort();menu.destroy();release();
      for(const node of document.querySelectorAll('body>dialog'))if(!dialogs.has(node))node.remove();
    }
  };
  app=boot({...options,environment,onModeRequest});
  return {...app,environment};
}
export function mountIntroduction(doc,{mountOrderEditor,...options}={}){
  if(initial.active){
    // The editor restores its own stage. Do not restore the previous mode's
    // offset when the modal history entry closes in the review frame.
    if('scrollRestoration' in history)history.scrollRestoration='manual';
    options.onHomeRequest=()=>app.showHome();
    options.openDetailed=()=>app.openDetailed();
  }
  function signIn(email,password){
    if(ended||account.authenticated||!code||email!==buyer||password!==code)return false;
    code='';account.authenticated=true;account.unread=1;
    useBuyerExamples();
    doc.querySelector('header.header .brand').__orderAccountMenu.update(account);
    owner.postMessage('signed-in');
    requestExamples();
    return true;
  }
  const open=mount(doc,{...options,signIn,onModeRequest,policies:{...developmentPolicies,loadPolicy:reviewPolicy},async loadBusinessClasses(){
    check();await memberAdapter.ready;check();
    return examples.businessClasses;
  }});
  remount=quoteMode=>mountOrderEditor({quoteMode,onAuthRequest:open});
  owner.onmessage=({data})=>{
    if(data?.examples){receiveExamples(data.examples);return;}
    if(!ended&&account.authenticated&&Object.hasOwn(data??{},'chart')){pendingChart?.(data);return;}
    if(data!=='fill'||account.authenticated||ended)return;
    if(!doc.querySelector('dialog[open]'))doc.getElementById('start').click();
    const root=doc.querySelector('#guest-access[open] #access-content[data-auth-screen="login"]');
    if(!root)return;
    code=crypto.randomUUID();
    for(const [name,value] of [['email',buyer],['password',code]]){
      const input=root.querySelector('[name="'+name+'"]');
      input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    root.parentElement.scrollTop=0;
  };
  doc.getElementById('guest-access').addEventListener('close',()=>{code='';});
  window.addEventListener('pagehide',()=>{endSession();owner.close();},{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  owner.postMessage('ready');ready=true;
  requestExamples();
  return open;
}
