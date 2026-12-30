export const choiceCheck = '<svg viewBox="0 0 16 16" focusable="false"><path d="M3 8l3.2 3.3L13 4.5" pathLength="1"></path></svg>';

// Keep the native parser and caret behavior when the whole phone field is clicked.
export function focusQuotePhoneField(event){
  const shell=event.target.closest?.('#site-editor .ui-phone-shell');
  if(!shell||event.target.matches('input'))return;
  const parts=[...shell.querySelectorAll('input:not([hidden]):not(:disabled)')];
  if(!parts.length)return;
  const x=event.clientX;
  const target=parts.find(input=>x<=input.getBoundingClientRect().right)||parts[parts.length-1];
  const edge=x<target.getBoundingClientRect().left?0:target.value.length;
  target.focus({preventScroll:true});
  target.setSelectionRange(edge,edge);
}

// A direct link lands on the active accordion. It is not a keyboard
// selection. A later Tab or a keyboard activation keeps browser focus.
export function focusQuoteStage(target){
 const doc=target.ownerDocument;
 const initial=doc.activeElement===doc.body&&!doc.defaultView.matchMedia('(forced-colors: active)').matches;
 target.focus(initial?{preventScroll:true,focusVisible:false}:{preventScroll:true});
}

export function simpleSkuAction(textAction,id,label){
 return '<span class="code1-text-actions">'+textAction('수정','edit',id,false,label)+'</span>';
}

// A quantity of one does not establish an order frequency. Use only
// confirmed delivery choices for this particular product.
export function paintOneTimeOrders(rows,allocations){
 for(const row of rows){
  const linked=allocations.filter(item=>String(item.lineId)===row.dataset.lineId);
  const once=linked.length>0&&linked.every(item=>item.mode==='ONCE'&&item.modeExplicit);
  const label=row.querySelector('[data-q2-once]');
  if(once&&!label){
   const badge=row.ownerDocument.createElement('span');
   badge.dataset.q2Once='';badge.textContent='1회 주문';
   row.querySelector('legend')?.append(badge);
  }else if(!once)label?.remove();
 }
}

// The editor rebuilds its address text on open and after an explicit
// selection. A historical street string alone is not a selected address.
export function showAddressReselection(trigger,issue,road=''){
 const map=trigger.parentElement?.querySelector('#q3-view-map');
 if(map){
  const street=typeof road==='string'?road.trim():'',view=trigger.ownerDocument.defaultView;
  const blocked=!view||view.origin==='null';
  // Only a road goes to the map. An isolated document cannot open an external page.
  map.hidden=!street;
  if(street&&blocked){
   // The isolated preview keeps the same tab order without an outbound link.
   map.removeAttribute('href');
   map.setAttribute('role','link');
   map.setAttribute('aria-disabled','true');
   map.tabIndex=0;
  }else{
   map.removeAttribute('role');
   map.removeAttribute('aria-disabled');
   map.removeAttribute('tabindex');
   if(street)map.href='https://map.kakao.com/link/search/'+encodeURIComponent(street);
   else map.removeAttribute('href');
  }
 }
 const previous=trigger.nextElementSibling;
 if(previous?.hasAttribute('data-order-error-note')){
  previous.remove();
  trigger.removeAttribute('data-order-invalid');
  trigger.removeAttribute('aria-invalid');
  trigger.removeAttribute('aria-describedby');
 }
 trigger.removeAttribute('aria-description');
 if(issue?.code!=='ADDRESS_SELECTION_REQUIRED')return;
 const hint=trigger.ownerDocument.createElement('span');
 hint.dataset.addressReselect='';hint.textContent=issue.message;
 trigger.querySelector('.ui-location-lines')?.append(hint);
 trigger.setAttribute('aria-description',issue.message);
}

export function siteHeading(name, itemCount, esc) {
  const count = itemCount ? '<span class="q3-item-count">' + itemCount + '개 품목</span>' : '';
  return '<span class="q3-site-name">' + esc(name) + '</span>' + count;
}

// Formatting only. The form owns allocation ids, quantity validation and saving.
const configured = row => row.modeExplicit || row.q4Review?.version === '0460';
export function deliveryActions(key, rows, esc, icons) {
  const label = rows.some(configured) ? '수정하기' : '설정하기';
  const edit = rows.length
    ? '<button type="button" class="q4-item-edit" data-q4-edit-line="' + esc(key) + '" data-edit-allocation="' + esc(rows[0].id) + '">' + label + '</button>'
    : '';
  return '<div class="q4-item-controls">' + edit +
    '<button type="button" class="q4-body-assignment-action' + (rows.length ? '' : ' ui-copy-action--primary') +
    '" data-q4-select-sites="' + esc(key) + '">' +
    (rows.length ? '납품 사업장 변경' : icons.svg('link') + '<span>납품 사업장 선택</span>') + '</button></div>';
}

export function deliverySubtitle(rows) {
  const selected = rows.filter(configured);
  const modes = new Set(selected.map(row => row.mode));
  const complete = rows.length && rows.length === selected.length;
  const name = {FLEX:'소진 시 주문', FIXED:'정기 주문', ONCE:'1회 주문'};
  const method = !selected.length ? '주문 방식 미설정' : !complete ? '일부 미설정'
    : modes.size > 1 ? '혼합 주문' : name[selected[0].mode] || '주문 방식 미설정';
  return '<span class="q4-body-subtitle"><span class="q4-summary-tag">' +
    new Set(rows.map(row => row.locationId)).size + '개 사업장</span>' +
    '<span class="q4-summary-tag" data-kind="method"' + (complete ? '' : ' data-unset') + '>' + method + '</span></span>';
}

// Values are escaped by the existing quantity and cadence formatters.
// An absent monthly key is deliberate for a single delivery.
export function deliverySummary(methodLabel, fields) {
  const unset = label => '<span class="q4-summary-tag" data-unset>' + label + ' : 미설정</span>';
  const method = '<span class="q4-body-site-detail" data-q4-summary-fields="mode repeat">' +
    (methodLabel ? '<span class="q4-summary-tag" data-kind="method">' + methodLabel + '</span>' : unset('주문 방식')) + '</span>';
  function line(complete) {
    const mode = complete === Boolean(methodLabel) ? method : '';
    const keys = [], badges = [];
    function quantity(value, key, label) {
      if (Boolean(value) !== complete) return;
      keys.push(key);
      badges.push(value || unset(label));
    }
    if ('monthly' in fields) quantity(fields.monthly, 'monthly', '월 수량');
    quantity(fields.perDelivery, 'qty min max', '회당 수량');
    if (!mode && !badges.length) return '';
    const tags = badges.length ? '<span class="allocation-quantity q4-body-site-detail" data-q4-summary-fields="' +
      keys.join(' ') + '">' + badges.join('') + '</span>' : '';
    return '<span class="q4-summary-line">' + mode + tags + '</span>';
  }
  return '<div class="q4-summary-lines">' + line(true) + line(false) + '</div>';
}

