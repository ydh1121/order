// Existing customer dial, including the retained reversible timeline.
// The session, available actions and read transport belong to the caller.
export function createGooey(win,motion){
  const {scope,clamp,element,button}=motion;
  const doc = win.document, NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}) => { const el = doc.createElementNS(NS, tag); for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value)); return el; };
  const gooeyOwners = new WeakMap();
  function mountGooey(root, actions, options = {}) {
    // Gooey enhances an existing notification control; it never creates a FAB.
    const trigger=options.trigger,group=options.container;
    const available=(Array.isArray(actions)?actions:[]).filter(a=>a&&typeof a.run==='function'&&typeof a.label==='string'&&typeof a.icon==='string').slice(0,3);
    const empty={setOpen(){},close(){},destroy(){}};
    if(!trigger||!group||!root?.contains(group)||!group.contains(trigger)||available.length<2||options.signal?.aborted)return empty;
    if(gooeyOwners.has(trigger))return gooeyOwners.get(trigger);
    if(root.querySelector('[data-product-gooey]'))return empty;
    const ctx=scope(options),prior={inert:group.inert,visibility:group.style.visibility,hidden:group.getAttribute('aria-hidden'),expanded:trigger.getAttribute('aria-expanded'),controls:trigger.getAttribute('aria-controls'),popup:trigger.getAttribute('aria-haspopup')};
    const restoreAttribute=(el,name,value)=>value===null?el.removeAttribute(name):el.setAttribute(name,value);
    group.classList.add('pm-gooey-menu');group.dataset.productGooey='';trigger.classList.add('pm-gooey-trigger');
    const id='pm-goo-'+Math.random().toString(36).slice(2),svg=svgEl('svg',{'aria-hidden':true,focusable:false,viewBox:'0 0 46 46',class:'pm-gooey-surface'}),defs=svgEl('defs'),filter=svgEl('filter',{id,filterUnits:'userSpaceOnUse',x:-125,y:-125,width:210,height:210,'color-interpolation-filters':'sRGB'});
    // Libraries.dev Gooey/filter.tsx: one filtered surface behind crisp icons.
    // The action circles fan out in both axes from the authored bell's position.
    filter.append(svgEl('feGaussianBlur',{in:'SourceGraphic',stdDeviation:6,result:'blur'}),svgEl('feColorMatrix',{in:'blur',type:'matrix',values:'1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7',result:'goo'}),svgEl('feComposite',{in:'SourceGraphic',in2:'goo',operator:'atop',result:'shape'}));
    defs.append(filter);const surface=svgEl('g',{filter:'url(#'+id+')'});surface.append(svgEl('circle',{cx:23,cy:23,r:23}));svg.append(defs,surface);group.prepend(svg);
    const menu=element('div','pm-gooey-actions');menu.id=id+'-actions';menu.setAttribute('role','group');menu.setAttribute('aria-label',available.map(action=>action.label).join(', '));group.append(menu);
    trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',menu.id);trigger.removeAttribute('aria-haspopup');
    let open=false;
    const radius=available.length===3?96:76;
    // Leave space above the quote actions while keeping the intro pager clear.
    const lift=group.classList.contains('research-quick')?12:0;
    const destinations=(available.length===3?[30,60,90]:[40,80]).map(deg=>{
      const angle=deg*Math.PI/180;
      return [deg===90?0:-radius*Math.cos(angle),-radius*Math.sin(angle)-lift];
    });
    const items=available.map((action,i)=>{
      const b=button('','pm-gooey-action'),icon=element('span','pm-gooey-icon');icon.innerHTML=action.icon;icon.setAttribute('aria-hidden','true');b.append(icon);
      b.dataset.productGooeyAction=action.id;b.title=action.label;b.setAttribute('aria-label',action.label);b.tabIndex=-1;b.inert=true;
      const blob=svgEl('circle',{cx:23,cy:23,r:0});surface.append(blob);menu.append(b);
      ctx.on(b,'click',e=>{if(!open||trigger.disabled||group.inert)return;e.stopPropagation();setOpen(false);fromPass=action.id==='order-pass';action.run();});
      return {button:b,blob,destination:destinations[i]};
    });
    const duration=220,stagger=55,end=duration+stagger*(items.length-1);
    let elapsed=0,frame=0,last=0;
    const paint=()=>{
      items.forEach(({button,blob,destination:[dx,dy]},i)=>{
        const t=clamp((elapsed-stagger*i)/duration,0,1),progress=t*t*(3-2*t);
        const x=dx*progress,y=dy*progress;
        button.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) scale('+progress.toFixed(4)+')';
        button.style.opacity=String(clamp(progress*2,0,1));
        button.style.visibility=open||progress>0?'visible':'hidden';
        button.style.pointerEvents=open&&progress>=.9?'auto':'none';
        blob.setAttribute('cx',(23+x).toFixed(2));blob.setAttribute('cy',(23+y).toFixed(2));blob.setAttribute('r',(22*progress).toFixed(3));
      });
    };
    const tick=now=>{
      frame=0;
      const delta=last?clamp(now-last,0,34):1000/60;
      elapsed=ctx.reduced()?(open?end:0):clamp(elapsed+(open?delta:-delta),0,end);
      paint();
      if(elapsed!==(open?end:0)){last=now;frame=ctx.frame(tick);}else last=0;
    };
    const kick=()=>{
      if(ctx.reduced()){
        if(frame)ctx.cancel(frame);
        frame=last=0;elapsed=open?end:0;
      }
      paint();
      if(!frame&&elapsed!==(open?end:0))frame=ctx.frame(tick);
    };
    function setOpen(next,focus=false){
      if(ctx.signal.aborted)return;
      open=Boolean(next)&&!trigger.disabled&&!group.inert;group.dataset.open=String(open);trigger.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-hidden',String(!open));
      for(const {button} of items){
        button.tabIndex=open?0:-1;button.inert=!open;
        if(open)button.style.visibility='visible';else button.style.pointerEvents='none';
      }
      kick();if(focus)trigger.focus({preventScroll:true});
    }
    ctx.on(trigger,'click',()=>setOpen(!open));
    ctx.on(doc,'pointerdown',e=>{if(open&&!group.contains(e.target))setOpen(false);});
    ctx.on(group,'keydown',e=>{
      if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false,true);return;}
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)||trigger.disabled)return;
      e.preventDefault();e.stopPropagation();if(!open)setOpen(true);
      const i=items.findIndex(item=>item.button===e.target),next=e.key==='Home'?0:e.key==='End'?items.length-1:i<0?0:clamp(i+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1),0,items.length-1);items[next]?.button.focus({preventScroll:true});
    });
    // Keep the authored location and scroll layout. A modal temporarily owns
    // interaction while the same notification control remains mounted below it.
    const owner=root.closest('#order-single')||root;
    let fromPass=false;
    const syncOverlay=()=>{
      const wasBlocked=group.inert;
      const blocked=[...owner.querySelectorAll('dialog[open],[role=dialog][aria-modal=true],[role=alertdialog],.obm-panel,.qa-modal-layer,.functional-drawer[data-open=true]')].some(el=>!el.hidden&&!el.closest('[hidden]')&&win.getComputedStyle(el).display!=='none'&&win.getComputedStyle(el).visibility!=='hidden');
      if((blocked||trigger.disabled)&&open)setOpen(false);if(group.inert!==blocked)group.inert=blocked;
      const visibility=blocked?'hidden':prior.visibility;if(group.style.visibility!==visibility)group.style.visibility=visibility;
      if(wasBlocked&&!blocked&&fromPass){
        fromPass=false;
        if(doc.activeElement?.matches('.obm-trigger'))trigger.focus({preventScroll:true});
      }
      if(blocked){if(group.getAttribute('aria-hidden')!=='true')group.setAttribute('aria-hidden','true');}else if(group.getAttribute('aria-hidden')!==prior.hidden)restoreAttribute(group,'aria-hidden',prior.hidden);
    };
    if(win.MutationObserver){const observer=new win.MutationObserver(syncOverlay);observer.observe(owner,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','aria-hidden','inert','data-open','disabled']});ctx.cleanup(()=>observer.disconnect());}
    ctx.cleanup(()=>{
      svg.remove();menu.remove();group.classList.remove('pm-gooey-menu');trigger.classList.remove('pm-gooey-trigger');delete group.dataset.productGooey;delete group.dataset.open;group.inert=prior.inert;group.style.visibility=prior.visibility;
      restoreAttribute(group,'aria-hidden',prior.hidden);restoreAttribute(trigger,'aria-expanded',prior.expanded);restoreAttribute(trigger,'aria-controls',prior.controls);restoreAttribute(trigger,'aria-haspopup',prior.popup);gooeyOwners.delete(trigger);options.signal?.removeEventListener('abort',ctx.destroy);
    });
    const controller={setOpen,close:()=>setOpen(false),destroy:ctx.destroy};gooeyOwners.set(trigger,controller);options.signal?.addEventListener('abort',ctx.destroy,{once:true});setOpen(false);syncOverlay();return controller;
  }

  return mountGooey;
}

