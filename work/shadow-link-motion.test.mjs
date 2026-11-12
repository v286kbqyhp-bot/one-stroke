import test from 'node:test';import assert from 'node:assert/strict';
import {updateShadowLink,shadowLinkMarkup} from '../public/shadow-link-motion.mjs';
import {ribbon} from '../public/elastic-geometry.mjs';
const a={x:30,y:30},b={x:120,y:30};
test('growth, fusion, neck and recoil finish and preserve original silhouette',()=>{
 let s;for(let i=0;i<60;i++)s=updateShadowLink(s,true,1/60);
 assert.ok(s.progress>.8&&s.progress<1);
 assert.ok(shadowLinkMarkup(a,b,16,s).includes('stroke-linecap="round"'));
 for(let i=0;i<40;i++)s=updateShadowLink(s,true,1/60);
 assert.equal(shadowLinkMarkup(a,b,16,s),`<path d="${ribbon(a,b,16)}" fill="#202820"/>`);
 s=updateShadowLink(s,false,.2);assert.ok(s.releasing);assert.ok(!shadowLinkMarkup(a,b,16,s).includes('NaN'));
 s=updateShadowLink(s,false,.2);assert.ok(shadowLinkMarkup(a,b,16,s).includes('stroke-linecap'));
 s=updateShadowLink(s,false,.3);assert.equal(shadowLinkMarkup(a,b,16,s),'');
});
test('rapid changes stay bounded and reduced motion is immediate',()=>{
 let s;for(let i=0;i<1000;i++){s=updateShadowLink(s,i%13<7,1/60);assert.ok(s.progress>=0&&s.progress<=1);assert.ok(!/NaN|Infinity/.test(shadowLinkMarkup(a,b,16,s)));}
 assert.equal(updateShadowLink(s,true,.01,true).progress,1);assert.equal(updateShadowLink(s,false,.01,true).progress,0);
});
