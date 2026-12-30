// 1996년 캠코더 테이프 느낌. 저해상도로 렌더한 뒤 셰이더로 망가뜨린다.
import * as THREE from 'three';
import { Tracking, lensMask } from '../horror/sensory/lens.js';

const frag = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform sampler2D previous;
uniform sampler2D glass;
uniform float amount;
uniform float gain;
uniform float focus;
uniform float echo;
uniform float damage;
uniform vec2 resolution;
uniform float time;
uniform float glitch;
uniform float fade;
uniform float exposure;
uniform float stress;
uniform float white;
uniform float whitePeak;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 tone(vec3 c) {
  c *= exposure * gain;
  c = c / (1.0 + c * 0.55);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 cc = vUv - 0.5;
  float r2 = dot(cc, cc);
  vec2 uv = 0.5 + cc * (1.0 + 0.07 * r2 + 0.05 * r2 * r2) * 0.975;
  uv = mix(vUv, uv, amount);
  float fault = glitch * damage;

  float line = floor(uv.y * resolution.y);
  float frame = floor(time * 30.0);
  float jit = (hash(vec2(line, frame)) - 0.5) * 0.0012 * (1.0 + fault * 12.0 + stress * 2.0);

  // 화면을 타고 내려오는 트래킹 띠
  float bandPos = 1.0 - fract(time * 0.06);
  float band = 1.0 - smoothstep(0.0, 0.035, abs(uv.y - bandPos));
  jit += band * (hash(vec2(line, time)) - 0.5) * 0.018;

  // 큰 글리치 블록
  float by = floor(uv.y * 22.0);
  float gf = floor(time * 14.0);
  float blk = step(1.0 - fault * 0.4 - stress * 0.04, hash(vec2(by, gf)));
  jit += blk * (hash(vec2(by, gf + 7.0)) - 0.5) * 0.09 * damage;
  uv.x += jit * amount;

  float ca = (0.0012 + fault * 0.009 + stress * 0.002) * amount;
  vec3 col;
  col.r = texture2D(tDiffuse, uv + vec2(ca, 0.0)).r;
  col.g = texture2D(tDiffuse, uv).g;
  col.b = texture2D(tDiffuse, uv - vec2(ca * 1.4, 0.0)).b;
  float blur = focus * amount;
  vec2 px = vec2((1.4 + blur * 4.0) / resolution.x, 0.0);
  vec3 bleed = texture2D(tDiffuse, uv + px).rgb + texture2D(tDiffuse, uv - px).rgb;
  col = mix(col, bleed * 0.5, 0.23 * amount + blur * 0.28);
  if (blur > 0.01) {
    vec2 py = vec2(0.0, blur * 3.0 / resolution.y);
    col = mix(col, 0.5 * (texture2D(tDiffuse, uv + py).rgb + texture2D(tDiffuse, uv - py).rgb), blur * 0.43);
  }
  if (echo > 0.002) col = mix(col, texture2D(previous, uv).rgb, echo * amount);
  float drops = texture2D(glass, vUv).r * amount * (0.017 + 0.25 * focus);
  col = col * (1.0 - drops) + vec3(drops * 0.15);
  col += clamp(bleed - 2.3, 0.0, 3.0) * 0.04 * amount;

  col = tone(col);
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(l), amount * (0.18 + stress * 0.25));
  col = mix(col, col * vec3(1.03, 1.0, 0.92) + vec3(0.03, 0.026, 0.035), amount);

  col *= 1.0 + amount * 0.073 * (sin(vUv.y * resolution.y * 3.14159) - 1.0);
  float n = hash(vUv * resolution + fract(time * 7.13) * 91.0);
  col += amount * (n - 0.5) * (0.04 + (1.0 - l) * 0.05 + fault * 0.4 + stress * 0.05);
  float sl = step(0.996 - fault * 0.06, hash(vec2(floor(vUv.y * resolution.y * 0.5), frame)));
  col = mix(col, vec3(hash(vUv + time)), sl * 0.55 * amount * damage);
  col += band * 0.035 * amount;

  float vig = smoothstep(0.22, 0.82, length(cc * vec2(1.0, 1.2)));
  col *= 1.0 - 0.52 * vig * amount;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0);
  col = mix(col, vec3(1.0, 0.98, 0.94) * whitePeak, white);
  gl_FragColor = vec4(col * fade, 1.0);
}
`;

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export class VHS {
  constructor(renderer) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.tracking = new Tracking();
    this.uniforms = {
      amount: { value: 1 },
      gain: { value: 1 },
      focus: { value: 0 },
      echo: { value: 0 },
      damage: { value: 1 },
      glass: { value: lensMask() },
      previous: { value: this.rt.texture },
      tDiffuse: { value: this.rt.texture },
      resolution: { value: new THREE.Vector2(4, 4) },
      time: { value: 0 },
      glitch: { value: 0 },
      fade: { value: 1 },
      exposure: { value: 1 },
      stress: { value: 0 },
      white: { value: 0 },
      whitePeak: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, depthTest: false });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.configure({});
  }

  configure({ quality = 1, vhs = 1, impact = 1, comfort, reduceFlash }) {
    this.motion = comfort ? 0 : 1;
    this.impact = impact;
    this.reduceFlash = !!reduceFlash;
    this.uniforms.whitePeak.value = reduceFlash ? 0.15 : 1;
    this.uniforms.amount.value = vhs * (comfort ? 0.45 : 1);
    this.uniforms.damage.value = impact * (reduceFlash || comfort ? 0.12 : 1);
    const echo = quality > 0 && !comfort && !reduceFlash && vhs > 0;
    if (echo && !this.prev) {
      this.prev = this.rt.clone();
      this.tracking.time = -1;
    } else if (!echo && this.prev) {
      this.prev.dispose();
      this.prev = null;
    }
    if (quality !== this.quality) {
      this.quality = quality;
      if (this.width) this.setSize(this.width, this.height);
    }
  }

  setImpact(amount) {
    this.tracking.hit = Math.max(this.tracking.hit, THREE.MathUtils.clamp(amount, 0, 1));
  }

  set(name, value) {
    this.uniforms[name].value = value;
  }

  setSize(w, h) {
    this.width = w;
    this.height = h;
    const rh = Math.max(1, Math.min(h, [288, 432, 648][this.quality] ?? 432));
    const rw = Math.max(1, Math.round((rh * w) / Math.max(1, h)));
    this.rt.setSize(rw, rh);
    this.prev?.setSize(rw, rh);
    this.tracking.time = -1;
    this.uniforms.resolution.value.set(rw, rh);
  }

  render(scene, camera, moving = true) {
    const r = this.renderer;
    if (moving && this.tracking.expose(this, camera)) {
      r.setRenderTarget(this.rt);
      r.render(scene, camera);
    }
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }
}
