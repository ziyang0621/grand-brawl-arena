# 接手说明（给其他 AI / 开发者）

最后更新：2026-11-17 · 分支 `touch-controls` · 测试 323 项全过

这份文件只写**现在的状态**和**接手要知道的事**。历史开发日志在 `PROGRESS.md`（875 行，按时间追加，越往下越新），模块表和操作说明在 `README.md`，Blender 重建流程在 `tools/blender/README.md`。三者有冲突时，以本文件和 `git log` 为准。

---

## 1. 这是什么

Three.js 网页 3D 乱斗游戏，玩法和画面向 PS2《One Piece Grand Battle》靠拢。**角色、场地、名字全部原创**，不能用《海贼王》的角色、名称、Logo 或素材。

- 6 个角色：红帆 `swordsman`、铁拳 `brawler`、蓝潮 `guardian`、火哨 `gunner`、灶火 `cook`、云雀 `stormcaller`
- 3 个场地：风车港 `port`、沙之王都 `desert`、冬樱雪岛 `snow`（另有隐藏的 `classic` 供测试）
- 模式：单挑（对 CPU 或练习）、三命、四人乱斗、2v2、2 人 P2P 联机（PeerJS，房主权威）
- 无依赖，Three.js r180 在 `vendor/`

## 2. 运行、测试、验证

```sh
npm start                 # http://127.0.0.1:4173/three-preview.html（PORT=8123 npm start 可改端口）
npm test                  # Node 23：PATH=/opt/homebrew/opt/node@23/bin:$PATH，或 ~/.nvm/versions/node/v23.6.0/bin/node
```

- `serve.js` 只公开白名单文件：**新增 `.js` 模块必须加进白名单**，否则 404。它还把 `/models/tripo-pirate.glb` 映射到 `models/tripo-pirate-animated.glb`。
- 改了 `arena.js` / `arena.css` 后，把 `three-preview.html` 里的 `arena.js?v=N` 加一（当前 **v112**，`arena.css?v=38`）。
- URL 加 `?debug` 会暴露 `window.__brawl`（`world`、`models`、`camera`、`renderer`、`selection`、`startMatch()`、`run(秒,fps,是否渲染)`）。
- 截图：`node tools/shoot.mjs <url> <输出前缀> <宽> <高> <steps.json>`，用无头 Chrome（swiftshader）。steps 是 `[{eval:"..."},{shot:"name",at:"返回[x,y,w,h]的js",scale:2}]`。先 `window.requestAnimationFrame=()=>0` 停掉页面循环，再用 `__brawl.run()` 推进。软件渲染很慢，CSS 动画需要冻结才能截到。在 Claude Code 沙箱里运行它需要关闭沙箱。
- 只能看静态截图，**看不到连续动作**。凡是"动起来好不好看"的问题，都要请用户在浏览器里确认。

## 3. 代码地图（最常改的文件）

| 文件 | 内容 |
| --- | --- |
| `arena-core.js` | 无 DOM 的确定性模拟，`STEP=1/120`。战斗、道具、机关、怪物、补给、场地变化、AI（`ai(w,p,q)`）、必杀演出时序（`stepCinema`、`CINEMA_TIME`、`breakStage`） |
| `arena-roster.js` | `CHARACTERS`、`STAGES`（平台、梯子、地形、箱子、怪物、场地变化时间表） |
| `arena.js` | 渲染循环、输入、HUD、镜头、特效；`driveGlb()` 按战斗状态选动画片段和表情；`runCinema()` 是必杀演出 |
| `arena-glb.js` | GLB 加载、卡通材质、蒙皮描边；`play/set/pose` 三种播放方式（`pose` 是演出用的硬切换） |
| `arena-tripo.js` | Tripo 角色的校准表 `TRIPO_CHARS`、表情贴片、**头转向对手 `lookAt`/`releaseLook`、头发衣摆摆动 `attachSway`/`updateSway`、眼睛窗口着色器** |
| `arena-monsters.js` | 海怪触手、沙虫、雪怪拳头（只负责渲染） |
| `arena-crew.js` | 场边观众、炮手、扔雪球的人（只负责渲染） |
| `arena-stage.js` | 场地布景 |
| `tools/blender/` | 角色烘焙脚本。`animate_tripo_char.py`（五个角色）、`animate_tripo_pirate.py`（红帆）、`tripo_specs.py`（每个角色的参数）、`tripo_sway.py`（头发/衣摆权重）、`animate_tripo_crowd.py`（观众） |
| `tests/` | Node 原生测试，跑 `arena-core.js` |

