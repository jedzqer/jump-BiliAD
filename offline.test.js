const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path').resolve('extension')
const fs = require('node:fs')

async function run() {
  const ctx = await chromium.launchPersistentContext('',{channel:'chromium',
    args:['--disable-extensions-except='+path,'--load-extension='+path]})
  try {
    const popup = ctx.pages()[0]
    await popup.goto('chrome://extensions/')
    const id = await popup.locator('extensions-item').filter({hasText:'弹幕工程师'}).first().getAttribute('id',{timeout:5000})
    const p = await ctx.newPage()
    p.setDefaultTimeout(5000)
    popup.setDefaultTimeout(5000)
    let failed = true
    const headers = {'access-control-allow-origin':'*'}
    await p.route('**/*',route=>{
      const url = route.request().url()
      if (url.includes('/video/')) return route.fulfill({contentType:'text/html',body:
        '<div id="bilibili-player" style="position:relative;width:864px;height:486px"><video></video></div><input>'})
      if (url.includes('/view?')) {
        if (failed) return route.fulfill({headers,status:503})
        return route.fulfill({headers,json:{data:{pages:[{page:1,cid:123456,duration:900}]}}})
      }
      if (url.includes('.xml')) {
        const rows = [[710,'1305'],[712,'13：06秒'],[786,'感谢1306工程师'],[787,'谢谢工程师']]
        return route.fulfill({headers,body:'<i>'+rows.map(([t,s],i)=>
          '<d p="'+t+',1,0,0,0,0,'+(i+1)+'">'+s+'</d>').join('')+'</i>'})
      }
      return route.fulfill({headers,status:503})
    })
    await p.goto('https://www.bilibili.com/video/BVexample/')
    await p.evaluate(()=>{
      const bytes = new Uint8Array(44+900*8000)
      const view = new DataView(bytes.buffer)
      for (const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) bytes.set(new TextEncoder().encode(s),i)
      for (const [i,n] of [[4,bytes.length-8],[16,16],[20,65537],[24,8000],[28,8000],[32,524289],[40,bytes.length-44]]) view.setUint32(i,n,true)
      document.querySelector('video').src = URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}))
    })
    await p.waitForFunction(()=>document.querySelector('video').duration===900)
    await p.locator('video').evaluate(v=>v.currentTime=711)
    await popup.goto('chrome-extension://'+id+'/status.html')
    await popup.getByText('重新读取').waitFor()
    failed = false
    await popup.getByText('重新读取').click()
    const box = p.locator('#dm-engineer')
    await box.waitFor()
    await popup.getByText('发现 1 处跳转提示').waitFor()
    if (process.argv.includes('--capture')) {
      const panel = await popup.locator('body').screenshot()
      const player = await p.locator('#bilibili-player').screenshot({omitBackground:true})
      const page = await ctx.newPage()
      await page.setContent(fs.readFileSync('scripts/demo.html','utf8'))
      await page.evaluate(([a,b])=>{
        document.querySelector('#panel').src='data:image/png;base64,'+a
        document.querySelector('#player').src='data:image/png;base64,'+b
      },[panel.toString('base64'),player.toString('base64')])
      await page.setViewportSize({width:1280,height:800})
      await page.screenshot({path:'store/screenshot.png'})
      await page.close()
      await p.bringToFront()
    }
    await popup.getByText('暂停本集').click()
    await box.waitFor({state:'detached'})
    await popup.getByText('继续识别').click()
    await box.waitFor()
    await p.locator('input').press('Space')
    assert.equal(await p.locator('input').inputValue(),' ')
    await p.locator('input').blur()
    await p.keyboard.press('Space')
    await box.waitFor({state:'detached'})
    assert.equal(await p.locator('video').evaluate(v=>v.currentTime),786)
    console.log('Offline popup, retry, pause, resume and keyboard checks passed')
  } finally { await ctx.close() }
}
run()