// The weekdays are alternatives in one group. Clearing the error also
// clears its individual button colors and stops the group motion.
export function paintClosure(days,bad,note){
 const field=days.closest('.qa-closure-field');
 const newlyInvalid=bad&&field.dataset.error==='false';
 field.dataset.error=String(bad);
 for(const button of days.querySelectorAll('[data-day]'))button.setAttribute('aria-invalid',String(bad));
 note.classList.remove('ui-feedback-sr');
 note.textContent=bad?'매장 정기 휴무일을 선택해 주세요.':'';
 note.hidden=!bad;
 if(!bad)field.classList.remove('qa-shake');
 else if(newlyInvalid)shakeClosure(field);
}
export function shakeClosure(field){
 if(!field||field.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 field.classList.remove('qa-shake');void field.offsetWidth;field.classList.add('qa-shake');
 field.addEventListener('animationend',()=>field.classList.remove('qa-shake'),{once:true});
}

export function setDeliveryTitle(title, line, pack) {
  const spec = [line.housing + '번', line.size, pack + '구'];
  title.replaceChildren(...spec.flatMap((value, index) => {
    const tag = title.ownerDocument.createElement('span');
    tag.className = 'q4-spec-badge';
    tag.textContent = value;
    return index ? [' ',tag] : [tag];
  }));
}

// A known product needs its current unit price before comparison or
// manual saving. The optional budget belongs only to an unknown product.
export function missingCurrentPrice(simple,line,quantityReady,blockers){
 return !simple.specUnknown && (quantityReady || !!line && !/^[1-9]\d{0,11}$/.test(String(line.price))) &&
  blockers.includes('CURRENT_PRICE_OR_PACKAGE_REQUIRED');
}

// Let the browser pan first. Only recover a still-covered member price field.
export function bindSimplePriceViewport(lines, view) {
  const vp = view.visualViewport;
  if (!vp || !view.matchMedia('(any-pointer:coarse)').matches) return;
  let field, width, height, timer;
  function stop() { view.clearTimeout(timer); field = null; }
  lines.addEventListener('focusin', ({target}) => {
    if (!target.matches('[data-member-tools] input[data-line-price]') || vp.scale !== 1) return;
    field = target; width = vp.width; height = vp.height;
  });
  lines.addEventListener('focusout', stop);
  for (const event of ['pointerdown', 'touchmove', 'wheel', 'pagehide'])
    view.addEventListener(event, stop, {capture:true, passive:true});
  vp.addEventListener('resize', () => {
    if (!field) return;
    view.clearTimeout(timer);
    if (vp.scale !== 1 || vp.width !== width || vp.height >= height) return stop();
    timer = view.setTimeout(() => {
      if (!field?.isConnected || field.ownerDocument.activeElement !== field || !field.getClientRects().length) return;
      const bar = field.closest('#page-form.active')?.querySelector(':scope > .form-primary-actions');
      if (!bar || view.getComputedStyle(bar).position !== 'fixed') return;
      const box = field.getBoundingClientRect();
      const floor = Math.min(vp.offsetTop + vp.height, bar.getBoundingClientRect().top);
      if (box.top < vp.offsetTop || box.bottom <= floor || floor - vp.offsetTop < box.height + 4) return;
      stop();
      view.scrollBy({top:Math.ceil(box.bottom - floor + 4), behavior:'instant'});
    }, 150);
  });
}

// Paint only the finite public descriptors produced by the server. No price,
// business name or formatted price string enters SVG, even with all CSS disabled.
export function quoteLockMarkup(audience, preview = null) {
  const guest = audience === 'guest';
  // Same 53px columns (85px center gap), 10px corners, 11px label gap and
  // 237px maximum height as .oq-plot. Only the public band sets the gap.
  const gap = preview?.band === 'wide' ? 111 : preview?.band === 'medium' ? 61 : 0;
  const direction = gap && ['lower', 'higher'].includes(preview.direction) ? preview.direction : null;
  const showSaving = direction === 'lower';
  const prefix = guest ? '회원가입 및 사업장 인증 후' : '사업장 인증 후';
  const copy = showSaving ? '절감되는 금액을 확인해 보세요' : '납품가를 확인해 보세요';
  const offerTops = {'offer-low':183,'offer-mid':133,'offer-high':72};
  const offerOnly = Object.hasOwn(offerTops,preview?.band);
  const neutral = preview?.band !== 'near' && !direction;
  const tops = neutral ? [102,102] : [72+(direction==='higher'?gap:0),72+(showSaving?gap:0)];
  if(offerOnly)tops[1]=offerTops[preview.band];
  const blue='#315de6',gray='#dadada',ink='#535f70',leftWins=direction==='higher';
  const bar = (x,y,color) => `<path d="M${x} 309V${y+10}q0-10 10-10h33q10 0 10 10V309Z" fill="${color}"/>`;
  // Outlines of the chart's public labels in the bundled Pretendard font
  // at 13px / weight 400 / -.035em. The price row uses a constant-width
  // skeleton with grouping marks and the public unit, never value glyphs.
  // Solid runs cannot read as a zero price even without browser filters.
  const titles={
    current:'M39 -7H35V-41H39ZM37 -26H27V-29H37ZM37 -16H27V-20H37ZM27 -32H2V-35H27ZM25 -21Q25 -19 24 -17Q22 -15 20 -14Q18 -12 15 -12Q12 -12 9 -14Q7 -15 6 -17Q5 -19 5 -21Q5 -24 6 -26Q7 -28 9 -29Q12 -30 15 -30Q18 -30 20 -29Q22 -28 24 -26Q25 -24 25 -21ZM8 -21Q8 -20 9 -18Q10 -17 11 -16Q13 -16 15 -16Q17 -16 18 -16Q20 -17 20 -18Q21 -20 21 -21Q21 -23 20 -24Q20 -25 18 -26Q17 -27 15 -27Q13 -27 11 -26Q10 -25 9 -24Q8 -23 8 -21ZM17 -33H13V-41H17ZM40 3H10V0H40ZM14 1H10V-10H14ZM84 4H80V-41H84ZM81 -19H73V-23H81ZM74 2H70V-40H74ZM47 -5 44 -8Q48 -10 50 -13Q52 -16 53 -20Q54 -24 54 -29V-34H58V-29Q58 -23 56 -19Q55 -14 53 -11Q50 -7 47 -5ZM68 -10 66 -7Q62 -9 60 -12Q58 -15 56 -19Q55 -24 55 -29V-34H58V-29Q58 -25 59 -21Q61 -17 63 -14Q65 -11 68 -10ZM67 -32H46V-36H67ZM135 -17H131V-41H135ZM141 -28H134V-31H141ZM105 -21H101V-39H105ZM126 -25 126 -22Q121 -21 116 -20Q111 -20 105 -20H101V-23H105Q111 -23 116 -23Q121 -24 126 -25ZM110 -9H131V-15H135V4H106V-15H110ZM131 0V-6H110V0ZM165 -9H161V-17H165ZM184 -16H142V-19H184ZM180 -36H146V-40H180ZM179 -23H146V-27H179ZM157 -24H153V-38H157ZM173 -24H169V-38H173ZM179 4H147V-11H179ZM151 0H175V-7H151ZM220 4H217V-41H220ZM228 -19H219V-23H228ZM188 -4 186 -8Q192 -11 196 -15Q201 -19 203 -24Q205 -30 205 -35V-36H209Q209 -30 207 -24Q204 -18 200 -13Q195 -8 188 -4ZM207 -33H188V-36H207Z',
    lowest:'M19 -7H15V-17H19ZM5 -16 3 -19Q7 -20 9 -22Q12 -24 13 -26Q15 -29 15 -32V-33H18V-32Q18 -28 17 -25Q15 -22 12 -19Q9 -17 5 -16ZM31 -19 29 -16Q25 -17 22 -20Q19 -22 17 -25Q16 -28 16 -32V-33H19V-32Q19 -29 20 -27Q22 -24 25 -22Q27 -20 31 -19ZM30 -32H5V-35H30ZM19 -34H15V-41H19ZM39 4H35V-41H39ZM32 -10 32 -7Q27 -6 22 -6Q17 -5 13 -5Q8 -5 3 -5L2 -9Q8 -9 13 -9Q17 -9 22 -9Q27 -9 32 -10ZM82 4H78V-41H82ZM80 -21H68V-25H80ZM47 -5 45 -8Q48 -10 51 -13Q53 -16 55 -20Q57 -24 57 -28V-35H60V-28Q60 -23 58 -18Q56 -14 53 -10Q51 -7 47 -5ZM73 -9 70 -6Q67 -8 64 -11Q61 -14 59 -19Q57 -23 57 -28V-35H61V-28Q61 -24 62 -20Q64 -16 67 -13Q69 -10 73 -9ZM71 -33H46V-36H71ZM123 4H119V-41H123ZM130 -19H122V-23H130ZM91 -4 88 -8Q95 -11 99 -15Q103 -19 105 -24Q107 -30 107 -35V-36H111Q111 -30 109 -24Q107 -18 102 -13Q98 -8 91 -4ZM109 -33H90V-36H109Z',
    found:'M4 -15 2 -18Q8 -20 12 -22Q16 -25 19 -29Q21 -32 21 -36V-38H25Q25 -32 23 -28Q20 -23 15 -20Q11 -17 4 -15ZM24 -35H5V-38H24ZM39 -15H35V-41H39ZM36 -26H25V-29H36ZM39 4H10V-13H39ZM14 0H35V-10H14ZM47 -15 45 -18Q48 -20 50 -22Q52 -24 53 -27Q55 -30 55 -32V-38H58V-32Q58 -29 57 -25Q55 -22 53 -19Q50 -17 47 -15ZM68 -20 66 -17Q62 -18 60 -20Q58 -23 56 -26Q55 -29 55 -32V-38H58V-32Q58 -30 60 -27Q61 -25 63 -23Q65 -21 68 -20ZM83 -14H79V-41H83ZM81 -26H72V-29H81ZM73 -14H70V-40H73ZM83 4H79V-8H53V-11H83ZM114 -23H92V-26H114ZM105 -15H101V-24H105ZM114 -35H96V-25H92V-38H114ZM125 -7H121V-41H125ZM127 3H96V0H127ZM100 1H96V-10H100ZM118 -18 118 -15Q111 -14 104 -13Q96 -13 89 -13L88 -16Q97 -16 104 -17Q111 -17 118 -18ZM177 4H173V-41H177ZM185 -19H176V-23H185ZM145 -4 143 -8Q149 -11 153 -15Q158 -19 160 -24Q162 -30 162 -35V-36H166Q166 -30 164 -24Q161 -18 157 -13Q152 -8 145 -4ZM164 -33H145V-36H164ZM188 -15 186 -18Q192 -20 196 -22Q201 -25 203 -28Q205 -32 205 -36V-38H209Q209 -32 207 -28Q204 -23 199 -20Q195 -17 188 -15ZM208 -35H189V-38H208ZM223 4H219V-9H193V-12H223ZM223 -14H219V-41H223ZM220 -30H207V-33H220ZM219 -20H207V-23H219Z',
    offer:'M40 4H37V-41H40ZM29 -21H20V-25H29ZM31 2H28V-40H31ZM4 -5 1 -8Q4 -10 7 -13Q9 -16 10 -20Q11 -24 11 -28V-34H14V-28Q14 -23 13 -19Q12 -14 9 -11Q7 -7 4 -5ZM25 -9 22 -6Q19 -8 17 -11Q15 -15 13 -19Q12 -23 12 -28V-34H15V-28Q15 -24 16 -20Q17 -17 20 -14Q22 -11 25 -9ZM23 -32H3V-36H23ZM80 -8H76V-41H80ZM87 -24H79V-27H87ZM82 3H52V0H82ZM56 1H52V-11H56ZM70 -27Q70 -24 68 -21Q66 -18 64 -17Q61 -16 58 -16Q54 -16 52 -17Q49 -18 47 -21Q46 -24 46 -27Q46 -30 47 -32Q49 -35 52 -36Q54 -38 58 -38Q61 -38 64 -36Q66 -35 68 -32Q70 -30 70 -27ZM50 -27Q50 -25 51 -23Q52 -21 54 -20Q55 -19 58 -19Q60 -19 62 -20Q64 -21 65 -23Q66 -25 66 -27Q66 -29 65 -31Q64 -32 62 -33Q60 -34 58 -34Q55 -34 54 -33Q52 -32 51 -31Q50 -29 50 -27ZM135 -17H131V-41H135ZM141 -28H134V-31H141ZM105 -21H101V-39H105ZM126 -25 126 -22Q121 -21 116 -20Q111 -20 105 -20H101V-23H105Q111 -23 116 -23Q121 -24 126 -25ZM110 -9H131V-15H135V4H106V-15H110ZM131 0V-6H110V0ZM165 -9H161V-17H165ZM184 -16H142V-19H184ZM180 -36H146V-40H180ZM179 -23H146V-27H179ZM157 -24H153V-38H157ZM173 -24H169V-38H173ZM179 4H147V-11H179ZM151 0H175V-7H151ZM220 4H217V-41H220ZM228 -19H219V-23H228ZM188 -4 186 -8Q192 -11 196 -15Q201 -19 203 -24Q205 -30 205 -35V-36H209Q209 -30 207 -24Q204 -18 200 -13Q195 -8 188 -4ZM207 -33H188V-36H207Z'
  };
  const unit='M15 -6H10V-14H15ZM31 -5H26V-32H31ZM32 3H5V-1H32ZM10 0H5V-8H10ZM24 -17 24 -14Q19 -13 13 -13Q8 -12 2 -12L1 -16Q8 -16 14 -16Q19 -17 24 -17ZM27 -8H19V-11H27ZM21 -24Q21 -22 20 -21Q19 -20 17 -19Q15 -18 12 -18Q10 -18 8 -19Q6 -20 5 -21Q4 -22 4 -24Q4 -26 5 -28Q6 -29 8 -30Q10 -31 12 -31Q15 -31 17 -30Q19 -29 20 -28Q21 -26 21 -24ZM8 -24Q8 -24 9 -23Q9 -22 10 -22Q11 -22 12 -22Q14 -22 15 -22Q16 -22 16 -23Q17 -24 17 -24Q17 -25 16 -26Q16 -26 15 -27Q14 -27 12 -27Q11 -27 10 -27Q9 -26 9 -26Q8 -25 8 -24Z';
  const label=(x,y,key,color,right=false)=>{
    const titleX=right?-57:0,amountX=right?-103:0;
    const stencil=[[0,17],[23,27],[56,27]].map(([x,width])=>`<rect x="${x}" y="-12" width="${width}" height="10" rx="3"/>`).join('');
    return `<g fill="${color}" transform="translate(${x} ${y})">
      <path transform="translate(${titleX} -39) scale(.25)" d="${titles[key]}"/>
      <g transform="translate(${amountX} -15)">${stencil}<path d="M18 -3h3l-2 5h-2zM51 -3h3l-2 5h-2z"/><path transform="translate(89 -1) scale(.25)" d="${unit}"/></g>
    </g>`;
  };
  const x=offerOnly?137:180;
  return `<article class="oq-lock" data-order-result data-state="${guest ? 'guest' : 'unverified'}">
    <header class="oq-lock-heading"><h2>${showSaving ? '최저가를 찾았어요!' : '납품가 비교 결과'}</h2><p>${prefix}<br>${copy}</p></header>
    <div class="oq-lock-veil" aria-hidden="true"><svg class="oq-lock-graph" aria-hidden="true" focusable="false" viewBox="0 0 327 309" preserveAspectRatio="none" fill="none">
      ${offerOnly?'':label(148,tops[0],'current',leftWins?blue:ink,true)}
      ${label(x,tops[1],offerOnly?'offer':showSaving?'lowest':'found',leftWins?ink:blue)}
      ${offerOnly?'':bar(95,tops[0],leftWins?blue:gray)}${bar(x,tops[1],leftWins?gray:blue)}
    </svg></div>
    <div class="oq-lock-gate"><span class="oq-lock-symbol" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" focusable="false">
      <path d="M10.6667 13.3332V7.99984C10.6667 6.58535 11.2286 5.2288 12.2288 4.2286C13.229 3.22841 14.5855 2.6665 16 2.6665C17.4145 2.6665 18.771 3.22841 19.7712 4.2286C20.7714 5.2288 21.3333 6.58535 21.3333 7.99984V13.3332M8 13.3332H24V27.9998H8V13.3332Z" stroke="white" stroke-width="2.26667" stroke-linecap="round" stroke-linejoin="round"/>
    </svg></span><button type="button" class="oq-lock-primary" data-action="${guest ? 'signup' : 'verify'}">${guest ? '사업장 회원가입' : '사업장 인증하기'}</button></div>
    <button type="button" class="oq-lock-consult" data-action="consult">상담 예약</button>
  </article>`;
}

// The application shell owns the 78px application header. Keep the graph, icon and
// actions anchored inside its remaining viewport at every screen size.
// WebKit can report a blur on individual SVG paths but still paint them
// sharply. Composite the entire chart in its own HTML layer behind the gate.
export const quoteLockCss = `
[data-order-result].oq-lock{box-sizing:border-box;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(200px,1fr) auto;position:relative;margin:0 auto;padding:clamp(20px,calc(8.27svh - 6px),70px) 0 30px;width:100%;max-width:590px;height:clamp(462px,calc(100svh - 78px),842px);background:#fff;color:#20272b;text-align:center;font-family:var(--font,Pretendard,sans-serif)}
.oq-lock .oq-lock-heading{position:static;background:none;padding:0;margin:0 24px;color:#20272b;text-align:center}
.oq-lock .oq-lock-heading h2{font:700 26px/35.5px var(--font,Pretendard,sans-serif);letter-spacing:-.045em;margin:0}
.oq-lock .oq-lock-heading p{font:400 14px/22.5px var(--font,Pretendard,sans-serif);letter-spacing:-.025em;color:#545e6c;margin:12px 0 0}
.oq-lock .oq-lock-veil,.oq-lock .oq-lock-gate{grid-area:2 / 1;place-self:center}
.oq-lock .oq-lock-veil{width:min(327px,100%);height:min(309px,calc(100% - 48px));pointer-events:none;filter:blur(5px);opacity:.65}
.oq-lock .oq-lock-graph{display:block;width:100%;height:100%}
.oq-lock .oq-lock-gate{position:relative;display:grid;justify-items:center;gap:24px}
.oq-lock .oq-lock-symbol{display:grid;place-items:center;width:76px;height:76px;border-radius:26px;background:#333d4b}
.oq-lock button.oq-lock-primary,.oq-lock button.oq-lock-consult{appearance:none;cursor:pointer;border:0;box-shadow:none;letter-spacing:-.025em;padding:0}
.oq-lock button.oq-lock-primary{height:52px;min-width:131px;border-radius:14px;background:#315de6;color:#fff;font:600 15px/22.5px var(--font,Pretendard,sans-serif)}
.oq-lock button.oq-lock-consult{margin:0 24px;width:calc(100% - 48px);height:54px;border-radius:12px;background:#f1f3f6;color:#313945;font:700 17px/25.5px var(--font,Pretendard,sans-serif)}
.oq-lock button.oq-lock-primary,.oq-lock .oq-lock-symbol{box-shadow:0 0 0 4px #ffffffcf,0 1px 12px #fff}
@media(forced-colors:active){[data-order-result] button:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
`;

export function mountQuoteLock(host, markup, onAction) {
  host.innerHTML = markup;
  const article = host.querySelector('.oq-lock');
  host.dataset.state = article.dataset.state;
  for (const button of article.querySelectorAll('button[data-action]')) {
    button.onclick = () => onAction(button.dataset.action);
  }
  return updatedMarkup => {
    if(article.parentNode!==host)return;
    const template=host.ownerDocument.createElement('template');
    template.innerHTML=updatedMarkup;
    for(const selector of ['.oq-lock-heading','.oq-lock-graph']){
      article.querySelector(selector).replaceWith(template.content.querySelector(selector));
    }
  };
}

// Only the card moves. The modal shell owns backdrop, scroll, focus and dismissal.
export function mountQuoteModePresentation(root,environment){
  const dialog=root.querySelector('#quote-mode-dialog'),panel=dialog?.querySelector('.q1-confirm');
  if(!panel)return ()=>{};
  const mark=dialog.querySelector('[data-mode-option] + .order-choice-mark');
  if(mark&&!mark.firstElementChild)mark.innerHTML=choiceCheck;
  const description=dialog.querySelector('#quote-mode-description');
  if(description)description.textContent='간편 견적과 상세 견적은 각각 마지막으로 작성한 내용만 저장돼요.';
  const doc=root.ownerDocument,win=doc.defaultView,media=environment.matchMedia('(prefers-reduced-motion: reduce)');
  let phase='closed',animation=null,disposed=false;
  const cancel=()=>{animation?.cancel();animation=null;};
  const duration=(name,fallback)=>{const value=win.getComputedStyle(dialog).getPropertyValue(name).trim(),number=parseFloat(value);return Number.isFinite(number)&&number>=0?number*(value.endsWith('ms')?1:1000):fallback;};
  const sync=()=>{
    if(disposed)return;
    const next=!dialog.open?'closed':dialog.classList.contains('is-closing')?'closing':'open';
    if(next===phase)return;
    const prior=phase,painted=win.getComputedStyle(panel).transform;phase=next;cancel();
    if(next==='closed'||media.matches||doc.hidden||typeof panel.animate!=='function')return;
    const first=prior==='closing'||next==='closing'?painted&&painted!=='none'?painted:'scale(1,1)':'scale(.72,.55)';
    const frames=next==='open'?[
      {transform:first,offset:0},
      {transform:'scale(1.04,.96)',offset:.46},
      {transform:'scale(.98,1.035)',offset:.68},
      {transform:'scale(1.012,.992)',offset:.84},
      {transform:'scale(1,1)',offset:1},
    ]:[
      {transform:first,offset:0},
      {transform:'scale(1.03,.74)',offset:.45},
      {transform:'scale(.82,.12)',offset:1},
    ];
    const current=panel.animate(frames,{duration:next==='open'?duration('--quote-mode-wobble-duration',420):duration('--ui-modal-fade-close',150),easing:'linear',fill:'both'});
    animation=current;
    current.finished.then(()=>{if(animation===current){current.cancel();animation=null;}},()=>{if(animation===current)animation=null;});
  };
  const observer=new environment.MutationObserver(sync);
  observer.observe(dialog,{attributes:true,attributeFilter:['open','class']});
  const stopForPreference=()=>{if(media.matches||doc.hidden)cancel();};
  media.addEventListener?.('change',stopForPreference);doc.addEventListener('visibilitychange',stopForPreference);
  sync();
  return ()=>{if(disposed)return;disposed=true;observer.disconnect();cancel();media.removeEventListener?.('change',stopForPreference);doc.removeEventListener('visibilitychange',stopForPreference);};
}

const customerPress=':is(.btn,.otp-meta .signup-mail-resend,.ob.member .ob-mode,.ob.guest .ob-mode.card,.ob-login,.stage-submit,.ui-choice,.q4-item-controls button,.ui-transaction-action,.code1-text-action,.oq-actions button,#page-form .primary):not(:disabled,[aria-disabled=true],[data-magnetic-action])';
// Some touch engines synthesize :active only after touchend. Use the same
// press rule from first contact, without changing native activation or scroll.
export function mountTouchPress(document,signal,extra=''){
  const touchAction=extra?customerPress+','+extra:customerPress;
  const view = document.defaultView, options = {capture:true, passive:true, signal};
  let held = null;
  function clear() {
    held?.button.removeAttribute('data-touch-pressed');
    held = null;
  }
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0) return;
    clear();
    const button = event.target.closest?.('button');
    if (!button?.matches(touchAction) || button.closest('[inert]')) return;
    held = {button, pointerId:event.pointerId};
    button.setAttribute('data-touch-pressed','');
  }, options);
  document.addEventListener('pointermove', event => {
    if (held?.pointerId !== event.pointerId) return;
    const {left, top, right, bottom} = held.button.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) clear();
  }, options);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(type, event => {if (held?.pointerId === event.pointerId) clear();}, options);
  }
  view.addEventListener('blur', clear, {signal});
  document.addEventListener('visibilitychange', clear, {signal});
  signal.addEventListener('abort', clear, {once:true});
}

