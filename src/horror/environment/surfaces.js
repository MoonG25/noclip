import * as THREE from 'three';
import { RNG } from '../../rng.js';

// 모든 시드에서 같은 표면 표본을 공유한다. 재시작 때 캔버스와 GPU 텍스처가 늘지 않는다.
let samples;
export function surfaces() {
  if (samples) return samples;
  const r = new RNG(19961015);
  function sample(w, h, paint) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    paint(ctx);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const stain = sample(512, 512, (c) => {
    // 수직으로 흐른 누수 얼룩 위에 갈색 번짐과 점상 곰팡이를 겹친다.
    for (let i = 0; i < 52; i++) {
      const x = r.range(65, 447);
      const y = r.range(0, 70);
      const h = r.range(18, 420) * (1 - Math.abs(256 - x) / 305);
      const g = c.createRadialGradient(x, y, 0, x, y, r.range(26, 85));
      g.addColorStop(0, '#3829104a');
      g.addColorStop(1, '#34220e00');
      c.fillStyle = g;
      c.fillRect(x - 85, 0, 170, y + 85);
      const smear = c.createLinearGradient(x, y, x, y + h);
      smear.addColorStop(0, '#44260a68');
      smear.addColorStop(1, '#46250c00');
      c.fillStyle = smear;
      c.fillRect(x, y, r.range(1, 13), h);
      c.fillRect(x + 3, y, 1.5, h);
      for (let j = 0; j < 54; j++) {
        c.fillStyle = r.chance(0.4) ? '#09130882' : '#52381282';
        c.fillRect(x + r.range(-21, 21), y + r.next() ** 3 * h, r.range(0.5, 4), r.range(1, 6));
      }
    }
  });
  const wear = sample(512, 512, (c) => {
    c.fillStyle = '#fbfbf8';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 340; i++) {
      const x = r.range(0, 512),
        y = r.range(0, 512),
        radius = r.range(2, 80);
      const g = c.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, '#382a1736');
      g.addColorStop(1, '#32281700');
      c.fillStyle = g;
      c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
    for (let i = 0; i < 4300; i++) {
      c.fillStyle = r.chance(0.45) ? '#1f180e33' : '#fafafc47';
      c.fillRect(r.next() * 512, r.next() * 512, r.range(0.4, 2.5), r.range(0.25, 4.5));
    }
  });
  if (wear) wear.wrapS = wear.wrapT = THREE.MirroredRepeatWrapping;
  const plate = sample(384, 128, (c) => {
    c.fillStyle = '#332b24';
    c.fillRect(0, 0, 384, 128);
    c.fillStyle = c.strokeStyle = '#f0ce88';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 372, 116);
    c.textAlign = 'center';
    c.font = 'bold 93px monospace';
    c.fillText('3 1 4', 192, 95);
    for (let i = 0; i < 650; i++) c.fillRect(r.next() * 384, r.next() * 128, r.range(0.5, 2), 0.9);
  });
  const exam = sample(192, 256, (c) => {
    c.fillStyle = '#e1dfcb';
    c.fillRect(0, 0, 192, 256);
    c.fillStyle = '#383632';
    c.font = 'bold 14px sans-serif';
    c.fillText('1996   출 석 부    3 - 2', 12, 24);
    for (let j = 0; j < 15; j++) c.fillRect(12, 36 + j * 14, 168, 1);
    for (let j = 0; j < 9; j++) c.fillRect(12 + j * 21, 36, 1, 196);
    c.fillStyle = '#872619';
    for (let j = 0; j < 14; j++) c.fillText('×', 39, 48 + j * 14);
  });
  const wet = sample(256, 256, (c) => {
    for (let i = 0; i < 78; i++) {
      const x = r.range(70, 186),
        y = r.range(70, 186),
        rad = r.range(1, 64);
      const g = c.createRadialGradient(x, y, rad * 0.82, x, y, rad);
      g.addColorStop(0, '#58493439');
      g.addColorStop(1, '#63513700');
      c.fillStyle = g;
      c.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
    }
  });
  samples = { stain, wear, plate, exam, wet };
  return samples;
}

// 밝은 천장 조명의 반사상은 수면 법선과 시선으로 투영한다. 별도 반사 카메라는 쓰지 않는다.
function waterSurface(mat) {
  mat.color.setHex(0x87dce6);
  mat.emissive.setHex(0x075061);
  mat.normalScale.set(0.34, 0.34);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vPool;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vPool = (modelMatrix * vec4(position,1.)).xyz;',
      );
    shader.fragmentShader =
      'varying vec3 vPool;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 n = inverseTransformDirection(normal, viewMatrix);
      vec3 ray = reflect(normalize(vPool - cameraPosition), n);
      vec2 roof = vPool.xz + ray.xz * (3.75/max(.12,ray.y));
      vec2 d = abs(mod(roof, 4.) - 2.);
      float lamp = (1.-smoothstep(.5,.71,d.x)) * (1.-smoothstep(.21,.41,d.y));
      float f = pow(1. - max(0.,dot(normal,normalize(vViewPosition))), 3.);
      outgoingLight += vec3(.19,.33,.34)*f + lamp * vec3(.88,1.,1.09) * smoothstep(.08,.4,ray.y);
      diffuseColor.a = .44 + .38*f;
      #include <opaque_fragment>`,
      );
  };
}

export function gradeSurfaces(lv, mats) {
  const t = lv.theme;
  if (lv.waterMat) waterSurface(lv.waterMat);
  for (const m of lv.group.children) {
    const mat = m.material;
    if (!mat || !mat.map || !mat.map.isTexture) continue;
    const map = mat.map;
    if (map === lv.tex.poolBasin) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.waterWarp = { value: lv.tex.waterNormal };
        shader.uniforms.flow = { value: lv.tex.waterNormal.offset };
        shader.fragmentShader =
          'uniform vec2 flow; uniform sampler2D waterWarp;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
            vec2 warp = texture2D(waterWarp, vMapUv * .31 + flow).rg - .5;
            diffuseColor *= texture2D(map, vMapUv + .16*warp);
          `,
          );
      };
    }
    if (
      !t.water &&
      mats.wear &&
      [t.textures.wall, t.textures.floor, t.textures.ceil].some((key) => map === lv.tex[key])
    ) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.weather = { value: mats.wear };
        shader.fragmentShader =
          'uniform sampler2D weather;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
            #include <map_fragment>
            diffuseColor.rgb *= mix(vec3(1.), texture2D(weather, vMapUv * vec2(.253,.429)).rgb, .64);
          `,
          );
      };
    }
  }
  // 전구의 색온도와 안정기 상태가 광원과 패널 양쪽에 반영된다.
  const warm = new THREE.Color(t.id === 'station' ? 0xff7433 : 0xffda8d);
  const cool = new THREE.Color(t.water ? 0xabedff : 0xc9f8f5);
  lv.fixtures.forEach((f, i) => {
    const variation = Math.cos(f.phase);
    f.watts = (t.water ? 1.64 : 1.19) + variation * 0.21;
    f.tint = new THREE.Color(t.lights.color).lerp(
      variation > 0 ? warm : cool,
      Math.abs(variation) * (t.water ? 0.09 : 0.3),
    );
    f.panel = f.tint.clone().multiplyScalar(t.water ? 2.3 : 1.7);
    f.b = f.state === 0 ? 0 : 1;
    lv.setFixture(i, f.b);
  });
}
