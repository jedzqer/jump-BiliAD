globalThis.biliDmSettings = (function createSettings() {
  const defaults = {autoSkip:false, threshold:85}

  function readSettings(values) {
    const {autoSkip,threshold} = values
    return {autoSkip:autoSkip===true, threshold:Number.isInteger(threshold) &&
      threshold>=0 && threshold<=100 ? threshold : defaults.threshold}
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
        if (area==='local' && ('autoSkip' in changes || 'threshold' in changes)) refresh()
      })
    } catch { return failed() }
    refresh()
  }

  return {defaults,watchSettings}
})()
