// Product-owned business directory form and client. Transport/session is injected.
export function bootBusinessDirectory(connect,regions,options={}){
 const root=options.root||document,adapter=options.adapter,controller=new AbortController(),signal=controller.signal;
 const connected=typeof adapter?.roleRequest==='function';
 const $=id=>root.querySelector('[data-business-ref="'+id+'"]')||root.querySelector('#'+id),form=$('business-form'),status=$('business-status');
 let alive=true;
 let draftId=crypto.randomUUID();
 const fields=['name','road','postal','detail','contactName','contactPhone','storePhone','email','dropoff'];
 const folders=options.folders,bridge=options.fieldBridge;
 let records=[],editing=null,pending=false,request=null,initialFolder=folders?.value();
 let confirmation=null;
 const ask=(message,container)=>{
  if(!alive)return Promise.resolve(false);
  if(typeof options.ask==='function')return options.ask(message);
  if(confirmation)return confirmation.promise;
  // A retained panel may need to ask on the visible page. It must never
  // attach to the dialog shell of a different, suspended calculator.
  const shell=options.confirmActions?null:window.OrderModalShell;
  if(!shell&&!bridge)return Promise.resolve(confirm(message));
  const origin=document.activeElement;
  let settle;const promise=new Promise(done=>{settle=done;});
  const dialog=document.createElement('dialog');dialog.setAttribute('aria-label',message);
  const title=document.createElement(bridge?'h2':'strong');title.textContent=message;
  const cancel=document.createElement('button');cancel.type='button';cancel.className='ui-transaction-action';cancel.textContent='취소';
  const accept=document.createElement('button');accept.type='button';accept.className='ui-transaction-action ui-transaction-action--primary';accept.textContent='확인';
  if(bridge){
   dialog.className='business-confirm q1-sku-dialog q1-confirm ui-transaction-group oq-dialog';dialog.setAttribute('role','alertdialog');
   title.className='oq-dialog-title';cancel.classList.add('oq-choice');accept.classList.add('oq-choice');
   if(options.confirmActions)[cancel.dataset.action,accept.dataset.action]=options.confirmActions;
   dialog.append(title,cancel,accept);
  }else{
   dialog.className='q4-regular-dialog ui-compact-confirm';
   const panel=document.createElement('div');panel.className='q4-regular-panel';
   const head=document.createElement('header');head.className='q4-regular-head';head.append(title);
   const footer=document.createElement('footer');footer.className='q4-regular-actions ui-transaction-group';
   footer.append(cancel,accept);panel.append(head,footer);dialog.append(panel);
  }
  const finish=value=>{
   if(confirmation?.promise!==promise)return;
   confirmation=null;
   const after=()=>{dialog.remove();if(!shell&&origin?.isConnected)origin.focus({preventScroll:true});settle(value);};
   if(shell)shell.close(dialog,{after});else after();
  };
  confirmation={promise,finish};accept.onclick=()=>finish(true);
  if(shell){
   document.body.append(dialog);
   cancel.onclick=()=>shell.requestClose(dialog,'cancel');
   shell.bind(dialog,()=>finish(false));
   shell.open(dialog,{variant:'compact',role:'confirm',history:true,returnFocus:origin,initialFocus:()=>cancel});
  }else{
   cancel.onclick=()=>finish(false);dialog.oncancel=event=>{event.preventDefault();finish(false);};
   dialog.onkeydown=event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();finish(false);}
    else if(event.key==='Tab'&&event.shiftKey&&document.activeElement===cancel){event.preventDefault();accept.focus();}
    else if(event.key==='Tab'&&!event.shiftKey&&document.activeElement===accept){event.preventDefault();cancel.focus();}
   };
   const target=container?.ownerDocument===document&&container.isConnected?container:root;
   target.prepend(dialog);
   if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
   cancel.focus({preventScroll:true});
  }
  return promise;
 };
 const option=(value,label)=>{const el=document.createElement('option');el.value=value;el.textContent=label;return el;};
 $('region-root').append(...regions.listRegionRoots().map(r=>option(r.code,r.label)));
 // The toolbar also dispatches change to display a restored selection.
 let leafRoot;
 function leaves(value=''){$('region-leaf').replaceChildren(option('','시·군·구 선택'));const root=$('region-root').value,items=regions.listRegionLeaves(root);leafRoot=root;$('region-leaf').append(...(items.length?items:[{code:root,label:root?$('region-root').selectedOptions[0].textContent:''}]).filter(r=>r.code).map(r=>option(r.code,r.label)));$('region-leaf').value=value;}
 $('region-root').onchange=()=>{if($('region-root').value!==leafRoot)leaves();};
 function edit(record,focus=true){if(!alive)return;editing=record;draftId=record?.id||crypto.randomUUID();request=null;form.reset();folders?.restore(record?.profile||{});initialFolder=folders?.value();if(bridge)bridge.restore(record?.profile||{},draftId);else for(const key of fields)$('business-'+key).value=record?.profile[key]||'';$('region-root').value=record?.profile.regionSelection?.rootCode||'';leaves(record?.profile.regionSelection?.leafCode||'');$('business-title').textContent=record?'사업장 수정':'사업장 등록';$('business-delete').hidden=!record;status.textContent='';if(focus){options.onEdit?.(record);$('business-name').focus();}}
 async function cancelEdit(){if(!alive||pending)return false;if(dirty()&&!await ask('저장하지 않은 사업장 입력을 닫을까요?'))return false;if(!alive||pending)return false;edit(null,false);options.onCancel?.();return true;}
 function paint(){const list=$('business-list');list.replaceChildren();for(const record of records){const button=document.createElement('button');button.type='button';button.className='business-card btn secondary';if(options.onDirectory||bridge)button.dataset.businessId=record.id;const name=document.createElement('strong');name.textContent=record.profile.name;const address=document.createElement('span');address.textContent=[record.profile.road,record.profile.detail].filter(Boolean).join(' ')||record.profile.region||'소재지 미입력';button.append(name,address);button.onclick=async()=>{if(!pending&&(!dirty()||await ask('저장하지 않은 내용을 닫고 이 사업장을 열까요?')))edit(record);};list.append(button);}$('business-count').textContent=records.length+'개';if(!records.length){const empty=document.createElement('p');empty.textContent='등록된 사업장이 없습니다.';list.append(empty);}}
 function profile(){const p={...(editing?.profile||{})};for(const key of fields)p[key]=(bridge?bridge.get(key):$('business-'+key).value).trim();const region=regions.regionSelection($('region-root').value,$('region-leaf').value);p.regionSelection=region;p.region=region?[region.rootLabel,region.leafLabel].filter(Boolean).join(' '):'';
  if(bridge)bridge.reconcileAddress(p);
  else if(p.road!==editing?.profile.road||p.postal!==editing?.profile.postal){p.providerId='';p.addressProvider='';p.jibun='';}
  if(folders){if(folders.value())p.folder=folders.value();else delete p.folder;}
  return p;
 }
 function dirty(){if(folders?.value()!==initialFolder)return true;if(editing)return (bridge?bridge.dirty():fields.some(key=>$('business-'+key).value.trim()!==(editing.profile[key]||'')))||$('region-root').value!==(editing.profile.regionSelection?.rootCode||'')||$('region-leaf').value!==(editing.profile.regionSelection?.leafCode||'');return (bridge?bridge.dirty():fields.some(key=>$('business-'+key).value.trim()))||!!$('region-root').value;}
 async function load(){const data=await adapter.roleRequest('/businesses',undefined,signal);if(!alive)return;records=data.businesses;paint();options.onDirectory?.(records);}
 async function save(deleted=false){if(!connected||!alive||pending||!form.reportValidity())return;
  if(!deleted&&folders&&!folders.validate()){status.textContent='새 폴더 이름을 확인해 주세요.';return;}
  if(deleted&&!await ask('이 사업장을 저장 목록에서 삭제할까요? 기존 견적의 입력은 유지됩니다.'))return;if(!alive||pending)return;
  if(bridge){
   let checked;pending=true;bridge.validating(true);status.textContent='입력을 확인하고 있습니다.';
   try{checked=await bridge.validate({deleted,signal});}
   catch{checked={ok:false,message:'입력을 확인할 수 없습니다. 다시 시도해 주세요.'};}
   finally{pending=false;bridge.validating(false);}
   if(!alive||signal.aborted)return;
   if(!checked?.ok){status.textContent=checked?.message||'입력을 확인해 주세요.';return;}
  }
  const data={id:editing?.id||draftId,expectedRevision:editing?.revision||0,deleted,profile:profile()},signature=JSON.stringify(data);
  if(!request||request.signature!==signature)request={signature,body:{...data,requestKey:crypto.randomUUID()}};
  const focused=form.contains(document.activeElement)?document.activeElement:null;let saved=false;
  pending=true;for(const el of form.elements)el.disabled=true;status.textContent='저장 중입니다.';
  try{const result=await adapter.roleRequest('/businesses',request.body,signal);if(result?.id!==data.id)throw Error('SAVE');if(!alive)return;await load();if(!alive)return;edit(deleted?null:records.find(r=>r.id===result.id));saved=true;status.textContent=deleted?'목록에서 삭제했습니다.':'사업장을 저장했습니다.';options.onSaved?.();
  }catch(error){if(!alive)return;status.textContent=['CONFLICT','REVISION_CONFLICT'].includes(error.message)?'다른 탭에서 사업장이 변경되었습니다. 입력은 유지했습니다. 목록을 새로 불러온 후 확인해 주세요.':['AUTH','AUTHENTICATION_REQUIRED','CSRF_DENIED'].includes(error.message)?'로그인 후 다시 저장해 주세요. 작성한 내용은 이 화면에 남아 있습니다.':'저장 결과를 확인하지 못했습니다. 같은 내용으로 다시 저장해 주세요.';}finally{
   pending=false;if(alive){
    for(const el of form.elements)el.disabled=false;
    // Disabling the active control sends browser focus to body. Restore it
    // only after re-enabling, without taking focus from another destination.
    if(focused&&document.activeElement===document.body){const target=saved?$('business-name'):focused;if(target.isConnected&&!target.disabled)target.focus({preventScroll:true});}
   }
  }
 }
 form.onsubmit=event=>{event.preventDefault();void save();};$('business-delete').onclick=()=>save(true);
 $('business-add').onclick=async()=>{if(!pending&&(!dirty()||await ask('저장하지 않은 내용을 닫고 새 사업장을 등록할까요?')))edit(null);};
 $('business-refresh').onclick=async()=>{if(!alive||pending)return;try{await load();if(alive)status.textContent='목록을 새로 불러왔습니다. 작성 중인 입력은 유지했습니다.';}catch{if(alive)status.textContent='목록을 불러오지 못했습니다. 다시 시도해 주세요.';}};
 if(!connected){
  form.querySelector('[type=submit]').disabled=$('business-delete').disabled=$('business-add').disabled=$('business-refresh').disabled=true;
  status.textContent='사업장 관리가 아직 연결되지 않았어요.';
 }
 const isDirty=()=>alive&&(dirty()||!!folders?.dirty()),isPending=()=>pending||!!folders?.pending();
 window.addEventListener('beforeunload',event=>{if(isDirty()||isPending()){event.preventDefault();event.returnValue='';}},{signal});
 const ready=(async()=>{try{
  if(!connected)return;
  if(connect)await connect(signal,status);
  await adapter.ready;
  if(alive)await load();
 }catch{if(alive)status.textContent='사업장을 불러오지 못했습니다. 로그인 상태를 확인해 주세요.';}})();
 const dispose=()=>{if(!alive)return;alive=false;confirmation?.finish(false);controller.abort();form.onsubmit=null;for(const id of ['business-delete','business-add','business-refresh','region-root'])if($(id))$(id).onclick=$(id).onchange=null;};
 if(options.signal?.aborted)dispose();else options.signal?.addEventListener('abort',dispose,{once:true});
 return {dispose,ready,ask,cancelEdit,dirty:isDirty,pending:isPending};
}

