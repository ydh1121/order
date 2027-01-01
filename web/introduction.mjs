import {bindBottomSheet,mountQuoteCompany,mountSheetViewport,createScrollMotion} from './bottom-sheet.mjs';
import {createAccountAccess} from './account-access.mjs';
import {createBusinessVerification} from './business-verification.mjs';
import {introMarkup,mountIntroScene} from './intro-pagination.mjs';

import {mountSavedQuotePanel,savedQuoteCss} from './saved-quote-panel.mjs';
import {issuedPassCss} from './issued-pass.mjs';
import {accountPresentation,mountProfilePanel,showDevice} from './account-panels.mjs';
import {mountManagement,mountManagementPanel,managementCss} from './management.mjs';
import {mountNotifications,notificationCss} from './notifications.mjs';
import {mountServiceCenter} from './service-center.mjs';
import {mountCustomerOperations,orderDetailRoute} from './customer-operations.mjs';
import {createCommonControlPaint,sharedArrowCss,directionalControlsCss} from './notification-preferences-ui.mjs';
import {createFieldControls} from './address-ui.mjs';
import {bindQuantityMenu,mountToolbarSelect} from './quantity-menu.mjs';
import {mountBusinessDirectory,businessDirectoryCss,savedBusinessActionsCss,memberFormCss,tapHighlightCss} from './business-directory.mjs';
import * as regions from './region-reference.mjs';

// Display only. This edition cannot publish terms or submit consent.
let sampleDocuments;
export const developmentPolicies={
  async loadPolicy(id,{signal}){
    if(!sampleDocuments){
      const response=await fetch('/service-policies.json',{credentials:'omit',referrerPolicy:'no-referrer',signal});
      if(!response.ok)throw Error('POLICY_NOT_FOUND');
      sampleDocuments=await response.json();
    }
    const policy=sampleDocuments[id];
    return this.isPreview(policy)?structuredClone(policy):undefined;
  },
  isPreview:p=>p?.version==='2026.12.21-r3'&&p.status==='fixture'&&
    p.fixture?.kind==='dummy'&&p.fixture.commercial===false
};

