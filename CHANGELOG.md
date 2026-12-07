## Unreleased

- 🇨🇳 支持从思源原生斜杠菜单搜索并插入自定义提示块；类型可选择显示，其他原生命令保留。
- 🇨🇳 新增「插入常用提示块」命令，复用思源快捷键设置，默认不绑定；保留原文、选区及原生撤销重做。
- 🇨🇳 兼容旧类型配置，常用目标按稳定 ID 保存；处理多窗口设置读取及停用时原生入口恢复。
- 🇺🇸 Add native slash entries for custom callouts with per-type visibility, preserving other commands.
- 🇺🇸 Add one configurable favorite-callout command with no default hotkey, native insertion and undo/redo.
- 🇺🇸 Keep old type settings and stable target IDs; reload saved settings across windows and restore owned native visibility overrides on unload.

## v0.3.7 2026-11-11

- 🇨🇳 修复本插件无法接管独立设置窗口中的集市 README 的 callout 外观的问题
- 🇺🇸 Fix the issue where this plugin cannot take over the callout appearance of the Bazaar README in the standalone settings window

## v0.3.6 2026-10-26

- 🇨🇳 限制数据库与表格的富文本单元格中触发类型菜单，以适配思源笔记对提示块在富文本单元格中的使用限制
- 🇨🇳 修复集市README中相邻callout连在一起的问题
- 🇺🇸 Restrict trigger-type menus in rich-text cells of databases and tables to accommodate SiYuan Notes' usage restrictions on callout blocks in rich-text cells
- 🇺🇸 Fix the issue in the marketplace README where adjacent callouts are stuck together

## v0.3.5 2026-10-04

- 🇨🇳 本插件接管集市 README 中的 callout 外观（颜色、图标、标题与正文间距），不显示折叠按钮，也不提供类型菜单或标题编辑
- 🇨🇳 修复新插入的 callout 里，内层 callout 没有被增强的问题
- 🇨🇳 更正README.md，明确关闭插件后，自定义类型的 callout 会变成无 ICON 的「自定义样式」，而不是 NOTE 样式
- 🇺🇸 The plugin now takes over the callout appearance in the marketplace README (color, icon, spacing between title and body), does not show the collapse button, and does not provide a type menu or title editing
- 🇺🇸 Fix the issue where inner callouts were not enhanced in newly inserted callouts
- 🇺🇸 Correct README.md to clarify that after the plugin is disabled, callouts of custom types will become "custom styles" without an ICON, rather than the NOTE style

## v0.3.4 2026-09-29

- 🇨🇳 Callout 标题编辑改为思源原生行为：支持行级元素，Enter / Tab 离开标题，行级格式、粘贴与撤销由思源处理
- 🇨🇳 标题字号与 icon 大小改为相对编辑器字号的倍率，编辑器缩放时一起变化
- 🇺🇸 Change the Callout title editing to Siyuan's native behavior: support inline elements, leave the title with Enter / Tab, and let Siyuan handle inline formatting, pasting, and undo.
- 🇺🇸 Title font size and icon size are now scales of the editor font size, so they follow editor font scaling

## v0.3.3 2026-09-01

- 🇨🇳 优化本插件在手机端的设置窗口
- 🇨🇳 修复手机端不显示折叠/展开按钮的问题
- 🇺🇸 Optimize the plugin's settings window on mobile devices
- 🇺🇸 Fix the issue where the collapse/expand button does not appear on mobile devices

## v0.3.2 2026-07-31

- 🇨🇳 修复折叠动画：折叠过程中延迟写入 `fold="1"`，避免思源折叠样式导致正文非首块先消失/上移再收起
- 🇨🇳 修复快速连点折叠/展开：按动画目标态切换，并用 syncEpoch 避免被中断的旧事务覆盖最终状态
- 🇨🇳 折叠状态改用思源原生同款 `setAttrs` 事务，避免外层 callout 整块更新覆盖动画中的内层 callout；持久化时规范化嵌套动画临时状态
- 🇨🇳 加强动画异常、插件禁用及热重载时的清理，避免残留固定高度或临时 class
- 🇺🇸 Fixed the collapse animation: delayed writing `fold="1"` during the collapsing process to prevent SiYuan's collapse styles from causing non-first blocks in the body to disappear/move up before being fully collapsed.
- 🇺🇸 Fix rapid fold/unfold clicks by toggling the in-flight logical target and guarding persistence with syncEpoch
- 🇺🇸 Persist fold state with SiYuan-style `setAttrs` transactions and normalize nested in-flight animation state to prevent ancestor updates from overwriting nested callouts
- 🇺🇸 Enhanced cleanup during animation anomalies, plugin disabling, and hot-reloading to prevent residual fixed heights or temporary classes.

