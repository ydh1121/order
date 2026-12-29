import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parse} from 'acorn';
import {mountOrderMenu} from '../../web/order-menu.mjs';

import {paintOneTimeOrders, showAddressReselection} from '../../web/quote-controls.mjs';
import {addressStatus} from '../../web/address-contract.mjs';

test('Only explicitly one-time allocations of the same product earn one Q2 badge',()=>{
 const labels=[];
 const row={dataset:{lineId:'1'},ownerDocument:{createElement:()=>({dataset:{},remove(){labels.splice(labels.indexOf(this),1);}})},
  querySelector:s=>s==='legend'?{append:node=>labels.push(node)}:labels[0]};
 const once={lineId:1,mode:'ONCE',modeExplicit:true};
 const regular={...once,mode:'FIXED',qty:'1'};
 const paint=allocations=>paintOneTimeOrders([row],allocations);
 paint([]);assert.equal(labels.length,0);
 paint([regular]);assert.equal(labels.length,0);
 paint([{...once,modeExplicit:false}]);assert.equal(labels.length,0);
 paint([once,{...regular,lineId:2}]);paint([once,once]);
 assert.equal(labels.length,1);assert.equal(labels[0].textContent,'1회 주문');
 paint([once,regular]);assert.equal(labels.length,0);
});

