// Both the live quote renderer and the saved-quote panel use this exact card.
// Pass ONLY values already projected for the current viewer. Neither a raw
// order nor a stored quote is fetched or serialized by this presentation.
export function mountIssuedPass(doc,ticket,{
  amounts=[],validity='',onClose,onSame,onConsult,expired=true,subject='',quantity='',site='',lines=[],actionLabel='동일한 견적 재검색'
}={}){
  const add=(parent,tag,name,copy)=>{
    const element=doc.createElement(tag);
    element.className='oq-'+name;
    if(copy!=null)element.textContent=String(copy);
    parent.append(element);
    return element;
  };
  const action=(parent,name,label,fn)=>{
    const button=add(parent,'button',name,label);
    button.type='button';button.onclick=fn;
    return button;
  };
  ticket.replaceChildren();
  ticket.classList.add('oq-previous-pass');
  const heading=add(ticket,'div','pass-head');
  add(heading,'strong','pass-brand','오더 패스');
  add(heading,'span','pass-status',expired?'만료':'유효');
  action(heading,'pass-close','',onClose).setAttribute('aria-label','닫기');
  const body=add(ticket,'div','pass-body');
  const front=add(body,'div','pass-face');
  ticket.dataset.side='front';
  const title=subject||site||lines[0]?.productName;
  const product=lines.length>1&&!subject&&!site?title+' 외 '+(lines.length-1)+'개':title;
  const headingText=[product,quantity].filter(Boolean).join(' · ');
  if(headingText)add(front,'strong','pass-product',headingText);
  const disclosed=amounts.filter(item=>item?.value!=null&&item.value!=='');
  if(disclosed.length){
    const pair=add(front,'div','pass-pair');
    for(const {label,value} of disclosed){
      const amount=add(pair,'div','pass-amount');
      add(amount,'span','pass-label',label);
      add(amount,'strong','pass-value',value+' 원');
    }
  }else if(!headingText){
    add(front,'strong','pass-product',expired?'만료된 견적':'저장한 견적');
  }
  if(validity)add(front,'p','dialog-copy',validity);
  // The expired view has no reverse side. Keep previously accessible
  // saved line items on its face, without adding any new disclosure.
  const back=expired?null:add(body,'div','pass-face');
  if(back||lines.length){
    const list=add(back||front,'div','pass-lines');
    add(list,'strong','pass-product',site||'견적 정보');
    for(const {productName,quantity:qty} of lines){
      add(list,'p','pass-line',[productName,qty].filter(Boolean).join(' · '));
    }
    if(!lines.length&&headingText)add(list,'p','pass-line',headingText);
    if(!lines.length&&validity)add(list,'p','pass-line',validity);
    if(!lines.length&&!headingText&&!validity)add(list,'p','pass-explain','앞면에서 견적을 확인할 수 있어요.');
  }
  const tools=add(ticket,'div','pass-controls');
  if(back){
    const flip=action(tools,'pass-flip','뒷면 보기',()=>turn(ticket.dataset.side!=='back'));
    const turn=reversed=>{
      ticket.dataset.side=reversed?'back':'front';
      flip.textContent=reversed?'앞면 보기':'뒷면 보기';
      for(const [face,hidden] of [[front,reversed],[back,!reversed]]){
        face.toggleAttribute('inert',hidden);
        face.setAttribute('aria-hidden',String(hidden));
      }
    };
    turn(false);
  }else if(typeof onConsult==='function'){
    action(tools,'pass-consult','상담 예약',onConsult);
  }
  if(typeof onSame==='function')action(tools,'pass-cta',actionLabel,onSame);
}

