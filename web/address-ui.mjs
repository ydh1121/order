import {ADDRESS_FIELDS, addressStatus, addressFields, addressLines, isVerifiedAddress, isPlaceCandidate, addressCandidateKey, selectAddress} from './address-contract.mjs';
import {createAddressSearchService} from './address-service.mjs';

function addressChoiceRow(doc,address,icon) {
  const row = doc.createElement('button');
  row.type = 'button'; row.tabIndex = -1;
  row.className = 'ui-choice-row ui-choice-row--multiline';
  row.setAttribute('role', 'option'); row.setAttribute('aria-selected', 'false');
  if (icon) {
    const image = doc.createElement('span'); image.className = 'ui-choice-row__icon'; image.innerHTML = icon('search');
    row.append(image);
  }
  const copy = doc.createElement('span'); copy.className = 'ui-choice-row__copy';
  const place = isPlaceCandidate(address);
  const road = doc.createElement('span'); road.className = 'ui-choice-row__title'; road.textContent = place ? address.name : address.road; copy.append(road);
  for (const value of place ? [address.road,address.jibun].filter((value,index,all)=>value&&all.indexOf(value)===index) : [address.jibun,address.postal].filter(Boolean)) {
    const meta = doc.createElement('span'); meta.className = 'ui-choice-row__meta'; meta.textContent = value; copy.append(meta);
  }
  row.append(copy); return row;
}

function addressSuggestions(dialog, query, view, dismiss) {
  const menu = dialog.querySelector?.('#address-dropdown');
  if (!menu) return null;
  const field = query.closest('.ui-search-field'), scroll = dialog.querySelector('#address-scroll');
  const selected = dialog.querySelector('#address-selected'), footer = dialog.querySelector('footer');
  const viewport = view.visualViewport, native = typeof menu.showPopover === 'function';
  if (native) menu.setAttribute('popover', 'manual');
  let listening = null, reserved = 0;
  function position() {
    if (menu.hidden || !native) return;
    const height = viewport?.height || view.innerHeight, top = viewport?.offsetTop || 0;
    menu.style.width = field.getBoundingClientRect().width + 'px';
    // A new address has no detail rows beneath the field. Reserve just enough
    // space for a short list, keeping both footer actions outside the popover.
    const room = height * .92 - dialog.getBoundingClientRect().height + reserved - (scroll.scrollHeight - scroll.clientHeight);
    reserved = selected.hidden && room >= 56 ? Math.min(240, menu.scrollHeight + 2, room) : 0;
    field.parentElement.style.paddingBottom = reserved + 'px';
    const box = field.getBoundingClientRect(), bottom = Math.min(top + height, footer.getBoundingClientRect().top);
    const below = bottom - box.bottom - 12, above = box.top - top - 12;
    // Leave the approved six-pixel gap below the search field when a
    // keyboard is visible. Flip only if less than one row would be reachable.
    const up = !reserved && below < 56 && above > below;
    menu.dataset.side = up ? 'above' : 'below';
    Object.assign(menu.style, {left: box.left + 'px', top: (up ? Math.max(top + 60, box.top - 6) : box.bottom + 6) + 'px',
      maxHeight: Math.max(56, Math.min(320, up ? above : below)) + 'px'});
  }
  function close() {
    listening?.abort(); listening = null; reserved = 0;
    field.parentElement.style.removeProperty('padding-bottom');
    if (native && menu.matches(':popover-open')) menu.hidePopover();
    menu.hidden = true;
  }
  function sync() {
    if (!dialog.open || dialog.classList.contains('is-closing') || !menu.querySelector(':scope > :not([hidden])')) return close();
    if (menu.hidden) {
      menu.hidden = false; menu.scrollTop = 0;
      if (native) menu.showPopover();
      listening = new AbortController();
      const on = {signal: listening.signal, passive: true};
      scroll.addEventListener('scroll', position, on);
      for (const event of ['order-modal-viewport', 'transitionend', 'animationend']) dialog.addEventListener(event, position, on);
    }
    position();
  }
  function outside(event) {
    // Do not move a footer button between pointerdown and its click.
    if (!menu.contains(event.target) && !field.contains(event.target) && !footer.contains(event.target)) dismiss();
  }
  dialog.addEventListener('focusin', outside);
  dialog.addEventListener('pointerdown', outside);
  dialog.addEventListener('close', close);
  return {sync, close, get open() { return !menu.hidden; }};
}

/* One child transaction. Searches never mutate the parent, and confirmation only
 * returns address fields to the still-current parent editing generation. */