test('A restored text-only road prompts reselection and clears stale validation on replacement',()=>{
 const attrs=new Map(),lines=[];
 const trigger={ownerDocument:{createElement:()=>({dataset:{}})},querySelector:()=>({append:n=>lines.push(n)}),
  setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 const paint=issue=>{lines.length=0;showAddressReselection(trigger,issue);};
 paint(addressStatus({}).issue);assert.equal(lines.length,0);
 const {issue}=addressStatus({road:'이전 입력'});
 paint(issue);assert.equal(lines[0].textContent,issue.message);assert.equal(attrs.get('aria-description'),issue.message);
 for(const key of ['aria-describedby','aria-invalid','data-order-invalid'])attrs.set(key,'true');
 trigger.nextElementSibling={hasAttribute:n=>n==='data-order-error-note',remove(){trigger.nextElementSibling=null;}};
 paint(null);assert.equal(lines.length,0);assert.equal(attrs.size,0);assert.equal(trigger.nextElementSibling,null);
});

// Exercise the actual result callback without starting the editor, transport or storage.
const source=await readFile(new URL('../../web/app.mjs',import.meta.url),'utf8');
const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'});
const body=ast.body.find(n=>n.declaration?.id?.name==='createOrderApp').declaration.body.body;
const notice=body.find(n=>n.id?.name==='explainResultAction');
const screen=body.flatMap(n=>n.declarations||[]).find(d=>d.id.name==='resultScreen');
const callback=screen.init.arguments[1].properties.find(p=>p.key.name==='onAction');
function controls({onAuthRequest=null,privateProduct=false,delayedHistory=false}={}){
 const map=new Map(),events=[],callbacks=[],history={state:null},frames=[];
 function node(){
  const children=new Map();
  return {setAttribute(){},querySelector(key){if(!children.has(key))children.set(key,{});return children.get(key);}};
 }
 const document={createElement:node,body:{append(element){map.set(element.id,element);}}};
 map.set('receipt',node());
 const $=id=>{if(!map.has(id)&&id!=='result-action-notice')map.set(id,node());return map.get(id);};
 const shell={
  open(dialog,config){
   assert.equal(config.history,true);assert.equal(config.role,'confirm');dialog.open=true;events.push(config);
   if(delayedHistory)history.state={token:events.length};
  },
  close(dialog,{after}={}){dialog.open=false;after?.();}
 };
 const ctx=vm.createContext({$,document,window:{OrderModalShell:shell},onAuthRequest,
  privateProduct:privateProduct?{navigate(action,id){callbacks.push([action,id]);}}:null,URL,history,
  performance:{now:()=>0},requestAnimationFrame:fn=>frames.push(fn),
  issuedId:()=>privateProduct?'issued':null,location:{origin:'https://example.test',assign:url=>callbacks.push(url)},show:page=>callbacks.push(page)});
 const action=vm.runInContext(source.slice(notice.start,notice.end)+'\n({'+source.slice(callback.start,callback.end)+'}).onAction',ctx);
 return {action,$,events,callbacks,history,frames};
}
test('public result has three specific non-submission notices, one modal and same-mode input return',()=>{
 const {$,action,events,callbacks}=controls();
 let previous=null;
 for(const [id,label] of [['verify','사업자 확인'],['consult','상담'],['delivery','납품']]){
  action(id);action(id);
  const dialog=$('result-action-notice');
  if(previous)assert.equal(dialog,previous);
  previous=dialog;
  assert.ok($('result-action-title').textContent.includes(label));
  assert.equal(events.at(-1).returnFocus,$('receipt').querySelector('[data-action="'+id+'"]'));
  assert.equal(events.at(-1).initialFocus(),dialog.querySelector('[data-result-close]'));
  dialog.querySelector(id==='delivery'?'[data-result-inputs]':'[data-result-close]').onclick();
  assert.equal(dialog.open,false);
 }
 assert.equal(events.length,3);
 assert.deepEqual(callbacks,['form']);
});
test('immediate close waits for the dialog history entry to retire before returning to inputs',()=>{
 const {$,action,frames,callbacks,history}=controls({delayedHistory:true});
 action('verify');
 $('result-action-notice').querySelector('[data-result-inputs]').onclick();
 frames.shift()();
 assert.deepEqual(callbacks,[]);
 history.state=null;
 frames.shift()();
 assert.deepEqual(callbacks,['form']);
 assert.equal(frames.length,0);
});
test('only the supplied history owner receives issued actions and identifiers',()=>{
 let attempts=0;
 const supplied=controls({onAuthRequest:()=>attempts++});
 supplied.action('verify');assert.equal(attempts,1);assert.equal(supplied.events.length,0);
 supplied.action('consult');assert.equal(attempts,1);assert.equal(supplied.events.length,1);
 const issued=controls({privateProduct:true,onAuthRequest:()=>assert.fail('private path')});
 for(const key of ['verify','consult','delivery','same'])issued.action(key);
 assert.equal(issued.events.length,0);
 assert.deepEqual(issued.callbacks,[['verify',null],['consult','issued'],['delivery','issued'],['same','issued']]);
});
test('public markup cannot enable issued history or select a review endpoint',async()=>{
 const get=name=>body.flatMap(n=>n.declarations||[]).find(d=>d.id.name===name).init;
 const src=name=>source.slice(get(name).start,get(name).end);
 const probe=issuedQuotes=>vm.runInNewContext('const privateProduct='+src('privateProduct')+';('+src('issuedId')+')()',
   {document:{documentElement:{dataset:{r3QuoteMode:'detailed'}}},issuedQuotes,URLSearchParams,location:{search:'?quote=issued'}});
 for(const owner of [null,{}, {read(){}},{navigate(){}}])assert.equal(probe(owner),null);
 assert.equal(probe({read(){},navigate(){}}),'issued');
 const read=body.find(n=>n.id?.name==='readIssuedResult'),signal=new AbortController().signal;
 const load=async response=>vm.runInNewContext('('+source.slice(read.start,read.end)+')("issued")',{
  issuedRequest:{signal},privateProduct:{read(id,options){assert.equal(id,'issued');assert.equal(options.signal,signal);return response;}},
  projectIssuedQuoteResult:data=>data.id
 });
 await assert.rejects(load({ok:false,status:403}),error=>error.status===403);
 await assert.rejects(load({ok:true,json:async()=>({id:'other'})}),/QUOTE_MISMATCH/);
 assert.equal(await load({ok:true,json:async()=>({id:'issued'})}),'issued');
 assert.doesNotMatch(source,/\/api\/ia\/|\/ia\?view=|roles-r3|pricing-r3/);
 const brand=await readFile(new URL('../../web/brand-account-menu.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(brand,/\b[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\b/i);
});
test('menu reads once per visible visit and discards stale responses',async t=>{
 const reads=[];
 let menu,notify;
 const element=()=>Object.assign(new EventTarget(),{dataset:{},children:[],attributes:{},
   setAttribute(key,value){this.attributes[key]=value;},
   append(...children){this.children.push(...children);this.firstElementChild=this.children[0];},
   focus(){doc.activeElement=this;},remove(){}});
 let authenticated=false;
 const brand={after:el=>{menu=el;},__orderAccountMenu:{inspect:()=>({authenticated})}};
 const win=Object.assign(new EventTarget(),{AbortController}),doc=Object.assign(new EventTarget(),{
  hidden:false,defaultView:win,createElement:element,createElementNS:element,hasFocus:()=>true,
  getElementById:()=>null,querySelector:key=>key==='header.header'?{querySelector:()=>brand}:null});
 brand.ownerDocument=doc;
 win.MutationObserver=class{
  constructor(callback){notify=records=>callback(records.map(record=>({attributeName:'data-authenticated',...record})));}
  disconnect(){}
  observe(target,options){assert.equal(target,brand);assert.equal(options.attributeOldValue,true);}
 };
 const replacements={window:win,document:doc,fetch:(path,options)=>new Promise(resolve=>reads.push({path,options,resolve}))};
 for(const [name,value] of Object.entries(replacements)){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,value});
  t.after(()=>previous?Object.defineProperty(globalThis,name,previous):delete globalThis[name]);
 }
 const visible=flag=>{doc.hidden=!flag;doc.dispatchEvent(new Event('visibilitychange'));};
 const answer=async(i,enabled)=>{
  const {path,options,resolve}=reads[i];
  assert.equal(path,'/api/order/features');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
  resolve({ok:true,json:async()=>({orderMenu:enabled})});
  await new Promise(done=>setImmediate(done));
 };
 let switches=0;
 const selector=mountOrderMenu({simple:true,switchMode(){switches++;}});
 t.after(()=>selector.destroy());
 assert.equal(reads.length,0);assert.equal(menu.hidden,true);
 authenticated=true;win.dispatchEvent(new Event('pageshow'));
 await answer(0,true);
 const [trigger,panel]=menu.children;
 assert.equal(panel.id,'order-mode-menu');
 assert.deepEqual(panel.children.map(row=>row.dataset.orderMode),['simple','detailed']);
 assert.deepEqual(panel.children.map(row=>row.firstElementChild.attributes['data-intro-icon']),['bolt','file-search']);
 trigger.dispatchEvent(new Event('click'));await Promise.resolve();
 assert.equal(doc.activeElement,panel.children[0]);
 panel.children[0].dispatchEvent(new Event('click'));assert.equal(switches,0);
 trigger.dispatchEvent(new Event('click'));await Promise.resolve();
 panel.children[1].dispatchEvent(new Event('click'));assert.equal(switches,1);
 assert.equal(doc.activeElement,trigger);assert.equal(panel.hidden,true);
 win.dispatchEvent(new Event('pageshow'));assert.equal(reads.length,1);assert.equal(menu.hidden,false);
 visible(false);visible(true);assert.equal(reads.length,2);
 win.dispatchEvent(new Event('pagehide'));visible(false);win.dispatchEvent(new Event('pageshow'));
 visible(true);win.dispatchEvent(new Event('pageshow'));assert.equal(reads.length,3);
 await answer(2,false);await answer(1,true);assert.equal(menu.hidden,true);
 visible(false);visible(true);authenticated=false;await answer(3,true);
 assert.equal(menu.hidden,true);visible(false);visible(true);assert.equal(reads.length,4);
 authenticated=true;notify([{oldValue:'false'}]);
 assert.equal(reads.length,5);
 notify([{oldValue:'true'},{oldValue:'false'}]);
 assert.equal(reads.length,6);
 await answer(4,true);assert.equal(menu.hidden,true);
 await answer(5,true);assert.equal(menu.hidden,false);
 notify([{oldValue:'true'}]);assert.equal(reads.length,6);
 authenticated=false;notify([{oldValue:'true'}]);assert.equal(menu.hidden,true);
 trigger.dispatchEvent(new Event('click'));await Promise.resolve();
 panel.children[1].dispatchEvent(new Event('click'));assert.equal(switches,1);assert.equal(panel.hidden,true);
});
