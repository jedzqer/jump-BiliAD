// DmSegMobileReply.elems (1) → DanmakuElem.progress (2), mode (3), content (7).
function decodeDM(buffer) {
  const bytes = new Uint8Array(buffer), decoder = new TextDecoder(), rows = []
  let i = 0
  function read() {
    let n = 0
    for (let k = 0; k < 10 && i < bytes.length; k++) {
      const b = bytes[i++]
      n += (b & 127) * 128 ** k
      if (b < 128) return n
    }
    throw Error('弹幕数据不完整')
  }
  function fields(end, row) {
    while (i < end) {
      const tag = read(), id = tag >>> 3, wire = tag & 7
      if (wire === 0) {
        const n = read()
        if (row && id === 2) row.at = n / 1000
        if (row && id === 3) row.mode = n
      } else if (wire === 2) {
        const stop = read() + i
        if (stop > end) throw Error('弹幕格式异常')
        if (!row && id === 1) {
          const item = {at: 0}
          fields(stop, item)
          if (item.text && item.mode <= 6) rows.push(item)
        } else if (row && id === 6) row.user = decoder.decode(bytes.subarray(i, stop))
        else if (row && id === 7) row.text = decoder.decode(bytes.subarray(i, stop))
        i = stop
      } else if (wire === 1) i += 8
      else if (wire === 5) i += 4
      else throw Error('无法解析弹幕')
    }
    if (i !== end) throw Error('弹幕长度异常')
  }
  fields(bytes.length)
  return rows
}

function anchor({at,text,user}) {
  user = user?.trim().toLowerCase()
  if (!user || !/^[a-f0-9]+$/.test(user) || /^0+$/.test(user)) return
  const s = text.normalize('NFKC').replace(/[\s\u200b-\u200f]/g,'')
  if (/别跳|不要跳|假工程师|跳早了|跳过头|跳晚了|工程师.*(?:骗子|假的)/.test(s)) return {at,user,warning:true}
  if (/骗子|假的/.test(s)) return
  const digits = value => [...value].map(c=>Math.max(0,'零一二三四五六七八九'.indexOf(c))).join('')
  const normalized = s.replace(/(?<![d零〇一二三四五六七八九十百千万两])([一二三四五六七八九]?十[一二三四五六七八九]?|[零〇一二三四五六七八九])分([一二三四五]?十[一二三四五六七八九]?|[零〇一二三四五][零〇一二三四五六七八九]|[零〇一二三四五六七八九])(?![d零〇一二三四五六七八九十百千万两])/g,
    (_,minutes,seconds)=>{
      const number = value => {
        const [tens,ones] = value.split('十').map(digits)
        return ones===undefined ? tens : (tens || '1') + (ones || '0')
      }
      return number(minutes)+'分'+number(seconds)
    }).replace(/[零〇一二三四五六七八九]{3,5}/g,digits)
  const times = [...normalized.matchAll(/(?<!\d)(\d{1,3})[:分]([0-5]?\d)秒?(?!\d)|(?<![\d.])(\d{1,3})\.([0-5]\d)(?!\d|\.\d)|(?<!\d)(\d{1,3})([0-5]\d)(?!\d)/g)]
  if (times.length>1) return
  const m = times[0]
  const to = m ? Number(m[1]??m[3]??m[5])*60+Number(m[2]??m[4]??m[6]) : null
  const titled = !!m && /^先生/.test(normalized.slice(m.index+m[0].length))
  const engineer = titled || /工程师|\d(?:是(?:一)?个好)?工程|航班起飞|空降|传送门|指路|坐标|跳过|直达/.test(normalized)
  const thanks = /谢|感恩|辛苦|致敬|多亏/.test(s)
  const ad = /广告|恰(?:个|口|一口|上|到)?(?:饭|米)|接广|广子|商单|金主|甲方|赞助|植入|口播|推广/.test(s)
  if (!m && !ad && /整段垮掉|哦对了|完播率消失小技巧/.test(s)) return {at,text,user,reaction:true}
  if (/^(谢谢|感谢)[!。~]*$/.test(s)) return {at,text,user,to:null,shortThanks:true}
  const landed = /欢迎回来|着陆|落地|降落成功|空降成功|精准降落|空降部队|正片继续|回到正片|广告结束|恰饭结束|正片开始/.test(s)
  const confirm = landed || (thanks && (engineer || !!m))
  const plain = m && !normalized.replace(m[0],'').replace(/[!。,.~，]/g,'')
  const aviation = /空中女[皇王]|波音/.test(s) && !!m && /^\d{3,4}$/.test(m[0]) && !engineer
  const start = !!m && !thanks && !landed && to-at>=6 && to-at<=240 && (plain || engineer || ad || aviation)
  const phrase = !m && !ad && !confirm && /^(?!.*(.)\1\1)[一-龥]{4,12}$/.test(s) ? s : null
  const numeric = aviation || !!plain && /^\d+$/.test(m[0])
  if (start || confirm || phrase || (ad && !m)) return {at,text,user,to,start,confirm,ad,engineer,titled,phrase,numeric,aviation}
  if (m && !m[3] && to-at>=-15 && to-at<=240) return {at,text,user,to,embedded:true,numeric:true}
}