## v0.3.1 2026-07-24

- 🇨🇳 优化callout icon跟随思源笔记图标切换的逻辑
- 🇨🇳 修改README.md中的图片路径
- 🇨🇳 修复鼠标悬浮自定义callout icon时的异常判别问题
- 🇨🇳 修复自定义样式的callout icon注入dom所引起的编辑器污染问题
- 🇺🇸 Optimized the logic for callout icons to follow SiYuan's icon switching behavior
- 🇺🇸 Modified image paths in README.md
- 🇺🇸 Fixed the abnormal discrimination issue when hovering over custom callout icons
- 🇺🇸 Fixed the editor pollution issue caused by injecting custom-styled callout icons into the DOM

## v0.3.0 2026-07-21

- 🇨🇳 适配思源笔记v3.7.0之后的界面语言 `lang` 值变更，当前版本最低支持思源笔记版本为 v3.7.0
- 🇨🇳 修复暗黑模式下callout标题区域存在异常色块的问题
- 🇨🇳 优化对第三方图标包的加载机制
- 🇨🇳 优化图标描边显示，并支持彩色图标原样显示
- 🇨🇳 调整 `preview.png` 大小，以满足集市要求
- 🇺🇸 Adapted to the interface language `lang` value changes after SiYuan v3.7.0; the current minimum supported SiYuan version is now v3.7.0
- 🇺🇸 Fixed the issue of abnormal color blocks in the callout title area under dark mode
- 🇺🇸 Optimized the loading mechanism for third-party icon packs
- 🇺🇸 Optimized icon stroke rendering and added support for displaying color icons as-is
- 🇺🇸 Adjusted `preview.png` size to meet marketplace requirements

## v0.2.9 2026-06-29

- 🇨🇳 增加开启/关闭callout正文区域最大高度限制的功能，超出最大高度则滚动显示
- 🇨🇳 callout标题支持多行显示，并确保callout icon、折叠/展开按钮始终与callout标题首行文字垂直居中对齐；
- 🇨🇳 优化callout标题区域拖动鼠标选择文字的操作
- 🇨🇳 更新`README.md`、`TESTITEM.md`、`preview.png`
- 🇺🇸 Add functionality to enable/disable the maximum height limit for the callout body area; content exceeding the maximum height will be displayed with scrolling.
- 🇺🇸 Support multi-line display for callout titles, and ensure that the callout icon and collapse/expand buttons remain vertically centered with the first line of the callout title text
- 🇺🇸 Optimize the operation of dragging the mouse to select text in the callout title area
- 🇺🇸 Update `README.md`, `TESTITEM.md`, and `preview.png`

## v0.2.8 2026-06-24

- 🇨🇳 修复光标在callout内部列表块中的跳转问题
- 🇨🇳 修复补全/类型菜单中使用方向键跳转菜单项会导致光标消失的问题
- 🇨🇳 修复标题保存的 undo 数据 / HTML 快照包含编辑态临时属性的问题
- 🇨🇳 修复callout块位于垂直布局+水平布局超级块嵌套结构下的宽度显示问题
- 🇨🇳 修复类型菜单中DEBUGLOG输出的潜在问题
- 🇨🇳 修复补全/类型菜单最大高度偏小的问题
- 🇨🇳 优化快速多次点击场景的性能
- 🇺🇸 Fixed cursor jump issue in list blocks inside callout
- 🇺🇸 Fixed cursor disappearing issue when navigating menu items with arrow keys in completion/type menu
- 🇺🇸 Fixed issue where undo data / HTML snapshot for heading saves contained temporary editing attributes
- 🇺🇸 Fixed display width issue for callout blocks nested in super block structure with vertical + horizontal layout
- 🇺🇸 Fixed potential issue with DEBUGLOG output in type menu
- 🇺🇸 Fixed issue where the maximum height of completion/type menu was too small
- 🇺🇸 Optimized performance for rapid repeated click scenarios

## v0.2.7 2026-06-15

