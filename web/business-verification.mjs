import {bindBottomSheet} from './bottom-sheet.mjs';

// Registration is a local draft. No form submission, account lookup or receipt.
const fields = [
  ['business-number', '사업자등록번호', '', '사업자등록번호를 확인해 주세요'],
  ['business-name', '상호', '상호명을 입력해주세요', '상호를 입력해 주세요.'],
  ['owner-name', '대표자명', '대표자명을 입력해주세요', '대표자명을 입력해 주세요.'],
  ['business-sector', '업태', '업태를 입력해주세요', '업태를 입력해 주세요.'],
  ['business-type', '업종', '업종을 입력해주세요', '업종을 입력해 주세요.']
];
const parts = [['year', '연도', '년'], ['month', '월', '월'], ['day', '일', '일']];

function field([name, label]) {
  const id = 'registration-' + name;
  const number = name === 'business-number';
  return `<label class="field is-floating" for="${id}">
    <span class="input-shell">
      <input type="text" id="${id}" name="${name}" autocomplete="off" spellcheck="false" required
        aria-label="${label}" aria-describedby="${id}-message" aria-invalid="false" ${number?'inputmode="numeric" maxlength="12"':''}>
      <span class="float-caption" aria-hidden="true">${label}<b> *</b></span>
      ${number?'<span class="business-number-mask" aria-hidden="true"><span></span>000-00-00000</span>':''}
      <span id="${id}-message" class="inline-field-state" aria-live="polite"></span>
      <svg class="field-error-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
        <path d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 7v6 M12 16v1"/>
      </svg>
    </span>
  </label>`;
}

const page = `
  <button data-app-back type="button" aria-label="이전 화면">
    <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4L6 8L10 12"/></svg>
  </button>
  <div class="business-page">
    <h1 id="registration-heading">사업자 정보 등록</h1>
    <div class="business-fields">
      ${fields.slice(0,3).map(field).join('')}
      <div class="opening-date"><button type="button" class="btn secondary" aria-expanded="false" aria-controls="order-opening-date" aria-haspopup="dialog">개업일 <output></output></button></div>
      ${fields.slice(3).map(field).join('')}
    </div>
    <button type="button" class="btn primary" data-action="verify-business">인증하기</button>
    <p class="business-notice" role="status" hidden></p>
  </div>
  <dialog class="order-sheet opening-date-sheet" id="order-opening-date" aria-labelledby="opening-date-heading">
    <div class="company-handle"><button type="button" aria-label="개업일 선택 닫기"></button></div>
    <h2 id="opening-date-heading">개업일 [<output class="opening-draft"></output>]</h2>
    <div class="wheel-picker">
      <div class="wheel-highlight" aria-hidden="true"></div>
      ${parts.map(([key, label])=>`<div class="wheel-column opening-${key}" role="listbox" tabindex="0" aria-label="${label}"></div>`).join('')}
    </div>
    <div class="opening-date-actions">
      <button type="button" class="btn secondary" data-action="opening-date-cancel">취소</button>
      <button type="button" class="btn primary" data-action="opening-date-apply">완료</button>
    </div>
  </dialog>`;

