# Grand Brawl Arena（海贼大乱斗）

Three.js 网页 3D 乱斗游戏，向 PS2《One Piece Grand Battle》的玩法和画面风格靠拢。**所有角色、场地都是原创**，不使用任何《海贼王》版权角色、名称或素材。无需安装依赖（Three.js r180 在 `vendor/`）。

- 仓库：https://github.com/ziyang0621/grand-brawl-arena ，当前工作分支 `touch-controls`（其他分支：`grand-battle-style`）
- 历史试玩链接（Claude Artifact，未核对与本地 v123 是否一致）：https://claude.ai/artifact/9EdGnDu6DsdakPJZVRUuQK
- **接手先读 [HANDOFF.md](HANDOFF.md)**，包含本地启动、回归步骤和未验证项。[PROGRESS.md](PROGRESS.md) 顶部是当前版本索引，后面保留历史日志。

## 运行与测试

```sh
npm start          # 本地服务器，默认 http://127.0.0.1:4173/three-preview.html （端口用 PORT=4180 修改）
npm test           # node --test tests/*.test.js ，最近验证见 HANDOFF.md
```

Node.js 20+。`serve.js` 只公开**白名单**内的文件：新增 `.js` 模块必须加进 `serve.js` 的白名单，否则浏览器会 404。
调试：URL 加 `?debug=1` 会暴露 `window.__brawl`（world、keys、`run(seconds,fps,render)`、`action(code)`、camera、renderer），截图脚本靠它驱动游戏。触屏设备或 `?touch=1` 显示虚拟按键。

### Tripo 角色（默认外观）

启动服务器后打开 `http://127.0.0.1:4173/three-preview.html`，全部六个角色默认使用 Tripo 蒙皮模型（红帆、铁拳、蓝潮、火哨、灶火、云雀）；加 `?tripo=0` 或点顶部按钮切回原有 Blender 模型。六个角色都有受伤/生气/脸红等表情贴花、强化发光和头顶漫画符号。独立动作检视：`http://127.0.0.1:4173/glb-study.html?m=tripo-pirate`，支持朝向切换、暂停和逐段拖动动作。

本轮修正模型正面校准、转身轴心、手腕绑定的真实刀剑、双骨 IK 步态和按移动距离播放动画。原始 GLB、导出动画 GLB、可编辑 Blender 文件及重建脚本均随仓库保存。重建命令和修改注意事项见 `tools/blender/README.md`，详细根因见 `PROGRESS.md` 的 Tripo 历史记录。已完成模型数据检查与 Blender 离线画面检查；网页实玩、手机及双端联机视觉效果仍需人工验收。

每个角色的 J（连击）和 U（重击）是不同招式：红帆 U 弓步突刺，铁拳 U 上勾拳，灶火 U 旋风腿（整个模型旋转一圈），蓝潮 U 盾剑重砸、移动+J 盾冲。红帆的外套由脚本把贴图里的蓝色转成红色。其余角色由 `tools/blender/animate_tripo_char.py <角色>` 生成，配置在 `tools/blender/tripo_specs.py`。

注意：`serve.js` 将 `/models/tripo-pirate.glb` 映射到实际的 `models/tripo-pirate-animated.glb`。若使用纯静态托管，需要配置同样的映射或同步修改游戏和检视页的资源 URL；仅推送 GitHub 不会自动发布网页。

## 玩法概览

- 选人 / 选场画面 → VS 演出 → 三局两胜（每局 99 秒），有 ROUND / FIGHT / K.O.、必杀切入、K.O. 慢镜头。
- **6 个角色**：红帆（海盗剑士）、蓝潮（港口守卫）、铁拳（水手拳师）、火哨（炮手狙击）、灶火（踢技厨师）、云雀（气象航海士）。招式、防御姿势（每人不同的 guard）、脸型和发型各不相同。
- **3 个场地**（布局、地形、机关都不同）：风车港（弹跳网、炮击、巨浪）、沙之王都（流沙、落石、沙暴）、冬樱雪岛（冰面、滚地雪球、雪崩）。另有隐藏的 `classic` 场地供测试。危险物出现前都有预警（红圈、发射器、屏幕边缘提示）。
- **模式**：单挑（对战斗 AI 或静止练习）、三命模式、**四人乱斗**（你 + 3 CPU）、**2v2 组队**（你 + CPU 队友 vs 2 CPU）、**满气练习模式**、跳台练习、**2 人 P2P 联机**（PeerJS 房间码，房主为权威端）。四人乱斗与 2v2 只支持单机。
- **可破坏布景**（桅杆 / 石柱 / 冰柱）、木桶 / 木箱 / 宝箱（不同掉落池）、道具：炸弹、毒瓶、病毒瓶、冰冻瓶、肉、啤酒、**战意水晶**（金色水晶，攻击 +35% 持续 10 秒；每个角色自己的武器发光，不再只是木刀）。毒 / 病毒 / 冰冻瓶落地会形成各自的地面效果（见 `arena-clouds.js`）。
- AI 会用高台和梯子（`climbTo` / `routeDeck`）、争抢道具、躲避红圈、使用必杀。

