export function identity({root,identity,mountAvatar}){
  const box=root.ownerDocument.createElement('header');
  box.className='account-identity';
  identity.before(box);box.append(identity);
  mountAvatar?.(box);
}

export function personal({root,form,current,signal,name,phone,mountAvatar}){
  function element(parent,tag,className='',text){
    const node=parent.ownerDocument.createElement(tag);
    if(className)node.className=className;
    if(text!==undefined)node.textContent=text;
    return node;
  }

  function icon(parent,name){
    const paths={
      reveal:'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
      conceal:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 13 7M9 10q-1 6 5 5',
    };
    const ns='http://www.w3.org/2000/svg',doc=parent.ownerDocument;
    const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.classList.add('account-symbol');path.setAttribute('d',paths[name]);svg.append(path);
    return svg;
  }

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
