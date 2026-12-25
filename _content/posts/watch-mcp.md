title: 让 AI 自己去读手表
title_en: Let the AI read my watch
date: 2026-11-23
source: 

不想每天跟 AI 报作息，干脆让它自己去读手表。

我拿 Grok Bot 当私人管家：催睡觉、叫起床、记吃了啥。最烦的是作息得我每天手动报，报了几天就懒了。

后来给它接了手表的 MCP（可以理解成给 AI 装插件），睡眠、心率、步数它自己去拿。我戴的 OPPO Watch，已经跑通。

顺手把几个常见牌子都查了一遍：

- OPPO：oppo-health-cloud-mcp，登录欢太健康账号就能读，我用的就是这个
- 小米：mi-health-mcp / mi-fitness-health，先把数据同步到电脑
- 华为：华为训练营 MCP 有中文教程；huawei-mcp-connector 每小时要重登
- 苹果：apple-health-mcp-server，得先从 iPhone 导出，可以配 Health Auto Export
- 佳明：garmin-personal-mcp，走的佳明官方接口，国区账号我没试过
- 高驰：官方自己出了 MCP，最省心

![六个手表品牌各自可用的 MCP](watch2.png)

除了高驰，都是第三方开发者做的。

接法三步：GitHub 搜项目名 → 链接丢给你的 Agent，让它自己装、自己配 → 跟它说一句"每天中午去读一次我的睡眠"。

现在不用我报了。0:40 它准时来催，第一句就是"上一晚手表记到你 4:01 才睡着"。

![AI 管家在 0:40 发来的催睡消息](watch4.png)

……行吧 😅

你们的 AI 管家都接了哪些数据？