function midpoint(list) {
  list.sort((a,b)=>a-b)
  const i = Math.floor(list.length/2)
  return list.length%2 ? list[i] : Math.round((list[i-1]+list[i])/2)
}

function heatPeaks(data,duration) {
  const a = data?.events?.default, step = data?.step_sec
  if (!Array.isArray(a) || a.length<5 || !Number.isFinite(step) || step<=0 ||
      !Number.isFinite(duration) || duration<=0 ||
      // Short videos can include a few extra samples at the end.
      Math.abs(a.length*step-duration)>Math.max(2*step,Math.min(4*step,duration*0.05)) || !a.every(n=>Number.isFinite(n)&&n>=0)) return null
  const baseline = midpoint([...a])
  const peaks = []
  for (let i=1;i<a.length-1;i++) {
    const left = Math.min(...a.slice(Math.max(0,i-3),i))
    const right = Math.min(...a.slice(i+1,i+4))
    if (a[i]>a[i-1] && a[i]>=a[i+1] && a[i]>baseline*1.3 &&
        a[i]>=1.25*Math.max(left,right)) peaks.push(i*step)
  }
  return {step,peaks}
}

function matchPeaks(heat,at,to) {
  if (!heat || heat.step>35) return []
  const radius = Math.min(22,Math.max(5,Math.ceil(heat.step*0.8)))
  const nearest = (t,window) => heat.peaks.filter(p=>Math.abs(p-t)<=window)
    .sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0]
  // Viewers may start seeking a few seconds after the first timestamp.
  const a=nearest(at,Math.max(7,radius)), b=nearest(to,radius)
  return b-a>=2*heat.step ? [a,b] : []
}

// Evidence points, not calibrated probabilities. Each role already has distinct users.
// Each row already represents a distinct user. Group subsecond posts by player second.
function votedTime(rows,key) {
  const counts = new Map()
  let best = 0, chosen
  for (const row of rows) {
    const second = Math.floor(row[key])
    counts.set(second,(counts.get(second) || 0)+1)
  }
  for (const row of rows) {
    const time = row[key]
    const count = counts.get(Math.floor(time))
    if (count>best || (count===best && (key==='at' ? time>chosen : time<chosen))) {
      best = count
      chosen = time
    }
  }
  return chosen
}

function confidence(before,after,nearby,peaks,indirect,conflictPenalty,warnings,reactions,{manualOnly,unverified}) {
  const sources = [...before.values()]
  const ends = [...after.values()]
  const targets = sources.filter(r=>!r.numeric).map(r=>r.to)
  const spread = Math.max(...targets)-Math.min(...targets)
  const spreadPenalty = Math.min(6,2*Math.max(0,spread-2))
  // Cumulative points by distinct user count, with diminishing returns.
  const reportPoints = [0,10,18,24,28,31][Math.min(5,targets.length)]
  const numericPoints = Math.min(6,2*(sources.length-targets.length))
  const landingPoints = [0,16,30,40,47][Math.min(4,ends.length)]
  let score = 8 + Math.min(31,reportPoints+numericPoints) + 4*Math.min(3,nearby.length)
  if (reactions) score += 2
  score += indirect ? 4 : landingPoints
  if (targets.length>1) score += spread<=1 ? 6 : spread<=2 ? 3 : 0
  if (sources.some(r=>r.ad) || ends.some(r=>r.to!==null || r.ad)) score += 5
  if (peaks.length) score += 5
  if (indirect) score = Math.min(score,74)
  if (sources.length===1 || ends.some(r=>r.shortThanks)) score = Math.min(score,69)
  if (unverified && sources.length<=2) score = Math.min(score,29)
  if (manualOnly || unverified || !targets.length) score = Math.min(score,59)
  else if (targets.length===1) score = Math.min(score,79)
  if (!nearby.length && !sources.some(r=>r.ad || r.engineer) && !ends.some(r=>r.ad))
    score = Math.min(score,82)
  return Math.max(0,Math.min(100,score)-spreadPenalty-conflictPenalty-Math.min(40,warnings*16))
}