- 🇨🇳 修复补全/类型菜单在思源笔记浮窗中存在的鼠标点击导致退出浮窗的问题
- 🇨🇳 修复折叠/展开按钮的可点击区域不随该按钮位置的变化而变化的问题
- 🇨🇳 调整callout样式编辑弹窗的icon选择界面为上方固定、下方滚动的结构
- 🇨🇳 优化icon选择界面的筛选，滤除一些由其他插件引入的、不适合用于callout的icon
- 🇨🇳 优化外观预设的逻辑，使得外观预设为Default时的样式修改可撤回
- 🇨🇳 适配Asri、Savor主题，包括补全/类型菜单样式优化、icon边框去除、按钮样式等
- 🇨🇳 优化设置界面的部分提示文本
- 🇨🇳 更新`TESTITEM.md`
- 🇺🇸 Fix the issue where clicking the mouse on the completion/type menu in a SiYuan note floating window would cause the floating window to exit
- 🇺🇸 Fix the issue where the clickable area of the collapse/expand button does not move with the button position
- 🇺🇸 Adjust the icon selection interface in the callout style editing popup to a structure with a fixed top area and a scrollable bottom area
- 🇺🇸 Optimize filtering in the icon selection interface to filter out icons introduced by other plugins that are unsuitable for use in callouts
- 🇺🇸 Improve the appearance preset logic so that style changes made when the appearance preset is set to "Default" can be reverted
- 🇺🇸 Add compatibility for the Asri and Savor themes, including improvements to the completion/type menu style, removal of icon borders, button styles, etc.
- 🇺🇸 Improve some prompt text in the settings interface
- 🇺🇸 Update `TESTITEM.md`

## v0.2.6 2026-06-11

- 🇨🇳 取消卸载插件时调用 `removeData()` 清理 `petal` 数据，避免由于配置文件删除导致相关匹配/清理能力失效
- 🇨🇳 优化补全/类型菜单的样式，并在类型菜单中，为当前 callout 所属类型的设置项文本后添加勾号
- 🇨🇳 优化callout标题区域icon的清晰度，并取消其显示区域的圆角，避免icon边边角角不显示；
- 🇨🇳 优化代码逻辑，包括统一默认样式的函数定义、统一`index.ts`与`callout_fold.ts`关于编辑区/设置预览折叠行为的函数定义、避免`resolveCalloutLayoutLength`把0当成无效值等
- 🇨🇳 优化设置窗口中的部分文本描述
- 🇨🇳 更新`TESTITEM.md`
- 🇺🇸 Cancel calling `removeData()` to clean `petal` data when uninstalling the plugin, to prevent the related matching/cleaning capabilities from failing due to the deletion of configuration files
- 🇺🇸 Optimize the style of the completion/type menu, and add a checkmark after the setting item text for the current callout's type in the type menu
- 🇺🇸 Improve the clarity of the icon in the callout title area, and remove the border-radius of its display area to prevent the corners of the icon from being cut off
- 🇺🇸 Optimize code logic, including unifying the function definitions for default styles, unifying the function definitions for folding behavior in the editing area/settings preview between `index.ts` and `callout_fold.ts`, and preventing `resolveCalloutLayoutLength` from treating 0 as an invalid value
- 🇺🇸 Improve some text descriptions in the settings window
- 🇺🇸 Update `TESTITEM.md`

## v0.2.5 2026-06-06

- 🇨🇳 更改`.gitignore`，将`build`文件夹、`pnpm-lock.yaml`和`pnpm-workspace.yaml`纳入Git
- 🇨🇳 修复`src/index.ts` 缺少 `uninstall()` 方法的问题
- 🇨🇳 修复`src/index.ts` 的 `onunload()`未移除 `onload()` 中为发布服务添加的 `document.body.classList `类名 `callout-enhance-publish-service`的问题
- 🇨🇳 更新`README_zh_CN.md`，改正文字错误
- 🇺🇸 Update `.gitignore` to include the `build` folder, `pnpm-lock.yaml`, and `pnpm-workspace.yaml` in Git
- 🇺🇸 Fix the missing `uninstall()` method in `src/index.ts`
- 🇺🇸 Fix the issue in `src/index.ts` where `onunload()` does not remove the `document.body.classList` class name `callout-enhance-publish-service` added for the publishing service in `onload()`
- 🇺🇸 Update `README_zh_CN.md` to correct text errors

## v0.2.4 2026-06-04