export const issuedPassCss=`
:is(#order-single,body[data-member-tools],#receipt) dialog.oq-dialog[data-kind=previous][open]{
  display:block;box-sizing:border-box;position:fixed;inset:0;margin:auto;border:0;
  width:min(348px,calc(100% - 32px));height:max-content;max-width:none;max-height:calc(100dvh - 36px);
  padding:0;background:transparent;border-radius:0;box-shadow:none;overflow:auto;
  color:#20272b;text-align:left;font-family:var(--font,Pretendard,sans-serif);
  filter:drop-shadow(0 14px 30px rgb(22 31 49 / 16%))
}
:is(#order-single,body[data-member-tools],#receipt) dialog.oq-dialog[data-kind=previous]::backdrop{background:rgb(22 31 49 / 38%);backdrop-filter:blur(7px)}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass{
  display:grid;isolation:isolate;grid-template-rows:auto auto 90px;transform:rotateY(0);
  border-radius:24px;background:white;overflow:hidden;text-align:left;letter-spacing:-.025em;
  mask:radial-gradient(circle 9px at 0 calc(100% - 90px),transparent 8px,#000 9px) left / 51% 100% no-repeat,
       radial-gradient(circle 9px at 100% calc(100% - 90px),transparent 8px,#000 9px) right / 51% 100% no-repeat
}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass :is(p,strong,span,div){box-sizing:border-box;line-height:1.45;margin:0}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button{
  font:600 14px/1.35 var(--font,Pretendard,sans-serif);cursor:pointer;
  padding:0 12px;border:0;height:46px;min-width:0;letter-spacing:-.025em;
  color:#34445b;background:#f1f3f6;border-radius:12px
}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-head{padding:9px 9px 9px 22px;min-height:62px;display:flex;align-items:center;gap:10px;background:#315de6;color:white}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-brand{font-size:17px;font-weight:750;display:flex;align-items:center;gap:8px}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-brand::before{content:'';background:#ff8200;box-shadow:11px 0 #ffa000,22px 0 #ffc700;border-radius:50%;margin-right:22px;width:16px;height:16px}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-status{display:inline-block;padding:2px 9px;background:rgb(255 255 255/.18);border-radius:30px;font-size:12px;font-weight:600}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button.oq-pass-close{color:white;background:none;margin-left:auto;padding:0;width:44px;height:44px;display:grid;place-items:center}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button.oq-pass-close::before{
  content:"";width:18px;height:18px;background:currentColor;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 18 18'%3E%3Cpath d='m1.25 1.25 15.5 15.5m0-15.5-15.5 15.5' stroke='black' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") center/contain no-repeat
}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-body{position:relative;display:grid;min-width:0}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-face{
  display:grid;align-content:safe center;gap:18px;grid-area:1/1;min-width:0;padding:24px 22px;
  overflow-wrap:anywhere;background:white;
  min-height:194px;max-height:min(340px,50dvh);overflow:auto;
  overscroll-behavior:contain
}
/* Turn the entire ticket. At its edge, swap the two faces and reverse
   the shared header and actions so labels read forward on both sides. */
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass[data-side=back]{transform:rotateY(180deg)}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass[data-side=back]>*{transform:scaleX(-1)}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-face:nth-child(2){align-content:start}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-face[aria-hidden=true]{visibility:hidden}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass:has(.oq-pass-controls:empty){grid-template-rows:auto auto 0;mask:none}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-controls:empty{display:none}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-product{font-size:16px;color:#20272b;display:block}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-pair{display:grid;gap:10px;min-width:0}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-amount{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;text-align:left}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-label{font-size:14px;color:#535f70}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-value{font-size:19px;font-weight:700;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-amount:last-child .oq-pass-value{color:#315de6}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass :is(.oq-dialog-copy,.oq-pass-explain){padding:12px 14px;color:#535f70;background:#f4f6fa;border-radius:12px;font-size:13px;white-space:pre-line;word-break:keep-all}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-lines{display:grid;gap:12px}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-line{color:#34445b;font-size:14px;white-space:pre-line}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-controls{display:flex;align-items:center;gap:8px;padding:0 6px;margin:0 16px;border-top:1px dashed #c7d1df}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-controls button{flex:1;white-space:nowrap;padding:0 8px}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-controls .oq-pass-cta{flex:1.28}
:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button.oq-pass-cta{background:#315de6;color:white}
@media(hover:hover){
  :is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button.oq-pass-close:hover{background:rgb(255 255 255/.12)}
  :is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass :is(.oq-pass-flip,.oq-pass-consult):hover{background:#e7ecf3}
  :is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button.oq-pass-cta:hover{background:#214cd2}
}
@media(prefers-reduced-motion:no-preference){
  html:not([data-review-reduced]) :is(#order-single,body[data-member-tools],#receipt) dialog.oq-dialog[data-kind=previous][open]{animation:oq-pass-enter .38s cubic-bezier(.2,.72,.25,1) backwards}
  html:not([data-review-reduced]) :is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass{transition:transform .48s ease-in-out}
  html:not([data-review-reduced]) :is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass>*{transition:transform 0s .24s}
  html:not([data-review-reduced]) :is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass .oq-pass-face{transition:visibility 0s .24s}
}
@keyframes oq-pass-enter{from{translate:0 52vh;opacity:0}to{translate:0 0;opacity:1}}
@media(forced-colors:active){:is(#order-single,body[data-member-tools],#receipt) .oq-previous-pass button:focus-visible{outline:2px solid Highlight;outline-offset:-4px}}
`;
