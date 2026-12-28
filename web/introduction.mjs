import {bindBottomSheet} from './bottom-sheet.mjs';
import {createAccountAccess} from './account-access.mjs';
import {createBusinessVerification} from './business-verification.mjs';
import {mountIntroPagination,introSlide,introOffset,introDuration} from './intro-pagination.mjs';

import {mountSavedQuotePanel,savedQuoteCss} from './saved-quote-panel.mjs';
import {issuedPassCss} from './issued-pass.mjs';
import {mountManagement,mountManagementPanel,managementCss} from './management.mjs';
import {mountNotifications,notificationCss} from './notifications.mjs';
import {createCommonControlPaint,sharedArrowCss} from './notification-preferences-ui.mjs';
import {createFieldControls} from './address-ui.mjs';
import {mountBusinessDirectory,businessDirectoryCss,savedBusinessActionsCss,memberFormCss} from './business-directory.mjs';
import * as regions from './region-reference.mjs';

export function mountIntroduction(doc,{signIn,onModeRequest,onHomeRequest,openDetailed}={}) {
  const home=doc.getElementById('page-home');
  if(!home?.querySelector('.intro-track'))return;
  const win=doc.defaultView,rail=home.querySelector('.intro-track'),panel=home.querySelector('.intro-window');
  const pages=Array.from(rail.children),nav=home.querySelector('.intro-dots');
  const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  pages.slice(0,3).forEach((slide,index)=>{
    const art=slide.querySelector('[data-intro-art]');
    const template=doc.createElement('template');
    template.innerHTML=introSlide(index+1);
    template.content.querySelector('[data-intro-art]').replaceWith(art);
    slide.replaceChildren(template.content);
  });
  const pagination=mountIntroPagination(nav,()=>motion.matches);
  const access=doc.getElementById('guest-access'),company=doc.getElementById('order-company');
  const detail=home.querySelector('.intro-modes .detail'),simple=home.querySelector('.intro-modes .simple');
  let page=0,start=null,skipClick=false,selecting=false;
  const move=(index,focus=false,duration=0)=>{
    const next=Math.min(pages.length-1,Math.max(0,index));
    const resize=member()&&Math.min(page,next)===2&&Math.max(page,next)===3;
    const from=resize&&!motion.matches?modeFrames():null;
    const wasFocused=resize&&(steps.contains(doc.activeElement)||nav.contains(doc.activeElement)||panel.contains(doc.activeElement));
    page=next;
    rail.style.setProperty('--intro-settle',(motion.matches?0:duration)+'ms');
    rail.classList.remove('dragging');
    rail.style.transform='translate3d('+(-page*100)+'%,0,0)';
    pages.forEach((slide,i)=>{slide.inert=page!==i;});
    syncRole();pagination.select(page+1);
    syncIcons();
    if(from)resizeModes(from,next);
    if(focus||wasFocused)(nav.hidden?simple:nav.querySelector('[aria-current]')).focus({preventScroll:true});
  };
  nav.addEventListener('click',e=>{
    const dot=e.target.closest('button');
    if(dot)move(Number(dot.dataset.mfIntro)-1);
  });
  home.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(page+(e.key==='ArrowLeft'?-1:1),true);
    }
  });
  panel.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||selecting||panel.classList.contains('zoomed'))return;
    skipClick=false;start={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,drag:false};
  });
  panel.addEventListener('pointermove',e=>{
    if(start?.id!==e.pointerId)return;
    let dx=e.clientX-start.x;
    if(!start.drag){
      if(Math.abs(dx)<7)return;
      if(Math.abs(e.clientY-start.y)>Math.abs(dx)){start=null;return;}
      panel.setPointerCapture(e.pointerId);rail.classList.add('dragging');start.drag=true;
    }
    if(motion.matches)return;
    start.distance=introOffset(dx,panel.clientWidth,pages[page-Math.sign(dx)]);
    rail.style.transform='translate3d(calc('+(-page*100)+'% + '+start.distance+'px),0,0)';
  });
  const end=e=>{
    // A touch implicitly captured by a child changes owner on the first drag.
    if(e.type==='lostpointercapture'&&e.target!==panel)return;
    if(start?.id!==e.pointerId)return;
    const origin=start;start=null;
    if(!origin.drag)return;
    const dx=e.clientX-origin.x;
    const advance=e.type==='pointerup'&&(Math.abs(dx)>panel.clientWidth*.19||(Math.abs(dx)>25&&e.timeStamp-origin.time<240));
    const next=page+(advance?-Math.sign(dx):0);
    // Only a released drag settles. Dots and arrow keys switch directly.
    const width=panel.clientWidth||1;
    const duration=introDuration(origin.distance||0,pages[next]?(page-next)*width:0,width);
    skipClick=true;move(next,false,duration);
  };
  for(const name of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(name,end);
  function syncZoom(){
    const zoomed=win.visualViewport?.scale>1.01;
    panel.classList.toggle('zoomed',zoomed);
    if(zoomed&&start){start=null;move(page);}
  }
  win.visualViewport?.addEventListener('resize',syncZoom);
  syncZoom();

  // Shared file-search and bolt paths, keyframes and click timing from
  // scripts/r3/authored/intro-icons and research-app/onboarding-polish.
  const icons=[simple,detail].map(button=>{
    const lens=button.querySelector('[data-icon-lens]'),file=button.querySelector('[data-icon-page]');
    const points=file?[[0,0,0],[-1.4,.3,0],[-.4,-1.3,0],[.7,-.4,0],[0,0,0]]:
      [[0,0,0],[.8,-1.6,6],[1.2,-2,8],[-1,1.6,-5],[.3,-.5,2],[0,0,0]];
    let timer,active=[];
    function stop(){win.clearTimeout(timer);for(const m of active)m.cancel();active=[];}
    function play(choose=false){
      stop();
      if(motion.matches||doc.hidden||page!==3||home.inert||!home.classList.contains('active')||access.open||company.open||!lens.animate)return;
      const frames=points.map(([x,y,r])=>({transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg)'}));
      const animation=lens.animate(frames,{duration:choose?260:file?800:640,easing:'ease-in-out'});
      active=[animation];
      if(file)active.push(file.animate([1,1.08,.98,1].map((s,i)=>({transform:'scale('+s+')',offset:[0,.4,.75,1][i]})),{duration:choose?260:600,easing:'ease-in-out'}));
      if(choose)return animation.finished;
      timer=win.setTimeout(play,2000+Math.random()*1000);
    }
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!selecting)play();});
    return {button,play,stop};
  });
  function syncIcons(){for(const icon of icons)icon.play();}
  motion.addEventListener('change',syncIcons);
  doc.addEventListener('visibilitychange',syncIcons);
  win.addEventListener('pagehide',()=>icons.forEach(icon=>icon.stop()));
  // Route interactivity changes once. The end of its fade must not cancel a tap.
  new win.MutationObserver(syncIcons).observe(home,{attributes:true,attributeFilter:['inert']});
  panel.addEventListener('click',async e=>{
    if(skipClick&&e.detail>0){e.preventDefault();skipClick=false;return;}
    const button=e.target.closest('.intro-modes button');
    if(!button||selecting||page!==3)return;
    selecting=true;
    try{
      await icons.find(i=>i.button===button).play(true);
      if(page!==3||home.inert||doc.hidden)return;
      if(button===detail&&!member()){showAccess(button,'login',openDetailed);return;}
      startQuote(button===simple);
    }catch(error){if(error.name!=='AbortError')throw error;}
    finally{selecting=false;}
  });

  const account=createAccountAccess(doc.getElementById('access-content'),{
    signIn:typeof signIn==='function'?(email,password)=>{
      if(signIn(email,password)!==true)return false;
      if(afterLogin&&member())finishLogin(afterLogin);
      else accessSheet.close();
      return true;
    }:undefined
  });
  const accessSheet=bindBottomSheet(access,{onClose:()=>{
    afterLogin=null;
    account.clear();
    delete access.dataset.policyReader;
    access.setAttribute('aria-describedby','guest-message');
  }});
  const companySheet=bindBottomSheet(company,{kind:'company'});
  let accessPrior,afterLogin=null;
  function showAccess(opener,mode='login',resume=null){
    if(access.open)return;
    accessPrior=win.history.state;
    afterLogin=resume;
    account.show(mode);
    access.querySelector('.account-scroll').scrollTop=0;
    accessSheet.open(opener,()=>win.matchMedia('(any-pointer:coarse)').matches?access:
      access.querySelector('input[name=email]')||access);
    syncIcons();
  }
  const login=doc.getElementById('start'),signup=doc.getElementById('intro-signup');
  const brand=doc.querySelector('header.header .brand');
  const member=()=>brand?.__orderAccountMenu?.inspect().authenticated===true;
  const steps=home.querySelector('.intro-member-actions');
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
  const syncRole=()=>{
    const active=member(),cards=active&&page===3;
    login.hidden=active;steps.hidden=!active||cards;nav.hidden=cards;
    home.classList.toggle('member-choice',cards);
    doc.body.toggleAttribute('data-member-tools',active);
  };
  // Measure the same two actions before and after a member's 3 ↔ 4 transition.
  function modeFrames(){
    return [...(page===3?[simple,detail]:steps.children)].map(button=>{
      const style=win.getComputedStyle(button);
      return {button,rect:button.getBoundingClientRect(),borderRadius:style.borderRadius,borderWidth:style.borderWidth};
    });
  }
  function resizeModes(from,target){
    const show=()=>{
      if(!member()||page!==target||motion.matches||home.inert)return;
      const timing={duration:420,easing:'cubic-bezier(0.28, 0.12, 0.2, 1)'};
      const frame=({rect,borderRadius,borderWidth},x,y)=>({width:rect.width+'px',height:rect.height+'px',borderRadius,borderWidth,transform:'translate('+x+'px,'+y+'px)'});
      modeFrames().forEach((to,i)=>{
        const prev=from[i],a=prev.rect,b=to.rect;
        if(!a.width||!b.width||!to.button.animate)return;
        to.button.animate([frame(prev,a.x-b.x,a.y-b.y),frame(to,0,0)],timing);
        const icon=to.button.querySelector('svg');
        if(icon){
          icon.animate([{opacity:0},{opacity:1}],timing);
          to.button.querySelector('span').animate([{transform:'translateY(-37px)'},{transform:'none'}],timing);
        }
      });
    };
    const slide=rail.getAnimations().find(a=>a.transitionProperty==='transform');
    if(slide)slide.finished.then(show,()=>{});else show();
  }
  if(brand)new win.MutationObserver(syncRole).observe(brand,{attributes:true,attributeFilter:['data-authenticated']});
  if(win.history.state?.returnToModes&&win.performance.getEntriesByType('navigation')[0]?.type==='back_forward')move(3);
  else syncRole();
  doc.getElementById('intro-member-simple').onclick=()=>{if(member())startQuote(true);};
  doc.getElementById('intro-member-detailed').onclick=()=>{if(member())startQuote(false);};
  login.onclick=()=>showAccess(login);
  signup.onclick=()=>showAccess(signup,'signup');
  doc.getElementById('guest-close').onclick=()=>accessSheet.close();
  access.addEventListener('close',syncIcons);
  company.addEventListener('close',syncIcons);
  const mark=brand?.querySelector('svg.brand-mark')?.cloneNode(true);
  if(mark){
    mark.removeAttribute('class');
    company.querySelector('.ob-dots-logo').append(mark);
  }
  const note=company.querySelector('.ob-policy');
  const policies=company.querySelectorAll('[data-info]');
  const messages={
    delivery:'배송·취소·환불 안내를 준비하고 있어요.',
    support:'고객센터 연락처가 아직 등록되지 않았어요.'
  };
  function disclosure(target){
    const expand=target&&target.getAttribute('aria-expanded')!=='true';
    for(const b of policies)if(!b.hasAttribute('aria-haspopup'))b.setAttribute('aria-expanded',String(!!expand&&b===target));
    note.hidden=!expand;
    note.querySelector('p').textContent=expand?messages[target.dataset.info]:'';
  }
  for(const b of policies){
    const kind=b.dataset.info;
    if(kind!=='terms'&&kind!=='privacy'){
      b.onclick=()=>disclosure(b);
      continue;
    }
    b.removeAttribute('aria-expanded');
    b.setAttribute('aria-haspopup','dialog');
    b.setAttribute('aria-controls',access.id);
    b.onclick=()=>{
      if(access.open)return;
      disclosure(null);
      access.dataset.policyReader='';
      access.removeAttribute('aria-describedby');
      account.showPolicy(kind==='terms'?'required':'privacy');
      accessSheet.open(b,()=>access.querySelector('[data-term][aria-pressed=true]'));
    };
  }
  for(const info of doc.querySelectorAll('[aria-controls=order-company]')){
    info.onclick=()=>{
      disclosure(null);company.querySelector('.company-scroll').scrollTop=0;
      companySheet.open(info);syncIcons();
    };
  }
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
  let previous;
  const business=createBusinessVerification(registration,{back:()=>{
    if(previous)win.history.back();
  }});
  function leavePage(){
    const restore=previous;
    if(!restore)return;
    previous=null;
    if(restore.view){restore.life.abort();restore.view.remove();}
    else{business.clear();registration.hidden=true;}
    app.hidden=false;
    win.scrollTo({top:restore.y,behavior:'instant'});
    if(restore.opener?.isConnected)restore.opener.focus({preventScroll:true});
  }
  win.addEventListener('popstate',event=>{
    if(!previous||event.state?.businessRegistration||event.state?.memberView)return;
    event.stopImmediatePropagation();
    const directory=previous.directory;
    if(directory?.pending()||directory?.dirty()){
      win.history.pushState({memberView:true},'',win.location.href);
      if(!directory.pending())void directory.cancelEdit();
      return;
    }
    leavePage();
    if(directory)doc.getElementById('section-q3')?.dispatchEvent(new win.Event('order-q3-account-ready'));
  },{capture:true});
  win.addEventListener('pagehide',()=>{
    if(access.open){account.clear();accessSheet.close({immediate:true});}
    leavePage();
  });

  // Only an authenticated provider supplies the buyer's own projections.
  // Account data never goes in the URL, history entry or persistent storage.
  const context=win.ORDER_BRAND_ACCOUNT_CONTEXT,adapter=context?.memberAdapter,menu=brand?.__orderAccountMenu;
  if(menu&&adapter){
    const style=doc.createElement('style');
    style.nonce=doc.querySelector('script[nonce],style[nonce]')?.nonce||'';
    style.textContent=memberFormCss+sharedArrowCss+issuedPassCss+savedQuoteCss+managementCss+notificationCss+businessDirectoryCss+savedBusinessActionsCss+createCommonControlPaint(doc).switchCss;
    doc.head.append(style);
    const renderProfile=context.renderPanel;
    const setUnread=count=>{if(member()){context.unread=count;menu.setUnread(count);}};
    const inbox={adapter,createCommonControlPaint,setUnread};
    async function onNavigate({screen,selectedId,opener}){
      if(!member()||!await menu.requestClose({focus:false})||!member())return false;
      if(previous&&!previous.view||previous?.directory?.pending())return false;
      if(previous?.directory?.dirty()&&!await previous.directory.cancelEdit())return false;
      if(screen==='onboarding'){
        if(previous)leavePage();
        if(!home.classList.contains('active')&&onHomeRequest?.()!==true)return false;
        move(3,true);return true;
      }
      if(previous){previous.life.abort();previous.view.remove();}
      else win.history.pushState({memberView:true},'',win.location.href);
      const view=doc.createElement('section'),container=doc.createElement('div'),life=new win.AbortController();
      const back=registration.querySelector('[data-app-back]').cloneNode(true);
      back.onclick=()=>win.history.back();
      view.id='member-view';view.className='ds';view.append(back,container);
      previous={view,life,opener:opener||menu.trigger,y:previous?.y??win.scrollY};
      app.hidden=true;app.after(view);win.scrollTo({top:0,behavior:'instant'});
      back.focus({preventScroll:true});
      const signal=life.signal;
      if(screen==='business'){
        container.className='product-panel-body mgmt-business';
        const services=createFieldControls({document:doc});
        const directory=mountBusinessDirectory({root:container,adapter,regions,services,signal});
        previous.directory=directory;
        signal.addEventListener('abort',()=>{directory.dispose();services.dispose();},{once:true});
      }else if(screen==='notifications'){
        mountNotifications({...inbox,container,signal,mode:'full',selectedId});
      }else mountManagement({container,adapter,screen,signal});
      return true;
    }
    context.openBusiness=opener=>onNavigate({screen:'business',opener});
    context.renderPanel=args=>{
      if(!member()||args.signal.aborted)return;
      const {id}=args;
      if(id==='manage.quotes'||id==='manage.quotes.expired')return mountSavedQuotePanel({...args,onNavigate,
        state:id==='manage.quotes'?'list':'expired',readIssued:signal=>adapter.roleRequest('/workspace',null,signal)});
      if(id==='manage.delivery'||id==='manage.payments')return mountManagementPanel({...args,adapter,onNavigate});
      if(id==='notifications')return mountNotifications({...args,...inbox,showPreferences:true,streamlined:true,
        onRequestDetail:item=>onNavigate({screen:'notifications',selectedId:item.id}),
        onOpenAll:()=>onNavigate({screen:'notifications'})});
      return renderProfile?.call(context,args);
    };
    menu.update(context);
  }
  return function requestVerification(request){
    if(previous)return;
    if(request?.afterLogin){showAccess(request.opener||login,'login',request.afterLogin);return;}
    const opener=doc.querySelector('#page-result.active :is([data-action=verify],[data-action=signup])')||doc.activeElement;
    if(!member()){showAccess(opener,'signup');return;}
    previous={opener,y:win.scrollY};
    win.history.pushState({businessRegistration:true},'',win.location.href);
    app.hidden=true;registration.hidden=false;business.show();
    win.scrollTo({top:0,behavior:'instant'});
    registration.querySelector('button')?.focus({preventScroll:true});
  };
}
