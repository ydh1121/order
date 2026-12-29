import {bindBottomSheet} from './bottom-sheet.mjs';
import {bindWheel} from './quote-controls.mjs';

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
  <dialog class="order-sheet opening-date-sheet" id="order-opening-date" aria-label="개업일 선택" aria-describedby="opening-date-heading">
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


function dateWheel(column, part, unit, change) {
  const picker = bindWheel(column, {onChange:change});
  let first, last;
  function set(value, low, high) {
    if (low !== first || high !== last) {
      first = low;
      last = high;
      column.innerHTML = Array.from({length:high-low+1}, (_,i) =>
        `<button type="button" id="opening-${part}-${i+low}" role="option" tabindex="-1" data-opening-value="${i+low}">${i+low}${unit}</button>`
      ).join('');
    }
    picker.set(value);
  }
  return {set, stop:()=>picker.set(picker.value()), value:()=>Number(picker.value())};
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

// Optional host-provided text choices. The public draft has no provider.
// Choices and search terms are never fetched or persisted by these controls.
export function createBusinessClassification(root,readOptions,signal) {
  const doc=root.ownerDocument,win=doc.defaultView;
  const inputs=[...root.querySelectorAll('.business-fields :is([name=business-sector],[name=business-type]):enabled')];
  const compact=text=>text.toLowerCase().replace(/\s+/g,'');
  let pending,choices;

  function bindSuggest(input) {
    const field=input.closest('.field'),slot=doc.createElement('div'),menu=doc.createElement('div');
    slot.className='business-combobox';
    menu.className='business-options';
    menu.id=input.id+'-options';
    menu.setAttribute('role','listbox');
    menu.hidden=true;
    field.before(slot);
    slot.append(field,menu);
    input.setAttribute('role','combobox');
    const label=input.getAttribute('aria-label');
    if (label&&input.required&&!input.hasAttribute('aria-labelledby')) input.setAttribute('aria-label',label+' 필수');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-controls',menu.id);
    input.setAttribute('aria-expanded','false');

    let index=-1,timer,showing=false;
    function close() {
      showing=false;
      input.setAttribute('aria-expanded','false');
      input.removeAttribute('aria-activedescendant');
      if (menu.hidden) return;
      menu.classList.remove('is-open');
      menu.inert=true;
      win.clearTimeout(timer);
      timer=win.setTimeout(()=>{menu.hidden=true;},win.matchMedia('(prefers-reduced-motion: reduce)').matches?0:150);
    }
    function pick(value) {
      input.value=value;
      input.dispatchEvent(new win.Event('input',{bubbles:true}));
      close();
      input.focus();
    }
    function refresh(event) {
      if (event?.isComposing||input.disabled) return;
      showing=true;
      menu.replaceChildren();
      index=-1;
      const query=compact(input.value),context=compact(inputs[0].value),values=new Set();
      // Entries arrive in display order. Never send the query or context out.
      for (const [value,terms,whenEmpty] of choices?.[input.name]||[]) {
        if (query?terms.some(term=>term.includes(query)):!whenEmpty||whenEmpty.includes(context)) values.add(value);
        if (values.size===6) break;
      }
      for (const item of values) {
        const button=doc.createElement('button');
        button.type='button';
        button.tabIndex=-1;
        button.textContent=item;
        button.id=menu.id+'-'+menu.children.length;
        button.setAttribute('role','option');
        button.onpointerdown=e=>e.preventDefault();
        button.onclick=()=>pick(item);
        menu.append(button);
      }
      input.removeAttribute('aria-activedescendant');
      if (!menu.children.length) {
        input.setAttribute('aria-expanded','false');
        menu.hidden=true;
        menu.classList.remove('is-open');
        return;
      }
      const rect=field.getBoundingClientRect();
      const below=Math.max(0,win.innerHeight-rect.bottom-8),above=Math.max(0,rect.top-8);
      const opensAbove=below<160&&above>below;
      menu.classList.toggle('opens-above',opensAbove);
      menu.style.maxHeight=Math.min(220,opensAbove?above:below)+'px';
      win.clearTimeout(timer);
      menu.hidden=false;
      menu.inert=false;
      const box=input.getBoundingClientRect(),space=win.innerHeight-box.bottom;
      menu.dataset.origin=space<Math.min(menu.scrollHeight||200,240)&&box.top>space?'bottom-left':'top-left';
      menu.classList.add('is-open');
      input.setAttribute('aria-expanded','true');
    }
    for (const event of ['focus','input','compositionend']) input.addEventListener(event,refresh,{signal});
    input.addEventListener('blur',close,{signal});
    input.addEventListener('keydown',e=>{
      if (e.isComposing||e.keyCode===229) return;
      if (e.key==='Escape') {close();return;}
      if (e.key==='Enter'&&showing&&index>=0) {
        e.preventDefault();
        pick(menu.children[index].textContent);
        return;
      }
      if (!['ArrowDown','ArrowUp'].includes(e.key)||!menu.children.length) return;
      e.preventDefault();
      if (!showing) refresh();
      index=(index+(e.key==='ArrowDown'?1:-1)+menu.children.length)%menu.children.length;
      Array.from(menu.children).forEach((button,i)=>button.setAttribute('aria-selected',String(i===index)));
      input.setAttribute('aria-activedescendant',menu.children[index].id);
    },{signal});
    input.addEventListener('focus',()=>{
      const note=doc.createElement('small');
      note.dataset.businessClassification='';
      note.textContent='국세청 업종 목록을 불러오는 중이에요.';
      slot.append(note);
      pending??=Promise.resolve().then(readOptions).then(result=>{
        if (!Array.isArray(result?.[input.name])) throw Error('MISSING_OPTIONS');
        choices=result;
      });
      pending.then(()=>{
        if (signal?.aborted) return;
        note.remove();
        if (showing&&doc.activeElement===input&&!input.disabled) input.dispatchEvent(new win.Event('input',{bubbles:true}));
      }).catch(()=>{
        pending=null;
        if (!signal?.aborted) note.textContent='업종 목록을 불러오지 못했어요. 등록증에 적힌 명칭을 직접 입력해 주세요.';
      });
    },{once:true,signal});
    function reset() {
      close();
      win.clearTimeout(timer);
      menu.hidden=true;
      menu.replaceChildren();
    }
    signal?.addEventListener('abort',reset,{once:true});
    return reset;
  }

  const clear=inputs.map(bindSuggest);
  return ()=>clear.forEach(reset=>reset());
}

export function createBusinessVerification(root,{back,loadBusinessClasses}) {
  root.innerHTML = page;
  root.setAttribute('aria-labelledby','registration-heading');
  const notice = root.querySelector('.business-notice');
  const clearNotice = () => { notice.hidden = true; notice.textContent = ''; };
  const resetDate = bindOpeningDate(root, clearNotice);
  const check = root.querySelector('[data-action=verify-business]');
  const inputs = Array.from(root.querySelectorAll('.business-fields input'));
  const mask = root.querySelector('.business-number-mask');
  const resetChoices=loadBusinessClasses&&createBusinessClassification(root,loadBusinessClasses);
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
      if (e.defaultPrevented || e.key !== 'Enter' || e.isComposing || e.keyCode===229) return;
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
    resetChoices?.();
    for (const input of inputs) { input.value=''; error(input,''); }
    formatNumber(inputs[0],mask);
    clearNotice();
    resetDate();
  }
  return { show: clear, clear };
}
