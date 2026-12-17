const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
 const path=require('path').resolve('extension')
 const ctx=await chromium.launchPersistentContext('',{channel:'chromium',args:['--disable-extensions-except='+path,'--load-extension='+path]})
 try{
 const p=await ctx.newPage()
 p.setDefaultTimeout(12000)
 const url='https://www.bilibili.com/list/watchlater?bvid=BV1HxCtz3E7o&oid=117767432831350&'
 p.on('console',m=>{if(m.text().includes('弹幕工程师'))console.log(m.text())})
 p.on('response',r=>{if(r.url().includes('seg.so'))console.log(r.status(),r.url())})
 p.on('requestfailed',r=>console.log(r.failure()))
 await p.route('**/dm/web/seg.so?**',r=>r.fulfill({json:{code:-352},headers:{'access-control-allow-origin':'*'}}))
 const loaded=p.waitForEvent('console',{predicate:m=>m.text().includes('[弹幕工程师] 高能')})
 await p.route('**/list/watchlater*',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}))
 await p.goto(url,{waitUntil:'domcontentloaded'})
 console.log((await loaded).text())
 await p.evaluate(()=>{const wrap=document.createElement('div');wrap.className='bpx-player-video-wrap';const v=document.createElement('video');const a=new Uint8Array(44+1205*8000);const dv=new DataView(a.buffer);for(const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])a.set(new TextEncoder().encode(s),i);for(const [i,n] of [[4,a.length-8],[16,16],[20,65537],[24,8000],[28,8000],[32,524289],[40,a.length-44]])dv.setUint32(i,n,true);v.src=URL.createObjectURL(new Blob([a],{type:'audio/wav'}));wrap.id='bilibili-player';wrap.append(v);document.body.prepend(wrap)})
 await p.waitForFunction(()=>document.querySelector('video')?.duration>1200)
 await p.evaluate(()=>{const v=document.querySelector('video');v.currentTime=720;document.activeElement.blur()})
 const box=p.locator('#dm-engineer')
 const change=async u=>p.evaluate(u=>History.prototype.replaceState.call(history,null,'',u),u)
 const switched=p.waitForRequest(r=>r.url().includes('/dm/web/seg.so?') &&
   new URL(r.url()).searchParams.get('oid')!=='44365713209')
 await change('/list/watchlater?bvid=BV1MUCxzmEQy')
 await switched
 await change(url)
 await p.waitForTimeout(1200);console.log(await p.evaluate(()=>[location.href,document.querySelector('video').currentTime]));await box.waitFor({timeout:3000})
 console.log(p.url(),await box.locator('b').innerText())
 await change('/list/watchlater')
 await box.waitFor({state:'detached'})
 await change(url)
 await p.waitForTimeout(1200);console.log(await p.evaluate(()=>[location.href,document.querySelector('video').currentTime]));await box.waitFor({timeout:3000})
 await p.keyboard.press('Enter')
 assert.equal(new URL(p.url()).pathname,"/list/watchlater")
 const t=await p.evaluate(()=>document.querySelector('video').currentTime)
 console.log(t)
 assert.ok(t>=784&&t<787)
 }finally{await ctx.close()}
}
run()







