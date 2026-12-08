---
name: ag-boot-switcher
description: 切换 Antigravity 启动动画的模板、角色与场景。当用户说"换启动动画""换角色""切换人物""查看当前启动配置"时触发。也可以直接输入 /ag-boot-switcher。
---

# AG Boot 启动动画切换

这个插件控制 Antigravity 启动时的动画。动画本身由加载页补丁提供，这里只负责切换配置。

## 可调项

- 模板：`t1` 星辉序曲 / `t2` 失重 / `t3` 双剑开刃 / `t4` 夜风 / `t5` 星门 / `t6` 裂隙 / `t7` 虹膜 / `t8` 弹幕 / `t9` 桌宠 / `t10` 请选择你的哈基米 / `t11` 接入核验
- 角色：`b1_jiki` 极其猫 / `b2_hao` 豪猫 / `b3_neon` 哈基氖 / `b4_bday` 生日 / `b5_work` 工位摸鱼 / `b6_yukata` 夏日祭 / `o1_white`~`o13_katana` 原有十三套
- 场景：`sc1_steps` / `sc2_roof` / `sc3_rain` / `sc4_moon`（t4 与 t11 终幕生效）

## 怎么执行

优先调用 MCP 工具：

- `ag_boot_status()` 查看当前配置
- `ag_boot_list()` 列出全部可选项
- `ag_boot_switch(tpl, char, scene)` 切换，参数可省略
- `ag_boot_open_panel()` 打开可视化切换面板

如果没有 MCP 工具，运行脚本：

```bash
node "<插件目录>/agy-plugin/scripts/switch.cjs" --tpl t5 --char b2_hao
```

查看当前：`node <上面的脚本路径> --status`

## 规则

- 切换只对**下次启动**生效，告诉用户重启 Antigravity。
- 不要修改 `loadingOverlay.js` 的其它部分，只替换 `const __agBootQuery = {...};`。
- 用户没指定模板时，只改他指定的那一项，其余保持原值。
- 角色一律使用成人比例素材，不要生成萝莉形象。
