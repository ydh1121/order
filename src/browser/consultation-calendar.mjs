/** Give the booking controller the same visual surface as the regular date field.
 * Booking keeps its own allowed weekdays, holiday coverage and submission state. */
export function mountConsultationCalendar(root,signal,reduced=()=>false,source){
  const document=root.ownerDocument,window=document.defaultView;
  const trigger=root.querySelector('[data-action="choose-consult-date"]');
  const original=root.querySelector('.consult-date-dialog');
  if(!trigger||!original)return;
  const scope=document.createElement('div');
  scope.dataset.consultCalendarScope='';
  const dialog=document.createElement('dialog');
  dialog.className='consult-date-dialog q4-regular-dialog order-calendar-dialog';
  dialog.dataset.orderCalendar='';
  dialog.dataset.consultCalendar='';
  dialog.setAttribute('aria-label',original.getAttribute('aria-label'));
  dialog.hidden=true;
  const panel=document.createElement('div'),content=document.createElement('div');
  panel.className='q4-regular-panel';content.className='qa-date-popover order-calendar-content';
  content.append(...original.childNodes);
  panel.append(content);dialog.append(panel);scope.append(dialog);original.replaceWith(scope);
  // The protected buyer already has these two product styles inline.
  if(!source)for(const name of ['styles.css','date-field.css']){
    const link=document.createElement('link');link.rel='stylesheet';link.href='/ia/research-assets/web/'+name;scope.prepend(link);
  }
  const heading=content.querySelector('.qa-calendar-heading h2');
  heading.setAttribute('aria-live','polite');
  const note=content.querySelector('p'),close=content.querySelector('[data-action="cancel-date"]');
  const guidance=document.createElement('div'),actions=document.createElement('div');
  guidance.className='order-calendar-guidance';note.before(guidance);guidance.append(note);
  actions.className='qa-calendar-actions';close.before(actions);actions.append(close);close.className='';
  for(const button of content.querySelectorAll('.qa-calendar-heading button')){
    const prev=button.dataset.action==='previous-month';
    button.className='ui-icon-button';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 20 20',width:20,height:20,'aria-hidden':'true'}))svg.setAttribute(key,value);
    const path=document.createElementNS(svg.namespaceURI,'path');
    for(const [key,value] of Object.entries({d:prev?'M12 5l-5 5 5 5':'M8 5l5 5-5 5',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(key,value);
    svg.append(path);button.replaceChildren(svg);
  }
  const weekdays=content.querySelector('.qa-calendar-weeknames').children;
  weekdays[5].dataset.weekend='saturday';weekdays[6].dataset.weekend='sunday';
  const grid=content.querySelector('.qa-calendar-grid');
  grid.setAttribute('role','group');grid.setAttribute('aria-label','날짜 선택');
  const describeDays=()=>{
    for(const button of grid.querySelectorAll('button[data-day]')){
      const weekday=new Date(button.dataset.day+'T00:00:00Z').getUTCDay();
      button.dataset.dayKind=button.title?'holiday':weekday===0?'sunday':weekday===6?'saturday':'weekday';
    }
  };
  const dayObserver=new window.MutationObserver(describeDays);
  dayObserver.observe(grid,{childList:true});
  let motion;
  const sync=()=>{
    if(dialog.hidden){
      motion?.cancel();
      if(dialog.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
      if(trigger.isConnected)trigger.focus({preventScroll:true});
      return;
    }
    if(dialog.open)return;
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    grid.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    if(reduced()||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!panel.animate)return;
    const from=trigger.getBoundingClientRect(),to=dialog.getBoundingClientRect();
    if(!from.width||!to.width||!to.height)return;
    motion=panel.animate([{transformOrigin:'0 0',transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transformOrigin:'0 0',transform:'none'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'});
  };
  const observer=new window.MutationObserver(sync);observer.observe(dialog,{attributes:true,attributeFilter:['hidden']});
  dialog.addEventListener('cancel',event=>{event.preventDefault();close.click();},{signal});
  signal.addEventListener('abort',()=>{observer.disconnect();dayObserver.disconnect();motion?.cancel();if(dialog.open&&typeof dialog.close==='function')dialog.close();},{once:true});
  if(source)consultationDate(signal,root,source);
}

// Project the existing product reference into the offline QA runtime. The snapshot
// contains holidays only; there is no supplier or operator availability calendar here.
export function consultationDate(env, root, source) {
  const trigger=root.querySelector('[data-action="choose-consult-date"]');
  if(!trigger)return;
  const dialog=root.querySelector('.consult-date-dialog'), grid=dialog.querySelector('.qa-calendar-grid'), title=dialog.querySelector('h2');
  dialog.dataset.r3Popup='';
  const holidays=new Map(source.records.map(row=>[row.date,row.name]));
  const clock=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
  const parts=Object.fromEntries(clock.formatToParts(new Date()).map(part=>[part.type,part.value]));
  const today=[parts.year,parts.month,parts.day].join('-');
  const key=(year,month,day)=>[year,String(month).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
  const initial=today.split('-').map(Number);
  let year=initial[0],month=initial[1],chosen='';
  function paint(shouldFocus=true){
    title.textContent=year+'년 '+month+'월';
    grid.replaceChildren();
    const first=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
    for(let i=0;i<first;i++)grid.append(document.createElement('span'));
    const last=new Date(Date.UTC(year,month,0)).getUTCDate();
    for(let day=1;day<=last;day++){
      const value=key(year,month,day),weekday=new Date(Date.UTC(year,month-1,day)).getUTCDay(),holiday=holidays.get(value);
      const b=document.createElement('button');b.type='button';b.textContent=day;b.dataset.day=value;
      b.disabled=value<today||!source.coverage.includes(year)||weekday===0||weekday===6||holidays.has(value);
      b.setAttribute('aria-label',value+(holiday?' '+holiday:''));b.setAttribute('aria-pressed',String(chosen===value));
      if(value===today)b.setAttribute('aria-current','date');
      if(holiday)b.title=holiday;
      grid.append(b);
    }
    dialog.querySelector('[data-action="previous-month"]').disabled=key(year,month,1)<=today.slice(0,7)+'-01';
    dialog.querySelector('[data-action="next-month"]').disabled=year>Math.max(...source.coverage)||year===Math.max(...source.coverage)&&month===12;
    const firstEnabled=grid.querySelector('button:not(:disabled)');if(shouldFocus)(firstEnabled||dialog.querySelector('[data-action="cancel-date"]')).focus();
  }
  const restored=new MutationObserver(()=>{if(!dialog.hidden&&!grid.childElementCount)paint(false);});
  restored.observe(dialog,{attributes:true,attributeFilter:['hidden']});
  env.addEventListener('abort',()=>restored.disconnect(),{once:true});
  function close(){dialog.hidden=true;trigger.setAttribute('aria-expanded','false');trigger.focus();}
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const a=b.dataset.action;
    if(a==='choose-consult-date'){dialog.hidden=false;trigger.setAttribute('aria-expanded','true');paint();}
    if(a==='previous-month'||a==='next-month'){
      const d=new Date(Date.UTC(year,month-1+(a==='previous-month'?-1:1),1));year=d.getUTCFullYear();month=d.getUTCMonth()+1;paint();
    }
    if(a==='cancel-date')close();
    if(b.dataset.day&&grid.contains(b)){chosen=b.dataset.day;trigger.querySelector('strong').textContent=chosen;close();}
  },{signal:env});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key==='Tab'){const bs=[...dialog.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&e.target===bs[0]){e.preventDefault();bs.at(-1).focus();}else if(!e.shiftKey&&e.target===bs.at(-1)){e.preventDefault();bs[0].focus();}}
    if(!e.target.dataset.day)return;
    const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};const step=steps[e.key];if(!step)return;
    e.preventDefault();const nodes=[...grid.querySelectorAll('button')];
    let i=nodes.indexOf(e.target)+step;
    while(i>=0&&i<nodes.length&&nodes[i].disabled)i+=step;
    nodes[i]?.focus();
  },{signal:env});
}