export function businessDirectoryPanelMarkup(){
 const fields=[['name','명칭',200,'text'],['road','소재지',4096,'text'],['postal','우편번호',5,'text'],['detail','상세 주소',4096,'text'],['contactName','담당자',100,'text'],['contactPhone','담당자 전화번호',80,'tel'],['storePhone','사업장 전화번호',80,'tel'],['email','이메일',254,'email'],['dropoff','물품 놓는 위치',4096,'text']];
 return `<main class="business-layout"><aside class="ops-panel"><h1>내 사업장 <small id="business-count"></small></h1><div class="business-tools"><button class="btn secondary" id="business-add" type="button">사업장 추가</button><button class="btn text" id="business-refresh" type="button">새로고침</button></div><div id="business-list"></div></aside><form class="ops-panel" id="business-form"><h2 id="business-title">사업장 등록</h2>${fields.map(([key,label,max,type])=>`<label class="field" for="business-${key}"><span>${label}</span><span class="input-shell"><input id="business-${key}" name="${key}" type="${type}" maxlength="${max}" ${key==='name'?'required':''} ${key==='postal'?'inputmode="numeric" pattern="[0-9]{5}"':''}></span></label>`).join('')}<div class="regions"><label class="ops-select-field">시·도<select id="region-root"><option value="">시·도 선택</option></select></label><label class="ops-select-field">시·군·구<select id="region-leaf"><option value="">시·군·구 선택</option></select></label></div><p class="note">저장한 사업장은 간편·상세 견적 Q3에서 불러올 수 있습니다. 상세 견적의 소재지는 주소 검색으로 확인해 주세요.</p><div class="business-tools"><button class="btn primary" type="submit">저장</button><button class="btn secondary" type="button" id="business-delete" hidden>삭제</button></div><p id="business-status" role="status"></p></form></main>`;
}