function penalties(starts,warnings,before,at,to) {
  const others = starts.filter(r=>Math.abs(r.at-at)<=15 &&
    Math.abs(r.to-to)>4 && !before.has(r.user))
  const conflicts = new Set(others.map(r=>r.user)).size
  const clearConflicts = new Set(others.filter(r=>!r.numeric).map(r=>r.user)).size
  const conflictPenalty = Math.min(30,10*clearConflicts + Math.min(4,2*(conflicts-clearConflicts)))
  const objections = new Set(warnings.filter(r=>Math.abs(r.at-at)<=12 ||
    Math.abs(r.at-to)<=12).map(r=>r.user)).size
  return {conflicts,conflictPenalty,objections}
}

function detect(rows,heat) {
  const sorted = [...rows].sort((a,b)=>a.at-b.at)
  const hits = detectReports(sorted,heat)
  const landings = new Map()
  for (const row of sorted) {
    if (!(row.embedded || row.confirm) || row.to==null || row.at<row.to-4 || row.at>row.to+15) continue
    if (!landings.has(row.to)) landings.set(row.to,new Set())
    landings.get(row.to).add(row.user)
  }
  for (const [to,users] of landings) {
    if (users.size<2 || hits.some(hit=>Math.abs(hit.to-to)<=4)) continue
    const evidence = []
    for (const row of sorted) {
      if (row.warning || (row.ad && row.to===null && !row.confirm)) evidence.push(row)
      else if ((row.start || row.embedded) && !row.aviation && Math.abs(row.to-to)<=1 && row.to-row.at>=6)
        evidence.push({...row,start:true})
      else if ((row.embedded || row.confirm) && row.to===to && row.at>=to-4 && row.at<=to+15)
        evidence.push({...row,confirm:true,numeric:false})
    }
    hits.push(...detectReports(evidence,heat,to))
  }
  return hits
}

function detectReports(sorted,heat,matchedTime=null) {
  const reported = sorted.filter(r=>r.start)
  const starts = reported.filter(r=>!r.aviation || reported.some(other=>other.engineer &&
    other.user!==r.user && Math.abs(other.at-r.at)<=30 && Math.abs(other.to-r.to)<=1))
  const ends = sorted.filter(r=>r.confirm)
  const context = sorted.filter(r=>r.ad && !r.confirm && r.to===null)
  const warnings = sorted.filter(r=>r.warning)
  const hits = [], tentative = []
  for (let i=0;i<starts.length;i++) {
    const first = starts[i]
    if (hits.some(h=>Math.abs(h.to-first.to)<=4)) continue
    // Let explicit timestamps anchor the full window, even after an early number.
    if (first.numeric && starts.some(r=>!r.numeric && r.at>=first.at && r.at<=first.at+30 &&
      Math.abs(r.to-first.to)<=4)) continue
    const before = new Map()
    for (let j=i;j<starts.length && starts[j].at<=first.at+30;j++) {
      const r = starts[j]
      if (Math.abs(r.to-first.to)<=4 && (!before.has(r.user) || (before.get(r.user).numeric && !r.numeric))) before.set(r.user,r)
    }
    if (!first.numeric) {
      for (let j=i-1;j>=0 && starts[j].at>=first.at-4;j--) {
        const r = starts[j]
        if (r.numeric && Math.abs(r.to-first.to)<=4 && !before.has(r.user)) before.set(r.user,r)
      }
    }
    const sources = [...before.values()]
    if (matchedTime!==null && !sources.some(row=>row.to===matchedTime)) continue
    const explicit = sources.filter(r=>!r.numeric)
    const voters = explicit.length ? explicit : sources
    // Keep the evidence search centered until landing confirmations have voted.
    const target = matchedTime ?? midpoint(voters.map(r=>r.to))
    let peaks = matchPeaks(heat,first.at,target)
    if (!peaks.length && explicit.length) peaks = matchPeaks(heat,midpoint(sources.map(r=>r.at)),target)
    const assisted = before.size===1
    if (assisted && (!peaks.length || !(first.engineer || first.ad))) continue
    const after = new Map()
    for (const r of ends) {
      if (r.at<target-4 || r.at>target+15 || before.has(r.user)) continue
      if (r.to!==null && Math.abs(r.to-target)>2) continue
      if (!after.has(r.user) || after.get(r.user).to===null) after.set(r.user,r)
    }
    const engineers = sources.filter(r=>r.engineer).length
    if (after.size===1 && engineers>=2) {
      const [end] = after.values()
      if (end.engineer && end.to!==null) {
        const thanks = sorted.find(r=>r.shortThanks && Math.abs(r.at-target)<=5 &&
          Math.abs(r.at-end.at)<=4 && !before.has(r.user) && !after.has(r.user))
        if (thanks) after.set(thanks.user,thanks)
      }
    }
    const nearby = [...new Map(context.filter(r=>r.at>=first.at-8 && r.at<=target-5
      && !before.has(r.user) && !after.has(r.user)).map(r=>[r.user,r])).values()]
    let indirect = after.size<2, manualOnly = matchedTime!==null
    if (manualOnly && (assisted || indirect)) continue
    if (assisted && (indirect || !nearby.length)) continue
    if (indirect) {
      const [end] = after.values()
      const heatSupport = peaks.length && engineers && nearby.length && sources.length>=2 &&
        sources.every(r=>(r.engineer || r.aviation) && Math.abs(r.to-target)<=1)
      const titleSupport = end?.titled && nearby.length && sources.some(r=>r.titled && r.to===end.to) &&
        sources.filter(r=>Math.abs(r.to-end.to)<=1).length>=2
      const reportSupport = engineers && nearby.length && explicit.length>=2 && explicit.every(r=>r.to===target)
      if (engineers<2 && !heatSupport && !titleSupport && !reportSupport) continue
      const phrases = new Map()
      for (const r of sorted) {
        if (!r.phrase || Math.abs(r.at-target)>4 || before.has(r.user) || nearby.some(a=>a.user===r.user)) continue
        if (!phrases.has(r.phrase)) phrases.set(r.phrase,new Map())
        phrases.get(r.phrase).set(r.user,r)
      }
      const repeated = nearby.length>=2 && [...phrases.values()].find(group=>group.size>=3)
      if (repeated) {
        after.clear()
        for (const [id,r] of repeated) after.set(id,r)
      } else {
        if (!heatSupport && !reportSupport && (!end?.engineer || end.to===null)) continue
        indirect = false
        manualOnly = true
      }
    }
    const evidence = [...before.values(),...after.values()]
    if (!nearby.length && !evidence.some(r=>r.ad || r.engineer || (r.confirm && r.to!==null))) continue
    const timed = evidence.filter(r=>r.to!==null && !r.numeric)
    const at = votedTime(voters,'at')
    const to = matchedTime ?? votedTime(timed.length ? timed : sources,'to')
    if (at>=to-2) continue
    const {conflicts,conflictPenalty,objections} = penalties(starts,warnings,before,first.at,to)
    const reactions = engineers>0 && new Set(sorted.filter(r=>r.reaction && r.at>=first.at-3 &&
      r.at<=Math.min(first.at+12,target-5) && !before.has(r.user) && !after.has(r.user) &&
      !nearby.some(a=>a.user===r.user)).map(r=>r.user)).size>=3
    const score = confidence(before,after,nearby,peaks,indirect,conflictPenalty,objections,reactions,{manualOnly})
    const last = Math.max(...voters.map(r=>r.at))
    const results = manualOnly && matchedTime===null ? tentative : hits
    results.push({manualOnly,score,conflicts,objections,at,last,to,indirect,assisted,peaks,sourceCount:before.size,endCount:after.size,
      contextCount:nearby.length,numericCount:sources.length-explicit.length,reactions,
      examples:[...Array.from(before.values()).slice(0,2),...nearby.slice(0,1),...Array.from(after.values()).slice(0,2)]
        .map(r=>stamp(r.at)+'  '+r.text.slice(0,36))})
  }
  // A later cluster with stronger evidence takes precedence.
  for (const h of tentative) {
    if (!hits.some(other=>Math.abs(other.to-h.to)<=4)) hits.push(h)
  }
  return hits
}