export function bindWheel(column,{value,onChange,signal,rowHeight=44,optionValue=el=>el.dataset.value??el.dataset.openingValue??el.dataset.hour??el.dataset.minute??el.textContent.trim()}={},{cleanups=new Set(),uid}={}){
  const doc=column.ownerDocument,win=doc.defaultView;
  const media=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced=()=>media?.matches===true||doc.hidden;
  // Kokonut's 20° cylinder, bounded exponential resistance, 80ms velocity
  // window and 0.32s coast. One state owns drag, wheel, keyboard and settle.
  const angle=20,radius=rowHeight/2/Math.tan(angle/2*Math.PI/180),original=column.getAttribute('style'),controller=new win.AbortController();let items=[],position=0,velocity=0,frame=0,last=0,target=0,drag=null,scrollTimer=0,committed,stopped=false,suppress=false;
  column.classList.add('r3-wheel');column.tabIndex=0;column.setAttribute('role','listbox');
  const options=()=>[...column.querySelectorAll('[role=option]')].filter(el=>!el.disabled&&!el.hidden);
  const clamp=x=>Math.max(0,Math.min(items.length-1,x));
  const resistance=x=>x<0?-1.2*(1-Math.exp(x/1.2)):x>items.length-1?items.length-1+1.2*(1-Math.exp(-(x-items.length+1)/1.2)):x;
  function paint(){
   const selected=Math.round(clamp(position));column.dataset.wheelPosition=position.toFixed(4);
   for(const item of column.querySelectorAll('[role=option]'))if(!items.includes(item)){item.setAttribute('aria-selected','false');item.tabIndex=-1;item.classList.remove('selected');item.style.visibility='hidden';item.style.opacity='0';item.style.pointerEvents='none';}
   for(let i=0;i<items.length;i++){const item=items[i],degrees=(position-i)*angle;item.style.transform=`translateZ(${-radius}px) rotateX(${degrees}deg) translateZ(${radius}px)`;item.style.opacity=Math.abs(degrees)>90?'0':String(Math.max(.15,Math.cos(degrees*Math.PI/180)));item.style.visibility=Math.abs(degrees)>100?'hidden':'visible';item.style.pointerEvents=Math.abs(degrees)>80?'none':'';item.style.top='calc(50% - '+rowHeight/2+'px)';item.style.height=rowHeight+'px';item.tabIndex=-1;item.setAttribute('aria-selected',String(i===selected));item.classList.toggle('selected',i===selected);if(!item.id&&uid)item.id=uid('wheel-option');if(i===selected)column.setAttribute('aria-activedescendant',item.id);}
  }
  function cancel(){win.cancelAnimationFrame(frame);frame=0;win.clearTimeout(scrollTimer);}
  function emit(){const item=items[Math.round(clamp(position))];if(!item)return;const next=String(optionValue(item));if(next!==committed){committed=next;onChange?.(next,item);}column.dispatchEvent(new win.CustomEvent('r3:wheel-settled',{bubbles:true,detail:{value:next,position}}));}
  function settle(to=position,speed=0){
   cancel();items=options();if(!items.length)return;target=clamp(Math.round(to));velocity=speed;last=0;
   if(reduced()){position=target;paint();emit();return;}
   const step=now=>{if(stopped)return;const dt=Math.min(.032,last?(now-last)/1000:1/60);last=now;velocity+=(140*(target-position)-24*velocity)*dt;position+=velocity*dt;paint();if(Math.abs(position-target)<.001&&Math.abs(velocity)<.01){position=target;velocity=0;frame=0;paint();emit();}else frame=win.requestAnimationFrame(step);};frame=win.requestAnimationFrame(step);
  }
  function set(next,{animate=false,silent=true}={}){cancel();items=options();const index=items.findIndex(el=>String(optionValue(el))===String(next));if(index<0)return;if(silent)committed=String(next);if(animate)settle(index);else{position=target=index;velocity=0;paint();if(!silent)emit();}}
  function refresh(){const current=value===undefined?committed:value;items=options();if(!items.length){column.removeAttribute('aria-activedescendant');paint();return;}const selected=items.find(el=>String(optionValue(el))===String(current))||items.find(el=>el.getAttribute('aria-selected')==='true')||items[Math.round(clamp(position))];set(optionValue(selected));value=undefined;}
  const on=(type,fn,extra={})=>column.addEventListener(type,fn,{...extra,signal:controller.signal});
  on('pointerdown',e=>{
   if(e.button!==0||e.isPrimary===false)return;
   cancel();suppress=false;
   // Chrome targets a mouse click at the capture owner. Keep it on the row
   // so a stationary click selects it and captured drags still bubble here.
   const capture=e.target.closest('[role=option]')||column;
   drag={id:e.pointerId,y:e.clientY,start:position,moved:false,samples:[[e.timeStamp,position]],capture};
   capture.setPointerCapture?.(e.pointerId);column.focus({preventScroll:true});
  });
  on('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dy=drag.y-e.clientY;if(Math.abs(dy)>4)drag.moved=true;if(!drag.moved)return;e.preventDefault();position=resistance(drag.start+dy/rowHeight);drag.samples.push([e.timeStamp,position]);drag.samples=drag.samples.filter(s=>e.timeStamp-s[0]<=80);paint();});
  const end=e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;try{d.capture.releasePointerCapture?.(e.pointerId);}catch{}if(!d.moved)return;suppress=true;const first=d.samples[0],final=d.samples.at(-1),dt=(final[0]-first[0])/1000;const speed=e.type==='pointerup'&&e.timeStamp-final[0]<80&&dt>0?(final[1]-first[1])/dt:0;const bounded=position<0||position>items.length-1;settle(position+(bounded?0:speed*.32),bounded?0:speed);};
  on('pointerup',end);on('pointercancel',end);on('lostpointercapture',e=>{if(drag)end(e);});
  on('click',e=>{if(suppress){suppress=false;e.preventDefault();e.stopImmediatePropagation();return;}const item=e.target.closest('[role=option]'),i=items.indexOf(item);if(i>=0){e.preventDefault();settle(i);}}, {capture:true});
  on('wheel',e=>{
   if(column.matches('.r3-native-wheel,.opening-date-sheet .wheel-column')){
    if(!column.contains(doc.activeElement)||!e.cancelable||!e.deltaY||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
    const rect=column.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>=rect.right||e.clientY<rect.top||e.clientY>=rect.bottom)return;
   }
   e.preventDefault();cancel();const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?column.clientHeight:1)/rowHeight;position=resistance(position+delta*.6);paint();scrollTimer=win.setTimeout(()=>settle(position),90);},{passive:false});
  on('keydown',e=>{if(!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))return;e.preventDefault();const amount={ArrowUp:-1,ArrowDown:1,PageUp:-5,PageDown:5}[e.key];settle(e.key==='Home'?0:e.key==='End'?items.length-1:Math.round(frame?target:position)+amount);});
  // Programmatic scroll/assistive technology still has a deterministic selected row.
  on('scroll',()=>{if(column.scrollTop){const next=column.scrollTop/rowHeight;column.scrollTop=0;settle(next);}});
  function destroy(){if(stopped)return;stopped=true;controller.abort();cancel();column.classList.remove('r3-wheel');if(original===null)column.removeAttribute('style');else column.setAttribute('style',original);for(const item of column.querySelectorAll('[role=option]'))for(const key of ['transform','opacity','visibility','pointer-events','top','height'])item.style.removeProperty(key);cleanups.delete(destroy);}
  signal?.addEventListener('abort',destroy,{once:true});cleanups.add(destroy);refresh();
  function read(){
   // An opening date can be confirmed while the wheel is still moving.
   // Other pickers and live drags continue to report the centre row.
   const item=frame&&items[target]?.hasAttribute('data-opening-value')?items[target]:items[Math.round(clamp(position))];
   return item?String(optionValue(item)):'';
  }
  return {set,refresh,settle,value:read,position:()=>position,destroy};
 }

