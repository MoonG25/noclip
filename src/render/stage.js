// 무대: 렌더러, 장면, 카메라, VHS 화면
import * as THREE from 'three';
import { VHS } from './vhs.js';

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 80);
    this.scene.add(this.camera);
    this.vhs = new VHS(this.renderer);
    this.stale = true; // 장면을 다시 그려야 하는가
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.vhs.setSize(innerWidth, innerHeight);
    this.stale = true;
  }

  setAir({ color, near, far }) {
    this.scene.fog = new THREE.Fog(color, near, far);
    this.scene.background = new THREE.Color(color);
    this.stale = true;
  }

  // 장면의 셰이더를 한꺼번에 컴파일해 둔다. 그리면서 하나씩 만들면 첫 프레임이 길게 멈춘다
  precompile() {
    this.renderer.setRenderTarget(this.vhs.target);
    this.renderer.compile(this.scene, this.camera);
  }

  // moving 이 아니면 (일시정지·사망 화면) 마지막 장면은 두고 테이프 잡음만 다시 그린다
  render(moving) {
    if (moving || this.stale) {
      this.renderer.setRenderTarget(this.vhs.target);
      this.renderer.render(this.scene, this.camera);
      this.stale = false;
    }
    this.vhs.play();
  }
}
