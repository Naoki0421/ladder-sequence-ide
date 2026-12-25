const D=require('path').join(__dirname,'../');const E=require(D+'engine.js');const L=require(D+'lessons.js');const A=require('assert');
for(const q of L.tasks){A(!E.runTest(q.p,q.steps).every(x=>x.ok),q.id+' start passes');const r=E.runTest(q.sol,q.steps);A(r.every(x=>x.ok),q.id+JSON.stringify(r));console.log(q.id,'ok',E.lint(q.sol).map(x=>x.m))}
const ex=id=>L.examples.find(e=>e.id==id).p;
const T=(id,s)=>{const r=E.runTest(ex(id),s);A(r.every(x=>x.ok),id+JSON.stringify(r));console.log(id,'ok',E.lint(ex(id)).map(x=>x.m))};
T('ab',[{want:{Y0:0,Y1:1}},{set:{X0:1},want:{Y0:1,Y1:0}}]);
T('andor',[{set:{X1:1},want:{Y0:0,Y1:1}},{set:{X0:1},want:{Y0:1,Y1:1}}]);
T('hold',[{set:{X0:1},want:{Y0:1}},{set:{X0:0},want:{Y0:1,Y1:1}},{set:{X1:1},want:{Y0:0,Y1:0}}]);
T('inter',[{set:{X0:1},want:{Y0:1}},{set:{X0:0,X1:1},want:{Y0:1,Y1:0}},{set:{X1:0,X2:1},want:{Y0:0}},{set:{X2:0,X1:1},want:{Y1:1,Y0:0}}]);
T('delay',[{set:{X0:1},want:{Y0:0}},{set:{X0:0},wait:2700,want:{Y0:0}},{wait:300,want:{Y0:1}},{set:{X1:1},want:{Y0:0}}]);
T('flick',[{set:{X0:1},wait:900,want:{Y0:0}},{wait:300,want:{Y0:1}},{wait:1000,want:{Y0:0}},{wait:1000,want:{Y0:1}}]);
T('count',[1,0,1,0].map(v=>({set:{X0:v},want:{Y0:0}})).concat([{set:{X0:1},want:{Y0:1}},{set:{X1:1},want:{Y0:0}}]));
T('star',[{set:{X0:1},want:{Y0:1,Y1:1,Y2:0}},{set:{X0:0},wait:4200,want:{Y0:1,Y1:0,Y2:1}},{set:{X1:1},want:{Y0:0,Y1:0,Y2:0}}]);
// bridge: sneak path
const b=E.build('',{},[['',['X0 X1 (Y0)',[1]],['X2 X3 (Y1)']]]);const s=E.newState();E.scan(b,s,{X2:1,X1:1},50);A(s.bits.Y0);
const b2=E.build('',{},[['',['X0 X1 (Y0)',[2]],['X2 - X3 (Y1)',[1]],['X4 X5 (Y2)']]]);const s2=E.newState();E.scan(b2,s2,{X0:1,X1:1,X5:1},50);console.log('sneak',s2.sneak,s2.bits);A(s2.sneak===0&&!s2.bits.Y2);
console.log(E.paths(ex('hold').rungs[0],0).map(p=>p.map(e=>e.t+e.d)));
A.throws(()=>E.normalize({}));E.normalize({rungs:[{rows:[{c:[{t:'no',d:'<b>'}],o:{t:'out',d:'X0'}}]}],devs:{__proto__:1,X0:{k:'constructor'}}});
