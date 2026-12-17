async function refresh() {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true})
  try {
    const status = await chrome.tabs.sendMessage(tab.id,'status')
    if (status) document.querySelector('pre').textContent = status
  } catch {}
}
refresh()
setInterval(refresh,1500)