export function createAddressEditor({getParent, onConfirm, onInvalid = () => {}, service = createAddressSearchService(), shell = window.OrderModalShell, document: doc = document} = {}) {
  if (typeof getParent !== 'function' || typeof onConfirm !== 'function') throw new TypeError('ADDRESS_PARENT_CONTRACT_REQUIRED');
  const $ = id => doc.getElementById(id);
  const dialog = $('address-editor-dialog');
  const query = $('address-query'), list = $('address-results');
  const detail = $('address-detail'), dropoff = $('address-dropoff');
  let session = null, draft = addressFields({}), options = [], active = -1;
  let timer = null, controller = null, searchGeneration = 0, editingGeneration = 0;
  let composing = false, listOpen = false, explicitClear = false, confirming = false, baseline = '';
  let page = 1, hasMore = false, requestQuery = '', status = 'IDLE';
  let retryTask = null, selectedName = '';
  const dropdown = addressSuggestions(dialog, query, doc.defaultView, () => {
    if (session && !composing && status !== 'RESOLVING' && (dropdown.open || timer !== null)) dismissSuggestions();
  });
  const counts = {opened: 0, canceled: 0, confirmed: 0, stale: 0, searches: 0, discarded: 0};
  const normalize = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/gu, ' ');
  const snapshot = () => JSON.stringify({query: query.value, address: addressFields({...draft, detail: detail.value, dropoff: dropoff.value})});
  const selectionMatchesQuery = () => normalize(query.value) === normalize(draft.road);
  const isDirty = () => !!session && snapshot() !== baseline;
  const current = () => {
    const parent = getParent?.();
    return !!session && !!parent && parent.siteId === session.siteId && parent.generation === session.generation;
  };
  const mutate = fn => $('address-selected').hidden === !!draft.road && dialog.open && !dialog.classList.contains('is-closing') ? shell.resize(dialog, fn) : fn();
  const icon = name => window.OrderIcons.svg(name);
  function replaceIcon(id, name) {
    const container = doc.createElement('span'); container.innerHTML = icon(name);
    const svg = container.firstElementChild; if (!svg) return;
    svg.id = id; $(id).replaceWith(svg);
  }
  function abortSearch() {
    clearTimeout(timer); timer = null; searchGeneration++;
    controller?.abort(); controller = null;
  }
  function setError(message = '', {focus = false} = {}) {
    mutate(() => {
      $('address-search-field').dataset.error = String(!!message);
      query.setAttribute('aria-invalid', String(!!message));
      const error = $('address-error'); error.textContent = message; error.hidden = !message;
      if (message) query.setAttribute('aria-describedby', 'address-error');
      else query.removeAttribute('aria-describedby');
    });
    if (focus) { query.focus({preventScroll: true}); onInvalid(query); }
  }
  function setList(open) {
    listOpen = !!open && options.length > 0;
    list.hidden = !listOpen;
    $('address-next-page').hidden = !listOpen || !hasMore;
    dropdown?.sync();
    query.setAttribute('aria-expanded', String(listOpen));
    if (!listOpen) { active = -1; query.removeAttribute('aria-activedescendant'); }
  }
  function showStatus(text = '', {retry = false, loading = false} = {}) {
    const target = $('address-status'); target.textContent = text; target.hidden = !text;
    $('address-retry').hidden = !retry;
    query.setAttribute('aria-busy', String(loading));
    list.setAttribute('aria-busy', String(loading));
    dropdown?.sync();
  }
  function renderSelection() {
    const hasAddress = !!draft.road;
    $('address-selected').hidden = !hasAddress;
    $('address-detail-fields').hidden = !hasAddress;
    $('address-clear').hidden = !hasAddress;
    $('address-selected-title').textContent = selectionMatchesQuery() ? '선택한 주소' : '기존 선택 주소';
    const target = $('address-selected-lines'); target.replaceChildren();
    for (const value of [selectedName,...addressLines({...draft, detail: '', dropoff: ''})].filter(Boolean)) {
      const line = doc.createElement('span'); line.textContent = value; target.append(line);
    }
    detail.value = draft.detail; dropoff.value = draft.dropoff;
  }
  function renderOptions() {
    list.replaceChildren(); active = -1;
    for (const [index, address] of options.entries()) {
      const row = addressChoiceRow(doc,address,icon);
      row.id = `address-option-${index}`; row.dataset.addressOption = String(index);
      list.append(row);
    }
    setList(options.length > 0);
    $('address-next-page').hidden = !hasMore;
  }
  function setActive(index) {
    if (!options.length) return;
    mutate(() => setList(true));
    active = (index + options.length) % options.length;
    for (const item of list.querySelectorAll('[role="option"]')) item.setAttribute('aria-selected', String(Number(item.dataset.addressOption) === active));
    const chosen = $('address-option-' + active);
    query.setAttribute('aria-activedescendant', chosen.id);
    chosen.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
  }
  async function choose(index) {
    if (!current() || !options[index] || status === 'RESOLVING') return false;
    let candidate = options[index]; const name = isPlaceCandidate(candidate) ? candidate.name : '';
    if (name) {
      abortSearch(); const generation=searchGeneration,owner=session;
      controller=new AbortController(); const request=controller;
      retryTask=null; status='RESOLVING';
      mutate(()=>{showStatus('선택한 장소의 우편주소 확인 중…',{loading:true});$('address-next-page').hidden=true;});
      let result;try{result=await service.resolve(requestQuery,candidate,{signal:request.signal});}catch{result={status:'UNAVAILABLE'};}
      if(generation!==searchGeneration||session!==owner||!current()||request.signal.aborted){counts.discarded++;return false;}
      controller=null;
      if(result.status!=='OK'||!isVerifiedAddress(result.item)){
        status='UNAVAILABLE';retryTask={kind:'resolve',index};
        mutate(()=>{setList(true);showStatus('이 장소의 우편주소를 확인할 수 없습니다. 다시 시도하거나 다른 결과를 선택해 주세요.',{retry:true});});return false;
      }
      candidate=result.item;
    }
    try { draft = selectAddress({...draft, detail: detail.value, dropoff: dropoff.value}, candidate); }
    catch { return false; }
    abortSearch(); retryTask=null; selectedName=name; explicitClear = false; status = 'SELECTED';
    mutate(() => {
      query.value = draft.road; setList(false); hasMore = false; $('address-next-page').hidden = true;
      showStatus(); renderSelection();
    });
    setError(); detail.focus({preventScroll: true});
    return true;
  }
  async function search({next = false, retryPage} = {}) {
    if (!current() || composing || status==='LOADING' || status==='RESOLVING') return;
    const text = normalize(query.value);
    if (text.length < 2) return;
    abortSearch();
    const generation = searchGeneration, owner = session, requestedPage = retryPage ?? (next ? page + 1 : 1);
    const append = requestedPage>1 && text===requestQuery;
    controller = new AbortController(); const request = controller;
    status = 'LOADING'; retryTask=null; counts.searches++;
    mutate(() => { showStatus('검색 중…', {loading: true}); $('address-next-page').hidden = true; });
    let result;
    try { result = await service.search(text, {page: requestedPage, signal: request.signal}); }
    catch { result = {status: 'UNAVAILABLE', items: []}; }
    if (generation !== searchGeneration || session !== owner || !current() || request.signal.aborted) { counts.discarded++; return; }
    controller = null;
    if (result.status === 'ABORTED') return;
    if (result.status === 'OK' || result.status === 'EMPTY') {
      page = requestedPage; requestQuery = text; hasMore = result.hasMore === true;
      const incoming = (result.items || []).filter(item=>isPlaceCandidate(item)||isVerifiedAddress(item));
      const combined = append ? [...options, ...incoming] : incoming;
      options = [...new Map(combined.map(item => [addressCandidateKey(item), item])).values()];
      status = options.length ? 'RESULTS' : 'EMPTY';
      mutate(() => { renderOptions(); showStatus(options.length ? `${options.length}개 검색 결과` : result.reason==='NO_SELECTABLE_ADDRESSES' ? '선택 가능한 주소가 없습니다. 건물번호나 구체적인 장소명을 입력해 주세요.' : '검색 결과가 없습니다.'); });
    } else if (result.status === 'INVALID_REQUEST') {
      status = 'INVALID_REQUEST'; hasMore = false;
      mutate(() => { setList(false); showStatus('검색어는 한글 40자, 영문 80자 이내로 입력해 주세요.'); });
    } else {
      status = 'UNAVAILABLE'; retryTask={kind:'search',page:requestedPage};
      mutate(() => { setList(options.length>0); showStatus(append?'추가 결과를 불러오지 못했습니다. 다시 시도해 주세요.':'주소를 검색할 수 없습니다. 다시 시도해 주세요.', {retry: true}); });
    }
  }
  function dismissSuggestions() {
    abortSearch(); retryTask = null; status = options.length ? 'RESULTS' : 'EDITING';
    setList(false); showStatus();
  }
  function queueSearch(event) {
    if (!session) return;
    if (normalize(query.value)) explicitClear = false;
    abortSearch(); retryTask=null; options = []; hasMore = false; page = 1; requestQuery = '';
    setError();
    mutate(() => { setList(false); $('address-next-page').hidden = true; showStatus(); renderSelection(); });
    status = 'EDITING';
    if (!composing && !event?.isComposing && normalize(query.value).length >= 2) {
      timer = setTimeout(() => { timer = null; search(); }, event?.inputType === 'insertFromPaste' ? 0 : 150);
    }
  }
  function close(reason = 'cancel', {immediate = false} = {}) {
    if (!session && !dialog.open) return false;
    if (reason !== 'confirmed') counts.canceled++;
    session = null; confirming = false; composing = false; editingGeneration++;
    abortSearch(); dropdown?.close(); status = 'CLOSED';
    shell.close(dialog, {immediate});
    return true;
  }
  function confirm() {
    if (!session || confirming || !dialog.open) return false;
    if (!current()) { counts.stale++; close('stale'); return false; }
    draft = {...draft, detail: detail.value, dropoff: dropoff.value};
    if (status==='RESOLVING' || !explicitClear && (!isVerifiedAddress(draft) || !selectionMatchesQuery())) {
      setError('검색 결과에서 주소를 선택해 주세요.', {focus: true}); return false;
    }
    confirming = true;
    const owner = session;
    try {
      const result = onConfirm?.({siteId: owner.siteId, generation: owner.generation, address: addressFields(draft)});
      if (result === false || result?.ok === false) { confirming = false; return false; }
      counts.confirmed++; close('confirmed'); return true;
    } catch {
      confirming = false;
      mutate(() => showStatus('주소를 반영할 수 없습니다. 다시 시도해 주세요.'));
      return false;
    }
  }
  function open(trigger) {
    const parent = getParent?.();
    if (!parent?.siteId || parent.generation == null) return false;
    if (session && dialog.open && current()) { query.focus({preventScroll: true}); return true; }
    abortSearch(); editingGeneration++; counts.opened++;
    session = {siteId: parent.siteId, generation: parent.generation, epoch: editingGeneration};
    draft = addressFields(parent.site); options = []; active = -1; page = 1; hasMore = false; requestQuery = '';
    retryTask=null; selectedName=''; explicitClear = false; confirming = false; composing = false; status = 'IDLE';
    query.value = draft.road; setList(false); list.replaceChildren(); showStatus(); renderSelection(); setError();
    baseline = snapshot();
    $('address-next-page').hidden = true;
    replaceIcon('address-search-icon', 'search'); $('address-close').innerHTML = icon('close');
    $('address-retry').innerHTML = icon('refresh') + '<span>다시 검색</span>';
    shell.open(dialog, {variant: 'editor', contentSize: 'dynamic', history: true, returnFocus: trigger, initialFocus: draft.road ? detail : query});
    $('address-scroll').scrollTop = 0; shell.sync();
    return true;
  }
  const requestClose = (reason = 'cancel') => shell.requestClose(dialog, reason);
  shell.bind(dialog, reason => close(reason), {
    editable: true, isDirty, beforeClose: reason => reason !== 'escape' || !composing,
    onExitIntent() {
      // A discard prompt can outlive the debounce or an in-flight response.
      // Pause transport while retaining the text and previous selected address.
      abortSearch();
      if (status === 'EDITING' || status === 'LOADING' || status === 'RESOLVING') {
        status = 'EDITING';
        mutate(() => showStatus('', {retry: normalize(query.value).length >= 2 && !selectionMatchesQuery()}));
      }
    }
  });
  query.addEventListener('input', queueSearch);
  query.addEventListener('compositionstart', () => { composing = true; queueSearch(); });
  query.addEventListener('compositionend', () => {
    if (!composing && doc.activeElement !== query) return;
    composing = false; queueSearch();
  });
  query.addEventListener('blur', () => { composing = false; });
  query.addEventListener('click', () => {
    if (!session || composing || dropdown?.open || timer !== null) return;
    if (status === 'RESULTS' && normalize(query.value) === requestQuery) setList(true);
    else if (status === 'EDITING' && !selectionMatchesQuery()) search();
  });
  query.addEventListener('keydown', event => {
    if (event.isComposing || composing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown' && options.length) { event.preventDefault(); setActive(active + 1); }
    else if (event.key === 'ArrowUp' && options.length) { event.preventDefault(); setActive(active < 0 ? options.length - 1 : active - 1); }
    else if (event.key === 'Enter') { event.preventDefault(); if (listOpen && options.length) choose(active >= 0 ? active : 0); else if (status === 'EDITING') search(); }
  });
  // Consume one Escape at the top child only. Prevent the native cancel event and
  // parent keyboard handlers from handling the same keystroke a second time.
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || composing || event.keyCode === 229) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (listOpen || dropdown?.open || timer !== null) dismissSuggestions();
    else requestClose('escape');
  }, {capture: true});
  list.addEventListener('pointerdown', event => { if (event.target.closest('[data-address-option]')) event.preventDefault(); });
  list.addEventListener('click', event => { const item = event.target.closest('[data-address-option]'); if (item) choose(Number(item.dataset.addressOption)); });
  detail.addEventListener('input', () => { if (session) draft.detail = detail.value; });
  dropoff.addEventListener('input', () => { if (session) draft.dropoff = dropoff.value; });
  $('address-retry').addEventListener('click', () => retryTask?.kind==='resolve'?choose(retryTask.index):search({retryPage:retryTask?.page}));
  $('address-next-page').addEventListener('click', () => { if (hasMore && normalize(query.value) === requestQuery) search({next: true}); });
  $('address-clear').addEventListener('click', () => {
    if (!current()) return;
    abortSearch(); retryTask=null; selectedName=''; draft = addressFields({}); explicitClear = true; options = []; hasMore = false; status = 'CLEARED';
    mutate(() => { query.value = ''; setList(false); $('address-next-page').hidden = true; renderSelection(); showStatus(); });
    setError(); query.focus({preventScroll: true});
  });
  $('address-confirm').addEventListener('click', confirm);
  $('address-cancel').addEventListener('click', () => requestClose('cancel'));
  $('address-close').addEventListener('click', () => requestClose('close'));
  return Object.freeze({open, cancel: requestClose, invalidate: () => close('parent-invalidated', {immediate: true}), get isOpen() {return !!session && dialog.open;}, inspect: () => ({status, isOpen: !!session && dialog.open, dirty: isDirty(), selectionMatchesQuery: selectionMatchesQuery(), listOpen, active, page, options: options.length, searchGeneration, editingGeneration, counts: {...counts}, transport: service.inspect?.()})});
}

