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
    // WebKit can start selecting the sheet on an upward grip drag and
    // hand the next drag to the native text-selection controller.
    if (event.pointerType === 'mouse' && event.cancelable && event.target === event.currentTarget &&
        event.currentTarget !== surface && event.currentTarget.matches?.('.sheet-handle')) event.preventDefault();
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

// Opaque equivalent of rgb(22 29 36 / 35%) over the white application header.
const sheetChrome='#adb0b2';

// The original gestures freeze document scrolling while a sheet is open.
// A document-positioned overlay must retain that position even when opened
// from the footer of a long form. The visual viewport can pan during editing.
export function mountSheetViewport(root,signal){
  const doc=root.ownerDocument,win=doc.defaultView;
  if(!win.matchMedia?.('(any-pointer:coarse)')?.matches)return;
  const page=doc.scrollingElement||doc.documentElement,vp=win.visualViewport;
  const events=[[win,'scroll'],[win,'resize'],[vp,'scroll'],[vp,'resize']];
  // An embedded frame doesn't own the surrounding browser UI. In the
  // standalone view insert a temporary hint ahead of any existing theme.
  const theme=doc.createElement('meta');
  theme.name='theme-color';theme.content=sheetChrome;
  function tint(active){
    if(win!==win.top||active===theme.isConnected)return;
    doc.documentElement.toggleAttribute('data-sheet-viewport',active);
    if(active)doc.head.insertBefore(theme,doc.head.querySelector('meta[name=theme-color]'));
    else theme.remove();
  }
  function update(){
    // Measure the actual containing block. During rubber-band scrolling
    // its top can be positive, and the visual viewport can pan separately.
    root.style.setProperty('--sheet-origin',-root.getBoundingClientRect().top+'px');
    const pan=vp?.offsetTop||0;
    root.style.setProperty('--sheet-pan',Math.abs(pan)+'px');
    root.style.setProperty('--sheet-floor',Math.max(0,pan+(vp?.height||0))+'px');
    // Floating Safari controls can report identical svh/lvh, including a
    // zero safe-area inset. Extend the actual dark scroll surface by the
    // remaining screen space without moving the grip or adding a strip.
    const travel=Math.max(0,(win.screen?.height||0)-win.innerHeight);
    root.style.setProperty('--sheet-chrome-travel',Math.min(160,travel)+'px');
  }
  function clear(){
    tint(false);
    for(const [target,name] of events)target?.removeEventListener(name,update);
    root.style.removeProperty('--sheet-origin');
    root.style.removeProperty('--sheet-pan');
    root.style.removeProperty('--sheet-floor');
    root.style.removeProperty('--sheet-chrome-travel');
  }
  function sync(){
    if(page.style.overflow!=='hidden'&&!page.classList.contains('ui-modal-locked')){clear();return;}
    tint(Boolean(root.querySelector('.ob.footer-open,.product-auth-sheet:not(dialog),dialog[open].product-auth-sheet,dialog[open].order-sheet,.r3-bottom-panel:not([hidden]),[data-withdraw-dialog][open]')));
    update();
    for(const [target,name] of events)target?.addEventListener(name,update,{passive:true,signal});
  }
  const lock=new win.MutationObserver(sync);
  lock.observe(page,{attributes:true,attributeFilter:['style','class']});
  signal?.addEventListener('abort',()=>{lock.disconnect();clear();},{once:true});
  sync();
}

