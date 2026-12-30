import * as THREE from 'three';

// Water beads and old cleaning marks on the glass. One tiny fixed mask per
// camera, independent of the level seed and the gameplay random stream.
export function lensMask() {
  const w = 256,
    h = 144;
  const data = new Uint8Array(w * h);
  let seed = 314;
  const roll = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 154; ++i) {
    const cx = roll() * w,
      cy = roll() * h;
    const rx = 1 + 10 * roll() ** 4;
    const ry = rx * (0.87 + 0.46 * roll());
    const gain = 0.4 + roll() * 0.6;
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(h - 1, cy + ry); ++y) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(w - 1, cx + rx); ++x) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const ring = Math.max(0, 1 - Math.abs(d - 0.69) * 3.4);
        const drop = (ring * 170 + Math.max(0, 1 - d) * 74) * gain;
        data[y * w + x] = Math.min(255, data[y * w + x] + drop);
      }
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export class Tracking {
  constructor() {
    this.lastView = new THREE.Quaternion();
    this.time = -1;
    this.hit = 0;
    this.light = 1;
    this.frameHeld = false;
  }

  // A second render target is only needed for the ghost of the previous
  // exposure. Rotate the targets instead of copying the framebuffer.
  expose(vhs, camera) {
    const u = vhs.uniforms;
    const now = u.time.value;
    const dt = THREE.MathUtils.clamp(now - this.time, 0, 0.1);
    const angle = camera.quaternion.angleTo(this.lastView);
    const loaded = camera.userData.tape !== this.level;
    const first = this.time < 0 || loaded;
    this.level = camera.userData.tape;
    if (loaded) this.hit = 0;
    const motion = first || angle > 0.58 ? 0 : Math.min(1, angle * 10);
    const focus = this.hit * vhs.impact * vhs.motion;
    const luminance = camera.userData.light ?? 1;
    this.light += (luminance - this.light) * (first ? 1 : 1 - Math.exp(-dt * 2.3));
    u.gain.value = 1 + (0.6 - this.light) * 0.14 * u.amount.value;
    u.focus.value = focus;
    u.echo.value = vhs.prev ? Math.min(0.18, 0.12 * motion * vhs.motion + focus * 0.09) : 0;
    this.hit = Math.max(0, this.hit - dt * 2.6);
    this.time = now;
    this.lastView.copy(camera.quaternion);
    // Hold only one source frame at the peak of severe tracking damage.
    this.frameHeld =
      !first &&
      !this.frameHeld &&
      dt < 0.04 &&
      focus * u.amount.value > 0.42 &&
      u.glitch.value > 0.65 &&
      !vhs.reduceFlash &&
      Math.floor(now * 30) % 5 === 0;
    if (vhs.prev && !this.frameHeld) {
      const tmp = vhs.prev;
      vhs.prev = vhs.rt;
      vhs.rt = tmp;
    }
    u.tDiffuse.value = vhs.rt.texture;
    u.previous.value = first || !vhs.prev ? vhs.rt.texture : vhs.prev.texture;
    return !this.frameHeld;
  }
}
