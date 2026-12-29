import {mountNotificationPreferences} from './notification-preferences-ui.mjs';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const PREVIEW_LIMIT = 3, PAGE_SIZE = 20;
const CATEGORIES = Object.freeze({all: '전체', order: '주문', quote: '견적', delivery: '배송', price: '시세', news: '소식', benefit: '혜택', other: '기타'});

export function notificationCategory(item) {
  const aliases = {purchase: 'order', purchases: 'order', order: 'order', quote: 'quote', quotes: 'quote', delivery: 'delivery', shipment: 'delivery', price: 'price', price_change: 'price', news: 'news', notice: 'news', announcement: 'news', benefit: 'benefit', promotion: 'benefit'};
  const lookup = key => Object.hasOwn(aliases, key) ? aliases[key] : null;
  const declared = lookup(item?.category) || lookup(item?.type) || lookup(item?.kind);
  if (declared) return declared;
  if (item?.route === 'purchases') return ['DISPATCHED', 'RECEIVED'].includes(item.status) ? 'delivery' : 'order';
  return 'other';
}

const isNoticePost = item => ['news', 'benefit'].includes(notificationCategory(item)) || ['notices', 'announcements'].includes(item?.route);

/** Notification times always describe delivery, independently of read state. */
export function formatNotificationTime(createdAt, now = Date.now(), timeZone = 'Asia/Seoul') {
  const sent = new Date(createdAt), timestamp = sent.getTime();
  if (!Number.isFinite(timestamp)) return {label: '', full: '', iso: ''};
  const elapsed = Math.max(0, Number(now) - timestamp);
  const full = new Intl.DateTimeFormat('ko-KR', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(sent);
  const label = elapsed < MINUTE ? '지금' : elapsed < HOUR ? `${Math.floor(elapsed / MINUTE)}분 전` : elapsed < DAY ? `${Math.floor(elapsed / HOUR)}시간 전` :
    new Intl.DateTimeFormat('en-GB', {timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(sent);
  return {label, full, iso: sent.toISOString()};
}

function notificationItems(response) {
  if (!Array.isArray(response?.items)) throw Error('NOTIFICATIONS_RESPONSE_INVALID');
  const ids = new Set();
  const items = response.items.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) || !Number.isSafeInteger(item.revision) || item.revision < 0 ||
      typeof item.title !== 'string' || typeof item.body !== 'string' || typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt)) ||
      item.readAt != null && (typeof item.readAt !== 'string' || !Number.isFinite(Date.parse(item.readAt)))) throw Error('NOTIFICATIONS_RESPONSE_INVALID');
    ids.add(item.id); return {...item};
  });
  // Transport order is not part of the view contract. Preserve ties so a
  // refresh does not shuffle messages delivered at the same instant.
  return items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** The account preview and the full notification page share the same reader.
 * Opening a list never marks anything read; opening one message uses the
 * adapter's revision/idempotency contract before updating unread counts. */
