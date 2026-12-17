const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {anchor,detect}=require('./extension/detect')
const data=[[710,'1305'],[712,'13：06秒'],[786,'感谢1306工程师'],[787,'谢谢工程师']]
function test(ids) {
 return detect(data.map(([at,text],i)=>anchor({at,text,user:ids[i]})).filter(Boolean))
}
assert.equal(test('abcd')[0].to,786)
for(const ids of ['aaaa','aabc','abcc','abac','abc','ab',''])assert.equal(test(ids).length,0)
const {heatPeaks}=require('./extension/detect')
const sample=Array(90).fill(1)
sample[71]=50
sample[79]=40
const heat=heatPeaks({step_sec:10,events:{default:sample}},900)
const sparse=[[710,'1306工程师'],[717,'恰饭了'],[786,'感谢工程师'],[787,'欢迎回来']].map(([at,text],i)=>anchor({at,text,user:String(i+1)}))
assert.equal(detect(sparse,heat)[0].assisted,true)
assert.equal(detect(sparse).length,0)
assert.equal(detect(sparse,{step:10,peaks:[710]}).length,0)
assert.equal(detect(sparse.map(r=>({...r,user:'a'})),heat).length,0)
assert.equal(detect(sparse.slice(0,3),heat).length,0)
async function run(){
 const path=require('path').resolve('extension')
 const ctx=await chromium.launchPersistentContext('',{channel:'chromium',args:['--disable-extensions-except='+path,'--load-extension='+path]})
 try{
 const p=await ctx.newPage()
 p.on('console',m=>{if(m.text().includes('弹幕工程师'))console.log(m.text())})
 await p.goto('https://www.bilibili.com/video/BV1MUCxzmEQy/',{waitUntil:'domcontentloaded'})
 const video=p.locator('#bilibili-player video').first()
 await p.waitForFunction(()=>document.querySelector('#bilibili-player video')?.duration>2500)
 const box=p.locator('#dm-engineer')
 for(const [at,to] of [[1803,1954],[2423,2469]]) {
   await video.evaluate((v,t)=>{v.pause();v.currentTime=t;document.activeElement.blur()},at)
   await box.waitFor({timeout:10000})
   console.log(await box.locator('b').innerText())
   await video.evaluate(v=>{window.seeks=[];v.addEventListener('seeking',()=>window.seeks.push(v.currentTime))})
   await p.keyboard.press('Enter')
   await p.waitForTimeout(350)
   const current=await video.evaluate(v=>v.currentTime)
   console.log(current)
   const seeks=await p.evaluate(()=>window.seeks)
   console.log(seeks)
   assert.ok(seeks.some(t=>Math.abs(t-to)<0.1))
   assert.equal(await box.count(),0)
 }
 }finally{await ctx.close()}
}
run()

