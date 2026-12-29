import {createCommonControlPaint} from './notification-preferences-ui.mjs';

// Shared Q2 unit popup. The hidden select remains the model/change event adapter;
// only this listbox owns pointer/keyboard presentation, never an OS option menu.
export function getMenuPlacement(anchor, size, viewport, {gap = 4, inset = 8, align = 'start'} = {}) {
 const leftEdge = viewport.left + inset;
 const rightEdge = viewport.left + viewport.width - inset;
 const topEdge = viewport.top + inset;
 const bottomEdge = viewport.top + viewport.height - inset;
 const below = Math.max(0, bottomEdge - anchor.bottom - gap);
 const above = Math.max(0, anchor.top - gap - topEdge);
 const up = size.height > below && above > below;
 const width = Math.min(size.width, Math.max(0, rightEdge - leftEdge));
 const height = Math.min(size.height, up ? above : below);
 const left = align === 'end' ? anchor.right - width : anchor.left;
 return {width, height, up, left: Math.max(leftEdge, Math.min(left, rightEdge - width)),
  top: up ? anchor.top - gap - height : anchor.bottom + gap};
}
export function menuViewport(view) {
 const v = view.visualViewport;
 return {left: v?.offsetLeft ?? 0, top: v?.offsetTop ?? 0,
  width: v?.width ?? view.innerWidth, height: v?.height ?? view.innerHeight};
}
export function bindQuantityMenu(root,context){
 const document=context?.document??root.ownerDocument,view=context?.window??document.defaultView,menu=document.createElement('div');
 const toolbar=context?.toolbar;
 const listen=(target,type,action,capture=false)=>target.addEventListener(type,action,toolbar?{capture,signal:toolbar.signal}:capture);
 menu.id=toolbar?.id??'order-quantity-menu';menu.className='ui-quantity-menu';menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label',toolbar?.label??'월 구매량 단위');if(toolbar)menu.dataset.orderToolbarMenu=toolbar.motion??'';(toolbar?.portal??document.body).append(menu);
 const origin=document.createElement('span');origin.className=toolbar?'ui-fixed-origin order-toolbar-origin':'ui-fixed-origin';origin.setAttribute('aria-hidden','true');(toolbar?.portal??document.body).append(origin);
 let owner=null,index=0;
 const button=choice=>choice.querySelector('[data-unit-trigger]'),control=choice=>choice.querySelector('select');
 const options=()=>[...control(owner).options].filter(option=>!option.disabled);
 function close({focus=false,immediate=false}={}){const old=owner;owner=null;if(toolbar?.dismiss)toolbar.dismiss(menu,immediate);else{menu.hidden=true;menu.replaceChildren();}if(old){old.dataset.open='false';button(old).setAttribute('aria-expanded','false');button(old).removeAttribute('aria-activedescendant');if(focus){const id=button(old).id;document.getElementById(id)?.focus({preventScroll:true});}}}
 function sync(choice){const select=control(choice),trigger=button(choice),label=select.options[select.selectedIndex]?.textContent||'단위 확인';choice.querySelector('.ui-quantity-label').textContent=label;trigger.setAttribute('aria-label',(toolbar?.label??'월 구매량 단위')+': '+label);trigger.dataset.value=select.value;}
 function position(){
  if(!owner?.isConnected){close();return;}
  const rect=button(owner).getBoundingClientRect(),o=origin.getBoundingClientRect();
  if(toolbar)menu.style.setProperty('--order-toolbar-width',rect.width+'px');
  const placement=getMenuPlacement(rect,{width:menu.offsetWidth,height:menu.scrollHeight+menu.offsetHeight-menu.clientHeight},menuViewport(view),{align:'end'});
  menu.style.maxHeight=placement.height+'px';menu.style.overflowY='auto';
  menu.style.left=(placement.left-o.left)+'px';menu.style.top=(placement.top-o.top)+'px';
  menu.style.transformOrigin=placement.up?'bottom right':'top right';
 }
 const updateMenu=()=>{if(owner)view.requestAnimationFrame(()=>{if(owner)position();});};
 if(view.visualViewport){
  listen(view.visualViewport,'resize',updateMenu);
  listen(view.visualViewport,'scroll',updateMenu);
 }
 function highlight(next){const nodes=[...menu.children];index=Math.max(0,Math.min(nodes.length-1,next));nodes.forEach((node,i)=>node.dataset.active=String(i===index));button(owner).setAttribute('aria-activedescendant',nodes[index]?.id||'');}
 function open(choice,next){close({immediate:true});owner=choice;sync(choice);const select=control(choice);options().forEach((option,i)=>{const node=document.createElement('div');node.id=(toolbar?toolbar.id+'-option-':'order-unit-option-')+i;node.setAttribute('role','option');node.setAttribute('aria-selected',String(select.value===option.value));node.dataset.index=String(i);const label=document.createElement('span');label.textContent=option.textContent;node.append(label);const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');mark.setAttribute('viewBox','0 0 16 16');mark.setAttribute('class','ui-quantity-selected-mark');mark.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');for(const [key,value]of Object.entries({d:'m3.5 8 3 3 6-6',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(key,value);mark.append(path);node.append(mark);menu.append(node);});choice.dataset.open='true';button(choice).setAttribute('aria-expanded','true');menu.hidden=false;highlight(next??Math.max(0,options().findIndex(option=>option.selected)));position();button(choice).focus({preventScroll:true});}
 function commit(){if(!owner)return;const choice=owner,select=control(choice),option=options()[index];if(!option)return;const triggerId=button(choice).id;close();select.value=option.value;select.dispatchEvent(new view.Event('change',{bubbles:true}));document.getElementById(triggerId)?.focus({preventScroll:true});}
 listen(root,'click',event=>{const trigger=event.target.closest?.('[data-unit-trigger]');if(!trigger||!root.contains(trigger))return;const choice=trigger.closest('.ui-quantity-choice');if(owner===choice)close();else open(choice);});
 listen(root,'keydown',event=>{const trigger=event.target.closest?.('[data-unit-trigger]');if(!trigger)return;const choice=trigger.closest('.ui-quantity-choice');if(event.key==='Tab'){close();return;}if(event.key==='Escape'){if(owner){event.preventDefault();event.stopPropagation();close({focus:true});}return;}if(!['Enter',' ','ArrowDown','ArrowUp','Home','End'].includes(event.key))return;event.preventDefault();const opened=owner===choice;if(event.key==='Enter'||event.key===' '){opened?commit():open(choice);return;}if(event.key==='Home'||event.key==='End'){const next=event.key==='Home'?0:[...control(choice).options].filter(option=>!option.disabled).length-1;opened?highlight(next):open(choice,next);return;}if(!opened)open(choice);else highlight((index+(event.key==='ArrowDown'?1:-1)+options().length)%options().length);});
 listen(menu,'pointerdown',event=>event.preventDefault());listen(menu,'pointermove',event=>{const option=event.target.closest('[role="option"]');if(option)highlight(Number(option.dataset.index));});listen(menu,'click',event=>{const option=event.target.closest('[role="option"]');if(option){highlight(Number(option.dataset.index));commit();}});
 listen(document,'pointerdown',event=>{if(owner&&!owner.contains(event.target)&&!menu.contains(event.target))close();});listen(document,'focusin',event=>{if(owner&&!owner.contains(event.target)&&!menu.contains(event.target))close();});listen(document,'scroll',event=>{if(owner&&!menu.contains(event.target))close();},true);listen(view,'resize',()=>close());
 toolbar?.signal.addEventListener('abort',()=>{close({immediate:true});menu.remove();origin.remove();},{once:true});
 return {close,refresh(){close();root.querySelectorAll('.ui-quantity-choice').forEach(sync);}};
}

/** Keep the native select as the business value. The regular quantity-menu
 * controller owns opening, viewport placement, keyboard selection and focus. */
export function mountToolbarSelect(select, bindMenu, id, motion = 'spring') {
  if (!select) return () => {};
  const doc = select.ownerDocument, fieldLabel = select.labels?.[0];
  const label = select.getAttribute('aria-label') || fieldLabel?.firstChild?.textContent?.trim() || '선택';
  const host = doc.createElement('div'), choice = doc.createElement('div');
  host.className = 'order-toolbar-field';
  host.dataset.nativeSelect = '';
  choice.className = 'ui-quantity-choice order-toolbar-choice';
  const arrow = createCommonControlPaint(doc).chevron({size: 16, strokeWidth: 1.8, linecap: 'round', linejoin: 'round', focusable: false});
  arrow.classList.add('order-toolbar-chevron');
  arrow.setAttribute('aria-hidden', 'true');
  select.before(host); host.append(choice); choice.append(select);
  if (!bindMenu) { choice.append(arrow); return () => {}; }
  const baseId = id; let index = 1;
  while (doc.getElementById(id)) id = baseId + '-' + (++index);
  const trigger = doc.createElement('button'), value = doc.createElement('span');
  trigger.type = 'button'; trigger.id = id + '-trigger'; trigger.dataset.unitTrigger = '';
  trigger.className = 'order-toolbar-trigger'; trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', id); value.className = 'ui-quantity-label';
  trigger.append(value, arrow); choice.append(trigger); select.hidden = true;
  const previousFor = fieldLabel?.getAttribute('for');
  if (fieldLabel) fieldLabel.htmlFor = trigger.id;
  const lifetime = new doc.defaultView.AbortController();
  const portal = host.closest('[popover],dialog[open]') || doc.body;
  let closing;
  function dismiss(popup, immediate) {
    if (closing) {
      if (!immediate) return;
      closing.cancel(); closing = null;
    }
    const finish = () => {popup.hidden = true; popup.inert = false; popup.removeAttribute('aria-hidden'); popup.replaceChildren();};
    const view = doc.defaultView;
    if (immediate || popup.hidden || view.matchMedia('(prefers-reduced-motion: reduce)').matches || !popup.animate) {
      finish(); return;
    }
    const style = view.getComputedStyle(popup);
    popup.inert = true; popup.setAttribute('aria-hidden', 'true');
    const exit = popup.animate([{opacity: style.opacity, transform: style.transform}, {opacity: 0, transform: 'scaleY(.94)'}],
      {duration: 130, easing: 'ease-in', fill: 'both'});
    closing = exit;
    exit.finished.then(() => {if (closing === exit) {closing = null; finish(); exit.cancel();}}, () => {});
  }
  const menu = bindMenu(host, {toolbar: {id, label, portal, motion, dismiss: motion === 'spring' ? dismiss : null, signal: lifetime.signal}});
  select.addEventListener('change', () => menu.refresh(), {signal: lifetime.signal});
  menu.refresh();
  return () => {
    lifetime.abort(); select.hidden = false; host.replaceWith(select);
    if (fieldLabel) {
      if (previousFor == null) fieldLabel.removeAttribute('for');
      else fieldLabel.htmlFor = previousFor;
    }
  };
}