const readersByAdapter=new WeakMap();
export function mountNotifications({container, adapter, signal, createCommonControlPaint, mountToolbarSelect, mountNotificationPush, bindToolbarMenu, mode = 'preview', showPreferences = false, streamlined = false, onReturn, initialCategory = 'all', initialFocusId, onCategory, detailOnly=false, selectedId=null, sampleDetail=false, onRequestDetail, onOpenAll, setUnread, now = () => Date.now(), timeZone = 'Asia/Seoul'} = {}) {
  if (!container?.ownerDocument || typeof adapter?.request !== 'function' || !['preview', 'full'].includes(mode)) throw TypeError('RESEARCH_NOTIFICATIONS_CONTEXT');
  const document = container.ownerDocument, window = document.defaultView, controller = new AbortController();
  const operations = new Map(), listeners = [], timestamps = new Map();
  let disposed = false, items = [], selected = null, category = Object.hasOwn(CATEGORIES,initialCategory)?initialCategory:'all', visible = PAGE_SIZE, loading = false, loadSequence = 0, clock = null;
  const node = (tag, text, className) => {const result = document.createElement(tag); if (text !== undefined) result.textContent = text; if (className) result.className = className; return result;};
  const root = node('section', undefined, 'research-notifications'); root.dataset.notificationsMode = mode; root.setAttribute('aria-label', '알림');
  const content = node('div', undefined, 'research-notifications-content');
  const navigation = node('div', undefined, 'research-notifications-navigation'); navigation.hidden = true;
  const heading = node('header', undefined, 'research-notifications-heading'), title = node('h1', '알림', 'research-notifications-title');
  if (mode === 'full') root.append(navigation);
  root.append(heading, content); container.replaceChildren(root);
  const preferences = mode === 'preview' && showPreferences ? mountNotificationPreferences({container: root, adapter, signal: controller.signal, quiet:streamlined, createCommonControlPaint, mountNotificationPush}) : null;
  const alive = () => !disposed && !controller.signal.aborted && root.parentNode === container;
  const listen = (element, type, callback) => {element.addEventListener(type, callback); listeners.push(() => element.removeEventListener(type, callback));};
  const status = node('p', '', 'research-notifications-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const message = error => error?.message === 'NOTIFICATIONS_RESPONSE_INVALID' ? '알림 목록을 확인하지 못했어요. 다시 시도해 주세요.' :
    error?.message === 'NOTIFICATION_RESPONSE_INVALID' ? '알림 확인 결과를 저장하지 못했어요. 다시 시도해 주세요.' :
      adapter.message?.(error) || error?.userMessage || '알림을 불러오지 못했어요. 다시 시도해 주세요.';
  const unread = () => items.filter(item => !item.readAt).length;
  function announce() {
    if (!alive()) return; const count = unread(); setUnread?.(count);
    root.dispatchEvent(new window.CustomEvent('research-notifications-state', {bubbles: true, detail: {unread: count}}));
  }
  function button(label, action, className, callback) {
    const result = node('button', label, className); result.type = 'button'; result.dataset.action = action;
    if (callback) listen(result, 'click', callback); return result;
  }
  function appendPreviewLink() {
    if (mode === 'preview' && typeof onOpenAll === 'function') content.append(button('알림 전체 보기', 'research-all-notifications', 'research-notifications-more', () => {if (alive()) onOpenAll();}));
  }
  function timestamp(item) {
    const result = node('time', '', 'research-notification-time'); result.dataset.notificationTime = item.id;
    timestamps.set(result, item.createdAt); updateTime(result, item.createdAt); return result;
  }
  function updateTime(element, createdAt) {
    const value = formatNotificationTime(createdAt, now(), timeZone);
    element.textContent = value.label; element.dateTime = value.iso;
    element.title = `발송 ${value.full}`; element.setAttribute('aria-label', `발송 ${value.full}`);
  }
  function updateTimes() {for (const [element, createdAt] of timestamps) if (root.contains(element)) updateTime(element, createdAt); else timestamps.delete(element);}
  function clearView() {
    for (const cleanup of listeners.splice(0)) cleanup(); timestamps.clear(); content.replaceChildren(); navigation.replaceChildren(); navigation.hidden = true; heading.replaceChildren(); heading.hidden = mode === 'preview';
    status.textContent = '';
  }
  function titleRow(item, tag = 'strong') {
    const header = node('span', undefined, 'research-notification-heading');
    header.append(node(tag, item.title, 'research-notification-title'), timestamp(item)); return header;
  }
  function open(item) {
    if (!alive()) return;
    if(!detailOnly&&onRequestDetail){onRequestDetail({id:item.id});return;}
    selected = item.id; renderDetail(item); void markRead(item);
  }
  let filterOffset = 0;
  function mountFilters() {
    const filters = node('div', undefined, 'research-notification-chips');
    filters.setAttribute('role', 'group'); filters.setAttribute('aria-label', '알림 종류');
    // Keep the page still when the last chip needs to come into view.
    const reveal = chip => {
      const rail = filters.getBoundingClientRect(), item = chip.getBoundingClientRect();
      if (item.left < rail.left) filters.scrollLeft += item.left - rail.left;
      else if (item.right > rail.right) filters.scrollLeft += item.right - rail.right;
    };
    // Let the browser pan touch gestures in either axis. Capture the original
    // mouse target so an ordinary click still reaches its button.
    let drag = null, dragged = false;
    listen(filters, 'pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged = false;
      if (event.pointerType !== 'mouse' || filters.scrollWidth <= filters.clientWidth) return;
      drag = {id:event.pointerId, x:event.clientX, offset:filters.scrollLeft};
      event.target.setPointerCapture(event.pointerId);
    });
    listen(filters, 'pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const distance = event.clientX - drag.x;
      if (!dragged && Math.abs(distance) < 5) return;
      dragged = true; filters.dataset.dragging = '';
      filters.scrollLeft = drag.offset - distance;
    });
    const finish = event => {
      if (drag?.id !== event.pointerId) return;
      drag = null; delete filters.dataset.dragging;
    };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(filters, event, finish);
    listen(filters, 'keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const chip = event.target;
      const target = {ArrowLeft:chip.previousElementSibling, ArrowRight:chip.nextElementSibling,
        Home:filters.firstElementChild, End:filters.lastElementChild};
      if (!Object.hasOwn(target, event.key)) return;
      event.preventDefault(); event.stopPropagation();
      target[event.key]?.focus({preventScroll:true});
    });
    for (const [value, label] of Object.entries(CATEGORIES)) {
      const chip = button(label, 'research-filter-notifications', 'research-notification-chip', event => {
        if (dragged && event.detail) {event.preventDefault(); event.stopPropagation(); return;}
        if (!alive()) return;
        reveal(chip);
        if (category === value) return;
        category = value; onCategory?.(value); visible = PAGE_SIZE; renderList();
        heading.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
      });
      chip.dataset.notificationFilter = value;
      chip.setAttribute('aria-pressed', String(category === value));
      listen(chip, 'focus', () => {if (!drag) reveal(chip);});
      filters.append(chip);
    }
    heading.append(filters); filters.scrollLeft = filterOffset;
    reveal(filters.querySelector('[aria-pressed="true"]'));
    listeners.push(() => {filterOffset = filters.scrollLeft;});
  }
  function renderList(focusId) {
    if (!alive()) return; selected = null; clearView();
    root.dataset.notificationView = 'list'; root.querySelector('[data-notification-preferences]')?.removeAttribute('hidden');
    heading.hidden = false;
    if (mode === 'full') {
      mountFilters();
    } else if (streamlined) {
      heading.append(node('h2','알림'));
    } else {
      const field = node('div', undefined, 'research-notification-filter'), select = node('select');
      select.setAttribute('aria-label', '알림 종류'); select.dataset.notificationFilter = '';
      for (const [value, name] of Object.entries(CATEGORIES)) {const option = node('option', name); option.value = value; select.append(option);}
      select.value = category; field.append(select); heading.append(field);
      if (mountToolbarSelect) listeners.push(mountToolbarSelect(select, bindToolbarMenu, 'order-notification-preview-kind'));
      // A handled listbox key belongs to the field, not the parent account menu.
      listen(field, 'keydown', event => {if (event.defaultPrevented) event.stopPropagation();});
      listen(select, 'change', () => {
        category = select.value; visible = PAGE_SIZE; renderList();
        (heading.querySelector('.order-toolbar-trigger') || heading.querySelector('[data-notification-filter]'))?.focus({preventScroll: true});
      });
    }
    const filtered = category === 'all' ? items : items.filter(item => notificationCategory(item) === category);
    if (!filtered.length) {content.append(node('p', category === 'all' ? '새 알림이 없어요.' : `${CATEGORIES[category]} 알림이 없어요.`, 'research-notifications-empty')); appendPreviewLink(); return;}
    const list = node('ul', undefined, 'research-notification-list');
    for (const item of filtered.slice(0, mode === 'preview' ? PREVIEW_LIMIT : visible)) {
      const row = node('li');
      const control = button(undefined, 'research-open-notification', 'research-notification-item', () => open(item));
      control.id = `order-notification-${mode}-${encodeURIComponent(item.id)}`;
      control.dataset.notificationId = item.id; control.dataset.read = String(!!item.readAt);
      control.append(titleRow(item), node('span', item.body, 'research-notification-summary')); row.append(control); list.append(row);
    }
    content.append(list);
    appendPreviewLink();
    if (mode === 'full' && visible < filtered.length) content.append(button('더 보기', 'research-more-notifications', 'research-notifications-more', () => {
      const firstNew = filtered[visible]?.id; visible += PAGE_SIZE; renderList(firstNew);
    }));
    if (focusId) [...list.querySelectorAll('[data-notification-id]')].find(element => element.dataset.notificationId === focusId)?.focus();
  }
  function returnToList(focusId, label = '알림') {
    const toolbar = node('div', undefined, 'research-notification-toolbar');
    const back = button(undefined, 'research-notification-back', 'research-notification-back t-learn', () => onReturn?onReturn():renderList(focusId));
    back.setAttribute('aria-label', '알림 목록으로 돌아가기');
    const direction = node('span', undefined, 'research-notification-back-direction'), motion = node('span', undefined, 't-learn-chevron');
    direction.setAttribute('aria-hidden', 'true');
    motion.append(createCommonControlPaint(document).chevron({size:20,strokeWidth:1.8,linecap:'round'}));
    direction.append(motion); back.append(direction);
    toolbar.append(back); if (mode === 'full') {navigation.hidden = false; navigation.append(toolbar);} else {toolbar.append(node('span', label, 'research-notification-detail-label')); content.append(toolbar);}
  }
  function renderDetail(item) {
    if (!alive()) return; clearView();
    const notice = isNoticePost(item); root.dataset.notificationView = notice ? 'notice' : 'detail'; if (mode === 'full') heading.append(title); title.textContent = notice ? '안내·소식' : '알림';
    root.querySelector('[data-notification-preferences]')?.setAttribute('hidden', ''); if(!detailOnly)returnToList(item.id, notice ? '안내·소식' : '알림');
    const detail = node('article', undefined, 'research-notification-detail'); detail.dataset.notificationDetail = item.id; detail.tabIndex = -1;
    if (notice) {detail.dataset.noticePost = item.id; detail.setAttribute('aria-label', '안내·소식 게시글');}
    detail.append(titleRow(item, 'h2'), node('p', item.body, 'research-notification-body')); content.append(detail, status);
    if (notice) content.append(button('안내·소식 게시판', 'research-notice-board', 'research-notifications-more', () => renderNoticeBoard(item.id)));
    const operation = operations.get(item.id); if (operation?.pending) detail.setAttribute('aria-busy', 'true');
    detail.focus();
  }
  function renderNoticeBoard(focusId) {
    if (!alive()) return; selected = null; clearView(); root.dataset.notificationView = 'board'; if (mode === 'full') heading.append(title); title.textContent = '안내·소식';
    root.querySelector('[data-notification-preferences]')?.setAttribute('hidden', ''); returnToList(focusId, '안내·소식');
    const board = node('section', undefined, 'research-notice-board'); board.setAttribute('aria-label', '안내·소식 게시판'); board.dataset.noticeBoard = '';
    if (mode !== 'full') board.append(node('h2', '안내·소식'));
    const list = node('ul', undefined, 'research-notification-list');
    for (const item of items.filter(isNoticePost)) {
      const row = node('li'), control = button(undefined, 'research-open-notice', 'research-notification-item', () => open(item));
      control.id = `order-notice-board-${mode}-${encodeURIComponent(item.id)}`;
      control.dataset.noticeId = item.id; control.dataset.read = String(!!item.readAt); control.append(titleRow(item), node('span', item.body, 'research-notification-summary')); row.append(control); list.append(row);
    }
    board.append(list); content.append(board);
    [...list.querySelectorAll('[data-notice-id]')].find(control => control.dataset.noticeId === focusId)?.focus();
  }
  async function markRead(item) {
    if (!alive() || item.readAt) return;
    let operation = operations.get(item.id);
    if (operation?.pending) return;
    if (!operation) {operation = {requestKey: window.crypto.randomUUID(), pending: false}; operations.set(item.id, operation);}
    operation.pending = true;
    const expectedRevision = item.revision;
    const detail = content.querySelector('[data-notification-detail]'); detail?.setAttribute('aria-busy', 'true');
    try {
      const result = await adapter.request('/notifications', {id: item.id, action: 'read', expectedRevision, requestKey: operation.requestKey}, controller.signal);
      if (!alive()) return;
      if (result?.id !== item.id || result.revision !== expectedRevision + 1 || typeof result.readAt !== 'string' || !Number.isFinite(Date.parse(result.readAt))) throw Error('NOTIFICATION_RESPONSE_INVALID');
      item.revision = result.revision; item.readAt = result.readAt; operations.delete(item.id); announce();
      for(const reader of readers)reader(item);
      for (const control of content.querySelectorAll('[data-notification-id]')) if (control.dataset.notificationId === item.id) control.dataset.read = 'true';
      if (selected === item.id) status.textContent = '';
    } catch (error) {
      if (alive() && selected === item.id) {
        status.textContent = message(error);
        const retry = button('다시 시도', 'research-retry-notification', 'research-notifications-retry', () => {retry.remove(); status.textContent = ''; void markRead(item);});
        status.after(retry);
      }
    } finally {
      operation.pending = false; if (alive() && selected === item.id) content.querySelector('[data-notification-detail]')?.removeAttribute('aria-busy');
    }
  }
  const articlePage = mode === 'full' && typeof onReturn === 'function';
  async function load() {
    if (!alive() || loading) return false; loading = true; const sequence = ++loadSequence;
    clearView();
    // Keep the list exit available while waiting, on failure and on retry.
    if (articlePage) returnToList();
    status.textContent = '알림을 불러오는 중이에요.'; content.append(status);
    try {
      const response = await adapter.request('/notifications', null, controller.signal);
      if (!alive() || sequence !== loadSequence) return false;
      items = notificationItems(response); announce();
      if(articlePage||detailOnly||selectedId||sampleDetail){
        const item=items.find(row=>row.id===selectedId)||(sampleDetail&&!selectedId?items[0]:null);
        clearView();
        if(item){selected=item.id;renderDetail(item);if(item.id===selectedId)void markRead(item);}
        else {
          content.append(node('p','선택한 알림을 확인할 수 없어요.','research-notifications-empty'));
          if(!detailOnly)returnToList();
        }
      }else renderList(initialFocusId);
      return true;
    } catch (error) {
      if (alive() && sequence === loadSequence) {
        status.textContent = message(error); content.append(button('다시 시도', 'research-retry-notifications', 'research-notifications-retry', () => {void load();}));
      }
      return false;
    } finally {if (sequence === loadSequence) loading = false;}
  }
  let readers=readersByAdapter.get(adapter);
  if(!readers){readers=new Set();readersByAdapter.set(adapter,readers);}
  const syncRead=acknowledged=>{
    if(!alive())return;
    const item=items.find(row=>row.id===acknowledged.id);if(!item||item.readAt)return;
    item.readAt=acknowledged.readAt;item.revision=acknowledged.revision;
    for(const row of content.querySelectorAll('[data-notification-id]'))if(row.dataset.notificationId===item.id)row.dataset.read='true';
    announce();
  };
  readers.add(syncRead);
  function dispose() {
    readers.delete(syncRead);
    if (disposed) return; disposed = true; controller.abort(); signal?.removeEventListener('abort', dispose);
    preferences?.();
    if (clock !== null) window.clearInterval(clock); for (const cleanup of listeners.splice(0)) cleanup(); timestamps.clear();
    if (root.parentNode === container) root.remove();
  }
  if (signal?.aborted) {dispose(); dispose.ready = Promise.resolve(false); return dispose;}
  signal?.addEventListener('abort', dispose, {once: true});
  clock = window.setInterval(() => {if (alive()) updateTimes();}, MINUTE);
  dispose.ready = load(); return dispose;
}

