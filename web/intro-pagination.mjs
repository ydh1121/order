import {mountMagneticAction} from './magnetic-action.mjs';
import {createCompanySheet} from './bottom-sheet.mjs';

// The designated Pagination Dots source assigns separate springs to the two pill edges.
// Only selection animates. The original demonstration's cycling timer and moving slide strip are omitted.
export function mountIntroPagination(nav,reduced){
  if(!nav)return;
  const dots=[...nav.querySelectorAll('button[data-mf-intro]')];
  const active=document.createElement('span');
  active.className='ob-active-pill';active.setAttribute('aria-hidden','true');nav.append(active);
  let frame=null,last=null,selected=Number(nav.querySelector('[aria-current]')?.dataset.mfIntro)||1;
  let a={x:0,v:0,t:0},b={x:0,v:0,t:0},forward=true;
  const draw=()=>{active.style.transform='translateX('+a.x.toFixed(2)+'px)';active.style.width=Math.max(5,b.x-a.x).toFixed(2)+'px';};
  function tick(now){
    const dt=last===null?1/60:Math.min((now-last)/1000,.032);
    last=now;
    // Two substeps make the original spring response stable at lower refresh rates.
    for(let i=0;i<2;i++){
      for(const [edge,lead] of [[a,!forward],[b,forward]]){
        const acc=-(lead?520:140)*(edge.x-edge.t)-(lead?34:18)*edge.v;
        edge.v+=acc*dt/2;edge.x+=edge.v*dt/2;
      }
    }
    draw();
    if([a,b].some(edge=>Math.abs(edge.v)>.05||Math.abs(edge.x-edge.t)>.02)){frame=requestAnimationFrame(tick);return;}
    frame=null;last=null;a.x=a.t;b.x=b.t;draw();
  }
  function select(n,snap=false){
    const dot=dots[n-1];
    if(!dot)return;
    if(n!==selected)forward=n>selected;
    selected=n;
    dots.forEach(button=>{if(button===dot)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
    if(!dot.offsetWidth)return;
    const mid=dot.offsetLeft+dot.offsetWidth/2;
    a.t=mid-12.5;b.t=mid+12.5;
    if(snap||reduced?.()||!nav.classList.contains('has-active-pill')){
      if(frame!==null)cancelAnimationFrame(frame);frame=null;last=null;
      a.x=a.t;b.x=b.t;a.v=0;b.v=0;draw();
    }else if(frame===null){last=null;frame=requestAnimationFrame(tick);}
    nav.classList.add('has-active-pill');
  }
  select(selected,true);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>select(selected,true)):null;
  observer?.observe(nav);
  return {select,
    pause(){if(frame!==null){cancelAnimationFrame(frame);frame=null;last=null;}},
    resume(){if(frame===null)select(selected);},
    destroy(){if(frame!==null)cancelAnimationFrame(frame);observer?.disconnect();active.remove();nav.classList.remove('has-active-pill');}};
}

// Both the initial slide and its swipe neighbour use this markup. The artwork
// slot is filled by the host from its own static assets, never account input.
export function introSlide(step){
  const copy=[
    ['우리 사업장에 맞는<br>계란 최저가를 알아보세요','초기 창업자, 일반 매장 뿐만 아니라<br>엔터프라이즈급 사업장까지 지원해요','1일 출하량 약 12만 구 이상 규모'],
    ['최저가에<br>놀라지 마세요','가격 거품을 최대한 걷어내고<br>국내 최대 규모의 농장에서 직접 배송해요','당사 1일 출하량 약 120,000 구 이상'],
    ['다수 사업장도<br>간편하게 견적하세요','사업장이 많거나 지역이 달라도<br>자동으로 합산해서 견적을 알려드려요']
  ];
  const [title,description,volume]=copy[step-1];
  const detail=step===2?'<small>전국 1일 평균 : 약 16,000구</small>':'';
  const caption=volume?'<p class="ob-art-caption"><span>'+volume+'</span><span class="ob-art-detail">난각번호 1번, 2번 합산 기준</span>'+detail+'</p>':'';
  return '<div class="ob-copy"><h1>'+title+'</h1><p>'+description+'</p></div>'+
    '<div class="ob-visual"><div class="ob-illustration"><img data-intro-art>'+caption+'</div></div>';
}

export function introOffset(dx,width,hasNeighbour){
  return hasNeighbour?Math.max(-width,Math.min(width,dx)):Math.sign(dx)*Math.min(26,Math.abs(dx)*.16);
}
export function introDuration(from,to,width){
  return to===0?180:Math.min(300,110+190*Math.abs(to-from)/width);
}

function introSearchIcon(simple) {
  if(simple)return '<svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" data-intro-icon="bolt"><g data-icon-lens data-icon-bolt><path d="m13 3-8 11h6l-1 7 9-12h-6l1-6Z"/></g></svg>';
  const lens = simple
    ? '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.34-4.34"/>'
    : '<circle cx="11.5" cy="14.5" r="2.5"/><path d="M13.3 16.3 15 18"/>';
  const field = '<g data-icon-lens>'+lens+'</g>';
  const shapes = simple ? field : '<g data-icon-page><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/>'+field+'</g>';
  return '<svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" data-intro-icon="'+(simple?'search':'file-search')+'">'+shapes+'</svg>';
}
function mountIntroIcons(root, reduced) {
  const buttons=[...root.querySelectorAll('.ob-mode.card')];
  const signal=new AbortController();
  const runners=buttons.map(button=>{
    const svg=button.querySelector('[data-intro-icon]'),lens=svg?.querySelector('[data-icon-lens]'),page=svg?.querySelector('[data-icon-page]');
    let timer,active=[],suspended=false;
    function stop(){clearTimeout(timer);for(const a of active)a.cancel();active=[];}
    function schedule(){if(!suspended&&!reduced?.()&&!document.hidden)timer=setTimeout(play,2000+Math.random()*1000);}
    function play(){
      stop();
      if(!lens?.animate||reduced?.()||document.hidden||suspended)return;
      const points=page?[[0,0,0],[-1.4,.3,0],[-.4,-1.3,0],[.7,-.4,0],[0,0,0]]:
        [[0,0,0],[.8,-1.6,6],[1.2,-2,8],[-1,1.6,-5],[.3,-.5,2],[0,0,0]];
      lens.style.transformOrigin='center';lens.style.transformBox='fill-box';
      active=[lens.animate(points.map(([x,y,r])=>({transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg)'})),{duration:page?800:640,easing:'ease-in-out'})];
      if(page){page.style.transformOrigin='12px 12px';page.style.transformBox='view-box';active.push(page.animate([1,1.08,.98,1].map((s,i)=>({transform:'scale('+s+')',offset:[0,.4,.75,1][i]})),{duration:600,easing:'ease-in-out'}));}
      schedule();
    }
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')play();},{signal:signal.signal});
    button.addEventListener('click',()=>{
      play();
      for(const motion of active)motion.playbackRate=motion.effect.getTiming().duration/260;
    },{signal:signal.signal});
    const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const changed=()=>{stop();schedule();};
    motion?.addEventListener('change',changed,{signal:signal.signal});
    document.addEventListener('visibilitychange',changed,{signal:signal.signal});
    play();
    return {pause(){suspended=true;stop();},resume(){suspended=false;schedule();}};
  });
  return {pause(){runners.forEach(r=>r.pause());},resume(){runners.forEach(r=>r.resume());},destroy(){signal.abort();runners.forEach(r=>r.pause());}};
}

function captureIntroductionMode(button){
  const view=button.ownerDocument.defaultView;
  const box=node=>{const {x,y,width,height}=node.getBoundingClientRect();return {x,y,width,height};};
  const label=[...button.querySelectorAll('span')].find(node=>node.textContent.trim()===button.textContent.trim()&&!node.querySelector('span,svg'));
  const material=button.querySelector('[data-magnetic-material]')||button,icon=button.querySelector('svg');
  const style=view.getComputedStyle(button),paint=view.getComputedStyle(material),font=view.getComputedStyle(label||button);
  return {button,label,rect:box(button),labelRect:box(label||button),radius:style.borderRadius,
    borderWidth:paint.borderWidth,borderColor:paint.borderColor,backgroundColor:paint.backgroundColor,
    fontSize:font.fontSize,lineHeight:font.lineHeight,letterSpacing:font.letterSpacing,color:font.color,
    icon,iconRect:icon&&box(icon),iconOpacity:icon?view.getComputedStyle(icon).opacity:'0'};
}
function morphIntroductionModes({shell,from,cards,signal,capture,onFinish}){
  const doc=shell.ownerDocument,view=doc.defaultView;
  const controls=Array.from(cards);
  let animations=[],restore=[],revision=0,finished=false;
  const duration=420,deadline=view.performance.now()+duration;
  function reset(){
    ++revision;
    for(const animation of animations)animation.cancel();
    for(const undo of restore.reverse())undo();
    animations=[];restore=[];
  }
  function end(notify){
    if(finished)return;
    finished=true;signal?.removeEventListener('abort',cancel);view.removeEventListener('resize',resize);
    reset();if(notify)onFinish?.();
  }
  function cancel(){end(false);}
  function resize(){
    const current=controls.map(capture);
    reset();start(current,Math.max(0,deadline-view.performance.now()));
  }
  function start(starts,remaining){
    const ends=controls.map(capture);
    const clock=doc.timeline?.currentTime,token=revision;
    const options={duration:remaining,easing:'cubic-bezier(0.28, 0.12, 0.2, 1)',fill:'both'};
    const animate=(node,frames)=>{
      const motion=node.animate(frames,options);
      if(Number.isFinite(clock))motion.startTime=clock;
      animations.push(motion);
    };
    for(const [index,button] of controls.entries()){
      const start=starts[index],end=ends[index],a=start.rect,b=end.rect;
      if(!remaining||!a.width||!a.height||!b.width||!b.height||!button.animate)continue;
      const cell=button.parentElement,inline=button.classList.contains('inline');
      const left=inline?b.x-cell.getBoundingClientRect().x:0;
      // The cell reserves the final row. Its live button is free to move and
      // resize without shifting the artwork, footer or neighbouring grid track.
      const cellStyle=cell.getAttribute('style'),buttonStyle=button.getAttribute('style');
      restore.push(()=>{
        if(cellStyle===null)cell.removeAttribute('style');else cell.setAttribute('style',cellStyle);
        if(buttonStyle===null)button.removeAttribute('style');else button.setAttribute('style',buttonStyle);
        delete button.dataset.modeResizing;
      });
      Object.assign(cell.style,{position:'relative',height:b.height+'px'});
      Object.assign(button.style,{position:'absolute',left:left+'px',top:'0',margin:'0',overflow:'hidden',zIndex:'1'});
      button.dataset.modeResizing='';
      const translation=(x,y)=>'translate('+x+'px,'+y+'px)';
      const frame=(state,rect,transform)=>({width:rect.width+'px',height:rect.height+'px',transform,
        borderRadius:state.radius,borderWidth:state.borderWidth,borderColor:state.borderColor,backgroundColor:state.backgroundColor});
      animate(button,[frame(start,a,translation(a.x-b.x,a.y-b.y)),frame(end,b,translation(0,0))]);
      if(end.label){
        if(inline){
          const display=end.label.style.display;
          end.label.style.display='inline-block';
          restore.push(()=>{end.label.style.display=display;});
        }
        const relative=(state,axis,size)=>state.labelRect[axis]+state.labelRect[size]/2-state.rect[axis]-state.rect[size]/2;
        const dx=relative(start,'x','width')-relative(end,'x','width'),dy=relative(start,'y','height')-relative(end,'y','height');
        const font=(s,transform)=>({transform,fontSize:s.fontSize,lineHeight:s.lineHeight,letterSpacing:s.letterSpacing,color:s.color});
        animate(end.label,[font(start,translation(dx,dy)),font(end,translation(0,0))]);
      }
      if(inline&&start.icon){
        // The returning card's glyph leaves the flow before measuring the
        // inline destination. Fade the original glyph out over the same box.
        const {icon,iconRect}=start,top=iconRect.y-a.y-parseFloat(end.borderWidth);
        Object.assign(icon.style,{position:'absolute',left:'50%',translate:'-50% 0',
          top:top+'px',width:iconRect.width+'px',height:iconRect.height+'px',pointerEvents:'none'});
        button.append(icon);restore.push(()=>icon.remove());
        animate(icon,[{opacity:start.iconOpacity},{opacity:0,offset:.58},{opacity:0}]);
      }else if(end.icon)animate(end.icon,[{opacity:start.iconOpacity||'0'},{opacity:1}]);
    }
    Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(token===revision)end(true);});
  }
  if(signal?.aborted){cancel();return {cancel};}
  signal?.addEventListener('abort',cancel,{once:true});view.addEventListener('resize',resize);
  start(from,duration);
  return {cancel};
}

function introSwipe(stage,api,signal,offsetFor,durationFor){
  const doc=stage.ownerDocument,win=doc.defaultView,cache=new Map();
  let main,step,neighbor,content=[],distance=0,frame=0,revision=0;
  const enabled=()=>api.introPreview&&!api.reduced?.()&&stage.clientWidth>0;
  function prepare(n){
    if(n<1||n>4||cache.has(n))return;
    const item={};cache.set(n,item);
    item.ready=api.introPreview(n).then(html=>{
      if(signal.aborted)return;
      const template=doc.createElement('template');template.innerHTML=html;
      const scene=template.content.querySelector('.ob .ob-main.step-'+n);
      if(!scene)throw Error('INTRO_SOURCE_UNAVAILABLE');
      const pane=doc.createElement('div');
      pane.className='ob-neighbor step-'+n;
      pane.dataset.introNeighbor=String(n);
      pane.inert=true;pane.setAttribute('aria-hidden','true');
      pane.append(scene.querySelector('.ob-copy'),scene.querySelector('.ob-visual'));
      item.pane=pane;
      for(const image of pane.querySelectorAll('img'))image.decode?.().catch(()=>{});
      return pane;
    }).catch(()=>{cache.delete(n);});
  }
  function clear(){
    ++revision;
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;distance=0;
    for(const el of content)el.style.removeProperty('transform');
    neighbor?.remove();neighbor=null;
    stage.removeAttribute('data-intro-sliding');
  }
  function start(node,n){
    clear();main=node;step=n;
    content=[main.querySelector('.ob-copy'),main.querySelector('.ob-visual')];
    if(enabled()){prepare(n-1);prepare(n+1);}
  }
  function paint(dx,target){
    const width=stage.clientWidth,side=Math.sign(target-step),pane=cache.get(target)?.pane;
    distance=dx;stage.dataset.introSliding='';
    if(neighbor!==pane){
      neighbor?.remove();neighbor=pane;
      if(pane)stage.append(pane);
    }
    for(const el of content)el.style.transform='translate3d('+dx+'px,0,0)';
    if(pane)pane.style.transform='translate3d('+(dx+side*width)+'px,0,0)';
  }
  function drag(dx){
    if(!enabled())return;
    const n=step-Math.sign(dx),width=stage.clientWidth;
    if(frame)clear();
    const stamp=++revision;
    prepare(n);
    const item=cache.get(n);
    // A small, bounded resistance at the ends. No page wraps around.
    const offset=offsetFor(dx,width,item);
    paint(offset,n);
    if(item&&!item.pane)item.ready.then(pane=>{if(pane&&stamp===revision)paint(offset,n);});
  }
  function settle(n,arrive){
    const commit=Number.isInteger(n)&&n!==step&&n>=1&&n<=4;
    if(!enabled()||(!commit&&!distance)){clear();if(commit)arrive();return;}
    if(frame)win.cancelAnimationFrame(frame);
    const stamp=++revision,target=commit?n:step-Math.sign(distance);
    const run=()=>{
      if(stamp!==revision||signal.aborted)return;
      if(commit&&!cache.get(target)?.pane){clear();arrive();return;}
      const width=stage.clientWidth,from=distance,to=commit?Math.sign(step-n)*width:0;
      const duration=durationFor(from,to,width);
      const begin=win.performance.now();
      function tick(now){
        if(stamp!==revision||signal.aborted)return;
        const t=api.reduced?.()?1:Math.min(1,Math.max(0,now-begin)/duration);
        paint(to+(from-to)*(1-t)**3,target);
        if(t<1){frame=win.requestAnimationFrame(tick);return;}
        frame=0;
        if(commit)arrive();else clear();
      }
      tick(begin);
    };
    if(commit){prepare(n);cache.get(n).ready.then(run);}else run();
  }
  signal.addEventListener('abort',clear,{once:true});
  return {start,drag,settle,clear};
}

// Only application-owned markup is accepted for the art, brand and header slots.
export function introMarkup({member=false,step=1,opened=false,art='',brand='',header='',quick='',targets={}}={}){
  const originalMark=brand;
  const productIcon=introSearchIcon;
  const brandMark = originalMark ? '<span class="ob-dots-logo" aria-hidden="true">'+originalMark+'</span>' : '<span class="ob-dots-logo" aria-hidden="true"><i></i><i></i><i></i></span>';
  function link(text,dest,cls='',id='') {
    return '<button type="button"'+(id?' id="'+id+'"':'')+' class="'+cls+'"'+(cls==='ob-login'?' id="start" aria-haspopup="dialog"':'')+' data-mf-go="'+dest+'">'+text+'</button>';
  }
  function mode(simple,member,card) {
    const label=simple?'간편 견적':'상세 견적';
    const dest=simple?(targets.simple||'simple/') :member?(targets.detailed||'detailed/'):'login/empty';
    const style='ob-mode '+(simple?'simple':'detail')+(card?' card':' inline')+(!member&&!simple?' needs-login':'');
    const control=link((card?productIcon(simple):'')+'<span>'+label+'</span>',dest,style,
      member?'intro-member-'+(simple?'simple':'detailed'):'');
    return card?'<div class="ob-mode-cell">'+control+'</div>':control;
  }
  function dots(step) {
    return '<nav class="ob-pages" aria-label="소개 페이지">'+[1,2,3,4].map(n=>
      '<button type="button" data-mf-intro="'+n+'" aria-label="소개 '+n+'페이지"'+(step===n?' aria-current="step"':'')+'><i></i></button>'
    ).join('')+'</nav>';
  }
  function footer(open) {
    const info=['상호','대표자','사업자등록번호','통신판매업 신고','사업장 소재지','고객센터','이메일'].map(label=>
      '<div class="ob-company-line"><dt>'+label+'</dt><dd>미등록</dd></div>').join('');
    return '<section class="ob-shade" '+(open?'':'hidden')+'><section class="ob-drawer" role="dialog" aria-modal="true" aria-label="사업자 정보" tabindex="-1">'+
      '<button type="button" class="ob-grip" data-company-close aria-label="사업자 정보 닫기"><i></i></button>'+brandMark+
      '<nav aria-label="정책과 고객지원">'+link('이용약관','terms/required')+link('개인정보 처리방침','terms/privacy')+
      '<button data-action="delivery-policy" type="button" aria-expanded="false">배송·취소·환불</button>'+link('고객지원','help-center/home')+'</nav>'+
      '<section class="ob-policy" hidden><p>배송·취소·환불 안내를 준비하고 있어요.</p>'+link('문의하기','help-center/contact')+'</section>'+
      '<dl>'+info+'<div class="ob-company-line"><dt>호스팅 제공자</dt><dd>Cloudflare</dd></div></dl><p class="ob-copyright">© Order.ooo</p></section></section>';
  }

  const inactive=opened?' inert':'';
  const body=step===4?'<div class="ob-copy"><h1>견적 모드를<br>선택해 주세요</h1></div><div class="ob-visual"><div class="ob-mode-grid intro-modes">'+mode(true,member,true)+mode(false,member,true)+'</div></div>':
    introSlide(step).replace('<img data-intro-art>',()=>art);
    const tray=member ? (step<4?mode(true,true,false)+mode(false,true,false):'') : link('로그인','login/empty','ob-login');
    return '<section class="ob '+(member?'member ':'guest ')+(opened?'footer-open':'')+'" data-intro-step="'+step+'">'+
      '<div class="ob-stage"'+inactive+'>'+header+'<main class="ob-main step-'+step+'" tabindex="-1" aria-label="서비스 소개. 좌우 방향키로 이동할 수 있어요.">'+
      body+
      (member&&step===4?'':dots(step))+'</main>'+quick+'<div class="ob-tasks">'+tray+'</div><footer><button type="button" data-company-open aria-haspopup="dialog">사업자 정보</button></footer></div>'+footer(opened)+'</section>';
  }

export function mountIntroScene(root,state,api) {
  const document=root.ownerDocument,w=document.defaultView;
  const captureMode=captureIntroductionMode,resizeModes=morphIntroductionModes;
  const ctl=new AbortController(), on=(el,ev,cb)=>el.addEventListener(ev,cb,{signal:ctl.signal});
  const shell=root.querySelector('.ob'), stage=shell.querySelector('.ob-stage');
  let main=shell.querySelector('.ob-main'),step=Number(shell.dataset.introStep);
  const modal=shell.querySelector('.ob-drawer'), shade=shell.querySelector('.ob-shade'), grip=shell.querySelector('.ob-grip');
  const opener=shell.querySelector('[data-company-open]'), quick=shell.querySelector('[data-action=quick]');
  const prefix=shell.classList.contains('member')?'member':'guest';
  let drag=null,suppressClick=false,clickReset=null,exiting=false,modeFlight=null,ghost=null,fromTray=[],stepRequest=0;

  const swipe=introSwipe(stage,api,ctl.signal,introOffset,introDuration);
  swipe?.start(main,step);
  function endDrag(released=false){
    if(!released&&drag?.axis==='x'&&!drag.dot)swipe?.settle();
    const last=drag;drag=null;
    if(last?.capture?.hasPointerCapture?.(last.id))last.capture.releasePointerCapture(last.id);
    return last;
  }
  function cancelMode(){modeFlight?.cancel();modeFlight=null;ghost?.remove();ghost=null;}
  function modeMorph(button,reverse,done){
    cancelMode();
    if(api.reduced?.()||!button.animate){done();return;}
    const from=button.getBoundingClientRect(),to=root.getBoundingClientRect();
    if(!from.width||!from.height||!to.width||!to.height){done();return;}
    ghost=document.createElement('div');
    ghost.className='ob-mode-flight';ghost.setAttribute('aria-hidden','true');
    const color=getComputedStyle(button),radius=color.borderRadius;
    Object.assign(ghost.style,{position:'fixed',left:to.x+'px',top:to.y+'px',width:to.width+'px',height:to.height+'px',background:getComputedStyle(button.querySelector('[data-magnetic-material]')||button).backgroundColor,pointerEvents:'none',zIndex:'6',transformOrigin:'top left'});
    shell.append(ghost);
    const small={transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')',borderRadius:radius,opacity:button.querySelector('[data-intro-icon]') ? .32 : .92};
    const large={transform:'translate(0,0) scale(1)',borderRadius:'16px',opacity:.22};
    const move=ghost.animate(reverse?[large,small]:[small,large],{duration:290,easing:'cubic-bezier(.2,.82,.3,1)',fill:'both'});
    modeFlight=move;
    move.finished.then(()=>{if(modeFlight!==move||ctl.signal.aborted)return;cancelMode();done();},()=>{});
  }
  on(root,api.returnEvent||'order:return-to-mode',e=>{
    const dest=(api.targets||{simple:'simple/',detailed:'detailed/'})[e.detail?.mode];
    const button=dest&&shell.querySelector('[data-mf-go="'+dest+'"]');
    if(button){
      const grid=button.closest('.ob-mode-grid');
      if(grid)grid.style.animation='none';
      exiting=false;button.focus({preventScroll:true});modeMorph(button,true,()=>{});
    }
  });
  const go=(n,slide=false)=>{
    if(exiting||n===step||n<1||n>4){if(slide)swipe?.settle();return;}
    const request=++stepRequest;exiting=true;

    const restore=()=>{if(request===stepRequest){exiting=false;swipe?.settle();}};
    const arrive=()=>{
      if(!ctl.signal.aborted&&request===stepRequest)Promise.resolve(api.select('onboarding',prefix+'-'+n)).then(ok=>{if(ok===false)restore();},restore);
    };
    if(slide&&swipe)swipe.settle(n,arrive);else arrive();
  };

  const brandMenu=api.applicationHeader?.menu;
  const {quickMenu,unsubscribeNotice}=api.mountQuick?.(root,api,ctl,quick,brandMenu,on)||{};
  function connectPrimary(){
    if(prefix==='member'&&(step===2||step===4))return null;
    const primary=stage.querySelector(prefix==='member'?'.ob-mode.detail':'.ob-login');
    return primary&&mountMagneticAction(primary,{reducedMotion:api.reduced,fill:'var(--ob-blue)'});
  }
  let magnetic=connectPrimary(),modeIcons=mountIntroIcons(main,api.reduced);
  let nav=main.querySelector('.ob-pages'),pill=mountIntroPagination(nav,api.reduced);
  on(root,api.stateEvent||'order:onboarding',event=>{
    const {state,markup}=event.detail || {};
    if(typeof state!=='string' || !['1','2','3','4'].some(n=>state===prefix+'-'+n) || typeof markup!=='string')return;
    const temp=document.createElement('template');
    temp.innerHTML=markup;
    const next=temp.content.querySelector('.ob.'+prefix);
    const nextMain=next?.querySelector('.ob-main'),nextTray=next?.querySelector('.ob-tasks');
    if(!nextMain || !nextTray || next.dataset.introStep!==state.slice(-1))return;
    ++stepRequest;
    const restore=main.contains(document.activeElement);
    const trayIndex=[...stage.querySelectorAll('.ob-tasks button')].indexOf(document.activeElement);
    const grow=step===3&&state==='member-4',shrink=step===4&&state==='member-3';
    const resize=prefix==='member'&&(grow||shrink);
    fromTray=resize?[...stage.querySelectorAll(grow?'.ob-tasks .ob-mode':'.ob-mode.card')].map(captureMode):[];
    const focusedMode=fromTray.find(item=>item.button===document.activeElement)?.button;
    if(!shade.hidden)show(false);
    quickMenu?.close();
    brandMenu?.close({focus:false,immediate:true});magnetic?.destroy();modeIcons?.destroy();
    const nextNav=nextMain.querySelector('.ob-pages'),nextStep=Number(next.dataset.introStep);
    if(nav && nextNav){nextNav.replaceWith(nav);}
    else {pill?.destroy();pill=null;nav=nextNav;}
    cancelMode();
    if(resize){
      if(grow)nextMain.querySelector('.ob-mode-grid').style.animation='none';
      const targets=grow?nextMain.querySelectorAll('.ob-mode.card'):nextTray.querySelectorAll('.ob-mode.inline');
      for(const [index,card] of [...targets].entries()){
        const {button,label}=fromTray[index];
        // Magnetic cleanup has already unwrapped the original text node.
        button.className=card.className;
        if(grow)button.replaceChildren(card.querySelector('svg'),label);
        else button.replaceChildren(label);
        card.replaceWith(button);
      }
    }
    main.replaceWith(nextMain);
    stage.querySelector('.ob-tasks').replaceWith(nextTray);
    main=nextMain;step=nextStep;shell.dataset.introStep=String(step);
    if(pill)pill.select(step);else if(nav)pill=mountIntroPagination(nav,api.reduced);
    exiting=false;endDrag();swipe?.start(main,step);
    const moving=resize&&!api.reduced?.()&&main.animate;
    magnetic=moving?null:connectPrimary();
    modeIcons=mountIntroIcons(main,api.reduced);
    if(moving){
      modeFlight=resizeModes({shell,from:fromTray,cards:fromTray.map(item=>item.button),signal:ctl.signal,capture:captureMode,
        onFinish:()=>{modeFlight=null;magnetic=connectPrimary();}});
    }
    fromTray=[];
    if(focusedMode||restore)(focusedMode||main).focus({preventScroll:true});
    else if(trayIndex>=0)nextTray.querySelectorAll('button')[trayIndex]?.focus({preventScroll:true});
    event.preventDefault();
  });
  const show=createCompanySheet({
    shell,stage,api,signal:ctl.signal,
    pause(){quickMenu?.close();endDrag();magnetic?.reset();modeIcons?.pause();pill?.pause();brandMenu?.pause();},
    resume(){modeIcons?.resume();pill?.resume();brandMenu?.resume();}
  });
  on(shell,'click',e=>{
    if(suppressClick){suppressClick=false;e.preventDefault();return;}
    const b=e.target.closest('button');
    if(e.target===shade||b?.hasAttribute('data-company-close')){show(false);return;}
    if(!b)return;
    if(b.hasAttribute('data-company-open')){show(true);return;}
    if(b.dataset.mfGo){
      const [target,s]=b.dataset.mfGo.split('/');
      if(target==='help-center'&&api.onSupport){api.onSupport(modal,s,b);return;}
      if(target==='terms'&&!shade.hidden){
        const height=modal.getBoundingClientRect().height;
        show(false,{immediate:true,restoreFocus:false});
        root.dispatchEvent(new CustomEvent('order:footer-terms',{bubbles:true,detail:{height,restore(){if(!ctl.signal.aborted){show(true,{immediate:true});b.focus({preventScroll:true});}}}}));
      }
      if(b.classList.contains('ob-login')&&magnetic?.activateLogin){
        magnetic.activateLogin(()=>{if(!ctl.signal.aborted&&b.isConnected)api.select(target,s,b);});
        return;
      }
      if(b.classList.contains('ob-mode')){
        if(exiting)return;
        const selectMode=()=>{
          if(ctl.signal.aborted||!b.isConnected)return;
          Promise.resolve(api.select(target,s,b)).then(accepted=>{if(accepted===false||target==='login')exiting=false;},()=>{exiting=false;});
        };
        exiting=true;
        const lens=b.querySelector('[data-icon-lens]')?.getAnimations?.()[0];
        if(lens)lens.finished.then(selectMode,()=>{if(api.reduced?.())selectMode();else exiting=false;});
        else selectMode();
      }else api.select(target,s,b);
      return;
    }
    if(b.dataset.mfIntro){go(Number(b.dataset.mfIntro));return;}
    if(b.dataset.action==='delivery-policy'){const note=shell.querySelector('.ob-policy');note.hidden=b.getAttribute('aria-expanded')==='true';note.querySelector('p').textContent='배송·취소·환불 안내를 준비하고 있어요.';b.setAttribute('aria-expanded',String(!note.hidden));return;}
  });
  on(shell,'keydown',e=>{
    if(!shade.hidden){if(e.key==='Escape'){e.preventDefault();show(false);return;}
      if(e.key==='Tab'){const all=[...modal.querySelectorAll('button')].filter(b=>!b.closest('[hidden]'));if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus();}}return;}
    if(quick?.parentElement.contains(e.target))return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(step+(e.key==='ArrowRight'?1:-1));}
  });
  on(shell,'dragstart',e=>{if(main.contains(e.target))e.preventDefault();});
  on(shell,'selectstart',e=>{if(main.contains(e.target))e.preventDefault();});

  const viewport=w.visualViewport;
  function syncIntroZoom(){
    const zoomed=viewport?.scale>1.01;
    shell.toggleAttribute('data-intro-zoomed',zoomed);
    if(zoomed)endDrag();
  }
  if(viewport){syncIntroZoom();on(viewport,'resize',syncIntroZoom);}
  on(shell,'pointerdown',e=>{
    if(e.pointerType==='touch'&&(e.isPrimary===false||viewport?.scale>1.01)){
      endDrag();return;
    }
    if(!shade.hidden||!main.contains(e.target)||e.button!==0||e.isPrimary===false||exiting||e.target.closest('button:not([data-mf-intro])')&&!(swipe&&e.target.closest('.ob-mode.card')))return;
    endDrag();drag={x:e.clientX,y:e.clientY,id:e.pointerId,dot:!!e.target.closest('.ob-pages'),axis:null,capture:null};
  });
  on(w,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
    if(!drag.axis){
      if(Math.max(dx,dy)<8)return;
      // Vertical gestures belong to native scrolling. Once yielded, this gesture cannot change pages.
      if(dy>dx*1.15){endDrag();return;}
      if(dx<=dy*1.4)return;
      drag.axis='x';
      if(main.setPointerCapture){main.setPointerCapture(e.pointerId);drag.capture=main;}
    }
    e.preventDefault();if(!drag.dot)swipe?.drag(e.clientX-drag.x);
  });
  on(w,'pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const last=endDrag(true),dx=e.clientX-last.x,dy=e.clientY-last.y,dot=last.dot;
    if(Math.abs(dx)>(dot?9:45)&&Math.abs(dx)>Math.abs(dy)*1.4){
      e.preventDefault();suppressClick=true;clearTimeout(clickReset);clickReset=setTimeout(()=>{suppressClick=false;clickReset=null;},0);
      if(dot){
        if(!nav)return;
        const buttons=[...nav.querySelectorAll('[data-mf-intro]')];
        const distance=b=>{const r=b.getBoundingClientRect();return Math.abs(e.clientX-r.x-r.width/2);};
        const closest=buttons.reduce((best,b)=>distance(b)<distance(best)?b:best);
        go(Number(closest.dataset.mfIntro),true);
      }else go(step+(dx<0?1:-1),true);
    }else if(last.axis&&!dot)swipe?.settle();});
  on(w,'pointercancel',e=>{if(drag?.id===e.pointerId)endDrag();});
  on(shell,'lostpointercapture',e=>{if(drag?.id===e.pointerId&&drag.capture===e.target)endDrag();});
  on(root,api.leaveEvent||'order:leave',()=>{if(!shade.hidden)show(false);});
  if(state==='company')show(true);
  return ()=>{if(api.applicationHeader)brandMenu?.resume();unsubscribeNotice?.();endDrag();clearTimeout(clickReset);cancelMode();magnetic?.destroy();pill?.destroy();modeIcons?.destroy();quickMenu?.destroy();ctl.abort();};
}
