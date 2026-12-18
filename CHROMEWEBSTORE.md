# 弹幕工程师 · Chrome 应用商店提交资料

0.5.0 · 2026-12-17 · 待提交

## 商店详情

名称为「弹幕工程师 · 多人确认跳广告」。主要语言为简体中文，建议选择娱乐类，具体以后台可选分类为准。

### 简短说明

根据 B 站弹幕报时标出疑似广告区间，按回车或空格跳转，也可开启按置信度自动跳转。

### 详细说明

弹幕工程师会从 B 站视频的弹幕里寻找观众标注的疑似广告结束时间。播放到相关片段时，你可以直接跳到大家提到的时间，也可以继续观看。

打开普通视频或「稍后再看」中的视频。安装前已经打开的页面请先刷新。

提示出现后，按回车、空格或点击提示条即可跳转。点 × 可以忽略。进度条上的橙色区间表示疑似广告。

广告提示下限默认 13 分，可自行调整。仅达到自动跳转下限的可自动跳转片段保留橙色区间，直接跳过，不显示提示或倒计时。自动跳转默认关闭。开启后可调整自动跳转下限（默认 85 分），分数越高表示支持证据越充分。延迟跳转前会显示倒计时，按 X 可取消跳转或关闭手动提示。可分档设置自动延迟和手动提示时长，也可调整撤销时限。跳转后默认 6 秒内可点击撤销跳转，或按 Z 返回。跳转、取消和撤销均可自定义单键。

想知道为什么推荐这个时间？点击工具栏图标，展开时间段即可查看报时人数、落点附近的回应和相关弹幕。也可以暂停本集识别，切换视频或分 P 后自动恢复。

弹幕不足时可能没有提示，观众报时也可能有误。扩展只辅助跳转视频内的片段，无法移除独立播放的广告。

扩展从哔哩哔哩读取视频信息、弹幕和高能进度条，在当前页面分析。开发者不接收你的观看记录。此为独立开发的非官方扩展。

问题反馈请访问 https://github.com/jedzqer/jump-BiliAD/issues

## 单一用途与权限说明

单一用途为根据视频弹幕提供疑似广告结束时间，按用户选择手动或自动跳转。

仅申请 storage，无 host_permissions。

Storage — Save only the automatic skip preference, minimum confidence score, timing preferences and shortcut bindings on this device. No viewing history or comments are stored.

内容脚本的站点访问理由如下。

- `https://www.bilibili.com/video/*` — Read the current video ID and playback position, display a suggested skip time based on comments, and seek on user confirmation or according to the user’s opt-in automatic skip settings.
- `https://www.bilibili.com/list/watchlater*` — Detect the selected video and episode in Watch Later and provide the same manual or opt-in automatic skip behavior when the selection changes.

远程代码选「否」。视频元数据、弹幕和高能曲线仅作为数据解析，所有执行代码随包提供。

## 数据使用与隐私

提交前对照 [隐私政策](PRIVACY.md) 及后台各项定义核实。开发者不收集用户数据。扩展会处理网站内容、播放活动及弹幕发送者的散列标识。请求视频数据时会向站点服务发送视频标识和分段编号，可反映当前观看内容。请勿声明完全离线或没有任何对外传输。

确认数据不出售、不用于无关目的、不用于信用或借贷决策。发布隐私政策并在未登录状态验证可访问后填写公开网址。若仓库公开且已推送 main 分支，可使用 https://github.com/jedzqer/jump-BiliAD/blob/main/PRIVACY.md 。

## 上传清单

| 用途 | 文件 |
| --- | --- |
| 扩展 ZIP | dist/bili-dm-skip-0.5.0.zip |
| 商店图标 128 × 128 | extension/icons/128.png |
| 功能截图 1280 × 800 | store/screenshot.png |
| 小型宣传图 440 × 280 | store/promo.png |

截图使用扩展实际提示和弹窗，背景及弹幕为示例。未制作可选的大型宣传图。

## 发布与审核

- 开发者名称、联系邮箱、可见性和发布地区请由发布者在后台确认。核实项目主页 https://github.com/jedzqer/jump-BiliAD 和反馈页对外可访问。
- 审核复现可打开 https://www.bilibili.com/video/BV1MUCxzmEQy/ ，定位到 30:03 附近，等待弹幕加载。若出现提示，按回车跳至 32:34。弹幕和网络可用性随时间和地区变化。
- 0.5.0 新增可调倒计时、自定义快捷键、Esc 取消、橙色区间、置信度评分、可选自动跳转与撤销。
- 0.4.0 新增工具栏图标、识别详情、暂停与重试，修复 ZIP 目录结构。尚未提交审核。
