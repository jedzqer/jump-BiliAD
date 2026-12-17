const auto = document.querySelector('#auto')
const threshold = document.querySelector('#threshold')
const output = document.querySelector('output')
const error = document.querySelector('[role=alert]')
function showThreshold() { output.value = threshold.value+' / 100' }
function showSettings(values) {
  auto.checked = values.autoSkip
  threshold.value = values.threshold
  showThreshold()
  auto.disabled = threshold.disabled = false
}
globalThis.biliDmSettings.watchSettings(showSettings,()=>error.textContent='无法读取设置，请重新打开弹窗。')
async function save() {
  error.textContent = ''
  try {
    await chrome.storage.local.set({autoSkip:auto.checked,threshold:threshold.valueAsNumber})
  } catch {
    error.textContent = '保存失败，请重新打开弹窗。'
  }
}
auto.onchange = threshold.onchange = save
threshold.oninput = showThreshold

const action = document.querySelector('button')
const evidence = document.querySelector('#evidence')
let previous, tabId, timer

function render(data) {
  const {state, title, info, items=[], command, key} = data
  document.body.dataset.state = state
  document.querySelector('h2').textContent = title
  document.querySelector('section p').textContent = info
  action.hidden = !command
  action.textContent = {pause:'暂停本集',resume:'继续识别',retry:'重新读取'}[command] || ''
  action.onclick = () => refresh({command,key})

  const signature = JSON.stringify([key,items])
  if (signature === previous) return
  previous = signature
  evidence.replaceChildren(...items.map(({label,lines},index)=>{
    const detail = document.createElement('details')
    detail.open = index === 0
    const summary = document.createElement('summary')
    summary.textContent = label
    const body = document.createElement('pre')
    body.textContent = lines.join('\n')
    detail.append(summary,body)
    return detail
  }))
}

async function refresh(message='status') {
  clearTimeout(timer)
  try {
    if (tabId == null) {
      const [tab] = await chrome.tabs.query({active:true,currentWindow:true})
      tabId = tab.id
    }
    const status = await chrome.tabs.sendMessage(tabId,message)
    if (!status?.title) throw Error()
    render(status)
  } catch {
    render({state:'idle',title:'等待连接视频',info:'请打开 B 站视频或「稍后再看」。如果安装前已打开视频，请刷新页面。'})
  }
  timer = setTimeout(refresh,1500)
}
refresh()