// Inline form controls share the product editors and address transport.
// A host supplying a search service retains ownership of its lifetime.
let nextFieldId = 0;
const noGrants = Object.freeze({ownershipVerified: false, mailboxVerified: false, orderApproved: false});
export function createFieldControls({document = globalThis.document, contact, searchService, addressConnected = true,
  fields = new Set(), prefix = 'order', errorClass = 'field-error'} = {}) {
  const view = document.defaultView ?? globalThis;
  const ownsSearch = !searchService;
  const emailOwners = new WeakMap(), phoneOwners = new WeakMap(), addressOwners = new WeakMap();
  let closed = false;
  const assertOpen = () => { if (closed) throw Error('REGULAR_SERVICES_CLOSED'); };
  contact ??= {
    phone: view.OrderPhone, email: view.OrderEmail, domain: view.OrderEmailDomain,
    mountEmail: input => view.OrderEmailUI.mount(input),
    suspendEmail: input => view.OrderEmailUI.instance(input).cancel(),
    disposeEmail: input => view.OrderEmailUI.instance(input)?.dispose()
  };
  const emit = (input, kind, state, callback) => {
    callback?.(state);
    const Event = document.defaultView?.CustomEvent ?? globalThis.CustomEvent;
    input.dispatchEvent(new Event(prefix + '-field-state', {bubbles: true, detail: {kind, ...state}}));
  };
  function rememberInput(input) {
    const attributes = [...input.attributes].map(attribute => [attribute.name, attribute.value]);
    if (!input.id) input.id = prefix + '-field-' + (++nextFieldId);
    return () => {
      for (const attribute of [...input.attributes]) input.removeAttribute(attribute.name);
      for (const [name, value] of attributes) input.setAttribute(name, value);
    };
  }
  function feedback(input, options = {}, mark = flag => input.setAttribute('aria-invalid', String(flag))) {
    const supplied = options.errorElement, target = supplied ?? document.createElement('span');
    if (!target.id) target.id = input.id + '-regular-error';
    const original = {text: target.textContent, hidden: target.hidden,
      describedBy: input.getAttribute('aria-describedby'), invalid: input.getAttribute('aria-invalid')};
    if (!supplied) {target.className = errorClass; target.hidden = true; target.setAttribute('role', 'status'); input.parentNode?.append(target);}
    let message = '';
    return {
      get: () => message,
      set(value = '') {
        message = String(value); target.textContent = message; target.hidden = !message; mark(!!message);
        const ids = new Set((original.describedBy ?? '').split(' ').filter(Boolean));
        if (message) ids.add(target.id);
        if (ids.size) input.setAttribute('aria-describedby', [...ids].join(' ')); else input.removeAttribute('aria-describedby');
        options.onError?.(message); return message;
      },
      dispose() {
        if (supplied) {target.textContent = original.text; target.hidden = original.hidden;} else target.remove();
        for (const [name, value] of [['aria-describedby', original.describedBy], ['aria-invalid', original.invalid]])
          if (value === null) input.removeAttribute(name); else input.setAttribute(name, value);
      }
    };
  }

  function mountEmail(input, options = {}) {
    assertOpen(); if (emailOwners.has(input)) return emailOwners.get(input);
    const restoreAttributes = rememberInput(input), control = contact.mountEmail(input), shell = input.parentNode;
    const readOnly = options.readOnly ?? input.readOnly;
    if (readOnly) {input.readOnly = true; contact.suspendEmail(input); input.setAttribute('aria-busy', 'false');}
    const error = feedback(input, options); let disposed = false, composing = false;
    const read = () => {
      const parsed = contact.email.parse(input.value), proof = disposed ? null : control.proof();
      return {kind: 'email', value: input.value, valid: !disposed && !composing && parsed.valid && contact.domain.isSuccess(proof),
        status: disposed ? 'UNAVAILABLE' : proof?.state ?? contact.domain.status(input.value).state,
        contract: parsed.contract, proof, composing, readOnly, pending: !disposed && control.pending, ...noGrants};
    };
    const changed = () => { if (!disposed) {error.set(''); emit(input, 'email', read(), options.onChange);} };
    const compositionStart = () => {composing = true; changed();}, compositionEnd = () => {composing = false; changed();};
    input.addEventListener('order-email-state', changed);
    input.addEventListener('compositionstart', compositionStart); input.addEventListener('compositionend', compositionEnd);
    const api = {
      kind: 'email', input, get: () => input.value, read, proof: () => disposed ? null : control.proof(),
      snapshot: () => ({kind: 'email', value: input.value, selection: {start: input.selectionStart,
        end: input.selectionEnd, direction: input.selectionDirection}}),
      set(value, {validate = options.autoValidate !== false} = {}) {
        if (disposed) return false; composing = false; control.reset(value?.value ?? value ?? '');
        if (readOnly) control.cancel(); else if (!validate) control.cancelPending(); error.set(''); return read();
      },
      restore(snapshot) {
        const state = api.set(snapshot?.value ?? snapshot, {validate: false});
        if (!disposed && snapshot?.selection) input.setSelectionRange(snapshot.selection.start, snapshot.selection.end, snapshot.selection.direction ?? 'none');
        return state;
      },
      async validate({expose = true, signal, force = false} = {}) {
        if (disposed || signal?.aborted) return {...read(), valid: false, discarded: true};
        if (readOnly) return {...read(), valid: false, reason: 'READ_ONLY_FIELD'};
        if (composing) return {...read(), valid: false, reason: 'INPUT_COMPOSING'};
        const cancel = () => control.cancelPending(); signal?.addEventListener('abort', cancel, {once: true});
        let result;
        try {result = await control.check(force);} finally {signal?.removeEventListener('abort', cancel);}
        const state = {...read(), discarded: !!result?.discarded || !!signal?.aborted || disposed};
        if (state.discarded) state.valid = false;
        if (expose && !disposed && !state.discarded) error.set(state.valid ? '' :
          !contact.email.parse(input.value).valid || contact.domain.isHard(result) ? '이메일 주소를 확인해 주세요.' : '이메일 확인이 안 돼요. 다시 시도해 주세요.');
        return state;
      },
      async commit(options) {const result = await api.validate(options); return {ok: result.valid, value: result.value, proof: result.proof, result, ...noGrants};},
      error(message) {if (arguments.length && !disposed) return error.set(message); return error.get();},
      cancel() {if (!disposed) control.cancelPending();},
      dispose() {
        if (disposed) return; disposed = true; input.removeEventListener('order-email-state', changed);
        input.removeEventListener('compositionstart', compositionStart); input.removeEventListener('compositionend', compositionEnd);
        contact.disposeEmail(input); error.dispose(); if (shell?.contains(input)) shell.replaceWith(input);
        restoreAttributes(); emailOwners.delete(input); fields.delete(api);
      }
    };
    emailOwners.set(input, api); fields.add(api); return api;
  }

  function mountPhone(input, options = {}) {
    assertOpen(); if (phoneOwners.has(input)) return phoneOwners.get(input);
    const existingShell = input.closest('.ui-phone-shell');
    const primary = existingShell?.querySelector('input');
    if (primary && primary !== input) return mountPhone(primary, options);
    const restoreAttributes = rememberInput(input);
    // This is the unmodified segmented/caret/IME adapter, not a second formatter.
    const control = contact.phone.mount(input);
    const error = feedback(input, options, flag => control.setInvalid(flag)); let disposed = false;
    const required = options.required ?? (input.required || input.getAttribute('aria-required') === 'true');
    const read = () => {
      const projection = control.projection({required}), composing = control.snapshot().composing;
      return {kind: 'phone', value: control.get(), valid: !disposed && !composing && projection.saveAllowed,
        status: disposed ? 'UNAVAILABLE' : projection.contract.status, contract: projection.contract,
        projection, composing, pending: false, proof: null, ...noGrants};
    };
    const changed = () => {if (!disposed) {error.set(''); emit(input, 'phone', read(), options.onChange);} };
    control.shell.addEventListener('order-phone-input', changed);
    const api = {
      kind: 'phone', input, get: control.get, read, proof: () => null,
      snapshot: () => ({kind: 'phone', value: control.get(), editor: control.snapshot()}),
      set(value) {if (disposed) return false; control.set(value?.value ?? value ?? ''); error.set(''); return read();},
      restore(snapshot) {
        const state = api.set(snapshot?.value ?? snapshot), mark = snapshot?.editor?.selection;
        if (!disposed && mark) {const part = control.parts[mark.index]; if (part && !part.hidden) part.setSelectionRange(mark.start, mark.end, mark.direction ?? 'none');}
        return state;
      },
      validate({expose = true} = {}) {
        if (!disposed) control.commit(); const result = read();
        if (expose && !disposed) error.set(result.valid ? '' : '전화번호를 확인해 주세요.'); return result;
      },
      commit(options) {const result = api.validate(options); return {ok: result.valid, value: result.value, result, ...noGrants};},
      error(message) {if (arguments.length && !disposed) return error.set(message); return error.get();},
      cancel() {},
      dispose() {
        if (disposed) return; const value = control.get(); disposed = true;
        control.shell.removeEventListener('order-phone-input', changed); error.dispose();
        if (control.shell.contains(input)) control.shell.replaceWith(input);
        input.value = value; restoreAttributes(); contact.forgetPhone?.(input); phoneOwners.delete(input); fields.delete(api);
      }
    };
    phoneOwners.set(input, api); fields.add(api); return api;
  }

  function mountAddress(elements, options = {}) {
    assertOpen(); const query = elements.query ?? elements.road;
    if (!query) throw TypeError('REGULAR_ADDRESS_QUERY_REQUIRED');
    if (addressOwners.has(query)) return addressOwners.get(query);
    searchService ??= createAddressSearchService();
    const restoreAttributes = rememberInput(query), error = feedback(query, {errorElement: elements.error, ...options});
    const list = elements.results ?? document.createElement('div'), ownList = !elements.results;
    if (!list.id) list.id = query.id + '-regular-results';
    list.setAttribute('role', 'listbox'); list.hidden = true; if (ownList) query.parentNode?.append(list);
    query.setAttribute('role', 'combobox'); query.setAttribute('aria-autocomplete', 'list');
    query.setAttribute('aria-controls', list.id); query.setAttribute('aria-expanded', 'false');
    let draft = addressFields(options.value ?? Object.fromEntries(ADDRESS_FIELDS.map(key => [key, elements[key]?.value ?? ''])));
    let selectedQuery = query.value || draft.road, currentOptions = [], requestQuery = '', page = 1, hasMore = false;
    let generation = 0, controller = null, timer = null, disposed = false, composing = false, cleared = false, active = -1;
    let status = 'IDLE', transportReason = addressConnected ? null : 'NOT_CONFIGURED';
    const listeners = [];
    const listen = (node, type, callback) => {if (node) {node.addEventListener(type, callback); listeners.push(() => node.removeEventListener(type, callback));}};
    const fieldsValue = () => addressFields({...draft,
      detail: elements.detail?.value ?? draft.detail, dropoff: elements.dropoff?.value ?? draft.dropoff});
    const read = () => {
      const value = fieldsValue(), changedQuery = query.value !== selectedQuery;
      const verdict = addressStatus(changedQuery ? {...value, providerId: ''} : value);
      return {kind: 'address', value, valid: !disposed && !composing && (verdict.valid || options.required === false && cleared),
        status: disposed ? 'CLOSED' : status, addressStatus: verdict, query: query.value,
        selected: verdict.valid, pending: status === 'LOADING' || status === 'RESOLVING',
        providerConnected: addressConnected, transportReason, page, hasMore, proof: null, ...noGrants};
    };
    const publish = () => {if (!disposed) emit(query, 'address', read(), options.onChange);};
    function setList(open) {
      list.hidden = !open; query.setAttribute('aria-expanded', String(!!open));
      if (!open) {active = -1; query.removeAttribute('aria-activedescendant');}
    }
    function cancel() {
      if (disposed) return;
      clearTimeout(timer); timer = null; generation++; controller?.abort(); controller = null;
      if (status === 'LOADING' || status === 'RESOLVING') status = 'EDITING';
      query.setAttribute('aria-busy', 'false');
    }
    function paintFields({setQuery = true} = {}) {
      for (const key of ADDRESS_FIELDS) if (elements[key] && elements[key] !== query) elements[key].value = draft[key];
      if (setQuery) query.value = draft.road; selectedQuery = query.value;
    }
    function renderOptions() {
      list.replaceChildren(); active = -1;
      for (const [index, candidate] of currentOptions.entries()) {
        const button = addressChoiceRow(document,candidate);
        button.id = list.id + '-' + index; button.dataset.regularAddressOption = String(index);
        list.append(button);
      }
      setList(currentOptions.length > 0);
    }
    async function search({next = false, signal} = {}) {
      if (disposed || composing || signal?.aborted) return {status: 'ABORTED', reason: 'CANCELLED', items: []};
      cancel(); const epoch = generation, raw = query.value, requestedPage = next && requestQuery === raw ? page + 1 : 1;
      controller = new AbortController(); const request = controller, abort = () => epoch === generation ? cancel() : request.abort();
      signal?.addEventListener('abort', abort, {once: true}); status = 'LOADING'; query.setAttribute('aria-busy', 'true'); publish();
      let result;
      try {result = await searchService.search(raw, {page: requestedPage, signal: request.signal});}
      finally {signal?.removeEventListener('abort', abort);}
      if (disposed || request.signal.aborted || epoch !== generation || raw !== query.value) return {...result, discarded: true};
      controller = null; query.setAttribute('aria-busy', 'false'); transportReason = result.reason;
      if (result.status === 'OK' || result.status === 'EMPTY') {
        const combined = requestedPage > 1 ? [...currentOptions, ...result.items] : result.items;
        currentOptions = [...new Map(combined.map(item => [addressCandidateKey(item), item])).values()];
        requestQuery = raw; page = requestedPage; hasMore = result.hasMore; status = currentOptions.length ? 'RESULTS' : 'EMPTY';
        renderOptions(); error.set('');
      } else {
        currentOptions = []; hasMore = false; status = result.status; setList(false);
        error.set(result.reason === 'NOT_CONFIGURED' ? '주소 검색 서비스가 아직 연결되지 않았습니다.' : result.status === 'INVALID_REQUEST' ? '검색어를 확인해 주세요.' : '주소를 검색할 수 없습니다. 다시 시도해 주세요.');
      }
      publish(); return result;
    }
    async function choose(index, {signal} = {}) {
      if (disposed || composing || !currentOptions[index] || signal?.aborted) return false;
      let candidate = currentOptions[index]; cancel(); const epoch = generation, raw = query.value;
      if (isPlaceCandidate(candidate)) {
        controller = new AbortController(); const request = controller, abort = () => epoch === generation ? cancel() : request.abort();
        signal?.addEventListener('abort', abort, {once: true}); status = 'RESOLVING'; query.setAttribute('aria-busy', 'true'); publish();
        let resolved;
        try {resolved = await searchService.resolve(requestQuery, candidate, {signal: request.signal});}
        finally {signal?.removeEventListener('abort', abort);}
        if (disposed || request.signal.aborted || epoch !== generation || raw !== query.value) return false;
        controller = null; query.setAttribute('aria-busy', 'false'); transportReason = resolved.reason;
        if (resolved.status !== 'OK') {status = resolved.status; error.set('선택한 장소의 우편주소를 확인할 수 없습니다.'); publish(); return false;}
        candidate = resolved.item;
      }
      try {draft = selectAddress(fieldsValue(), candidate);} catch {return false;}
      cleared = false; status = 'SELECTED'; paintFields(); setList(false); hasMore = false; error.set(''); publish(); return true;
    }
    function edited() {
      if (disposed) return; cancel(); currentOptions = []; hasMore = false; cleared = false; status = 'EDITING';
      setList(false); error.set(''); publish();
      if (!composing && options.autoSearch !== false) timer = setTimeout(() => {timer = null; search();}, options.debounceMs ?? 300);
    }
    listen(query, 'input', edited);
    listen(query, 'compositionstart', () => {composing = true; cancel(); setList(false);});
    listen(query, 'compositionend', () => {composing = false; edited();});
    listen(query, 'keydown', event => {
      if (composing || event.isComposing || event.keyCode === 229) return;
      if (['ArrowDown', 'ArrowUp'].includes(event.key) && currentOptions.length) {
        event.preventDefault(); active = (active + (event.key === 'ArrowDown' ? 1 : -1) + currentOptions.length) % currentOptions.length;
        setList(true); [...list.children].forEach((item, index) => item.setAttribute('aria-selected', String(index === active)));
        query.setAttribute('aria-activedescendant', list.children[active].id);
      } else if (event.key === 'Enter') {event.preventDefault(); !list.hidden && currentOptions.length ? choose(active < 0 ? 0 : active) : search();}
      else if (event.key === 'Escape' && !list.hidden) {event.preventDefault(); event.stopPropagation(); cancel(); setList(false);}
    });
    listen(list, 'pointerdown', event => {if (event.target.closest('[data-regular-address-option]')) event.preventDefault();});
    listen(list, 'click', event => {const button = event.target.closest('[data-regular-address-option]'); if (button) choose(Number(button.dataset.regularAddressOption));});
    for (const key of ['detail', 'dropoff']) listen(elements[key], 'input', publish);
    const api = {
      kind: 'address', input: query, read, get: fieldsValue, proof: () => null, search, choose,
      options: () => currentOptions.map(item => ({...item})),
      snapshot: () => ({kind: 'address', value: fieldsValue(), query: query.value}),
      set(value) {
        if (disposed) return false; cancel(); draft = addressFields(value?.value ?? value); cleared = false;
        currentOptions = []; hasMore = false; status = 'IDLE'; paintFields(); setList(false); error.set(''); publish(); return read();
      },
      restore(snapshot) {
        const result = api.set(snapshot?.value ?? snapshot);
        if (!disposed && typeof snapshot?.query === 'string') query.value = snapshot.query;
        return result && read();
      },
      clear() {if (disposed) return false; api.set({}); cleared = true; status = 'CLEARED'; publish(); return read();},
      validate({expose = true} = {}) {
        const state = read();
        if (expose && !disposed) error.set(state.valid ? '' : state.addressStatus.issue?.message ?? '검색 결과에서 주소를 선택해 주세요.');
        return state;
      },
      commit(options) {const result = api.validate(options); return {ok: result.valid, value: result.value, result, ...noGrants};},
      error(message) {if (arguments.length && !disposed) return error.set(message); return error.get();}, cancel,
      dispose() {
        if (disposed) return; cancel(); disposed = true; for (const cleanup of listeners) cleanup();
        error.dispose(); if (ownList) list.remove(); else {list.replaceChildren(); list.hidden = true;}
        restoreAttributes(); addressOwners.delete(query); fields.delete(api);
      }
    };
    if (options.value || draft.road) paintFields(); addressOwners.set(query, api); fields.add(api); return api;
  }

  return Object.freeze({mountEmail, mountPhone, mountAddress,
    dispose() {
      if (closed) return;
      closed = true;
      for (const field of [...fields]) field.dispose();
      if (ownsSearch) searchService?.close();
    }
  });
}
