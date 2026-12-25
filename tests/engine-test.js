const D=require('path').join(__dirname,'../');const E=require(D+'engine.js');const L=require(D+'lessons.js');const A=require('assert');
for(const q of L.tasks){A(!E.runTest(q.p,q.steps).every(x=>x.ok),q.id+' start passes');const r=E.runTest(q.sol,q.steps);A(r.every(x=>x.ok),q.id+JSON.stringify(r));console.log(q.id,'ok',E.lint(q.sol).map(x=>x.m))}
const ex=id=>L.examples.find(e=>e.id==id).p;
const T=(id,s)=>{const r=E.runTest(ex(id),s);A(r.every(x=>x.ok),id+JSON.stringify(r));console.log(id,'ok',E.lint(ex(id)).map(x=>x.m))};
T('ab',[{want:{Y0:0,Y1:1}},{set:{X0:1},want:{Y0:1,Y1:0}}]);
T('andor',[{set:{X1:1},want:{Y0:0,Y1:1}},{set:{X0:1},want:{Y0:1,Y1:1}}]);
T('hold',[{set:{X0:1},want:{Y0:1}},{set:{X0:0},want:{Y0:1,Y1:1,Y2:1}},{set:{X1:1},want:{Y0:0,Y1:0,Y2:0}}]);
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
// 電流: 自己保持中は、下の枝から上へ流れ、開いた始動ボタンには流れない
{const p=ex('hold'),s=E.newState();E.scan(p,s,{X0:1},50);E.scan(p,s,{X0:1},50);let I=E.currents(p.rungs[0],s.flow[0]);A(I.h[0][0]>.4&&I.h[1][0]>.4,'both');
E.scan(p,s,{},50);I=E.currents(p.rungs[0],s.flow[0]);A(I.h[0][0]===0&&I.h[1][0]>.9&&I.v[0][1]<-.9&&I.o[0]>.9,JSON.stringify(I));
E.scan(p,s,{X1:1},50);I=E.currents(p.rungs[0],s.flow[0]);A(I.h.flat().every(x=>!x)&&s.flow[0].on[0][1],'voltage without current');
// どの例題・お題でも、節点で電流の出入りがつり合う
for(const q of [...L.examples.map(e=>e.p),...L.tasks.map(t=>t.sol)]){const s=E.newState();for(let k=0;k<200;k++){const x={};for(let n=0;n<4;n++)x['X'+n]=(k*7+n*13)%11<5;E.scan(q,s,x,50);q.rungs.forEach((g,i)=>{const I=E.currents(g,s.flow[i]);g.rows.forEach((w,r)=>{for(let c=1;c<=6;c++){const b=I.h[r][c-1]-(c<6?I.h[r][c]:I.o[r])+(r?I.v[r-1][c]:0)-I.v[r][c];A(Math.abs(b)<.07,'balance '+b)}})})}}console.log('currents ok')}
