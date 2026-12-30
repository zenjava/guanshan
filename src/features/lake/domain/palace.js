import {lake} from '../../../world/water/domain/watershed.js';

export const palaceRoute='dragon-palace';
export const bedY=lake.y-lake.depth;
export const hallZ=-10.6, gateZ=7.6, spireX=13.5;
export const palaceViews=[
  {name:'双龙阙',x:0,y:5.3,z:18.5,yaw:Math.PI,pitch:-.133},
  {name:'含珠殿',x:0,y:3.25,z:-6.1,yaw:Math.PI,pitch:-.139},
  {name:'俯瞰龙宫',x:9.5,y:22.8,z:12.7,yaw:Math.PI+.49,pitch:.735},
];

export function palaceZone(x,y,z){
  if(y>43)return '';
  if(y>18)return '龙宫上空';
  if(z< -4.7&&Math.abs(x)<9.3)return '含珠殿';
  if(Math.abs(x)>10)return x>0?'东望楼':'西望楼';
  return z>5?'双龙阙':'星潮庭';
}

// The arrival path and the existing automated 5,000 m dive both meet an
// open courtyard. Only the raised temple platform has steps above the bed.
export function palaceFloor(x,z){
  if(z< -16.6)return 0;
  if(Math.abs(x)<=9.35&&z<=-4.6)return 1.12;
  return Math.abs(x)<4.5&&z< -2.2?Math.min(1.12,.14*Math.ceil((-2.2-z)/.3)):0;
}

// Local metres. Used by swimming, the camera boom and the fish. Deliberately
// leave the centre of the hall open at eye level, including for a submersible.
export function palaceSolid(x,h,z,r=0){
  if(h>21+r||h< -1)return false;
  const u=Math.abs(x),a=Math.abs(z-hallZ);
  if(Math.abs(u-spireX)<3.08+r&&Math.abs(z)<3.08+r&&h<12.2+r)return true;
  if((u-6.25)**2+(z-gateZ)**2<(1.15+r)**2&&h<10.9+r)return true;
  if((u-5.64)**2+(z+1.84)**2<(.52+r)**2&&h<4.15+r)return true;
  if((u-4.11)**2+(z-6.47)**2<(.67+r)**2&&h<2.93+r)return true;
  if((u-5.92)**2+(z+3.55)**2<(.57+r)**2&&h<2.41+r)return true;
  if(u>10.5+r||a>7.1+r)return false;
  if(h>7.44-r&&h<11.05+r)return true;
  if(h>=11.05+r)return u<(h<14+r?7.65:5.35)+r&&a<(h<14+r?5.28:3.8)+r&&h<17.6+r;
  if(z< -14.4+r&&u<8.59+r)return true;
  if(u>7.46-r&&u<8.6+r&&a<4.81+r)return true;
  if(u>3.94-r&&u<8.6+r&&Math.abs(z+5.82)<.54+r)return true;
  if((u-4.75)**2+(z+9.7)**2<(.49+r)**2)return true;
  if((u-2.93)**2+(z+10.66)**2<(.69+r)**2&&h<3.58+r)return true;
  return u<1.71+r&&z< -10.89+r&&h<6.65+r;
}