// Safari may pan the visual viewport without resizing the layout. Let
// the body scroll above its keyboard, with the original grip in place
// whenever the active field and a menu row still fit.
export function fitAuthEditor(root,signal,reveal){
  const win=root.ownerDocument.defaultView;
  const sheet=root.querySelector('.auth-sheet'),vp=win.visualViewport;
  if(!sheet||!vp||!win.matchMedia?.('(any-pointer:coarse)')?.matches)return;
  let frame=0;
  function clear(){
    delete sheet.dataset.keyboardFit;
    for(const key of ['--auth-rest','--auth-bottom','--auth-height','--email-room'])sheet.style.removeProperty(key);
  }
  function update(){
    frame=0;
    if(!sheet.isConnected||sheet.hidden||signal.aborted||!vp.height||vp.scale>1.01)return;
    const floor=sheet.parentElement.clientHeight;
    if(floor-vp.height>1){
      if(!sheet.hasAttribute('data-keyboard-fit')){
        // The original sheet already includes the browser's lower inset.
        const inset=parseFloat(win.getComputedStyle(sheet).bottom)||0;
        sheet.style.setProperty('--auth-rest',Math.max(0,sheet.offsetHeight+inset)+'px');
        sheet.dataset.keyboardFit='';
      }
      sheet.style.setProperty('--auth-bottom',Math.max(0,floor-vp.height-vp.offsetTop)+'px');
      sheet.style.setProperty('--auth-height',Math.max(0,vp.height-20)+'px');
    }else clear();
    reveal(sheet);
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(update);}
  for(const type of ['resize','scroll'])vp.addEventListener(type,schedule,{passive:true,signal});
  win.addEventListener('resize',schedule,{passive:true,signal});
  for(const type of ['focusin','input'])root.addEventListener(type,schedule,{signal});
  // Switching sheets can occur before the outgoing keyboard closes.
  update();schedule();
  signal.addEventListener('abort',()=>{if(frame)win.cancelAnimationFrame(frame);clear();},{once:true});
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
  const auth=kind==='auth',company=kind==='company';
  const sheet=auth?dialog.querySelector('.auth-sheet'):dialog;
  const grip=sheet.querySelector(auth?'.sheet-handle':'.company-handle button');
  const dim=auth?dialog.querySelector('.sheet-dim'):null;
  let editor;
  dim?.addEventListener('click',()=>shell.requestClose(dialog,'backdrop'));
  const gesture=mountSheetGesture(sheet,[grip],{
    open:false,manageScroll:false,surface:dim||(company||kind==='date'?dialog:null),
    reduced:()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches,
    close:()=>shell.requestClose(dialog,'close')
  });
  if(!auth)grip.addEventListener('click',()=>shell.requestClose(dialog,'close'));
  dialog.addEventListener('focusin',e=>{
    if(sheet.dataset.sheetSnap==='peek'&&e.target!==grip)gesture.reset();
  });
  dialog.addEventListener('close',()=>{
    if(!dialog.open){editor?.abort();gesture.reset();onClose?.();}
  });
  function motion(opening,from){
    if(!opening)gesture.stop();
    const screen=auth&&dialog.dataset.authScreen==='login'?'login':kind;
    const transform=auth?win.getComputedStyle(sheet).transform:from;
    const {frames,timing,dimDuration}=sheetMotionSpec(screen,opening,opening?undefined:transform);
    const animation=sheet.animate(frames,timing);
    const backdropAnimation=dim&&!opening?dim.animate([{opacity:1},{opacity:0}],
      {duration:dimDuration,easing:'ease-out',fill:'both'}):null;
    return {animation,backdropAnimation};
  }
  const close=options=>shell.close(dialog,options);
  shell.bind(dialog,()=>close(),{motion});
  function open(opener,initialFocus=grip){
    if(dialog.open)return;
    gesture.reset();sheet.scrollTop=0;
    shell.open(dialog,{history:true,variant:'sheet',returnFocus:opener,initialFocus});
    if(auth){
      editor=new win.AbortController();
      fitAuthEditor(dialog,editor.signal,revealSheetField);
    }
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

// The document rail and the existing dashboard controls share one animation
// lifetime. The caller provides the rendered document, never a data source.
export function createScrollMotion(win) {
  const doc = win.document;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const element = (tag, className, text) => { const el = doc.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; };
  const button = (label, className = '') => { const el = element('button', className, label); el.type = 'button'; return el; };
  function scope(options = {}) {
    const controller = new win.AbortController(), frames = new Set(), timers = new Set(), cleanups = [];
    const media = win.matchMedia?.('(prefers-reduced-motion: reduce)');
    const reduced = () => (typeof options.reduced === 'function' ? options.reduced() : options.reduced) || Boolean(media?.matches);
    const on = (target, type, fn, extra = {}) => target?.addEventListener(type, fn, {...extra, signal: controller.signal});
    const frame = fn => { if (controller.signal.aborted) return 0; const id = win.requestAnimationFrame(t => { frames.delete(id); if (!controller.signal.aborted) fn(t); }); frames.add(id); return id; };
    const cancel = id => { win.cancelAnimationFrame(id); frames.delete(id); };
    const later = (fn, delay) => { const id = win.setTimeout(() => { timers.delete(id); if (!controller.signal.aborted) fn(); }, delay); timers.add(id); return id; };
    const clear = id => { win.clearTimeout(id); timers.delete(id); };
    const observe = (targets, fn) => { if (!win.ResizeObserver) return; const ro = new win.ResizeObserver(fn); for (const target of targets.filter(Boolean)) ro.observe(target); cleanups.push(() => ro.disconnect()); };
    const cleanup = fn => cleanups.push(fn);
    const destroy = () => { if (controller.signal.aborted) return; controller.abort(); for (const id of frames) win.cancelAnimationFrame(id); for (const id of timers) win.clearTimeout(id); frames.clear(); timers.clear(); for (const fn of cleanups.reverse()) fn(); };
    return {on, frame, cancel, later, clear, observe, cleanup, destroy, reduced, signal: controller.signal};
  }
  function mountScrollIndex(root, options = {}) {
    const region=root.querySelector(options.regionSelector||'.terms-body'),content=region?.querySelector('[data-policy-content]')||region;
    if(!region||!content)return {destroy(){},refresh(){},jump(){}};
    const ctx=scope(options),rail=element('nav','pm-scroll-index'),head=element('span','pm-scroll-head'),label=element('span','pm-scroll-label');rail.setAttribute('aria-label','문서 목차');head.setAttribute('aria-hidden','true');label.setAttribute('aria-hidden','true');rail.append(head,label);region.parentElement.append(rail);region.parentElement.classList.add('pm-index-reading');
    let list=[],ticks=[],height=280,end=1,hover=null,drag=null,raf=0,tween=0,flash=0,active=-1,painted=false;const swell=[];
    const current=()=>{let n=0;list.forEach((s,i)=>{if(s.at<=region.scrollTop+1)n=i;});return n;};
    const nearest=y=>{let index=-1,distance=Infinity;list.forEach((s,i)=>{const d=Math.abs(s.pos*height-y);if(d<distance){index=i;distance=d;}});return {index,distance};};
    const placeLabel=(index,visible)=>{const s=list[index];label.textContent=s?.text||'';label.style.opacity=s&&visible?'1':'0';if(s)label.style.transform='translateY('+(s.pos*height).toFixed(1)+'px) translateY(-50%)';};
    function tabStop(index){
      ticks.forEach((tick,i)=>{tick.tabIndex=i===index?0:-1;});
    }
    function paint(){raf=0;head.style.transform='translateY('+(clamp(region.scrollTop/end,0,1)*height).toFixed(1)+'px)';const next=current();if(next!==active){active=next;if(!rail.contains(doc.activeElement))tabStop(active);ticks.forEach((tick,i)=>{tick.dataset.position=i<active?'passed':i===active?'current':'ahead';if(i===active)tick.setAttribute('aria-current','location');else tick.removeAttribute('aria-current');});if(painted&&hover===null&&!drag){placeLabel(active,true);ctx.clear(flash);flash=ctx.later(()=>{if(hover===null&&!drag)placeLabel(-1,false);},900);}}let moving=false;ticks.forEach((tick,i)=>{const y=list[i].pos*height,target=hover===null||ctx.reduced()?1:1+1.6*Math.exp(-((hover-y)**2)/(2*26*26)),value=(swell[i]??1)+(target-(swell[i]??1))*.35;swell[i]=Math.abs(value-target)<.005?target:value;moving||=swell[i]!==target;tick.style.setProperty('--swell',swell[i].toFixed(3));});painted=true;if(moving)schedule();}
    function schedule(){if(!raf)raf=ctx.frame(paint);}
    function stop(){ctx.cancel(tween);tween=0;}
    const sectionTop=(el,origin=region.getBoundingClientRect().top)=>el.getBoundingClientRect().top-origin+region.scrollTop;
    function jump(index){
      const target=list[index];if(!target)return;
      stop();
      // The contents can close between the last resize and this key press.
      const destination=()=>clamp(sectionTop(target.el)-16,0,Math.max(0,region.scrollHeight-region.clientHeight));
      const from=region.scrollTop,to=destination();
      if(ctx.reduced()||Math.abs(to-from)<2){region.scrollTop=to;schedule();return;}
      const start=win.performance.now(),duration=clamp(260+Math.abs(to-from)*.12,300,650);
      const tick=now=>{
        const t=clamp((now-start)/duration,0,1),ease=t<.5?8*t**4:1-(-2*t+2)**4/2;
        region.scrollTop=t<1?from+(to-from)*ease:destination();
        schedule();
        tween=t<1?ctx.frame(tick):0;
      };
      tween=ctx.frame(tick);
    }
    // The rail resolves pointer position once. Keyboard activation targets the tick directly.
    function refresh(){
      const headings=[...content.querySelectorAll(options.headingSelector||'h2,h3')];
      end=Math.max(region.scrollHeight-region.clientHeight,1);height=Math.max(80,Math.min(280,(region.clientHeight||328)-48));rail.style.height=height+'px';
      const origin=region.getBoundingClientRect().top;
      list=headings.map(el=>{
        const own=el.closest('[data-policy-section]'),top=sectionTop(el,origin),at=clamp(top-16,0,end);
        return {el,text:el.textContent.trim(),length:own?.getBoundingClientRect().height||0,at,pos:clamp(top/Math.max(1,region.scrollHeight),0,1)};
      });
      // Resize may occur between Tab and an arrow key as the contents close.
      // Keep each existing button in the document, including the focused one.
      while(ticks.length>list.length)ticks.pop().remove();
      const longest=Math.max(1,...list.map(item=>item.length));
      list.forEach((s,i)=>{
        let b=ticks[i];
        if(!b){
          b=button('','pm-scroll-tick');
          ctx.on(b,'click',e=>{if(!e.detail)jump(i);});
          ctx.on(b,'focus',()=>{tabStop(i);hover=list[i].pos*height;placeLabel(i,true);schedule();});
          ctx.on(b,'blur',()=>{tabStop(active);if(!drag){hover=null;placeLabel(-1,false);schedule();}});
          ctx.on(b,'keydown',e=>{
            if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();
            const next=e.key==='Home'?0:e.key==='End'?ticks.length-1:clamp(i+(e.key==='ArrowDown'?1:-1),0,ticks.length-1);
            ticks[next].focus();
          });
          ticks.push(b);rail.append(b);
        }
        b.setAttribute('aria-label',s.text);b.style.top=(s.pos*height)+'px';
        b.style.setProperty('--tick-width',s.length?(6+Math.round(16*s.length/longest))+'px':s.el.tagName==='H2'?'18px':'12px');
      });
      rail.hidden=list.length<2;active=-1;paint();
    }
    const yAt=e=>clamp(e.clientY-rail.getBoundingClientRect().top,0,height);
    ctx.on(rail,'pointerdown',e=>{if(drag||e.button!==0)return;e.preventDefault();rail.setPointerCapture?.(e.pointerId);stop();const y=yAt(e);drag={id:e.pointerId,y,t:e.timeStamp,v:0,moved:false};hover=y;rail.dataset.dragging='true';placeLabel(nearest(y).index,true);schedule();});
    ctx.on(rail,'pointermove',e=>{const y=yAt(e);if(drag&&drag.id===e.pointerId){drag.v=drag.v*.4+((y-drag.y)/Math.max(e.timeStamp-drag.t,1))*.6;drag.moved||=Math.abs(y-drag.y)>3;drag.y=y;drag.t=e.timeStamp;if(drag.moved)region.scrollTop=y/height*end;}else if(e.pointerType!=='mouse')return;hover=y;placeLabel(nearest(y).index,true);schedule();});
    const release=e=>{if(!drag||drag.id!==e.pointerId||(e.type==='lostpointercapture'&&e.target!==rail))return;const {moved,y,v}=drag;drag=null;delete rail.dataset.dragging;if(e.pointerType!=='mouse'){hover=null;placeLabel(-1,false);}const hit=nearest(moved?y+v*120:y);if(e.type!=='pointercancel'&&hit.index>=0&&(!moved||hit.distance<18))jump(hit.index);schedule();};
    ctx.on(rail,'pointerup',release);ctx.on(rail,'pointercancel',release);ctx.on(rail,'lostpointercapture',release);ctx.on(rail,'pointerleave',()=>{if(!drag){hover=null;placeLabel(-1,false);schedule();}});
    ctx.on(region,'scroll',schedule,{passive:true});ctx.on(region,'wheel',stop,{passive:true});ctx.on(region,'touchstart',stop,{passive:true});ctx.on(region,'keydown',e=>{if(['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(e.key))stop();});ctx.observe([content,region],refresh);
    refresh();ctx.cleanup(()=>{stop();rail.remove();region.parentElement?.classList.remove('pm-index-reading');});return {destroy:ctx.destroy,refresh,jump};
  }

  return {scope, clamp, element, button, mountScrollIndex};
}