// Apply the same list/editor presentation to the regular page and the research host.
export function prepareBusinessBody(root,onCancel) {
 const doc=root.ownerDocument || root;
 const find=id=>root.querySelector('[data-business-ref="'+id+'"]') || root.querySelector('#'+id);
 const form=find('business-form'),section=root.querySelector('.business-layout aside');
 const heading=section.querySelector('h1');
 heading.replaceChildren(doc.createTextNode('사업장 정보 '),find('business-count'));
 form.hidden=true;form.querySelector('.note')?.remove();
 const region=doc.createElement('div');region.className='mgmt-business-status';root.append(region);region.append(find('business-status'));
 const cancel=doc.createElement('button');cancel.type='button';cancel.textContent='취소';cancel.className='btn secondary';cancel.dataset.action='business-body-cancel';cancel.addEventListener('click',onCancel);
 form.querySelector('[type="submit"]').before(cancel);
 function showList(){form.hidden=true;section.hidden=false;find('business-add').focus({preventScroll:true});}
 return {section,onEdit:()=>{section.hidden=true;form.hidden=false;},onCancel:showList,onSaved:showList};
}

let directorySequence=0;
export function mountBusinessDirectory({root,adapter,regions,services,signal,ask,body=true,instance=++directorySequence,
  markup=businessDirectoryPanelMarkup(),boot=bootBusinessDirectory,prepareFields}){
  root.innerHTML=markup;
  const ids = new Map();
  for (const element of root.querySelectorAll('[id]')) {
    const original = element.id; element.dataset.businessRef = original; element.id = `research-business-${instance}-${original}`; ids.set(original, element.id);
  }
  for (const element of root.querySelectorAll('[for],[aria-labelledby],[aria-describedby],[aria-controls]'))
    for (const attribute of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) if (element.hasAttribute(attribute))
      element.setAttribute(attribute, element.getAttribute(attribute).split(' ').map(value => ids.get(value) ?? value).join(' '));
  const $ = id => root.querySelector('[data-business-ref="' + id + '"]'), form = $('business-form');
  let runtime,folders,disposed=false;
  const alive=()=>!disposed&&!signal?.aborted;
  const mountFolders=decorateSign=>folders=mountBusinessFolders({root,$,form,adapter,signal,alive,decorateSign});
  const fields=prepareFields?.({$,form,mountFolders});
  if(body&&!folders)mountFolders();
  const document=root.ownerDocument,owned=new Set();
  const button=fields?.button??((label,action,callback)=>{
    const control=document.createElement('button');control.type='button';control.className='btn secondary';
    control.textContent=label;control.dataset.action=action;
    control.addEventListener('click',callback,{signal});return control;
  });
  const names = ['name', 'road', 'postal', 'detail', 'contactName', 'contactPhone', 'storePhone', 'email', 'dropoff'];
  const phones = new Map();
  for (const name of ['contactPhone', 'storePhone']) {
    const input = $('business-' + name); input.setAttribute('aria-label', input.closest('label').firstElementChild.textContent);
    const control = services.mountPhone(input, {required: false}); phones.set(name, control); owned.add(control);
  }
  const email = services.mountEmail($('business-email'), {autoValidate: false}); owned.add(email);
  const query = $('business-road'), postal = $('business-postal'); postal.readOnly = true;
  const tools = document.createElement('div'); tools.className = 'business-tools';
  const results = document.createElement('div'); results.className = 'research-address-results';
  const addressError = document.createElement('p'); addressError.className = 'field-help'; addressError.setAttribute('role', 'status'); addressError.hidden = true;
  query.closest('label').after(tools, results, addressError);
  const address = services.mountAddress({query, road: query, postal, detail: $('business-detail'), dropoff: $('business-dropoff'), results, error: addressError}, {required: false});
  owned.add(address);
  tools.append(button('주소 검색', 'research-business-address-search', () => address.search()), button('주소 지우기', 'research-business-address-clear', () => address.clear()));
  const get = name => phones.has(name) ? phones.get(name).get() : name === 'email' ? email.get() : $('business-' + name).value;
  const fingerprint = ({regions = false} = {}) => JSON.stringify({fields: Object.fromEntries(names.map(name => [name, get(name).trim()])),
    logo:fields?.readLogo?.()??'',address: address.get(), ...(folders ? {folder:folders.value()} : {}), ...(regions ? {regions: [$('region-root').value, $('region-leaf').value]} : {})});
  let baseline = fingerprint();
  const fieldBridge = {
    get,
    restore(profile,id) {
      fields?.onRestore(id);
      if (!alive()) return;
      for (const name of names) if (!phones.has(name) && name !== 'email') $('business-' + name).value = profile[name] ?? '';
      for (const [name, phone] of phones) phone.set(profile[name] ?? '');
      email.set(profile.email ?? '', {validate: false}); address.set(profile); baseline = fingerprint();
      fields?.syncFields();
    },
    reconcileAddress(profile) {
      const selected = address.get(), manualRegion = profile.region;
      Object.assign(profile, selected); profile.region = manualRegion || selected.region;
    },
    // An autofill or direct edit can arrive while the initial directory
    // read is pending. Visibility is not a reliable test for draft changes.
    dirty: () => fingerprint() !== baseline,
    validating(value) {if (alive()) form.setAttribute('aria-busy', String(value));},
    async validate({deleted, signal: requestSignal}) {
      if (!alive() || requestSignal?.aborted) return {ok: false};
      if (deleted) return {ok: true};
      for (const phone of phones.values()) {
        const result = phone.commit();
        if (!result.ok) {phone.input.focus(); return {ok: false, message: '전화번호를 확인해 주세요.'};}
      }
      const hasAddress = [query.value, postal.value, $('business-detail').value, $('business-dropoff').value].some(value => value.trim());
      if (hasAddress && !address.commit().ok) {query.focus(); return {ok: false, message: '검색 결과에서 사업장 주소를 선택해 주세요.'};}
      const before = fingerprint({regions: true});
      if (email.get()) {
        const result = await email.validate({signal: requestSignal});
        if (!alive() || requestSignal?.aborted) return {ok: false};
        if (!result.valid) {email.input.focus(); return {ok: false, message: email.error() || '이메일을 확인해 주세요.'};}
      }
      const current = () => alive() && !requestSignal?.aborted && before === fingerprint({regions: true}) &&
        [...phones.values()].every(phone => phone.read().valid) && (!hasAddress || address.read().valid) &&
        !email.read().composing && (!email.get() || !!email.proof());
      return current() ? {ok: true} : {ok: false, message: '확인 중 입력이 바뀌었습니다. 현재 내용을 다시 확인해 주세요.'};
    }
  };
  const presentation=body?prepareBusinessBody(root,()=>runtime?.cancelEdit()):{};
  runtime=boot(null,regions,{root,adapter:fields?.adapter??adapter,signal,ask,confirmActions:fields?.confirmActions,folders,fieldBridge,...presentation,onDirectory:folders?.paint});
  return {...runtime,$,form,section:presentation.section,dispose(){
    if(disposed)return;
    disposed=true;runtime.dispose();
    for(const control of owned)control.dispose();
    owned.clear();
  }};
}