// Keep unverified reports separate so they never suppress supplementary evidence.
function withReports(rows,hits) {
  const starts = rows.filter(r=>r.start).sort((a,b)=>a.at-b.at)
  const warnings = rows.filter(r=>r.warning)
  const result = [...hits]
  for (const first of starts) {
    if (first.aviation || result.some(h=>Math.abs(h.to-first.to)<=4)) continue
    const before = new Map()
    for (const r of starts) {
      if (r.at>first.at+30) break
      if (r.at<first.at || r.aviation || Math.abs(r.to-first.to)>4) continue
      if (!before.has(r.user) || (before.get(r.user).numeric && !r.numeric)) before.set(r.user,r)
    }
    const sources = [...before.values()]
    const explicit = sources.filter(r=>!r.numeric)
    const voters = explicit.length ? explicit : sources
    const at = votedTime(voters,'at')
    const to = votedTime(voters,'to')
    if (at>=to-2) continue
    const {conflicts,conflictPenalty,objections} = penalties(starts,warnings,before,first.at,to)
    const score = confidence(before,new Map(),[],[],false,conflictPenalty,objections,false,{unverified:true})
    result.push({unverified:true,score,at,last:Math.max(...sources.map(r=>r.at)),to,
      sourceCount:before.size,numericCount:before.size-explicit.length,conflicts,objections,
      peaks:[],endCount:0,contextCount:0,
      examples:sources.slice(0,2).map(r=>stamp(r.at)+'  '+r.text.slice(0,36))})
  }
  return result
}

function stamp(t) {
  return Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0')
}
if (typeof module !== 'undefined') module.exports = {decodeDM,anchor,detect,heatPeaks,withReports}
