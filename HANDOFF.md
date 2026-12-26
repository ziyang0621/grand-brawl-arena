# 接手说明（给其他 AI / 开发者）

## 从这里开始 · v127 · 2026-12-24

**工作目录是 `~/grand-brawl-arena`。** 请留意 `~/Documents/New project 2` 下的同名副本。先在 Home 目录确认工作树和版本。

```sh
cd ~/grand-brawl-arena
git status -sb
git log -1 --oneline
node --test tests/full-practice.test.js
```

v115–124 已于 2026-12-23 合成一个提交，推送到 `origin/touch-controls`。v125、v126 和 v127 在此之后完成，是否已提交以 git 为准。用 `git log -1` 和 `git status -sb` 核对本地与远端。提交时排除 `.DS_Store`、`.claude/` 和临时截图。`main` 仍是很旧的版本。

### 启动和复验

1. 在本机打开 [选人页](http://127.0.0.1:4192/three-preview.html?tripo=1&v=123)。服务未运行时在项目目录执行 `PORT=4192 npm start`。直接运行 `npm start` 使用 4173。端口变化会影响浏览器里的航线存档。回环地址仅供本机使用。
2. 开启三命模式，选角色和地图，点击「满气练习模式」或按 P。也可用 [原练习链接](http://127.0.0.1:4192/three-preview.html?tripo=1&v=122&practice=items) 检查兼容性。查询参数 `v` 不会切换源码版本，实际入口由 `three-preview.html` 加载。
3. 确认左侧三格气、右侧静止对手。按住 R 再按 L 应能直接打出三级奥义。移动到远处打空一次，观察冷却结束后气槽回满。重新开局应复位双方和道具。回到角色选择后再开始普通对战，应恢复之前选择的三命模式，开局一格气。
4. 运行 `npm test` 做全量回归。v123 已在 Chrome 检查上述入口、重开和退出，并用 844×390 触屏模拟检查旧链接与「防」+「技」提示。六人三图共 18 种开场命中组合由 Node 模拟测试覆盖。实体设备和跨设备联机仍待验收。

### 修改满气练习前先看

- `three-preview.html` 的 `#itemPractice`、选人页 P、手柄 △ / Y 和 `?practice=items` 调用同一入口。保留旧 ID 和 URL，普通静止练习仍独立存在。
- `arena.js` 的 `itemPractice` 暂存进入前的训练、三命和组队设置。`reset()` 重建世界后调用 `prepareFullPractice()`，`showSelect()` 先清空暂存再恢复。检查 `roundLabel`、`powerHint` 和触屏技能提示是否一致。
- `arena-core.js` 的 `prepareFullPractice()` 布置两个角色、支援哨、辣肉、弹簧靴和红眼箱。`step()` 仅为满气单人练习中的存活玩家补气，保留技能冷却和觉醒次数限制。回归用例在 [tests/full-practice.test.js](tests/full-practice.test.js)。

[开发进度](PROGRESS.md) 汇总各版本。[操作说明](README.md) 供试玩和查键。[模型重建](tools/blender/README.md) 记录导出流程。[路线图](PS2_ROADMAP.md) 以 v114 为基线，判断功能是否完成时优先看当前代码和下方更新记录。

## v115–127 更新记录（新到旧）

### v127 跑步、受击方向、奥义镜头、抓取投掷

**对局改动只有投掷和抓取。** 跑步、受击方向和镜头只影响画面，受击方向的计算在 90 场同种子对局里与旧版结果一致。

- **投掷**。按下 J 或 U 后先做动作，约 0.36–0.42 秒才放手，全程约 0.6 秒（`fighter.throwing`，时间在 arena-roster.js 各角色 grab 的 release / recover / stop）。出手期间投掷者不能走动和转身，被抓的人不能再挣脱，投掷者被别人打中则中断并放人。伤害和速度没变。被抛出的人落地前不能再被抓（`fighter.flung`），否则狂按抓取能在空中无限连抓。被普通攻击挑飞的人仍可以抓。一次抓取只抓一个人。
- **抓取动作**。六人各有自己的举人姿势和两种投法，片段 `hold`、`hold_walk`、`throw_fwd`、`throw_high`、`held`、`flung` 写在 tools/blender/tripo_throws.py。放手在第 10 帧。被抓者的位置由 arena-throws.js 的 heldPlace 决定，模拟和画面共用。转体、跳跃这类整个身体的动作在 poseHolder / poseVictim 里。throwClock 让 20 Hz 快照和 K.O. 慢动作下的动作不倒退。
- **跑步**。arena-gait.js 的 groundGait 决定播放 `run_start`、`run`、`brake`（14 帧）或 `turn_skid`，片段来自 tripo_gait.py。起跑帧数按实际移动距离推进，脚不滑。顶着站立的对手跑时改用直立的走路动作，否则前倾的头会埋进对方身体（arena.js 的 facesBody）。联机访客靠 `p.running` 判断是否松手，不能只看快照间隔。
- **受击方向**。arena-core.js 在命中时记录 `flinch`、`flinchN`、`flinchX`、`flinchZ`，arena-flinch.js 选片段：头后仰、弯腰、向左或向右转、背后挨打、破防踉跄、格挡震动。片段来自 tripo_flinch.py。有这些片段的模型不再整个身体倾斜和压扁。
- **奥义镜头**。arena-cine.js 为每个角色排好镜头表，按双方位置挑选不被布景、平台和旁人挡住的机位，镜头始终在观众一侧。多人混战里挡在镜头前的人会暂时隐藏，runCinema 用 cineOff 在换镜头和结束时恢复。只影响三级奥义，二级和合体奥义不变。新增会挡镜头的东西时，要在 cineBlocks 里登记。
- **模型**。六个角色都重新导出。glb_share.py 把相同的动画数据合并成一份，所以加了 17 个片段，文件大小与 v126 基本相同。它必须是导出后的最后一步，排在 tripo_throws.slim 之后。蓝潮大衣下摆的权重做了平滑（tripo_specs.py 的 soften_at），跑步和倒地时不再撕裂。
- **残影**。冻结残影时用的是上一次渲染的旧矩阵，残影会跑到人物前面，这是旧问题。现在位置准确，并在人物离开原位后才显示。
- **验证**。npm test 513 项通过，新增 tests/gait、flinch、cine、throws 四个文件。独立复查提出 20 个问题，逐个复核后全部修掉。约 320 场随机输入对局没有异常。`tools/net-check.mjs` 双窗口真实联机 13 项通过。Chrome 逐帧看过六人的跑、停、连打和两种投掷，奥义镜头看了六人左右两侧。
- **平衡**。5 个种子的同档电脑互打，胜率与 v126 相当：红帆约 49%、蓝潮 40%、铁拳 39%、火哨 61%、灶火 46%、云雀 64%。只会狂按抓取再高投的玩家，对普通电脑胜率约 49%，对困难约 27%。tools/cpu-lab.mjs 新增「只用高抛」打法。
- **已知**。灶火转弯时小腿离甲板很近。火哨向右跑时炮身会挡住一部分脸。个子高的人被抓时，腿会短暂和抓人者重叠。蓝潮和铁拳在矮台前砸地时，对手有约 0.1 秒陷在台子里。竖屏看蓝潮的收尾镜头时，前面会有弹簧网。
- **没有检查**。真机帧率和手感、实体设备跨网络联机、音效听感、减弱动态效果下跑步和投掷的实际画面。

### v126 完整的击倒动作

- **动作**。六个角色各有三个新片段：`down_back`（向后倒，仰面着地，撑手起身）、`down_front`（向前扑倒，俯卧撑起身）、`collapse`（站着被打倒，膝盖先软再趴下）。全部写在 tools/blender/tripo_down.py，两个导出脚本共用。姿势按真实网格的最低点落到地面，头、手、靴子分别校正，所以六种体型都不会插进甲板或悬空。
- **播放**。arena-down.js 的 downPose 按对局状态算出片段、帧数和朝向，不改对局。倒向由击退方向和角色朝向决定；空中按剩余滞空时间推进，着地那一刻正好是第 12 帧；起身由 `knocked` 的剩余时间推进；滞空够长时空翻一圈，减弱动态效果时不翻。改帧数标记时，要同时改 tripo_down.py 和 arena-down.js 的 DOWN。没有这些片段的旧模型沿用原来的 knock / hurt。
- **对局改动**。着地后至少躺 0.55 秒（DOWN_TIME），最后 0.34 秒起身时无敌（RISE_TIME）。以前被挑飞的人落地瞬间就站起来。`fighter.floored` 记录同一次击倒里着地的次数，躺着时可以再被追打或抓取一次，第二次着地后全程打不到。这层保护由 downSafe 判断，旋风腿这类无视受击无敌的多段招式也打不穿。受身翻滚照旧，可以跳过躺地。挣脱抓取和场边自救会带上 `fighter.freed`，双脚落地，不算击倒。
- **终局与三命模式**。step() 在 world.ended 之后仍会调用 settle()，只让空中的人落完，不再改时间、胜负和计分。三命模式等待复活的败者也会继续飞出去落地。以前两种情况都会停在半空。终局时弹簧网不再弹人，落海的赢家会被放回出生点。复活会清掉 fell、spiked 和 juggle，否则新的一条命可能一回来就扣 25 血。抓取打出最后一击时会先松手。
- **弹簧网**。被击倒的人落在网上会恢复控制并短暂无敌。以前会一直弹，直到被人打中。
- **与旧演出的关系**。终结重击把败者打成星星的 skyKO 仍由 arena.js 移动和旋转，downPose 收到 sky 时只保持蜷缩姿势。倒地时不显示头顶的汗滴等符号，它们会挡住躺着的身体。联机断线等待时姿势会停住。
- **验证**。新增 tests/knockdown.test.js 共 26 项，检查躺地时间、起身无敌、追打次数、倒向、三命与终局、平台掉落、联机 20 Hz 快照，以及六个模型逐半帧的高度、手脚连续性和武器位置。npm test 439 项通过，另用随机输入在四张图和各种模式跑了约千场。顺手修了两项偶发失败的旧测试（CPU 恰好防住、恰好撞上停顿帧）。Chrome 逐帧截图检查了六人正面和背后击倒、挑飞、投掷、平台掉落、场边、站立 KO、中毒 KO、挣脱抓取和三命模式。
- **平衡**。每档 720 场对照，改动前后三档互打的胜率相差约 1 个百分点。只用抓取的打法变弱，对简单、普通、困难的胜率从约 63 / 45 / 27% 降到 49 / 30 / 17%，因为倒地后不能再反复抓。

### v125 会防守的电脑、三档难度、受击与无敌的颜色

- **难度**。选人页「电脑难度」在简单、普通、困难间切换，存在 gb-selection 的 level。参数全在 arena-core.js 的 CPU_LEVELS，每个字段的含义写在上方注释里。三档只改行为，不改伤害、血量和速度。悬赏航线第一关固定简单，首领比所选高一档（arena-tour.js 的 legLevel）。world.cpuLevel 是全场档位，fighter.cpuLevel 可单独覆盖，目前只有测试和调参脚本使用。
- **防守**。defend 对每次出招只判定一次（用 fighter.swing 识别），隔几个 tick 才执行，不逐帧读对手的命中时刻。能格挡、少量精防、翻滚躲破防技和抓取、挡住后抢空档还手，连续用同一招会被逐渐看穿（闪避上限 80%，4 秒后忘记）。cpuStruggle 挣脱抓取，cpuTumble 负责受身和场边自救。翻滚前用 clearRoll 避开水洞和流沙。练习和联机不受影响。
- **调参**。`node tools/cpu-lab.mjs [轮数] [种子]` 让三档互打，再让四种固定打法的玩家打每一档，2700 场约半分钟。最近一次：狂按 J 的玩家在简单、普通、困难的胜率约 80 / 72 / 44%，混合打法约 61 / 53 / 28%。三档互打时，普通胜简单 56%，困难胜普通 56%，困难胜简单 65%。
- **颜色**。旧版在无敌时给角色叠暖色自发光，深色衣服会发棕发紫，三级奥义期间全程如此，徒手角色又完全没有提示。现在由 arena-feedback.js 的 bodyCue 给出两个量，arena-portrait.js 着色器使用：受击一次短促白闪（连击只轻闪，停顿时保持），无敌只照亮轮廓。奥义演出中两者都为 0，减弱动态效果时不闪。单局制的最后一击会让 hitStop 永远停在非零值，所以传入 frozen 时要排除 world.ended。
- **验证**。npm test 413 项通过，新增 tests/cpu-levels.test.js 11 项。Chrome 截图检查了受击、闪避、三位角色的三级奥义、KO、选人按钮和 844×390 布局。
- **已知**。六人强弱差距原来就有：同档电脑互打，火哨和云雀约六成胜率，铁拳和蓝潮不到四成。困难档铁拳约 31%，比普通档更低。没有真人试玩过三档手感，仍需实际打几局再调。

### v124 联机断线重连

- **原来的问题**。任何一方掉线，对局立即作废。PeerJS 的信令连接一报错就关房间，即使双方直连正常。用双窗口在 v123 上复现过：访客被踢回单人，房主留在冻结画面。
- **现在的行为**。掉线后双方冻结对局并显示倒计时，座位保留 45 秒。访客自动重拨，重连后停约 1.6 秒再继续，血量、回合、时间不变。访客刷新页面或页面被手机回收，也会自动回到原对局。点退出会通知对方，对方不用等。超时或放弃等待回选人页，房主的房间码仍可用。**房主刷新或关闭页面仍会丢失对局**，因为世界状态只在房主内存里。
- **规则**在 arena-session.js，均为传入时间的纯逻辑：LinkHold（等待、准备、过期）、LinkWatch（8 秒没消息算掉线，自身卡顿过则先宽限）、admitGuest（谁能入座）、readTicket（座位凭证）、retryDelay。
- **接线**在 arena.js：bindHostConnection / guestDropped / guestLeft 是房主侧，dialHost / receiveState / hostLost / resumeSeat 是访客侧。linkTick 每秒用定时器运行，负责 ping、判断掉线、重新登记房间码和过期处理。不要挪进 frame()，后台页面没有动画帧。凭证存在 sessionStorage 的 gb-seat，按标签页隔离。
- 新消息为 ping、bye，hello 增加 resume，welcome 增加 key，state 增加 hold。双方需刷新到同一版本。
- **验证**。npm test 402 项通过，tests/session.test.js 新增 6 项。`node tools/net-check.mjs http://127.0.0.1:4192 [截图前缀]` 用两个无头 Chrome 窗口和真实 PeerJS 实连，13 项通过，需要外网。两个窗口共用软件 GPU，持续绘制会互相拖慢，所以脚本只在截图时绘制。**仍未在两台实体设备、不同网络上测过**。没有配置 TURN 服务器，对称 NAT（部分手机流量、公司网络）下可能一开始就连不上，重连解决不了这种情况。

### v123 满气练习模式

- 在选人页点击「满气练习模式」、按 P 或手柄 △ / Y。旧链接 `three-preview.html?tripo=1&v=123&practice=items` 走同一入口。arena.js 的 itemPractice 暂存原模式，重新开局会再次布置练习场，返回角色选择时恢复原设置。
- arena-core.js 的 prepareFullPractice 设置静止对手、双方距离、练习道具和玩家初始气量。step 在必杀冷却结束后回满玩家气量，只对单人满气练习生效。按住 R 再按 L 可直接测试终极奥义。
- tests/full-practice.test.js 覆盖六人三图开场奥义、打空回气和其他模式隔离。全部 396 项测试通过。Chrome 验证了选人页按钮、P 键、开场奥义、重开及恢复三命模式。

### v122 第四批 1、2、3、4、9

- 在 Home 项目运行 `npm start`。入口 `three-preview.html?tripo=1&v=122`，加 `&practice=items` 进入三格气道具练习。原来的选人、航线存档和 PeerJS 房间流程保留。联机双方要刷新到同一版本。
- **手柄**。arena-session.js 的 readPad 处理标准映射、径向死区、按钮边沿和组合键。arena.js 的 pollPad 每帧读取一只手柄，串接选人、手册、对战、结算。震动为可选能力。按 H 或手柄分享键打开「全部按键」。模拟摇杆通过 serialInput 发送，房主从 action 消息识别蓄力按下、松开和取消。
- **连招**。arena-core.js 的 battleInput / performRoute / routeContact 共用原有 hit 判定。对手受击、浮空和格挡仍由房主模拟。J J U 依次为红帆挑飞、蓝潮破防盾击、铁拳砸地、火哨近身爆破、灶火升龙踢、云雀触电。J U J 回身横扫，奔跑时 U 突击，起跳后尽早点 J J U 把对手砸回地面。原地 U 按满 0.55 秒松开破防，1.5 秒自动释放。方向上 + U、空中 U、举物高投和精准防御反击保持按下出招。arena-touch.js 的 pointercancel 取消蓄力，长按朝向松手挑衅。
- **演出和动作**。arena.js 用 COMIC 和 comicBeat 按奥义时间显示双方分镜、打击节奏和终击，HIT 表示演出中的击打次数，沿用原有命中和结尾伤害。arena-tripo.js 的 windedPose 在动画混合后给 Spine_0 叠加喘气前倾，下一帧 releaseLook 恢复原四元数。arena-portrait.js 加入喘气嘴型。25 血及以下待机喘气，受伤先喊后咬牙。T 或 R3 挑衅可被移动、受击或出招取消，冷却 4 秒。挑衅、胜利和新连招沿用现有 GLB 动作，不需要重新导出模型。
- **破坏**。三个场地的后排建筑与 w.walls 对应。击飞撞后墙两次或三级命中一次会压垮最近的建筑，下一回合复原。arena-stage.js 用 brokenAt 和模拟 tick 推算坍塌进度。背景倒塌不改变后墙碰撞，普通裂痕与碎块仅为视觉反馈。三级奥义可在合适地面留下持续 12 秒的水洞或流沙。动态地形显示与碰撞同步，消失后释放几何体、独立材质和动画回调。
- 新增 tests/arena-commands.test.js 共 26 项，覆盖六人路线、二号位快照、蓄力、反制、三图重置和模拟手柄。tests/ai.test.js 改在 CPU 拾取的那一帧验证背包，避免已投出炸弹造成随机失败。全套 393 项通过。Chrome 测过六人三级演出、切图、手柄菜单与断连、844×390 触屏模拟。截图放在 artifacts/tripo-review/v122。未用实体手柄、真机触屏或跨设备房间验收。

### v121 悬赏航线、战斗曲与终结回放

- 在 Home 项目运行 `npm start`，已有旧服务需要重启，serve.js 新增 arena-tour.js 和 arena-chart.js。选好 1P 后点「悬赏闯关」，也可以打开 `three-preview.html?tripo=1&v=121&tour=1`，按已选角色进入航线。此模式仅限单机。点击出航时解锁音频。
- arena-tour.js 管理五关配置、个人累计统计和存档。arena-core.js 中的 tourLeg 从 0 开始。第一关对手会定时留出空当，第二关补箱缩短到 3–4.5 秒，黏着炸弹和支援哨的抽取权重翻倍。第三关单人限时 30 秒，移除危险、对手和障碍，破箱时直接结算，1.1 秒后空投补充。第四关为本机玩家与 CPU 对战另一组 CPU，按队伍判胜。第五关首领每局 120 血，至少两格初始气，三局两胜。
- arena.js 的 openTour / chartScreen / advanceTour / leaveTour 负责流程。end 事件只结算一次，失败重试保留已得赏金。统计按实际模拟对战时间累加，包含已结算的失败尝试，不计菜单、开场和回合间隔。localStorage 的 gb-voyage-角色ID 保存已过关的进度，通关后写 gb-legend-角色ID 徽章并清除本轮进度。数据按浏览器和来源隔离，换端口不会共享。arena-chart.js 用 Canvas 画航线，结算点「领取悬赏令」再保存 900×1200 PNG，海报不自动上传或存盘。
- tools/render-tide.mjs 新增低音铜管应答、尾段和声和鼓花。按文件顶部命令重新渲染 full-sail.mp3，保持 64 秒。arena-audio.js 加入出航、首领和通关号角，强化菜单与备用配乐。终结回放在有角色最后一条命剩 45 血及以下时，循环复用 10 张本地画面，最后击倒后续录最多 14 张。按「终结回放」慢放，减弱动态效果、训练、奖励关、超时、平局不录制终结片段。
- `npm test` 共 367 项通过，含 tests/arena-tour.test.js 的 9 项。另用六人逐关跑 30 场模拟。桌面与 844×390 横屏模拟通过，浏览器测试加速了部分胜负，实测了近战击倒、回放、砸桶计分、重试、续关、徽章和 PNG 生成。截图见 artifacts/tripo-review/v121。未做实体手机与跨设备联机验证。

### v120 全部按键与终极奥义提示

- 选人页和对战页都能点「全部按键」，H 开关，Esc 关闭。触屏默认显示触屏页。战斗手册保留在第三页，原来的「按键提示」改名为「快捷栏」。
- 操作表由 arena.js 的 moves 和 guidePage 生成，终极奥义单列在 three-preview.html 的 controlHelp 顶部。改动作时同步检查 action、arena-touch.js 和两种输入的说明。三格气且必杀冷却结束时按住防御，画面会同时提示可用的终极奥义和主动觉醒。
- 进入手册清空按键。单机暂停帧更新，联机仍处理输入同步与快照。单机测试可进 `three-preview.html?tripo=1&v=120&practice=items`，开场三格气。按住 R 再按 L 触发三级，重新开局按住 R 再按 Shift 触发觉醒。
- `npm test` 358 项通过。Chrome 验证桌面与 844×390 触屏模拟下的操作表和终极奥义，检查单机暂停、关闭后出招和觉醒。未在真机或跨设备房间验证。

### v119 战场互动与逆转机制

- 打开 `three-preview.html?tripo=1&v=119`。加 `&practice=items` 直接进入道具练习。左边辣肉、下方弹簧靴、右边红眼箱，开场有三格气和支援哨。重新开局可复位，点角色选择退出。入口和模式恢复逻辑在 arena.js。
- arena-core.js 的 manualRush 允许地面受击硬直时解围，先按住 R 再按 Shift，触屏按住防再点闪。消耗一格气，和 35 血或以下的自动觉醒共用 rushUsed，持续 8 秒。倒地、被抓、举物和正在出招时不可手动触发。
- 三张地图的左右和前沿共七段护栏，强撞两次分别开裂、断开，之后能从缺口击出界。world.rails 由模拟维护并随快照传递，arena-stage.js 的 syncRails 负责外观，每回合重置。测试开放边缘时要先破坏对应护栏。
- 普通木箱新增 spicyMeat 和 springBoots，自动使用并保留手持物。喷火转向由 steerFlame 控制，arena-portrait.js 找嘴部顶点，arena.js 更新蒙皮世界坐标并绘制火焰。弹簧靴落地触发冲击。随机位置补箱和空投有 10% 概率出现 mimicChest。直接打开反弹，I 举起再 J 投掷可攻击对手，近距离按角色全高检测。
- 选人时每个席位可选支援哨搭档。联机访客通过 hello 提交 partner，房主校验后创建角色。2v2 仍是单机搭配 CPU。duoPartner 要求同队两人站稳、距离小于 5、高差小于 1.5 且各有两格气，普通 L 触发，蓄力 0.6 秒可被打断。Shift＋L、R＋L 仍为个人技。CPU 不会替真人花气。
- `npm test` 共 358 项通过，含 tests/arena-party.test.js 的 9 项。Chrome 检查道具、撞栏、选搭档、合体与 844×390 横屏触控布局，截图在 artifacts/tripo-review/v119。未测实体手机和跨设备联机。

### v118 场地、动作、招式、镜头与对战界面

- 在 Home 的 grand-brawl-arena 运行 `npm start`，重启旧服务以载入 serve.js 新增的三个模块。打开 `three-preview.html?tripo=1&v=118`。动作图鉴示例为 `glb-study.html?m=tripo-pirate&clip=attack_c`。
- arena-paint.js 用固定种子的 CanvasTexture 绘制木纹、罗盘、雪地、砂岩、王宫和木箱。arena-stage.js 负责放置与回收，画面随机数独立于对局。主场地地板和人物接触阴影只做显示，平台碰撞仍由模拟处理。
- Blender 5.2.2 已重烘六套 .blend 和 12 个 GLB。新动作来自 tools/blender/tripo_combat.py，两个导出脚本共用。driveGlb 用 attackPhase 将命中对齐第 9 帧。J 三段、W＋U 上挑、空中 U 下砸、冲刺松键急停和重受击分别测试。旧模型缺少新动作时保留原路线。arena-core.js 修复了被行尾注释覆盖的上挑和下砸速度设置。tests/juggle.test.js 检查起跳途中按 U 立即转为下降，上挑起手时角色离地。
- arena-strikes.js 用一张顶点色网格画一次攻击，按攻击剩余时间锁定，防止打击停顿重复触发。arena-framing.js 按纵深、起跳速度、举人高度和视野计算距离。普通命中不晃动镜头。结算可手动回放最终 K.O. 后最多 14 张 480×270 画面，减弱动态效果、超时或平局不录。画面仅存于本页内存，不改联机消息或回合时间。
- arena.css 和 three-preview.html 更新血条、计时、状态和道具布局。桌面点左下「按键提示」展开。测试为 `node --test tests/*.test.js` 共 349 项通过。Chrome 检查三图、六人、四人乱斗、触控横屏模拟、终结回放和再战，截图在 artifacts/tripo-review/v118（Git 忽略）。未测实体手机与跨设备联机。

### v117 六人造型、表情图鉴与配乐

- 在 Home 下的 grand-brawl-arena 重启 `npm start` 加载新的文件白名单。游戏入口为 `three-preview.html?tripo=1&v=117`。图鉴 `glb-study.html?m=tripo-pirate&zoom=1` 可切换六人、旋转、切换动作与表情、暂停拖动进度。
- 造型在 Three.js 加载完整和轻量 GLB 后处理。原始 GLB 和 Blender 中看不到这层效果。换模型要在 arena-portrait.js 复核头型、蒙皮区域和脸部定位。几何按绑定姿势调整，描边壳与本体共用轮廓。每个实例单独绘制眉眼口型和视线，避免镜像局串表情。arena-models.js 负责回收贴图。
- arena-arms.js 按原道具的局部轴向、蒙皮索引和权重重建剑、盾、炮、法杖。改变 Blender 道具基准形状后要复查握点。arena-tripo.js 的 readyPose 调整待机骨骼。arena.js 控制单挑站姿、镜头和受击提亮，Tripo 角色无敌时保持可见。
- 头像渲染使用当前游戏的模型与着色器。启动本地服务后，在装有 Chrome 的 macOS 上运行 `node tools/render-portraits.mjs 4173`（换成实际端口），生成六张常态和 24 张反应头像。不要用旧 Blender 头像覆盖。
- 《满帆出击》调整为 40 小节，150 BPM，64 秒。第 17–24 小节由提琴和锡笛接奏。tools/render-tide.mjs 顶部列出生成命令。arena-audio.js 切换时淡出合成声部，战斗曲等候解码超过 900 ms 才启用备用音乐。三场地共享，M 静音。
- tests/tripo-roster.test.js 新增完整与轻量版的脸部、待机和装备检查。Chrome 实测近身攻击、受击头像和图鉴定格，截图在 artifacts/tripo-review/v117（Git 忽略）。未验证真机性能和两台设备联机。

### v116 交锋、觉醒和战斗配乐

- 运行 `npm start`，打开 `three-preview.html?tripo=1&v=116`。这次增加了音乐文件白名单，旧服务需重启。
- 正面对攻的判定放在 arena-core.js 的 checkClash，比较首次命中时刻，容差 50 ms。单挑两记近战重招进入 1.15 秒角力，按 J 或触屏「攻」争胜。其余交锋直接弹开。房主同步 clash 对象，客户端复用动作消息。
- 精准正面格挡后 0.45 秒内 J 击退、U 挑飞。体力 ≤35 且站稳时自动觉醒 8 秒，每回合一次，三命复活不刷新次数。移动提速 15%，J 命中可接 U，接 L 缩短蓄力 0.12 秒，重击能抗一次非致命普通轻击的硬直。
- 单挑 3 / 5 / 7 连击显示评价。必杀命中演出 0.5 / 1.5 / 3.5 秒，只有三级使用全屏立绘。先结算演出再判胜。击倒类终结技会把败者打飞成星，减弱动态效果模式下关闭飞星与反色。
- 三张地图共用原创曲《满帆出击》full-sail.mp3，32 小节，150 BPM。生成命令见 tools/render-tide.mjs。arena-audio.js 解码后循环，失败回退到原场地合成曲。M 静音。
- 修复 CPU 在退不开时不断累积后撤计时的问题。新增 tests/battle-flair.test.js，全量 342 项通过。Chrome 检查了角力条、觉醒、KO 和音频解码。未做两台设备实连或手机性能测试。

### v115 角色与地面反馈

- 在 Home 下的 grand-brawl-arena 运行。重启服务加载新白名单，入口为 `three-preview.html?tripo=1&v=115`。
- 六人 Blender 走、跑、举物步态调整了摆动脚抬升曲线，保留支撑相和步幅。重新导出六份 .blend 及完整、轻量 GLB。红帆、铁拳的短衣摆权重在 tripo_sway.py 中按腰线和肤色筛选。
- arena-tripo.js 保留贴图，增加分层明暗、发丝亮部和边缘光。徒手角色复用已绑定摆动着色器的独立材质。云雀的杖身和星头分色提亮。
- 在根目录执行 `blender -b --factory-startup --python tools/blender/render_tripo_portraits.py -- --expressions` 生成 24 张表情，保留六张常态图。arena-feedback.js 处理头像、受击方向、脚步时机。受击沿击退速度倾斜，击倒仍沿用原有动画。
- Chrome 截图检查了雪岛、风车港、受伤头像及轻量模型。全量测试最终通过 333 项。heavy-profiles.test.js 的 CPU 重击距离测试曾随机失败，单独重跑也曾复现。未改战斗逻辑，未验证真机、双端联机或连续动画观感。

---

## 1. 这是什么

Three.js 网页 3D 乱斗游戏，玩法和画面向 PS2《One Piece Grand Battle》靠拢。**角色、场地、名字全部原创**，不能用《海贼王》的角色、名称、Logo 或素材。

- 6 个角色：红帆 `swordsman`、铁拳 `brawler`、蓝潮 `guardian`、火哨 `gunner`、灶火 `cook`、云雀 `stormcaller`
- 3 个场地：风车港 `port`、沙之王都 `desert`、冬樱雪岛 `snow`（另有隐藏的 `classic` 供测试）
- 模式：单挑（对 CPU 或练习）、三命、四人乱斗、2v2、悬赏航线、满气练习、跳台练习、2 人 P2P 联机（PeerJS，房主权威）
- 无依赖，Three.js r180 在 `vendor/`

## 2. 运行、测试、验证

```sh
npm start                 # http://127.0.0.1:4173/three-preview.html（PORT=8123 npm start 可改端口）
npm test                  # Node 23：PATH=/opt/homebrew/opt/node@23/bin:$PATH，或 ~/.nvm/versions/node/v23.6.0/bin/node
```

- `serve.js` 只公开白名单文件：**新增 `.js` 模块必须加进白名单**，否则 404。它还把 `/models/tripo-pirate.glb` 映射到 `models/tripo-pirate-animated.glb`。
- 更新资源版本时核对 `three-preview.html` 的 `arena.js?v=127` 和 `arena.css?v=48`，同时更新 `index.html` 的自动跳转与手动入口。修改 `serve.js` 的白名单后需重启本机服务。
- URL 加 `?debug` 会暴露 `window.__brawl`（`world`、`models`、`camera`、`renderer`、`selection`、`startMatch()`、`run(秒,fps,是否渲染)`）。
- 截图：`node tools/shoot.mjs <url> <输出前缀> <宽> <高> <steps.json>`，用无头 Chrome（swiftshader）。steps 是 `[{eval:"..."},{shot:"name",at:"返回[x,y,w,h]的js",scale:2}]`。先 `window.requestAnimationFrame=()=>0` 停掉页面循环，再用 `__brawl.run()` 推进。软件渲染很慢，CSS 动画需要冻结才能截到。静态截图可核对构图和姿态，连续步态、镜头舒适度与输入延迟需要实机试玩。

## 3. 代码地图（最常改的文件）

| 文件 | 内容 |
| --- | --- |
| `arena-core.js` | 无 DOM 的确定性模拟，`STEP=1/120`。战斗、道具、机关、怪物、补给、场地变化、AI（`ai(w,p,q)`）、必杀演出时序（`stepCinema`、`CINEMA_TIME`、`breakStage`） |
| `arena-roster.js` | `CHARACTERS`、`STAGES`（平台、梯子、地形、箱子、怪物、场地变化时间表） |
| `arena.js` | 渲染循环、输入、HUD、镜头、特效；`driveGlb()` 按战斗状态选动画片段和表情；`runCinema()` 是必杀演出 |
| `arena-glb.js` | GLB 加载、卡通材质、蒙皮描边；`play/set/pose` 三种播放方式（`pose` 是演出用的硬切换） |
| `arena-tripo.js` | Tripo 校准表 `TRIPO_CHARS`、待机姿态 `readyPose`、头部转向和头发衣摆摆动 |
| `arena-portrait.js` / `arena-arms.js` | 头型、表情、服装着色和蒙皮装备 |
| `arena-monsters.js` | 海怪触手、沙虫、雪怪拳头（只负责渲染） |
| `arena-crew.js` | 场边观众、炮手、扔雪球的人（只负责渲染） |
| `arena-stage.js` / `arena-paint.js` | 场地布景、护栏与建筑破坏显示、程序纹理 |
| `arena-session.js` / `arena-touch.js` | 房间与输入辅助逻辑、手柄映射、触屏输入 |
| `arena-feedback.js` / `arena-strikes.js` / `arena-framing.js` | 命中和步态反馈、攻击轨迹、取景 |
| `arena-gait.js` / `arena-flinch.js` / `arena-down.js` / `arena-throws.js` | 选择并推进动作片段：跑停、受击方向、击倒、抓取投掷。`arena-throws.js` 的位置和时间也供模拟使用 |
| `arena-cine.js` | 三级奥义的镜头表、机位选择和遮挡处理 |
| `arena-tour.js` / `arena-chart.js` | 悬赏关卡、存档、航线图和悬赏令 |
| `arena-audio.js` / `tools/render-tide.mjs` | 游戏内音效和配乐播放、战斗曲生成 |
| `tools/blender/` | 角色烘焙脚本。`animate_tripo_char.py`（五个角色）、`animate_tripo_pirate.py`（红帆）、`tripo_specs.py`（每个角色的参数）、`tripo_combat.py` / `tripo_down.py` / `tripo_gait.py` / `tripo_flinch.py` / `tripo_throws.py`（两个导出脚本共用的动作）、`tripo_sway.py`（头发/衣摆权重）、`animate_tripo_crowd.py`（观众） |
| `tests/` | Node 原生测试，覆盖模拟、输入、快照、关卡、模型和表现逻辑 |

## 4. v114 及之前的实现细节（历史记录）

1. **PS2 风格欢乐道具与伙伴支援（组合 A：黏着互传炸弹 + 伙伴支援哨 + 金色宝箱开盖喷金光）**（本地已提交，未推送）
   - **黏着互传定时炸弹 `sticky`**（`arena-core.js`、`arena.js`、`arena-audio.js`）：木桶与木箱可掉落红黄条纹带刺定时炸弹；投掷命中（或落在地面被踩中）会粘在对手头顶倒计时（`4.4s`），越接近爆炸闪烁与滴滴声越急促；被粘者在爆炸前用近战或抓投打中未成功格挡的对手（普通防御可挡轻攻击甩锅，重击破防与投技仍可强行甩锅），即可触发 `甩锅!!` 把炸弹传给对方；CPU 被粘后会慌张冲刺找人甩锅，对手被粘时则会主动拉开躲避。
   - **伙伴支援哨 `assist`**（`arena-core.js` `summonAssist` / `ASSIST_ROLES`、`arena-crew.js` `poseAssistCrew`、`arena.js`）：金色宝箱高概率掉落黄金哨子，按 `K` 吹哨滑出斜切漫画支援特写条（`#cutin`）并召唤场地船员进场助战后退场——`cookCrew`（炊事班：立即回血 10 点并往地上丢两块烤肉）、`bombard`（炮兵队：瞄准对手连发三枚不伤友军的迫击炮）、`vanguard`（护卫队：举圆盾蓄力后破防冲锋横扫）。
   - **金色宝箱造型升级与开盖金光演出**（`arena.js`、`arena-audio.js`）：宝箱升级为拱顶金箍百宝箱，打碎或砸碎时箱盖弹飞翻转、箱底金堆发光、冲起金色光柱并喷出 14 枚弹跳旋转金币与清脆开箱音效。新增 `tests/party-items.test.js`（5 项专项测试），全量 329 项测试全过。
2. **PS2《Grand Battle》式场地扩容与战斗/道具节奏重调**（本地已提交，未推送）
   - **场地面积扩大 +44% & 初始站位拉开**：三个正式场地（`port`、`desert`、`snow`）地面尺寸从 `30×18` 扩大到 `36×21.6`（`EDGE.x=17.5`、`EDGE.zFront/zBack=±10.3`，隐藏测试场地 `classic` 保持 `14.5×8.5` 不变）；单挑出生点从 `±3.4`（间距 6.8）拉开到 `±8.6`（间距 17.2），乱斗四角出生点拉开到 `(±9.8, 3.6/-3.2)`；每张地图地面箱子增至 5 个（两侧出生点外侧各放箱子），港口船锚与火药桶移至前栏杆边 `(±5.8, 8.2)`，后排观众后移并缩小（`1.2 → 0.92`）减少背景拥挤感；镜头跟随范围与最小距离放宽（`20.5–45`）。
   - **击飞拉开 & 拾取顺手**：开放场地的重击击倒水平击退提高 18%，每次重击/投技自然把双方重新拉开；地面道具拾取半径从 `1.8` 放宽到 `2.3`，跑动经过即可顺手吃道具。
   - **CPU 节奏重做（不再死贴追人、不再囤道具不开箱）**：修复了旧 AI 捡到一颗炸弹后因贴身距离 `<4` 永远扔不出、导致 `p.item` 一直非空而整局不再开箱的根因；新增开局 2.6 秒优先开箱、连续贴身缠斗 1.75 秒或打完一套三连击后主动后撤拉回中距离绕圈呼吸（高台与追击远程风筝角色时除外）、中距离主动投掷持有道具或举箱投砸、降低突进技与直线冲刺频率并加入中距离横向试探步。实测对局平均间距 `7.06`，贴身（`<2.5`）占比约 `10.1%`，每局平均拾取道具约 `9.8` 次、投掷/举箱约 `6.8` 次。同时修复 `stepCinema` 结束未清空残留 `hitStop` 的小问题。
2. **通缉令风格选人 / VS / 结算界面 + 登场与胜利动作及漫画台词气泡**（本地已提交，未推送）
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
   - 旧版 UV 平移与贴片切换已由 v117 的脸部直接绘制替代。
5. **大招专属动画和场地破坏**（`1354fb6` 及之前）：六个角色都有 Blender 烘焙的 `ult` 片段；三级必杀会破坏场地（港口甲板裂开变成水洞、沙漠塌陷成流沙），12 秒后恢复。
6. **必杀演出**：全屏立绘卡、场景压暗加聚光、慢动作、冲击帧。演出只影响画面（`world.cinema`），不改变模拟结果。
7. **场地重做**：开放边缘可以打出场外、场地按时间变化（破洞、流沙扩大、冰裂）、场地怪物、观众扔补给箱、场地道具（锚、沙瓶、滚雪球）。
8. **角色差异化**：每个角色有自己的 J、U、抓取和地形交互；火哨、云雀的 U 是远程；红帆 U 是红色鲨鳍地面斩；灶火 U 是旋风腿。

## 5. 未推送 / 未验证的东西

- 远程进度以 `git status -sb` 和 `git log` 为准。**推送前要问用户**，用户说"推送到远程"才推。远程用 SSH：`git@github.com:ziyang0621/grand-brawl-arena.git`。
- `main` 分支是很旧的版本，`touch-controls` 从没合并回去。
- v123 尚未验收实体手柄、手机多点触控、移动端性能和两台设备间联机。旧版曾有玩家联机试玩反馈。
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

## 7. 建议的下一轮验收（尚未执行）

1. 两台设备打开同版本游戏，分别建房和加入。让蓝方拾取道具，核对两端头像下方的归属，再测试蓄力松手、举人移动、奥义结束与再战。记录两端看到的血量、角色位置和回合数。
2. 用实体手柄在选人页按 △ / Y，进入练习后用 L1 + R2 或 LB + RT 放奥义。中途断开手柄，检查键盘恢复且没有残留防御或蓄力。
3. 手机横屏同时操作摇杆和防御、技能。检查虚拟键遮挡、松手取消、轻量模型帧率与发热。连续观察转身、脚底滑动、握点和衣摆，再决定是否调整骨骼或重新导出。
