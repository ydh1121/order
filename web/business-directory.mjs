import {mountToolbarSelect} from './quantity-menu.mjs';
import {choiceCheck} from './quote-controls.mjs';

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
 // Handle activation before the browser attempts a form navigation. The
 // existing save path checks validity, connectivity and the pending state.
 form.querySelector('[type=submit]').onclick=form.onsubmit=event=>{event.preventDefault();void save();};
 $('business-delete').onclick=()=>save(true);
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

export function installAvatar(win){
  win.ORDER_AVATAR_PICKER=(host,{src='',label,signal,onChange,profile=false})=>{
    const d=host.ownerDocument,select=d.createElement('button'),remove=d.createElement('button'),input=d.createElement('input'),note=d.createElement('small');
    host.classList.add('avatar-field');select.type=remove.type='button';remove.textContent='삭제';
    input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
    select.setAttribute('aria-label',label+' 선택');select.onclick=()=>input.click();
    note.setAttribute('role','status');host.replaceChildren(select,remove,input,note);
    const camera='<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="6" width="20" height="15" rx="4"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/></svg>';
    if(profile){
      select.className='avatar-photo';
      remove.setAttribute('aria-label',label+' 삭제');
    }
    const paint=value=>{
      const badge=d.createElement('span');
      const hasImage=Boolean(value&&/^data:image\/(jpeg|png|webp);base64,/.test(value));
      if(hasImage){
        const image=d.createElement('img');image.alt='';image.src=value;badge.append(image);
      }else badge.innerHTML=profile?'<svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="25" r="12"/><path d="M6 65a26 24 0 0 1 52 0Z"/></svg>':camera;
      const action=label+(hasImage?' 변경':' 추가');
      if(profile){
        select.setAttribute('aria-label',action);select.title=action;
        select.replaceChildren(badge);select.insertAdjacentHTML('beforeend',camera);
      }else select.replaceChildren(badge,d.createTextNode(action));
      remove.hidden=!hasImage;
    };
    paint(src);let seq=0;
    remove.onclick=()=>{seq++;paint('');note.textContent='';onChange('');if(profile)select.focus();};
    input.onchange=async()=>{
      const file=input.files[0],id=++seq;input.value='';if(!file)return;
      let bitmap;
      try{
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5242880)throw Error();
        bitmap=await win.createImageBitmap(file);
        if(signal?.aborted||seq!==id)return;
        const canvas=d.createElement('canvas');canvas.width=canvas.height=192;
        const size=Math.min(bitmap.width,bitmap.height),ctx=canvas.getContext('2d');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,192,192);
        ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,192,192);
        const value=canvas.toDataURL('image/jpeg',.85);
        paint(value);note.textContent='';onChange(value);
      }catch{note.textContent='5MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.';}
      finally{bitmap?.close();}
    };
  };
}

export function prepareBusinessLogo({$,form,mountFolders},{adapter,signal,body=true,readLogo,writeLogo,syncField}){
    const document=form.ownerDocument,window=document.defaultView;
    let logo='',editingId;
    const holder=document.createElement('div');
    if(body)$('business-title').after(holder);
    if(body)mountFolders((mark,id)=>{
      const image=readLogo(id);
      if(/^data:image\/jpeg;base64,/.test(image)){const img=document.createElement('img');img.src=image;img.alt='';mark.replaceChildren(img);}
    });
    const scoped={...adapter};
    scoped.roleRequest=async(path,data,...args)=>{
      const snapshot=logo;
      const result=await adapter.roleRequest(path,data,...args);
      if(body&&path==='/businesses'&&data?.id&&data.id===editingId&&result?.id===editingId){
        try{writeLogo(data.id,data.deleted?null:snapshot);}
        catch{$('business-status').textContent='이 기기에 로고를 저장할 수 없어요.';}
      }
      return result;
    };
    return {adapter:scoped,readLogo:()=>logo,
      onRestore(id){
        editingId=id;logo=body?readLogo(id):'';
        if(body)window.ORDER_AVATAR_PICKER?.(holder,{src:logo,label:'사업장 로고',signal,onChange:value=>{if(id===editingId)logo=value;}});
      },
      syncFields(){
        for (const input of form.querySelectorAll('input')) syncField?.(input);
      }
    };
}

