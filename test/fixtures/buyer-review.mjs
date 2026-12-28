// Only in the isolated buyer build. The public entry never imports this file.
// All member state is synthetic. The host can retain only expiry and read state.
import {createOrderApp as boot} from '../../web/app.mjs';
import {mountIntroduction as mount} from '../../web/introduction.mjs';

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
const account={
  authenticated:initial.active,unread:initial.active&&initial.unread?1:0,
  canAccess:id=>!['profile.connections','manage.dashboard'].includes(id),
  navigate(id){
    if(id!=='profile.logout'||ended||!account.authenticated)return;
    ended=true;code='';account.authenticated=false;account.unread=0;
    document.body.inert=true;
    document.body.replaceChildren();
    owner.postMessage('signed-out');
  },
  renderPanel({container,id,setUnread}){
    if(!account.authenticated||ended)return;
    const messages={
      'profile.account':buyer,
      'profile.personal':'테스트 구매 회원 · 합성 계정',
      'manage.business':'합성 사업장 · 검수 매장',
      'manage.delivery':'검수 매장의 납품 일정이 없습니다.',
      'manage.payments':'이 계정에서는 실제 결제와 정산을 이용할 수 없습니다.',
      'manage.quotes':'발급된 오더 패스가 없습니다.',
      notifications:'테스트 구매 회원으로 로그인했습니다.'
    };
    if(id==='notifications'){account.unread=0;setUnread(0);owner.postMessage('read');}
    container.textContent=messages[id]||'이 화면은 아직 연결되지 않았습니다.';
  }
};
// The private build hides the general LAB toolbar. Use its existing, offline
// responses for signed-in buyers so a site can be reviewed through Q3.
// A new, signed-out frame always starts with both unavailable again.
function useBuyerExamples(){
  if(!account.authenticated||ended)return;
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
export function mountIntroduction(doc){
  function signIn(email,password){
    if(ended||account.authenticated||!code||email!==buyer||password!==code)return false;
    code='';account.authenticated=true;account.unread=1;
    useBuyerExamples();
    doc.querySelector('header.header .brand').__orderAccountMenu.update(account);
    owner.postMessage('signed-in');
    return true;
  }
  const open=mount(doc,{signIn,onModeRequest});
  doc.getElementById('guest-message').textContent='테스트 계정만 사용할 수 있어요. 실제 개인정보는 입력하지 마세요.';
  owner.onmessage=({data})=>{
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
  window.addEventListener('pagehide',()=>{code='';owner.close();},{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  owner.postMessage('ready');
  return open;
}
