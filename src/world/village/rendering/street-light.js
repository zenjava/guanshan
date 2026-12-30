import { ShaderMaterial, Vector3 } from 'three';

// Single geometry reference shared by the lamp builder and the HDR resolve.
// Optical axis is aimed at the descending stair, just ahead of the pole.
export const lampBase = [23.683, -7.139, 21.702, 1.164];
export const lampFace = [1.141, 4.917, 0];
const [x, y, z, yaw] = lampBase;
const head = new Vector3(x + Math.cos(yaw)*lampFace[0], y + lampFace[1], z - Math.sin(yaw)*lampFace[0]);
const upward = new Vector3(.22, 1, .073).normalize();
const side = new Vector3(Math.cos(yaw),0,-Math.sin(yaw));

// The daylight path keeps its original program. This variation uses the
// already reconstructed positions/normals so alpha-cut leaves and moving
// actors receive light too. No second view, shadow atlas or full-screen pass.
export function stairLight(day, level) {
  const night = new ShaderMaterial({vertexShader:day.vertexShader});
  night.uniforms = { ...day.uniforms, stairLamp:level,
    lampEye:{value:new Vector3()}, lampAxis:{value:new Vector3()}, lampSide:{value:new Vector3()},
    lampUp:{value:new Vector3()} };
  night.name = '石阶路灯 · 夜间感光';
  night.fragmentShader = `
  uniform float stairLamp;
  uniform vec3 lampEye,lampAxis,lampSide,lampUp;
  ` + day.fragmentShader.replace('// stair-light', `
    vec3 beam=lampEye-p;
    float d2=dot(beam,beam);
    if(d2<105.){
      vec3 l=beam*inversesqrt(max(.000001,d2));
      float cone=smoothstep(.47,.911,dot(l,lampAxis));
      float wrap=.09+.91*max(0.,dot(n,l));
      float falloff=stairLamp*cone*wrap*(1.-smoothstep(42.,105.,d2))/(1.+d2);
      vec3 albedo=min(vec3(.83),orig*vec3(11.5,9.4,6.2)+.019);
      orig+=vec3(1.08,1.05,1.)*albedo*falloff*52.;
      if(d2<.033){
        vec3 top=lampUp;
        vec3 panel=abs(vec3(dot(beam,lampSide),dot(beam,top),dot(beam,cross(lampSide,top))));
        if(panel.x<.136&&panel.y<.027&&panel.z<.094)
          orig+=stairLamp*vec3(6.,6.2,6.7);
      }
    }
    `).replace('// stair-glow',`
    if(lampEye.z<-.12&&p.z<lampEye.z+.18){
      vec3 ray=normalize(p);
      vec3 radius=ray*dot(ray,lampEye)-lampEye;
      float d=dot(radius,radius);
      if(d<1.7)orig+=stairLamp*vec3(.82,.90,1.)*
        (1.15*exp(-d*46.)+.125*exp(-d*6.5)+.03*exp(-d*2.2))*
        (.36+.64*smoothstep(-.15,.34,dot(lampAxis,normalize(lampEye))));
    }
    `);
  return (view) => {
    if (!level.value || view.isOrthographicCamera || head.distanceToSquared(view.position)>73*73) return day;
    const u=night.uniforms;
    u.lampEye.value.copy(head).applyMatrix4(view.matrixWorldInverse);
    if(u.lampEye.value.z>10.3)return day;
    u.lampAxis.value.copy(upward).transformDirection(view.matrixWorldInverse);
    u.lampSide.value.copy(side).transformDirection(view.matrixWorldInverse);
    u.lampUp.value.set(0,1,0).transformDirection(view.matrixWorldInverse);
    return night;
  };
}
