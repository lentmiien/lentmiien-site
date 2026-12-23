import * as T from '../vendor/three.module.min.js';
import { sheet } from './geometry.js';

// A single plane replaces the box in each window. Each piece of old glass
// catches a slightly different part of the same sky as the water.
export function leadedGlass(sky) {
  const glass = new T.MeshBasicMaterial({ vertexColors: true });
  glass.onBeforeCompile = (shader) => {
    shader.uniforms.panorama = { value: sky };
    const shared = 'varying vec2 pane; varying vec3 reflection;\n';
    shader.vertexShader =
      shared +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      pane = uv;
      reflection = reflect(position-cameraPosition,normal);
    `
      );
    shader.fragmentShader =
      'uniform sampler2D panorama;\n' +
      shared +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 diamond=vec2(4.*pane.x + 4.*pane.y,4.*pane.x - 4.*pane.y);
      vec2 border=abs(fract(diamond)-.5);
      float aa=clamp(fwidth(diamond.x),0.012,0.36);
      float lead=smoothstep(.45-aa*.6,.49+aa*.6,max(border.x,border.y));
      vec3 ray=normalize(reflection);
      float rough=fract(dot(floor(diamond),vec2(0.37,0.17)))-0.5;
      float tilt=ray.y+rough*0.03;
      vec2 uvSky=vec2(atan(ray.x,-ray.z)*0.159154943+0.177,clamp(tilt,0.01,1.));
      vec3 tint=texture2D(panorama,uvSky,1.).rgb;
      float edge=length((pane-.5)*1.43);
      float curtain=smoothstep(.17,.29,abs(pane.x-.5)-.09*cos(4.2*pane.y));
      vec3 room=diffuseColor.rgb*(.32+.46*curtain+.19*sin(94.*pane.x)*curtain);
      vec3 shine=tint*(.047+.18*smoothstep(.028,.41,tilt)+rough*.048);
      diffuseColor.rgb=mix(room+shine,vec3(.036,.027,.023),lead*.85)*(1.-.57*edge*edge);
    `
      );
  };
  return glass;
}

export function flowerBox(b, x, y, z, random) {
  b.wood.box(0x764530, x, y, z, 1.25, 0.21, 0.34);
  for (const sign of [-1, 1]) b.metal.box(0x4d4540, x + sign * 0.47, y, z, 0.058, 0.23, 0.37);
  const bloom = random() > 0.5 ? 0xf3c05b : 0xd56954;
  for (let i = 0; i < 14; i++) {
    const u = x + (i - 6.5) * 0.079,
      reach = 0.16 + random() * 0.3;
    const hue = i % 2 ? 0x54703b : 0x708243;
    b.detail.add(
      sheet(2, 3, (s, t) => [
        u + (s - 0.5) * 0.19 + Math.sin(i) * 0.17 * t,
        y + 0.08 + reach * t * (2.18 - t * 2.36) - Math.abs(s - 0.5) * 0.1,
        z + 0.32 * t,
        hue
      ])
    );
    if (i % 2)
      b.detail.add(
        new T.IcosahedronGeometry(0.058 + random() * 0.049),
        i % 3 ? bloom : 0xf8ecd1,
        u,
        y + 0.12 + reach * 0.59,
        z + 0.13
      );
  }
}

// The eight-point foundry mark repeats the brass inlay in the court.
export function hangStandard(edge) {
  const height = 7.04,
    rod = 3.55;
  edge.wood.beam(0x724329, [-0.99, height, rod], [0.99, height, rod], 0.048);
  for (const side of [1, -1]) {
    edge.metal.add(new T.OctahedronGeometry(0.121), 0xe4b45b, 0.96 * side, height, rod);
    edge.metal.beam(0x4f4037, [0.11 * side, height, 2.97], [0.61 * side, height, rod], 0.043);
  }
  edge.silk.add(
    sheet(16, 9, (u, v) => {
      const x = (u - 0.5) * 1.55;
      const fold = 0.054 * Math.sin(18 * u + v) + 0.031 * Math.sin(33 * u - v);
      return [x, height - 0.02 - (1 - v) * (4.33 - Math.abs(x)), rod + fold + 0.088 * (1 - v), 0x8b3434];
    })
  );
}

export function standardSilk(time) {
  const cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.seconds = time;
    shader.vertexShader =
      'uniform float seconds; varying vec2 weave;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      weave=uv;
      float wave=sin(position.x+2.1*seconds+8.*uv.y+position.z*.51);
      transformed += normal*(.18+.15*wave)*(1.-uv.y);
    `
      );
    shader.fragmentShader =
      'varying vec2 weave;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=vec2(weave.x-.5,(weave.y-.51)*(2.793-abs(weave.x-.5))+.49*abs(weave.x-.5));
      float d=length(p);
      float star=d+.077*abs(sin(4.*atan(p.y,p.x)));
      float rim=abs(d-.36);
      float edge=min(.5-abs(p.x),min(weave.y*2.36,(1.-weave.y)*2.3));
      float aa=clamp(fwidth(d),.002,.048);
      float gold=max(1.-smoothstep(.28-aa,.28+aa,star),1.-smoothstep(.015-aa,.015+aa,rim));
      gold=max(gold,1.-smoothstep(.013-aa,.013+aa,abs(edge-.055)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.662,.208),gold);
    `
      );
  };
  return cloth;
}