## 4. 最近完成的工作（按时间倒序）

1. **通缉令风格选人 / VS / 结算界面 + 登场与胜利动作及漫画台词气泡**（本地已提交，未推送）
   - `arena-roster.js`：为 6 名角色增加原创称号 `epithet`、悬赏金 `bounty`（以原创金币单位 `G` 计价，不使用任何版权专有名词）、双条登场台词 `introLines` 与胜利台词 `winLines`，导出纯函数 `formatBounty` 与确定性选词 `fighterLine`（镜像局 1P/2P 台词自动错开，联机两端一致）。
   - `three-preview.html` + `arena.css` + `arena.js`：选人面板改为 6 列竖版羊皮纸通缉令卡片（图钉、称号、`1P`–`4P` 角标、悬赏金）与海图场地卡，1280×720 下无需滚动即可完整显示；VS 演出改为按双方角色代表色斜切的双悬赏令对撞；赛后结算改为通缉令结案单，带动态盖章（`悬赏达成！` / `头号通缉！`）与胜者赏金上涨标签（`+15M UP!`）。
   - 登场与胜利演出（纯渲染层，不改 `arena-core.js` 模拟）：`arena-tripo.js` 新增 `ceremonyPose()`，开场 `intro` 各角色播放专属热身亮相动作并错峰弹出 3D 投射的漫画台词气泡（`#bubbles`）；回合 K.O. 后镜头先定格受击者再推近胜者，胜者摆专属庆祝姿势、转头看向镜头并弹出金色胜利台词气泡；一局定胜负模式（乱斗/三命）新增 1.65s 赛场庆祝留白再弹出结算单。`slowMotion` 与 `focusOn` 改为按帧 `dt` 推进。
2. **减少拥挤**（`8cc3c30`）
   - CPU 把对手打倒后退开 1.2–2.2 秒，去开箱、捡道具或绕开（`ai()` 里的 `breatherUntil`、`sawKnock`）。
   - 每个场地地面箱子从 2 个加到 4 个；箱子重生 9.5–13 秒；空投补给首次 30 秒，之后每 30–45 秒。
   - 镜头最小距离 16.5 → 19.5。
   - 实测：两人贴身时间比例 港口 0.50→0.14、沙漠 0.35→0.21、雪岛 0.33→0.17。开箱数增加了，但实际捡到道具的次数没有明显增加。
2. **头发衣摆只对加速度反应**（`d2e6aac`）：跟随点按锚点的平滑速度做阻尼，匀速跑动时头发不再整团拖在脑后。摆幅上限：头发 0.16、衣摆 0.26；红帆头发系数 0.45。
3. **修复头像陀螺一样转**（`ba85cf2`）：`lookAt` 在动画播放之后旋转头和脖子骨骼。有的片段不会每帧重写这两根骨骼，角度就会累加。现在每帧在 `g.update(dt)` 之前调用 `releaseLook(g)` 还原；`cineClip` 里也会先还原。
4. **头转向对手、表情渐变、头发衣摆摆动**（`85e8a7f`）
   - Blender 烘焙时由 `tripo_sway.py` 写入顶点属性 `_HAIR`/`_CLOTH`（导出要加 `export_attributes=True`，three.js 读成 `_hair`/`_cloth`）。预览权重：`blender -b --python tools/blender/sway_preview.py -- <id> <out.png>`。
   - 渲染端在顶点着色器里用弹簧跟随点推动顶点：头骨带头发，`Root` 带衣摆。每个角色有自己的材质和描边壳材质。
   - 头转动范围：偏航 ±0.85、俯仰 ±0.3；攻击时减弱，受击、倒地、演出时关闭。
   - 眼睛"看人"是对眼睛周围的贴图做 UV 平移（瞳孔是画在贴图上的），**位移只有千分之几，基本看不出来**，可以删掉。
   - 表情贴片按权重淡入淡出。
