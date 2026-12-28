// Both destinations use the product's existing atomic mode-switch dialog.
export function mountOrderMenu({simple, switchMode}) {
  const header=globalThis.document?.querySelector?.('header.header');
  const brand=header?.querySelector('.brand');
  if(!brand)return;
  // Publication controls availability. Only the existing account owner can
  // establish a member session, never a URL, local draft or feature response.
  const member=()=>brand.__orderAccountMenu?.inspect().authenticated===true;
  const container=document.createElement('div');
  container.className='order-menu';container.hidden=true;
  const trigger=document.createElement('button');
  trigger.type='button';trigger.className='order-menu-trigger';
  trigger.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  trigger.setAttribute('aria-label','Order 견적 모드 선택');
  trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
  const panel=document.createElement('div');panel.id='order-mode-menu';panel.hidden=true;
  panel.setAttribute('role','menu');panel.setAttribute('aria-label','Order 견적 모드');trigger.setAttribute('aria-controls',panel.id);

  function close(returnFocus=false){panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(returnFocus)trigger.focus();}
  const items=[['간편 견적',true],['상세 견적',false]].map(([label,targetSimple])=>{
    const item=document.createElement('button');item.type='button';item.textContent=label;
    item.setAttribute('role','menuitem');
    const icon=document.querySelector(targetSimple?'.intro-modes .simple svg':'.intro-modes .detail svg');
    if(icon)item.prepend(icon.cloneNode(true));
    item.onclick=()=>{
      close(true);
      if(!member()||container.hidden)return;
      if(document.getElementById('page-home').classList.contains('active')){
        document.getElementById(targetSimple?'intro-member-simple':'intro-member-detailed').click();
        return;
      }
      if(simple===targetSimple)return;
      try{switchMode();}
      catch{
        container.hidden=true;
        document.getElementById('form-title')?.focus({preventScroll:true});
      }
    };
    panel.append(item);return item;
  });
  function open(last=false){
    if(!member()||container.hidden)return;
    const onForm=document.getElementById('page-form').classList.contains('active');
    items.forEach((item,i)=>item.setAttribute('aria-current',String(onForm&&simple===(i===0))));
    panel.hidden=false;trigger.setAttribute('aria-expanded','true');items[last?1:0].focus();
  }
  trigger.onclick=()=>panel.hidden?open():close(true);
  trigger.onkeydown=e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();close(true);}else if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open(e.key==='ArrowUp');}};
  panel.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();close(true);return;}
    const index=items.indexOf(document.activeElement);
    const destination={ArrowUp:(index+1)%2,ArrowDown:(index+1)%2,Home:0,End:1}[e.key];
    if(destination!==undefined){e.preventDefault();items[destination].focus();}
  };
  document.addEventListener('pointerdown',e=>{if(!container.contains(e.target))close();});
  container.addEventListener('focusout',e=>{if(!container.contains(e.relatedTarget))close();});
  window.addEventListener('popstate',()=>close());
  container.append(trigger,panel);brand.after(container);
  // Mount and the initial pageshow belong to one visit. A bfcache restore
  // also fires both pageshow and visibilitychange, in browser-specific order.
  let generation=0,checked=false;
  function suspend(){checked=false;generation++;close();container.hidden=true;}
  async function check(){
    if(!member()){suspend();return;}
    if(document.hidden||checked)return;
    checked=true;
    const id=++generation;let enabled=false;
    try{const res=await fetch('/api/order/features',{credentials:'omit',redirect:'error',cache:'no-store'});
      enabled=res.ok && (await res.json()).orderMenu===true;
    }catch{/* Default remains closed. */}
    if(id===generation){container.hidden=!enabled||!member();if(container.hidden)close();}
  }
  if(window.MutationObserver)new window.MutationObserver(records=>{
    // A complete sign-out/sign-in can arrive in one observer callback.
    if(records.some(record=>record.oldValue==='false'))suspend();
    void check();
  }).observe(brand,{attributes:true,attributeOldValue:true,attributeFilter:['data-authenticated']});
  window.addEventListener('pagehide',suspend);
  window.addEventListener('pageshow',check);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else void check();});
  check();
}
