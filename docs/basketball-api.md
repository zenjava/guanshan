# 篮球模块接线

全部向量用 Three.js 的 `Vector3`，四元数用 `Quaternion`。球场局部坐标，米制，前进 +x，右移 +z，绿面 y=0，120 Hz。除持久化对象和事件外，帧数据均在下一步原地更新，长期使用先复制。

## 场地

`src/features/basketball/domain/court-layout.js` 提供 `courtLayout`、`courtToWorld(x,y,z,out=new Vector3())` 和 `worldToCourt(x,y,z,out=new Vector3())`。后两者也接受 (vector, out)。场地含 `center:[-175.62,-5.47],yaw:Math.PI/10,deck:-23.14,floorY:-22.969,halfLength:14,halfWidth:7.5,outerHalfLength:17.61,outerHalfWidth:9.41,rimRadius:0.231,tubeRadius:0.012,ballRadius:0.12`。两端 `hoops.plusX / hoops.minusX` 均含 `id, sign, center, boardCenter`，两个中心为 Vector3。

## 模拟与界面

`src/features/basketball/domain/basketball-simulation.js` 提供 `createBasketballSimulation({mode, rigs, seed, matchId, onEvent, history})`。mode 为 `duel/practice`，rigs 为 `{player,ai?}`，其他参数可选。公共方法如下。

- `sim.step({x,z,run,shoot,jump,cancel})` 推进一个固定步并返回事件数组。x/z 为归一化移动方向。玩家移动时传 `run: true` 表示冲刺，`run: false` 表示常速，省略时沿用原模拟速度。shoot 和 jump 是空格和 J 的按住状态，cancel 取消未锁力输入。按下和松开分别至少送一帧。暂停与回放期间不调用。主循环可在调用前保存上一帧渲染用坐标。
- `sim.frame = {state, ball, players, poses, events}`。每次成功推进后已完成 finishPose，主循环用当前 frame 更新篮网和录制器，再处理回放跳转。poses 为 `{player,ai?}`，来自各 rig.snapshot()。sim.ball 是物理模块的实时 BallState。sim.rigs 可直接访问传入的骨架。
- `sim.state` 含 `matchId, mode, seed, tick, phase, possessionNo, attacker, score, attempts, startTick, remainingTicks, readyTicks, shotId, lastShot, lastResult, goals, status, winner, next, awaitingNext`。phase 为 `ready/live/flight/dead/result`，status 为 `playing/finished/abandoned`。score 和 attempts 都是 `{player,ai}`，练投 remainingTicks=null。lastShot 是本攻真实离手记录，包含 `shotId, playerId, releaseTick, kind, H, distance`。lastResult 含 `reason, playerId, tick, shotId`，reason 取 `scored/miss/out/timeout/lost/fault`。winner 是 `player/ai/draw/null`。
- `onEvent(event, state)` 收到物理事件及 `possessionStart, basketScored, possessionEnd, nextReady, matchEnd`。每次进攻结束，在 dead 等收尾后置 `state.awaitingNext=true`、发 `nextReady` 事件，暂停步进。界面按需自动播片，跳过、播完或无需回放时调用一次 `sim.next()`，按 `state.next` 进入下一攻或结算。不要在 step 的事件回调中立即重入。
- `sim.cancelInput()` 暂停时清未锁力操作。`sim.resetPractice()` 练投回罚球线。`sim.finishPractice()` 练投收工，若球仍在飞行会等当前球。`sim.close()` 离场或重开时结束写入并标记中断，已完赛的不改比分。

## 动作与物理

- `sim.players={player,ai?}`。每个 actor 含 `id,root,velocity,heading,attacking,hasBall,phase,jump,jumpTick,jumpAge,shot,guard,guardJumpTick,guardUntil,opponent`。heading 用 atan2(dx,dz)，jumpTick 是离地步，jumpAge 未起跳为 −1，guardJumpTick 为本次跳防按下步，guardUntil 为可再次跳防的时刻。shot 由按下保留至随挥，值为 `null` 或 `{kind:'stand'|'jump',pressTick,H,gatheredTick,T,releaseTick}`，未锁力的 H 和未开始的 T、releaseTick 均为 null。
- 由主控传入 `createBasketballRig('player'|'ai')`。模拟依次调用 `rig.reset(actor,state.tick)`、每步 `rig.planHands(tick,actor,ball)` 获取双手数组，物理后 `rig.finishPose(tick,actor,ball,events)`。球员快照由 rig.snapshot() 提供。
- `src/features/basketball/domain/basketball-physics.js` 创建 `createBall(courtLayout,{matchId})`。每攻 `reset({matchId,controllerId,possessionNo,tick,hands,p})`，可读实时 .state。`step(tick,{hands,attacker,players,release,canRecover,phase})` 返回物理事件数组，hands 扁平，release 仅在 T+54 传 `{playerId,kind,shotId,H,hoopId:'plusX'}`。判分只消费本攻离手后首个有效穿圈事件。

## 场次、进球、回放

主控创建 `createBasketballHistory({name,onChange})`，从 `src/features/basketball/storage/basketball-history.js` 导入。默认库名 `guanshan-basketball`，隔离页另传 name。把同一个 history 传入 sim，模拟自动写入场次与进球。仅回放片段由主控在 recorder 返回完整片段后调用 `history.saveClip(clip)`，其中 clip 至少含 `matchId,shotId,data:ArrayBuffer,bytes`。

- `await history.list()` 获取最近 100 场，开局时间倒序。每场含 `matchId,mode,seed,startedAt,endedAt,status,winner,score,attempts,possessions,tick,clipCount`。日期为毫秒时间戳。
- `await history.goals(matchId)` 返回按时间顺序的进球，含 `matchId,shotId,scorerId,tick,releaseTick,scoreAfter,kind,distance,possessionNo,clipStatus`。clipStatus 为 `pending/ready/missing/expired`。当前场可直接读 sim.state.goals。
- `await history.getClip(matchId,shotId)` 取回完整 clip 或 null。`await history.flush()` 等待已排队写入。`history.status` 及 `onChange(status)` 提供 `'saving'|'saved'|'memory'`。存储受限时改用本页内存，提示刷新可能丢失。