5. **大招专属动画和场地破坏**（`1354fb6` 及之前）：六个角色都有 Blender 烘焙的 `ult` 片段；三级必杀会破坏场地（港口甲板裂开变成水洞、沙漠塌陷成流沙），12 秒后恢复。
6. **必杀演出**：全屏立绘卡、场景压暗加聚光、慢动作、冲击帧。演出只影响画面（`world.cinema`），不改变模拟结果。
7. **场地重做**：开放边缘可以打出场外、场地按时间变化（破洞、流沙扩大、冰裂）、场地怪物、观众扔补给箱、场地道具（锚、沙瓶、滚雪球）。
8. **角色差异化**：每个角色有自己的 J、U、抓取和地形交互；火哨、云雀的 U 是远程；红帆 U 是红色鲨鳍地面斩；灶火 U 是旋风腿。

## 5. 未推送 / 未验证的东西

- 远程 `origin/touch-controls` 停在 `d2e6aac`，本地多 `8cc3c30`（减少拥挤）和本文件。**推送前要问用户**，用户说"推送到远程"才推。远程用 SSH：`git@github.com:ziyang0621/grand-brawl-arena.git`。
- `main` 分支是很旧的版本，`touch-controls` 从没合并回去。
- **从来没有在真机上测过**：手机触控、手机性能、两台设备联机。
- 只看过静态截图、没看过连续画面的：头发/衣摆摆动的观感、表情渐变、衣摆效果（海盗和拳师几乎没有衣摆权重）。
- 后排观众和角色差不多大，用户可能仍然觉得画面满。

## 6. 规矩和容易踩的坑

- **规则写在 `arena-core.js`**，改规则要同时改或补 `tests/`。模拟必须是确定性的：随机数用 `rnd(w)`，不要用 `Math.random()`（箱子重生时间这类历史代码例外）。新加的角色字段要考虑联机快照和 `nextRound` 重置。
- 测试里 `createWorld()` 默认用 `classic` 场地，很多测试假定 `w.crates[0]` 在 (-6,3)。箱子重生测试要求 9 秒后还没重生、18 秒后已经重生。
- 动画片段：`driveGlb` 每帧选片段，演出用 `glb.pose()` 硬切换；`driveGlb` 会跳过正在演出的角色。两边都在设片段时会互相打架。
- 转头必须"先还原再旋转"（见第 4 节第 3 条）。以后再往骨骼上叠加程序化旋转，也要照这个模式做。
- 改材质时，描边材质是所有角色共用的，所以带每个角色独立 uniform 的材质必须 clone。`customProgramCacheKey` 不能在闭包里引用自己（曾经造成无限递归）。
- Blender 5.2.2 在 `/Applications/Blender.app`。Homebrew 是 Intel 版，在这台 arm64 机器上用不了。Tripo CLI 用于生成、减面和绑骨。
- 在 Python heredoc 里拼 shell 变量容易出错（曾经把 6 个角色都截成了红帆），参数最好直接写进 JSON 文件。
- `.claude/` 目录不要提交。
- 和用户的协作方式：用户用中文交流，回复也用中文。流程是：实现 → 跑测试 → 截图验证 → 更新文档 → 本地提交 → 等用户说"推送到远程"再推。不能替用户输入任何密码或令牌。

## 7. 可以做的下一步（用户还没选）

- 手感：按方向的受击反应、连段取消和连击数、完美防御 / 闪避反击
- 角色个性：低血量觉醒模式、红帆外套补齐衣摆摆动权重
- 内容：剧情 / 悬赏闯关模式、2v2 合体技、接入 `models/tripo-treasure-chest/` 3D 宝箱
- 画面：缩小或后移观众、把锚和火药桶移到场地边上、提亮云雀权杖材质
- 真机测试手机和联机（如果要给朋友玩，这一项应该先做）
