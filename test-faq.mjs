import assert from 'node:assert/strict';
import {initial,raw,act,actions,has,signature,successors} from './engine.mjs';
const put=(s,id,x,y)=>Object.assign(s.pieces.find(p=>p.id===id),{x,y});
const pos=(s,id)=>{const p=s.pieces.find(p=>p.id===id);return [p.x,p.y];};
let s=initial(0,[1,2]);Object.assign(s,{turn:2,left:2});
for(const [id,x,y]of [['t0',2,4],['t1',3,0],['fast',4,0],['r1',2,3],['flag',4,1]])put(s,id,x,y);
const action={kind:'move',id:'r1',dir:0,steps:1,pullSteps:1,pull:true},before=signature(s),n=act(s,action);
assert.deepEqual(pos(n,'r1'),[2,2]);assert(!has(n,n.pieces.find(p=>p.id==='r1'),'you0'));assert(has(n,n.pieces.find(p=>p.id==='r1'),'fast'));
const continued=act(s,{...action,steps:2});assert.deepEqual(pos(continued,'r1'),[2,1]);assert(!has(continued,continued.pieces.find(p=>p.id==='r1'),'you0'));
assert(actions(s).some(a=>a.id==='r1'&&a.dir===0&&a.steps===2&&a.pullSteps===1));assert.equal(signature(s),before);
assert([...successors(s)].some(edge=>edge.action.id==='r1'&&edge.action.steps===2&&edge.action.pullSteps===1));
assert.equal(raw(continued,{kind:'move',id:'r1',dir:0}),null); // YOU is gone on the next action.
// FAST itself persists through the action that pulls its rule apart.
s=initial(0,[2]);put(s,'baba',1,2);put(s,'fast',0,2);put(s,'flag',4,1);
let result=raw(s,{kind:'move',id:'baba',dir:1,steps:2,pullSteps:1});
assert.deepEqual(pos(result,'baba'),[3,2]);assert(!has(result,result.pieces.find(p=>p.id==='baba'),'fast'));
assert.equal(raw(result,{kind:'move',id:'baba',dir:3,steps:2}),null);
// Broken MELT still applies when a CURIOUS reaction enters the hot river.
s=initial(0,[3,4]);put(s,'t2',0,2);put(s,'melt',1,2);put(s,'baba',1,3);put(s,'flag',3,2);const meltBefore=JSON.stringify(s);
result=raw(s,{kind:'move',id:'baba',dir:0});assert.deepEqual(pos(result,'flag'),[null,null]);assert.equal(JSON.stringify(s),meltBefore);
// Active SQUARE properties and YOU/FAST also survive for the entire action.
s=initial(0,[2,5]);put(s,'square',2,4);put(s,'fast',3,4);put(s,'t0',0,1);put(s,'t4',1,1);
result=raw(s,{kind:'move',id:'t4',dir:1,steps:2});assert.deepEqual(pos(result,'t4'),[3,1]);assert(!has(result,result.pieces.find(p=>p.id==='t4'),'you0'));
// A new CURIOUS rule cannot start reacting between FAST steps.
s=initial(0,[2,4]);put(s,'fast',0,2);put(s,'baba',2,0);put(s,'curious',1,0);put(s,'keke',3,2);
result=raw(s,{kind:'move',id:'baba',dir:1,steps:2,pullSteps:1});assert.deepEqual(pos(result,'keke'),[3,2]);assert.deepEqual(pos(result,'baba'),[4,0]);assert(has(result,result.pieces.find(p=>p.id==='keke'),'curious'));
// Rule activation is not ENTER: placing CURIOUS must not attract Keke yet.
s=initial(1,[4]);Object.assign(s,{turn:2,left:2});put(s,'keke',3,0);put(s,'baba',0,3);put(s,'flag',0,4);
const curious=act(s,{kind:'place',id:'curious',x:2,y:0});assert.deepEqual(pos(curious,'keke'),[3,0]);assert.deepEqual(pos(curious,'curious'),[2,0]);assert(has(curious,curious.pieces.find(p=>p.id==='keke'),'curious'));
// A later entry can be the second action of the same turn; placement counts.
const entered=act(curious,{kind:'place',id:'t0',x:3,y:1});assert.deepEqual(pos(entered,'keke'),[3,1]);assert.deepEqual(pos(entered,'t0'),[3,2]);
const aiActivation=[...successors(s)].find(edge=>edge.action.kind==='place'&&edge.action.id==='curious'&&edge.action.x===2&&edge.action.y===0);
assert(aiActivation);assert.deepEqual(pos(aiActivation.state,'keke'),[3,0]);
// Staying within an already shared column does not enter it again.
const aligned=structuredClone(curious);aligned.player=0;put(aligned,'baba',3,3);
assert.deepEqual(pos(raw(aligned,{kind:'move',id:'baba',dir:2}),'keke'),[3,0]);
// Fresh automatic movement AFTER activation can trigger it in this same turn.
s=initial(1,[4,22]);Object.assign(s,{turn:2,left:1});for(const [id,x,y]of [['keke',3,0],['baba',0,3],['flag',0,4],['r1',4,1]])put(s,id,x,y);
const endEntry=raw(s,{kind:'place',id:'curious',x:2,y:0,thirstyChoices:[{id:'r1',dir:3}]});assert.deepEqual(pos(endEntry,'keke'),[3,1]);assert.deepEqual(pos(endEntry,'curious'),[2,0]);assert.deepEqual(pos(endEntry,'r1'),[2,2]);
// Continuous effects still apply immediately at activation; MELT needs no ENTER.
s=initial(0,[3]);put(s,'baba',0,1);assert.deepEqual(pos(raw(s,{kind:'place',id:'melt',x:0,y:2}),'baba'),[null,null]);
// A real CURIOUS + SHEEP cycle: actor Keke loses instead of the action disappearing.
s=initial(1,[4,25]);Object.assign(s,{turn:2,left:2});
for(const [id,x,y]of [['baba',1,2],['keke',4,0],['r1',2,2],['r2',1,3],['flag',3,3],['curious',0,2],['sheep2',2,0]])put(s,id,x,y);
const loopAction={kind:'move',id:'keke',dir:2,steps:1,pullSteps:0,pull:false},loopBefore=JSON.stringify(s),lost=act(s,loopAction);
assert.equal(lost.winner,0);assert(lost.log.some(line=>line.includes('Ääretön silmukka')));assert.equal(JSON.stringify(s),loopBefore);
assert(actions(s).some(a=>a.kind==='move'&&a.id==='keke'&&a.dir===2&&a.pullSteps===0));
// Repeating a board while different work is pending is not an infinite loop.
s=initial(1,[4,25]);Object.assign(s,{turn:2,left:2});
for(const [id,x,y]of [['baba',3,4],['keke',1,3],['r1',1,4],['r2',3,2],['flag',2,4],['t0',1,0],['curious',2,0],['sheep',0,2]])put(s,id,x,y);
result=act(s,{kind:'move',id:'keke',dir:1});assert.equal(result.winner,null);assert(!result.log.some(line=>line.includes('silmukka')));
// A chosen order that loops loses even when another selectable order terminates.
s=initial(0,[4,24]);Object.assign(s,{turn:2,left:2});
for(const [id,x,y]of [['baba',1,3],['keke',0,3],['r1',2,2],['r2',2,1],['flag',1,2],['t0',1,0],['curious',2,0],['scared',0,2]])put(s,id,x,y);
const chosen={kind:'move',id:'baba',dir:1},unchanged=JSON.stringify(s);
result=act(s,chosen);assert.equal(result.winner,1);assert(result.log.some(line=>line.includes('Ääretön silmukka')));assert.equal(JSON.stringify(s),unchanged);
assert(actions(s).some(a=>a.kind==='move'&&a.id==='baba'&&a.dir===1&&!a.pull));
const other=act({...s,effectOrder:['flag','r1','baba','r2','keke']},chosen);assert.equal(other.winner,null);
// SQUARE reaction participants have no six-object restriction.
s=initial(1,[4,5]);Object.assign(s,{turn:2,left:2});
for(const [id,x,y]of [['baba',2,2],['keke',1,1],['r1',1,3],['r2',4,3],['flag',3,1],['t4',0,2],['t5',2,0],['curious',4,0],['square',3,0]])put(s,id,x,y);
result=act(s,{kind:'move',id:'keke',dir:2});assert.equal(result.winner,0);assert(result.log.some(line=>line.includes('Ääretön silmukka')));
// Finishing an action and winning precedes separate end-of-turn THIRSTY.
s=initial(0,[22]);for(const [id,x,y]of [['t0',3,0],['t4',4,0],['keke',4,2],['baba',0,3],['r1',1,3]])put(s,id,x,y);
result=raw(s,{kind:'move',id:'baba',dir:1});assert.equal(result.winner,0);assert.deepEqual(pos(result,'r1'),[1,3]);
console.log('Rulebook regressions passed: action-long properties, CURIOUS requires a fresh ENTER after activation (including second action and THIRSTY), AI successors, loop loss, WIN and input immutability.');
