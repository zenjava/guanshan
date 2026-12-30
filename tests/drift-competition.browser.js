import {createCompetition} from '../src/features/drift/domain/competition.js';
import {advance, GRID, newRun, neutral, TIME} from '../src/features/drift/domain/handling.js';
import {CARS} from '../src/features/drift/domain/cars.js';

// A short synthetic road keeps the checks independent of rendering and avoids
// constructing the entire mountain for each traffic scenario.
function setup(dir=1,bend=Infinity){
  const track={length:20000,sample(s,dir,out){
    return Object.assign(out,{s:dir>0?s:this.length-s,g:0,k:s>=bend ? .042*dir : 0});
  }};
  const player=newRun(CARS[0],dir),input=neutral();
  const race=createCompetition(track,player,CARS);
  function update(dt){advance(player,track,input,dt);race.advance(dt)}
  return {race,player,input,track,update};
}

export function competitionChecks(equal){
  return {
    '五车起跑按各自发车位计程，上下山排名一致'(){
      for(const dir of [1,-1]){
        const {race,player,track}=setup(dir);
        const rows=race.standings();
        equal(rows.map(r=>r.distance),[0,0,0,0,0]);
        equal([race.rank,new Set(rows.map(r=>r.id)).size,new Set(rows.map(r=>r.car)).size],[1,5,5]);
        equal(race.rivals.every(r=>r.dir===dir&&r.pose.s===(dir>0?r.s:track.length-r.s)),true);
        player.s+=10;
        race.rivals[0].s+=9;race.rivals[2].s+=11;
        equal([race.rank,race.standings().findIndex(r=>r.player)],[2,1]);
      }
    },
    '中间起步不被夹停，停车时后排可以从两侧超过'(){
      const moving=setup(),parked=setup();
      moving.input.gas=true;
      const reference=newRun(moving.player.car,1);
      for(let i=0;i<12;i++){
        moving.update(.25);parked.update(.25);
        advance(reference,moving.track,moving.input,.25);
      }
      equal([moving.player.s,moving.player.speed],[reference.s,reference.speed]);
      equal([parked.player.s,parked.race.rank],[GRID,5]);
      equal(parked.race.rivals.every(r=>r.s>GRID&&r.tread>0&&r.pose.s===r.s),true);
    },
    '弯前制动且主动寻找超车通道'(){
      const {race}=setup(1,108);
      const [lead,passing]=race.rivals;
      Object.assign(lead,{s:91,offset:0,speed:6});
      Object.assign(passing,{s:79,offset:0,speed:26});
      race.advance(1/120);
      equal([passing.brake>0,Math.abs(passing.targetLane)>2],[true,true]);
      const corner=setup(1,60),straight=setup();
      for(const {race} of [corner,straight]){
        race.rivals[0].speed=27;
        race.advance(1/120);
      }
      equal([corner.race.rivals[0].brake>0,straight.race.rivals[0].brake],[true,0]);
    },
    '慢帧追尾不会穿车，侧碰保留车身间隔'(){
      const {race,player,update}=setup();
      const ahead=race.rivals[0];
      ahead.offset=0;player.speed=42;
      update(.25);
      equal(ahead.s-player.s>=(ahead.car.length+player.car.length)/2,true);
      equal(player.speed<5&&player.pose.s===player.s,true);
      const side=setup();
      const adjacent=side.race.rivals[0];
      Object.assign(adjacent,{s:GRID,offset:-1.4});
      side.update(1/120);
      equal(side.player.offset-adjacent.offset>=(adjacent.car.width+side.player.car.width)/2,true);
    },
    '固定步长限制长帧追赶，计时结束后冻结对手'(){
      const stalled=setup(),normal=setup();
      stalled.update(TIME+1);
      for(let i=0;i<30;i++)normal.update(1/120);
      equal([stalled.race.finished,normal.race.finished],[true,false]);
      stalled.update(1);
      equal(stalled.race.rivals.map(r=>r.s),normal.race.rivals.map(r=>r.s));
    }
  };
}
