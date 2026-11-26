# 对话收藏夹 · Conversation favorites

给 **DeepSeek Harness** 加一块对话收藏板：把聊过的问答、选中的片段存下来，随时翻看、加密、打印成 PDF，或导出成 Markdown 备份。

![位置：左侧边栏](icon.svg)

## 功能

- **侧边栏入口**：多一个「对话收藏夹」面板，卡片式排列。
- **整轮收藏**：已完成回复的动作行上有星标，一键收藏这一轮问答。
- **选区收藏**：在对话里选中文字后右键即可收藏，保留标题、列表、代码块等排版。
- **卡片详情**：点击卡片会从卡片位置放大成整页，左上角返回收藏夹。
- **加密**：给收藏设密码，卡片只显示标题与来源，正文需输入密码才能看。
- **打印成 PDF**：带排版打开系统打印窗口，选「Microsoft Print to PDF」即可存文件。
- **导出 / 导入 Markdown**：加密的收藏也能导出为加密 Markdown；面板顶部「导入」可把文件读回来，导入时不需要密码。
- **整理**：置顶、重命名、拖动排序、删除。

## 安装

需要先装好 DeepSeek Harness 桌面版，并至少启动过一次。

### Windows 一键安装

1. 下载或克隆本仓库到任意位置。
2. 双击 `install.cmd`（或在 PowerShell 里执行 `.\install.ps1`）。
3. 重启 DeepSeek Harness，左侧边栏就会出现「对话收藏夹」。

脚本会把本目录链接进 DSH 的插件目录，并登记到当前 profile（默认 `desktop`）。重复运行即更新。

指定别的 profile：`.\install.ps1 -Profile work`
卸载：`.\install.ps1 -Uninstall`

### macOS / Linux

```bash
chmod +x install.sh
./install.sh          # 默认 profile：desktop
```

### 手动安装

在 DeepSeek Harness 的「插件」页面选择本目录安装，然后重启应用。

## 说明

- 收藏保存在本地浏览器的 `localStorage`，不上传，也不写进会话记录；清站点数据会丢失。
- 密码在本机派生密钥（PBKDF2-SHA256 + AES-GCM），忘记密码无法找回。
- 插件只做界面渲染，不改动宿主安装目录；卸载后残留的收藏数据仍在本地。

## 许可证

MIT
