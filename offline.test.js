const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path').resolve('extension')
const fs = require('node:fs')
const {anchor,detect,heatPeaks,withReports} = require('./extension/detect')

require('./extension/settings')
const {timing} = globalThis.biliDmSettings

function testEvidence() {
  const embedded = [[118,'252消防员快点过来！'],[123,'前方251警员'],[171,'251警员有一颗金子般的心'],[173,'到站了２５１']]
    .map(([at,text],index)=>anchor({at,text,user:String(index+1)}))
  const [paired] = detect(embedded)
  assert.deepEqual([paired.to,paired.sourceCount,paired.endCount,paired.manualOnly],[171,2,2,true])
  assert.deepEqual(withReports(embedded,[]),[])
  for (const change of [{user:'1'},{user:'3'},{to:172},{at:200}])
    assert.deepEqual(detect([...embedded.slice(0,3),{...embedded[3],...change}]),[])
  const reports = [[41,'138工程'],[42,'0138']].map(([at,text],i)=>anchor({at,text,user:String(i+1)}))
  assert.deepEqual(detect(reports),[])
  for (const r of reports) assert.equal(withReports([r],[])[0].to,98)
  const [reportHit] = withReports(reports,[])
  assert.deepEqual([reportHit.at,reportHit.last,reportHit.to,reportHit.score,reportHit.sourceCount],[41,42,98,20,2])
  const reportScore = (...rows)=>withReports(rows,[])[0].score
  const [a,b] = reports
  const second = {...a,user:'2'}
  assert.equal(reportScore(b),10)
  assert.equal(reportScore(a,a),18)
  assert.equal(reportScore(a,second),29)
  assert.equal(reportScore(a,second,anchor({at:42,text:'别跳',user:'3'})),13)
  assert.equal(reportScore(a,second,{...a,user:'3'}),38)
  const later = {...second,at:44,to:102}
  const [tie] = withReports([a,later],[])
  assert.deepEqual([tie.at,tie.to,tie.score],[44,98,22])
  const [majority] = withReports([a,later,{...later,user:'3',at:41.8}],[])
  assert.deepEqual([majority.at,majority.to,majority.score],[41.8,102,28])
  assert.equal(reportScore(a,{...later,to:101}),24)
  assert.equal(reportScore(a,later,{...a,user:'3',to:96}),26)
  assert.deepEqual(withReports(reports,[{to:98}]),[{to:98}])
  const flight = [[380.544,'747工程是辆好车'],[384.379,'永远的空中女皇747'],[402.117,'甲方大大催更']]
    .map(([at,text],i)=>anchor({at,text,user:String(i+1)}))
  const coarse = {step:21,peaks:[399,462]}
  assert.equal(detect(flight,coarse)[0].to,467)
  assert.equal(detect(flight,coarse)[0].manualOnly,true)
  assert.deepEqual(detect(flight,null),[])
  assert.deepEqual(detect(flight.slice(1),coarse),[])
  assert.deepEqual(detect(flight.slice(0,2),coarse),[])
  for (const [score,delay,until] of [[100,0,10],[85,0,10],[84,2,14],[60,2,14],[59,4,18],[30,4,18],[29,6,22],[0,6,22]])
    assert.deepEqual(timing({score,last:0,to:100}),{delay,until})
  const match = data=>detect(data.map(([at,text],i)=>anchor({at,text,user:(i+1).toString(16)})).filter(Boolean))[0]
  const construction = [[90.421,'一分五八'],[91.643,'一分五十八工程施工中'],[99.26,'感谢金主']]
  const constructionHit = match(construction)
  assert.equal(constructionHit.to,118)
  assert.equal(constructionHit.manualOnly,true)
  assert.equal(constructionHit.score,36)
  assert.equal(constructionHit.endCount,0)
  assert.deepEqual(constructionHit.peaks,[])
  assert.equal(match([...construction,[117,'欢迎回来']]).manualOnly,true)
  assert.equal(match(construction.slice(0,2)),undefined)
  assert.equal(match([construction[0],[91.643,'一分五十七工程施工中'],construction[2]]),undefined)
  assert.equal(match([construction[0],[91.643,'一分五十八秒'],construction[2]]),undefined)
  const constructionRows = construction.map(([at,text],i)=>anchor({at,text,user:i<2?'a':'b'}))
  assert.deepEqual(detect(constructionRows),[])
  const titled = [[614.402,'1154'],[615.246,'11.53'],[617.687,'我是1154先生，你知道我为什么在这里'],
    [630.797,'这波接广也是很讽刺的'],[718.613,'谢谢你1154先生']]
  assert.equal(match(titled).to,714)
  assert.equal(match(titled).manualOnly,true)
  assert.equal(match(titled.filter((_,i)=>i!==3)),undefined)
  assert.equal(match(titled.filter((_,i)=>i!==4)),undefined)
  assert.equal(match(titled.slice(2)),undefined)
  assert.equal(match([...titled.slice(0,4),[718.613,'感谢1152先生']]),undefined)
  assert.equal(anchor({at:615,text:'１１．５４',user:'a'}).to,714)
  assert.equal(anchor({at:718,text:'感谢1154先生',user:'a'}).confirm,true)
  for (const text of ['11.60','11.5','11.54.2','版本11.54']) {
    assert.equal(anchor({at:615,text,user:'a'}),undefined)
  }
  const curve = Array(90).fill(1)
  curve[40] = 20
  curve[49] = 30
  const data = {step_sec:3,events:{default:curve}}
  const heat = heatPeaks(data,260)
  assert.equal(heatPeaks(data,200),null)
  const weak = [[113.277,'前方229工程'],[113.845,'228工程师'],[147.686,'感谢228工程师']]
  const rows = weak.map(([at,text],i)=>anchor({at,text,user:String(i+1)}))
  const [candidate] = detect(rows,heat)
  assert.deepEqual(candidate.peaks,[120,147])
  assert.equal(candidate.score,58)
  assert.equal(candidate.manualOnly,true)
  assert.equal(detect([...rows,anchor({at:114,text:'别跳',user:'4'})],heat)[0].score,42)
  const numbers = [[710,'1314'],[711,'１３１４！'],[712,'一三一四']]
  const landing = [[794,'感谢1314工程'],[795,'欢迎回来']]
  assert.equal(match(numbers),undefined)
  assert.equal(match([...numbers,...landing]).score,49)
  const spam = Array.from({length:40},()=>[713,'1314'])
  assert.equal(match([...numbers,...spam,...landing,[720,'有广子'],[796,'感谢工程师']]).score,59)
  const clear = [[710,'13:14'],[711,'13分14秒'],...landing]
  assert.equal(match(clear).score,67)
  for (const text of ['感谢金主催更','甲方爸爸','恰饭','恰个饭','恰一口饭','恰米','有广子','甲方金主恰饭']) {
    assert.equal(match([...clear,[721,text]]).score,71)
  }
  const ads = ['甲方','金主','恰饭','商单'].map(text=>[721,text])
  assert.equal(match([...clear,...ads]).score,79)
  const strong = [[716,'1314工程'],[717,'1314工程'],[718,'1314工程'],[719,'1314工程'],
    ...ads,...landing,[796,'欢迎回来'],[797,'感谢工程师']]
  const early = match([[690,'1314'],...strong])
  assert.equal(early.at,719)
  assert.equal(timing(early).delay,0)
  assert.equal(timing(early).until,729)
  assert.equal(early.numericCount,0)
  assert.equal(match([...strong,[720,'别跳']]).score,84)
  const mixed = match([[709,'1314'],[710,'13:14'],...spam,...ads,...landing,[796,'欢迎回来'],[797,'感谢工程师']])
  assert.equal(mixed.score,79)
  assert.equal(mixed.at,710)
  assert.equal(timing(mixed).delay,2)
  assert.equal(timing(mixed).until,724)
  assert.equal(match([...clear,[712,'13:14'],[713,'13:14'],[796,'欢迎回来'],[797,'欢迎回来']]).score,82)
  const short = match([[788,'1314工程'],[788,'1314工程'],[794,'欢迎回来'],[795,'欢迎回来']])
  assert.equal(timing(short).delay,2)
  assert.equal(timing(short).until,792)
  assert.equal(match([...clear,[722,'开饭了']]).score,67)
  const sameUser = [...clear,...ads].map(([at,text],i)=>anchor({at,text,user:i<4?String(i+1):'a'}))
  assert.equal(detect(sameUser)[0].score,71)
  assert.equal(match([...clear,...spam]).score,73)
  assert.equal(match([...clear,...spam.map(()=>[713,'1317'])]).to,794)
  assert.equal(match([...clear,...spam.map(()=>[713,'1325'])]).score,63)
  assert.equal(match([...clear,[713,'13:25']]).score,57)
  const fire = [[122,'259工程'],[123,'258是个好工程'],[125,'258工程是一个好班'],[182,'感谢258工程']]
  assert.equal(match(fire).manualOnly,true)
  assert.equal(match([...fire,[190,'谢谢']]).manualOnly,true)
  assert.equal(match(fire.slice(0,3)),undefined)
  assert.equal(match(fire.slice(2)),undefined)
  assert.equal(match([...fire.slice(0,3),[182,'欢迎回来']]),undefined)
  const hit = match([...fire,[180,'谢谢']])
  assert.equal(hit.to,178)
  assert.equal(hit.score,69)
  const dam = [[105,'250工程是个好工程'],[113,'二五一工程'],[170,'欢迎回来'],[174,'感谢工程师']]
  const cues = [[110,'整段垮掉'],[111,'哦对了'],[112,'完播率消失小技巧']]
  assert.equal(match(cues),undefined)
  assert.equal(match([...dam,...cues.slice(1)]).score,match(dam).score)
  assert.equal(match([...dam,...cues]).score,match(dam).score+2)
  const twoRanges = [[1801,'三二三六工程'],[1824,'3232工程'],[1953,'欢迎回来'],[1954,'欢迎回来'],
    [2421,'4108工程'],[2423,'4111航班起飞'],[2428,'4109工程'],[2435,'金主上身？'],[2440,'甲方'],
    [2465,'约翰内斯堡'],[2466,'约翰内斯堡'],[2467,'约翰内斯堡']]
  const hits = detect(twoRanges.map(([at,text],i)=>anchor({at,text,user:(i+1).toString(16)})))
  assert.deepEqual(hits.map(h=>[h.at,h.to,h.indirect]),[[1824,1952,false],[2428,2468,true]])
  const confirmed = match([[710.1,'13:14'],[710.8,'13:16'],[712,'13:16'],...landing])
  assert.deepEqual([confirmed.at,confirmed.to],[710.8,794])
}