### 悬赏闯关（单人）

选好 1P 后点「悬赏闯关」出航。也可直接打开 `three-preview.html?tripo=1&v=122&tour=1`。重新启动旧的本地服务以加载新增模块。

1. 风车港单挑，利用对手的停顿练习连招。
2. 沙漠争夺加速补给，黏着炸弹和支援哨更常见。
3. 30 秒砸桶抢宝。靠近按 J 或点「攻」，木桶加 100 万，金箱加 300 万。也可用必杀一次打碎多个箱子。
4. 雪岛 2v2，玩家与 CPU 组队。靠近队友后可用合体奥义。
5. 港口首领战，对手每局 120 血，先拿两局胜利即可通关。

通过每一关后在本机浏览器存档。用同一浏览器、同一地址和同一角色继续，失败可以重试。通关会给所选角色加上徽章，点「领取悬赏令」可保存带本次战绩的 PNG。

### 操作

选人或对战时按 **H** 或点「全部按键」，可切换键盘、触屏、手柄和战斗手册。按 H、Esc 或点 × 关闭。查看时单机暂停，联机对战继续。

**终极奥义** 需要 3 格气。按住 R 再按 L，触屏按住「防」再点「技」，手柄用 L1 + R2 或 LB + RT。在选人页点「满气练习模式」，开场就能直接试招。

浏览器识别标准映射手柄后，按一个键激活。摇杆或十字键选人、选场和移动，Options / Menu 开始对战，战斗中按下查看按键表。接入一只手柄控制本机玩家，震动取决于浏览器和设备支持。

| 键盘 | 触屏 | 作用 |
| --- | --- | --- |
| WASD / 方向键 | 左下摇杆（先轻点再按住 = 奔跑） | 移动；双击方向键奔跑 |
| 空格 | 跳 | 二段跳（第二跳是空中蹬一下并带冲击环，没有空翻） |
| J | 攻击 | 三段连击；移动 + J 为角色专属移动技 |
| J J U / J U J | 攻攻重 / 攻重攻 | 原地起手，接角色专属终结技或回身横扫 |
| 空中 J J U | 空中攻攻重 | 起跳后尽早按第一下，空中追击砸地 |
| 奔跑中 U / 原地按住 U | 奔跑点重 / 按住重 | 疾冲攻击 / 蓄满后松开破防 |
| T | 长按朝向后松开 | 挑衅，手柄按 R3 |
| U / W+U | 重击 / 上挑 | 上挑后可跳起空中追击，第三下空中攻击砸地 |
| I | 抓 | 抓人 / 举箱，J 前投、U 高投，被抓连按 J/U/I 挣脱 |
| K | 道具 | 使用道具 |
| L / Shift+L / R+L | 技 | 一 / 二 / 三级必杀（先蓄力，地面圈显示范围，可被打断） |
| R（按住） | 防 | 只挡正面近战，侧后方正常受伤；U 重击可破防 |
| Shift | 闪 | 闪避 |
| 按住 R 再按 Shift | 按住防再点闪 | 消耗一格气，觉醒 8 秒，与残血自动觉醒共用每回合一次的机会 |
| 2v2 出现提示时按 L | 技 | 靠近队友并站稳，各花两格气发动合体奥义，蓄力时可被打断 |
| 落地前按方向 + 空格 | — | 被击飞时受身翻滚 |
| Q | 朝向辅助 | 近身自动朝向开 / 关 |

### 满气练习模式与战场互动

选好角色和地图，点「满气练习模式」或按 P（手柄 △ / Y），也可以直接打开 `three-preview.html?tripo=1&v=123&practice=items`。单人练习时对手静止，开场有三格气。必杀冷却结束自动回满，即使打空也能再试。点「重新开局」复位双方和道具，返回选人页会恢复原来的对战模式。

- 向左吃辣肉，自动喷火冲刺 2.5 秒，用方向键转向。向下捡弹簧靴，10 秒内跳得更高，落地震开对手。两者都保留手中的道具。
- 右边的红眼箱会反击开箱人。走近按 I 举起，再按 J 扔向对手。普通对战里也会从随机补箱和空投中出现。
- 在选人页指定炊事班、炮兵队、护卫队或随机搭档。拿到支援哨后按 K 呼叫。练习开场自带支援哨。
- 三张地图的前沿和两侧有分段护栏。把对手击飞撞向同一段，第一次撞裂，第二次撞断，之后就能从缺口把对手打出场。

## 代码结构

