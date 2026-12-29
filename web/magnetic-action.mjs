/** Figma 2009019251, selected video 2 Magnetic Pull. The pointer target and its
 * native action stay on the stationary button. Only its material and label move. */
export function mountMagneticAction(button,{reducedMotion=()=>false,fill}={}) {
  const owner=Symbol.for('order.magnetic-action');
  if(button[owner])return button[owner];
  const doc=button.ownerDocument,view=doc.defaultView,media=view.matchMedia('(prefers-reduced-motion: reduce)');
  const surface=doc.createElement('span'),label=doc.createElement('span');
  const original={position:button.style.position,background:button.style.background,borderColor:button.style.borderColor};
  const appearance=view.getComputedStyle(button);
  surface.dataset.magneticMaterial='';surface.setAttribute('aria-hidden','true');
  surface.style.cssText='position:absolute;inset:0;box-sizing:border-box;border-radius:inherit;pointer-events:none;';
  surface.style.background=fill||appearance.background;
  surface.style.border=appearance.border;
  for(const side of ['Top','Right','Bottom','Left']){
    surface.style['border'+side]=appearance['border'+side];
    surface.style[side.toLowerCase()]=-(parseFloat(appearance['border'+side+'Width'])||0)+'px';
  }
  label.dataset.magneticLabel='';
  label.style.cssText='position:relative;pointer-events:none;transform-origin:center;';
  label.style.display=appearance.display.includes('flex')?'inline-flex':'inline-block';
  if(label.style.display==='inline-flex'){label.style.alignItems='center';label.style.gap='inherit';}
  label.append(...Array.from(button.childNodes));button.append(surface,label);
  if(appearance.position==='static'||!appearance.position)button.style.position='relative';
  button.style.background='transparent';button.style.borderColor='transparent';button.dataset.magneticAction='rest';
  const listeners=new view.AbortController();
  let surfaceAnim=null,labelAnim=null,pressed=false,pressId=null;
  const quiet=()=>media.matches||reducedMotion()||doc.documentElement.hasAttribute('data-review-reduced');
  const pressedTransform='scale(0.98)';
  function stopAnimations(){
    surfaceAnim?.cancel();labelAnim?.cancel();surfaceAnim=labelAnim=null;
  }
  function reset(){
    stopAnimations();pressed=false;pressId=null;
    surface.style.transform=label.style.transform='';button.dataset.magneticAction='rest';
  }
  function down(e){
    if(button.disabled||pressed||button.dataset.magneticAction==='pull'||quiet())return;
    if(e.type==='keydown'){
      if(e.repeat||e.isComposing||e.defaultPrevented||![' ','Enter'].includes(e.key))return;
      pressId=e.key;
    }else{
      if(e.button!==0||e.isPrimary===false)return;
      pressId=e.pointerId;
    }
    const a=view.getComputedStyle(surface).transform,b=view.getComputedStyle(label).transform;
    stopAnimations();pressed=true;
    surface.style.transform=label.style.transform=pressedTransform;
    surfaceAnim=surface.animate?.([{transform:a},{transform:surface.style.transform}],{duration:90,easing:'ease-out'});
    labelAnim=label.animate?.([{transform:b},{transform:label.style.transform}],{duration:90,easing:'ease-out'});
    button.dataset.magneticAction='pressed';
  }
  function release(e){
    if(!pressed||(e.key??e.pointerId)!==pressId)return;
    const a=view.getComputedStyle(surface).transform,b=view.getComputedStyle(label).transform;
    const remaining=Math.max(0,90-(surfaceAnim?.currentTime??90));
    reset();
    if(!quiet()){
      // Even on a quick tap the two siblings complete one identical press.
      const frames=from=>[
        {transform:from},
        ...(remaining?[{transform:pressedTransform,offset:remaining/(remaining+150)}]:[]),
        {transform:'none'}
      ];
      const timing={duration:remaining+150,easing:'ease-out'};
      surfaceAnim=surface.animate?.(frames(a),timing);
      labelAnim=label.animate?.(frames(b),timing);
    }
  }
  function activateLogin(open){
    if(button.dataset.magneticAction==='pull')return;
    if(pressed)release({key:pressId});
    if(quiet()||!labelAnim?.finished){open();return;}
    // Reuse the release already in progress. Do not shrink or fade the
    // label again between native activation and the bottom sheet opening.
    button.dataset.magneticAction='pull';
    labelAnim.finished.then(()=>{
      if(button.dataset.magneticAction!=='pull')return;
      reset();open();
    },()=>{});
  }
  function setLabel(value){if(label.textContent!==value)label.textContent=value;}
  const opts={signal:listeners.signal};
  button.addEventListener('keydown',down,opts);button.addEventListener('keyup',release,opts);button.addEventListener('pointerdown',down,opts);
  button.addEventListener('pointerleave',release,opts);button.addEventListener('pointercancel',reset,opts);
  view.addEventListener('pointerup',e=>{if(pressed)release(e);},opts);button.addEventListener('blur',reset,opts);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();},opts);view.addEventListener('pagehide',reset,opts);
  media.addEventListener?.('change',reset);
  const control={activateLogin,setLabel,reset,destroy(){
    reset();listeners.abort();media.removeEventListener?.('change',reset);
    label.replaceWith(...Array.from(label.childNodes));surface.remove();button.style.position=original.position;
    button.style.background=original.background;button.style.borderColor=original.borderColor;delete button.dataset.magneticAction;delete button[owner];
  }};
  button[owner]=control;return control;
}