export function mountIntroduction(doc,{signIn,onModeRequest,onHomeRequest,openDetailed,policies,loadBusinessClasses}={}) {
  const home=doc.getElementById('page-home');
  const frame=home?.querySelector('#order-app-page');
  if(!frame)return;
  mountSheetViewport(doc.body);
  const win=doc.defaultView,access=doc.getElementById('guest-access');
  const brand=doc.querySelector('header.header .brand');
  const member=()=>brand?.__orderAccountMenu?.inspect().authenticated===true;
  const art=doc.getElementById('intro-art').content.querySelectorAll('img');
  const mark=brand?.querySelector('svg.brand-mark')?.outerHTML||'';
  const signup=doc.getElementById('intro-signup');
  const reduced=()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const applicationHeader={element:brand?.closest('header'),menu:brand?.__orderAccountMenu};
  const markup=step=>introMarkup({step,member:member(),art:art[step-1]?.outerHTML,brand:mark});
  let page=win.history.state?.returnToModes&&win.performance.getEntriesByType('navigation')[0]?.type==='back_forward'?3:0;
  let mounted,dispose,restoreCompany;
  if(!policies&&['order-ooo.pages.dev','127.0.0.1','localhost','[::1]'].includes(win.location.hostname))policies=developmentPolicies;
  const account=createAccountAccess(doc.getElementById('access-content'),{
    policies:policies&&{...policies,mountScrollIndex:createScrollMotion(win).mountScrollIndex},
    signIn:typeof signIn==='function'?(email,password)=>{
      if(signIn(email,password)!==true)return false;
      if(member()&&afterLogin)finishLogin(afterLogin);
      else if(member()&&home.classList.contains('active'))finishLogin(()=>move(3,true));
      else accessSheet.close();
      return true;
    }:undefined
  });
  const accessSheet=bindBottomSheet(access,{onClose:()=>{
    afterLogin=null;
    if(restoreCompany){const restore=restoreCompany;restoreCompany=null;restore();}
    account.clear();
    delete access.dataset.policyReader;
  }});
  let accessPrior,afterLogin=null;
  function showAccess(opener,mode='login',resume=null){
    if(access.open)return;
    accessPrior=win.history.state;
    afterLogin=resume;
    account.show(mode);
    accessSheet.open(opener,()=>{
      if(!win.matchMedia('(any-pointer:coarse)').matches)return access.querySelector('input[name=email]')||access;
      const sheet=access.querySelector('.auth-sheet');
      sheet.focus({preventScroll:true,focusVisible:win.OrderInputFocus?.modality!=='pointer'});
    });
  }
  function startQuote(isSimple){
    if(!isSimple){openDetailed();return;}
    if(onModeRequest)return onModeRequest(true);
    const target=new URL(win.location.href);
    target.searchParams.delete('quote');target.searchParams.delete('step');
    target.searchParams.set('mode','simple');target.hash='/form';
    // Simple mode can load a new document. Preserve just the originating step on Back.
    if(page===3)win.history.replaceState({...win.history.state,returnToModes:true},'');
    win.location.assign(target.href);
  }

  function move(index,focus=false){
    const step=index+1;
    const state=(member()?'member-':'guest-')+step;
    const event=new win.CustomEvent('order:onboarding',{cancelable:true,detail:{state,markup:markup(step)}});
    if(!frame.dispatchEvent(event))page=index;
    if(focus)frame.querySelector('.ob-main')?.focus({preventScroll:true});
  }
  function select(target,state,opener){
    if(target==='onboarding'){move(Number(state.slice(-1))-1);return true;}
    if(target==='login'||(target==='detailed'&&!member())){
      showAccess(opener,'login',opener?.classList.contains('ob-mode')?openDetailed:null);
      return false;
    }
    if(target==='simple'||target==='detailed'){
      if(!home.inert&&!doc.hidden)startQuote(target==='simple');
      return false;
    }
    if(target==='terms'&&!access.open){
      access.dataset.policyReader='';
      account.showPolicy(state==='privacy'?'privacy':'required');
      accessSheet.open(opener,()=>access.querySelector('[data-term][aria-pressed=true]'));
    }
    return false;
  }
  const api={applicationHeader,reduced,select,introPreview:async step=>markup(step),
    onSupport(modal,state,opener){
      const unavailable=()=>{
        const note=modal.querySelector('.ob-policy');
        note.hidden=false;
        note.querySelector('p').textContent='고객센터 연락처가 아직 등록되지 않았어요.';
        modal.querySelector('[data-action=delivery-policy]').setAttribute('aria-expanded','false');
      };
      if(state!=='home'&&!(state==='contact'&&(!member()||buyer())))return unavailable();
      if(previous?.view)return;
      const company=modal.closest('.ob').querySelector('[data-company-open]');
      (quote.contains(modal)?quote:frame).dispatchEvent(new win.Event('order:leave'));
      const parent=previous,y=win.scrollY;
      if(parent){registration.hidden=true;previous=null;}
      showBuyerPage({screen:'help-center',state},{modal,company,opener,unavailable},parent&&(()=>{
        const fallback=previous.restoreSupport;
        leavePage();
        previous=parent;app.hidden=true;registration.hidden=false;
        win.scrollTo({top:y,behavior:'instant'});
        if(fallback)fallback();else company.focus({preventScroll:true});
      }));
    }};
  function showBuyerPage(initial,{modal,company,opener,unavailable,panel},restore){
      // Only the buyer's existing purchase projection. No submission or change transport.
      const purchases={selectedPurchaseId:initial.screen==='order-detail'?adapter.selectedPurchaseId:null,request:(path,body,signal)=>{
        if(!buyer()||path!=='/purchases'||body!==null||signal.aborted)throw new win.DOMException('Closed','AbortError');
        return adapter.request('/purchases',null,signal);
      }};
      // Only the shared service center's signed-out view is available to guests.
      const guestSupport=Boolean(company)&&!member();
      const contactHistory=buyer()?adapter.contactHistory:undefined;
      if(guestSupport)purchases.context={actor:{authenticated:false}};
      function show(route,restoreParent){
        const {container,back,signal}=openPage(company?undefined:opener,panel);
        previous.restoreParent=restoreParent;
        const canNavigate=(screen,state)=>
          guestSupport?screen==='help-center'&&state==='contact':buyer()&&(
          screen==='help-center'&&(['issue','contact'].includes(state)||contactHistory&&['history','detail'].includes(state))||
          screen==='price-policy'&&typeof adapter.mountPriceGuide==='function'&&['overview','validity','conditions'].includes(state)||
          screen==='delivery-schedule'&&state==='calendar'||
          screen==='customer-orders'&&state==='list'||
          screen==='order-detail'&&purchases.selectedPurchaseId
        );
        function navigate(next){
          if(signal.aborted)return false;
          if(guestSupport&&next.screen==='login'&&next.state==='empty'){
            return select('login','empty',container.querySelector('[data-mf-go="login/empty"]'));
          }
          if(!canNavigate(next.screen,next.state)){
            if(!company)return false;
            previous.restoreSupport=()=>{
              if(!company.isConnected)return;
              company.click();unavailable();opener.focus({preventScroll:true});
            };
            back.click();
            return false;
          }
          show(next,()=>guestSupport||buyer()?show(route,restoreParent):leavePage());
          win.history.pushState({memberView:true},'',win.location.href);
        }
        const options={adapter:purchases,signal,back,navigate,canNavigate,bindToolbarMenu:bindQuantityMenu,mountToolbarSelect};
        if(route.screen==='delivery-schedule')options.renderContent=adapter?.deliveryPage;
        if(route.screen==='help-center')mountServiceCenter(container,route,{...options,content:{localFile:adapter?.localFile===true,contactHistory}});
        else if(route.screen==='price-policy')adapter.mountPriceGuide(container,route.state,{signal,back,navigate,begin(){
          if(signal.aborted||!buyer())return;
          if(quote.contains(modal))leavePage();
          else startQuote(true);
        }});
        else mountCustomerOperations(container,route,options);
      }
      show(initial,restore);
  }
  function syncRole(){
    const active=member();
    doc.body.toggleAttribute('data-member-tools',active);
    signup.hidden=active;
    if(mounted===active)return;
    dispose?.();
    mounted=active;
    frame.innerHTML=markup(page+1);
    dispose=mountIntroScene(frame,(active?'member-':'guest-')+(page+1),api);
  }
  function policy(event){restoreCompany=event.detail.restore;}
  const quote=doc.getElementById('order-app-quote');
  const footer=doc.createElement('template');
  syncRole();
  footer.content.append(frame.querySelector('footer').cloneNode(true),frame.querySelector('.ob-shade').cloneNode(true));
  footer.content.querySelector('[data-company-open]').id='quote-company';
  let releaseCompany=mountQuoteCompany(quote,doc.getElementById('app'),footer,api);
  frame.addEventListener('order:footer-terms',policy);
  quote.addEventListener('order:footer-terms',policy);
  if(brand)new win.MutationObserver(syncRole).observe(brand,{attributes:true,attributeFilter:['data-authenticated']});
  signup.onclick=()=>showAccess(signup,'signup');
  function finishLogin(next){
    // Retire the dialog's history entry before app.mjs pushes the form.
    // With reduced motion, closing a sheet can finish before history.back().
    const entry=win.history.state;
    accessSheet.close({after:()=>{
      const resume=()=>{
        if(access.open)return;
        if(entry!==accessPrior&&win.history.state===entry&&win.performance.now()-begin<1000)win.requestAnimationFrame(resume);
        else if(member())next();
      };
      const begin=win.performance.now();resume();
    }});
  }
  // Only the account adapter can supply a member. Showing the registration
  // screen neither changes that identity nor unlocks any quote.
  const registration=doc.getElementById('business-verification');
  const app=doc.getElementById('app');
  // The active page owns the single footer and becomes inert under its sheet.
  function setRegistration(open){
    const stage=open?registration:app;
    quote.dispatchEvent(new win.Event('order:leave'));
    releaseCompany();
    stage.after(quote);
    releaseCompany=mountQuoteCompany(quote,stage,footer,api);
    registration.hidden=!open;
  }
  let previous;
  const business=createBusinessVerification(registration,{loadBusinessClasses,back:()=>{
    if(previous)win.history.back();
  }});
  function openPage(opener,panel){
    // The header survives navigation between the member list and its details.
    let back=previous?.back;
    if(previous){previous.life.abort();previous.view.remove();}
    else{
      win.history.pushState({memberView:true},'',win.location.href);
      back=registration.querySelector('[data-app-back]').cloneNode(true);
      back.onclick=()=>win.history.back();
      applicationHeader.element.prepend(back);
    }
    const view=doc.createElement('section'),container=doc.createElement('div'),life=new win.AbortController();
    view.id='member-view';view.className='ds';view.append(container);
    previous={view,back,life,panel,opener,y:previous?.y??win.scrollY};
    app.hidden=true;app.after(view);win.scrollTo({top:0,behavior:'instant'});
    return {container,back,signal:life.signal};
  }
  function leavePage(){
    const restore=previous;
    if(!restore)return;
    previous=null;
    if(restore.view){restore.life.abort();restore.view.remove();restore.back.remove();}
    else{business.clear();setRegistration(false);}
    app.hidden=false;
    win.scrollTo({top:restore.y,behavior:'instant'});
    const control=restore.opener?.isConnected?restore.opener:
      restore.opener?.dataset.action==='verify'?app.querySelector('[data-order-result] [data-action=verify]'):null;
    control?.focus({preventScroll:true});
  }
  win.addEventListener('popstate',event=>{
    if((event.state?.memberView||event.state?.businessRegistration)&&previous?.restoreParent){
      event.stopImmediatePropagation();
      return previous.restoreParent();
    }
    if(!previous||event.state?.businessRegistration||event.state?.memberView)return;
    event.stopImmediatePropagation();
    const {directory,panel,restoreSupport}=previous;
    if(directory?.pending()||directory?.dirty()){
      win.history.pushState({memberView:true},'',win.location.href);
      if(!directory.pending())void directory.cancelEdit();
      return;
    }
    leavePage();
    restoreSupport?.();
    if(panel&&member())menu.open(panel,{parents:true});
    if(directory)doc.getElementById('section-q3')?.dispatchEvent(new win.Event('order-q3-account-ready'));
  },{capture:true});
  win.addEventListener('pagehide',()=>{
    if(access.open){account.clear();accessSheet.close({immediate:true});}
    leavePage();
  });

  // Only an authenticated provider supplies the buyer's own projections.
  // Account data never goes in the URL, history entry or persistent storage.
  const context=win.ORDER_BRAND_ACCOUNT_CONTEXT,adapter=context?.memberAdapter,menu=brand?.__orderAccountMenu;
  const buyer=()=>!!adapter&&member()&&context.authenticated===true&&win.ORDER_BRAND_ACCOUNT_CONTEXT?.memberAdapter===adapter&&
    (!adapter.context||adapter.context.persona==='buyer'&&adapter.context.actor?.authenticated!==false);
  const style=doc.createElement('style');
  style.nonce=doc.querySelector('script[nonce],style[nonce]')?.nonce||'';
  style.textContent=tapHighlightCss+sharedArrowCss+directionalControlsCss+(menu&&adapter?memberFormCss+issuedPassCss+savedQuoteCss+managementCss+notificationCss+businessDirectoryCss+savedBusinessActionsCss+createCommonControlPaint(doc).switchCss:'');
  doc.head.append(style);
  if(menu&&adapter){
    const renderProfile=context.renderPanel;
    const setUnread=count=>{if(member()){context.unread=count;menu.setUnread(count);}};
    const inbox={adapter,createCommonControlPaint,setUnread};
    async function onNavigate({screen,selectedId,opener,panel}){
      if(!member()||!await menu.requestClose({focus:false})||!member())return false;
      if(previous&&!previous.view||previous?.directory?.pending())return false;
      if(previous?.directory?.dirty()&&!await previous.directory.cancelEdit())return false;
      if(screen==='onboarding'){
        if(previous)leavePage();
        if(!home.classList.contains('active')&&onHomeRequest?.()!==true)return false;
        move(3,true);return true;
      }
      const open=()=>openPage(opener||menu.trigger,panel);
      const {container,back,signal}=open();
      if(screen==='business'){
        back.focus({preventScroll:true});
        container.className='product-panel-body mgmt-business';
        const services=createFieldControls({document:doc});
        const directory=mountBusinessDirectory({root:container,adapter,regions,services,signal,bindMenu:bindQuantityMenu,
          prepareFields:fields=>adapter.prepareBusinessFields?.(fields,signal)});
        previous.directory=directory;
        signal.addEventListener('abort',()=>{directory.dispose();services.dispose();},{once:true});
      }else if(screen==='notifications'){
        back.focus({preventScroll:true});
        mountNotifications({...inbox,container,signal,mode:'full',selectedId});
      }else{
        function mountLedger({container,signal},resumeKey){
          let ledgerReturn;
          mountManagement({container,adapter,screen,signal,resumeKey,
            orderDetail(order,key){
              ledgerReturn={id:order.id,key};
              return orderDetailRoute(order);
            },
            navigate:buyer()?route=>{
              if(!buyer()||signal.aborted||route.screen!=='order-detail'||!ledgerReturn||ledgerReturn.id!==adapter.selectedPurchaseId)return false;
              // The order and line key stay with this buyer's ledger, never in history.
              showBuyerPage(route,{opener:opener||menu.trigger,panel},()=>{
                if(!buyer())return leavePage();
                mountLedger(open(),ledgerReturn.id===adapter.selectedPurchaseId?ledgerReturn.key:null);
              });
              win.history.pushState({memberView:true},'',win.location.href);
            }:null
          });
        }
        mountLedger({container,signal});
      }
      return true;
    }
    context.openBusiness=opener=>onNavigate({screen:'business',opener});
    context.renderPanel=args=>{
      if(!member()||args.signal.aborted)return;
      const {id}=args;
      if(id==='manage.quotes'||id==='manage.quotes.expired')return mountSavedQuotePanel({...args,onNavigate,
        state:id==='manage.quotes'?'list':'expired',readIssued:signal=>adapter.roleRequest('/workspace',null,signal)});
      if(id==='manage.delivery'||id==='manage.payments')return mountManagementPanel({...args,adapter,
        onNavigate:target=>onNavigate({...target,panel:id})});
      if(id==='notifications')return mountNotifications({...args,...inbox,showPreferences:true,streamlined:true,
        onRequestDetail:item=>onNavigate({screen:'notifications',selectedId:item.id,panel:id}),
        onOpenAll:()=>onNavigate({screen:'notifications',panel:id})});
      if(adapter.profilePanels===true){
        if(id==='profile.sessions'&&adapter.currentDevice?.()===true){
          args.container.classList.add('account-devices');
          return showDevice(args.container,win);
        }
        if(id==='profile.account'||id==='profile.personal'){
          const services=createFieldControls({document:doc});
          args.signal.addEventListener('abort',()=>services.dispose(),{once:true});
          return mountProfilePanel({...args,adapter,services,
            presentation:{...accountPresentation,profilePhoto:adapter.profilePhoto}});
        }
      }
      return renderProfile?.call(context,args);
    };
    menu.update(context);
  }
  return function requestVerification(request){
    if(previous)return;
    if(request?.action==='consult'&&!member())return showAccess(request.opener,'login');
    if(request?.afterLogin){showAccess(request.opener||doc.getElementById('start'),'login',request.afterLogin);return;}
    const opener=doc.querySelector('#page-result.active :is([data-action=verify],[data-action=signup])')||doc.activeElement;
    if(!member()){showAccess(opener,'signup');return;}
    previous={opener,y:win.scrollY};
    win.history.pushState({businessRegistration:true},'',win.location.href);
    app.hidden=true;setRegistration(true);business.show();
    win.scrollTo({top:0,behavior:'instant'});
    registration.querySelector('button')?.focus({preventScroll:true});
  };
}