export function createQuickTools({mountGooey,openEggMarketChart,openPassOrder}){
  const noticeIcon = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ob-notice-icon"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>';
  const marketNoticeIcon = "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"ob-market-notice-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.65\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path data-shape=\"egg\" d=\"M9.7 21C5 21 2.1 18.1 2.1 14.1C2.1 9.3 5.9 2 10.3 2C13.9 2 17.3 7.1 18.2 11.5\"/><path data-currency=\"KRW\" stroke-width=\"1.2\" d=\"M5.2 8.2L7.5 15.8L10 9.5L12.4 15.8L14.7 8.2M4.9 10.8H14.9M5.8 13.4H14\"/><path data-shape=\"price-trend\" d=\"M12 20.6L15.5 16.8L17.9 18.6L21.8 13.2\"/></svg>";
  function mountQuick(root,api,ctl,quick,brandMenu,on){
    let quickMenu=null;
    function noticeState(snapshot){
      if(!quick)return;
      const count=Number.isSafeInteger(snapshot?.unread)&&snapshot.unread>0?snapshot.unread:0,badge=quick.querySelector('.quick-unread');
      if(badge){
        badge.classList.add('t-badge');badge.hidden=false;badge.setAttribute('aria-hidden','true');
        let dot=badge.querySelector('.t-badge-dot');if(!dot){dot=document.createElement('span');dot.className='t-badge-dot';badge.replaceChildren(dot);}
        const label=count>99?'99+':String(count),open=String(count>0);
        if(dot.textContent!==label){
          if(open==='true'&&badge.dataset.open==='true'&&!api.reduced?.()){
            // Reuse the source entrance for the new number, including rapid replacements.
            // Commit the closed style in this task so the reset never paints.
            badge.dataset.badgeReset='';badge.dataset.open='false';
            void dot.offsetWidth;
            delete badge.dataset.badgeReset;
          }
          dot.textContent=label;dot.dataset.capped=String(count>99);
        }
        if(badge.dataset.open!==open)badge.dataset.open=open;
      }
      quick.setAttribute('aria-label','알림'+(count?' · 읽지 않은 알림 '+count+'개':''));
      quick.disabled=!api.loginRequired&&snapshot?.authenticated!==true;
      if(quick.disabled||['open','opening'].includes(snapshot?.phase))quickMenu?.close();
    }

    const unsubscribeNotice=api.applicationHeader?.subscribe?.(noticeState);
    if(quick){
      noticeState(brandMenu?.inspect());
      // The retained notification button owns the two connected destinations.
      // Its account menu remains the source of permissions and unread state.
      let deliveryRole;
      function syncQuick(){
        // Retained member slides can change the review persona without remounting.
        const delivery=['supplier','campaign'].includes(api.adapter?.context?.persona);
        if(deliveryRole===delivery)return;
        quickMenu?.destroy();deliveryRole=delivery;
        if(brandMenu)quickMenu=mountGooey?.(root,[
        deliveryRole?{id:'delivery-request',label:'배송 요청',icon:"<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 17H2V5h12v12H8M14 9h4l4 5v3h-2m-6 0h2\"/><circle cx=\"6\" cy=\"17\" r=\"2.2\"/><circle cx=\"18\" cy=\"17\" r=\"2.2\"/></svg>",run:()=>api.select('delivery-request','ready')}:{id:'order-pass',label:'오더 패스',icon:"<svg class=\"ob-notice-icon\" data-order-pass-icon aria-hidden=\"true\" focusable=\"false\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.5 4.5h15A2.5 2.5 0 0 1 22 7v2.5a2.5 2.5 0 0 0 0 5V17a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17v-2.5a2.5 2.5 0 0 0 0-5V7a2.5 2.5 0 0 1 2.5-2.5Z\"/><path d=\"M16 5v2m0 4v2m0 4v2M12.5 13c0 4.2-6 4.2-6 0 0-2 1.45-5 3-5s3 3 3 5Z\"/></svg>",run:()=>brandMenu.open('manage.research.passes.grid',{title:'오더 패스'})},
        {id:'market-price',label:'계란 시세',icon:marketNoticeIcon,run:()=>openEggMarketChart({
          root,trigger:quick,readChart:api.readMarketChart,signal:ctl.signal,onNotifications:()=>brandMenu.open('notifications')
        })},
        deliveryRole?null:{id:'pass-order',label:'주문',icon:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h3l2.2 11.2h10.6l2.2-8H6.2"/><circle cx="9" cy="19.5" r="1"/><circle cx="17.2" cy="19.5" r="1"/></svg>',run:()=>openPassOrder({root,trigger:quick,adapter:api.adapter,signal:ctl.signal,onPasses:()=>brandMenu.open('manage.quotes')})}
      ].map(item=>item&&api.loginRequired?{...item,run:api.loginRequired}:item),{trigger:quick,container:quick.parentElement,signal:ctl.signal,reduced:api.reduced});
      }
      syncQuick();on(root,'r3-onboarding-state',syncQuick);
    }

    return {quickMenu:{close:()=>quickMenu?.close(),destroy:()=>quickMenu?.destroy()},unsubscribeNotice};
  }
  const mountDial=(root,nav,api,ctl)=>{
    const quick=root.ownerDocument.createElement('button');
    quick.type='button';quick.dataset.action='quick';
    quick.setAttribute('aria-haspopup','menu');quick.setAttribute('aria-expanded','false');
    quick.innerHTML=noticeIcon+'<span class="quick-unread" hidden></span>';
    nav.append(quick);
    const on=(el,key,fn)=>el.addEventListener(key,fn,{signal:ctl.signal});
    const {quickMenu,unsubscribeNotice}=mountQuick(root,api,ctl,quick,api.applicationHeader.menu,on);
    on(ctl.signal,'abort',()=>{unsubscribeNotice?.();quickMenu.destroy();});
  };
  return {mountQuick,mountDial};
}

export function positionQuickTools(root,menu,life){
  const win=root.ownerDocument.defaultView;
  // Prefer the lower right. At rest, place above a submit bar, a form
  // control, or a price rather than stealing the user's tap. The open
  // fan never moves, even if another section expands underneath it.
  // The application can stay viewport-height while the quote accordions resize.
  const resize=win.ResizeObserver?new win.ResizeObserver(place):null;
  let form=null;
  function place(){
    if(life.signal.aborted||menu.dataset.open==='true')return;
    const current=root.querySelector('#page-form.active');
    if(form!==current){
      if(form)resize?.unobserve(form);
      form=current;
      if(form)resize?.observe(form);
    }
    if(!form?.getClientRects().length){menu.style.removeProperty('--bar-lift');return;}
    if(menu.inert)return;
    const edge=menu.getBoundingClientRect();
    const anchor=edge.bottom+(parseFloat(menu.style.getPropertyValue('--bar-lift'))||0);
    let bottom=anchor;
    const x=edge.left;
    const avoid='button:not(.accordion-trigger),.accordion-trigger .chev path,input,select,.form-primary-actions';
    const blockers=[...form.querySelectorAll(avoid)]
      .filter(el=>!el.closest('[hidden],[inert],.accordion[data-open=false] .accordion-body'))
      .map(el=>el.getBoundingClientRect())
      .filter(r=>r.right>x&&r.width&&r.height&&r.bottom>96&&r.top<anchor)
      .sort((a,b)=>b.bottom-a.bottom);
    for(const rect of blockers){
      if(rect.top<bottom&&rect.bottom>bottom-edge.height)bottom=rect.top-4;
    }
    const lift=bottom>152?Math.max(0,Math.ceil(anchor-bottom)):0;
    menu.style.setProperty('--bar-lift',lift+'px');
  }
  place();
  const options={signal:life.signal};
  win.addEventListener('order:research-route',place,options);
  win.addEventListener('resize',place,options);
  win.addEventListener('scrollend',place,options);
  root.addEventListener('close',place,{...options,capture:true});
  if(resize){
    resize.observe(root);
    life.signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
  }
}

// The signed motion bundle already includes this base rule set.
export const quickToolsBaseCss=String.raw`.pm-gooey-menu{width:46px;height:46px;isolation:isolate;--pm-gooey-ink:var(--ob-blue,#365fd2)}.pm-gooey-surface{position:absolute;inset:0;width:46px;height:46px;overflow:visible;pointer-events:none;z-index:-1;fill:#fff;filter:drop-shadow(0 3px 8px #20396724)}.pm-gooey-menu>.pm-gooey-trigger,.ob .ob-quick>.pm-gooey-trigger{position:relative;z-index:2;border-color:transparent;background:transparent;box-shadow:none}.pm-gooey-actions{position:absolute;inset:0;pointer-events:none}.pm-gooey-action{position:absolute;left:1px;top:1px;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--pm-gooey-ink);display:grid;place-items:center;cursor:pointer;transform-origin:center;transition:none;visibility:hidden;pointer-events:auto}.pm-gooey-actions[aria-hidden=true]{pointer-events:none}.pm-gooey-actions[aria-hidden=true] .pm-gooey-action{pointer-events:none}.pm-gooey-icon{width:22px;height:22px;display:grid;place-items:center}.pm-gooey-icon svg{display:block;width:22px;height:22px}.pm-gooey-trigger:focus-visible,.pm-gooey-action:focus-visible{outline:0}@media(forced-colors:active){.pm-gooey-trigger:focus-visible,.pm-gooey-action:focus-visible{outline:2px solid Highlight;outline-offset:2px}}`;

const dialDiscs=state=>['>.pm-gooey-trigger',...[1,2,3].map(n=>'.pm-gooey-action:nth-child('+n+')')]
  .map((target,i)=>'#order-single .pm-gooey-menu:has('+target+state+') .pm-gooey-surface circle:nth-child('+(i+1)+')').join(',\n');
const dialPress=':is(:active,[data-touch-pressed])';

export const quickToolsCss=String.raw`/* The bell and each action stay distinct on primary buttons and white cards. */
#order-single .pm-gooey-menu{--pm-gooey-surface:#192638;-webkit-tap-highlight-color:transparent}
#order-single .pm-gooey-menu .pm-gooey-surface{fill:var(--pm-gooey-surface);filter:drop-shadow(0 3px 7px #0a193333)}
#order-single .pm-gooey-menu .pm-gooey-surface circle{stroke:white;stroke-width:2;paint-order:stroke fill}
#order-single .pm-gooey-menu[data-open=true]::before{
  content:"";position:absolute;right:-24px;bottom:49px;width:210px;height:158px;pointer-events:none;z-index:-2;
  background:radial-gradient(ellipse at 63% 50%,#fff9 20%,transparent 70%)
}
@media(hover:hover) and (pointer:fine){
  ${dialDiscs(':hover')}{fill:#34475f}
}
${dialDiscs(dialPress)}{fill:#0d1522}
@media(prefers-reduced-motion:no-preference){
  #order-single .pm-gooey-menu :is(.pm-gooey-surface circle,.pm-gooey-icon,.ob-notice-icon){
    transform-box:fill-box;transform-origin:center;transition:scale 150ms ease
  }
  ${dialDiscs(dialPress)},
  #order-single .pm-gooey-menu :is(.pm-gooey-trigger,.pm-gooey-action)${dialPress}>:is(.ob-notice-icon,.pm-gooey-icon){scale:var(--action-press-scale)}
}
`;
export const quickToolsBadgeCss=String.raw`#order-single{
  --dial-right:max(env(safe-area-inset-right,0px),clamp(18px,6.4%,40px),calc(50% - 280px));
  --dial-bottom:max(25px,env(safe-area-inset-bottom,0px))
}
#order-single [data-product-gooey]{
  position:fixed;top:auto;left:auto;right:var(--dial-right);bottom:calc(var(--dial-bottom) + var(--bar-lift,0px));z-index:12
}
#order-single[data-member-tools]::after{content:"";display:block;height:calc(64px + var(--dial-bottom))}
/* On narrow screens the last footer link also needs to clear the open fan. */
@media(max-width:480px){
  #order-single[data-member-tools]:has(#order-app-quote:not([hidden]) #page-form.active)::after{height:calc(124px + var(--dial-bottom))}
}
html:has(#order-single[data-member-tools]){scroll-padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
#order-single[data-member-tools]:not(:has(>.research-drawer)) .oq-lock .oq-lock-consult{
  width:auto;margin-inline:var(--customer-inset,24px) calc(var(--customer-inset,24px) + 58px)
}
#order-single [data-product-gooey]{--pm-gooey-ink:white}
#order-single [data-product-gooey] .pm-gooey-surface>g{filter:none}
.ob-quick>button{position:relative;width:46px;height:46px;border:1px solid #e5e8ef;border-radius:100%;background:white;color:var(--ob-blue);display:grid;place-items:center;box-shadow:0 1px 4px #20272b12;cursor:pointer}
#order-single .research-quick>.pm-gooey-trigger{display:grid;place-items:center;position:relative;width:46px;height:46px;padding:0;border:0;border-radius:50%;background:none}
#order-single [data-product-gooey] :is(.pm-gooey-trigger,.pm-gooey-action){color:white}
#order-single [data-product-gooey] .t-badge-dot{color:white;background:#bf2e43}
#order-single [data-product-gooey][inert] .pm-gooey-action{visibility:hidden!important}
/* Transitions.dev 03-notification-badge. The badge owns its pop; the bell stays still. */
#order-single{--badge-slide-dur:260ms;--badge-pop-dur:500ms;--badge-pop-close-dur:180ms;--badge-fade-dur:400ms;--badge-fade-close-dur:180ms;--badge-blur:2px;--badge-offset-x:-8.2px;--badge-offset-y:12.4px;--badge-slide-ease:cubic-bezier(0.22,1,0.36,1);--badge-pop-ease:cubic-bezier(0.34,1.36,0.64,1);--badge-close-ease:cubic-bezier(0.4,0,0.2,1)}
@keyframes t-badge-slide-in {
  from { transform: translate(var(--badge-offset-x), var(--badge-offset-y)); }
  to   { transform: translate(0, 0); }
}
.t-badge {
  position: absolute;
  top: -6px;
  right: -8px;
  pointer-events: none;
  will-change: transform;
}
.t-badge[data-open="true"] {
  animation: t-badge-slide-in var(--badge-slide-dur) var(--badge-slide-ease);
}
.t-badge-dot {
  display: block;
  transform-origin: center;
  transform: scale(1);
  opacity: 1;
  filter: blur(0);
  transition:
    transform var(--badge-pop-dur)  var(--badge-pop-ease),
    opacity   var(--badge-fade-dur) var(--badge-pop-ease),
    filter    var(--badge-pop-dur)  var(--badge-pop-ease);
  will-change: transform, opacity, filter;
}
.t-badge[data-open="false"] .t-badge-dot {
  transform: scale(0);
  opacity: 0;
  filter: blur(var(--badge-blur));
  transition:
    transform var(--badge-pop-close-dur)  var(--badge-close-ease),
    opacity   var(--badge-fade-close-dur) var(--badge-close-ease),
    filter    var(--badge-pop-close-dur)  var(--badge-close-ease);
}
@media (prefers-reduced-motion: reduce) {
  .t-badge, .t-badge-dot { animation: none !important; transition: none !important; }
}
:is(#order-app-page .ob,#order-single [data-product-gooey]) .quick-unread.t-badge{top:-4px;right:-4px;min-width:0;padding:0;border:0;background:transparent;line-height:1;will-change:auto}
#order-app-page .ob .quick-unread[data-badge-reset],#order-app-page .ob .quick-unread[data-badge-reset] .t-badge-dot{animation:none;transition:none}
:is(#order-app-page .ob,#order-single [data-product-gooey]) .quick-unread .t-badge-dot{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:20px;height:20px;padding:0;border:0;border-radius:999px;font:600 11px/1 var(--font,Pretendard);font-variant-numeric:tabular-nums;will-change:auto}
:is(#order-app-page .ob,#order-single [data-product-gooey]) .quick-unread .t-badge-dot[data-capped=true]{font-size:9px}
`;

export const quickToolsColumn=String.raw`      --customer-width:480px;
      --customer-inset:24px;
      --dial-right:max(env(safe-area-inset-right,0px),calc((100% - var(--customer-width))/2 + var(--customer-inset)));
`;