let directorySequence=0;
export function mountBusinessDirectory({root,adapter,regions,services,signal,ask,body=true,instance=++directorySequence,
  markup=businessDirectoryPanelMarkup(),boot=bootBusinessDirectory,prepareFields,bindMenu}){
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
  const document=root.ownerDocument,window=document.defaultView,owned=new Set();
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
      if(body&&bindMenu)window.queueMicrotask(()=>{if(alive())for(const select of form.querySelectorAll('select'))select.dispatchEvent(new window.Event('change'));});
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
  const ready=runtime.ready.then(()=>{
    if(!alive())return;
    if(body&&bindMenu){
      for(const [i,select] of [...root.querySelectorAll('select')].entries()){
        const hidden=select.hidden;
        const release=mountToolbarSelect(select,bindMenu,'site-choice-'+instance+'-'+i);
        const host=select.closest('.order-toolbar-field');host.hidden=hidden;
        const sync=()=>select.dispatchEvent(new window.Event('change'));
        const watch=new window.MutationObserver(sync);watch.observe(select,{childList:true});
        owned.add({dispose(){watch.disconnect();release();}});
      }
    }
  });
  return {...runtime,ready,$,form,section:presentation.section,dispose(){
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
  const focusSelect=select=>(select.closest('.order-toolbar-choice')?.querySelector('[data-unit-trigger]')??select).focus();
  function close(){
    move.hidden=true;tools.hidden=bar.hidden=list.hidden=false;
    if(sourceButton?.isConnected)sourceButton.focus();else focusSelect(filter);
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
    if(record)focusSelect(dest.select);else dest.input.focus();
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
        close();filter.value=folder?'f:'+folder:'*';filter.dispatchEvent(new doc.defaultView.Event('change'));
        status.textContent=row.profile.name+' 사업장을 '+(folder||'미분류')+'로 이동했습니다.';
        focusSelect(filter);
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
.ds .field{display:flex;flex-direction:column;gap:8px;margin:0 0 20px;font-size:13px;font-weight:600}.ds .input-shell{display:flex;align-items:center;min-height:56px;border:1.5px solid transparent;border-radius:14px;background:var(--surface);overflow:hidden;position:relative}.ds .input-shell:focus-within{border-color:var(--blue);background:white;box-shadow:0 0 0 3px #315de610}.ds .input-shell input:where(:not(.account-personal-form .ui-phone-part)){width:100%;min-width:0;border:0;outline:none;background:transparent;padding:15px;font-size:15px;font-weight:500;color:var(--ink)}.ds input::placeholder{color:var(--workspace-quiet);font-weight:400}.ds .ops-select-field{display:grid;gap:8px;min-width:0;margin-bottom:20px;font-size:12px;font-weight:600;color:var(--muted)}.ds .ops-select-field select{width:100%;min-width:0;min-height:54px;background:var(--surface);color:var(--workspace-ink-secondary);border:1.5px solid transparent;border-radius:12px;padding:12px 28px 12px 14px;outline:0;font-size:14px;font-weight:500}.ds .ops-select-field select:focus{border-color:var(--blue)}.ds .ops-panel{background:#fff;border-radius:20px;padding:24px;min-width:0;border:1px solid #edf0f3}.ds .field-error{color:var(--danger);font-size:12px;font-weight:500}.ds .muted{color:var(--muted)}`;

export const tapHighlightCss='@media (any-pointer:coarse){html,body,body *{-webkit-tap-highlight-color:transparent}}';
export const touchFieldCss=String.raw`  /* The editable text must already be large enough before focus. Preserve
     the OTP cells and quantity editors, which use their own larger type. */
  input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden],[type=button],[type=submit],.otp-digit,[data-numeric-state]),
  select,textarea,[contenteditable=true]{font-size:16px!important}`;
export const memberFormCss = `
#member-view{--surface:#f2f4f6;--ink:#191f28;--muted:#6b7684;--blue:#315de6;--danger:#d92d3e;--workspace-ink-secondary:#333d4b;--workspace-quiet:#8b95a1;--duration-quick:150ms}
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
.ds .avatar-field{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:18px 0}
.ds .avatar-field button{background:none;border:0;display:inline-flex;align-items:center;gap:12px;color:#345ce3;font:inherit;font-weight:650;font-size:14px;padding:0}
.ds .avatar-field button+button{color:#657188}.ds .avatar-field button[hidden],.ds .avatar-field small:empty{display:none}
.ds .avatar-field button span{width:58px;height:58px;background:#eef3ff;color:#345de1;display:grid;place-items:center;border-radius:18px;overflow:hidden}
.ds .avatar-field button img,.ds .mgmt-business .site-sign img{width:100%;height:100%;object-fit:cover}
.mgmt-business.product-panel-body{display:block;width:min(100%,680px);box-sizing:border-box;margin-inline:auto;padding:20px 20px 48px;overflow:visible;color:var(--text,#172433)}
.mgmt-business .business-layout{display:block;padding:0;margin:0}.mgmt-business [hidden]{display:none!important}
.mgmt-business .business-layout>.ops-panel{margin:0;padding:0;border:0;box-shadow:none;background:transparent}
.mgmt-business h2{margin:0 0 18px;color:inherit;font-size:24px;line-height:1.3}.mgmt-business h1 small{font-size:13px;vertical-align:middle;color:#526579;font-weight:600}
.mgmt-business .business-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:12px 0}
.mgmt-business :where(.business-tools) .btn{max-width:100%}.mgmt-business .business-card.btn{display:flex;flex-flow:column;align-items:flex-start;justify-content:center;gap:4px;text-align:left;white-space:normal;overflow-wrap:anywhere;width:100%;min-height:62px;margin-top:7px;padding:12px 15px;background:#f5f7fa;border:none;border-radius:12px}.mgmt-business .business-card strong{font-size:15px}.mgmt-business .business-card span,.mgmt-business-status{font-size:13px;color:#526579}
.mgmt-business .directory-bar,.mgmt-business .directory-item{display:flex;align-items:center;gap:8px;min-width:0}
.mgmt-business .directory-bar{margin:16px 0 12px}
.mgmt-business .directory-bar .btn{flex:none;min-height:42px}
.mgmt-business .directory-field{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px;margin-bottom:15px}
.mgmt-business .directory-field-label{font-weight:650;color:#1a2632;font-size:14px;margin-top:15px}
.mgmt-business :is(.directory-bar,.directory-field,.directory-move) :is(input,select){width:100%;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;padding:9px 10px;border:1px solid #ccd7e2;border-radius:10px;color:#243243;background:#fff;font:inherit;font-size:15px;text-overflow:ellipsis}
.mgmt-business .directory-item{border-radius:12px;background:#f5f7fa;padding-right:8px;margin:8px 0}
.mgmt-business .directory-item .business-card.btn{flex:1;min-width:0;margin:0;background:transparent;height:auto;overflow-wrap:anywhere}
.mgmt-business .directory-item .business-card :is(strong,span){max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:left}
.mgmt-business .directory-item .business-card .directory-location{font-size:12px;color:#315de6;font-weight:600}
.mgmt-business .directory-move-action{color:#315de6;background:#fff;min-height:40px;padding:0 12px;flex:none;border:0;border-radius:10px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.mgmt-business .directory-hint{font-size:14px;line-height:1.5;margin:0 0 12px;color:#526579}
.mgmt-business .directory-move h2{font-size:19px;font-weight:700;line-height:1.4;margin:24px 0 12px}
.mgmt-business .directory-move .business-tools{justify-content:flex-end;gap:10px;margin-top:22px}
.mgmt-business .directory-move .business-tools>.btn{flex:1}
.mgmt-business .directory-move .directory-field-label:has(+.directory-field select[hidden]){display:none}
.mgmt-business .directory-move .directory-field:has(select[hidden]){margin-top:14px}
@media(forced-colors:none){.mgmt-business :is([data-business-ref="business-add"],[data-business-ref="business-delete"],[data-folder-create],.directory-move-action,.directory-filter,.directory-field select,.directory-move select):focus-visible{outline:revert;outline-offset:revert}}
.mgmt-business .field{max-width:100%}.mgmt-business form .business-tools:last-of-type{justify-content:flex-end}
.ds .mgmt-business .site-sign{width:58px;height:58px;background:#eef3ff;color:#345de1;display:grid;place-items:center;border-radius:18px;overflow:hidden}
.ds .mgmt-business .directory-item{padding:4px 10px 4px 2px;margin:12px 0;border:1px solid #e6eaf1;border-radius:20px;background:white;box-shadow:0 3px 14px #1e355307}
.ds .mgmt-business .directory-item .business-card.btn{display:grid;grid-template-columns:50px minmax(0,1fr);gap:3px 14px;padding:14px 10px;justify-items:start;text-align:left;line-height:1.35;border:0}
.ds .mgmt-business .business-card .site-sign{grid-area:1/1/4;align-self:center;width:50px;height:50px;font-size:21px;border-radius:15px}
.ds .mgmt-business .business-card>strong{font-size:17px;color:#1c263a;white-space:normal}
.ds .mgmt-business .business-card>span:last-child{color:#697389;font-size:13px;line-height:1.5}
.ds .mgmt-business .directory-move-action{font-size:13px;border-radius:10px;background:#f4f7fc;min-height:36px;padding:0 10px}
.ds .mgmt-business .order-toolbar-field{min-width:0;flex:1;width:100%}.ds .mgmt-business .order-toolbar-trigger{min-height:48px;color:var(--text-primary)}
.ds .mgmt-business .order-toolbar-trigger span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ds .mgmt-business .order-toolbar-trigger svg{flex:none}
.ds .mgmt-business form .field{margin:10px 0;width:100%;display:block}.ds .mgmt-business .business-tools{gap:8px}.ds .mgmt-business .business-tools .btn{width:auto;border-radius:12px;font-weight:600}
.ds .store-empty{padding:52px 20px;text-align:center;background:#f6f8fc;border-radius:22px;margin-top:24px;word-break:keep-all}.ds .store-empty p{font-size:14px;line-height:1.6;color:#68758a}
.ds .mgmt-business form .ui-phone-shell{display:flex;align-items:center;gap:6px;max-width:100%;width:100%;padding:0 15px;box-sizing:border-box;border-radius:14px;background:#f2f4f7;min-height:56px}
.ds .mgmt-business form .ui-phone-shell input.ui-phone-part{flex:1;min-width:0;width:25%;padding:0;border:0;border-radius:0;background:transparent;text-align:center;box-shadow:none}
.ds .mgmt-business .ui-phone-shell :is([hidden],input[hidden]){display:none!important}
.ds .mgmt-business form .ui-phone-shell:focus-within{outline:2px solid #345ce4;background:white}
.ds .mgmt-business form .field>span:first-child{display:block;margin:0 0 6px;font-weight:600;font-size:14px;color:#354155}
.ds .mgmt-business form .field{margin:16px 0}
.ds .mgmt-business form .ui-email-field>[id$="-regular-error"]{font:inherit;color:var(--danger)}
.ds .mgmt-business form :is(h2,[data-business-ref=business-title]){font-size:24px;font-weight:700;line-height:1.4;margin:0 0 20px}
`;

// The directory supplies records. Only the quote owner can commit the selection.
export function createSavedBusinessBridge(deps){
 const {getState,guard,save,render,blankSite,addressFields,addressStatus,projectSimpleQuote,resetSimple,regionSelection}=deps;
 let directory=[];
 const sitesFor=records=>records.map(row=>{
  const raw=row.profile.regionSelection,selection=(raw&&regionSelection(raw.rootCode,raw.leafCode))||deps.resolveSiteRegion?.(row.profile);
  return {id:'saved-'+row.id,region:selection?[selection.rootLabel,selection.leafLabel].filter(Boolean).join(' '):row.profile.region||'',regionSelection:selection||null};
 });
 return Object.freeze({
  nameFor:id=>directory.find(row=>'saved-'+row.id===id)?.profile.name||'',
  expandKnownSites(value){
   if(directory.length<2||value.sites.some(site=>site.region||site.regionSelection)||value.siteCount!=='1')return;
   value.sites=sitesFor(directory);value.siteCount=String(value.sites.length);value.siteCountConfirmed=true;
  },
  async registerDirectory(rows,isCurrent){
   directory=rows.filter(row=>typeof row?.id==='string'&&row.profile);
   if(!deps.simpleMode||!isCurrent())return;
   deps.refreshLabels?.();
   // A multi-site directory does not imply any single delivery region.
   if(!directory.length||(deps.resolveSiteRegion&&directory.length!==1))return;
   const single=directory.length===1?sitesFor(directory)[0]:null;
   const selection=single?single.regionSelection:deps.defaultRegion?.();
   if(!selection&&!single?.region)return;
   // An initial quote restore can finish while the address book is being read.
   // Rebase once on that committed state without replacing a user's Q3 edit.
   for(let attempt=0;attempt<2&&isCurrent();attempt++){
    const before=getState(),simple=before.simpleQuote;
    if(!simple||simple.regionsDiffer||simple.sharedRegion||simple.sharedRegionSelection||simple.sites.length||simple.siteCount!=='1'||deps.hasDraft?.())return;
    const original=JSON.stringify(before),candidate=structuredClone(before);
    candidate.simpleQuote=projectSimpleQuote({...simple,sharedRegion:single?single.region:[selection.rootLabel,selection.leafLabel].join(' '),sharedRegionSelection:selection,sites:single?[single]:[]});
    const result=await save(candidate,{errorId:'err-q3',canCommit:()=>isCurrent()&&!deps.hasDraft?.()&&JSON.stringify(getState())===original});
    if(result.ok){if(isCurrent()){resetSimple();render();}return;}
    if(result.status!=='CANCELLED')return;
   }
  },
  canOpen:()=>guard('saved-business-open'),
  async load(records,{isCurrent=()=>true}={}){
   if(!Array.isArray(records)||records.length<1||records.length>200||new Set(records.map(x=>x.id)).size!==records.length||records.some(x=>!x?.profile||typeof x.id!=='string'))return {ok:false,status:'INVALID_SELECTION'};
   if(!isCurrent()||!guard('saved-business-load'))return {ok:false,status:'EDIT_PENDING'};
   const original=JSON.stringify(getState()),candidate=structuredClone(getState());
   if(deps.simpleMode){
    const rows=sitesFor(records);
    const value={...candidate.simpleQuote,siteCount:String(rows.length),siteCountConfirmed:true,legacySiteCount:null,regionsDiffer:rows.length>1,sharedRegion:rows[0].region,sharedRegionSelection:rows[0].regionSelection,sites:rows};
    candidate.simpleQuote=projectSimpleQuote(value);
   }else{
    for(const row of records){
     const id='saved-'+row.id,index=candidate.locations.findIndex(site=>site.id===id);
     const p=row.profile,site={...(index<0?blankSite():candidate.locations[index]),id,name:p.name,...addressFields(p),contactPhone:p.contactPhone||'',storePhone:p.storePhone||'',email:p.email||''};
     site.addressState=addressStatus(site).state;site.basicInfoDraft=true;
     if(index<0)candidate.locations.push(site);else candidate.locations[index]=site;
    }
   }
   const result=await save(candidate,{errorId:'err-q3',canCommit:()=>isCurrent()&&JSON.stringify(getState())===original});
   if(result.ok){if(deps.simpleMode)resetSimple();render();}
   return result;
  }
 });
}

// Filter in place. A checked site in another folder is still selected, and
// the existing bridge owns loading, revalidation and quantity preservation.
export function attachSavedFolderView(picker,env,mountFilter){
  const {dialog}=picker,doc=dialog.ownerDocument;
  const list=dialog.querySelector('.qa-copy-targets'),manage=dialog.querySelector('a.ui-copy-action');
  const heading=dialog.querySelector('.qa-copy-target-heading');
  if(heading){heading.hidden=true;heading.textContent='';}
  list.setAttribute('role','group');list.setAttribute('aria-label','저장된 사업장 목록');
  list.classList.add('directory-sites');
  const svg=(path,size)=>{
    const el=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 20 20',width:size,height:size,fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))el.setAttribute(key,value);
    const line=doc.createElementNS(el.namespaceURI,'path');line.setAttribute('d',path);el.append(line);
    return el;
  };
  manage.className='directory-link';
  manage.append(svg('M4 16 16 4M5 4h11v11',14));
  manage.removeAttribute('target');
  manage.href=env.manageHref;
  manage.addEventListener('click',event=>{
    event.preventDefault();
    if(!dialog.open||picker.trigger.disabled||dialog.classList.contains('is-closing'))return;
    // Wait for the native modal to exit before entering the full page.
    dialog.addEventListener('close',()=>{
      if(picker.trigger.isConnected&&!dialog.open)env.openBusinessDirectory(picker.trigger);
    },{once:true});
    dialog.querySelector('[data-copy-cancel]').click();
  });
  const simple=env.simple;
  const header=doc.createElement('div'),box=doc.createElement(simple?'div':'label');
  header.className='directory-toolbar';box.className='directory-scope';
  const scope=doc.createElement('select');scope.setAttribute('aria-label',simple?'사업장 분류':'사업장 폴더');
  const counter=doc.createElement('span');counter.className='directory-count';counter.setAttribute('aria-live','polite');
  const advance=simple?null:doc.createElement('button');
  function scrollHint(){
    if(!advance)return;
    advance.hidden=list.scrollHeight<=list.clientHeight+1;
    const end=list.scrollTop+list.clientHeight>=list.scrollHeight-2;
    advance.setAttribute('aria-label',end?'처음 사업장 보기':'다음 사업장 보기');
    advance.dataset.end=String(end);
  }
  box.append(svg('M2 5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5ZM2 8h16',18),scope);
  header.append(box,counter);list.before(header);
  if(advance){
    box.append(svg('m5 8 5 5 5-5',14));
    advance.type='button';advance.className='directory-next';
    advance.append(svg('m5 8 5 5 5-5',18));header.append(advance);
    list.addEventListener('scroll',scrollHint,{passive:true});
    advance.onclick=()=>{
      if(advance.dataset.end==='true')list.scrollTop=0;
      else list.scrollTop+=Math.max(50,list.clientHeight-58);
      scrollHint();
    };
  }
  let release;
  const unmount=()=>{release?.();release=null;};
  dialog.addEventListener('close',()=>{if(!dialog.open)unmount();});
  env.window.addEventListener('pagehide',unmount);
  const selected=()=>{counter.textContent=list.querySelectorAll('input:checked').length+'개 선택';};
  const option=(value,label)=>{
    const node=doc.createElement('option');node.value=value;node.textContent=label;scope.append(node);
  };
  const filter=()=>{
    for(const row of list.querySelectorAll('[data-directory-folder]'))
      row.hidden=scope.value!=='*'&&scope.value!=='f:'+row.dataset.directoryFolder;
    list.scrollTop=0;scrollHint();
  };
  scope.addEventListener('change',filter);list.addEventListener('change',selected);
  return {
    reset(){unmount();header.hidden=true;scope.replaceChildren();counter.textContent='';list.scrollTop=0;},
    refresh(){
      const rows=list.querySelectorAll('[data-directory-folder]'),folders=new Map();
      for(const row of rows){
        const path=row.dataset.directoryFolder;
        folders.set(path,(folders.get(path)||0)+1);
        if(path){
          const folder=doc.createElement('span');folder.className='directory-prefix';folder.textContent=path+' / ';
          row.querySelector('strong').prepend(folder);
        }
      }
      header.hidden=rows.length<2&&!rows[0]?.dataset.directoryFolder;
      option('*',(simple?'전체':'전체 폴더')+' ('+rows.length+')');
      for(const [folder,n]of folders)option('f:'+folder,(folder||'미분류')+' ('+n+')');
      if(simple&&!header.hidden)release=mountFilter(scope);
      selected();filter();
      if(advance)env.requestAnimationFrame(scrollHint);
    }
  };
}

export function mountBusinessSelection(app,env,folders=attachSavedFolderView){
 const {document,window,member,readBusinesses}=env;
 const add=document.getElementById('add-site'),row=add?.closest('.add-row');
 if(!row)return;
 row.classList.add('r3-saved-business-actions');
 add.dataset.orderNewBusiness='';add.textContent='신규 사업장 추가';
 const shell=window.OrderModalShell,copy=window.OrderCopyDialog;
 if(!member){row.hidden=true;add.hidden=true;add.onclick=null;return;}
 if(!app.savedBusinessBridge||!shell||!copy)return;
 const trigger=document.createElement('button');trigger.type='button';trigger.dataset.orderSavedBusinessOpen='';trigger.textContent='저장된 사업장 추가';trigger.hidden=true;
 row.insertBefore(trigger,add);
 const manage=document.createElement('a');manage.className='ui-copy-action';manage.href=env.manageHref;manage.target='_blank';manage.rel='noopener noreferrer';manage.textContent='사업장 관리';
 // Reuse the production copy presentation and transaction actions. Selection is
 // not a child-copy editor, so its dialog takes the canonical selection class.
 const dialog=copy.create({id:'saved-business-picker',title:'저장된 사업장',fields:'',targets:'',applyLabel:'불러오기',presentation:'contact'});
 dialog.className='q4-regular-dialog r3-saved-business-dialog';
 dialog.querySelector('.qa-copy-accordion-area').hidden=true;
 dialog.querySelector('[data-copy-preview]').hidden=true;
 dialog.querySelector('.qa-copy-target-heading').textContent='견적에 사용할 사업장';
 const list=dialog.querySelector('.qa-copy-targets'),status=dialog.querySelector('[role=status]');
 const close=dialog.querySelector('[data-copy-cancel]'),apply=dialog.querySelector('[data-copy-apply]');
 dialog.querySelector('.qa-copy-targets').after(manage);
 document.body.append(dialog);
 const stage=add.closest('#section-q3');
 let availabilityRevision=0;
 async function refreshAvailability(){
  if(!row.isConnected||stage?.dataset.open!=='true')return;
  const revision=++availabilityRevision;
  try{
   const rows=await readBusinesses(),current=()=>row.isConnected&&revision===availabilityRevision&&stage.dataset.open==='true';
   if(!current())return;
   await app.savedBusinessBridge.registerDirectory?.(rows,current);
   if(current())trigger.hidden=!rows.length;
  }
  catch{if(row.isConnected&&revision===availabilityRevision)trigger.hidden=true;}
 }
 if(stage){
  stage.addEventListener('order-q3-account-ready',refreshAvailability);
  new MutationObserver(changes=>{if(changes.some(change=>change.oldValue!==stage.dataset.open))refreshAvailability();}).observe(stage,{attributes:true,attributeFilter:['data-open'],attributeOldValue:true});
  window.addEventListener('focus',refreshAvailability);
  refreshAvailability();
 }
 let records=[],pending=false,generation=0,active=false;
 const dismiss=()=>{generation++;active=false;return shell.close(dialog);};
 close.onclick=()=>shell.requestClose(dialog,'cancel');
 shell.bind(dialog,dismiss,{onExitIntent:()=>{generation++;active=false;}});
 const currentSession=id=>active&&id===generation&&dialog.open;
 const updateSelection=()=>{apply.disabled=pending||!list.querySelector('input:checked');};
 list.addEventListener('change',updateSelection);
 trigger.onclick=async()=>{
  if(trigger.hidden||pending||!app.savedBusinessBridge.canOpen?.())return;
  const current=++generation;active=true;records=[];list.replaceChildren();status.textContent='사업장을 불러오고 있습니다.';apply.disabled=true;
  shell.open(dialog,{variant:'copy',role:'selection',history:true,returnFocus:()=>trigger.hidden?add:trigger,initialFocus:()=>close});
  try{
   const rows=await readBusinesses();if(!currentSession(current))return;
   records=rows;trigger.hidden=!records.length;
   for(const record of records){
    const label=document.createElement('label');label.className='q4-check-row order-choice-row q4-check-row--multiline';
    const check=document.createElement('input');check.type='checkbox';check.value=record.id;
    const icon=document.createElement('span');icon.className='q4-check-icon order-choice-mark';icon.setAttribute('aria-hidden','true');icon.innerHTML=copy.choiceCheck;
    const text=document.createElement('span');text.className='q4-check-copy';
    const name=document.createElement('strong');name.textContent=record.profile.name;
    const address=document.createElement('span');address.className='q4-regular-muted';address.textContent=[record.profile.road,record.profile.detail].filter(Boolean).join(' ')||record.profile.region||'소재지 미입력';
    text.append(name,document.createElement('br'),address);label.append(check,icon,text);label.dataset.directoryFolder=record.profile.folder||'';list.append(label);
   }
   status.textContent=records.length?(env.simple?'선택한 사업장의 수와 지역으로 바뀝니다. 기존 주문 방식과 희망일은 유지됩니다.':'견적에 사용할 사업장을 선택해 주세요. 이미 불러온 사업장은 최신 정보로 갱신하며, 납품 수량과 일정은 유지됩니다.'):'저장된 사업장이 없습니다. 사업장 관리에서 먼저 등록해 주세요.';
   updateSelection();return current;
  }catch(error){if(currentSession(current))status.textContent=error.message==='AUTH'?'로그인 후 다시 불러와 주세요.':'사업장을 불러오지 못했습니다. 닫고 다시 시도해 주세요.';}
 };
 apply.onclick=async()=>{
  if(pending||!active)return;
  const ids=new Set([...list.querySelectorAll('input:checked')].map(x=>x.value));if(!ids.size){status.textContent='사업장을 하나 이상 선택해 주세요.';return;}
  pending=true;apply.disabled=true;trigger.disabled=true;
  const current=generation,isCurrent=()=>currentSession(current);
  try{const result=await app.savedBusinessBridge.load(records.filter(x=>ids.has(x.id)),{isCurrent});if(!isCurrent())return;if(result.ok)dismiss();else status.textContent=result.status==='EDIT_PENDING'?'작성 중인 입력을 저장하거나 취소한 후 다시 불러와 주세요.':'입력을 반영하지 못했습니다. 기존 입력을 확인한 후 다시 시도해 주세요.';}
  catch{if(isCurrent())status.textContent='입력을 반영하지 못했습니다. 다시 시도해 주세요.';}
  finally{pending=false;trigger.disabled=false;updateSelection();}
 };
 const picker={dialog,trigger,refreshAvailability};
 if(!env.openBusinessDirectory)return picker;
  const folderView=folders(picker,env,env.mountFilter);
  const detailed=!env.simple;
  const open=picker.trigger.onclick;
  const guide=['견적에 사용할 사업장을 선택해 주세요.','이미 불러온 사업장은 최신 정보로 갱신하며,','납품 수량과 일정은 유지됩니다.'];
  const clearGuide=()=>status.removeAttribute('data-directory-guide');
  picker.dialog.querySelector('[data-copy-apply]').addEventListener('click',clearGuide);
  picker.trigger.onclick=async()=>{
    clearGuide();folderView.reset();
    const current=await open();
    if(!currentSession(current))return;
    folderView.refresh();
    if(!detailed&&picker.dialog.querySelector('[data-directory-folder]'))status.textContent='';
    if(detailed&&status.textContent===guide.join(' ')){
      status.dataset.directoryGuide='';status.textContent=guide.join('\n');
    }
  };
 return picker;
}

export const savedBusinessActionsCss = `
#page-form #section-q3 .r3-saved-business-actions{gap:8px;width:100%;padding-inline:0}
#page-form #section-q3 .r3-saved-business-actions>button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-width:0;width:100%;min-height:60px;padding:8px;border:1px dashed #bdc9d5;border-radius:10px;background:transparent;color:var(--text-secondary,#576579);font:inherit;font-size:var(--type-body,.875rem);font-weight:600;line-height:1.45;word-break:keep-all;cursor:pointer}
#page-form #section-q3 .r3-saved-business-actions>[data-order-saved-business-open]{border-color:#a7bced;background:#f3f6ff;color:#365dab}
#page-form #section-q3 .r3-saved-business-actions>button:hover{background:#f4f6f8}
#page-form #section-q3 .r3-saved-business-actions>[data-order-saved-business-open]:hover{background:#e9efff}
#page-form #section-q3 .add-row.r3-saved-business-actions:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr)}
#page-form #section-q3 .r3-saved-business-actions:has(>[data-order-saved-business-open]:not([hidden])):not([hidden]){grid-template-columns:repeat(2,minmax(0,1fr))}
#page-form #section-q3 .r3-saved-business-actions[hidden],
#page-form #section-q3 .r3-saved-business-actions>#add-site[hidden]{display:none}
`;

// Resolve text-only directory entries against the original legal-area catalog.
// Never infer a district from its name alone, or upgrade a road to address proof.
export function resolveSiteRegion(profile,roots,leaves,select){
  const aliases={'서울시':'서울','부산시':'부산','대구시':'대구','인천시':'인천','대전시':'대전','울산시':'울산','세종시':'세종','경상남도':'경남','경상북도':'경북','충청남도':'충남','충청북도':'충북','전라북도':'전북','강원도':'강원','제주도':'제주'};
  const short=label=>aliases[label]||label.replace(/(특별자치시|특별자치도|특별시|광역시|도)$/,'');
  for(const raw of [profile.region,profile.road,profile.jibun]){
    const [prefix,...rest]=String(raw||'').trim().split(/\s+/);
    const root=roots().find(row=>row.label===prefix||short(row.label)===short(prefix));
    if(!root)continue;
    const direct=select(root.code,root.code);if(direct)return direct;
    const district=leaves(root.code).find(row=>row.label===rest[0]||row.label===rest.slice(0,2).join(' '));
    if(district)return select(root.code,district.code);
  }
  return null;
}

// The business name and premises identify a branch. Retain genuine branches
// of the same chain and distinguish two units in the same building.
export function sameQuoteBusiness(left,right){
  const key=value=>String(value||'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
  if(!key(left.name)||key(left.name)!==key(right.name)||key(left.detail)!==key(right.detail))return false;
  // Place and road searches can issue different provider IDs for the same
  // premises. A matching ID is sufficient, a mismatch still needs the road.
  if(left.providerId&&left.providerId===right.providerId&&left.addressProvider===right.addressProvider)return true;
  if(left.road||right.road)return key(left.road)===key(right.road);
  const phone=value=>String(value||'').replace(/\D/g,'');
  return !!phone(left.contactPhone)&&phone(left.contactPhone)===phone(right.contactPhone);
}

// A write is available only through an explicitly attached directory.
export function mountSiteDirectoryChoice(root,{active,adapter,signal,lockName}){
  const anchor=root.querySelector?.('#site-editor-error');
  if(!anchor||!active())return null;
  if(!root.querySelector('#site-save-directory'))anchor.insertAdjacentHTML('beforebegin','<label hidden class="q4-check-row order-choice-row" id="site-directory-choice"><input type="checkbox" id="site-save-directory" aria-describedby="site-directory-error"><span class="q4-check-icon order-choice-mark" aria-hidden="true">'+choiceCheck+'</span><span class="q4-check-copy">내 사업장에 저장</span></label><p id="site-directory-error" class="ui-field-error" role="alert" hidden></p>');
  const check=root.querySelector('#site-save-directory'),owner=check.closest('label'),error=root.querySelector('#site-directory-error');
  const window=anchor.ownerDocument.defaultView;
  let attempt=null;
  function feedback(text=''){
    error.textContent=text;error.hidden=!text;
    check.setAttribute('aria-invalid',String(!!text));
    return false;
  }
  root.querySelector('#site-editor-dialog').addEventListener('input',()=>feedback(),{signal});
  const directory=async()=>{
    if(!active())throw Error('AUTHENTICATION_REQUIRED');
    const result=await adapter.roleRequest('/businesses',null,signal);
    if(!Array.isArray(result?.businesses))throw Error('BUSINESS_DIRECTORY_UNAVAILABLE');
    return result.businesses;
  };
  const duplicate=()=>feedback('이미 저장된 사업장입니다. 저장된 사업장에서 불러와 주세요.');
  return {
    directory,duplicate,
    reset(isNew){owner.hidden=!isNew||!active();check.checked=false;attempt=null;feedback();},
    get checked(){return !owner.hidden&&check.checked;},
    async save(profile,isCurrent){
      const current=()=>active()&&this.checked&&isCurrent();
      const persist=async()=>{
        if(!current())return false;
        const rows=await directory();
        if(!current())return false;
        const signature=JSON.stringify(profile);
        const match=rows.find(row=>sameQuoteBusiness(profile,row.profile));
        if(match)return attempt?.signature===signature&&attempt.body.id===match.id&&match.revision===1?match.id:duplicate();
        if(attempt?.signature!==signature){
          attempt={signature,body:{id:window.crypto.randomUUID(),requestKey:window.crypto.randomUUID(),expectedRevision:0,deleted:false,profile}};
        }
        const {body}=attempt;
        const result=await adapter.roleRequest('/businesses',body,signal);
        if(!current())return false;
        if(result?.id!==body.id||result.revision!==1)throw Error('SAVE_UNCONFIRMED');
        return body.id;
      };
      try{
        const locks=lockName&&window.navigator.locks;
        return await (locks?locks.request(lockName,{signal},persist):persist());
      }catch{
        if(current())feedback('사업장을 저장하지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.');
        return false;
      }
    }
  };
}
