import {BoxGeometry, PerspectiveCamera} from 'three';
import {checkLayers} from '../tools/technical-layers.cjs';
import {createStepper} from '../src/engine/core/fixed-step.js';
import {createTimeline} from '../src/engine/core/timeline.js';
import {createWorkQueue} from '../src/engine/core/work-queue.js';
import {createFrameLoop} from '../src/engine/runtime/frame-loop.js';
import {createStartupScheduler} from '../src/engine/runtime/startup-scheduler.js';
import {createPackReader} from '../src/engine/runtime/pack-reader.js';
import {createBackgroundJobs} from '../src/engine/runtime/background-jobs.js';
import {packGeometry, unpackGeometry} from '../src/engine/rendering/geometry-packet.js';
import {createWarmup} from '../src/engine/rendering/warmup.js';
import {arenaPacing} from '../src/features/arena/application/arena-pacing.js';

function failure(run) {
  try { run() } catch (error) { return error.message }
  throw Error('预期操作失败');
}

export function technicalChecks(equal) {
  return {
    '构建允许核心依赖和编译期常量，拒绝反向、横向引用和环'() {
      const imports = (...paths) => ({imports:paths.map(path=>({path}))});
      equal(checkLayers({'core/a':imports('<define:SCENE_TARGETS>'),'runtime/b':imports('core/a')}),2);
      for(const [from,to] of [['core/a','runtime/b'],['runtime/a','platform/b'],
        ['platform/a','rendering/b'],['rendering/a','app/b'],['app/a','main.js']]) {
        equal(failure(()=>checkLayers({[from]:imports(to)})).includes(from+' → '+to),true);
      }
      equal(failure(()=>checkLayers({'core/a':imports('core/b'),'core/b':imports('core/a')}))
        .includes('core/a → core/b → core/a'),true);
    },
    '固定步长保留余量，限制后台追帧'() {
      const tick=createStepper(), steps=[];
      const update=(dt,t)=>steps.push([dt,t]);
      equal(tick(1/120,update),.5);
      equal(tick(1/120,update),0);
      equal(steps,[[1/60,1/60]]);
      tick(4,update);
      tick(-1,update);
      equal(steps.length,13);
    },
    '跳帧不消费时间，恢复重置基准并保留模拟时间'() {
      const time=createTimeline();
      time.reset(100);
      equal([time.interval(105),time.interval(110),time.take(120)],[5,10,.02]);
      equal(time.advance(time.take(500,.19)),.19);
      time.reset(900);
      equal([time.elapsed,time.take(899)], [.19,0]);
    },
    '帧循环同步首绘，取消编号零，重入恢复只排一帧'() {
      let id=0, blocked=false, now=0;
      const frames=new Map(), seen=[], time=createTimeline();
      const driver={now:()=>now,hidden:()=>now>0,cancel:i=>frames.delete(i),
        request:fn=>{frames.set(id,fn);return id++}};
      const loop=createFrameLoop(driver,time,()=>blocked,(t,hidden)=>{
        seen.push([time.take(t),hidden]);
        if (hidden) { loop.pause(); loop.resume() }
      });
      function fire(t) {
        const [i,callback]=frames.entries().next().value;
        frames.delete(i);
        callback(now=t);
      }
      loop.start();
      equal([seen,frames.size],[[[0,false]],1]);
      loop.pause();
      equal(frames.size,0);
      now=1000;
      loop.resume(); loop.resume(); fire(1010);
      equal([seen[1],frames.size],[[.01,true],1]);
      blocked=true; fire(1020);
      equal([frames.size,seen.length],[0,2]);
    },
    async '启动分片保留构建顺序，隐藏时不等帧，让步后检查中断'() {
      let now=0, hidden=false, lost=false;
      const events=[];
      const scheduler=createStartupScheduler({
        now:()=>now,hidden:()=>hidden,close:()=>events.push('close'),
        boosted:()=>events.push('boost'),ordinary:()=>{events.push('normal');lost=true},
      },{
        guard(){if(lost)throw Error('lost')},
        progress:f=>events.push(f), checkpoint:id=>events.push(id),
      });
      now=12;await scheduler.step('a',.4);
      now=13;await scheduler.step('b');
      hidden=true;now=70;await scheduler.step('c');
      hidden=false;await scheduler.step('d').catch(e=>events.push(e.message));
      scheduler.close();
      equal(events,[.4,'a','b','boost','c','d','normal','lost','close']);
    },
    async '资源包两次退避，共享底层字节，内嵌包长度校验'() {
      const bytes=new Uint8Array([3,4,5]), calls=[];
      const reader=createPackReader({
        remote:s=>typeof s==='string',unpack:s=>s,delay:ms=>calls.push(ms),
        request:async (s,n,i)=>{calls.push([s,n,i]);if(i<2)throw Error();return bytes},
      });
      const rows=await reader.readPack(['file',[['a',1],['b',2]]]);
      equal([rows[1][1].buffer===bytes.buffer,...rows[1][1]],[true,4,5]);
      equal(await reader.readPack([bytes,[['x',1]]]).catch(e=>e.message),'资源长度不符');
      equal(calls,[['file',3,0],280,['file',3,1],1100,['file',3,2]]);
    },
    async '并发队列在失败后归还名额，后续工作仍能完成'() {
      let current=0, peak=0;
      const enqueue=createWorkQueue(2,async i=>{
        peak=Math.max(++current,peak);
        await Promise.resolve();
        current--;
        if(i===1)throw Error('decode');
        return i;
      });
      const results=await Promise.allSettled([1,2,3,4].map(i=>
        new Promise((resolve,reject)=>enqueue(i,resolve,reject))));
      equal([peak,...results.map(r=>r.reason?.message??r.value)],[2,'decode',2,3,4]);
      equal(failure(()=>createWorkQueue(0,()=>{})),'并发数必须为正整数');
    },
    '后台任务只认领一次，拒绝迟到回包，异常关闭幂等'() {
      let receive,fail,closed=0;
      const log=[];
      const jobs=createBackgroundJobs({
        listen(callback,error){receive=callback;fail=error},send(){},close(){closed++},
      },(kind,state)=>log.push([kind,state]));
      jobs.submit('a');receive({kind:'a',payload:17});
      equal(jobs.take('a'),17);
      jobs.submit('b');equal(jobs.take('b')===undefined,true);
      equal(jobs.submit('b'),false);
      receive({kind:'b',payload:18});fail();
      equal(jobs.submit('c'),false);
      jobs.close();jobs.close();
      equal([closed,log],[1,[['a','prepared'],['a','adopted'],['b','fallback']]]);
    },
    '三维网格穿过可转移缓冲区后保留索引、属性和包围体'() {
      const mesh=new BoxGeometry(2,4,6), buffers=[];
      mesh.computeBoundingBox();mesh.computeBoundingSphere();
      const packet=packGeometry(mesh,buffers), index=Array.from(mesh.index.array);
      const copy=unpackGeometry(structuredClone(packet,{transfer:buffers}));
      equal([buffers.every(b=>!b.byteLength),copy.attributes.position.count,
        copy.attributes.uv.itemSize,copy.boundingBox.max.toArray(),copy.boundingSphere.radius,
        Array.from(copy.index.array)],[true,24,2,[1,2,3],mesh.boundingSphere.radius,index]);
    },
    '瞄准只轮询最新栅栏，长帧不等待，释放不重复'() {
      let id=0;
      const checks=[], deleted=[];
      const pacing=arenaPacing({TIMEOUT_EXPIRED:7,flush(){},fenceSync:()=>++id,
        clientWaitSync:(...args)=>{checks.push(args);return 7},deleteSync:i=>deleted.push(i)});
      const busy=(interval,aim)=>pacing.busy(interval,{needsSightSample:()=>aim});
      pacing.submit();pacing.submit();
      equal([busy(5,false),busy(5,true),busy(11,true)],[true,true,false]);
      pacing.submit();pacing.clear();pacing.clear();
      equal([checks,deleted],[[[1,0,0],[2,0,0]],[1,2,3]]);
    },
    '环境贴图就绪前跳过预热，编译出错恢复原渲染目标'() {
      const scene={children:[]}, original={};
      let current=original, count=0;
      const warmup=createWarmup({
        getRenderTarget:()=>current,setRenderTarget:t=>current=t,
        compile(){count++;throw Error('compile')},
      },scene,new PerspectiveCamera(),()=>0);
      warmup.submit(true);
      equal(count,0);
      scene.environment={image:{width:1}};
      equal(failure(()=>warmup.submit(true)),'compile');
      equal([current===original,count],[true,1]);
      warmup.dispose();
    },
  };
}