export function openBusinessRecord({$,form,businessId,initialState,body}) {
  const window = form.ownerDocument.defaultView;
  if (initialState === 'add') $('business-add').click();
  else if (['modify','edit',...(body?[]:['detail'])].includes(initialState)) {
    const selected = typeof businessId === 'string' ? [...$('business-list').querySelectorAll('[data-business-id]')].find(button => button.dataset.businessId === businessId) : null;
    if (selected) {
      selected.click();
      if(body&&initialState==='edit')$('business-title').textContent='사업장 정보';
      if(body)for(const select of form.querySelectorAll('select'))select.dispatchEvent(new window.Event('change'));
    }
    else $('business-status').textContent = businessId ? '선택한 사업장을 찾지 못했어요. 목록에서 다시 선택해 주세요.' : '목록에서 확인하거나 수정할 사업장을 선택해 주세요.';
  }
}

// Membership lives on the saved-business revision, so it has the existing
// actor boundary, conflict guard and replay key. A folder starts with its
// first site and disappears when its last site is moved or removed.
export function mountBusinessFolders({root,$,form,adapter,signal,alive,decorateSign}){
  const doc=root.ownerDocument,section=root.querySelector('.business-layout aside');
  const list=$('business-list'),tools=section.querySelector('.business-tools'),status=$('business-status');
  const el=(tag,cls,text)=>{
    const node=doc.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;
    return node;
  };
  const opt=(value,text)=>{const node=el('option','',text);node.value=value;return node;};
  const button=(label,cls='btn secondary')=>{const node=el('button',cls,label);node.type='button';return node;};
  const control=(node,label)=>{node.setAttribute('aria-label',label);return node;};
  const nameOf=row=>row?.profile.folder||'';
  const normalize=text=>text.trim().normalize('NFC');
  const legal=value=>value.length>0&&value.length<=40&&!['.','..'].includes(value)&&!/[\u0000-\u001f\u007f/\\]/.test(value);
  let records=[],waiting=false,sourceButton=null,attempt=null;
  const options=rows=>['',...new Set(rows.map(nameOf).filter(Boolean))];
  function folderField(id){
    const wrap=el('div','directory-field');
    const select=control(el('select'),'저장 폴더');
    const input=control(el('input'),'새 폴더 이름');
    select.dataset.folderSelect=id;input.dataset.folderName=id;
    input.maxLength=40;input.placeholder='새 폴더 이름';input.autocomplete='off';
    const selectFolder=value=>{
      select.value=value;input.hidden=value!=='+';
      if(input.hidden)input.value='';
    };
    select.addEventListener('change',()=>{selectFolder(select.value);if(!input.hidden)input.focus();});
    wrap.append(select,input);
    const restore=(folder='',adding=false)=>{
      const names=options(records);
      if(folder&&!names.includes(folder))names.push(folder);
      select.replaceChildren(...names.map(name=>opt('f:'+name,name||'미분류')),opt('+','＋ 새 폴더 만들기'));
      input.value='';selectFolder(adding?'+':'f:'+folder);
    };
    const value=()=>select.value==='+'?normalize(input.value):select.value.slice(2);
    const validate=()=>{
      if(select.value!=='+')return true;
      if(!legal(value())||records.some(row=>nameOf(row)===value())){input.focus();return false;}
      return true;
    };
    restore();
    return {wrap,select,input,restore,value,validate};
  }
  const field=folderField('edit'),fieldLabel=el('div','directory-field-label','저장 폴더');
  $('business-title').after(fieldLabel,field.wrap);
  const filter=control(el('select','directory-filter'),'사업장 폴더 필터');
  const create=button('새 폴더');create.dataset.folderCreate='';
  const bar=el('div','directory-bar');bar.append(filter,create);
  const move=el('div','directory-move');move.hidden=true;
  const title=el('h2'),which=control(el('select'),'이동할 사업장'),dest=folderField('move');
  const hint=el('p','directory-hint','폴더에 담을 첫 사업장을 선택해 주세요.');
  const cancel=button('취소'),save=button('이동','btn primary'),actions=el('div','business-tools');
  actions.append(cancel,save);
  move.append(title,hint,which,el('div','directory-field-label','이동할 폴더'),dest.wrap,actions);
  list.before(bar,move);
  function filtered(){
    for(const row of list.querySelectorAll('[data-folder-row]'))row.hidden=filter.value!=='*'&&filter.value!=='f:'+row.dataset.folderRow;
  }
  filter.onchange=filtered;
  function close(){
    move.hidden=true;tools.hidden=bar.hidden=list.hidden=false;
    if(sourceButton?.isConnected)sourceButton.focus();else filter.focus();
    sourceButton=null;attempt=null;
  }
  function open(record,trigger){
    if(waiting||!alive())return;
    if(!records.length){
      $('business-add').click();
      if(!form.hidden){field.restore('',true);field.input.focus();}
      return;
    }
    status.textContent='';attempt=null;sourceButton=trigger;
    title.textContent=record?'사업장 이동':'새 폴더 만들기';
    save.textContent=record?'이동':'만들고 이동';
    hint.hidden=!!record;
    which.replaceChildren(...records.map(row=>opt(row.id,(nameOf(row)||'미분류')+' / '+row.profile.name)));
    which.value=record?.id||records.find(r=>filter.value==='f:'+nameOf(r))?.id||records[0].id;
    dest.restore(nameOf(record),!record);const menu=dest.select.closest('.order-toolbar-field');if(menu)menu.hidden=!record;else dest.select.hidden=!record;
    tools.hidden=bar.hidden=list.hidden=true;move.hidden=false;
    if(record)dest.select.focus();else dest.input.focus();
  }
  create.onclick=()=>open(null,create);
  cancel.onclick=()=>{if(!waiting){close();status.textContent='';}};
  move.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancel.click();}
    if(event.key==='Enter'&&event.target===dest.input){event.preventDefault();save.click();}
  });
  save.onclick=async()=>{
    if(!alive()||waiting||move.hidden)return;
    const row=records.find(item=>item.id===which.value);
    if(!row||!dest.validate()){status.textContent='사용할 폴더 이름을 입력해 주세요.';return;}
    const folder=dest.value();
    if(dest.select.value==='+'&&records.some(item=>nameOf(item)===folder)){status.textContent='이미 같은 이름의 폴더가 있습니다.';dest.input.focus();return;}
    if(nameOf(row)===folder){status.textContent='이미 이 폴더에 있는 사업장입니다.';return;}
    const profile={...row.profile};
    if(folder)profile.folder=folder;else delete profile.folder;
    const data={id:row.id,expectedRevision:row.revision,deleted:false,profile};
    const key=JSON.stringify(data);
    if(attempt?.key!==key)attempt={key,body:{...data,requestKey:doc.defaultView.crypto.randomUUID()}};
    const controls=[which,dest.select,dest.input,cancel,save];
    waiting=true;controls.forEach(node=>node.disabled=true);status.textContent='이동 중입니다.';
    try{
      const result=await adapter.roleRequest('/businesses',attempt.body,signal);
      if(!alive())return;
      if(result.id!==row.id||result.revision!==row.revision+1)throw Error('SAVE_PENDING');
      // Reload through the original controller. It owns the revision backing
      // the next edit, including the latest version after a folder move.
      await $('business-refresh').onclick();
      if(alive()&&records.some(r=>r.id===row.id&&r.revision===result.revision&&nameOf(r)===folder)){
        close();filter.value=folder?'f:'+folder:'*';filtered();
        status.textContent=row.profile.name+' 사업장을 '+(folder||'미분류')+'로 이동했습니다.';
        filter.focus();
      }else if(alive()){
        status.textContent='저장 후 목록을 확인하지 못했습니다. 다시 시도해 주세요.';
      }
    }catch(error){
      if(alive())status.textContent=error.status===409||error.message==='REVISION_CONFLICT'
        ?'다른 창에서 사업장을 수정했습니다. 취소한 뒤 목록을 새로고침해 주세요.'
        :'이동 결과를 확인하지 못했습니다. 다시 시도해 주세요.';
    }finally{waiting=false;if(alive())controls.forEach(node=>node.disabled=false);}
  };
  const paint=rows=>{
    records=rows;
    const previous=filter.value;
    const groups=options(records).map(name=>[name,records.filter(row=>nameOf(row)===name).length]).filter(([,n])=>n);
    filter.replaceChildren(opt('*','전체 폴더 ('+records.length+')'),...groups.map(([name,n])=>opt('f:'+name,(name||'미분류')+' ('+n+')')));
    if([...filter.options].some(o=>o.value===previous))filter.value=previous;
    if(!records.length){
      list.replaceChildren();
      const empty=el('div','store-empty');empty.append(el('strong','','아직 등록한 사업장이 없어요'),el('p','','매장 주소를 저장하면 다음 견적부터 바로 선택할 수 있어요.'));
      list.append(empty);bar.hidden=true;
    }else if(move.hidden)bar.hidden=false;
    const buttons=list.querySelectorAll('[data-business-id]');
    const byId=new Map(records.map(r=>[r.id,r]));
    for(const card of buttons){
      const record=byId.get(card.dataset.businessId);
      if(!record)continue;
      const row=el('div','directory-item');row.dataset.folderRow=nameOf(record);
      const path=el('span','directory-location',nameOf(record)||'미분류');
      const action=button('이동','directory-move-action');action.setAttribute('aria-label',record.profile.name+' 폴더 이동');
      action.onclick=()=>open(record,action);
      const mark=el('span','site-sign',record.profile.name.trim()[0]||'O');
      decorateSign?.(mark,record.id);
      mark.setAttribute('aria-hidden','true');card.before(row);card.prepend(mark,path);row.append(card,action);
    }
    filtered();
    // Rerender the list only. A refresh must not reset the editor or its
    // selected folder. The original edit() transaction restores its fields.
    if(!form.hidden&&filter.value!=='*'&&filter.value!=='f:'+field.value()){filter.value='*';filtered();}
  };
  return {paint,restore:profile=>field.restore(profile.folder||(filter.value!=='*'&&!profile.name?filter.value.slice(2):'')),
    value:field.value,validate:field.validate,pending:()=>waiting,dirty:()=>!move.hidden&&!waiting};
}