// The native input remains the editor. Paint only within the supplied lifetime.
export function bindInputMotion(scope,{cleanups=new Set(),quote='#page-form',auth='#guest-access',animation:animate}={}){
  const doc=scope.ownerDocument||scope,win=doc.defaultView;
  const media=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced=()=>media?.matches===true||doc.hidden;
  const animation=animate||((el,frames,options)=>reduced()||!el.animate?null:el.animate(frames,options));
  const touchInput=win.matchMedia?.('(any-pointer:coarse)')?.matches;
  const controller=new win.AbortController(),states=new WeakMap(),active=new Map(),composing=new Set(),finishingComposition=new WeakSet(),versions=new WeakMap();
  const allowed=el=>el?.matches?.('textarea,input:not([type]),input[type=text],input[type=search],input[type=tel],input[type=email],input[type=url],input[type=password],input[type=number]')&&!el.disabled&&!el.readOnly&&!el.closest('[data-no-input-motion]');
  const segments=s=>win.Intl?.Segmenter?[...new win.Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)].map(v=>v.segment):Array.from(s);
  const snapshot=input=>({value:input.value,selection:input.selectionEnd});
  const selected=input=>Number.isInteger(input.selectionStart)&&input.selectionStart!==input.selectionEnd;
  function stop(input){
   const record=active.get(input);if(!record)return;active.delete(input);win.cancelAnimationFrame(record.raf);
   for(const flight of record.animations)flight.cancel();record.layer.remove();
   input.style.webkitTextFillColor=record.fill;input.style.caretColor=record.caretColor;
  }
  function place(input,record){
   const box=input.getBoundingClientRect();if(!box.width||!box.height)return false;
   const portal=record.portal,p=portal?.getBoundingClientRect(),scale=p?.width&&portal.offsetWidth?p.width/portal.offsetWidth:1;
   Object.assign(record.layer.style,{left:(portal?(box.left-p.left)/scale+portal.scrollLeft-portal.clientLeft:box.left)+'px',top:(portal?(box.top-p.top)/scale+portal.scrollTop-portal.clientTop:box.top)+'px',width:box.width/scale+'px',height:box.height/scale+'px'});
   record.layer.scrollLeft=input.scrollLeft;record.layer.scrollTop=input.scrollTop;
   if(portal&&!portal.matches('dialog,[popover]')){
    const painted=record.layer.getBoundingClientRect();
    return portal===input.offsetParent&&Math.abs(painted.top-box.top)<1&&Math.abs(painted.left-box.left)<1;
   }
   return true;
  }
  function alignNativeGlyphs(input,record){
   if(input.tagName!=='INPUT'||!doc.createRange)return;
   const range=doc.createRange();if(typeof range.getBoundingClientRect!=='function')return;
   const measure=record.measure||(record.measure=doc.createElement('span'));
   if(!measure.isConnected){measure.className='r3-input-measure';measure.setAttribute('aria-hidden','true');Object.assign(measure.style,{position:'absolute',left:'0',top:'0',width:'max-content',whiteSpace:'pre',visibility:'hidden',pointerEvents:'none',font:'inherit',letterSpacing:'inherit',wordSpacing:'inherit'});record.layer.append(measure);}
   const cs=win.getComputedStyle(input);for(const key of ['fontKerning','fontFeatureSettings','fontVariationSettings','fontVariantLigatures','fontVariantNumeric','fontWeight']){measure.style[key]=cs[key];record.line.style[key]=cs[key];}
   if(input.closest(quote)&&['center','right','end'].includes(cs.textAlign)){
    Object.assign(record.line.style,{width:'max-content',marginLeft:'auto',marginRight:cs.textAlign==='center'?'auto':'0',textAlign:'left'});
   }
   const text=record.chars.map(ch=>record.type==='password'?'•':ch).join('');measure.textContent=text;
   if(!text){record.nativeMetrics=true;measure.remove();return;}
   const full=measure.getBoundingClientRect(),width=parseFloat(win.getComputedStyle(measure).width),scale=full.width&&width?full.width/width:1;
   if(!full.width){measure.remove();return;}
   const widths=[];range.setStart(measure.firstChild,0);let offset=0,advance=0;
   for(let index=0;index<record.chars.length;index++){
    offset+=record.type==='password'?1:record.chars[index].length;range.setEnd(measure.firstChild,offset);
    const next=(range.getBoundingClientRect().right-full.left)/scale;
    widths.push(Math.max(0,next-advance));advance=next;
   }
   // Read the whole run before resizing any glyph to avoid one layout per digit.
   widths.forEach((width,index)=>{record.glyphs[index].style.width=width+'px';});
   record.nativeMetrics=true;measure.remove();
  }
  function glyphPosition(record,span,includeMotion=false){
   if(!record.nativeMetrics)return {x:span.offsetLeft,y:span.offsetTop};
   let x=0;for(const glyph of record.glyphs){if(glyph===span)break;x+=parseFloat(glyph.style.width)||0;}
   const shift=includeMotion?win.getComputedStyle(span).translate?.split(/\s+/).map(parseFloat)||[]:[];
   return {x:x+(shift[0]||0),y:span.offsetTop+(shift[1]||0)};
  }
  function caretTarget(record,index){
   let units=0;for(let i=0;i<record.chars.length;i++){if(units>=index)return glyphPosition(record,record.glyphs[i]).x;units+=record.chars[i].length;}
   const last=record.glyphs.at(-1);return last?glyphPosition(record,last).x+(record.nativeMetrics?parseFloat(last.style.width)||0:last.offsetWidth):0;
  }
  function drawCaret(input,record){
   // Email/number controls do not expose native selection offsets. Keep their
   // native caret instead of inventing an end position or changing input type.
   if(!record.caret)return false;
   const caret=record.caret;caret.t=caretTarget(record,input.selectionEnd);
   const stretch=Math.min(Math.abs(caret.v)/80,7);
   record.cursor.style.width=2+stretch+'px';record.cursor.style.transform='translateX('+(caret.x-(caret.v>0?stretch:0))+'px)';
   return Math.abs(caret.x-caret.t)>.05||Math.abs(caret.v)>.1;
  }
  function wake(input,record){
   if(record.raf||active.get(input)!==record)return;
   record.raf=win.requestAnimationFrame(now=>{
    record.raf=0;
    if(!input.isConnected||input.value!==record.value||input.type!==record.type||!allowed(input)||selected(input)||composing.has(input)||reduced()||input.closest('.shows-message')||!place(input,record)){stop(input);return;}
    const dt=Math.min(Math.max((now-(record.last||now-16))/1000,0),1/30);record.last=now;
    if(record.caret){record.caret.t=caretTarget(record,input.selectionEnd);for(let i=0;i<4;i++){const c=record.caret;c.v+=(-700*(c.x-c.t)-32*c.v)*dt/4;c.x+=c.v*dt/4;}}
    const moving=drawCaret(input,record);
    if(record.animations.size||moving)wake(input,record);else stop(input);
   });
  }
  function motion(input,record,span,frames,options,done){
   const flight=animation(span,frames,options);if(!flight)return null;
   record.animations.add(flight);
   const settled=()=>{record.animations.delete(flight);if(active.get(input)===record){done?.();wake(input,record);}};
   flight.finished.then(settled,settled);return flight;
  }
  function makeRecord(input,before){
   const cs=win.getComputedStyle(input),box=input.getBoundingClientRect();
   if(!box.width||!box.height||cs.direction==='rtl')return null;
   const layer=doc.createElement('span'),line=doc.createElement('span');layer.className='r3-input-mirror';layer.setAttribute('aria-hidden','true');layer.inert=true;line.className='r3-input-glyphs';layer.append(line);
   const insetTop=parseFloat(cs.paddingTop)||0,insetBottom=parseFloat(cs.paddingBottom)||0,borderTop=parseFloat(cs.borderTopWidth)||0,borderBottom=parseFloat(cs.borderBottomWidth)||0,lineHeight=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;const layoutHeight=/^[\d.]+px$/.test(cs.height)?parseFloat(cs.height)+(cs.boxSizing==='content-box'?insetTop+insetBottom+borderTop+borderBottom:0):input.offsetHeight||box.height;const paddingTop=input.tagName==='TEXTAREA'?insetTop:insetTop+Math.max(0,(layoutHeight-borderTop-borderBottom-insetTop-insetBottom-lineHeight)/2);
   Object.assign(layer.style,{paddingLeft:cs.paddingLeft,paddingRight:cs.paddingRight,paddingTop:paddingTop+'px',paddingBottom:cs.paddingBottom,font:cs.font,fontSize:cs.fontSize,fontFamily:cs.fontFamily,fontWeight:cs.fontWeight,fontStyle:cs.fontStyle,letterSpacing:cs.letterSpacing,wordSpacing:cs.wordSpacing,lineHeight:cs.lineHeight,color:cs.color,direction:cs.direction,textAlign:cs.textAlign,whiteSpace:input.tagName==='TEXTAREA'?'pre-wrap':'pre',overflowWrap:cs.overflowWrap,border:cs.border,borderColor:'transparent'});
   const parent=input.offsetParent;
   const field=input.closest(quote+' .ui-egg-number,'+quote+' .order-date-anchor,'+auth+' .ui-email-field,'+auth+' .input-shell')
    ||(touchInput&&parent?.matches('.qa-combo,.ui-email-field,.ui-input-field,.q3-editor-field,.ui-search-field,.input-shell,.ui-phone-shell')?parent:null);
   if(field?field!==parent:touchInput)return null;
   const portal=field||input.closest('dialog,[popover]');if(portal)layer.style.position='absolute';(portal||doc.body).append(layer);
   const record={layer,line,portal,type:input.type,value:before.value,chars:segments(before.value),glyphs:[],animations:new Set(),enter:new Map(),moves:new Map(),fill:input.style.webkitTextFillColor,caretColor:input.style.caretColor,raf:0,last:0};
   record.numeric=input.matches('input[data-numeric-state],input[type=number],'+quote+' input[inputmode=numeric]');
   record.make=ch=>{const span=doc.createElement('span');span.textContent=record.type==='password'?'•':ch;if(ch.includes('\n'))span.style.display='inline';return span;};
   record.glyphs=record.chars.map(ch=>{const span=record.make(ch);line.append(span);return span;});alignNativeGlyphs(input,record);
   if(input.tagName==='INPUT'&&doc.activeElement===input&&Number.isInteger(before.selection)&&(!record.numeric||!input.closest(quote))&&Number.isInteger(input.selectionEnd)){
    record.cursor=doc.createElement('i');record.cursor.className='r3-input-caret';record.cursor.style.height=(parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2||20)+'px';record.cursor.style.top='0';record.cursor.style.left='0';line.append(record.cursor);
    record.caret={x:caretTarget(record,before.selection),t:0,v:0};input.style.caretColor='transparent';
   }
   active.set(input,record);input.style.webkitTextFillColor='transparent';place(input,record);return record;
  }
  function animateInput(input,before){
   const next=input.value;states.set(input,snapshot(input));
   if(touchInput&&(finishingComposition.has(input)||input.tagName==='TEXTAREA'||/\p{Script=Hangul}/u.test(next)||/\p{Script=Hangul}/u.test(before.value))){
    stop(input);return;
   }
   if(before.value===next)return;
   if(reduced()||!input.animate||selected(input)||input.closest('.shows-message')||(input.closest(auth+' .field')&&(input.scrollLeft||input.scrollWidth>input.clientWidth))){stop(input);return;}
   let record=active.get(input);
   if(record&&(record.value!==before.value||record.type!==input.type)){stop(input);record=null;}
   record||=makeRecord(input,before);if(!record)return;
   const a=record.chars,b=segments(next);let start=0,end=0;while(start<a.length&&start<b.length&&a[start]===b[start])start++;while(end<a.length-start&&end<b.length-start&&a[a.length-1-end]===b[b.length-1-end])end++;
   const positions=record.numeric?null:new Map(record.glyphs.map(span=>[span,glyphPosition(record,span,true)]));
   const removed=record.glyphs.splice(start,a.length-start-end);
   for(const span of removed){
    if(record.numeric){record.enter.get(span)?.cancel();record.enter.delete(span);span.remove();continue;}
    const from=positions.get(span),painted=win.getComputedStyle(span),first={transform:painted.transform||'none',opacity:painted.opacity||'1',filter:painted.filter||'none'};
    record.enter.get(span)?.cancel();record.enter.delete(span);record.moves.get(span)?.cancel();record.moves.delete(span);
    Object.assign(span.style,{position:'absolute',left:from.x+'px',top:from.y+'px',translate:'none'});span.dataset.inputExit='';
    motion(input,record,span,[first,{transform:'translateY(-18px) rotate(20deg) scale(.5)',opacity:0,filter:'blur(3px)'}],{duration:340,easing:'cubic-bezier(.5,0,.75,0)',fill:'both'},()=>span.remove());
   }
   const reference=record.glyphs[start]||record.cursor||null;
   const inserted=b.slice(start,b.length-end).map((ch,i)=>{
    const span=record.make(ch);record.line.insertBefore(span,reference);
    if(record.numeric){
     const spring=motion(input,record,span,[{transform:'translateY(4px) scaleY(.92)'},{transform:'translateY(-1.5px) scaleY(1.04)',offset:.5},{transform:'translateY(.5px)',offset:.78},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'},()=>record.enter.delete(span));
     if(spring)record.enter.set(span,spring);return span;
    }
    const flight=motion(input,record,span,[{transform:'translateY(14px) rotate(-16deg) scale(.5)',opacity:0,filter:'blur(3px)'},{transform:'translateY(-3px) rotate(4deg) scale(1.1)',opacity:1,filter:'blur(0px)',offset:.55},{transform:'translateY(1px) rotate(-1deg) scale(.98)',opacity:1,filter:'blur(0px)',offset:.8},{transform:'none',opacity:1,filter:'blur(0px)'}],{duration:500,delay:Math.min(i,30)*18,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'},()=>{if(record.enter.get(span)===flight)record.enter.delete(span);});
    if(flight)record.enter.set(span,flight);return span;
   });
   record.glyphs.splice(start,0,...inserted);record.chars=b;record.value=next;alignNativeGlyphs(input,record);
   for(const span of record.glyphs){
    const from=positions?.get(span);if(!from)continue;
    const current=glyphPosition(record,span),x=from.x-current.x,y=from.y-current.y;record.moves.get(span)?.cancel();record.moves.delete(span);
    if(Math.abs(x)+Math.abs(y)<.1)continue;
    const flight=motion(input,record,span,[{translate:x+'px '+y+'px'},{translate:'0px 0px'}],{duration:360,easing:'cubic-bezier(.22,1,.36,1)'},()=>{if(record.moves.get(span)===flight)record.moves.delete(span);});
    if(flight)record.moves.set(span,flight);
   }
   if(!place(input,record)){stop(input);return;}drawCaret(input,record);wake(input,record);
  }
  const on=(type,fn)=>scope.addEventListener(type,fn,{signal:controller.signal,capture:true});
  on('focusin',e=>{if(allowed(e.target))states.set(e.target,snapshot(e.target));});
  on('beforeinput',e=>{if(allowed(e.target)&&!composing.has(e.target)&&!finishingComposition.has(e.target))states.set(e.target,snapshot(e.target));});
  on('compositionstart',e=>{if(allowed(e.target)){stop(e.target);states.set(e.target,snapshot(e.target));composing.add(e.target);}});
  function queue(input){const before=states.get(input)||{value:'',selection:0},version=(versions.get(input)||0)+1;versions.set(input,version);win.queueMicrotask(()=>{if(!controller.signal.aborted&&versions.get(input)===version&&!composing.has(input))animateInput(input,before);});}
  on('compositionend',e=>{if(composing.delete(e.target)){finishingComposition.add(e.target);if(!afterGrouping(e.target))queue(e.target);win.queueMicrotask(()=>finishingComposition.delete(e.target));}});

  const afterGrouping=el=>el.matches?.('input[data-numeric-state]:not([data-order-date-part])');
  const edited=e=>{if(allowed(e.target)&&!e.isComposing&&!composing.has(e.target))queue(e.target);};
  on('input',e=>{if(!afterGrouping(e.target))edited(e);});
  scope.addEventListener('input',e=>{if(afterGrouping(e.target))edited(e);},{signal:controller.signal});
  for(const type of ['blur','pointerdown','change'])on(type,e=>{if(active.has(e.target))stop(e.target);});
  on('select',e=>{if(selected(e.target))stop(e.target);else{const record=active.get(e.target);if(record)wake(e.target,record);}});
  on('click',e=>{const toggle=e.target.closest?.('[data-action=password-visibility]');if(toggle)stop(toggle.closest('.field')?.querySelector('input'));});
  // A type change must remove any previously visible password glyphs immediately;
  // replaced roots and a temporary field message must also release native paint.
  const observer=new win.MutationObserver(()=>{for(const [input,record]of active)if(!input.isConnected||input.type!==record.type||!allowed(input)||input.closest('.shows-message'))stop(input);});
  observer.observe(scope,{subtree:true,childList:true,attributes:true,attributeFilter:['type','disabled','readonly','class']});
  const stopAll=()=>{for(const input of active.keys())stop(input);};
  win.addEventListener('resize',stopAll,{signal:controller.signal});doc.addEventListener('scroll',event=>{const record=active.get(event.target);if(record)place(event.target,record);else if(!event.target?.closest?.('.r3-input-mirror'))stopAll();},{signal:controller.signal,capture:true});doc.addEventListener('visibilitychange',stopAll,{signal:controller.signal});media?.addEventListener?.('change',stopAll,{signal:controller.signal});doc.fonts?.addEventListener?.('loadingdone',stopAll,{signal:controller.signal});
  if(touchInput)for(const event of ['resize','scroll'])win.visualViewport?.addEventListener(event,stopAll,{signal:controller.signal});
  function destroy(){controller.abort();observer.disconnect();stopAll();composing.clear();cleanups.delete(destroy);}cleanups.add(destroy);return {destroy};
 }
