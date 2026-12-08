# Antigravity 启动动画插件

把前面做的 11 套模板 + 20 套角色 + 4 张场景，装成 **Antigravity 真正的内置启动动画**——
不是外挂启动器，而是替换加载阶段的过渡层：先播动画，真实界面在门后/光里就位，动画结束覆盖层自动移除。

原理参考 `haoranyuan73-cell/antigravity-boot-animation`，实现换成纯 HTML/CSS/canvas，没有 mp4。

---

## 重要：先看清风险

1. 安装会修改 Antigravity 的加载页文件。安装器会先备份，卸载/还原都是逐字节恢复，已在副本上演练通过。
2. **执行安装/卸载前必须彻底退出 Antigravity**（Windows 按 `Ctrl+Q` 确认后台进程也退了）。
3. Antigravity 更新后补丁会被覆盖，重新执行一次安装命令即可。
4. **这个目录不能移动或删除**——补丁里写的是这里文件的绝对路径。

---

## 一、先预览（不改动任何东西）

```bash
node install.cjs --preview
```

按 `plugin.config.json` 的配置打开浏览器预览。也可以临时指定：

```bash
node install.cjs --preview --tpl t5 --char b2_hao
node install.cjs --preview --tpl t4 --scene sc2_roof
node install.cjs --preview --tpl t8
```

预览模式和真实插件走的是同一个覆盖层，只是把"主界面已就绪"直接当成 true。

---

## 二、安装

先改 `plugin.config.json`：

```json
{
  "tpl": "t5",
  "char": "b2_hao",
  "scene": ""
}
```

字段：

| 字段 | 说明 |
|---|---|
| `tpl` | `t1` ~ `t11`，见 `index.html` |
| `char` | `assets/outfits/` 里的角色代号，如 `b1_jiki`、`o5_armor`。T4 场景版不用填 |
| `scene` | `assets/scenes/` 里的场景代号，如 `sc2_roof`。只有 T4 用 |

然后：

```bash
# 确认已彻底退出 Antigravity
node install.cjs --status      # 看看识别到哪种安装结构
node install.cjs               # 安装
```

也可以一次性指定，不写配置文件：

```bash
node install.cjs --tpl t7 --char b3_neon
node install.cjs --tpl t4 --scene sc2_roof
```

安装器会自动识别两种安装结构：

- **asar 版**：改 `resources/app.asar` 里的 `dist/loadingOverlay.js`
- **解包版**（这台机器就是）：直接改 `resources/app/dist/loadingOverlay.js`

两种情况都会生成 `.bak-before-ag-boot-plugin` 备份。

中途装了别的版本再重装，会先剥掉旧补丁再写新的，不会叠加。

---

## 三、AGY Market 插件（已安装）

**正确位置**：`~/.gemini/config/plugins/ag-boot-switcher/plugin.json`

AGY Market 的插件不是 VS Code 扩展格式。它是 `~/.gemini/config/plugins/` 下的目录，
每个插件一个 `plugin.json`（`name` / `displayName` / `description` / `version` / `logo`）。
从 `~/.gemini/antigrative-dashboard/plugin.json` 和 `usage-monitor` 的目录结构推出来的。

已装好的内容：

```
~/.gemini/config/plugins/ag-boot-switcher/
  plugin.json          # 清单
  assets/logo.svg      # 四芒星图标
  scripts/switcher.vsix  # 备用 VSIX
```

**重启 Antigravity** 后会出现在 `AGY Market → 插件` 列表，名字是「AG Boot · Gemini 猫娘启动动画」。

这个 AGY 插件负责**在列表里可见 + 提供 suggestedPrompts**；实际切换动作还是走
命令面板的 VSIX 扩展（`Ctrl+Shift+P → AG Boot: 切换启动动画`）或全局快捷键 `Ctrl+Alt+Shift+B`。

> 备注：之前试过把 VSIX 塞进 `~/.antigravity-ide/extensions/`，那不是这个列表用的目录，
> 所以没显示。那个副本留着也无妨，但真正的注册以 AGY 目录为准。