function todayKST() {
  const date = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
  return Object.fromEntries(date.formatToParts(new Date()).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
}
const format = d => [d.year, String(d.month).padStart(2,'0'), String(d.day).padStart(2,'0')].join('/');


// The opening-date wheel uses the original 44px row, 20° cylinder and bounded
// momentum. Only the date control needs it. No global motion runtime is mounted.
function dateWheel(column, part, unit, change) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const row = 44, radius = 22 / Math.tan(Math.PI / 18);
  let first = 0, last = -1, position = 0, target = 0, frame = 0, timer = 0, drag, moved;
  const clamp = value => Math.max(first, Math.min(last, value));
  const read = () => Math.round(clamp(position));

  function paint() {
    const selected = read();
    for (const item of column.children) {
      const value = Number(item.dataset.openingValue);
      const angle = (position - value) * 20;
      item.setAttribute('aria-selected', String(value === selected));
      if (value === selected) column.setAttribute('aria-activedescendant', item.id);
      item.hidden = Math.abs(angle) > 90;
      if (item.hidden) continue;
      item.style.transform = `translateZ(-${radius}px) rotateX(${angle}deg) translateZ(${radius}px)`;
      item.style.opacity = String(Math.max(.15, Math.cos(angle * Math.PI / 180)));
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = timer = 0;
  }
  function set(value, low, high) {
    stop();
    drag = null;
    if (low !== first || high !== last) {
      first = low;
      last = high;
      column.innerHTML = Array.from({length:high-low+1}, (_,i) =>
        `<button type="button" id="opening-${part}-${i+low}" role="option" tabindex="-1" data-opening-value="${i+low}">${i+low}${unit}</button>`
      ).join('');
    }
    target = position = clamp(value);
    paint();
  }
  function settle(to, speed = 0) {
    stop();
    target = clamp(Math.round(to));
    let previous;
    function step(now) {
      const dt = previous ? Math.min(.032, (now - previous) / 1000) : 1/60;
      previous = now;
      speed += (140 * (target - position) - 24 * speed) * dt;
      position += speed * dt;
      if (reduced.matches || (Math.abs(position-target)<.001 && Math.abs(speed)<.01)) {
        frame = 0;
        position = target;
        paint();
        change();
      } else {
        paint();
        frame = requestAnimationFrame(step);
      }
    }
    step(performance.now());
  }
  column.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return;
    stop();
    moved = false;
    drag = {id:e.pointerId, y:e.clientY, start:position, samples:[[e.timeStamp,position]]};
    e.target.setPointerCapture(e.pointerId);
    column.focus({preventScroll:true});
  };
  column.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const dy = drag.y - e.clientY;
    if (!moved && Math.abs(dy) <= 4) return;
    moved = true;
    position = clamp(drag.start + dy / row);
    drag.samples.push([e.timeStamp,position]);
    drag.samples = drag.samples.filter(([t]) => e.timeStamp-t <= 80);
    paint();
  };
  column.onpointerup = column.onpointercancel = column.onlostpointercapture = e => {
    if (drag?.id !== e.pointerId) return;
    const [t,start] = drag.samples[0], [end,current] = drag.samples.at(-1);
    drag = null;
    if (!moved) return;
    const speed = e.type === 'pointerup' && e.timeStamp-end < 80 && end > t ? (current-start)*1000/(end-t) : 0;
    settle(position + speed * .32, speed);
  };
  column.onclick = e => {
    const option = e.target.closest('[role=option]');
    if (option && !moved) settle(Number(option.dataset.openingValue));
  };
  column.onkeydown = e => {
    const at = frame ? target : read();
    const keys = {Home:first, End:last, ArrowUp:at-1, ArrowDown:at+1, PageUp:at-5, PageDown:at+5};
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    settle(keys[e.key]);
  };
  column.addEventListener('wheel', e => {
    if (document.activeElement !== column || !column.matches(':hover') || e.ctrlKey) return;
    e.preventDefault();
    stop();
    const pixels = e.deltaY * (e.deltaMode===1 ? 16 : e.deltaMode===2 ? column.clientHeight : 1);
    position = clamp(position + pixels * .6 / row);
    paint();
    timer = setTimeout(() => settle(position), 90);
  }, {passive:false});
  return {set, stop, value:() => frame ? target : read()};
}