| 文件 | 职责 |
| --- | --- |
| `arena-core.js` | **独立、确定性的战斗模拟**（固定步长 `STEP=1/120`）：世界 / 角色状态、伤害、必杀、道具、机关、AI（`due()` 带抖动的计时器、`aiTarget`）、回合流程、四人乱斗与队伍。不依赖 DOM / Three.js，测试直接跑它 |
| `arena-roster.js` | 角色数据 `CHARACTERS`、场地数据 `STAGES`（平台、梯子、地形区、箱子、布景、机关）——模拟与渲染共用 |
| `arena.js` | 渲染循环、输入、HUD、选人、特效（effects 列表）、预警、镜头；`animateFighter` 负责所有角色动画 |
| `arena-models.js` | 每个角色的模型（`BUILDERS`）：躯干、带**膝 / 肘关节**的四肢（`leg.userData.knee`、`arm.userData.elbow`）、手和握持物；`STATURE` 与 `silhouette` 层负责角色整体身材差异；状态特效、头像渲染 |
| `arena-tailoring.js` | 连续蒙皮四肢、躯干/裙装曲面与贴体衣片；用程序生成的低分辨率纹理和 toon 渐变表现布料、皮革、金属、木头与肤色；冻结姿势的残影几何；`syncCostume` 在动画结束后同步骨骼 |
| `arena-audio.js` | Web Audio 音效、选人音乐和原创战斗曲《满帆出击》（`full-sail.mp3`，64 秒循环，见 `tools/render-tide.mjs`），加载失败时使用场地合成音乐；`arena.js` 的 `eventSound()` 把模拟事件映射到音效 |
| `arena-glb.js` + `tools/blender/` + `models/*.glb` | Blender 脚本生成的六个蒙皮动画角色（16 个动作 + 表情形态键）；加载、卡通材质、蒙皮描边、动作播放和表情插值。默认使用，可在右上角切回程序化模型 |
| `arena-crew.js` | 场外背景船员（水手点炮、岛民扔雪球）的模型与动作，只做画面表现，不影响模拟 |
| `arena-posing.js` | 游戏与检视页共用的待战/战斗姿势：蓄力/命中/收招、腰肩发力、肘膝弯曲、持枪/盾牌方向；只改渲染骨骼，不写战斗状态 |
| `character-study.html` | 本机人物检视页：正侧背面、表情/脸部贴图；普攻/移动攻击/重击的三个动作阶段，以及格挡/举起/必杀姿势 |
| `arena-face.js` | 头部与脸：雕刻头形、Canvas 画的表情贴图（只在状态变化时重画）、一缕缕头发、每人眼型 / 眉 / 鼻 / 标志 |
| `arena-guards.js` | 每个角色独有的防御造型 |
| `arena-stage.js` | 场地的三维布景构建 |
| `arena-pieces.js` | 可破坏布景的几何与倒塌 |
| `arena-clouds.js` | 毒 / 病毒 / 冰冻地面效果 |
| `arena-gfx.js` | 卡通着色（三阶渐变、随色相偏移的阴影、边缘光）、墨线描边 `ink()`、特效精灵 |
| `arena-touch.js` | 触屏虚拟按键 |
| `arena-session.js` | 联机输入有效期与再战规则 |
| `arena.css` | 界面样式 |
| `three-preview.html` | 入口页；`arena.js?v=N`、`arena.css?v=N` 的版本号在改动后必须手动加一，避免浏览器缓存（当前 `arena.js?v=110`） |
| `arena-tripo.js` | Tripo 独立校准：模型前向、根节点偏移、步幅和强化刀材质；表情贴片；头转向对手与头发/衣摆摆动着色器；游戏与检视页共用 |
| `arena-monsters.js` | 场地怪物（触手、沙虫、雪怪拳头）的模型与动作，只做渲染 |

### 默认 Tripo 角色的修改入口

- 在 `glb-study.html?m=tripo-pirate` 检查原动作，在满气练习中复核实战。先检查 `arena.js` 的 `driveGlb()` 选片段、`arena-tripo.js` 的待机和转头、`arena-portrait.js` 的脸部、`arena-arms.js` 的装备。游戏加载后叠加的效果在 Blender 中不可见。
- 调整动作源文件前先看 [Blender 说明](tools/blender/README.md)。红帆与其他五人使用不同导出脚本，共用 `tools/blender/tripo_combat.py`。导出会覆盖生成文件，保留手动编辑的副本。完整和轻量模型都要验证。
- 运行 `node --test tests/tripo-model.test.js tests/tripo-roster.test.js`。重做头像时使用 `node tools/render-portraits.mjs 4192`，端口与当前服务保持一致。

### 早期程序化角色的修改入口

以下说明适用于 `character-study.html` 里的程序化角色。

