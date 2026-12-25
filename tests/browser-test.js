const {chromium}=require('playwright');const A=require('assert');
(async()=>{const b=await chromium.launch();const g=await b.newPage({viewport:{width:1440,height:900}});const err=[];g.on('pageerror',e=>err.push(e.message));g.on('console',m=>m.type()=='error'&&!/net::|ERR_/.test(m.text())&&err.push(m.text()));
const u='file://'+require('path').join(__dirname,'../index.html')+'';await g.goto(u,{waitUntil:'domcontentloaded'});await g.waitForTimeout(500);
await g.keyboard.down('1');await g.waitForTimeout(200);await g.keyboard.up('1');await g.waitForTimeout(700);
A(await g.locator('[data-o=Y0].on').count());await g.screenshot({path:'/tmp/a.png'});
await g.click('[data-id=star]');await g.click('#ori');const bx=await g.locator('[data-o=X0]').boundingBox();await g.mouse.move(bx.x+40,bx.y+20);await g.mouse.down();await g.waitForTimeout(200);await g.mouse.up();await g.waitForTimeout(4600);A(await g.locator('[data-o=Y2].on').count());await g.screenshot({path:'/tmp/b.png'});
// build self-hold by keyboard
await g.click('[data-id=q-hold]');await g.click('#lad [data-p="0,0,0"]');await g.keyboard.press('a');await g.keyboard.press('ArrowRight');await g.keyboard.press('b');await g.selectOption('#dn','1');await g.click('#lad [data-p="0,0,0"]');await g.keyboard.press('p');await g.selectOption('#dl','Y');await g.click('#judge');
console.log(await g.locator('#res').innerText());A(!(await g.locator('#res .ng').count()));await g.screenshot({path:'/tmp/c.png'});
// delete branch, undo
await g.locator('#lad [data-p="0,1,0"]').click();await g.keyboard.press('Delete');A.equal(await g.locator('#lad [data-p="0,1,0"]').count(),0);await g.keyboard.press('Control+z');A.equal(await g.locator('#lad [data-p="0,1,0"]').count(),1);
await g.reload();await g.waitForTimeout(300);A.equal(await g.locator('#lad [data-p="0,1,0"]').count(),1);
await g.click('#ot [data-v=lint]');await g.click('#lad [data-p="0,0,12"]');console.log(await g.locator('#p-lint').innerText());
await g.click('#ot [data-v=dev]');await g.click('#ot [data-v=op]');await g.click('#new');
await g.click('#file');await g.click('#d-file summary');await g.fill('#txt','xx');await g.click('#load');console.log(await g.locator('#msg').innerText());await g.keyboard.press('Escape');
await g.click('[data-id=hold]');
await g.setViewportSize({width:720,height:900});await g.emulateMedia({colorScheme:'dark'});await g.reload();await g.waitForTimeout(300);await g.click('#ori');await g.screenshot({path:'/tmp/d.png'});
await g.keyboard.down('1');await g.waitForTimeout(200);await g.keyboard.up('1');await g.waitForTimeout(200);await g.screenshot({path:'/tmp/d.png'});await g.setViewportSize({width:390,height:844});await g.reload();await g.waitForTimeout(300);await g.screenshot({path:'/tmp/e.png',fullPage:true});console.log('w',await g.evaluate(()=>document.documentElement.scrollWidth));
await g.setViewportSize({width:1440,height:900});await g.emulateMedia({colorScheme:'light'});await g.reload();await g.click('#side [data-id=andor]');await g.check('#latch');await g.click('[data-o=X0]');await g.click('[data-o=X1]');await g.waitForTimeout(150);A(await g.locator('[data-o=Y0].on').count());await g.uncheck('#latch');await g.waitForTimeout(150);A(!(await g.locator('[data-o=Y1].on').count()));for(const id of ['ab','inter','delay','flick','count','q-and','q-inter','q-off']){await g.click('[data-id='+id+']');if(id[0]=='q'){await g.click('#ans');await g.click('#judge');A(!(await g.locator('#res .ng').count()))}}await g.screenshot({path:'/tmp/f.png'});
// 負荷を置きかえる・電流の粒
await g.click('[data-id=q-fr]');await g.click('#judge');A(await g.locator('#res .ng').count());
for(const [i,y] of [[0,'1'],[1,'0']]){await g.click(`#lad [data-p="${i},0,1"]`);await g.click('[data-a=ser]');await g.click('[data-a=nc]');await g.selectOption('#dl','Y');await g.selectOption('#dn',y)}
await g.click('#judge');A(!(await g.locator('#res .ng').count()));await g.screenshot({path:'/tmp/i.png'});
await g.click('#lad [data-p="0,0,0"]');for(let k=0;k<7;k++)await g.keyboard.press('s');A.equal(await g.locator('#lad [data-p^="0,0,"]').count(),12);await g.screenshot({path:'/tmp/j.png'});
await g.click('#new');await g.click('#lad [data-p="0,0,0"]');await g.keyboard.press('b');await g.keyboard.press('m');A.equal(await g.locator('#ik').inputValue(),'m');await g.waitForTimeout(200);A(await g.locator('#seq .fl').count()>4);A(await g.locator('#lad .fl').count()>4);
await g.keyboard.press('l');A.equal(await g.locator('#ik').inputValue(),'sl');await g.keyboard.press('t');A.equal(await g.locator('#dl').inputValue(),'T');await g.fill('#ip','0.5');await g.locator('#ip').blur();await g.waitForTimeout(900);A(await g.locator('[data-o=T0].on').count());A.match(await g.locator('[data-o=T0]').textContent(),/0.5\/0.5秒/);await g.click('#edit [data-a=coil]');A.equal(await g.locator('#ik').inputValue(),'mc');
await g.uncheck('#flow');A.equal(await g.locator('#seq .fl').count(),0);await g.check('#flow');
await g.click('[data-id=hold]');await g.keyboard.down('1');await g.waitForTimeout(150);await g.keyboard.up('1');await g.waitForTimeout(250);A.equal(await g.locator('.dv.on').count(),3);await g.screenshot({path:'/tmp/g.png'});await g.click('#ori');await g.screenshot({path:'/tmp/h.png'});
await g.click('#ori');await g.click('[data-id=delay]');await g.keyboard.down('1');await g.waitForTimeout(150);await g.keyboard.up('1');await g.waitForTimeout(1600);await g.screenshot({path:'/tmp/h.png'});
// 拡大・縮小: Ctrl+ホイールで、指した場所が動かない。読み込み直しても残る
await g.click('[data-id=hold]');{const q=(v)=>g.evaluate(v=>{const e=document.querySelector('#lad [data-p="0,0,1"]');if(v)e.scrollIntoView({block:'center',inline:'center'});const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width}},v);for(const s of ['in','in'])await g.click(`[data-z=lad] [data-s=${s}]`);const r1=await q(true);await g.mouse.move(r1.x+5,r1.y+5);await g.keyboard.down('Control');await g.mouse.wheel(0,-100);await g.keyboard.up('Control');await g.waitForTimeout(100);const r2=await q();A(r2.width>r1.width*1.2);
A(Math.abs(r2.x+5*r2.width/r1.width-r1.x-5)<3,JSON.stringify([r1,r2]));const t=await g.locator('[data-z=lad] .pc').textContent();await g.reload();await g.waitForTimeout(200);A.equal(await g.locator('[data-z=lad] .pc').textContent(),t);await g.screenshot({path:'/tmp/z.png'});await g.click('[data-z=lad] .pc')}
console.log('ERR',err);await b.close()})().catch(e=>{console.error(e);process.exit(1)})
