const recurring=[['WEEK','1주 단위'],['FORTNIGHT','2주 단위'],['MONTH','월 단위']];
export const calculatorPeriods={
  choices:{FLEX:[['DAILY','매일'],['TWO_THREE_DAYS','2 ~ 3일'],...recurring],FIXED:recurring},
  defaults:{FLEX:'DAILY',FIXED:'WEEK',ONCE:''}
};

// Simple quotes own one method and at most one matching cadence. The two
// wheels only project that quote; no secondary draft or input mode is kept.
export function bindCalculatorPeriod(methodHost,periodHost,kinds,commit,{choices,defaults}=calculatorPeriods){
  const doc=methodHost.ownerDocument,win=doc.defaultView;
  let method='',basis='',disposed=false;
  const methods=column(methodHost,'주문 방식','simpleKind','주문 유형을 선택해주세요',next=>{
    // Without a default, preserve the buyer's manual FLEX choice across methods.
    const fallback=defaults?.[next];
    const keep=fallback===undefined||choices[next]?.some(([id])=>id===basis);
    commit(next,keep?basis:fallback);
  });
  const periods=column(periodHost,'주문 주기','simpleBasis',defaults?'':'주기 선택',next=>commit(method,next));
  methods.setOptions(Object.entries(kinds));

  function column(host,label,field,prompt,change){
    const element=className=>{
      const el=doc.createElement('div');el.className=className;return el;
    };
    const track=element('period-track'),list=element('period-wheel'),empty=element('period-placeholder');
    list.tabIndex=0;
    list.setAttribute('role','listbox');
    list.setAttribute('aria-label',label);
    list.setAttribute('aria-orientation','vertical');
    list.setAttribute('aria-describedby','err-q4');
    empty.setAttribute('aria-hidden','true');
    track.append(list);host.replaceChildren(track);
    let items=[],selected=-1,timer=0,drag=null,programmatic=null,lastSmallWheel=-Infinity;

    const rowHeight=()=>list.clientHeight/3;
    function cancel(){
      win.clearTimeout(timer);
      programmatic=null;
      if(drag?.moved&&list.hasPointerCapture?.(drag.id))list.releasePointerCapture(drag.id);
      drag=null;delete list.dataset.dragging;
    }
    function center(animate=false){
      win.clearTimeout(timer);
      const height=rowHeight();
      if(!height||drag)return;
      const top=Math.max(selected,0)*height;
      if(animate&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches&&Math.abs(list.scrollTop-top)>1){
        programmatic=top;
        list.scrollTo({top,behavior:'smooth'});
      }else{
        programmatic=null;
        list.scrollTop=top;
      }
    }
    function mark(index,animate){
      const wasEmpty=selected<0;
      selected=index;empty.hidden=index>=0;
      items.forEach((item,i)=>item.setAttribute('aria-selected',String(i===index)));
      if(index<0)list.removeAttribute('aria-activedescendant');
      else list.setAttribute('aria-activedescendant',items[index].id);
      center(animate&&!wasEmpty);
    }
    function choose(index,animate=true){
      if(disposed||!items[index])return;
      const changed=index!==selected;
      mark(index,animate);
      if(changed)change(items[index].dataset[field]);
    }
    const nearest=()=>Math.round(list.scrollTop/rowHeight())-(selected<0?1:0);
    function settle(){
      win.clearTimeout(timer);
      if(disposed||drag||!rowHeight()||!items.length||programmatic!==null)return;
      const index=Math.min(items.length-1,nearest());
      if(Number.isInteger(index)&&index>=0&&index!==selected)choose(index,false);
      else center();
    }
    list.onscroll=()=>{
      win.clearTimeout(timer);
      if(drag||disposed)return;
      if(programmatic!==null){
        if(Math.abs(list.scrollTop-programmatic)<=1)programmatic=null;
        else timer=win.setTimeout(()=>center(),180);
        return;
      }
      timer=win.setTimeout(settle,115);
    };
    list.onscrollend=settle;
    list.onkeydown=event=>{
      if(!items.length||event.ctrlKey||event.altKey||event.metaKey)return;
      if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
        const other=field==='simpleKind'?periods:methods;
        if((event.key==='ArrowRight')===(field==='simpleKind')&&other.list.tabIndex===0){
          event.preventDefault();other.list.focus({preventScroll:true});
        }
        return;
      }
      const last=items.length-1;
      const index={Home:0,End:last,ArrowUp:Math.max(0,selected-1),ArrowDown:Math.min(last,selected+1),
        Enter:Math.max(0,selected),' ':Math.max(0,selected)}[event.key];
      if(Number.isInteger(index)){event.preventDefault();choose(index);}
    };
    // Mouse wheels change a focused column only. Leave native touch inertia intact.
    list.onpointerenter=event=>list.toggleAttribute('data-mouse',event.pointerType==='mouse');
    list.onwheel=event=>{
      if(!items.length||event.ctrlKey||!event.cancelable)return;
      if(doc.activeElement!==list){
        // A trackpad can deliver its first wheel event before pointerenter.
        if(!list.hasAttribute('data-mouse'))event.preventDefault();
        return;
      }
      event.preventDefault();
      if(event.shiftKey||event.altKey||event.metaKey||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
      // Trackpad micro-deltas must not race through all rows.
      if(event.deltaMode===0&&Math.abs(event.deltaY)<32){
        if(event.timeStamp-lastSmallWheel<90)return;
        lastSmallWheel=event.timeStamp;
      }
      choose(Math.max(0,Math.min(items.length-1,selected+Math.sign(event.deltaY))));
    };
    list.onclick=event=>{
      const index=items.indexOf(event.target.closest('[role=option]'));
      if(index<0)return;
      list.focus({preventScroll:true});choose(index);
    };
    // Native touch scrolling keeps kinetic scrolling and the browser's snap.
    // Desktop mouse pointers can drag the same track without selecting text.
    list.onpointerdown=event=>{
      if(!items.length||event.isPrimary===false||event.button!==0)return;
      cancel();
      // Cancel any smooth movement at its painted position before a new drag.
      list.scrollTo({top:list.scrollTop,behavior:'instant'});
      if(event.pointerType==='mouse')drag={id:event.pointerId,y:event.clientY,top:list.scrollTop,moved:false};
    };
    list.onpointermove=event=>{
      if(!drag||drag.id!==event.pointerId||!event.buttons)return;
      const offset=drag.y-event.clientY;
      if(!drag.moved){
        if(Math.abs(offset)<4)return;
        drag.moved=true;list.dataset.dragging='true';list.setPointerCapture(event.pointerId);
      }
      list.scrollTop=drag.top+offset;
    };
    list.onpointerup=list.onpointercancel=list.onlostpointercapture=event=>{
      if(!drag||drag.id!==event.pointerId)return;
      const moved=drag.moved,index=nearest();
      drag=null;delete list.dataset.dragging;
      if(!moved)return;
      if(event.type==='pointerup'&&index>=0)choose(index);else center();
    };
    const resize=new win.ResizeObserver(()=>center());
    resize.observe(list);
    return {
      list,empty,
      setOptions(rows,accessibleName=label,placeholder=prompt){
        cancel();lastSmallWheel=-Infinity;
        list.removeAttribute('aria-invalid');
        list.setAttribute('aria-label',accessibleName);
        list.tabIndex=rows.length?0:-1;
        list.setAttribute('aria-disabled',String(!rows.length));
        empty.textContent=placeholder;
        items=rows.map(([id,text])=>{
          const item=element('period-option');
          item.id=host.id+'-'+id;item.dataset[field]=id;
          item.setAttribute('role','option');
          // Keep the entire row tappable, even as its label rolls into view.
          const caption=doc.createElement('span');caption.textContent=text;item.append(caption);
          return item;
        });
        list.replaceChildren(empty,...items);mark(-1,false);
      },
      sync(value){
        const index=items.findIndex(item=>item.dataset[field]===value);
        if(index>=0)list.removeAttribute('aria-invalid');
        if(index!==selected){cancel();mark(index,false);}
      },
      destroy(){cancel();resize.disconnect();}
    };
  }
  function paint(next,kind){
    if(disposed)return;
    if(kind!==method||!periods.list.childElementCount){
      const rows=choices[kind];
      if(kind==='FIXED'&&!rows?.length)periods.empty.id='simple-consult-fixed';
      else periods.empty.removeAttribute('id');
      if(rows?.length)periods.setOptions(rows,kinds[kind]+' 주기');
      else{
        const inactive=kind==='FIXED'?'협의':kind==='ONCE'?'주기 없음':'';
        periods.setOptions([],'주문 주기 · '+(inactive||'방식 먼저 선택'),defaults||kind==='ONCE'?'':inactive);
      }
    }
    method=kind;basis=next;
    methods.sync(kind);periods.sync(next);
  }
  // A turn to landscape can move the active delivery field below the viewport.
  const orientation=win.matchMedia('(orientation: landscape)');
  const revealActive=()=>win.requestAnimationFrame(()=>{
    const field=doc.activeElement;
    if(disposed||!field?.matches('input,[role=listbox]')||!methodHost.closest('#section-q4')?.contains(field))return;
    const box=field.getBoundingClientRect();
    if(box.top<0||box.bottom>win.innerHeight)field.scrollIntoView({block:'center',behavior:'instant'});
  });
  orientation.addEventListener('change',revealActive);
  paint.destroy=()=>{disposed=true;orientation.removeEventListener('change',revealActive);methods.destroy();periods.destroy();};
  return paint;
}