- 🇨🇳 优化”清理历史数据“功能，允许创建数据快照以便于回退至清理前的状态
- 🇨🇳 清理期间锁定”callout类型“设置页面的所有功能，避免冲突
- 🇨🇳 适配思源笔记发布服务，实现发布页callout与编辑器callout外观一致，并禁用类型菜单、标题编辑、折叠/展开按钮
- 🇨🇳 更新`README.md`、`TESTITEM.md`、`plugin.json`
- 🇺🇸 Optimize the "Clean Up Historical Data" feature, allowing the creation of data snapshots to enable rollback to the state before cleanup
- 🇺🇸 Lock all functions of the "Callout Types" settings page during cleanup to avoid conflicts
- 🇺🇸 Adapt to the SiYuan Note publishing service, ensuring published callouts have the same appearance as editor callouts, while disabling the type menu, title editing, and collapse/expand buttons
- 🇺🇸 Update `README.md`, `TESTITEM.md`, `plugin.json`

## v0.2.3 2026-06-03

- 🇨🇳 实现对删除callout条目、重命名callout条目label所产生的`data-subtype`遗留的清理，并支持清理过程中断
- 🇨🇳 完成i18n，并优化设置窗口的UI与文字描述
- 🇨🇳 实现schema迁移，便于后续版本迭代
- 🇨🇳 抽出resolver/CRUO层
- 🇨🇳 合并`index.scss`、`callout_tipe.ts`等中对样式的冗余定义，减少重复样式定义
- 🇨🇳 更新`README.md`与`TESTITEM.md`
- 🇨🇳 修复无法根据自定义后的callout样式导出PDF/HTML的问题
- 🇨🇳 修复Left accent width>0会导致导出pdf文件中的callout异常显示上下边界的问题
- 🇨🇳 修复重启软件后的callout icon丢失问题
- 🇨🇳 修复设置窗口圆角问题，去除了设置窗口底部隐藏起来的按钮栏
- 🇺🇸 Implement cleanup of leftover `data-subtype` caused by deleting callout entries or renaming callout labels, with support for interrupting the cleanup process
- 🇺🇸 Complete i18n, and optimize settings window UI and text descriptions
- 🇺🇸 Implement schema migration to facilitate future version iterations
- 🇺🇸 Extract resolver/CRUO layer
- 🇺🇸 Merge redundant style definitions in `index.scss`, `callout-tipe.ts`, etc., to reduce duplicate style definitions
- 🇺🇸 Update `README.md` and `TESTITEM.md`
- 🇺🇸 Fix issue where PDF/HTML export fails to respect custom callout styles
- 🇺🇸 Fix issue where left accent width > 0 causes abnormal top/bottom borders in exported PDF callouts
- 🇺🇸 Fix callout icon loss after software restart
- 🇺🇸 Fix settings window corner radius issue, and remove hidden button bar at the bottom of the settings window

## v0.2.2 2026-05-28

- 🇨🇳 增加插件设置；实现对整体外观自定义、callout类型条目的增加、删除、禁用、排序和样式编辑的设置
- 🇨🇳 简化折叠/展开的debug日志
- 🇨🇳 导出的图片/PDF/HTML中隐藏折叠/展开按钮
- 🇨🇳 增加测试清单`TESTITME.md`
- 🇨🇳 参考Obsidian callout配色进行修改
- 🇨🇳 补全菜单&类型菜单支持数字/中文搜索；优化补全菜单&类型菜单的初次显示与滚动体验
- 🇨🇳 优化细节
- 🇺🇸 Add plugin settings; implement customization of overall appearance, and settings for adding, deleting, disabling, sorting, and style editing of callout type entries
- 🇺🇸 Simplify the debug logs for collapsing/expanding
- 🇺🇸 Hide collapse/expand buttons in exported images/PDF/HTML
- 🇺🇸 Add test checklist `TESTITME.md`
- 🇺🇸 Modify by referencing Obsidian callout color scheme
- 🇺🇸 Support numeric/Chinese search in completion menu & type menu; optimize the initial display and scrolling experience of the completion menu & type menu
- 🇺🇸 Optimize details

## v0.2.1 2026-05-17

