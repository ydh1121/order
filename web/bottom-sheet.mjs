// The gesture uses a single translation for all snap points, drags and elastic travel.
// It never owns business timers or server requests.
export function mountSheetGesture(sheet, handles, {signal, reduced, close, open = true, surface, manageScroll = true}) {
  if (!sheet) return;
  let active = null, offset = 0, snapped = 0, pending = null, ignoreClick = false;
  const doc=sheet.ownerDocument, scroll=doc.scrollingElement || doc.documentElement;
  let restore=null;
  function activate(){if(!manageScroll||restore!==null)return;restore=scroll.style.overflow;scroll.style.overflow='hidden';}
  function deactivate(){if(restore===null)return;scroll.style.overflow=restore;restore=null;}
  const travel = () => Math.max(120, sheet.getBoundingClientRect().height);
  const peek = () => Math.min(108, travel() * .2);
  const place = value => {
    offset = value;
    sheet.style.transform = value ? 'translate3d(0,'+value+'px,0)' : '';
  };
  function snap(to) {
    pending?.cancel(); pending = null;
    const from = offset;
    snapped = to;
    sheet.dataset.sheetSnap = to ? 'peek' : 'open';
    place(to);
    if (!reduced?.() && sheet.animate && from !== to) {
      pending = sheet.animate([{transform:'translateY('+from+'px)'},{transform:'translateY('+to+'px)'}],
        {duration:210,easing:'cubic-bezier(.2,.85,.3,1)'});
      pending.finished.catch(()=>{});
    }
  }
  function start(event) {
    if (event.currentTarget===surface && event.target!==surface) return;
    if(surface===sheet&&event.currentTarget===surface){
      const r=sheet.getBoundingClientRect();
      if(event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)return;
    }
    if (event.button !== 0 || active || event.isPrimary === false) return;
    pending?.cancel(); pending=null; ignoreClick=false;
    active={id:event.pointerId,y:event.clientY,start:offset};
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }
  function move(event) {
    if (active?.id !== event.pointerId) return;
    const dy=event.clientY-active.y, raw=active.start+dy;
    ignoreClick ||= Math.abs(dy)>5;
    place(Math.max(0,Math.min(raw,travel())));
  }
  function end(event) {
    if (active?.id !== event.pointerId) return;
    const dy=event.clientY-active.y;
    active=null;
    if (event.type === 'pointercancel' || event.type === 'lostpointercapture') {snap(snapped);return;}
    if (dy>0 && (offset>=travel()*.4 || (snapped>0 && dy>peek()*.6))) {
      close({offset});return;
    }
    snap(offset>peek()*.55 ? peek() : 0);
  }
  for (const handle of [...handles,surface].filter(Boolean)) {
    for (const [event,run] of [['pointerdown',start],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',end]])
      handle.addEventListener(event,run,{signal});
    // A fast grip drag can leave a compositor fling that consumes the next
    // tap. Do not cancel a tap, a pinch, or scrolling inside the sheet body.
    if(handle!==surface)handle.addEventListener('touchmove',event=>{
      if(active&&event.cancelable&&event.touches.length===1&&Math.abs(event.touches[0].clientY-active.y)>5)event.preventDefault();
    },{passive:false,signal});
    handle.addEventListener('click',event=>{
      if(handle===surface&&event.target!==surface)return;
      if(ignoreClick&&event.detail!==0){ignoreClick=false;event.preventDefault();event.stopImmediatePropagation();}
    },{capture:true,signal});
  }
  signal?.addEventListener('abort',()=>{active=null;pending?.cancel();place(0);deactivate();},{once:true});
  snap(0);if(open)activate();
  return {
    activate,deactivate,
    stop(){active=null;pending?.cancel();pending=null;},
    reset(){active=null;ignoreClick=false;pending?.cancel();pending=null;offset=snapped=0;sheet.dataset.sheetSnap='open';place(0);}
  };
}

// After the keyboard pans, leave the grip and at least one suggestion visible.
// The native dialog and the embedded sheet own different scroll containers.
export function revealSheetField(sheet,scroll=sheet){
  const doc=sheet.ownerDocument,win=doc.defaultView,vp=win.visualViewport;
  if(!vp?.height||vp.scale>1.01||!win.matchMedia('(any-pointer:coarse)').matches)return;
  const input=doc.activeElement;
  if(!scroll?.contains(input)||!input.matches('input,textarea'))return;
  const field=input.closest('.input-shell')||input,box=field.getBoundingClientRect();
  const list=field.querySelector('.ui-email-suggestions:not([hidden])');
  const panel=scroll.getBoundingClientRect(),grip=sheet.querySelector('.sheet-handle');
  const top=Math.max(grip?.getBoundingClientRect().bottom??panel.top,vp.offsetTop)+8;
  const bottom=Math.min(panel.bottom,vp.offsetTop+vp.height)-8;
  if(bottom<=top)return;
  const delta=box.top<top?box.top-top:Math.max(0,Math.min(box.top-top,box.bottom+(list?108:0)-bottom));
  if(Math.abs(delta)>0.5)scroll.scrollTop+=delta;
  if(list)sheet.style.setProperty('--email-room',Math.max(54,Math.min(192,bottom-field.getBoundingClientRect().bottom-4))+'px');
}

// The native dialog and the embedded customer sheet share the same motion.
// Keep this function self-contained for the existing browser serializer.
export function sheetMotionSpec(kind,opening,from){
  const login=kind==='login',auth=login||kind==='auth';
  const hidden=auth?'translateY(105%)':'translate3d(0,100%,0)';
  const opened=auth?'translateY(0)':'translate3d(0,0,0)';
  const frames=[{transform:from??(opening?hidden:opened)},{transform:opening?opened:hidden}];
  if(login&&!opening){frames[0].filter='blur(0px)';frames[1].filter='blur(2px)';}
  const duration=opening?(auth?360:300):(login?350:auth?300:240);
  return {frames,timing:{duration,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'},dimDuration:login?280:250};
}

// One gesture owner for the customer sheets. The native dialog shell owns
// focus, page locking, keyboard geometry, back navigation and nested dialogs.
export function bindBottomSheet(dialog,{kind='auth',onClose}={}) {
  const win=dialog.ownerDocument.defaultView,shell=win.OrderModalShell;
  const grip=dialog.querySelector('.company-handle button');
  const auth=kind==='auth',company=kind==='company';
  if(auth){
    const scroll=dialog.querySelector('.account-scroll');
    let frame=0;
    function fit(){
      if(frame)return;
      frame=win.requestAnimationFrame(()=>{
        frame=0;
        if(dialog.open)revealSheetField(dialog,scroll);
      });
    }
    for(const type of ['focusin','input','order-modal-viewport'])dialog.addEventListener(type,fit);
    dialog.addEventListener('close',()=>{
      if(frame)win.cancelAnimationFrame(frame);
      frame=0;dialog.style.removeProperty('--email-room');
    });
  }
  const gesture=mountSheetGesture(dialog,[grip],{
    open:false,manageScroll:false,surface:company||kind==='date'?dialog:null,
    reduced:()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches,
    close:()=>shell.requestClose(dialog,'close')
  });
  grip.addEventListener('click',()=>shell.requestClose(dialog,'close'));
  dialog.addEventListener('focusin',e=>{
    if(dialog.dataset.sheetSnap==='peek'&&e.target!==grip)gesture.reset();
  });
  dialog.addEventListener('close',()=>{
    if(!dialog.open){gesture.reset();onClose?.();}
  });
  function motion(opening,from){
    if(!opening)gesture.stop();
    const screen=auth&&dialog.dataset.authScreen==='login'?'login':kind;
    const {frames,timing,dimDuration}=sheetMotionSpec(screen,opening,opening?undefined:from);
    const animation=dialog.animate(frames,timing);
    let backdropAnimation=null;
    if(auth&&!opening)try{
      backdropAnimation=dialog.animate([{opacity:1},{opacity:0}],
        {duration:dimDuration,easing:'ease-out',fill:'both',pseudoElement:'::backdrop'});
    }catch{}
    return {animation,backdropAnimation};
  }
  const close=options=>shell.close(dialog,options);
  shell.bind(dialog,()=>close(),{motion});
  function open(opener,initialFocus=grip){
    if(dialog.open)return;
    gesture.reset();dialog.scrollTop=0;
    shell.open(dialog,{history:true,variant:'sheet',returnFocus:opener,initialFocus});
  }
  return {open,close,reset:gesture.reset};
}

export function createCompanySheet({shell,stage,api,signal,pause,resume}){
    const w=shell.ownerDocument.defaultView;
    const shade=shell.querySelector('.ob-shade'),modal=shade.querySelector('.ob-drawer');
    const grip=modal.querySelector('.ob-grip'),opener=shell.querySelector('[data-company-open]');
    let paused=[];
    let companyHeaderInert=null,companyMotion=null,companyEpoch=0;
    const restoreCompanyHeader=()=>{const header=api.applicationHeader?.element;if(header&&companyHeaderInert!==null){header.inert=companyHeaderInert;companyHeaderInert=null;}};
    const controller=mountSheetGesture(modal,[grip],{signal,reduced:api.reduced,open:false,surface:shade,close:()=>show(false)});
    function show(open,{immediate=false,restoreFocus=true}={}){
      const wasHidden=shade.hidden||companyEpoch===0,version=++companyEpoch;
      const from=wasHidden?undefined:w.getComputedStyle(modal).transform;
      const {frames,timing}=sheetMotionSpec('company',open,from);
      companyMotion?.cancel();companyMotion=null;
      const header=api.applicationHeader?.element;
      if(open){
        if(header){if(companyHeaderInert===null)companyHeaderInert=Boolean(header.inert);header.inert=true;}
        controller?.activate();pause?.();
        if(wasHidden){
          paused=stage.getAnimations?.({subtree:true}).filter(a=>a.playState==='running')||[];
          for(const animation of paused)animation.pause();
          for(const svg of stage.querySelectorAll('svg'))svg.pauseAnimations?.();
        }
        // The mobile sheet shares the document canvas with login. A native
        // top-layer popover has its own viewport and backdrop in WebKit.
        const inPage=w.matchMedia?.('(any-pointer:coarse)')?.matches;
        if(inPage)shade.removeAttribute('popover');else shade.setAttribute('popover','manual');
        stage.inert=true;opener.inert=true;shell.classList.add('footer-open');
        shade.hidden=false;
        if(!inPage&&shade.showPopover&&!shade.matches(':popover-open'))shade.showPopover();
        // The opener is inert now. Keep Escape and Tab inside the sheet
        // from the first frame, even while the opening motion is running.
        grip.focus({preventScroll:true});
      }
      shade.dataset.sheetOpen=String(open);
      // The curtain is already painted on the first frame. Fading a parent
      // of the blur isolates the filter from the page until the fade ends.
      modal.style.transform=open?'none':frames[1].transform;
      const finish=()=>{
        if(version!==companyEpoch||signal.aborted)return;
        companyMotion=null;
        if(open){controller?.reset();return;}
        if(shade.hidePopover&&shade.matches(':popover-open'))shade.hidePopover();shade.hidden=true;modal.style.removeProperty('transform');
        controller?.deactivate();controller?.reset();restoreCompanyHeader();stage.inert=false;opener.inert=false;shell.classList.remove('footer-open');
        resume?.();
        for(const animation of paused)animation.play();paused=[];
        for(const svg of stage.querySelectorAll('svg'))svg.unpauseAnimations?.();
        if(restoreFocus&&opener.isConnected)opener.focus({preventScroll:true});
      };
      if(immediate||api.reduced?.()||!modal.animate){finish();return;}
      const motion=companyMotion=modal.animate(frames,timing);
      motion.finished.then(()=>{
        if(version!==companyEpoch||signal.aborted)return;
        motion.cancel();finish();
      },()=>{});
    }
    signal.addEventListener('abort',()=>{
      companyEpoch++;companyMotion?.cancel();
      if(shade.hidePopover&&shade.matches(':popover-open'))shade.hidePopover();
      restoreCompanyHeader();
    },{once:true});
    return show;
}

export function mountQuoteCompany(root,stage,template,api){
  if(!template||!api)return;
  const doc=root.ownerDocument,w=doc.defaultView,ctl=new w.AbortController(),{signal}=ctl;
  const shell=doc.createElement('div');shell.className='ob quote-company';
  const fragment=template.content.cloneNode(true);
  shell.append(fragment.querySelector('footer'));root.append(shell);
  let show,shade,modal;
  const close=()=>{if(shade&&!shade.hidden)show(false,{immediate:true,restoreFocus:false});};
  root.addEventListener(api.leaveEvent||'order:leave',close,{signal});
  shell.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(b?.hasAttribute('data-company-open')){
      if(!show){
        shell.append(fragment);shade=shell.querySelector('.ob-shade');modal=shade.querySelector('.ob-drawer');
        show=createCompanySheet({shell,stage,api,signal});
      }
      show(true);return;
    }
    if(!show||shade.hidden)return;
    if(e.target===shade||b?.hasAttribute('data-company-close')){show(false);return;}
    if(b?.dataset.action==='delivery-policy'){
      const note=modal.querySelector('.ob-policy');note.hidden=b.getAttribute('aria-expanded')==='true';
      note.querySelector('p').textContent='배송·취소·환불 안내를 준비하고 있어요.';
      b.setAttribute('aria-expanded',String(!note.hidden));
    }else if(b?.dataset.mfGo){
      const [target,state]=b.dataset.mfGo.split('/'),height=modal.getBoundingClientRect().height;
      if(target==='help-center'&&api.onSupport){api.onSupport(modal,state,b);return;}
      close();
      if(target==='terms')root.dispatchEvent(new w.CustomEvent('order:footer-terms',{bubbles:true,detail:{
        height,restore(){if(!signal.aborted&&!root.hidden){show(true,{immediate:true});b.focus({preventScroll:true});}}
      }}));
      api.select(target,state,b);
    }
  },{signal});
  shell.addEventListener('keydown',e=>{
    if(!shade||shade.hidden)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();show(false);}
    if(e.key==='Tab'){
      const buttons=[...modal.querySelectorAll('button:not(:disabled)')].filter(b=>!b.closest('[hidden]'));
      if(e.shiftKey&&doc.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}
      else if(!e.shiftKey&&doc.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
    }
  },{signal});
  return ()=>{ctl.abort();shell.remove();};
}