export const workspaceFormCss=String.raw`.ds .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:12px 18px;border:0;border-radius:14px;font-size:15px;font-weight:650;line-height:1.35;transition:background-color var(--duration-quick),transform var(--duration-quick);text-align:center;word-break:keep-all;text-decoration:none}.ds .btn.primary{background:var(--blue);color:#fff}.ds .btn.secondary{background:var(--surface);color:var(--workspace-ink-secondary)}.ds .btn.text{background:transparent;color:var(--muted);min-height:44px;padding:8px}.ds .btn:active{transform:scale(.98)}.ds .btn:disabled{opacity:.45;transform:none}
.ds .field{display:flex;flex-direction:column;gap:8px;margin:0 0 20px;font-size:13px;font-weight:600}.ds .input-shell{display:flex;align-items:center;min-height:56px;border:1.5px solid transparent;border-radius:14px;background:var(--surface);overflow:hidden;position:relative}.ds .input-shell:focus-within{border-color:var(--blue);background:white;box-shadow:0 0 0 3px #315de610}.ds .input-shell input{width:100%;min-width:0;border:0;outline:none;background:transparent;padding:15px;font-size:15px;font-weight:500;color:var(--ink)}.ds input::placeholder{color:var(--workspace-quiet);font-weight:400}.ds .ops-select-field{display:grid;gap:8px;min-width:0;margin-bottom:20px;font-size:12px;font-weight:600;color:var(--muted)}.ds .ops-select-field select{width:100%;min-width:0;min-height:54px;background:var(--surface);color:var(--workspace-ink-secondary);border:1.5px solid transparent;border-radius:12px;padding:12px 28px 12px 14px;outline:0;font-size:14px;font-weight:500}.ds .ops-select-field select:focus{border-color:var(--blue)}.ds .ops-panel{background:#fff;border-radius:20px;padding:24px;min-width:0;border:1px solid #edf0f3}.ds .field-error{color:var(--danger);font-size:12px;font-weight:500}.ds .muted{color:var(--muted)}`;

