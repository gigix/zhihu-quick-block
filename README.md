# zhihu-quick-block 知乎快速拉黑

Chrome 插件（MV3）：在知乎的用户悬停卡片（Popover）里注入一个红色“直接拉黑”按钮，一键拉黑当前悬停的用户。

## 安装

1. Chrome 打开 `chrome://extensions/`，右上角开启“开发者模式”。
2. 点“加载已解压的扩展程序”，选择本目录。
3. 打开任意知乎页面，悬停一个用户名，卡片底部会出现红色“直接拉黑”按钮。

## 实现原理

- Content script 监听 `MutationObserver`，捕获知乎动态插入的 `.Popover` 悬停卡片。
- 从卡片内的 `a[href^="/people/{url_token}"]` 提取用户 url_token。
- 点击按钮后携带 cookie 调用知乎自己的接口：
  `POST https://www.zhihu.com/api/v4/members/{url_token}/actions/block`
- 结果用页面底部 toast 反馈；知乎若调整接口或 DOM 结构，需相应更新。

## 注意

- 拉黑走的是知乎站内接口，需已在浏览器登录知乎。
- 知乎接口若有签名校验（x-zse-96）变动导致 403，需要改走模拟点击站内菜单的兜底方案。

