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
const rows = data.map(([at,text],i)=>anchor({at,text,user:String(i+1)}))
const base = detect(rows)[0].score
assert.equal(base,55)
assert.equal(detect([...rows,...rows])[0].score,base)
assert.equal(detect(sparse,heat)[0].score,57)
const stronger = [...rows,anchor({at:714,text:'广告跳过1306',user:'5'}),anchor({at:786,text:'欢迎回来',user:'6'}),anchor({at:787,text:'感谢工程师',user:'7'})]
assert.ok(detect(stronger)[0].score>=85)
assert.ok(detect(stronger,heat)[0].score>detect(stronger)[0].score)
for (const text of ['别跳','1406']) {
  assert.ok(detect([...rows,anchor({at:712,text,user:'f'})])[0].score<base)
}
async function run(){
 const path=require('path').resolve('extension')
 const ctx=await chromium.launchPersistentContext('',{channel:'chromium',args:['--disable-extensions-except='+path,'--load-extension='+path]})
 try{
 const p=await ctx.newPage()
 p.on('console',m=>{if(m.text().includes('弹幕工程师'))console.log(m.text())})
 async function checkVideo(bvid,intervals){
 await p.goto('https://www.bilibili.com/video/'+bvid+'/',{waitUntil:'domcontentloaded'})
 const video=p.locator('#bilibili-player video').first()
 await p.waitForFunction(t=>document.querySelector('#bilibili-player video')?.duration>t,intervals.at(-1)[1])
 const box=p.locator('#dm-engineer')
 for(const [at,to,tolerance=0.1] of intervals) {
   await video.evaluate((v,t)=>{v.pause();v.currentTime=t;document.activeElement.blur()},at)
   await box.waitFor({timeout:10000})
   console.log(await box.locator('b').innerText())
   for (const track of ['progress','shadow-progress']) {
     const marker=p.locator('.bpx-player-'+track+'-schedule-wrap .dm-engineer-ranges i')
     await marker.first().waitFor({state:"attached",timeout:5000})
     assert.ok(await marker.evaluateAll((ranges,{at,to,tolerance})=>ranges.some(range=>{
       const duration=document.querySelector('#bilibili-player video').duration
       const start=parseFloat(range.style.left)*duration/100
       const end=start+parseFloat(range.style.width)*duration/100
       return start<=at+0.1 && Math.abs(end-to)<tolerance
     }),{at,to,tolerance}))
   }
   await video.evaluate(v=>{window.seeks=[];v.addEventListener('seeking',()=>window.seeks.push(v.currentTime))})
   await p.keyboard.press('Enter')
   await p.waitForTimeout(350)
   const current=await video.evaluate(v=>v.currentTime)
   console.log(current)
   const seeks=await p.evaluate(()=>window.seeks)
   console.log(seeks)
   assert.ok(seeks.some(t=>Math.abs(t-to)<tolerance))
   assert.equal(await box.count(),0)
 }
 }
 await checkVideo('BV1DPCjzdEDd',[[622,714]])
 await checkVideo('BV1xMCdz4E8K',[[114,148]])
 await checkVideo('BV1qhkQzwETR',[[126,178]])
 await checkVideo('BV1eLnv6rE7e',[[114,170,1.1]])
 const response=await ctx.request.get('https://api.bilibili.com/x/web-interface/view?bvid=BV1MUCxzmEQy',
   {headers:{Referer:'https://www.bilibili.com/'}})
 const {data}=await response.json()
 if(data?.cid!==44356930824) console.warn('旧版双区间视频不可用，当前 CID',data?.cid)
 else await checkVideo('BV1MUCxzmEQy',[[1803,1954],[2423,2469]])
 }finally{await ctx.close()}
}
run()
