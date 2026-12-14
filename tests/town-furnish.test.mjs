import test from 'node:test';
import assert from 'node:assert/strict';
import {readInterior,furnishAction,furnishPanel,furnishings,furnishCategories,shareInterior,parseInterior,paintFurnishPreview} from '../town-furnish.js';
import {drawDen} from '../town-den.js';
const state=()=>({bones:50,interior:readInterior(),neighbors:{puff:{done:false},corgi:{done:false},bear:{done:false}}});
const act=(s,id,draft)=>furnishAction(s,{type:'furnish',id,draft});
const open=s=>act(s,'open').draft;
const choose=(s,draft,id)=>act(s,'choose-'+id,draft).draft;
function context(){const ops=[];return {ops,save(){},restore(){},translate(){},scale(){},clearRect(){},fillRect(...a){ops.push([this.fillStyle,...a]);},drawImage(){ops.push(['cached']);}};}
test('safe default migration and known choices only; no prototype or private fields',()=>{
 const s=readInterior({owned:['bed-cloud','bogus'],equipped:{wall:'wall-rose',bed:'bed-cloud',rug:'__proto__'},secret:23});
 assert.equal(s.equipped.wall,'wall-cream');assert.equal(s.equipped.bed,'bed-cloud');assert.equal(s.equipped.rug,'rug-oat');assert.equal(s.secret,undefined);assert.equal(s.owned.includes('bogus'),false);
 assert.deepEqual(readInterior(null),readInterior());
});
test('five visible categories each have at least three choices and free routes',()=>{
 assert.ok(furnishCategories.length>=4);
 for(const [category] of furnishCategories){const choices=furnishings.filter(i=>i.category===category);assert.ok(choices.length>=3);assert.ok(choices.some(i=>i.cost===0&&!i.neighbor));}
 assert.ok(furnishings.some(i=>i.cost>0));
});
test('previews and cancellation never charge or mutate saved room',()=>{
 const s=state(),before=JSON.stringify(s),draft=choose(s,open(s),'sofa-blue');
 assert.equal(draft.equipped.sofa,'sofa-blue');assert.equal(JSON.stringify(s),before);act(s,'cancel',draft);assert.equal(JSON.stringify(s),before);
});
test('save atomically purchases selected furniture and never charges twice',()=>{
 const s=state();let draft=choose(s,open(s),'sofa-blue');draft=choose(s,draft,'wall-rose');
 const result=act(s,'save',draft);assert.equal(result.cost,19);assert.equal(s.bones,31);assert.equal(s.interior.equipped.sofa,'sofa-blue');
 assert.equal(act(s,'save',draft).cost,0);assert.equal(s.bones,31);assert.deepEqual(readInterior(JSON.parse(JSON.stringify(s.interior))),s.interior);
});
test('insufficient funds and malformed drafts have no partial side effects',()=>{
 const s=state(),draft=choose(s,open(s),'sofa-blue');s.bones=2;const before=JSON.stringify(s);
 assert.equal(act(s,'save',draft).ok,false);assert.equal(JSON.stringify(s),before);
 assert.equal(act(s,'save',{equipped:{wall:'__proto__'}}).ok,false);assert.equal(JSON.stringify(s),before);
 assert.equal(act(s,'save').ok,false);
});
test('one unique strict completion unlock per neighbor is rechecked at save',()=>{
 const gifts=furnishings.filter(i=>i.neighbor);assert.equal(gifts.length,3);assert.deepEqual(new Set(gifts.map(i=>i.neighbor)),new Set(['puff','corgi','bear']));
 for(const item of gifts){const s=state();let draft=open(s);assert.equal(act(s,'choose-'+item.id,draft).ok,false);s.neighbors[item.neighbor].done=1;assert.equal(act(s,'choose-'+item.id,draft).ok,false);s.neighbors[item.neighbor].done=true;draft=choose(s,draft,item.id);s.neighbors[item.neighbor].done=false;assert.equal(act(s,'save',draft).ok,false);s.neighbors[item.neighbor].done=true;assert.equal(act(s,'save',draft).ok,true);assert.equal(s.interior.equipped[item.category],item.id);}
});
test('share code contains appearance only; invalid and category-swapped codes rejected',()=>{
 const s=state();s.neighbors.puff.done=true;const draft=choose(s,open(s),'bed-cloud');act(s,'save',draft);
 const paid=choose(s,open(s),'sofa-blue');act(s,'save',paid);
 const code=shareInterior({...s.interior,secret:'private',bones:1000,neighbors:s.neighbors});const guest=parseInterior(code);
 assert.deepEqual(guest,{equipped:s.interior.equipped});assert.equal(shareInterior(guest),code);assert.deepEqual(Object.keys(guest),['equipped']);assert.ok(code.length<30);
 for(const bad of [null,'','1.0.0.0.0.0',code+'.1','__proto__',code.replace(/^1/,'2')])assert.equal(parseInterior(bad),null);
});
test('each non-default selection makes a real distinct room drawing',()=>{
 const initial=readInterior(),g=context();drawDen(g,{interior:initial});const baseline=JSON.stringify(g.ops);
 for(const item of furnishings){if(initial.equipped[item.category]===item.id)continue;const ctx=context();drawDen(ctx,{interior:{equipped:{...initial.equipped,[item.category]:item.id}}});assert.notEqual(JSON.stringify(ctx.ops),baseline,item.id);}
});
test('mobile picker uses single-colon action values and has save/cancel and live preview',()=>{
 const s=state(),[title,html]=furnishPanel(s,open(s));assert.ok(title.length);assert.match(html,/data-furnish-preview/);assert.match(html,/furnish:save/);assert.match(html,/furnish:cancel/);
 for(const [,value] of html.matchAll(/data-action="([^"]+)"/g))assert.equal(value.split(':').length,2);
 const g=context(),canvas={width:288,height:192,getContext:()=>g};paintFurnishPreview({querySelector:()=>canvas,querySelectorAll:()=>[]},s,open(s));assert.ok(g.ops.length>100);
});
test('static interior cache reuses room and invalidates on furniture changes',async()=>{
 let count=0;globalThis.OffscreenCanvas=class {constructor(){count++;}getContext(){return context();}};
 try{const {drawDen:draw}=await import('../town-den.js?cache-furnish-test');const s=state(),g=context();draw(g,{interior:s.interior});draw(g,{interior:s.interior,time:10,night:1});assert.equal(count,1);draw(g,{interior:{equipped:{...s.interior.equipped,wall:'wall-sage'}}});assert.equal(count,2);draw(g,{interior:s.interior});assert.equal(count,2);}finally{delete globalThis.OffscreenCanvas;}
});
