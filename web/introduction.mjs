import {mountIntroPagination} from './intro-pagination.mjs';

export function mountIntroduction(doc) {
  const home=doc.getElementById('page-home');
  if(!home?.querySelector('.intro-track'))return;
  const win=doc.defaultView,rail=home.querySelector('.intro-track'),panel=home.querySelector('.intro-window');
  const pages=Array.from(rail.children),nav=home.querySelector('.intro-dots'),more=home.querySelector('.intro-more');
  const simple=new URL(win.location.href).searchParams.get('mode')==='simple';
  const pagination=mountIntroPagination(nav,()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let page=0,start=null,skipClick=false;
  const move=(index,focus=false)=>{
    page=Math.min(pages.length-1,Math.max(0,index));
    rail.classList.remove('dragging');
    rail.style.transform='translate3d('+(-page*100)+'%,0,0)';
    pages.forEach((slide,i)=>{slide.inert=page!==i;});
    pagination.select(page+1);
    more.textContent=page===3?'처음부터 보기':'간편 견적과 상세 견적 비교';
    if(focus)nav.querySelector('[aria-current]').focus({preventScroll:true});
  };
  nav.addEventListener('click',e=>{
    const dot=e.target.closest('button');
    if(dot)move(Number(dot.dataset.mfIntro)-1);
  });
  more.onclick=()=>move(page===3?0:3,true);
  home.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(page+(e.key==='ArrowLeft'?-1:1),true);
    }
  });
  panel.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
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
    if((page===0&&dx>0)||(page===pages.length-1&&dx<0))dx*=.18;
    rail.style.transform='translate3d('+(-page*panel.clientWidth+dx)+'px,0,0)';
  });
  const end=e=>{
    // A touch implicitly captured by a child changes owner on the first drag.
    if(e.type==='lostpointercapture'&&e.target!==panel)return;
    if(start?.id!==e.pointerId)return;
    const origin=start;start=null;
    if(!origin.drag)return;
    const dx=e.clientX-origin.x;
    const advance=e.type==='pointerup'&&(Math.abs(dx)>panel.clientWidth*.19||(Math.abs(dx)>25&&e.timeStamp-origin.time<240));
    skipClick=true;move(page+(advance?-Math.sign(dx):0));
  };
  for(const name of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(name,end);
  panel.addEventListener('click',e=>{
    if(skipClick&&e.detail>0){e.preventDefault();skipClick=false;return;}
    const link=e.target.closest('a');
    if(!link||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    // Preserve the current mode's draft and reuse the existing quote entry.
    if((new URL(link.href).searchParams.get('mode')==='simple')===simple){
      e.preventDefault();doc.getElementById('start').click();
    }
  });
  const sheet=doc.getElementById('order-company');
  home.querySelector('.intro-info').onclick=()=>sheet.showModal();
  sheet.addEventListener('click',e=>{
    const box=sheet.getBoundingClientRect();
    const outside=e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom;
    if(e.target.closest('button')||(e.target===sheet&&outside))sheet.close();
  });
  const grip=sheet.querySelector('.company-handle button');
  let down;
  grip.onpointerdown=e=>{down=e.clientY;grip.setPointerCapture(e.pointerId);};
  grip.onpointerup=e=>{if(e.clientY-down>28)sheet.close();};
  if(simple)doc.querySelector('#start').firstChild.nodeValue='간편 견적 시작하기 ';
}
