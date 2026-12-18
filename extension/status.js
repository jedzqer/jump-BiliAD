const auto = document.querySelector('#auto')
const error = document.querySelector('[role=alert]')
const sliders = document.querySelectorAll('input[type=range]')
for (const slider of sliders) {
  const output = document.querySelector('output[for="'+slider.id+'"]')
  slider.oninput = () => { output.value = slider.value+' / 100' }
  slider.onchange = () => save({[slider.id]:slider.valueAsNumber})
}
const durations = document.querySelectorAll('input[type=number]')
for (const input of durations) {
  const [min,max] = globalThis.biliDmSettings.limits[input.id]
  input.min = min
  input.max = max
  input.required = input.disabled = true
  input.onchange = () => {
    if (!input.checkValidity()) {
      input.value = input.defaultValue
      error.textContent = '请输入 '+min+' 到 '+max+' 之间的整数，已恢复原值。'
      return
    }
    save({[input.id]:input.valueAsNumber})
  }
}
const {shortcuts,keyNames} = globalThis.biliDmSettings
const resetKeys = document.querySelector('#resetKeys')
const selectors = Object.keys(shortcuts).map(key=>document.getElementById(key))
let bindings
for (const select of selectors) {
  if (select.id==='extraKey') select.add(new Option('关闭',''))
  for (const [code,label] of Object.entries(keyNames)) select.add(new Option(label,code))
  select.onchange = () => {
    const other = selectors.find(item=>item!==select && bindings[item.id]===select.value)
    const changes = {[select.id]:select.value}
    if (other) {
      if (!bindings[select.id]) {
        select.value = ''
        error.textContent = '该键已占用，请先更改原按键。'
        return
      }
      changes[other.id] = bindings[select.id]
    }
    save(changes)
  }
}
resetKeys.onclick = () => save(shortcuts)
function showSettings(values) {
  bindings = values
  resetKeys.disabled = false
  for (const select of selectors) {
    select.disabled = false
    select.value = values[select.id]
  }
  const jump = [values.jumpKey,values.extraKey].filter(Boolean).map(code=>keyNames[code]).join(' / ')
  document.querySelector('footer').textContent =
    jump+' 跳转　'+keyNames[values.cancelKey]+' 取消　'+keyNames[values.undoKey]+' 撤销'
  for (const input of durations) {
    input.defaultValue = input.value = values[input.id]
    input.disabled = false
  }
  auto.checked = values.autoSkip
  auto.disabled = false
  for (const slider of sliders) {
    slider.value = values[slider.id]
    slider.oninput()
    slider.disabled = false
  }
}
globalThis.biliDmSettings.watchSettings(showSettings,()=>error.textContent='无法读取设置，请重新打开弹窗。')
async function save(values) {
  error.textContent = ''
  try {
    await chrome.storage.local.set(values)
  } catch {
    error.textContent = '保存失败，请重新打开弹窗。'
  }
}
auto.onchange = () => save({autoSkip:auto.checked})

const action = document.querySelector('header button')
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
