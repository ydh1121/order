// Only in the isolated buyer build. The public entry never imports this file.
// All member state is synthetic. The host can retain only expiry and read state.
import {createOrderApp as boot} from '../../web/app.mjs';
import {mountIntroduction as mount} from '../../web/introduction.mjs';
import {installAvatar,mountSiteDirectoryChoice,prepareBusinessLogo} from '../../web/business-directory.mjs';
import {validNotificationPreferences} from '../../web/notification-preferences-ui.mjs';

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
let deviceAlerts=false;
const session=new AbortController();
const logos=new Map();
let picture='';
const accountData={revision:0,capabilities:{emailLogin:true},profile:{name:'테스트 구매 회원',email:buyer,phone:'010-0000-0000',connections:[]}};
const memberAdapter={
  profilePanels:true,
  currentDevice:()=>!ended&&account.authenticated===true,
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
  if(initial.active&&!initial.unread){
    for(const item of examples.notifications)if(!item.readAt){item.readAt=item.createdAt;item.revision++;}
  }
  preferences={preferences:value.preferences,revision:0,updatedAt:null,delivery:{webPush:false}};
  resolveReady();
}
function endSession(){
  ended=true;session.abort();code='';account.authenticated=false;account.unread=0;
  picture='';accountData.profile=null;
  deviceAlerts=false;examples=preferences=null;replay.clear();logos.clear();resolveReady();
}
function check(signal){
  if(ended||signal?.aborted)throw new DOMException('Review ended','AbortError');
  if(!account.authenticated)throw Error('AUTHENTICATION_REQUIRED');
}
async function request(path,body,signal){
  check(signal);await memberAdapter.ready;check(signal);
  if(body==null){
    if(path==='/account')return structuredClone(accountData);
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
const account={
  memberAdapter,
  authenticated:initial.active,unread:initial.active&&initial.unread?1:0,
  canAccess:id=>!['profile.connections','manage.dashboard'].includes(id),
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

// A sandboxed document cannot carry an OWNER cookie to a new document.
// Request only an existing mode. The authenticated parent supplies the fixed path.
function onModeRequest(simple){
  if(!ended)owner.postMessage(simple?'simple':'detailed');
}
export function createOrderApp(options){return boot({...options,onModeRequest});}
export function mountIntroduction(doc,options={}){
  function signIn(email,password){
    if(ended||account.authenticated||!code||email!==buyer||password!==code)return false;
    code='';account.authenticated=true;account.unread=1;
    useBuyerExamples();
    doc.querySelector('header.header .brand').__orderAccountMenu.update(account);
    owner.postMessage('signed-in');
    requestExamples();
    return true;
  }
  // The owner-only parent supplies the retained review edition before signup.
  // It grants neither a buyer session nor publication rights.
  const records=new Map();
  const isPreview=p=>p?.version==='2026.12.21-r3'&&p.status==='fixture'&&
    p.fixture?.kind==='dummy'&&p.fixture.commercial===false;
  const policies={isPreview,loadPolicy(id){
    if(!ended&&!account.authenticated&&['required','privacy','optional'].includes(id))return records.get(id);
  }};
  const open=mount(doc,{...options,signIn,onModeRequest,policies,async loadBusinessClasses(){
    check();await memberAdapter.ready;check();
    return examples.businessClasses;
  }});
  doc.getElementById('guest-message').textContent='테스트 계정만 사용할 수 있어요. 실제 개인정보는 입력하지 마세요.';
  owner.onmessage=({data})=>{
    if(data?.examples){receiveExamples(data.examples);return;}
    if(Array.isArray(data?.policies)&&!ended&&!account.authenticated&&!records.size){
      for(const policy of data.policies)if(isPreview(policy)&&['required','privacy','optional'].includes(policy.id))records.set(policy.id,policy);
      return;
    }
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
  if(!account.authenticated)owner.postMessage('policies');
  requestExamples();
  return open;
}