## 四、VSIX 扩展（备用，已安装）

`workbuddy.antigravity-boot-switcher` 已经装进 Antigravity 的扩展目录
（`~/.antigravity-ide/extensions/workbuddy.antigravity-boot-switcher-1.0.0`），
重启后会出现在 **AGY Market → 插件** 列表里。

它提供三个命令（命令面板 `Ctrl+Shift+P`）：

| 命令 | 作用 |
|---|---|
| `AG Boot: 切换启动动画` | 打开可视化面板，缩略图选模板 / 角色 / 场景 |
| `AG Boot: 下一个角色` | 一键切到下一个角色 |
| `AG Boot: 查看当前配置` | 状态栏提示当前配置 |

状态栏右侧也有一个 **$(sparkles) AG Boot** 按钮，点一下直接打开面板。

选完点「应用」，扩展会同时写 `plugin.config.json` 和加载页补丁里的 `__agBootQuery`，下次启动生效。
VSIX 源文件在 `plugin-extension/antigravity-boot-switcher-1.0.0.vsix`，可以拿去别的机器装：

```
Ctrl+Shift+P → Extensions: Install from VSIX... → 选这个 .vsix
```

注意：扩展只负责**切换配置**，启动动画本身还是靠 `install.cjs` 打的加载页补丁。换机器要先装补丁再装扩展。

## 五、在 Antigravity 里直接切换（全局快捷键）

面板是 **Antigravity 的子窗口**（`parent: win`），不再 `alwaysOnTop`，也不会全局置顶：
切到别的 App 时它会跟着 Antigravity 一起退到后台，关掉主窗口时它也会一起关。
快捷键也改成绑在主窗口 `webContents` 上的 `before-input-event`——**只有 Antigravity 处于焦点时**
`Ctrl+Alt+Shift+B` 才生效，不再劫持系统全局快捷键。

面板里每个小卡片都是**实时播放的 iframe 预览**，不是静态图：

- 「模板」页：11 张卡分别播 T1~T11 各自的动画
- 「角色」页：19 张卡分别用 T1 播各自的角色
- 「场景」页：4 张卡用 T4 播各自场景

切换标签时旧 iframe 会被销毁，不会一直占资源。



已经内置了一个切换面板，**不用再敲命令**。

1. 在 Antigravity 里按 **`Ctrl+Alt+Shift+B`**（Mac 是 `Cmd+Alt+Shift+B`）
2. 用顶部标签切到「模板」/「角色」/「场景」，点选想要的
3. 点右下角「应用」，面板会自己关掉
4. **下次启动** Antigravity 就是新的配置

面板数据是随插件一起装的，包含 11 套模板、19 套角色、4 张场景。
选完会同时写入 `plugin.config.json` 和补丁里的 `__agBootQuery`，两边保持一致。

注意：

- 这个面板是主进程补丁注册的全局快捷键，**不出现在扩展列表里**
- 切换只对下次启动生效，当前这次启动的动画不会变
- 如果快捷键没反应，先确认 Antigravity 已经**完全重启过**（补丁是在窗口创建时注册的）
- 如果某个应用把快捷键占了，在 `install.cjs` 里搜 `CommandOrControl+Alt+Shift+B` 改掉再重装

## 六、启动时标题栏发白

如果启动时窗口顶部一条是白的，那是**原生标题栏**——透明覆盖层只盖住了内容区。
已试过三层办法：

1. `win.setBackgroundColor('#070a12')` + `win.setTitleBarOverlay(...)` —— 对内容区有效，系统按钮区无效
2. 覆盖层向上延伸 `y: -barH, height: ch + barH` —— 盖住了标题栏背景，但右上角那块白底是
   **DWM 画在子视图之上**的，还是露出来
3. 启动期间 `win.setWindowButtonVisibility(false)`，动画结束再恢复；同时在覆盖层右上角
   自绘一组深色按钮（— □ ×，点 × 可跳过动画）

