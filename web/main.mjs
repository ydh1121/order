import {mountOrderBrand} from './brand.mjs';
import {createOrderApp} from './app.mjs';
import {createQ4Review} from './q4-review.mjs';

mountOrderBrand();

let requestVerification;
const app=createOrderApp({onAuthRequest:request=>requestVerification?.(request),quoteMode:new URL(location.href).searchParams.get('mode')==='simple'?'simple':'detailed'});
const review=createQ4Review({bridge:app.regularBridge});
app.connectQ4(review);
import {mountIntroduction} from './introduction.mjs';
requestVerification=mountIntroduction(document,{onHomeRequest:app.showHome,openDetailed:app.openDetailed});
await app.boot();
