globalThis.biliDmSettings = (function createSettings() {
  const shortcuts = {jumpKey:'Enter', extraKey:'Space', cancelKey:'KeyX', undoKey:'KeyZ'}
  const keyNames = {Enter:'回车', Space:'空格', Escape:'Esc'}
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') keyNames['Key'+letter] = letter
  for (const digit of '0123456789') keyNames['Digit'+digit] = digit

  const defaults = {...shortcuts, autoSkip:false, promptThreshold:13, threshold:85, highDelay:0, midDelay:2, lowDelay:4, veryLowDelay:6,
    highPrompt:10, midPrompt:14, lowPrompt:18, veryLowPrompt:22, undoSeconds:6}
  const limits = {promptThreshold:[0,100], threshold:[0,100], highDelay:[0,30], midDelay:[1,30], lowDelay:[1,30], veryLowDelay:[1,30],
    highPrompt:[1,60], midPrompt:[1,60], lowPrompt:[1,60], veryLowPrompt:[1,60], undoSeconds:[1,30]}

  function readSettings(values) {
    const result = {...defaults, autoSkip:values.autoSkip===true}
    for (const [key,[min,max]] of Object.entries(limits)) {
      const n = values[key]
      if (Number.isInteger(n) && n>=min && n<=max) result[key] = n
    }
    const keys = Object.keys(shortcuts).map(key=>values[key] ?? defaults[key])
    if (keys.every((code,i)=>typeof code==='string' &&
        (Object.hasOwn(keyNames,code) || (code==='' && i===1))) && new Set(keys).size===keys.length) {
      for (const key of Object.keys(shortcuts)) result[key] = values[key] ?? defaults[key]
    }
    return result
  }

  function canAutoSkip(hit,values) {
    return values.autoSkip && !hit.manualOnly && hit.score>=values.threshold
  }

  function filterHits(hits,values=defaults) {
    return hits.filter(hit=>hit.score>=values.promptThreshold || canAutoSkip(hit,values))
  }

  function timing({score,last,to},values=defaults) {
    const tier = score>=85 ? 'high' : score>=60 ? 'mid' : score>=30 ? 'low' : 'veryLow'
    return {delay:values[tier+'Delay'], until:Math.min(to-2,last+values[tier+'Prompt'])}
  }

  function watchSettings(update,failed) {
    let revision = 0, storage
    async function refresh() {
      const request = ++revision
      try {
        if (!chrome.runtime?.id) return failed()
        const values = await storage.local.get(defaults)
        if (request!==revision) return
        if (!chrome.runtime?.id) return failed()
        update(readSettings(values))
      } catch { if (request===revision) failed() }
    }
    try {
      if (!globalThis.chrome?.runtime?.id) return failed()
      storage = chrome.storage
      if (!storage?.local?.get || !storage.onChanged?.addListener) return failed()
      storage.onChanged.addListener(function onSettingsChanged(changes,area){
        if (area==='local' && Object.keys(defaults).some(key=>key in changes)) refresh()
      })
    } catch { return failed() }
    refresh()
  }

  return {shortcuts,keyNames,defaults,limits,timing,watchSettings,filterHits,canAutoSkip}
})()