**必须完全重启 Antigravity** 才会生效。如果第 3 步在这个 Electron 版本上仍是 no-op，
白块会还在——那就只能改 App 创建窗口时的 `titleBarStyle`，属于更深一层的补丁，得单独做。

## 七、卸载 / 还原

```bash
node install.cjs --uninstall   # 剥掉补丁，保留备份
node install.cjs --restore     # 从备份强制还原
node install.cjs --status      # 查看状态
```

`--uninstall` 和 `--restore` 的区别：前者只删我们注入的那段代码，后者把整个文件覆盖回备份。
如果文件被改坏了，用 `--restore`。

---

## 八、覆盖层是怎么对接的

`boot-overlay.html` 是加载在透明 WebContentsView 里的页面，它做三件事：

1. 用 iframe 加载选定的模板，带上 `plugin=1&once=1`
2. 暴露 `window.__agHubReady()` —— 真实界面加载完成时，主进程补丁会调用它
3. 收到模板播放完成的 `postMessage` 后，**等主界面也 ready**，才把 `document.title` 改成 `__AG_BOOT_SKIP__`

主进程补丁监听到这个 title 就把覆盖层移除。如果 20 秒还没好，兜底放行；界面没加载出来就回退到原版加载动画。

模板侧的插件模式（`boot.js` 里的 `?plugin=1`）：

- 不显示底部控制条、不循环
- 播完 `postMessage({type:'ag-boot-done'})` 给覆盖层
- T5/T6/T7/T9/T10 里的模拟界面会自动隐形——星门/窗口露出的就是**真实应用**，不是假 UI

---

## 九、关于"在插件面板加按钮"

AGY Market 的插件详情页是 Antigravity 自己渲染的，`plugin.json` **没有自定义按钮字段**
（官方只有 Skills / MCP / 子 Agent / Rules / Hooks 五类组件）。所以没法在
「启用 / 卸载 / 本地」那一栏塞一个我们自己的按钮。

已经加进去的是两类**原生能力**，重启后会出现在这个插件的能力列表里：

- **Skill** `/ag-boot-switcher`：在对话里说"换角色""切换启动动画"会自动触发，也能手动输入
- **MCP Server** `ag-boot`：提供四个工具
  - `ag_boot_status()` 查看当前配置
  - `ag_boot_list()` 列出全部模板/角色/场景
  - `ag_boot_switch(tpl, char, scene)` 直接切换
  - `ag_boot_open_panel()` 打开可视化面板

另外两个入口照旧可用：状态栏 **✦ AG Boot** 按钮、`Ctrl+Alt+Shift+B` 全局快捷键。

文件位置：

```
~/.gemini/config/plugins/ag-boot-switcher/
  plugin.json
  assets/logo.svg
  skills/ag-boot/SKILL.md
  mcp_config.json
  scripts/mcp-server.cjs
  scripts/switch.cjs
  scripts/switcher.vsix
```

## 八、选哪套

| 模板 | 适合 |
|---|---|
| T1 星辉序曲 | 线稿→上色，最经典 |
| T2 失重 | 尘埃反向，叙事感强 |
| T3 双剑开刃 | 快节奏、冲击力强 |
| T4 夜风 | 整幅水彩夜景，质感最接近参考插画 |
| T5 星门 | 胸口开圆门，最贴原仓库设计 |
| T6 裂隙 | 竖缝劈开 |
| T7 虹膜 | 八叶快门 |
| T8 弹幕 | B站 味儿最重 |
| T9 桌宠 | 极其猫从任务栏冒出来 |
| T10 请选择你的哈基米 | 造型选择卡 |
| T11 接入核验 | 银灰档案 + 准星核验 + 大字揭幕，最有"登录"感 |

用 `?char=b1_jiki` 这类参数换角色，20 套都能喂给 T1/T2/T3。
完整清单在 `outfits.html`。
