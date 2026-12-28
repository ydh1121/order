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
