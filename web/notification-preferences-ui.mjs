// Paint-only primitives are shared by button, checkbox and navigation owners.
// Their callers retain state, events, accessibility and variant dimensions.
export function createCommonControlPaint(doc){
 const win=doc.defaultView;
 if(win?.ORDER_COMMON_CONTROL_PAINT)return win.ORDER_COMMON_CONTROL_PAINT;
 const api={
  switchCss:`/* Transitions.dev Toggle (27). Initial and restored states are static.
   The native checkbox and the saved button use the same geometry and motion. */
.r3-switch-track{--r3-travel:14.66px;--r3-toggle-ease:cubic-bezier(.34,1.35,.64,1);position:relative;display:inline-block;box-sizing:border-box;width:44px;height:22px;flex:none;border-radius:99px;background:rgba(0,0,0,.12);transition:background 0ms var(--r3-toggle-ease);pointer-events:none}
[data-theme=dark] .r3-switch-track{background:rgba(255,255,255,.15)}
.r3-switch-thumb{position:absolute;inset:3.67px auto auto 3.67px;width:22px;height:14.67px;border-radius:99px;background:white;box-shadow:0 2px 6px #0000000d,0 4px 42px #0000000f;translate:0 0}
button[role=switch][data-on=true]>.r3-switch-track,input[role=switch]:checked+.r3-switch-track{background:var(--blue,#315de6)}
button[role=switch][data-on=true]>.r3-switch-track .r3-switch-thumb,input[role=switch]:checked+.r3-switch-track .r3-switch-thumb{translate:var(--r3-travel) 0}
@media(prefers-reduced-motion:no-preference){
 button[role=switch].is-init[data-on=true]>.r3-switch-track .r3-switch-thumb,input[role=switch].is-init:checked+.r3-switch-track .r3-switch-thumb{animation:r3-toggle-on 350ms var(--r3-toggle-ease) both}
 button[role=switch].is-init[data-on=false]>.r3-switch-track .r3-switch-thumb,input[role=switch].is-init:not(:checked)+.r3-switch-track .r3-switch-thumb{animation:r3-toggle-off 350ms var(--r3-toggle-ease) both}
}
@keyframes r3-toggle-on{0%{translate:0 0}55%{translate:calc(var(--r3-travel) + 1px) 0}80%,100%{translate:var(--r3-travel) 0}}
@keyframes r3-toggle-off{0%{translate:var(--r3-travel) 0}55%{translate:-1px 0}80%,100%{translate:0 0}}
@media(prefers-reduced-motion:reduce){.r3-switch-thumb{animation:none!important}}
@media(forced-colors:active){.r3-switch-track{forced-color-adjust:none;background:CanvasText}.r3-switch-thumb{background:Canvas}button[role=switch][data-on=true]>.r3-switch-track,input[role=switch]:checked+.r3-switch-track{background:Highlight}}
`,
  switchTrack(){
   const track=doc.createElement('span');track.className='r3-switch-track';track.setAttribute('aria-hidden','true');
   const thumb=doc.createElement('span');thumb.className='r3-switch-thumb';track.append(thumb);return track;
  },
  chevron({size=16,strokeWidth=1.5,linecap,linejoin,focusable}={}){
   const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
   const attrs={width:size,height:size,viewBox:'0 0 16 16',fill:'none',stroke:'currentColor','stroke-width':strokeWidth,'stroke-linecap':linecap,'stroke-linejoin':linejoin,focusable};
   for(const [name,value]of Object.entries(attrs))if(value!==undefined)svg.setAttribute(name,String(value));
   for(const [part,d]of [['top','M6 4L10 8'],['bot','M10 8L6 12']]){
    const path=doc.createElementNS(ns,'path');path.setAttribute('class','t-learn-arm t-learn-arm-'+part);path.setAttribute('d',d);svg.append(path);
   }
   return svg;
  }
 };
 if(win)win.ORDER_COMMON_CONTROL_PAINT=api;
 return api;
}

