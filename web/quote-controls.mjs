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
export function showAddressReselection(trigger,issue){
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
