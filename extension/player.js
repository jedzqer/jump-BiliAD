(() => {
  if (!globalThis.chrome?.runtime?.id) return
  let state, held = false
  const {defaults,watchSettings,timing,keyNames,filterHits,canAutoSkip} = globalThis.biliDmSettings
  let settings = defaults
  const markers = new Map()
  function paintRanges(video,hits) {
    const duration = video?.duration
    const root = video?.closest('#bilibili-player') || video?.closest('.bpx-player-container') || video?.parentElement
    const tracks = hits?.length && Number.isFinite(duration) && duration>0
      ? [...root.querySelectorAll('.bpx-player-progress-schedule-wrap,.bpx-player-shadow-progress-schedule-wrap')] : []
    for (const [track,layer] of markers) {
      if (!tracks.includes(track) || layer.parentNode!==track) {
        layer.remove()
        markers.delete(track)
      }
    }
    for (const track of tracks) {
      let layer = markers.get(track)
      if (!layer) {
        layer = document.createElement('div')
        layer.className = 'dm-engineer-ranges'
        layer.setAttribute('aria-hidden','true')
        layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2'
        track.append(layer)
        markers.set(track,layer)
      }
      if (layer.hits===hits && layer.duration===duration && layer.childElementCount===layer.count) continue
      layer.hits = hits
      layer.duration = duration
      layer.replaceChildren(...hits.filter(h=>h.at>=0 && h.at<h.to && h.to<duration).map(h=>{
        const range = document.createElement('i')
        range.style.cssText = 'position:absolute;top:0;bottom:0;background:#ffad21;pointer-events:none'
        range.style.left = 100*h.at/duration+'%'
        range.style.width = 100*(h.to-h.at)/duration+'%'
        return range
      }))
      layer.count = layer.childElementCount
    }
  }

  const undo = document.createElement('button')
  undo.id = 'dm-engineer-undo'
  undo.type = 'button'
  let undoFrom
  undo.style.cssText = 'position:absolute;bottom:68px;right:18px;z-index:2147483647;background:#191929ed;color:white;border:0;padding:12px;border-radius:10px;cursor:pointer;font:14px system-ui;pointer-events:auto;box-shadow:0 3px 14px #0004'
  let undoTimer
  function clearUndo() {
    clearTimeout(undoTimer)
    undo.remove()
    undo.onclick = null
  }
  function showUndo(s,video,parent,from,to) {
    clearUndo()
    undoFrom = from
    updateUndoLabel()
    undo.title = '已跳至 '+stamp(to)+'，'+settings.undoSeconds+' 秒内可撤销'
    undo.onclick = event=>{
      event.stopPropagation()
      if (s===state && s.key===route() && video===s.video) video.currentTime = from
      clearUndo()
    }
    parent.append(undo)
    undoTimer = setTimeout(clearUndo,settings.undoSeconds*1000)
  }
  const box = document.createElement('div')
  box.id = 'dm-engineer'
  box.style.cssText = 'position:absolute;right:18px;bottom:68px;z-index:2147483647;pointer-events:auto'
  const ui = box.attachShadow({mode:'open'})
  ui.innerHTML = '<style>div{display:flex;align-items:center;background:#121823ed;border:1px solid #ffffff30;border-radius:12px;padding:6px;box-shadow:0 4px 20px #0003}button{background:none;border:none;color:white;font:14px/24px system-ui;cursor:pointer;padding:6px 9px}button:focus-visible{outline:2px solid white;border-radius:6px}button:hover{color:#ff98bd}b{color:#ff98bd}kbd{background:#ffffff24;border-radius:5px;padding:3px 6px}</style><div><button><kbd>回车</kbd> <span>跳过疑似广告</span> → <b></b></button><button aria-label="取消跳转" aria-keyshortcuts="X"><kbd>X</kbd> ×</button></div>'
  const buttons = ui.querySelectorAll('button')
  function updateUndoLabel() {
    undo.textContent = '↶ 撤销跳转 · 返回 '+stamp(undoFrom)+'　'+keyNames[settings.undoKey]
  }
  function applySettings(values) {
    if (state && (settings.promptThreshold!==values.promptThreshold ||
        settings.autoSkip!==values.autoSkip || settings.threshold!==values.threshold)) state.visibleHits = null
    settings = values
    const jump = [values.jumpKey,values.extraKey].filter(Boolean)
    const ariaKey = code=>code.startsWith('Key') || code.startsWith('Digit') ? keyNames[code] : code
    buttons[0].querySelector('kbd').textContent = jump.map(code=>keyNames[code]).join('/')
    buttons[0].setAttribute('aria-keyshortcuts',jump.map(ariaKey).join(' '))
    buttons[1].querySelector('kbd').textContent = keyNames[values.cancelKey]
    buttons[1].setAttribute('aria-keyshortcuts',ariaKey(values.cancelKey))
    undo.setAttribute('aria-keyshortcuts',ariaKey(values.undoKey))
    if (undo.isConnected) updateUndoLabel()
  }
  watchSettings(applySettings,()=>applySettings(defaults))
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
  function options(s, timeout=12000) {
    return {credentials:'omit',referrerPolicy:'no-referrer',
      signal:AbortSignal.any([s.controller.signal,AbortSignal.timeout(timeout)])}
  }
  async function api(s,path) {
    const response = await fetch('https://api.bilibili.com/x/' + path, options(s))
    if (!response.ok) throw Error('HTTP ' + response.status)
    return response
  }
  async function loadXml(s,supplement=false) {
    try {
      const res = await fetch('https://comment.bilibili.com/'+s.cid+'.xml',
        options(s))
      if (!res.ok) throw Error('HTTP '+res.status)
      const doc = new DOMParser().parseFromString(await res.text(),'application/xml')
      const nodes = [...doc.querySelectorAll('i > d[p]')]
      if (!nodes.length) throw Error('未获取到备用弹幕')
      const rows = nodes.flatMap(node=>{
        const [at,mode,,,,,user] = node.getAttribute('p').split(',')
        return Number(mode)<=6 ? [{at:Number(at),user,text:node.textContent}] : []
      })
      const anchors = rows.map(anchor).filter(Boolean)
      if (s!==state) return
      if (supplement && s.duration>360) {
        s.extra = anchors
        refreshHits(s)
        return
      }
      if (supplement && !detect(anchors,s.heat).some(h=>!s.hits.length || !h.manualOnly)) return
      s.rows = anchors
      s.total = rows.length
      s.xml = true
      s.extra = null
      s.error = ''
      s.visibleHits = null
      s.hits = detect(s.rows,s.heat)
    } catch(e) { if (!supplement) s.error = '备用弹幕读取失败 · '+e.message }
  }
  function visibleHits(s) {
    return s.visibleHits ??= filterHits(withReports(s.extra ? s.rows.concat(s.extra) : s.rows,s.hits),settings)
  }
  function refreshHits(s) {
    s.visibleHits = null
    s.hits = detect(s.extra ? s.rows.concat(s.extra) : s.rows,s.heat)
    if (s.duration>360 && !s.xml && !s.extra && s.rows.some(r=>r.start &&
        (r.engineer || r.aviation) && !s.hits.some(h=>Math.abs(h.to-r.to)<=4)))
      s.supplement ??= loadXml(s,true)
  }
  async function load(s,index) {
    if (s.xml) return
    if (index<1 || index>Math.ceil(s.duration/360) || s.parts.has(index)) return
    s.parts.add(index)
    try {
      const res = await api(s,'v2/dm/web/seg.so?type=1&oid='+s.cid+'&segment_index='+index)
      const rows = decodeDM(await res.arrayBuffer())
      if (s!==state || s.xml) return
      s.total += rows.length
      s.rows.push(...rows.map(anchor).filter(Boolean))
      refreshHits(s)
      s.done++
      // Short videos can have a sampled segment even when the request succeeds.
      if (s.duration<=360 && !s.hits.some(h=>!h.manualOnly) && s.rows.some(r=>r.start && r.engineer))
        s.backup ??= loadXml(s,true)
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
        options(s,8000))
      const data = (await res.json()).modules.find(x=>x.name==='pbp')?.params?.data
      if (s!==state) return
      s.heat = heatPeaks(data,s.duration)
    } catch { s.heat = null }
    if (s!==state) return
    s.heatStatus = s.heat ? '高能进度条 · 每 '+s.heat.step+' 秒采样' : '高能进度条不可用，仅用弹幕'
    console.info('[弹幕工程师] '+s.heatStatus)
    refreshHits(s)
  }
  async function init(s) {
    const [id,p] = s.key.split('/')
    try {
      const res = await api(s,'web-interface/view?'+(/^av/i.test(id)?'aid='+id.slice(2):'bvid='+id))
      const json = await res.json()
      if (s!==state) return
      const page = json.data?.pages?.find(x=>x.page===Number(p))
      if (!page) throw Error(json.message || '未找到分 P')
      Object.assign(s,{cid:page.cid,duration:page.duration})
      loadHeat(s,json.data)
    } catch(e) { s.error = '视频信息读取失败 · '+e.message }
  }
  function active() {
    const v = state?.video, hit = state?.hit
    if (box.isConnected && v?.isConnected && hit && state.key===route() &&
        v.currentTime>=hit.at && v.currentTime<hit.to-2 && hit.to<v.duration) return hit
  }
  function accept(jump) {
    const hit = active()
    if (!hit) return
    resolveHit(hit,jump)
  }
  function resolveHit(hit,jump) {
    state.ignored.push(hit.to)
    box.remove()
    if (jump) {
      const video = state.video, wasPlaying = !video.paused
      const from = video.currentTime
      video.currentTime = hit.to
      showUndo(state,video,playerArea(video),from,hit.to)
      if (wasPlaying) video.play().catch(()=>{})
      else video.pause()
    }
  }
  function playerArea(video) {
    return video.closest('.bpx-player-container,.bpx-player-video-area') || video.parentElement
  }
  box.addEventListener('click',e=>e.stopPropagation())
  buttons.forEach((b,i)=>b.onclick=()=>accept(i===0))
  window.addEventListener('keydown',e=>{
    if (held===e.code) {
      e.preventDefault()
      e.stopImmediatePropagation()
      return
    }
    if (held || !e.code || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return
    const revert = undo.isConnected && e.code===settings.undoKey
    const jump = e.code===settings.jumpKey || e.code===settings.extraKey
    if (!revert && (!(jump || e.code===settings.cancelKey) || !active())) return
    const el = e.composedPath()[0]
    if (el.isContentEditable || el.closest?.('input,textarea,select,[role=textbox]') ||
        (jump && el.closest?.('button'))) return
    held = e.code
    e.preventDefault()
    e.stopImmediatePropagation()
    if (revert) undo.click()
    else accept(jump)
  },true)
  window.addEventListener('keyup',e=>{
    if (held!==e.code) return
    held = false
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  window.addEventListener('blur',()=>held=false)
  function reset(key,paused=false,ignored=[]) {
    state?.controller.abort()
    clearUndo()
    paintRanges()
    box.remove()
    state = {key,paused,controller:new AbortController(),parts:new Set(),done:0,total:0,rows:[],hits:[],ignored}
    if (key && !paused) init(state)
  }
  function tick() {
    if (!chrome.runtime?.id) {
      clearInterval(timer)
      reset(undefined)
      return
    }
    const key = route()
    if (!state || key!==state.key) reset(key)
    const s = state
    if (!s?.cid || !key) return
    const v = document.querySelector('.bpx-player-video-wrap video, #bilibili-player video')
    if (v!==s.video) {
      clearUndo()
      s.pending = null
    }
    const hits = visibleHits(s)
    paintRanges(v,hits)
    if (!v) return box.remove()
    s.video = v
    const t = v.currentTime, index = Math.floor(t/360)+1
    if (!s.xml && !s.parts.has(index)) load(s,index)
    if (!s.xml && index*360<s.duration && !s.parts.has(index+1)) load(s,index+1)
    if (!s.xml && index>1 && t%360<12 && !s.parts.has(index-1)) load(s,index-1)
    const candidates = hits.filter(h=>t>=h.at && t<h.to-2 && h.to<v.duration &&
      !s.ignored.some(x=>Math.abs(x-h.to)<=4))
    const automatic = Math.abs(v.duration-s.duration)<3 &&
      candidates.length===1 && canAutoSkip(candidates[0],settings)
    if (!automatic || v.seeking || !box.isConnected) s.pending = null
    if (automatic && candidates[0].score<settings.promptThreshold) {
      s.hit = s.pending = null
      box.remove()
      if (!v.seeking && !v.paused && !v.ended && v.readyState>=2) resolveHit(candidates[0],true)
      return
    }
    s.hit = automatic ? candidates[0] : candidates.find(h=>h.score>=settings.promptThreshold && t<timing(h,settings).until)
    if (!s.hit) return box.remove()
    const parent = playerArea(v)
    if (box.parentNode!==parent) parent.append(box)
    let prompt = s.hit.unverified ? '未验证报时 · 手动跳过' : s.hit.manualOnly ? '低置信度 · 手动跳过' : '跳过疑似广告'
    if (automatic && !v.seeking) {
      const {delay} = timing(s.hit,settings)
      const now = performance.now()
      if (s.pending?.to!==s.hit.to || s.pending.delay!==delay)
        s.pending = {to:s.hit.to,delay,remaining:delay*1000}
      const pending = s.pending
      if (!v.paused && !v.ended && v.readyState>=2) {
        if (pending.previous!=null) pending.remaining -= Math.min(500,now-pending.previous)
        pending.previous = now
        if (pending.remaining<=0) return accept(true)
        prompt = Math.ceil(pending.remaining/1000)+' 秒后自动跳过'
      } else {
        pending.previous = null
        if (delay) prompt = '倒计时暂停'
      }
    }
    const caption = ui.querySelector('span')
    if (caption.textContent!==prompt) caption.textContent = prompt
    clearUndo()
    const label = stamp(s.hit.to)+' · '+s.hit.score+' 分'+(s.hit.assisted?'（高能辅助）':s.hit.indirect?'（间接佐证）':'')
    const target = ui.querySelector('b')
    if (target.textContent!==label) target.textContent = label
  }
  function status(s) {
    if (!s.key) return {state:'idle',title:'等待选择视频',info:'请在「稍后再看」中选择一集视频。'}
    const key = s.key
    if (s.paused) return {key,state:'idle',title:'本集识别已暂停',info:'切换到其他视频、分 P 或刷新后自动恢复。',command:'resume'}
    const hits = visibleHits(s)
    const items = hits.slice(0,10).map(h=>({
      label:stamp(h.at)+' → '+stamp(h.to)+' · '+h.score+' 分'+(h.unverified?' · 未验证报时':h.manualOnly?' · 仅手动跳转':h.assisted?' · 高能辅助':h.indirect?' · 间接佐证':' · 多人报时'),
      lines:['报时 '+h.sourceCount+' 人 · 广告讨论 '+h.contextCount+' 人 · 落点 '+h.endCount+' 人',
        ...(h.unverified ? ['落点未验证 · 最高 59 分'] : []),
        ...(h.manualOnly ? [h.endCount>=2 ? '两端数字匹配 · 总分上限 59 · 仅手动跳转' : '落点确认不足 · 总分上限 59 · 仅手动跳转'] : []),
        ...(h.numericCount ? ['其中纯数字报时 '+h.numericCount+' 人'+(h.numericCount===h.sourceCount?' · 总分上限 59':'')] : []),
        ...(h.reactions ? ['多人集中提示转场 +2'] : []),
        ...(h.conflicts || h.objections ? ['不同落点 '+h.conflicts+' 人 · 劝阻 '+h.objections+' 人'] : []),
        ...(h.peaks.length?['高能双峰约 '+h.peaks.map(stamp).join(' / ')+'（+5 分，受总分上限限制）']:[]),...h.examples]
    }))
    const ready = s.done || s.xml
    const title = s.error?'读取遇到问题':!s.cid?'正在读取视频信息':!ready?
      (s.video?'正在分析弹幕':'等待播放器就绪'):hits.length?'发现 '+hits.length+' 处跳转提示':'已读弹幕中暂无可靠提示'
    const info = [s.error, s.cid && 'CID '+s.cid,
      ready && (s.xml?'备用弹幕':'已读 '+s.done+' 段')+' · '+s.total+' 条弹幕'+(s.extra?' · 已补读备用弹幕':''),s.heatStatus].filter(Boolean).join('\n')
    return {key,state:s.error?'error':ready?'ready':'idle',title,info,items,command:s.error?'retry':'pause'}
  }
  chrome.runtime.onMessage.addListener((request,sender,reply)=>{
    if (request!=='status' && !['pause','resume','retry'].includes(request?.command)) return
    if (request.key && request.key===state.key && state.key===route()) {
      reset(state.key,request.command==='pause',state.ignored)
    }
    reply(status(state))
  })
  const timer = setInterval(tick,250)
  tick()
})()
