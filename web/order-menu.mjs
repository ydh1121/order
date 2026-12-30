const icon=(doc,path,className)=>{
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),shape=doc.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  svg.setAttribute('class',className);shape.setAttribute('d',path);svg.append(shape);return svg;
};

export const simpleBoltPath='m13 3-8 11h6l-1 7 9-12h-6l1-6Z';
export function createOrderModeIcon(doc,mode,className='order-icon'){
  if(mode==='simple'){
    const bolt=icon(doc,simpleBoltPath,className);
    bolt.setAttribute('data-intro-icon','bolt');
    bolt.firstElementChild.setAttribute('data-icon-lens','');
    return bolt;
  }
  const page=icon(doc,'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z M14 2v5a1 1 0 0 0 1 1h5',className);
  page.setAttribute('data-intro-icon','file-search');
  const lens=doc.createElementNS(page.namespaceURI,'path');
  lens.setAttribute('d','M14 14.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M13.3 16.3 15 18');
  lens.setAttribute('data-menu-lens','');lens.setAttribute('data-icon-lens','');
  page.append(lens);
  return page;
}

/** Both hosts retain their own header geometry and publication source.
 * Selecting a mode only hands off to the existing guarded navigation. */
export function mountOrderSelector({brand,getRoute,onChoose,getAuthenticated,beforeOpen=()=>true,
  prefix='order',menuId='order-mode-menu',triggerClass='order-menu-trigger'}){
  const doc=brand.ownerDocument,win=doc.defaultView,ctl=new win.AbortController();
  const create=(tag,text,className)=>{const element=doc.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;};
  const listen=(node,event,handler,options={})=>node.addEventListener(event,handler,{...options,signal:ctl.signal});
  const host=create('div',undefined,prefix+'-menu');host.hidden=true;
  const trigger=create('button',undefined,triggerClass);
  trigger.id=prefix+'-trigger';trigger.type='button';trigger.disabled=true;
  trigger.setAttribute('aria-label','Order 견적 모드 선택');
  trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
  const arrow=icon(doc,'m6 9 6 6 6-6',prefix+'-arrow');trigger.append(arrow);
  const panel=create('section',undefined,prefix+'-stack');panel.hidden=true;panel.id=menuId;
  panel.setAttribute('role','menu');panel.setAttribute('aria-label','견적 모드');trigger.setAttribute('aria-controls',panel.id);
  const modes=[['simple','간편 견적'],['detailed','상세 견적']].map(([mode,label])=>{
    const button=create('button',undefined,prefix+'-row');button.type='button';
    button.id=prefix+'-mode-'+mode;button.dataset.orderMode=mode;button.setAttribute('role','menuitem');
    button.append(createOrderModeIcon(doc,mode,prefix+'-icon'),create('span',label));panel.append(button);
    listen(button,'click',()=>{
      if(!available()||panel.hidden)return;
      const route=getRoute();close(true);
      if(route.kind==='quote'&&route.mode===mode)return;
      onChoose(mode);
    });
    return button;
  });
  host.append(trigger,panel);
  const word=brand.querySelector?.('.brand-word');
  // The mode selector precedes the account menu in both the visual and Tab order.
  function place(){
    if(!word){brand.after(host);return;}
    // Preserve the first SVG for the brand controller before its mount.
    const originalMark=brand.querySelector('svg.brand-mark,svg[data-code1-jelly]');
    if(originalMark?.parentNode===brand)originalMark.after(host);else word.after(host);
    return enabled=>{
      if(enabled&&word.parentNode!==trigger)trigger.insertBefore(word,arrow);
      else if(!enabled&&word.parentNode===trigger)host.before(word);
    };
  }
  const syncWord=place();
  let disposed=false,published=false,openEpoch=0,arrowAnimation=null,lastArrival=0;
  let brandState={arrival:'rest',arrivalCount:0};
  const reduced=()=>win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  const available=()=>!disposed&&published&&getAuthenticated()===true;
  const canFocus=()=>doc.hasFocus()||win.navigator.userActivation?.isActive===true;
  function stopArrow(){arrowAnimation?.cancel();arrowAnimation=null;}
  function sync(){
    const enabled=available();
    if(!enabled){close();stopArrow();}
    syncWord?.(enabled);host.hidden=!enabled;trigger.disabled=!enabled;
    // The member arrow joins the same authentication arrival, without moving
    // or repainting the retained wordmark. Reduced motion settles immediately.
    if(enabled&&brandState.arrival==='moving'&&brandState.arrivalCount!==lastArrival){
      lastArrival=brandState.arrivalCount;stopArrow();
      if(!reduced()&&typeof arrow.animate==='function'){
        const motion=arrow.animate([{opacity:0,transform:'translateY(-2px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out',fill:'none'});
        motion.id='order-selector-arrival';arrowAnimation=motion;motion.finished?.catch(()=>{}).finally(()=>{if(arrowAnimation===motion)arrowAnimation=null;});
      }
    }
  }
  function update(state={}){if(disposed)return;brandState={...brandState,...state};sync();}
  function publish(enabled){if(!disposed){published=enabled===true;sync();}}
  function close(focus=false){++openEpoch;panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus&&available()&&!host.hidden&&canFocus())trigger.focus();}
  async function open(last=false){
    const epoch=++openEpoch;if(!available()||await beforeOpen()===false||epoch!==openEpoch||!available())return;
    const route=getRoute();
    for(const item of modes)item.setAttribute('aria-current',String(route.kind==='quote'&&item.dataset.orderMode===route.mode));
    panel.hidden=false;trigger.setAttribute('aria-expanded','true');if(canFocus())modes[last?modes.length-1:0].focus();
  }
  listen(trigger,'click',()=>panel.hidden?open():close(true));
  listen(trigger,'keydown',event=>{
    if(event.key==='Escape'&&!panel.hidden){event.preventDefault();close(true);}
    else if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();void open(event.key==='ArrowUp');}
  });
  listen(panel,'keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close(true);return;}
    const index=modes.indexOf(doc.activeElement),next={ArrowDown:(index+1)%modes.length,ArrowUp:(index+modes.length-1)%modes.length,Home:0,End:modes.length-1}[event.key];
    if(next!==undefined){event.preventDefault();if(canFocus())modes[next].focus();}
  });
  listen(doc,'pointerdown',event=>{if(!host.contains(event.target))close();});listen(host,'focusout',event=>{if(!host.contains(event.relatedTarget))close();});
  function destroy(){
    if(disposed)return;
    disposed=true;close();stopArrow();ctl.abort();syncWord?.(false);host.remove();
  }
  return {signal:ctl.signal,publish,update,close,destroy};
}

