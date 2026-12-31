import * as T from 'three';
import { makeActor, canvasMap, sheetMap } from './model.js';
import { interval } from './link.js';

// 모니터의 면만 별도 그룹으로 숨기고 월드의 동적 부분을 과거 포즈로 잠시 바꾼다.
export class Feeds {
  constructor(level) {
    this.lv = level;
    this.closeup = new T.PerspectiveCamera();
    this.actor = makeActor(false);
    this.actor.root.visible = false;
    const torch = (this.torch = new T.SpotLight(0xfff1d6, 0, 12, 0.36, 0.9, 1.5));
    torch.visible = false;
    level.root.add(torch, torch.target);
    this.screens = new T.Group();
    this.lv.root.add(this.screens, this.actor.root);
    this.targets = new Map();
    this.sync = canvasMap(320, 240, (c) => {
      c.fillStyle = '#101c22';
      c.fillRect(0, 0, 320, 240);
      c.fillStyle = '#bae5ff';
      c.font = 'bold 31px sans-serif';
      c.fillText('동기화 중', 92, 130);
    });
    this.sheet = new T.Mesh(
      new T.PlaneGeometry(0.31, 0.46),
      new T.MeshBasicMaterial({ map: sheetMap(), fog: false }),
    );
    this.sheet.visible = false;
    level.game.camera.add(this.sheet);
    this.final = this.add('final', 0, 0, -0.52, 0.94);
    this.final.visible = false;
    this.final.material.depthTest = false;
    this.final.renderOrder = 200;
    this.final.material.transparent = true;
    level.game.camera.add(this.final);
  }
  add(id, x, y, z, w, angle = 0) {
    if (!this.targets.has(id))
      this.targets.set(id, new T.WebGLRenderTarget(id === 'final' ? 512 : 256, id === 'final' ? 384 : 192));
    const material = new T.ShaderMaterial({
      uniforms: { feed: { value: this.sync } },
      vertexShader:
        'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        varying vec2 st;uniform sampler2D feed;
        void main(){
          vec2 p=st-.5;vec2 uv=.5+p*(1.+.12*dot(p,p));
          float k=dot(texture2D(feed,uv).rgb,vec3(.25,.65,.1));
          float tube=(1.-smoothstep(.48,.52,max(abs(uv.x-.5),abs(uv.y-.5))))*(1.-dot(p,p));
          float v=(.028+sqrt(k)*1.48)*tube*(.89+.11*sin(st.y*470.));
          gl_FragColor=vec4(vec3(.66,.94,1.07)*v,1.);
        }`,
    });
    const m = new T.Mesh(new T.PlaneGeometry(w, w * 0.75), material);
    m.userData.feed = id;
    m.position.set(x, y, z);
    m.rotation.y = angle;
    this.screens.add(m);
    return m;
  }
  draw(game) {
    const { stage, player, entity, camera } = game;
    const { link, plan, view } = this.lv;
    if (!link.input || !game.state.live || this.disabled) return;
    const { renderer: r, scene } = stage;
    const shot = game.mode === 'cut',
      end = game.mode === 'signOff';
    this.final.visible = end || (shot && game.state.t > 0.85);
    if (this.final.visible) this.final.scale.setScalar(Math.min(1, camera.aspect * 0.71));
    const ids = new Set();
    camera.updateMatrixWorld();
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    if (this.final.visible) ids.add('final');
    else
      for (const m of this.screens.children) {
        m.updateWorldMatrix(true, false);
        if (camera.position.distanceToSquared(m.position) < 170 && frustum.intersectsObject(m))
          ids.add(m.userData.feed);
      }
    if (!ids.size) return;
    // 큐시트가 닿는 순간에는 주 카메라의 포즈를 그대로 유지한다.
    if (shot && !this.final.visible) return;
    const hand = player.hand.visible,
      sheet = this.sheet.visible,
      prev = r.getRenderTarget();
    const flash = player.flashlight;
    const far = scene.fog.far;
    try {
      this.screens.visible =
        this.sheet.visible =
        this.final.visible =
        player.hand.visible =
        flash.beam.visible =
        flash.spill.visible =
          false;
      for (const id of ids) {
        const live = id === 'input',
          ref = id === 'final' && shot ? link.last || link.output : live ? link.input : link.output;
        if (!ref) continue;
        const insert = end && id === 'final' && game.state.drag;
        const cam = id === 'desk' || live ? 2 : ref.camera;
        const rt = this.targets.get(id);
        let cameraView = insert ? plan.insert : plan.cameras[cam];
        const serial = Math.floor(ref.tick / interval) + ':' + (insert ? 'insert' : cam);
        if (rt.serial === serial) continue;
        // 송출이 이미 본 피사체에 한해서만 같은 렌즈 위치에서 확대한다.
        // 촬영 판정용 카메라와 원본 포즈는 건드리지 않는다.
        const zoom = !insert && ref.seen && (id === 'program' || id === 'final');
        if (zoom) {
          const p = ref.p;
          const close = this.closeup.copy(cameraView);
          const range = Math.hypot(close.position.x - p.x, close.position.z - p.z);
          close.lookAt(p.x, 1.05 - 0.39 * p.crouch, p.z);
          close.fov = Math.min(close.fov, T.MathUtils.radToDeg(2 * Math.atan2(2.15, range)));
          close.updateProjectionMatrix();
          cameraView = close;
        }
        rt.serial = serial;
        rt.sampleTick = ref.tick;
        this.actor.root.visible = !insert;
        this.actor.apply(ref.p);
        const p = ref.p;
        this.torch.visible = !!p.flash;
        this.torch.intensity = p.flash && !insert ? 26 : 0;
        this.torch.position.set(p.x, 1.53 - p.crouch * 0.56, p.z);
        this.torch.target.position
          .copy(this.torch.position)
          .add(new T.Vector3(0, 0, -1).applyEuler(new T.Euler(p.pitch, p.yaw, 0, 'YXZ')));
        entity.mesh.visible = !insert;
        entity.rig.apply(ref.e);
        view.apply(ref, zoom ? p : cameraView.position, true);
        // 장거리 중계 렌즈의 대비는 게임 카메라와 별도로 유지한다.
        scene.fog.far = zoom ? 85 : far;
        r.setRenderTarget(rt);
        r.render(scene, cameraView);
        for (const m of id === 'final' ? [this.final] : this.screens.children) {
          if (m.userData.feed === id) m.material.uniforms.feed.value = rt.texture;
        }
      }
    } finally {
      scene.fog.far = far;
      r.setRenderTarget(prev);
      this.actor.root.visible = false;
      this.torch.visible = false;
      this.torch.intensity = 0;
      this.screens.visible = flash.beam.visible = flash.spill.visible = true;
      this.sheet.visible = sheet;
      this.final.visible = end || (shot && game.state.t > 0.85);
      player.hand.visible = hand;
      entity.mesh.visible = true;
      entity.syncMesh();
      view.apply(link.input, camera.position, false);
    }
  }
  dispose() {
    this.lv.root.add(this.sheet, this.final);
    for (const rt of this.targets.values()) rt.dispose();
    this.sync.dispose();
  }
}