- 目标是 PS2 时代的低多边形动漫格斗人物：大而清楚的角色剪影、分层服饰、少量手绘式明暗与硬朗轮廓。模型由 Three.js 几何和运行时生成的纹理构成，不依赖外部角色模型或贴图，也不使用原作角色素材。
- 场景层级为 `root → body → silhouette`。游戏位置、碰撞与动作倾斜作用于 `root/body`；`silhouette` 统一缩放头、衣服、蒙皮骨骼、武器、盾和状态效果。各人比例在 `arena-models.js` 的 `STATURE` 设置为 `[x, y, z]`。不要单独拉伸头、手臂或武器，否则关节和握持会分离。修改后同步检查头顶标签与 `renderPortraits()` 的头像取景。
- 角色部件由 `BUILDERS[角色ID]` 组合。改造/新增角色时复用 `torso()`、`limbs()`、`headGroup()` 与服装几何；将 `CHARACTERS` 中现有的原创角色数据作为配色/身材输入。肩肘和膝盖分别是分组关节；手持武器挂在肘下的 `weaponMount`。
- `articulateWaist()` 会把躯干、头、衣服和手臂放到骨盆以上的 `upper` 组，腿仍留在骨盆层。`arena-posing.js` 负责腰肩和关节姿势；`arena.js` 完成每帧姿势后调用 `syncSurface()`，令衣袖/裤腿蒙皮跟随骨骼。若改变父子层级，要检查绑定矩阵、装备方向和 `syncSurface()` 时机。
- `arena-tailoring.js` 的 `profileGeometry()` 用截面环生成连续曲面，支持封口、UV 和蒙皮权重；`tailoredTorso()`、`clothPanel()`、`skirtGeometry()`、`bladeGeometry()` 分别用于躯干、裁片、裙装和刀刃。`costumeMaterial(color, kind)` 按 kind 共享程序纹理/材质；增加材质类型时更新 `paintedMap()`，避免给每个网格另建高分辨率贴图或无必要的绘制调用。
- 面部画布、发帽与发束集中在 `arena-face.js`；眼、眉、鼻、嘴随表情状态更新。脸部编辑需用人物检视页核对正面和四分之三角度、默认/出招/大喊表情，并确认游戏第一帧的脸没有缺失。
- 先读 `PROGRESS.md` 顶部的最新版本记录与已知限制，再浏览 `tests/face-surface.test.js`、`tests/tailoring.test.js`、`tests/posing.test.js` 和 `tests/roster.test.js`。检视页是 `character-study.html`，可比较六人正侧背面、待战、各攻击阶段、格挡、举起、手/鞋近景；游戏入口是 `three-preview.html`。每次加模块也要更新 `serve.js` 白名单和 HTML 资源版本号。

## 开发约定（其他 AI / 开发者请先看）

1. 规则写在 `arena-core.js`，不要写进渲染循环；改战斗规则要同时改 / 加 `tests/` 里的测试。
2. 模拟必须确定性（联机靠房主权威 + 快照）：新增角色字段要考虑快照同步和 `nextRound` 重置（曾因 `nextRound` 丢掉 `team` 导致第二回合 CPU 站着不动，已有回归测试）。
3. 改程序化角色骨架（`limbs()`、`weaponMount()`）后，攻击 / 必杀 / 防御姿势都要目检：`arena-posing.js` 设置肩肘/膝关节，`animateFighter` 完成状态动画后调用 `syncSurface` 同步蒙皮；不要把出招时的肘膝统一归零。
4. 程序化角色动画包含走路 / 奔跑的膝肘弯曲、空中分相姿势（起跳拉伸 → 上升抬膝 → 最高点蜷身展臂 → 下落备战）、二段跳蹬空、落地屈膝，都在 `animateFighter` 中，用指数平滑（`m.air`）避免突变。
5. 平衡测试（`tests/balance.test.js`）：6 角色单挑胜率约 41–61%，乱斗约 19–32%；改数值后要重跑。
6. 用 `?debug=1` 和仓库内的 `tools/shoot.mjs` 做 Chrome 截图验证。参数见 [HANDOFF.md](HANDOFF.md)。
7. 不要用真实《海贼王》角色 / 素材；风格参考可以，角色必须原创。

## 已知问题与待办

- 六名 Tripo 角色的握持、步态和衣摆仍需连续实机目检。
- 强化武器期间所有角色的近战距离统一加长到 3.25，对拳套 / 火枪等可能不合适，可按角色调整。
- 手机端性能未实测；联机仍只有 1v1。断线重连见 v124，尚未在两台实体设备上测过；房主刷新页面仍会丢失对局。
- 抓投衔接和受击方向需要在移动中复核，尤其是举人转身和撞墙落地。
- 尚未合并到主分支，`touch-controls` 领先 `origin/main`（GitHub 上 main 仍是旧版本）。
