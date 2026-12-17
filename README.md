# 弹幕工程师 · 多人确认跳广告

B 站「空降」提示识别扩展：从弹幕里找出「广告结束时间」的报时，经多人交叉验证后在播放器内提示，按 <kbd>回车</kbd> 或 <kbd>空格</kbd> 一键跳到正片。

- 直接解析 B 站弹幕分段接口的 protobuf 数据，无第三方运行时依赖
- 结合高能进度条双峰、广告讨论弹幕、落点致谢等证据交叉验证，避免被单人弹幕带偏
- 支持普通视频页 `/video/*` 与稍后再看列表页 `/list/watchlater`
- 全程本地运行，不向任何第三方上传数据

## 安装

1. 克隆或下载本仓库
2. 打开 `chrome://extensions`，右上角开启「开发者模式」
3. 点「加载已解压的扩展程序」，选择本仓库的 `extension` 目录
4. 打开 B 站视频页（已打开的页面请刷新）

## 使用

出现提示条时按 <kbd>回车</kbd> / <kbd>空格</kbd> 跳转，点 `×` 忽略本次提示。点击工具栏图标可以查看当前识别到的报时弹幕、参与人数与证据。

## 结构

| 文件 | 作用 |
| --- | --- |
| `extension/manifest.json` | MV3 清单，注入 `detect.js` + `player.js` |
| `extension/detect.js` | 弹幕 protobuf 解码、弹幕分类（`anchor`）、多人交叉验证（`detect`）、高能进度条峰值提取（`heatPeaks`） |
| `extension/player.js` | 路由识别、分段加载、播放器内提示条与快捷键 |
| `extension/status.html` / `status.js` | 工具栏弹窗状态 |

## 识别逻辑

1. 解析弹幕分段的 protobuf，按 `progress` / `mode` / `content` 取出行
2. `anchor` 把弹幕分成报时、落点确认、广告讨论等类别；同一用户重复刷屏、时间格式异常、反向劝阻（「别跳」）会被丢弃
3. `detect` 要求同一落点时间有多个不同用户报时，并结合落点附近的致谢/欢迎回来弹幕、广告讨论人数、高能进度条双峰共同判定
4. 播放到提示区间时显示提示条，确认后跳转到落点时间

## 开发与测试

```bash
npm install          # 安装 Playwright
npm test             # 单元测试 + 真实视频页跳转验证
npm run test:watchlater   # 稍后再看列表页路由验证
```

`test.js` 中的单元测试依赖 `extension/detect.js` 通过 `module.exports` 导出的函数；页面测试会启动带扩展的 Chromium 访问 B 站，需要网络。
