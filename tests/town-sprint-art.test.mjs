import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawDog} from '../town-dogs.js';
import {drawRunner} from '../town-sprint-pup.js';
import {drawSprint} from '../town-sprint-art.js';
import {sprintGame} from '../town-sprint.js';
import {forecast} from '../town-life.js';

// Simulate the low-resolution bitmap, including overdraw: a correct paint
// underneath an opaque layer does not count as a visible coat or accessory.
function pixels(draw){
  const out=new Map(),stack=[];
  draw({fillStyle:'#000000',save(){stack.push(this.fillStyle);},restore(){this.fillStyle=stack.pop();},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isInteger)&&w>0&&h>0);
      assert.match(this.fillStyle,/^(#[a-f0-9]{6}([a-f0-9]{2})?|rgba\([0-9.,]+\))$/i);
      for(let v=Math.max(0,y);v<Math.min(320,y+h);v++)
        for(let u=Math.max(0,x);u<Math.min(240,x+w);u++)out.set(v*240+u,this.fillStyle);
    }});
  assert.equal(stack.length,0);
  return out;
}
const breeds=['hana','puff','corgi','bear'];
test('village coat, custom ears, scarf and crown follow a dog onto the track',()=>{
  for(const breed of breeds)for(const colors of [null,['#ab8052','#5a3822','#fff7cd']]){
    const pet={breed,colors,blaze:true,crown:true},scarf='puff';
    const village=new Set(pixels(g=>drawDog(g,breed,100,100,{pet,scarf,dir:'up'})).values());
    for(const mode of ['ready','run','bump','end']){
      const sprint=new Set(pixels(g=>drawRunner(g,100,100,{pet,scarf,mode,phase:.34})).values());
      for(const c of ['#ffca41','#548b9c',...(colors?[colors[1],'#916d46']:[])]){
        assert.ok(village.has(c)&&sprint.has(c),[breed,mode,c].join(' '));
      }
      if(colors&&mode==='end')assert.ok(sprint.has(colors[2]));
    }
  }
});
test('four breeds stay distinct and reduced motion stops the leg, scarf and ear cycles',()=>{
  const pose=(breed,phase,reduced)=>pixels(g=>drawRunner(g,100,100,{pet:{breed},mode:'run',phase,reduced}));
  // Puff and Bear share a round head in town. Their coats distinguish them.
  const frames=breeds.map(k=>JSON.stringify([...pose(k,0,false)]));
  assert.equal(new Set(frames).size,4);
  for(const k of breeds){
    assert.notDeepEqual(pose(k,0,false),pose(k,.25,false));
    assert.deepEqual(pose(k,0,true),pose(k,.7,true));
  }
});
test('the coast uses the town forecast, paints whole pixels and leaves race state untouched',()=>{
  const game=sprintGame({day:3}),before=JSON.stringify(game.state);
  const scene=(climate,night=0)=>pixels(g=>drawSprint(g,game,{breed:'hana'},'hana',true,{climate,night}));
  const days=[0,1,2,3].map(k=>scene({...forecast(new Date(2026,1,1),k),weather:'晴'}));
  for(const p of days)assert.equal(p.size,240*320);
  assert.equal(new Set(days.map(p=>p.get(124*240+231))).size,4);
  const summer={season:1,weather:'晴'};
  assert.notEqual(days[1].get(0),scene(summer,1).get(0));
  const rain=scene({season:1,weather:'阵雨',rain:true});
  assert.ok([...rain.values()].includes('#cbecffb0'));
  assert.equal(JSON.stringify(game.state),before);
});