function bindOpeningDate(root, onChange) {
  const dialog = root.querySelector('dialog'), opener = root.querySelector('.opening-date button');
  const output = opener.querySelector('output'), preview = dialog.querySelector('output');
  const wheels = Object.fromEntries(parts.map(([key,,unit]) =>
    [key, dateWheel(dialog.querySelector('.opening-'+key), key, unit, () => paint(read()))]));
  const sheet = bindBottomSheet(dialog, {kind:'date', onClose(){
    opener.setAttribute('aria-expanded','false');
    for (const wheel of Object.values(wheels)) wheel.stop();
  }});
  let today, committed;
  function read() {
    const year = wheels.year.value();
    const month = Math.min(wheels.month.value(), year===today.year ? today.month : 12);
    const day = Math.min(wheels.day.value(), lastDay(year,month));
    return {year,month,day};
  }
  function lastDay(year,month) {
    return year===today.year && month===today.month ? today.day : new Date(Date.UTC(year,month,0)).getUTCDate();
  }
  function paint({year,month,day}) {
    wheels.year.set(year,1900,today.year);
    wheels.month.set(month,1,year===today.year ? today.month : 12);
    wheels.day.set(day,1,lastDay(year,month));
    preview.textContent = format({year,month,day});
  }
  opener.onclick = () => {
    today = todayKST();
    paint(committed);
    opener.setAttribute('aria-expanded','true');
    sheet.open(opener,dialog.querySelector('.opening-year'));
  };
  dialog.querySelector('[data-action=opening-date-cancel]').onclick = () => sheet.close();
  dialog.querySelector('[data-action=opening-date-apply]').onclick = () => {
    committed = read();
    output.textContent = format(committed);
    onChange();
    sheet.close();
  };
  return () => {
    if (dialog.open) sheet.close();
    committed = todayKST();
    // Clear the last selection in hidden controls as well as the visible date.
    if (today) {
      today = committed;
      paint(committed);
    }
    output.textContent = format(committed);
    preview.textContent = '';
  };
}

function formatNumber(input, mask) {
  const before = input.value.slice(0,input.selectionStart);
  const digits = input.value.replace(/\D/g,'').slice(0,10);
  const text = digits.replace(/^(\d{3})(\d)/,'$1-$2').replace(/^(\d{3}-\d{2})(\d)/,'$1-$2');
  if (text !== input.value) {
    const n = before.replace(/\D/g,'').length;
    const caret = Math.min(text.length,n + Number(n>3) + Number(n>5));
    input.value = text;
    input.setSelectionRange(caret,caret);
  }
  mask.firstElementChild.textContent = text;
  mask.lastChild.textContent = '000-00-00000'.slice(text.length);
}

export function createBusinessVerification(root,{back}) {
  root.innerHTML = page;
  root.setAttribute('aria-labelledby','registration-heading');
  const notice = root.querySelector('.business-notice');
  const clearNotice = () => { notice.hidden = true; notice.textContent = ''; };
  const resetDate = bindOpeningDate(root, clearNotice);
  const check = root.querySelector('[data-action=verify-business]');
  const inputs = Array.from(root.querySelectorAll('.business-fields input'));
  const mask = root.querySelector('.business-number-mask');
  root.querySelector('[data-app-back]').onclick = () => back();

  function error(input, message) {
    input.setAttribute('aria-invalid', String(Boolean(message)));
    input.closest('.field').classList.toggle('is-error',Boolean(message));
    input.parentElement.querySelector('.inline-field-state').textContent = message;
  }
  inputs.forEach((input,i) => {
    input.placeholder = fields[i][2];
    const sync = e => {
      if (e.isComposing) return;
      if (i===0) formatNumber(input,mask);
      error(input,'');
      clearNotice();
    };
    input.oninput = input.oncompositionend = sync;
    input.onkeydown = e => {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode===229) return;
      e.preventDefault();
      if (inputs[i+1]) inputs[i+1].focus();
      else check.click();
    };
  });
  check.onclick = () => {
    clearNotice();
    let first;
    inputs.forEach((input,i) => {
      const valid = i === 0 ? /^\d{3}-\d{2}-\d{5}$/.test(input.value) : Boolean(input.value.trim());
      error(input,valid ? '' : fields[i][3]);
      if (!valid) first ??= input;
    });
    if (first) {
      first.focus();
      return;
    }
    notice.textContent = '아직 사업자 확인 서비스가 연결되지 않았어요. 입력한 정보는 전송하거나 저장하지 않았어요.';
    notice.hidden = false;
    notice.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  function clear() {
    for (const input of inputs) { input.value=''; error(input,''); }
    formatNumber(inputs[0],mask);
    clearNotice();
    resetDate();
  }
  return { show: clear, clear };
}