// Publication never establishes a member session. Only the account owner can.
export function mountOrderMenu({simple,switchMode}){
  const doc=globalThis.document,brand=doc?.querySelector?.('header.header')?.querySelector('.brand');
  if(!brand)return;
  const win=doc.defaultView;
  const account=()=>brand.__orderAccountMenu;
  const member=()=>account()?.inspect().authenticated===true;
  const home=()=>doc.getElementById('page-home')?.classList.contains('active');
  const selector=mountOrderSelector({
    brand,getAuthenticated:member,
    getRoute:()=>({kind:home()?'home':'quote',mode:simple?'simple':'detailed'}),
    beforeOpen:()=>account()?.requestClose?.({focus:false})??true,
    onChoose(mode){
      if(!member())return;
      if(home()){doc.getElementById('intro-member-'+mode).click();return;}
      try{switchMode();}
      catch{
        selector.publish(false);
        doc.getElementById('form-title')?.focus({preventScroll:true});
      }
    }
  });
  const {signal}=selector;
  win.addEventListener('popstate',()=>selector.close(),{signal});
  // Mount and the initial pageshow belong to one visit. A bfcache restore
  // also fires both pageshow and visibilitychange, in browser-specific order.
  let generation=0,checked=false;
  function suspend(){checked=false;generation++;selector.publish(false);}
  async function check(){
    if(!member()){suspend();return;}
    selector.update(account().inspect());
    if(doc.hidden||checked)return;
    checked=true;
    const id=++generation;let enabled=false;
    try{const res=await fetch('/api/order/features',{credentials:'omit',redirect:'error',cache:'no-store'});
      enabled=res.ok && (await res.json()).orderMenu===true;
    }catch{/* Default remains closed. */}
    if(id===generation)selector.publish(enabled&&member());
  }
  if(win.MutationObserver){
    const observer=new win.MutationObserver(records=>{
      // A complete sign-out/sign-in can arrive in one observer callback.
      if(records.some(record=>record.attributeName==='data-authenticated'&&record.oldValue==='false'))suspend();
      void check();
    });
    observer.observe(brand,{attributes:true,attributeOldValue:true,attributeFilter:['data-authenticated','data-account-arrival']});
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  }
  win.addEventListener('pagehide',suspend,{signal});
  win.addEventListener('pageshow',check,{signal});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)suspend();else void check();},{signal});
  void check();
  return selector;
}
