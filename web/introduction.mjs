import {mountIntroPagination} from './intro-pagination.mjs';

export function mountIntroduction(doc) {
  const home=doc.getElementById('page-home');
  if(!home?.querySelector('.intro-track'))return;
  const win=doc.defaultView,rail=home.querySelector('.intro-track'),panel=home.querySelector('.intro-window');
  const pages=Array.from(rail.children),nav=home.querySelector('.intro-dots');
  const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  const pagination=mountIntroPagination(nav,()=>motion.matches);
  const shell=win.OrderModalShell,access=doc.getElementById('guest-access'),company=doc.getElementById('order-company');
  const detail=home.querySelector('.intro-modes .detail'),simple=home.querySelector('.intro-modes .simple');
  let page=0,start=null,skipClick=false,selecting=false;
  const move=(index,focus=false)=>{
    page=Math.min(pages.length-1,Math.max(0,index));
    rail.classList.remove('dragging');
    rail.style.transform='translate3d('+(-page*100)+'%,0,0)';
    pages.forEach((slide,i)=>{slide.inert=page!==i;});
    pagination.select(page+1);
    syncIcons();
    if(focus)nav.querySelector('[aria-current]').focus({preventScroll:true});
  };
  nav.addEventListener('click',e=>{
    const dot=e.target.closest('button');
    if(dot)move(Number(dot.dataset.mfIntro)-1);
  });
  home.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(page+(e.key==='ArrowLeft'?-1:1),true);
    }
  });
  panel.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||selecting||panel.classList.contains('zoomed'))return;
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
    if(motion.matches)return;
    if((page===0&&dx>0)||(page===pages.length-1&&dx<0))dx=Math.sign(dx)*Math.min(26,Math.abs(dx)*.16);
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
  function syncZoom(){
    const zoomed=win.visualViewport?.scale>1.01;
    panel.classList.toggle('zoomed',zoomed);
    if(zoomed&&start){start=null;move(page);}
  }
  win.visualViewport?.addEventListener('resize',syncZoom);
  syncZoom();

  // Shared file-search and bolt paths, keyframes and click timing from
  // scripts/r3/authored/intro-icons and research-app/onboarding-polish.
  const icons=[simple,detail].map(button=>{
    const lens=button.querySelector('[data-icon-lens]'),file=button.querySelector('[data-icon-page]');
    const points=file?[[0,0,0],[-1.4,.3,0],[-.4,-1.3,0],[.7,-.4,0],[0,0,0]]:
      [[0,0,0],[.8,-1.6,6],[1.2,-2,8],[-1,1.6,-5],[.3,-.5,2],[0,0,0]];
    let timer,active=[];
    function stop(){win.clearTimeout(timer);for(const m of active)m.cancel();active=[];}
    function play(choose=false){
      stop();
      if(motion.matches||doc.hidden||page!==3||home.inert||!home.classList.contains('active')||access.open||company.open||!lens.animate)return;
      const frames=points.map(([x,y,r])=>({transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg)'}));
      const animation=lens.animate(frames,{duration:choose?260:file?800:640,easing:'ease-in-out'});
      active=[animation];
      if(file)active.push(file.animate([1,1.08,.98,1].map((s,i)=>({transform:'scale('+s+')',offset:[0,.4,.75,1][i]})),{duration:choose?260:600,easing:'ease-in-out'}));
      if(choose)return animation.finished;
      timer=win.setTimeout(play,2000+Math.random()*1000);
    }
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!selecting)play();});
    return {button,play,stop};
  });
  function syncIcons(){for(const icon of icons)icon.play();}
  motion.addEventListener('change',syncIcons);
  doc.addEventListener('visibilitychange',syncIcons);
  win.addEventListener('pagehide',()=>icons.forEach(icon=>icon.stop()));
  // Route interactivity changes once. The end of its fade must not cancel a tap.
  new win.MutationObserver(syncIcons).observe(home,{attributes:true,attributeFilter:['inert']});
  panel.addEventListener('click',async e=>{
    if(skipClick&&e.detail>0){e.preventDefault();skipClick=false;return;}
    const button=e.target.closest('.intro-modes button');
    if(!button||selecting||page!==3)return;
    selecting=true;
    try{
      await icons.find(i=>i.button===button).play(true);
      if(page!==3||home.inert||doc.hidden)return;
      if(button===detail){showAccess(button,'로그인');return;}
      const target=new URL(win.location.href);
      target.searchParams.delete('quote');target.searchParams.delete('step');
      target.searchParams.set('mode','simple');target.hash='/form';
      win.location.assign(target.href);
    }catch(error){if(error.name!=='AbortError')throw error;}
    finally{selecting=false;}
  });

  // Reuse the calculator's native-dialog owner for focus, Escape, browser
  // back, backdrop dismissal and page locking. No credentials are collected.
  function show(sheet,opener){
    if(sheet.open)return;
    shell.open(sheet,{history:true,returnFocus:opener,initialFocus:()=>sheet.querySelector('.company-handle button')});
    syncIcons();
  }
  const guest=doc.getElementById('guest-detailed'),openDetailed=guest.onclick;
  let accessPrior;
  function showAccess(opener,title){
    accessPrior=win.history.state;
    guest.hidden=!home.classList.contains('active');
    doc.getElementById('guest-heading').textContent=title;
    show(access,opener);
  }
  const login=doc.getElementById('start'),signup=doc.getElementById('intro-signup');
  login.onclick=()=>showAccess(login,'로그인');
  signup.onclick=()=>showAccess(signup,'회원가입');
  const info=home.querySelector('.intro-info');
  info.onclick=()=>show(company,info);
  for(const sheet of [access,company]){
    const grip=sheet.querySelector('.company-handle button');
    sheet.addEventListener('close',syncIcons);
    const close=()=>shell.close(sheet);
    grip.onclick=close;
    let y;
    grip.onpointerdown=e=>{y=e.clientY;grip.setPointerCapture(e.pointerId);};
    grip.onpointerup=e=>{if(e.clientY-y>28)close();};
    sheet.querySelector('.company-scroll button,#guest-close').onclick=close;
  }
  guest.onclick=()=>{
    if(!access.open||guest.hidden)return;
    // Retire the dialog's history entry before app.mjs pushes the form.
    // With reduced motion, closing a sheet can finish before history.back().
    const entry=win.history.state;
    shell.close(access,{after:()=>{
      const resume=()=>{
        if(access.open)return;
        if(entry!==accessPrior&&win.history.state===entry&&win.performance.now()-begin<1000)win.requestAnimationFrame(resume);
        else openDetailed();
      };
      const begin=win.performance.now();resume();
    }});
  };
}
