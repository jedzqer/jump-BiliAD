(() => {
  let state, held = false
  const box = document.createElement('div')
  box.id = 'dm-engineer'
  box.style.cssText = 'position:absolute;right:18px;bottom:68px;z-index:2147483647;pointer-events:auto'
  const ui = box.attachShadow({mode:'open'})
  ui.innerHTML = '<style>div{display:flex;align-items:center;background:#121823ed;border:1px solid #ffffff30;border-radius:12px;padding:6px;box-shadow:0 4px 20px #0003}button{background:none;border:none;color:white;font:14px/24px system-ui;cursor:pointer;padding:6px 9px}button:hover{color:#71ddff}b{color:#71ddff}kbd{background:#ffffff24;border-radius:5px;padding:3px 6px}</style><div><button><kbd>回车</kbd> 跳过疑似广告 → <b></b></button><button aria-label="忽略">×</button></div>'
  const buttons = ui.querySelectorAll('button')
  function route() {
    const params = new URLSearchParams(location.search)
    let id = location.pathname.match(/^\/video\/(av\d+|BV\w+)/i)?.[1]
    if (/^\/list\/watchlater\/?$/.test(location.pathname)) {
      const bv = params.get('bvid'), oid = params.get('oid')
      if (/^BV[a-zA-Z0-9]+$/.test(bv)) id = bv
      else if (/^[1-9]\d*$/.test(oid)) id = 'av'+oid
    }
    return id && id + '/' + (Number(params.get('p')) || 1)
  }
  async function api(path) {
    const response = await fetch('https://api.bilibili.com/x/' + path, {credentials:'omit',signal:AbortSignal.timeout(12000)})
    if (!response.ok) throw Error('HTTP ' + response.status)
    return response
  }
  async function loadXml(s) {
    try {
      const res = await fetch('https://comment.bilibili.com/'+s.cid+'.xml',
        {credentials:'omit',signal:AbortSignal.timeout(12000)})
      const doc = new DOMParser().parseFromString(await res.text(),'application/xml')
      const nodes = [...doc.querySelectorAll('i > d[p]')]
      if (!nodes.length) throw Error('未获取到备用弹幕')
      const rows = nodes.flatMap(node=>{
        const [at,mode,,,,,user] = node.getAttribute('p').split(',')
        return Number(mode)<=6 ? [{at:Number(at),user,text:node.textContent}] : []
      })
      s.rows = rows.map(anchor).filter(Boolean)
      s.total = rows.length
      s.xml = true
      s.error = ''
      s.hits = detect(s.rows,s.heat)
    } catch(e) { s.error = '备用弹幕读取失败 · '+e.message }
  }
  async function load(s,index) {
    if (s.xml) return
    if (index<1 || index>Math.ceil(s.duration/360) || s.parts.has(index)) return
    s.parts.add(index)
    try {
      const res = await api('v2/dm/web/seg.so?type=1&oid='+s.cid+'&segment_index='+index)
      const rows = decodeDM(await res.arrayBuffer())
      if (s.xml) return
      s.total += rows.length
      s.rows.push(...rows.map(anchor).filter(Boolean))
      s.hits = detect(s.rows,s.heat)
      s.done++
      console.info('[弹幕工程师] 第'+index+'段读取 '+rows.length+' 条弹幕，识别 '+s.hits.length+' 处提示')
    } catch(e) {
      if (s!==state || s.xml) return
      s.error = '第'+index+'段读取失败 · '+e.message
      s.backup ??= loadXml(s)
    }
  }
  async function loadHeat(s,{aid,bvid}) {
    try {
      const query = new URLSearchParams({aid,cid:s.cid,bvid,r:'loader'})
      const res = await fetch('https://bvc.bilivideo.com/pbp/data?'+query,
        {credentials:'omit',signal:AbortSignal.timeout(8000)})
      const data = (await res.json()).modules.find(x=>x.name==='pbp')?.params?.data
      s.heat = heatPeaks(data,s.duration)
    } catch { s.heat = null }
    s.heatStatus = s.heat ? '高能进度条 · 每 '+s.heat.step+' 秒采样' : '高能进度条不可用，仅用弹幕'
    console.info('[弹幕工程师] '+s.heatStatus)
    s.hits = detect(s.rows,s.heat)
  }
  async function init(s) {
    const [id,p] = s.key.split('/')
    try {
      const res = await api('web-interface/view?'+(/^av/i.test(id)?'aid='+id.slice(2):'bvid='+id))
      const json = await res.json()
      const page = json.data?.pages.find(x=>x.page===Number(p))
      if (!page) throw Error(json.message || '未找到分 P')
      Object.assign(s,{cid:page.cid,duration:page.duration})
      loadHeat(s,json.data)
    } catch(e) { s.error = '视频信息读取失败 · '+e.message }
  }
  function active() {
    const v = state?.video, hit = state?.hit
    if (box.isConnected && v?.isConnected && hit && state.key===route() &&
        v.currentTime>=hit.at && v.currentTime<Math.min(hit.until,hit.to-2) && hit.to<v.duration) return hit
  }
  function accept(jump) {
    const hit = active()
    if (!hit) return
    state.ignored.push(hit.to)
    box.remove()
    if (jump) {
      const video = state.video, wasPlaying = !video.paused
      video.currentTime = hit.to
      if (wasPlaying) video.play().catch(()=>{})
      else video.pause()
    }
  }
  box.addEventListener('click',e=>e.stopPropagation())
  buttons.forEach((b,i)=>b.onclick=()=>accept(i===0))
  window.addEventListener('keydown',e=>{
    if (e.code!=='Enter' && e.code!=='Space') return
    if (!held) {
      const el = e.composedPath()[0]
      if (e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey ||
          el.isContentEditable || el.closest?.('input,textarea,select,button,[role=textbox]') || !active()) return
      held = true
      accept(true)
    }
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  window.addEventListener('keyup',e=>{
    if (held && (e.code==='Enter' || e.code==='Space')) {
      held=false
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },true)
  window.addEventListener('blur',()=>held=false)
  function tick() {
    const key = route()
    if (!state || key!==state.key) {
      box.remove()
      state = {key,parts:new Set(),done:0,total:0,rows:[],hits:[],ignored:[]}
      if (key) init(state)
    }
    const s = state
    if (!s?.cid || !key) return
    const v = document.querySelector('.bpx-player-video-wrap video, #bilibili-player video')
    if (!v) return box.remove()
    s.video = v
    const t = v.currentTime, index = Math.floor(t/360)+1
    load(s,index)
    load(s,index+1)
    if (t%360<12) load(s,index-1)
    s.hit = s.hits.find(h=>t>=h.at && t<Math.min(h.until,h.to-2) && h.to<v.duration &&
      !s.ignored.some(x=>Math.abs(x-h.to)<=2))
    if (!s.hit) return box.remove()
    const parent = v.closest('.bpx-player-container,.bpx-player-video-area') || v.parentElement
    if (box.parentNode!==parent) parent.append(box)
    ui.querySelector('b').textContent = stamp(s.hit.to)+(s.hit.assisted?'（高能辅助）':s.hit.indirect?'（间接佐证）':'')
  }
  chrome.runtime.onMessage.addListener((request,sender,reply)=>{
    if (request!=='status') return
    const s = state
    if (!s?.key) return reply('等待选择稍后观看的视频')
    reply([s.error, s.cid?'CID '+s.cid:'正在读取视频信息',s.heatStatus,
      (s.xml?'备用 XML 弹幕':'已读取 '+s.done+' 段')+'，共 '+s.total+' 条弹幕',
      '候选弹幕 '+s.rows.filter(r=>r.start).length+' 条，跳转提示 '+s.hits.length+' 处',
      ...s.hits.slice(0,10).flatMap(h=>['', stamp(h.at)+' → '+stamp(h.to)+(h.indirect?'（间接佐证）':''),'报时 '+h.sourceCount+' 人 · 广告讨论 '+h.contextCount+' 人 · 落点 '+h.endCount+' 人',...(h.peaks.length?['高能双峰约 '+h.peaks.map(stamp).join(' / ')]:[]),...h.examples]),
      ...s.rows.filter(r=>r.start && !s.hits.length).slice(0,6).map(r=>stamp(r.at)+'  '+r.text.slice(0,40))].filter(Boolean).join('\n'))
  })
  tick()
  setInterval(tick,250)
})()




