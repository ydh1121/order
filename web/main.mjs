import {mountOrderBrand} from './brand.mjs';
import {createOrderApp} from './app.mjs';
import {createQ4Review} from './q4-review.mjs';
import {mountTouchPress} from './quote-controls.mjs';
import {mountIntroduction} from './introduction.mjs';

// One editor, including its body, allocation dialog, lifecycle and navigation.
// An embedding page owns its header, services and scoped DOM.
export async function mountOrderEditor(options={},connect){
 const app=createOrderApp(options);
 const environment=app.environment??options.environment;
 const review=createQ4Review({bridge:app.regularBridge,environment});
 app.connectQ4(review);
 connect?.(app);
 await app.boot();
 return app;
}

if(document.querySelector('body > header.header .brand')&&document.getElementById('page-home')){
 mountOrderBrand();
 const press=new AbortController();
 mountTouchPress(document,press.signal);
 window.addEventListener('pagehide',e=>{if(!e.persisted)press.abort();});
 let requestVerification;
 void mountOrderEditor({
  onAuthRequest:request=>requestVerification?.(request),
  quoteMode:new URL(location.href).searchParams.get('mode')==='simple'?'simple':'detailed'
 },app=>{
  requestVerification=mountIntroduction(document,{mountOrderEditor,onHomeRequest:app.showHome,openDetailed:app.openDetailed});
 });
}