- 🇨🇳 修复callout标题区域能通过快捷键等方式唤出工具栏的问题
- 🇨🇳 优化callout标题区域的 `Ctrl+A` 操作，限制只能全选对应标题文字
- 🇨🇳 区分折叠/展开状态下的callout标题区域 `Enter` 行为，现在折叠状态下的callout的标题区域 `Enter` 行为改为在callout块下面新增块
- 🇨🇳 优化callout正文区域的 `Enter` 逻辑，将callout正文为空且仅一个空行时的 `Enter` 由模拟 `Backspace` 转为模拟原生callout的 `Enter`
- 🇨🇳 去除Asri主题中强制显示callout标题区域英文字母为大写形式的限制
- 🇨🇳 更换icon.png
- 🇨🇳 优化折叠/展开动画过程
- 🇺🇸 Fix the issue where the callout title area can invoke the toolbar via keyboard shortcuts or other methods
- 🇺🇸 Optimize the `Ctrl+A` operation in the callout title area to restrict it to only selecting the corresponding title text fully
- 🇺🇸 Differentiate the `Enter` key behavior in the callout title area between collapsed and expanded states. Currently, the `Enter` key behavior in the callout title area when collapsed is changed to create a new block below the callout block
- 🇺🇸 Optimize the `Enter` key logic in the callout body area, changing the `Enter` behavior when the callout body is empty with only one blank line from simulating `Backspace` to simulating native callout Enter
- 🇺🇸 Remove the restriction in the Asri theme that forces English letters in the callout title area to display in uppercase
- 🇺🇸 Replace icon.png
- 🇺🇸 Optimize the collapse/expand animation process

## v0.2.0 2026-05-15

- 🇨🇳 重构插件代码，拆分`index.ts`实现程序的模块化，并通过core、features、utils文件夹分别保存不同类型程序文件
- 🇨🇳 统一日志管理，由`index.ts`统一日志输出的开关
- 🇨🇳 优化代码逻辑
- 🇺🇸 Refactor the plugin code, split `index.ts` to achieve modularization, and use core, features, and utils folders to store different types of program files respectively
- 🇺🇸 Unify log management, with`index.ts` controlling the switch for unified log output
- 🇺🇸 Optimize code logic

## v0.1.2 2026-05-14

- 🇨🇳 放宽callout块的最大长度限制，避免超过限制后便不显示剩余内容
- 🇨🇳 放宽`waitForNativeEmptyCalloutHandling`时间限制
- 🇨🇳 优化callout标题的短时保存&撤回机制
- 🇨🇳 修复callout正文为空时，向标题粘贴文本会导致正文区域内容块消失的问题
- 🇨🇳 增加callout标题的输入清洗与内容规范化。确保callout标题区域粘贴/输入的都是纯文本，并对标题文字做到去除NBSP、去除零宽字符、折叠多余空白、去除首尾空白
- 🇺🇸 Relax the maximum length limit of callout blocks to prevent remaining content from being hidden after exceeding the limit
- 🇺🇸 Relax the time limit for `waitForNativeEmptyCalloutHandling`
- 🇺🇸 Optimize the short-term saving & undo mechanism for callout titles
- 🇺🇸 Fix the issue where pasting text into the title causes content blocks in the body area to disappear when the callout body is empty
- 🇺🇸 Add input sanitization and content normalization to ensure only plain text is entered in the callout title area
- 🇺🇸 Add input sanitization and content normalization for callout titles. Ensure that only plain text is pasted/entered into the callout title area, and apply the following to the title text: remove NBSP (non-breaking spaces), remove zero-width characters, collapse excess whitespace, and trim leading/trailing whitespace

## v0.1.1 2026-05-13

- 🇨🇳 优化代码逻辑，排除了一些潜在问题
- 🇨🇳 更改补全菜单的唤起逻辑：引述块首行的开头处输入`[`或`【`唤起补全菜单，不再判断引述块是否为空
- 🇺🇸 Optimize code logic and eliminate some potential issues
- 🇺🇸 Change the trigger logic of the completion menu: when typing `[` or `【` at the beginning of the first line of a quote block, the completion menu will be triggered, without checking whether the quote block is empty.

## v0.1.0 2026-05-13

- 🇨🇳 将[代码片段](https://github.com/QMike0/Siyuan-ObsidianType-Callout)转换成本插件
- 🇨🇳 优化callout标题文字修改的保存机制
- 🇨🇳 优化callout标题处回车所插入块的撤回机制
- 🇨🇳 优化补全菜单&类型菜单的操作，支持方向键切换菜单项
- 🇨🇳 在代码片段的基础上进行代码逻辑优化与潜在问题排除
- 🇺🇸 Convert the [code snippet](https://github.com/QMike0/Siyuan-ObsidianType-Callout) into this plugin
- 🇺🇸 Optimize the saving mechanism for modifying callout title text
- 🇺🇸 Optimize the undo mechanism for blocks inserted when pressing Enter in the callout title
- 🇺🇸 Improve the operation of the completion menu & type menu, adding support for navigating menu items with arrow keys
- 🇺🇸 Refine the code logic and eliminate potential issues based on the code snippet

