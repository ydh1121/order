import {directionArrow} from './notification-preferences-ui.mjs';

export function identity({root,identity,mountAvatar}){
  const box=root.ownerDocument.createElement('header');
  box.className='account-identity';
  identity.before(box);box.append(identity);
  mountAvatar?.(box);
}

export function personal({root,form,current,signal,name,phone,mountAvatar}){
  form.className='account-personal-form';
  const group=title=>{
    const section=element(root,'fieldset','account-personal-section');
    section.append(element(root,'legend','',title));form.append(section);
    return section;
  };
  const basic=group('기본 정보'),picture=element(root,'div','account-picture');
  mountAvatar?.(picture);
  if(picture.querySelector('button'))basic.append(picture);
  basic.append(name);
  const contact=group('연락처');
  const row=element(root,'div','account-email-row'),summary=element(root,'dl','account-login-summary');
  const label=current.capabilities?.emailLogin===false?'연락 이메일':'로그인 이메일';
  const email=String(current.profile.email||'').trim();
  const value=element(root,'dd','','미등록');
  summary.append(element(root,'dt','',label),value);row.append(summary);
  if(email){
    const toggle=element(root,'button','account-email-toggle');
    toggle.type='button';
    const concealed=Array.from(email.split('@')[0]).slice(0,1).join('')+'•••@•••••';
    const show=visible=>{
      value.textContent=visible?email:concealed;
      toggle.setAttribute('aria-label',label+(visible?' 숨기기':' 보기'));
      toggle.replaceChildren(icon(root,visible?'conceal':'reveal'));
    };
    show(false);
    toggle.onclick=()=>{if(!signal?.aborted)show(value.textContent!==email);};
    row.append(toggle);
  }
  contact.append(row,phone);
}

export function element(parent,tag,className='',text){
  const node=parent.ownerDocument.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
}

export function icon(parent,name){
  const paths={
    phone:'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1M10 19h4',
    reveal:'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
    conceal:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 13 7M9 10q-1 6 5 5',
    desktop:'M2 4h20v13H2zM12 17v4M8 21h8',
    document:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
    done:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
    logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
    retry:'M4 10a8 8 0 1 1 2 8M4 4v6h6'
  };
  const ns='http://www.w3.org/2000/svg',doc=parent.ownerDocument;
  const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('account-symbol');path.setAttribute('d',paths[name]);svg.append(path);
  return svg;
}

export function showDevice(root,win){
  const agent=win.navigator.userAgent;
  const platform=/iPhone|iPod/.test(agent)?'iPhone':/iPad/.test(agent)?'iPad':
    /Android/.test(agent)?'Android':/Windows/.test(agent)?'Windows':/Macintosh/.test(agent)?'Mac':/Linux/.test(agent)?'Linux':'현재 기기';
  const browser=/Edg/.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':/SamsungBrowser/.test(agent)?'Samsung Internet':
    /Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'웹 브라우저';
  const card=element(root,'article','account-device');
  card.append(icon(root,/iPhone|iPad|Android/.test(platform)?'phone':'desktop'),
    element(root,'strong','',platform),element(root,'small','',browser),element(root,'span','','이 기기'));
  root.replaceChildren(card);
}

function presentIdentity({root,identity:summary,current,signal,adapter,profilePhoto}){
  identity({root,identity:summary,mountAvatar:box=>mountAvatar(root,box,current,signal,adapter,profilePhoto)});
}

function mountAvatar(root,box,current,signal,adapter,profilePhoto){
  const holder=element(root,'div','account-avatar');
  box.prepend(holder);
  const win=root.ownerDocument.defaultView;
  const photo=profilePhoto?.(win,adapter,current);
  const message=element(root,'small','account-avatar-note');
  message.setAttribute('role','status');
  if(box.classList.contains('account-identity'))box.after(message);else holder.after(message);
  if(win.ORDER_AVATAR_PICKER)win.ORDER_AVATAR_PICKER(holder,{src:photo?.read?.()||'',label:'프로필 사진',profile:true,signal,
    onChange(src){
      if(signal.aborted)return;
      message.textContent=photo?.write?.(src)??'';
    }});
  else holder.remove();
}

