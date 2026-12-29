# 霁雪岭模块接口

按 docs/snow-mountain-plan.md 开发。ES modules，import * as T from 'three'，使用项目已有库，离线单页。坐标与接触数据按下文统一。所有模块在进入时创建，禁止在顶层创建 DOM、几何、加载资源、监听输入或启动时钟。只有主控持有渲染器和主循环。各模块返回 dispose() 处理独占资源。不得动共享地图、环境贴图和渲染器。使用局部米制坐标，+Y 朝上，高程 y+2650；起点 y=1330，终点 y=0。前进大致沿世界 -Z，右侧 +X；航向 yaw=0 沿 -Z，正值右转。下坡前向 (sin(yaw),0,-cos(yaw))，右向 (cos(yaw),0,sin(yaw))。坡角 slope 是正的下坡弧度，按右侧升高为正的 bank 表示横坡弧度。距离米，角度弧度，时间秒。可自行补充内部字段。

- s 为全线的参考里程，起点 0，A..F 段边界 [0,540,1530,2130,2895,3870,4650]，减速区至 4810，出发前预留到 -25。支线也使用相同参考里程，实际长度用 scale 换算。station 是 0 峰顶、1 中站、2 山谷，站点整备区分别在 0、2895、4650 附近。路线选择 plan={black:false,blue:false}，lane 字段取 'main'|'black'|'blue'。C/E 分流由玩家在上站、地图或分流前选择路线，配合可连续滑入的雪面。主控负责 HUD、线路选择、镜头、声效、计时、键盘/触控、运行循环、暂停复位和跳转。
- 组件构造均接收参数对象，通用字段 {scene,camera,renderer,route,env}。env={time:0,weather:'clear'|'snow'|'storm',wind:THREE.Vector3,sun:THREE.Vector3,compact:boolean}，sun 是指向太阳的单位向量。主控设置白天光照、阴影，sun 约 (.52,.61,-.59)，侧逆光，雪雾和天空由天气负责。主控每帧更新 time，weather 模块更新 wind。场景用项目现有 HDR 渲染。姿态和特效更新时给的 state 均为只读。

## 地形组

snow-route.js 导出 createSnowRoute()，无渲染依赖，支持在浏览器中独立校准。返回 route.at(s,d=0,plan={},out={}) 采样线路横向偏移 d 米的点，右正。返回 out，字段 {s,d,x,y,z,yaw,slope,bank,curvature,width,scale,lane,segment,depth,packed}。width 是可滑雪道总宽，curvature 为每实际水平米的航向变化弧度，scale 为沿坡实际米 / 参考米，主道约 1；segment 为 0 到 5，depth 为新雪厚度米，packed 为压实度 0..1。route.height(x,z) 返回对应世界高度 y，route.sample(x,z,plan={},out={}) 反查最近雪道位置并返回同结构。每个方法需高频低开销。雪场远景、山谷、真实岩壁、雪道、旗门、分支、围网、桥归地形。snow-terrain.js 导出 createSnowTerrain({...通用,surface})，返回 {update(dt,state),dispose()}。主雪面材质创建时调用 surface.decorate(material)，接入雪痕。索道默认在雪道右侧，树石和索道请协调留白。地形不重复绘树。

## 物理组

snow-contact.js 导出 createSnowContact({route,surface,forest,env})，不依赖 renderer。返回 {state,reset({s,d=0,board='ski',foot=1,plan,speed=0}),step(dt,input),dispose()}。主控以 120Hz 调用 step。board='ski' 双板或 'snowboard' 单板，foot=1 左脚在前，-1 右脚在前。plan 是可变引用，改线仅在分流前。input={steer:-1..1 右正,drive:-1..1 前正,tuck:boolean,brake:boolean,jump:boolean 按住蓄力，松开触发,assist:boolean}。默认 assist=true，提供弯道辅助和安全限速，优先听手动转向，玩家能自由横移。对照滑行输入 assist=true、drive=0、无转向，reset 时 speed=3.5 后应在 285–315 秒过完全部主线，不传送不强制按时到达。assist=false 应可手动。定点 reset 时 speed=0 驻停，收到 drive 或移动意图后解锁。到 4650 后由主控传 brake。
state 包含 route.at 的全部字段（x,y,z 为板底中心点，yaw 是真实运动朝向，另给 routeYaw），以及 {board,foot,plan,speed,vx,vy,vz,grounded,airTime,fallen:boolean,fallTime,edge,lean,crouch,charge,impact,slip,pressureL,pressureR,boards}，edge、lean 是右转正弧度，crouch/charge/impact 为 0..1，slip 为横滑米/秒，pressureL/R 为相对载荷。boards 是长度 1 或 2 的数组，双板顺序左、右，每件 {x,y,z,yaw,slope,edge,pressure,flex,grounded} 均为世界坐标，板长向的 yaw，pressure 为相对载荷（静止单板约 1，双板合计约 1），flex 米。摔倒计时自动恢复由物理控制。物理负责调用 surface.sample 与 forest.sweep，主控每个固定步调用 surface.stamp(state,dt)。请向主控提供可用的简化坡面测试方法，或额外导出物理校准函数供主控通过扩展校验。

## 角色组

snow-rig.js 导出 createSnowRig({...通用})，返回 {group,update(dt,state,seat=null),dispose()}。坐索道时 seat 是 {kind:'chair'|'cabin',position:THREE.Vector3,yaw:number,blend:0..1,bar:0..1}，position 表示乘客骨盆世界坐标，blend 由 0 站姿到 1 坐姿。座位朝向同 yaw 约定。与索道组协调双手位置、单双板和收纳位置。没有 seat 即为雪上动作。state 增加 pose='ready'|'ski'|'arrive'|'lift'。

## 索道组

snow-lift.js 导出 createSnowLift({...通用})，含站房、设备、两条闭环和可见载具。返回 {board(station,board,foot),update(dt,state),skip(),cancel(),seat,status,reserved(x,z,r=0),dispose()}。从 1 乘吊厢到 0、从 2 乘吊椅到 1，board 返回 bool。seat 如上或 null。status={active,kind,progress,remaining,from,to,phase,done}，进度 0..1，phase 中文，done 到站后保持 true 到 cancel，主控在抵达后 cancel 并重置。reserved 提供给树石组避免冲突。可提供站台上下客坐标和停站短接滑，及时告诉主控。

## 雪面和天气组

snow-surface.js 导出 createSnowSurface({...通用})，返回 {decorate(material),sample(x,z,out={}),stamp(state,dt),breakTrail(),update(dt,state),status,dispose()}。sample 返回 {offset,packed}，offset 是雪痕带来的增量高度米，packed 为附加压实度，初值都是 0。breakTrail 切断上一划，不清空旧痕。树石、积分与雪地渲染共用基准高度。近地雪印有几何下凹，远处能保留。snow-weather.js 导出 createSnowWeather({...通用})，返回 {update(dt,state),dispose()}，负责天空、远雾、风、雪片与扬雪。请与地形组协调真实雪道细分和阴影。

## 林木山石组

snow-forest.js 导出 createSnowForest({...通用,lift})，负责中近景针叶林、雪松与山石、道旁真实碰撞。返回 {update(dt,state),sweep(x0,z0,x1,z1,radius,y),dispose()}；sweep 做 XZ 平面扫掠，y 是板底高度，不碰到返回 null，命中返回 {x,z,nx,nz,kind:'tree'|'rock',t}，x,z 为人物接触点的中心位置，nx,nz 为障碍向外单位法向，t 取 0..1。lift.reserved 排除设施。道外岩壁和远山由地形组负责。
