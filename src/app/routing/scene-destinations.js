import {sceneGroups} from './scene-catalog.js';
import {arenas,WORLD,mapFor} from '../../features/arena/domain/arena-layouts.js';

// A destination is a working game route. Children use the same hash router
// as shared links, including the map size and mount of a direct CS match.
const children = {
  guide:{orbit:'全景环视',path:'小路漫游',terrain:'地形总览',clouds:'天光与云'},
  person:{roof:'屋顶行走',portrait:'人物近景',drop:'空投地图'},
  atlas:{putuo:'普陀山',emei:'峨眉山',jiuhua:'九华山',wutai:'五台山'},
  plants:{canola:'油菜花梯田','canola-air':'梯田全貌',peach:'桃林','peach-flower':'桃花近摄',sakura:'樱花大道',bamboo:'竹径'},
  stars:{moon:'月面',galaxy:'银河',fireworks:'经典烟花','random-fireworks':'随机烟花',thunder:'引雷试炼'},
  ocean:{surf:'冲浪',reef:'珊瑚礁',boat:'驾驶游艇',trench:'海沟潜水'},
  fleet:{flotilla:'观察编队'},
  lake:{fishing:'钓鱼',swim:'游泳',dive:'潜水',submarine:'潜水艇','dragon-dive':'骑龙下潜',
    'dragon-palace':'水下龙宫','dragon-king':'龙王殿',pond:'青潭全景',inlet:'入潭口',falls:'瀑布',headwater:'溪源俯瞰'},
  raft:{'raft-source':'溪源起漂','raft-fall':'主瀑起漂','raft-pool':'瀑脚起漂','raft-bridge':'石桥起漂','raft-inlet':'入潭口起漂'},
  fly:{'roof-flight':'屋顶起飞'},
  rides:{motorcycle:'摩托车',horse:'赤骥',dragon:'神龙',tank:'99B 坦克',car:'跑车',jet:'六代概念机'},
  hunt:{'dragon-hunt':'骑龙狩猎'},
  snow:{'snow-fast':'时速 120 挑战','snow-peaks':'群峰全景','snow-crystal':'雪晶特写','snow-needles':'枝头积雪',
    'snow-pines':'林线云杉','snow-rocks':'冰碛岩群','snow-forest':'松林远眺','snow-storm':'暴风雪'},
  arena:Object.fromEntries([...arenas,mapFor(WORLD)].flatMap(({name},i) => {
    const id='arena-'+['8','alleys-100','wharf-100','heaven-1000','world-500'][i];
    return [[id,name+' · 步战'],['dragon-'+id,name+' · 骑龙']];
  })),
};
const landscape = {
  guide:'village',person:'village',atlas:'heaven',cave:'cave',plants:'woods',stars:'night',drones:'night',
  ocean:'ocean','sea-map':'ocean',fleet:'fleet',lake:'lake',raft:'raft',fly:'sky',sky:'heaven',rides:'road',
  basketball:'court',arena:'field',hunt:'woods','sky-hunt':'woods',sword:'heaven',snow:'snow',race:'race',drift:'road',chick:'field',
};
export const destinations=sceneGroups.flatMap(({label,scenes},group)=>scenes.map(([id,name,description,buttonId])=>{
  const style=landscape[id];
  return {id,name,label,group,description,buttonId,style,
    children:Object.entries(children[id]??{}).map(([key,title])=>({
      id:key,name:title,group,label,parent:id,description:name,children:[],
      style:key.includes('wharf')?'port':key.includes('alleys')?'alleys':key.includes('heaven')?'heaven':
        /^(dive|dragon-|submarine|trench)/.test(key)&&id!=='arena'?'deep':style,
    }))};
}));
export const allDestinations=destinations.flatMap(scene=>[scene,...scene.children]);