function provider(card,key,link,profile){
  const label=card.querySelector('strong'),body=element(card,'div','account-provider-meta');
  const mark=element(card,'span','account-provider-logo');mark.setAttribute('aria-hidden','true');
  if(['kakao','naver','google'].includes(key))mark.dataset.provider=key;
  else mark.hidden=true;
  body.append(label,...card.querySelectorAll('p'));
  const stamp=link?.connectedAt||link?.linkedAt||profile.connectedAt?.[key];
  if(typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))){
    const time=element(card,'time','',new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp))+' 연결');
    time.dateTime=stamp;body.append(time);
  }
  card.prepend(mark,body);
}

function presentPersonal({root,form,current,adapter,signal,name,phone,profilePhoto}){
  personal({root,form,current,signal,name,phone,mountAvatar:box=>mountAvatar(root,box,current,signal,adapter,profilePhoto)});
}

export const accountPresentation={identity:presentIdentity,personal:presentPersonal,provider};

// Approved standalone account fields, independent of the shell's document listeners.
const U=(()=>{
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = (name, size=22) => {
    const paths={close:'M6 6l12 12M18 6L6 18',back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',check:'M5 12l4 4L19 6',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',mail:'M3 5h18v14H3zM3 5l9 8 9-8',file:'M7 3h7l5 5v13H5V3zM14 3v6h5M8 13h8M8 17h6',upload:'M12 16V3M7 8l5-5 5 5M4 15v6h16v-6',lock:'M6 10h12v11H6zM8 10V6a4 4 0 0 1 8 0v4',bell:'M6 9a6 6 0 0 1 12 0v6l2 3H4l2-3zM10 21h4',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',deck:'M6 3h15v17H6zM3 7v15h14',settings:'M4 7h16M4 17h16M8 4v6M16 14v6',user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-3a8 8 0 0 1 16 0v3',building:'M4 21V3h12v18M16 10h4v11M7 7h6M7 11h6M7 15h6M9 21v-3h3v3',alert:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 7v6 M12 16v1',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',plus:'M12 4v16M4 12h16',calendar:'M4 5h16v16H4zM4 10h16M8 2v6M16 2v6'};
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.file}"/></svg>`;
  };
  const button=(text,action,kind='primary',extra='')=>`<button type="button" class="btn ${kind}" data-action="${esc(action)}" ${extra}>${text}</button>`;
  const fieldErrorIcon=`<span class="field-error-icon" aria-hidden="true">${icon('alert',18)}</span>`;
  let elementSequence=0;
  const uid=(prefix='field')=>`qa-${String(prefix).replace(/[^a-z0-9_-]/gi,'-')}-${++elementSequence}`;
  const field=(label,name,placeholder='',opts={})=>{
    const id=uid(name),isEmail=opts.type==='email'||/email/i.test(name),type=isEmail?'email':opts.type||'text';
    const hint=isEmail?'my@order.ooo':placeholder||label;
    const attributes=`id="${id}" name="${esc(name)}" placeholder="${esc(hint)}" autocomplete="${esc(opts.autocomplete||'off')}" ${opts.mode?`inputmode="${esc(opts.mode)}"`:''} ${opts.max?`maxlength="${esc(opts.max)}"`:''} ${opts.required?'required':''} ${opts.min!==undefined?`min="${esc(opts.min)}"`:''} ${opts.maximum!==undefined?`max="${esc(opts.maximum)}"`:''} ${opts.step!==undefined?`step="${esc(opts.step)}"`:''} aria-labelledby="${id}-label" aria-describedby="${id}-message${opts.help?' '+id+'-help':''}" aria-invalid="${!!opts.error}"`;
    const control=opts.multiline?`<textarea ${attributes} rows="${Number(opts.rows)||3}">${esc(opts.value??'')}</textarea>`:`<input ${attributes} type="${esc(type)}" value="${esc(opts.value??'')}">`;
    return `<label class="field is-floating t-input-wrap ${type==='date'?'is-date':''} ${opts.error?'is-error':''} ${opts.value?'has-value':''}" for="${id}"><span id="${id}-label" class="sr-only">${esc(label)}${opts.required?' 필수':''}</span><span class="input-shell t-input ${opts.error?'is-error is-shaking':''} ${opts.multiline?'is-multiline':''}">${control}<span class="float-caption" aria-hidden="true"><span class="float-hint">${esc(hint)}</span><span class="float-name">${esc(label)}${opts.required?'<b> *</b>':''}</span></span><span class="inline-field-state" aria-hidden="true">${esc(opts.error||'')}</span>${fieldErrorIcon}${opts.suffix?`<span class="field-suffix" aria-hidden="true">${esc(opts.suffix)}</span>`:''}${type==='password'?`<button type="button" class="field-icon" data-action="password-visibility" aria-label="비밀번호 표시" aria-controls="${id}" aria-pressed="false">${icon('eye',20)}</button>`:''}</span><span id="${id}-message" data-field-message data-help="${esc(opts.help||'')}" class="field-error sr-only" aria-live="polite">${esc(opts.error||'')}</span>${opts.help?`<span id="${id}-help" class="field-help">${esc(opts.help)}</span>`:''}</label>`;
  };
  function syncField(input) {
    if(!input)return;
    const wrap=input.closest('.field');wrap?.classList.toggle('has-value',!!input.value);
  }
  const errorTimers = new WeakMap();
  function showInputMessage(input, message) {
    const field = input.closest('.field');
    const display = field?.querySelector('.inline-field-state');
    if (!display) return;
    clearTimeout(errorTimers.get(input));
    display.textContent = message;
    field.classList.toggle('shows-message', Boolean(message));
    if (!message) return;
    const timer = setTimeout(() => {
      field.classList.remove('shows-message');
      errorTimers.delete(input);
    }, 1800);
    errorTimers.set(input, timer);
  }
  function setFieldError(input,message='') {
    if(!input)return;
    const wrap=input.closest('.field'),shell=input.closest('.input-shell');
    input.setAttribute('aria-invalid',String(!!message));
    wrap?.classList.toggle('is-error',!!message);shell?.classList.toggle('is-error',!!message);
    let feedback=wrap?.querySelector('[data-field-message]');
    if(wrap&&!feedback&&message){feedback=input.ownerDocument.createElement('span');feedback.id=uid('error');feedback.dataset.fieldMessage='';feedback.setAttribute('aria-live','polite');wrap.append(feedback);input.setAttribute('aria-describedby',((input.getAttribute('aria-describedby')||'')+' '+feedback.id).trim());}
    if(feedback){feedback.className='field-error sr-only';feedback.textContent=message;feedback.hidden=false;}
    showInputMessage(input,message);
    if(!message)shell?.classList.remove('is-shaking');
    syncField(input);
  }
  return {esc,button,field,syncField,setFieldError,fieldErrorIcon};
})();
export const {setFieldError,fieldErrorIcon}=U;
let panelSequence=0;
export function mountProfilePanel({id,container,signal,push,adapter,services,onNavigate,onLogout,beforeSwitch,presentation,register}){
  if(!['profile.account','profile.personal','profile.connections'].includes(id)||!container?.ownerDocument||typeof adapter?.request!=='function'||!services)throw Error('ACCOUNT_PANEL_CONTEXT');
  const document = container.ownerDocument, window = document.defaultView;
  const controller = new AbortController(), cleanups = [], fields = new Set(), sequence = ++panelSequence;
  let disposed = false, root = null;
  const alive = () => !disposed && !controller.signal.aborted && root?.parentNode === container;
  const node = (tag, value, className) => {
    const element = document.createElement(tag); if (value !== undefined) element.textContent = value;
    if (className) element.className = className; return element;
  };
  const listen = (target, type, callback) => {
    const wrapped = event => {if (alive()) callback(event);};
    target.addEventListener(type, wrapped); cleanups.push(() => target.removeEventListener(type, wrapped));
  };
  function dispose() {
    if (disposed) return; disposed = true; controller.abort(); signal?.removeEventListener('abort', dispose);
    for (const cleanup of cleanups) cleanup(); for (const field of fields) field.dispose(); fields.clear();
    if (root?.parentNode === container) root.remove();
  }
  if (signal?.aborted) {disposed = true; dispose.ready = Promise.resolve(false); return dispose;}
  signal?.addEventListener('abort', dispose, {once: true});
  root = node('section', undefined, 'research-account-panel'); root.dataset.researchAccountPanel = id;
  const status = node('p', '불러오는 중이에요.', 'muted'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  root.append(status); container.replaceChildren(root);
  const message = error => ({
    LAST_LOGIN_METHOD:'다른 로그인 방법을 등록한 뒤 해제해 주세요.',
    INVALID_LOGIN_PROVIDER:'이미 해제됐거나 연결을 확인할 수 없어요. 다시 열어 확인해 주세요.',
    DISCONNECT_NOT_CONFIRMED:'해제 결과를 확인하지 못했어요. 다시 시도해 주세요.',
    ACCOUNT_RESPONSE_INVALID: '저장 결과를 확인하지 못했어요. 입력을 보존했으니 다시 시도해 주세요.',
    NOTIFICATIONS_RESPONSE_INVALID: '알림 목록을 확인하지 못했어요. 다시 시도해 주세요.',
    NOTIFICATION_RESPONSE_INVALID: '읽음 처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'})[error?.message] || adapter.message?.(error) || error?.userMessage || '요청을 처리하지 못했어요. 입력을 보존했으니 다시 시도해 주세요.';
  function field(label, name, value, options = {}) {
    const holder = node('div'); holder.innerHTML = U.field(label, name, '', {value: value ?? '', ...options});
    const input = holder.querySelector('input'), ids = new Map();
    for (const element of holder.querySelectorAll('[id]')) {const previous = element.id; element.id = `research-account-${sequence}-${previous}`; ids.set(previous, element.id);}
    for (const element of holder.querySelectorAll('[for],[aria-labelledby],[aria-describedby],[aria-controls]')) {
      for (const attribute of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) if (element.hasAttribute(attribute))
        element.setAttribute(attribute, element.getAttribute(attribute).split(' ').map(value => ids.get(value) ?? value).join(' '));
    }
    U.syncField?.(input); listen(input, 'input', () => U.syncField?.(input));
    return {element: holder.firstElementChild, input};
  }
  function button(label, action, callback, kind = 'secondary') {
    const holder = node('div'); holder.innerHTML = U.button(U.esc(label), action, kind);
    const element = holder.firstElementChild; if (callback) listen(element, 'click', callback); return element;
  }
  function navigate(panel, title) {
    if (typeof push === 'function') push(panel, title);
    else onNavigate?.('profile', panel.slice('profile.'.length));
  }
  function mountReadonlyEmail(profile) {
    const email = field('이메일', 'email', profile.email, {type: 'email', autocomplete: 'email'});
    email.input.readOnly = true; root.append(email.element);
    const control = services.mountEmail(email.input, {readOnly: true, autoValidate: false}); fields.add(control);
    const note = node('p', '로그인에 사용하는 이메일이에요.', 'field-help');
    note.id = `research-account-${sequence}-email-note`;
    const describedBy = email.input.getAttribute('aria-describedby');
    email.input.setAttribute('aria-describedby', [describedBy, note.id].filter(Boolean).join(' ')); root.append(note);
    return control;
  }
  async function renderAccount() {
    const current = await adapter.request('/account', null, controller.signal); if (!alive()) return false;
    if (!Number.isSafeInteger(current?.revision) || current.revision < 0 || !current.profile || typeof current.profile !== 'object') throw Error('ACCOUNT_RESPONSE_INVALID');
    root.replaceChildren();
    function mountConnections(host) {
      const labels = {google: 'Google', kakao: '카카오', naver: '네이버', apple: 'Apple'};
      const providerOf = link => typeof link === 'string' ? link : link?.provider;
      let pending = false;
      function renderLinks(account, notice = '') {
        const links = Array.isArray(account.profile.connections) ? account.profile.connections.filter(link => providerOf(link) !== 'email') : [];
        host.replaceChildren();
        if (!links.length) host.append(node('p', '연결된 간편 로그인 계정이 없어요.', 'muted'));
        const actions = [];
        for (const link of links) {
          const provider = providerOf(link);
          if (typeof provider !== 'string') continue;
          const title = Object.hasOwn(labels,provider) ? labels[provider] : provider;
          const card = node('article', undefined, 'ops-panel account-provider');
          card.append(node('strong', title));
          if (typeof link?.email === 'string') card.append(node('p', link.email, 'muted'));
          presentation?.provider(card,provider,link,account.profile);
          host.append(card);
          if (account.capabilities?.lastLogin?.includes(provider)) {
            card.append(node('p','유일한 로그인 방법이에요. 다른 방법을 등록한 후 해제해 주세요.','muted'));
          }
          if (!Object.hasOwn(labels,provider) || !Array.isArray(account.capabilities?.disconnect) || !account.capabilities.disconnect.includes(provider)) continue;
          const requestKey = window.crypto.randomUUID();
          const ask = button('연결 해제','research-disconnect',()=>{
            for (const action of actions) action.disabled = true;
            ask.hidden = true; confirmation.hidden = false; cancel.focus();
          });
          ask.setAttribute('aria-label',title+' 연결 해제'); actions.push(ask);
          const confirmation = node('div'); confirmation.hidden = true;
          confirmation.append(node('p', title+'로 로그인할 수 없게 돼요. 연결을 해제할까요?'));
          const controls = node('div',undefined,'mf-actions');
          const cancel = button('취소','research-disconnect-cancel',()=>{
            if (pending) return;
            confirmation.hidden = true; ask.hidden = false; status.textContent = '';
            for (const action of actions) action.disabled = false;
            ask.focus();
          });
          const confirm = button('해제하기','research-disconnect-confirm',async()=>{
            if (pending || confirmation.hidden) return;
            pending = true; confirm.disabled = cancel.disabled = true; status.textContent = '연결 해제 중이에요.';
            try {
              const result = await adapter.request('/account',{action:'disconnect',provider,expectedRevision:account.revision,requestKey},controller.signal);
              if (!alive()) return;
              if (result?.revision !== account.revision+1 || result.state !== 'ACTIVE' || !Array.isArray(result.profile?.connections) ||
                  result.profile.connections.some(item=>providerOf(item)===provider)) throw Error('DISCONNECT_NOT_CONFIRMED');
              // Refresh capabilities too. The remaining link may now be the only sign-in.
              const saved = await adapter.request('/account',null,controller.signal);
              if (!alive()) return;
              if (saved?.revision !== result.revision || !Array.isArray(saved.profile?.connections) ||
                  saved.profile.connections.some(item=>providerOf(item)===provider)) throw Error('DISCONNECT_NOT_CONFIRMED');
              renderLinks(saved,title+' 연결을 해제했어요.');status.focus();
            } catch (error) {if (alive()) status.textContent = message(error);}
            finally {pending = false; if (alive()) confirm.disabled = cancel.disabled = false;}
          });
          controls.append(cancel,confirm); confirmation.append(controls); card.append(ask,confirmation);
        }
        status.tabIndex = -1; status.textContent = notice; host.append(status);
      }
      renderLinks(current);
      return true;
    }
    if (id === 'profile.connections') return mountConnections(root);
    if (id === 'profile.account') {
      const identity=node('dl',undefined,'account-login-summary');identity.append(node('dt',current.capabilities?.emailLogin===false?'연락 이메일':'로그인 이메일'),node('dd',current.profile.email||'—'));root.append(identity);
      presentation?.identity({root,identity,current,signal:controller.signal,adapter,profilePhoto:presentation.profilePhoto});
      adapter.mountAccountSwitcher?.(root,current,controller.signal,beforeSwitch);
      const actions = node('div', undefined, 'mf-actions');
      if(!presentation)actions.append(button('개인정보', 'research-open-personal', () => navigate('profile.personal', '개인정보')),
        button('간편 로그인', 'research-open-connections', () => navigate('profile.connections', '간편 로그인')));
      root.append(actions);
      register?.(actions,button,controller);
      if(presentation) {
        const links=node('section', undefined, 'account-connections');
        const methods=node('section',undefined,'account-methods');
        methods.append(node('h3','간편 로그인','account-section-label'),links);
        root.append(methods);
        mountConnections(links);
        const devices=button('연결된 기기','research-devices',()=>{
          if(push)push('profile.sessions','연결된 기기',devices);
          else onNavigate?.({screen:'account-settings',state:'sessions'});
        });
        const arrow=node('span',undefined,'obm-chevron');
        arrow.dataset.orderArrowEnhanced='right';
        arrow.append(directionArrow(document,'right'));
        arrow.setAttribute('aria-hidden','true');
        devices.className='obm-row t-learn';
        devices.replaceChildren(node('span','연결된 기기','obm-label'),arrow);
        root.append(devices);
      }
      const sessionActions = node('div',undefined,'account-session-actions');
      if (!presentation && typeof onLogout === 'function') {
        const logout = button('로그아웃','research-logout',async()=>{
          logout.disabled = true;
          try {await onLogout();}
          finally {if (alive()) logout.disabled = false;}
        });
        sessionActions.append(logout);
      }
      if (current.state==='ACTIVE' && current.capabilities?.emailLogin && typeof onNavigate === 'function') {
        sessionActions.append(button('이메일 계정 탈퇴','research-withdraw',()=>onNavigate({screen:'account-settings',state:'withdraw'})));
      }
      if (sessionActions.childElementCount) root.append(sessionActions);
      return true;
    }
    if(!presentation)mountReadonlyEmail(current.profile);
    const form = node('form'), name = field('이름', 'name', current.profile.name, {max: 80, required: true, autocomplete: 'name'});
    const phone = field(presentation?'전화번호 (선택)':'전화번호', 'phone', current.profile.phone, {type: 'tel', autocomplete: 'tel'});
    form.noValidate = true; form.append(name.element, phone.element); root.append(form);
    const phoneControl = services.mountPhone(phone.input, {required: false}); fields.add(phoneControl);
    let revision = current.revision, pending = false, retry = null;
    const save = button(presentation?'변경사항 저장':'저장', 'research-save-profile', persist, 'primary');
    const values = () => ({name:name.input.value, phone:phoneControl.get()});
    let saved = values(), reset;
    const changed = () => name.input.value.trim() !== saved.name.trim() || phoneControl.get() !== saved.phone;
    const refresh = () => {
      save.disabled = pending || Boolean(presentation && !changed());
      if (reset) reset.disabled = save.disabled;
    };
    status.textContent = '';
    if(presentation){
      presentation.personal({root,form,current,adapter,profilePhoto:presentation.profilePhoto,signal:controller.signal,name:name.element,phone:phone.element});
      reset = button('되돌리기','research-reset-profile',()=>{
        if(pending)return;
        name.input.value=saved.name;phoneControl.set(saved.phone);
        U.setFieldError(name.input,'');U.syncField?.(name.input);U.syncField?.(phone.input);
        status.textContent='';refresh();name.input.focus();
      });
      const actions=node('div',undefined,'account-edit-actions');
      actions.append(reset,save);form.append(actions,status);
      const edit = () => {if(!pending)status.textContent='';refresh();};
      listen(name.input,'input',()=>{U.setFieldError(name.input,'');edit();});
      listen(phone.element,'order-phone-input',edit);
      listen(phone.element,'input',edit);
      refresh();
    }else form.append(save,status);
    listen(form, 'submit', event => {event.preventDefault(); persist();});
    async function persist() {
      if (!alive() || pending || (presentation&&!changed())) return;
      const nameError = !name.input.value.trim() ? '이름을 입력해 주세요.' : name.input.value.length > 80 ? '이름은 80자 이내로 입력해 주세요.' : '';
      U.setFieldError(name.input, nameError);
      const phoneResult = await phoneControl.commit(); if (!alive() || pending) return;
      if (nameError || !phoneResult.ok) {if (nameError) name.input.focus(); else phone.input.focus(); return;}
      // The DOM primary input is only one segment. Persist the original
      // adapter's full number, never phone.input.value.
      const submitted = values(), expectedRevision = revision;
      const signature = JSON.stringify({expectedRevision, profile: submitted});
      if (retry?.signature !== signature) retry = {signature, requestKey: globalThis.crypto.randomUUID()};
      pending = true; refresh(); form.setAttribute('aria-busy','true'); status.textContent = '저장 중이에요.';
      try {
        const result = await adapter.request('/account', {action: 'update', expectedRevision, requestKey: retry.requestKey, profile: submitted}, controller.signal);
        if (!alive()) return;
        if (result?.revision !== expectedRevision + 1 || result.profile?.name !== submitted.name.trim() || result.profile?.phone !== submitted.phone.trim()) throw Error('ACCOUNT_RESPONSE_INVALID');
        revision = result.revision; retry = null;
        saved = {name:result.profile.name,phone:result.profile.phone};
        const unchanged = name.input.value === submitted.name && phoneControl.get() === submitted.phone;
        if (unchanged) {name.input.value = result.profile.name; phoneControl.set(result.profile.phone); U.syncField?.(name.input); U.syncField?.(phone.input);}
        status.textContent = unchanged ? '저장했어요.' : '앞선 내용을 저장했어요. 새로 입력한 내용은 아직 저장되지 않았어요.';
      } catch (error) {if (alive()) status.textContent = message(error);}
      finally {pending = false; if (alive()) {form.removeAttribute('aria-busy');refresh();}}
    }
    return true;
  }
  dispose.ready = renderAccount().catch(error => {
    if (alive()) {status.textContent = message(error); if (status.parentNode !== root) root.append(status);} return false;
  });
  return dispose;
}