export const touchFieldCss=String.raw`  /* The editable text must already be large enough before focus. Preserve
     the OTP cells and quantity editors, which use their own larger type. */
  input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden],[type=button],[type=submit],.otp-digit,[data-numeric-state]),
  select,textarea,[contenteditable=true]{font-size:16px!important}`;
export const memberFormCss = `
#member-view{--surface:#f2f4f6;--ink:#191f28;--muted:#6b7684;--blue:#315de6;--workspace-ink-secondary:#333d4b;--workspace-quiet:#8b95a1;--duration-quick:150ms}
.business-confirm:not([open]){display:none}
dialog.business-confirm[open]{padding:1.3rem var(--ui-modal-inline) 1.2rem;row-gap:var(--ui-confirm-actions-gap);font-family:var(--font,inherit)}
dialog.business-confirm::backdrop{backdrop-filter:blur(4px)}
dialog.business-confirm h2{grid-column:1/-1;margin:0;text-align:left;word-break:keep-all}
dialog.business-confirm .ui-transaction-action{border:0}
dialog.business-confirm .ui-transaction-action:not(.ui-transaction-action--primary){background:#f1f3f6;color:var(--ink)}
.ds h1,.ds h2,.ds h3,.ds p{margin:0}
.ds h1{font-size:28px;letter-spacing:-.055em;line-height:1.35;font-weight:750}
.ds h2{font-size:20px;line-height:1.4}
.ds h2,dialog.business-confirm h2{letter-spacing:-.035em}
.ds :is(input,button,select,textarea){font-family:inherit}
${workspaceFormCss}
@media (any-pointer:coarse){@scope (#member-view){${touchFieldCss}}}
@media(max-width:359px){.ds h1{font-size:25px}.ds .btn{font-size:14px}}
@media(prefers-reduced-motion:reduce){.ds .btn{transition:none}.ds .btn:active{transform:none}}
`;
export const businessDirectoryCss = `
.mgmt-business.product-panel-body{display:block;width:min(100%,680px);box-sizing:border-box;margin-inline:auto;padding:20px 20px 48px;overflow:visible;color:var(--text,#172433)}
.mgmt-business .business-layout{display:block;padding:0;margin:0}.mgmt-business [hidden]{display:none!important}
.mgmt-business .business-layout>.ops-panel{margin:0;padding:0;border:0;box-shadow:none;background:transparent}
.mgmt-business h1,.mgmt-business h2{margin:0 0 18px;color:inherit;font-size:24px;line-height:1.3}.mgmt-business h1 small{font-size:13px;vertical-align:middle;color:#526579;font-weight:600}
.mgmt-business .business-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:12px 0}
.mgmt-business .business-tools .btn{min-height:42px;font-size:14px;max-width:100%}.mgmt-business .business-card.btn{display:flex;flex-flow:column;align-items:flex-start;justify-content:center;gap:4px;text-align:left;white-space:normal;overflow-wrap:anywhere;width:100%;min-height:62px;margin-top:7px;padding:12px 15px;background:#f5f7fa;border:none;border-radius:12px}.mgmt-business .business-card strong{font-size:15px}.mgmt-business .business-card span,.mgmt-business-status{font-size:13px;color:#526579}
.mgmt-business .directory-bar,.mgmt-business .directory-item{display:flex;align-items:center;gap:8px;min-width:0}
.mgmt-business .directory-bar{margin:16px 0 12px}
.mgmt-business .directory-bar .btn{flex:none;min-height:42px;color:#315de6}
.mgmt-business .directory-field{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px;margin-bottom:15px}
.mgmt-business .directory-field-label{font-weight:650;color:#1a2632;font-size:14px;margin-top:15px}
.mgmt-business :is(.directory-bar,.directory-field,.directory-move) :is(input,select){width:100%;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;padding:9px 10px;border:1px solid #ccd7e2;border-radius:10px;color:#243243;background:#fff;font:inherit;font-size:15px;text-overflow:ellipsis}
.mgmt-business .directory-item{border-radius:12px;background:#f5f7fa;padding-right:8px;margin:8px 0}
.mgmt-business .directory-item .business-card.btn{flex:1;min-width:0;margin:0;background:transparent;height:auto;overflow-wrap:anywhere}
.mgmt-business .directory-item .business-card :is(strong,span){max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:left}
.mgmt-business .directory-item .business-card .directory-location{font-size:12px;color:#315de6;font-weight:600}
.mgmt-business .directory-move-action{color:#315de6;background:#fff;min-height:40px;padding:0 12px;flex:none;border:0;border-radius:10px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.mgmt-business .directory-hint{font-size:14px;line-height:1.5;margin:0 0 12px;color:#526579}
.mgmt-business .directory-move h2{font-size:19px;margin:24px 0 12px}
.mgmt-business .directory-move .business-tools{justify-content:flex-end;gap:10px;margin-top:22px}
.mgmt-business .directory-move .business-tools>.btn{flex:1}
.mgmt-business .directory-move .directory-field-label:has(+.directory-field select[hidden]){display:none}
.mgmt-business .directory-move .directory-field:has(select[hidden]){margin-top:14px}
@media(forced-colors:none){.mgmt-business :is(.directory-move-action,.directory-filter,.directory-field select,.directory-move select):focus-visible{outline:none}}
.mgmt-business .field{max-width:100%}.mgmt-business form .business-tools:last-of-type{justify-content:flex-end}
.ds .mgmt-business .site-sign{width:58px;height:58px;background:#eef3ff;color:#345de1;display:grid;place-items:center;border-radius:18px;overflow:hidden}
.ds .mgmt-business .directory-item{padding:4px 10px 4px 2px;margin:12px 0;border:1px solid #e6eaf1;border-radius:20px;background:white;box-shadow:0 3px 14px #1e355307}
.ds .mgmt-business .directory-item .business-card.btn{display:grid;grid-template-columns:50px minmax(0,1fr);gap:3px 14px;padding:14px 10px;justify-items:start;text-align:left;line-height:1.35;border:0}
.ds .mgmt-business .business-card .site-sign{grid-area:1/1/4;align-self:center;width:50px;height:50px;font-size:21px;border-radius:15px}
.ds .mgmt-business .business-card>strong{font-size:17px;color:#1c263a;white-space:normal}
.ds .mgmt-business .business-card>span:last-child{color:#697389;font-size:13px;line-height:1.5}
.ds .mgmt-business .directory-move-action{font-size:13px;border-radius:10px;background:#f4f7fc;min-height:36px;padding:0 10px}
.ds .mgmt-business .order-toolbar-field{min-width:0;flex:1;width:100%}.ds .mgmt-business .order-toolbar-trigger{width:100%;background:#f6f8fb;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;border:0;padding:0 14px;border-radius:12px;font-size:15px}
.ds .mgmt-business .order-toolbar-trigger span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ds .mgmt-business .order-toolbar-trigger svg{flex:none}
.ds .mgmt-business form .field{margin:10px 0;width:100%;display:block}.ds .mgmt-business .business-tools{gap:8px}.ds .mgmt-business .business-tools .btn{border-radius:12px;font-weight:600}
.ds .store-empty{padding:52px 20px;text-align:center;background:#f6f8fc;border-radius:22px;margin-top:24px;word-break:keep-all}.ds .store-empty p{font-size:14px;line-height:1.6;color:#68758a}
.ds .mgmt-business form .ui-phone-shell{display:flex;align-items:center;gap:6px;max-width:100%;width:100%;padding:0 15px;box-sizing:border-box;border-radius:14px;background:#f2f4f7;min-height:56px}
.ds .mgmt-business form .ui-phone-shell input.ui-phone-part{flex:1;min-width:0;width:25%;padding:0;border:0;border-radius:0;background:transparent;text-align:center;box-shadow:none}
.ds .mgmt-business .ui-phone-shell :is([hidden],input[hidden]){display:none!important}
.ds .mgmt-business form .ui-phone-shell:focus-within{outline:2px solid #345ce4;background:white}
.ds .mgmt-business form .field>span:first-child{display:block;margin:0 0 6px;font-weight:600;font-size:14px;color:#354155}
.ds .mgmt-business form .field{margin:16px 0}
.ds .mgmt-business form :is(h2,[data-business-ref=business-title]){font-size:24px;margin:0 0 20px}
`;