export function directionArrow(doc,direction){
    const directionNode = doc.createElement('span');
    directionNode.className = 'order-arrow-direction'; directionNode.dataset.direction = direction;
    directionNode.setAttribute('aria-hidden', 'true');
    const motion = doc.createElement('span'); motion.className = 't-learn-chevron';
    const svg = createCommonControlPaint(doc).chevron({size:20,strokeWidth:1.7,linecap:'round',linejoin:'round',focusable:'false'});
    motion.append(svg); directionNode.append(motion); return directionNode;
}

export function validNotificationPreferences(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 3 &&
    ['price', 'news', 'benefits'].every(key => Object.hasOwn(value, key) && typeof value[key] === 'boolean');
}

/** Optional notification consent is fetched with the settings and written only in
 * response to an explicit control change or retry. Browser push is separate. */
export function mountNotificationPreferences({container, adapter, signal, quiet=false, createCommonControlPaint, mountNotificationPush} = {}) {
  if (!container?.ownerDocument || typeof adapter?.request !== 'function') throw TypeError('NOTIFICATION_PREFERENCES_CONTEXT');
  const document = container.ownerDocument, window = document.defaultView, controller = new AbortController(), cleanups = [], inputs = new Map();
  const controlPaint = createCommonControlPaint(document);
  let disposed = false, loaded = false, pending = false, revision = 0, confirmed = null, retry = null, retryMode = 'load';
  const node = (tag, text, className) => {const result = document.createElement(tag); if (text !== undefined) result.textContent = text; if (className) result.className = className; return result;};
  const root = node('section', undefined, 'research-notification-preferences'); root.dataset.notificationPreferences = '';
  root.setAttribute('aria-label', '알림 수신 설정'); root.append(node('h2', '알림 수신 설정'));
  const fieldset = node('fieldset'), legend = node('legend', '받을 알림'); fieldset.append(legend); fieldset.hidden = true;
  for (const [key, label] of [['price', '시세 변동'], ['news', '소식'], ['benefits', '혜택']]) {
    const row = node('label', undefined, 'research-notification-preference'), input = node('input'); input.type = 'checkbox'; input.name = key; input.setAttribute('role', 'switch');
    const control = node('span', undefined, 'research-notification-switch'), track = controlPaint.switchTrack();
    input.dataset.notificationPreference = key; inputs.set(key, input); control.append(input, track); row.append(node('span', label), control); fieldset.append(row);
  }
  const status = node('p', '', 'research-notifications-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const actions = node('div', undefined, 'research-notification-preference-actions');
  const retryButton = node('button', '다시 시도', 'research-notifications-retry'); retryButton.type = 'button'; retryButton.dataset.notificationPreferencesRetry = ''; retryButton.hidden = true;
  const reloadButton = node('button', '최신 설정 확인', 'research-notifications-retry'); reloadButton.type = 'button'; reloadButton.dataset.notificationPreferencesReload = ''; reloadButton.hidden = true;
  actions.append(retryButton, reloadButton); root.append(fieldset, status, actions); container.append(root);
  const alive = () => !disposed && !controller.signal.aborted && root.parentNode === container;
  const listen = (target, type, callback) => {target.addEventListener(type, callback); cleanups.push(() => target.removeEventListener(type, callback));};
  // The provider owns the device state, separate from the three consent fields.
  function mountDevice({checked, onChange, state}) {
    const group = node('section', undefined, 'research-notification-push');
    group.dataset.notificationPush = ''; group.dataset.pushState = state;
    const toggle = node('button', '이 기기 알림', 'research-notification-preference');
    toggle.type = 'button'; toggle.dataset.notificationPushToggle = ''; toggle.dataset.notificationDevice = '';
    toggle.setAttribute('role', 'switch'); toggle.setAttribute('aria-label', toggle.textContent);
    toggle.style.cssText = 'width:100%;padding:0;margin:0;border:0;background:none;font:inherit;color:inherit;font-size:14px;line-height:1.5;cursor:pointer;gap:12px';
    fieldset.style.marginBottom = '0';
    toggle.append(controlPaint.switchTrack()); group.append(toggle); root.append(group);
    const paint = value => {toggle.dataset.on = String(value); toggle.setAttribute('aria-checked', String(value));};
    paint(checked);
    listen(toggle, 'click', () => {
      if (!alive() || group.parentNode !== root) return;
      const next = toggle.dataset.on !== 'true';
      if (!onChange(next)) return;
      toggle.classList.add('is-init'); paint(next);
    });
    return () => group.remove();
  }
  const mountPush = mountNotificationPush ?? adapter.mountNotificationPush;
  const pushControls = mountPush?.({container:root, adapter, signal:controller.signal, inline:true, mountDevice});
  const values = () => Object.fromEntries([...inputs].map(([key, input]) => [key, input.checked]));
  const setValues = value => {for (const [key, input] of inputs) {input.classList.remove('is-init'); input.checked = value[key];}};
  const busy = value => {pending = value; fieldset.disabled = value; retryButton.disabled = value; reloadButton.disabled = value; root.setAttribute('aria-busy', String(value));};
  const validResponse = value => Number.isSafeInteger(value?.revision) && value.revision >= 0 && validNotificationPreferences(value.preferences) &&
    (value.updatedAt === null || typeof value.updatedAt === 'string' && Number.isFinite(Date.parse(value.updatedAt)));
  const message = (error, phase = 'save') => phase === 'load' ? '수신 설정을 불러오지 못했어요. 선택은 유지했으니 다시 불러와 주세요.' :
    error?.message === 'NOTIFICATION_PREFERENCES_RESPONSE_INVALID' ? '저장 결과를 확인하지 못했어요. 선택은 유지했으니 다시 시도해 주세요.' :
    error?.message === 'REVISION_CONFLICT' ? '다른 창에서 설정이 변경됐어요. 선택을 유지한 채 최신 설정을 확인해 주세요.' :
      adapter.message?.(error) || error?.userMessage || '설정을 저장하지 못했어요. 선택은 유지했으니 다시 시도해 주세요.';
  async function load(preserveDraft = false) {
    if (!alive() || pending) return false;
    const draft = values(), changed = preserveDraft && confirmed ? [...inputs.keys()].filter(key => draft[key] !== confirmed[key]) : [];
    busy(true); retryButton.hidden = true; reloadButton.hidden = true; status.textContent = '수신 설정을 불러오는 중이에요.';
    try {
      const response = await adapter.request('/notification-preferences', null, controller.signal); if (!alive()) return false;
      if (!validResponse(response)) throw Error('NOTIFICATION_PREFERENCES_RESPONSE_INVALID');
      revision = response.revision; confirmed = {...response.preferences}; retry = null; loaded = true;
      setValues({...confirmed, ...Object.fromEntries(changed.map(key => [key, draft[key]]))}); fieldset.hidden = false;
      const unsaved = [...inputs.keys()].some(key => values()[key] !== confirmed[key]);
      status.textContent = unsaved ? '최신 설정을 불러왔어요. 선택한 변경은 아직 저장하지 않았어요.' : '';
      if (unsaved) {retryMode = 'save'; retryButton.textContent = '변경 저장'; retryButton.hidden = false;}
      return true;
    } catch (error) {
      if (alive()) {status.textContent = message(error, 'load'); retryMode = 'load'; retryButton.textContent = '다시 불러오기'; retryButton.hidden = false;}
      return false;
    } finally {if (alive()) busy(false);}
  }
  async function persist() {
    if (!alive() || pending || !loaded) return false;
    const submitted = values(), expectedRevision = revision, signature = JSON.stringify({expectedRevision, preferences: submitted});
    if (retry?.signature !== signature) retry = {signature, requestKey: window.crypto.randomUUID()};
    const request = {action: 'update', expectedRevision, requestKey: retry.requestKey, preferences: submitted};
    busy(true); retryButton.hidden = true; reloadButton.hidden = true; status.textContent = '수신 설정을 저장하는 중이에요.';
    try {
      const response = await adapter.request('/notification-preferences', request, controller.signal); if (!alive()) return false;
      if (!validResponse(response) || typeof response.updatedAt !== 'string' || response.revision !== expectedRevision + 1 || [...inputs.keys()].some(key => response.preferences[key] !== submitted[key])) throw Error('NOTIFICATION_PREFERENCES_RESPONSE_INVALID');
      revision = response.revision; confirmed = {...response.preferences}; retry = null; status.textContent = quiet?'':'수신 설정을 저장했어요.'; return true;
    } catch (error) {
      if (alive()) {
        status.textContent = message(error); retryMode = 'save'; retryButton.textContent = '다시 시도';
        if (error?.message === 'REVISION_CONFLICT') reloadButton.hidden = false; else retryButton.hidden = false;
      }
      return false;
    } finally {if (alive()) busy(false);}
  }
  for (const input of inputs.values()) listen(input, 'change', () => {input.classList.add('is-init'); void persist();});
  listen(retryButton, 'click', () => {if (retryMode === 'load') dispose.ready = load(loaded); else void persist();});
  listen(reloadButton, 'click', () => {dispose.ready = load(true);});
  function dispose() {
    if (disposed) return; disposed = true; controller.abort(); pushControls?.(); signal?.removeEventListener('abort', dispose);
    for (const cleanup of cleanups) cleanup(); if (root.parentNode === container) root.remove();
  }
  if (signal?.aborted) dispose(); else signal?.addEventListener('abort', dispose, {once: true});
  dispose.ready = disposed ? Promise.resolve(false) : load(); return dispose;
}

export const directionalControlsCss = `
:is(.t-acc-chevron,.ui-chevron,.obm-chevron,.t-learn-chevron) svg{color:var(--order-control-neutral,#617387)}
:is([data-complete=true]>.accordion-trigger,[aria-current=page],[aria-selected=true],.t-learn:hover) :is(.t-acc-chevron,.ui-chevron,.t-learn-chevron) svg{color:var(--order-control-active,#315de6)}
:is([data-order-error-stage=true]>.accordion-trigger,[data-error=true]>.accordion-trigger,[data-order-invalid=true]>.accordion-trigger,[aria-invalid=true]) :is(.t-acc-chevron,.ui-chevron) svg{color:var(--order-control-error,#d33443)}
:is(button:disabled,[aria-disabled=true]) :is(.t-acc-chevron,.ui-chevron,.t-learn-chevron) svg{color:var(--order-control-disabled,#8b95a1)}
:is(.btn.primary,.primary[aria-current=page]) .t-learn-chevron svg{color:inherit}
`;

export const sharedArrowCss=String.raw`/* Transitions.dev 24-learn-more-hover, pinned add5b467b13be16664d10fd888330ce2f3288b07.
   Existing semantic tokens are reused; only this product root supplies defaults. */
:is(#order-single,#guest-access,body[data-member-tools],body:has(>#member-view)){--learn-shift:2px;--learn-spread:8deg;--learn-in:350ms;--learn-out:350ms;--learn-ease:cubic-bezier(0.22,1,0.36,1)}
.t-learn-chevron {
  display: inline-flex;
  transform: translateX(0);
  transition: transform var(--learn-out) var(--learn-ease);
}
.t-learn-arm {
  transform-box: view-box;
  transform-origin: 10px 8px;
  vector-effect: non-scaling-stroke;
  transition: transform var(--learn-out) var(--learn-ease);
}
.t-learn:hover .t-learn-chevron { transform: translateX(var(--learn-shift)); transition-duration: var(--learn-in); }
.t-learn:hover .t-learn-arm { transition-duration: var(--learn-in); }
.t-learn:hover .t-learn-arm-top { transform: rotate(var(--learn-spread)); }
.t-learn:hover .t-learn-arm-bot { transform: rotate(calc(var(--learn-spread) * -1)); }
@media (prefers-reduced-motion: reduce) {
  .t-learn-chevron, .t-learn-arm { transition: none !important; }
}
.order-arrow-direction{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0;width:20px;height:20px}
.order-arrow-direction[data-direction=left]{transform:rotate(180deg)}
.order-arrow-direction svg{display:block;width:20px;height:20px;flex:none}
:is(#order-single,body[data-member-tools]) .t-learn:disabled .t-learn-chevron,:is(#order-single,body[data-member-tools]) .t-learn:disabled .t-learn-arm{transform:none}
`;