async function testSettings() {
  const source = fs.readFileSync(path+'/settings.js','utf8')
  const runtime = {id:'test'}
  const results = []
  function start(storage) {
    const vm = require('node:vm')
    const context = vm.createContext({chrome:{runtime,storage}})
    vm.runInContext(source,context)
    vm.runInContext(source,context) // Reinject in the same isolated world.
    context.biliDmSettings.watchSettings(values=>results.push(values.threshold),()=>results.push('failed'))
  }
  start(undefined)
  start({local:{get(){throw Error('unexpected read')}}})
  start({local:{get(){}},onChanged:{addListener(){throw Error('Extension context invalidated')}}})
  assert.deepEqual(results,['failed','failed','failed'])

  let changed, resolveFirst
  const first = new Promise(resolve=>resolveFirst=resolve)
  let reads = 0
  start({onChanged:{addListener(fn){changed=fn}},local:{get(){
    return ++reads===1 ? first : Promise.resolve({threshold:74})
  }}})
  changed({threshold:{}},'local')
  resolveFirst({threshold:90})
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(results,['failed','failed','failed',74])
  delete runtime.id
  changed({autoSkip:{}},'local')
  assert.equal(reads,2)
  assert.equal(results.at(-1),'failed')
}

async function run() {
  testEvidence()
  await testSettings()
  const ctx = await chromium.launchPersistentContext('',{channel:'chromium',
    args:['--disable-extensions-except='+path,'--load-extension='+path]})
  try {
    const popup = ctx.pages()[0]
    await popup.goto('chrome://extensions/')
    const id = await popup.locator('extensions-item').filter({hasText:'弹幕工程师'}).first().getAttribute('id',{timeout:5000})
    const p = await ctx.newPage()
    p.setDefaultTimeout(5000)
    popup.setDefaultTimeout(5000)
    let failed = true, weak = false
    const headers = {'access-control-allow-origin':'*'}
    await p.route('**/*',route=>{
      const url = route.request().url()
      if (url.includes('/video/')) return route.fulfill({contentType:'text/html',body:
        '<div id="bilibili-player" style="position:relative;width:864px;height:486px"><video muted></video><div class="bpx-player-progress-schedule-wrap" style="position:absolute;bottom:45px;left:20px;right:20px;height:4px"></div></div><input>'})
      if (url.includes('/view?')) {
        if (failed) return route.fulfill({headers,status:503})
        return route.fulfill({headers,json:{data:{pages:[{page:1,cid:123456,duration:900}]}}})
      }
      if (url.includes('.xml')) {
        const rows = weak==="reports" ? [[41,"138工程"],[42,"0138"]] : weak ? [[113.277,'前方229工程'],[113.845,'228工程师又要去监督工程了'],[147.686,'感谢228工程师']] : [[708,'1305'],[710,'13：06秒'],[786,'感谢1306工程师'],[787,'谢谢工程师']]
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
    await p.locator('video').evaluate(v=>v.currentTime=727)
    await p.waitForTimeout(500)
    assert.ok(await box.isVisible())
    await p.locator('video').evaluate(v=>v.currentTime=728)
    await box.waitFor({state:'detached'})
    await p.locator('video').evaluate(v=>v.currentTime=711)
    await box.waitFor()
    await popup.getByText('发现 1 处跳转提示').waitFor()
    const marker = p.locator('.dm-engineer-ranges i')
    await marker.waitFor()
    await p.locator('.bpx-player-progress-schedule-wrap').evaluate(track=>track.replaceWith(track.cloneNode(false)))
    await marker.waitFor()
    const rect = await marker.boundingBox()
    assert.ok(Math.abs(rect.width-824*76/900)<1)
    assert.ok(Math.abs(rect.x-28-824*710/900)<1)
    assert.equal(await marker.evaluate(el=>getComputedStyle(el).pointerEvents),'none')
    await popup.getByText(/55 分/).waitFor()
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
    assert.equal(await marker.count(),0)
    await popup.getByText('继续识别').click()
    await box.waitFor()
    await p.locator('input').press('Space')
    assert.equal(await p.locator('input').inputValue(),' ')
    await p.locator('input').blur()
    await p.keyboard.press('Space')
    await box.waitFor({state:'detached'})
    assert.equal(await p.locator('video').evaluate(v=>v.currentTime),786)
    await p.locator('#dm-engineer-undo').waitFor()
    await p.locator('input').press('z')
    assert.equal(await p.locator('video').evaluate(v=>v.currentTime),786)
    await p.locator('input').blur()
    await p.keyboard.press('Alt+z')
    assert.equal(await p.locator('video').evaluate(v=>v.currentTime),786)
    await p.keyboard.press('z')
    assert.equal(await p.locator('video').evaluate(v=>v.currentTime),711)
    assert.equal(await p.locator('#dm-engineer-undo').count(),0)
    const auto = popup.locator('#auto')
    assert.equal(await auto.isChecked(),false)
    assert.equal(await popup.locator('#threshold').inputValue(),'85')
    assert.deepEqual(await popup.locator('tr:has(td) th').allTextContents(),['100–85 分','84–60 分','59–30 分','29–0 分'])
    await p.evaluate(()=>history.replaceState(null,'','/video/BVmanual/'))
    await box.waitFor()
    await p.keyboard.press('Escape')
    await box.waitFor({state:'detached'})
    await p.waitForTimeout(550)
    assert.equal(await box.count(),0)
    assert.equal(await p.locator('video').evaluate(v=>v.currentTime),711)
    await auto.check()
    await popup.waitForFunction(async()=> (await chrome.storage.local.get('autoSkip')).autoSkip)
    await p.evaluate(()=>history.replaceState(null,'','/video/BVsecond/'))
    const video = p.locator('video')
    await video.evaluate(v=>v.currentTime=711)
    await box.waitFor()
    await video.evaluate(v=>v.play())
    await p.waitForFunction(()=>document.querySelector('video').currentTime>711.8)
    assert.ok(await video.evaluate(v=>v.currentTime<715))
    await video.evaluate(v=>v.pause())
    await popup.locator('#threshold').fill('55')
    await popup.waitForFunction(async()=> (await chrome.storage.local.get('threshold')).threshold===55)
    await p.waitForTimeout(500)
    assert.ok(await video.evaluate(v=>v.currentTime<715))
    await video.evaluate(v=>v.play())
    const undo = p.getByText(/撤销/)
    await p.waitForFunction(()=>document.querySelector('video').currentTime>=712.3)
    assert.ok(await video.evaluate(v=>v.currentTime<714))
    assert.ok(await box.isVisible())
    await undo.waitFor()
    assert.ok(await video.evaluate(v=>v.currentTime>=786))
    await undo.click()
    await p.waitForTimeout(650)
    assert.ok(await video.evaluate(v=>v.currentTime>=713 && v.currentTime<720))
    await popup.reload()
    await popup.waitForFunction(()=>document.querySelector('#auto').checked)
    assert.equal(await popup.locator('#threshold').inputValue(),'55')
    await popup.getByText('跳转与提示时长（秒）').click()
    for (const [id,value] of [['veryLowDelay','7'],['veryLowPrompt','25']]) {
      const field = popup.locator('#'+id)
      await field.fill(value)
      await field.press('Tab')
      await popup.waitForFunction(async ([id,value])=>(await chrome.storage.local.get(id))[id]===Number(value),[id,value])
    }
    const delay = popup.locator('#lowDelay')
    await delay.fill('1')
    await delay.press('Tab')
    await popup.waitForFunction(async()=> (await chrome.storage.local.get('lowDelay')).lowDelay===1)
    await popup.reload()
    await popup.waitForFunction(()=>document.querySelector('#lowDelay').value==='1')
    assert.equal(await popup.locator('#veryLowDelay').inputValue(),'7')
    assert.equal(await popup.locator('#veryLowPrompt').inputValue(),'25')
    await popup.getByText('自定义快捷键').click()
    await popup.selectOption('#undoKey','KeyU')
    await popup.selectOption('#cancelKey','KeyC')
    await popup.selectOption('#jumpKey','KeyJ')
    await popup.selectOption('#extraKey','')
    await popup.reload()
    await popup.waitForFunction(()=>document.querySelector('#undoKey').value==='KeyU' &&
      document.querySelector('#extraKey').value==='')
    await video.evaluate(v=>v.currentTime=750)
    await p.evaluate(()=>history.replaceState(null,'','/video/BVcancel/'))
    await box.getByText('1 秒后自动跳过').waitFor()
    await p.keyboard.press('c')
    await box.waitFor({state:'detached'})
    await p.waitForTimeout(1600)
    assert.equal(await box.count(),0)
    assert.ok(await video.evaluate(v=>v.currentTime<760))
    await p.evaluate(()=>history.replaceState(null,'','/video/BVdelayed/'))
    await box.getByText('1 秒后自动跳过').waitFor()
    await undo.waitFor({timeout:3500})
    assert.ok(await video.evaluate(v=>v.currentTime>=786))
    await p.keyboard.press('u')
    assert.ok(await video.evaluate(v=>v.currentTime<770))
    await p.evaluate(()=>history.replaceState(null,'','/video/BVcustom/'))
    await box.getByText('1 秒后自动跳过').waitFor()
    await p.keyboard.press('j')
    await undo.waitFor({timeout:800})
    assert.equal(await popup.locator('#veryLowDelay').inputValue(),'7')
    assert.equal(await popup.locator('#veryLowPrompt').inputValue(),'25')
    await popup.getByText('自定义快捷键').click()
    await popup.selectOption('#cancelKey','KeyU')
    await popup.waitForFunction(()=>document.querySelector('#undoKey').value==='KeyC')
    await popup.locator('#resetKeys').click()
    await popup.waitForFunction(()=>document.querySelector('#undoKey').value==='KeyZ')
    weak = true
    for (const autoSkip of [false,true]) {
      await popup.evaluate(autoSkip=>chrome.storage.local.set({autoSkip,threshold:0}),autoSkip)
      await video.evaluate(v=>{v.pause();v.currentTime=114})
      await p.evaluate(auto=>history.replaceState(null,'','/video/BVweak'+auto+'/'),autoSkip)
      await box.getByText('低置信度 · 手动跳过').waitFor()
      await marker.waitFor()
      assert.ok(Math.abs((await marker.boundingBox()).width-824*(148-113.845)/900)<1)
      await p.keyboard.press('Enter')
      assert.equal(await video.evaluate(v=>v.currentTime),148)
    }
    weak = 'reports'
    await popup.evaluate(()=>chrome.storage.local.set({autoSkip:true,threshold:21,veryLowDelay:1,veryLowPrompt:8}))
    await video.evaluate(v=>v.currentTime=42)
    await p.evaluate(()=>history.replaceState(null,'','/video/BVreports/'))
    await box.getByText('未验证报时 · 手动跳过').waitFor()
    await video.evaluate(v=>v.currentTime=51)
    await box.waitFor({state:'hidden'})
    await video.evaluate(v=>v.currentTime=42)
    await popup.evaluate(()=>chrome.storage.local.set({threshold:20}))
    await box.getByText('倒计时暂停').waitFor()
    await video.evaluate(v=>v.play())
    await p.waitForFunction(()=>document.querySelector('video').currentTime>=98,null,{timeout:3500})
    console.log('Manual and automatic cancellation, late entry and custom delay passed')
    console.log('Range, persistence, threshold, automatic skip and undo passed')
    console.log('Offline popup, retry, pause, resume and keyboard checks passed')
  } finally { await ctx.close() }
}
run()