export const notificationCss = `
.research-notifications{color:var(--obm-text,#191c20);min-width:0}
.research-notifications[data-notifications-mode="full"]{max-width:720px;margin:0 auto;padding:20px 20px 40px}
@media(min-width:481px){.research-notifications[data-notifications-mode="full"]{padding-inline:var(--customer-inset,20px)}}
.research-notifications-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 20px}
.research-notifications[data-notifications-mode="preview"] .research-notifications-heading{justify-content:flex-end;margin-bottom:4px}
.research-notifications-heading[hidden]{display:none}
.research-notifications-title{margin:0;font-size:24px;font-weight:700;line-height:1.35}
.research-notification-filter{position:relative;display:block;flex:0 0 100px;min-width:0;margin:0;font-size:13px;color:var(--obm-text,#191c20)}
.research-notification-chips{display:flex;align-items:center;gap:6px;width:100%;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;user-select:none;-webkit-user-select:none}
.research-notification-chips::-webkit-scrollbar{display:none}
.research-notification-chips .research-notification-chip{display:block;flex:none;box-sizing:border-box;margin:0;min-width:56px;min-height:34px;padding:7px 12px;white-space:nowrap;border:0;border-radius:17px;box-shadow:none;background:#f2f4f7;color:#344054;font:inherit;font-size:13px;line-height:20px;font-weight:600;cursor:pointer}
@media(hover:hover){.research-notification-chips .research-notification-chip:hover{background:#e4e7ec}}
@media(max-width:529px){.research-notification-chips,.research-notification-chips .research-notification-chip{cursor:grab}}
.research-notification-chips[data-dragging],.research-notification-chips[data-dragging] .research-notification-chip{cursor:grabbing}
.research-notification-chips .research-notification-chip[aria-pressed=true]{background:var(--blue,#315de6);color:#fff}
@media(forced-colors:active){.research-notification-chips .research-notification-chip[aria-pressed=true]{border:2px solid Highlight}}
.research-notification-list{list-style:none;margin:0;padding:0;display:grid;gap:0}
.research-notification-list>li{margin:0;padding:0;min-width:0}
.research-notifications .research-notification-item{display:grid;grid-template-rows:auto auto;gap:6px;width:100%;min-height:0;padding:15px 0;margin:0;border:0;border-radius:0;box-shadow:none;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
.research-notification-list>li+li{border-top:1px solid var(--obm-separator,#e9e9e5)}
.research-notification-heading{display:flex;align-items:center;gap:12px;min-width:0}
.research-notification-title{display:block;min-width:0;flex:1;margin:0;font-size:14px;line-height:1.5;font-weight:650;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.research-notification-item[data-read="true"] .research-notification-title{font-weight:500}
.research-notification-item[data-read="true"] :is(.research-notification-title,.research-notification-summary){color:var(--obm-muted,#697078)}
.research-notification-time{display:block;flex:0 0 auto;font-size:11px;line-height:1.5;color:var(--obm-muted,#697078);font-variant-numeric:tabular-nums;white-space:nowrap}
.research-notification-summary{display:block;min-width:0;margin:0;font-size:13px;line-height:1.5;color:var(--obm-muted,#697078);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.research-notifications .research-notifications-more,.research-notifications .research-notifications-retry,.research-notification-preferences .research-notifications-more,.research-notification-preferences .research-notifications-retry{display:block;width:100%;margin:10px 0 0;padding:12px 8px;min-height:44px;border:0;border-radius:10px;box-shadow:none;background:var(--obm-hover,#f3f4f2);color:inherit;font:inherit;font-size:13px;line-height:20px;text-align:center;cursor:pointer}
.research-notifications-empty,.research-notifications-status{margin:12px 0;font-size:13px;line-height:1.6;color:var(--obm-muted,#697078)}
.research-notifications-status:empty{display:none}
.research-notification-toolbar{display:flex;align-items:center;gap:6px;min-height:36px;margin:0 0 16px}
.research-notifications .research-notification-back{display:flex;align-items:center;justify-content:center;flex:0 0 36px;width:36px;height:36px;min-height:0;margin:0 0 0 -8px;padding:8px;border:0;border-radius:0;box-shadow:none;background:transparent;color:inherit;cursor:pointer}
.research-notification-back-direction{display:inline-flex;transform:rotate(180deg)}
.research-notification-detail-label{font-size:14px;line-height:20px;font-weight:600}
.research-notifications[data-notifications-mode="full"] .research-notifications-navigation{margin:0 0 20px}
.research-notifications[data-notifications-mode="full"] .research-notifications-navigation .research-notification-toolbar{min-height:44px;margin:0}
.research-notifications[data-notifications-mode="full"]:not([data-notification-view="list"]){padding-top:0}
.research-notification-detail:focus{outline:none}
.research-notification-detail .research-notification-heading{align-items:flex-start}
.research-notification-detail .research-notification-title{white-space:normal;overflow:visible;font-size:17px;line-height:1.5;font-weight:650}
.research-notification-detail .research-notification-time{margin-top:4px}
.research-notification-body{margin:12px 0 0;font-size:14px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
.research-notifications button:focus-visible{outline:0}@media(forced-colors:active){.research-notifications button:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
.research-notifications [hidden]{display:none!important}
.research-notification-preferences{margin-top:26px;border-top:1px solid var(--obm-separator,#e9e9e5);padding-top:16px}
.research-notification-preferences h2{margin:0;font-size:14px;font-weight:600;line-height:24px}
.research-notification-preferences fieldset{border:0;padding:0;margin:14px 0}
.research-notification-preferences legend{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.research-notification-preference{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:44px;font-size:14px;line-height:1.5}
.research-notification-switch{position:relative;display:inline-flex;align-items:center;flex:none;width:44px;height:44px}
.research-notification-switch input{position:absolute;inset:0;z-index:1;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.research-notification-switch input:focus-visible+.r3-switch-track{outline:0}@media(forced-colors:active){.research-notification-switch input:focus-visible+.r3-switch-track{outline:2px solid Highlight;outline-offset:2px}}
.research-notification-switch input:disabled{cursor:progress}
.research-notification-switch input:disabled+.r3-switch-track{opacity:.65}
.research-notification-preferences-note{margin:12px 0 0;font-size:12px;line-height:1.6;color:var(--obm-muted,#697078)}
.research-notification-preference-actions{display:flex;gap:8px}
/* The list uses the shared 78px brand row and 44px global back row.
   A board with its own navigation only needs the brand row. */
#order-single:has(.research-notifications[data-notifications-mode="full"]:is([data-notification-view="detail"],[data-notification-view="notice"],[data-notification-view="board"])) #order-app-header[data-app-route="notifications"]{height:78px;padding-bottom:0}
#order-single:has(.research-notifications[data-notifications-mode="full"]:is([data-notification-view="detail"],[data-notification-view="notice"],[data-notification-view="board"])) #order-app-header[data-app-route="notifications"] [data-app-back]{display:none}
@media(hover:hover){.research-notification-item:hover .research-notification-title{text-decoration:underline;text-underline-offset:3px}.research-notifications-more:hover,.research-notifications-retry:hover{filter:brightness(.97)}}
:is(#order-single,body[data-member-tools]) .obm-panel .research-notifications :is(.research-notifications-heading,.research-notification-preferences) h2{font-size:var(--panel-label,16px);line-height:24px;font-weight:700;margin:0}
:is(#order-single,body[data-member-tools]) .obm-panel .research-notifications[data-notifications-mode=preview] .research-notifications-heading{justify-content:flex-start;margin:0}
:is(#order-single,body[data-member-tools]) .obm-panel [data-obm-page=notifications] .obm-heading{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;
