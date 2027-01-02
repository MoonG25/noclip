import * as T from 'three';
import { turn } from './hunt.js';
import { attacks, strikePoint, strikeBody } from './combat.js';
import { texture } from './studio.js';
import { residentModel } from './residentModel.js';
import { clamp, floorAt, D } from './map.js';
import { stance } from './residentGait.js';
import { rainExposure } from './rainExposure.js';
const vec = (...args) => new T.Vector3(...args),
  up = vec(0, 1, 0), axis = vec();
const ease = n => (n=clamp(n),n*n*(3-2*n));
// Two rigid links. Project the pole onto the plane perpendicular to the reach.
function joint(a, b, pole, r, s) {
  const dir = axis.subVectors(b,a),
    d = clamp(dir.length(), Math.abs(r - s) + 0.001, r + s - 0.0001);
  dir.normalize();
  b.copy(a).addScaledVector(dir, d);
  const along = (r * r - s * s + d * d) / (2 * d);
  return pole
    .addScaledVector(dir, -pole.dot(dir))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, r * r - along * along)))
    .addScaledVector(dir, along)
    .add(a);
}
export function actor(e, makeTexture=texture) {
  const root = (e.mesh = new T.Group());
  const {pelvis,torso,skull,eyes,limbs,express,cloth} = residentModel(root,makeTexture('knit'));
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.57, 1.42),
    new T.MeshBasicMaterial({ map: makeTexture('shadow'), transparent: true, depthWrite: false, opacity: 0.88 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);
  const hold=vec(),origin=vec(),world=vec(),interior=vec(),wrist=vec();
  const pose={}, target=vec();
  let heldSide, heldAt=-100, heldYaw;
  function update(end = 0) {
    const p = e.pos,
      base = floorAt(p),
      phase = (e.stride * Math.PI) / 0.99,
      t = e.now / 60,
      age = e.age;
    const spotted=e.now-(e.spottedAt??-100);
    const breath=Math.sin(Math.PI*clamp(spotted/24));
    const rain=rainExposure(p,base);
    cloth.color.setRGB(1-.37*rain,1-.29*rain,1-.19*rain);
    cloth.shininess=5+29*rain;
    cloth.specular.setRGB(.004+rain*.042,.003+rain*.043,.002+rain*.045);
    const kind=e.attackKind??'lunge', spec=attacks[kind], high=kind==='high';
    const attack=e.state==='덮침', caught=e.state==='포획';
    const miss=e.state==='헛손질'?1-clamp(age/spec.recover):0;
    const strikeAge=caught?(e.contactAge??spec.first):miss?spec.last:age;
    const blend=caught?1-ease(end*1.6):attack?1:miss?1-ease(age/18):0;
    if(blend)strikeBody(strikeAge,kind,e.attackSide,pose);
    const run=attack || caught ? kind==='lunge'?ease((strikeAge-spec.drive+3)/3)*blend:0 : clamp(e.speed/4.8);
    const search=+(e.state==='수색'), load=blend*ease(strikeAge/14);
    const reach=blend?pose.reach*blend:0;
    const inhale=attack?Math.sin(Math.PI*clamp(age/spec.lock)):0;
    // One compression on the in-breath, a reflex closure on release.
    const press=attack?ease(age/15)*(1-ease((age-26)/13)):0;
    const blink=miss?ease(age/4)*(1-ease((age-5)/6)):0;
    express(Math.max(inhale,breath),press,blink);
    const door = e.map.posts.some((a) => a.f === p.f && D(a, p) < 1.23) ? 1 : 0;
    const pivot = e.pivot;
    if(pivot){
      heldSide=pivot.sign;
      heldYaw=pivot.start+heldSide*Math.PI/2;
      heldAt=e.now;
      hold.set(pivot.post.x+.104*Math.sin(pivot.start),base+1.146,
        pivot.post.z+.104*Math.cos(pivot.start));
    }
    const grip = pivot ? (e.state === '난간' ? 1 : ease(age / 18)) : (1-blend)*(1-ease((e.now-heldAt)/9));
    const scan = search * (0.5 + 0.5 * Math.sin(age * 0.06));
    const ySwing=Math.sin(phase);
    const current=e.path[0], next=e.path[1];
    const bend=next&&D(p,current)<1.3?clamp(turn(e.yaw,Math.atan2(next.x-p.x,next.z-p.z)),-1,1):0;
    // The eyes catch the initial target first. Neck and shoulders join
    // several ticks later. Turns are anticipated from the known route only.
    const torsoDelay=ease((spotted-3)/14);
    const aim=e.look;
    const locking=heldSide||0;
    const yaw=clamp(aim*.27,-.4,.4)*torsoDelay+
      .14*Math.cos(phase)*run*(1-grip)-.17*locking*grip;
    for(const eye of eyes){
      eye.rotation.y=clamp(.32*(aim-yaw)*(1-torsoDelay),-.29,.29);
      eye.rotation.x=.025+.115*scan+.087*load-.09*breath;
    }
    let y =
      1.018 -
      0.061 * run -
      0.042 * run * Math.max(0,Math.sin(2*phase)) -
      0.14 * scan -
      0.073 * load -
      0.112 * miss -
      0.038 * grip -
      0.036 * breath;
    root.position.set(p.x, base, p.z);
    root.rotation.y = e.yaw;
    const sway=(.024*ySwing*run+.014*locking*grip)*(1-blend);
    if(blend)y+=(pose.y-y)*blend;
    // Lower the pelvis when the planted ankle on a lower tread would
    // otherwise force an extended leg to drift off the ground.
    for(const o of limbs){
      stance(e,o,base,run,load,clamp(end*1.6));
      const f=o.foot.position;
      const dx=f.x-sway-o.s*.122;
      y=Math.min(y,f.y+.098+Math.sqrt(1.044**2-f.z*f.z-dx*dx));
    }
    pelvis.position.set(sway,y,0);
    pelvis.rotation.set(.029,-.083*run*Math.cos(phase),-.03*run*ySwing);
    torso.position.set(sway,y+.007*Math.cos(t*5)+.028*inhale+.032*breath,.018-.048*inhale+.055*reach);
    torso.rotation.set(
      0.058 +
        0.215 * run +
        0.31 * scan +
        0.145 * load +
        0.186 * reach +
        (kind==='lunge'?.72:.36) * miss +
        0.078 * door +
        0.072 * breath -.077 * inhale,
      yaw,
      -.039-.057*ySwing*run-locking*grip*.134+.084*search-.073*bend*run,
      'YXZ',
    );
    if(blend){
      torso.position.lerp(target.set(0,pose.y,pose.z),blend);
      torso.rotation.x+=(pose.pitch-torso.rotation.x)*blend;
      torso.rotation.y+=(pose.twist-torso.rotation.y)*blend;
      torso.rotation.z*=1-blend;
    }
    // Solve the horizontal heading after torso pitch and lean. The AI
    // samples this exact axis even while the shoulder winds back.
    const pitch=-torso.rotation.x*.66+.087*door+.23*scan+.02*Math.sin(t*4)
      +(high?-.4*load*(1-reach):.09*inhale);
    const delta=aim-torso.rotation.y;
    const roll=torso.rotation.z;
    const horizontal=Math.cos(delta)*Math.cos(roll)-Math.sin(delta)*Math.sin(torso.rotation.x)*Math.sin(roll);
    const forward=-Math.sin(delta)*Math.cos(torso.rotation.x);
    const vertical=-Math.cos(delta)*Math.sin(roll)-Math.sin(delta)*Math.sin(torso.rotation.x)*Math.cos(roll);
    const glance=Math.atan2(-forward,horizontal)+Math.asin(clamp(
      Math.tan(pitch)*vertical/Math.hypot(horizontal,forward),-1,1));
    skull.rotation.set(
      pitch,
      glance,
      -.075+.025*Math.cos(t*2)-torso.rotation.z*.43-.13*scan,
      'YXZ',
    );
    torso.updateMatrix();
    shadow.position.set(0, 0.02, 0.17);
    shadow.visible = p.f < 2;
    for (const o of limbs) {
      const { s, foot, hand } = o;
      const forward = Math.cos(phase) * s * run;
      const hip=(o.hip??=vec()).set(s*.122+sway,y,0),
        ankle=(o.ankle??=vec()).copy(foot.position);
      ankle.y+=.098;
      const knee = joint(hip,ankle,o.knee.position.set(s*.13,0,1),.526,.52);
      o.thigh(hip, knee);
      o.leg(knee, ankle);
      const shoulder = o.shoulder.position.set(s*.263,.606,.006).applyMatrix4(torso.matrix);
      const gripping = grip>0 && s===heldSide;
      const palm = hand.position.set(
        s * (0.317 + 0.045 * run),
        y - 0.264 + 0.22 * run + 0.166 * load,
        0.156 - 0.431 * forward - 0.22 * load,
      );
      if (breath && s === 1) palm.lerp(target.set(0.34, 1.01, 0.35), breath);
      if (blend) {
        strikePoint(strikeAge,s,kind,e.attackSide,target);
        if(miss)target.y-=.48*ease(age/12);
        palm.lerp(target,blend);
      }
      if (gripping) {
        palm.lerp(interior.subVectors(hold,root.position).applyAxisAngle(up,-e.yaw),grip);
      }
      if (!gripping) {
        origin.copy(shoulder).applyAxisAngle(up,e.yaw).add(root.position);
        world.copy(palm).applyAxisAngle(up,e.yaw).add(root.position);
        if(!e.map.ray(origin,world)){
          let a=0,b=1;
          for(let i=0;i<5;i++){
            const t=(a+b)/2;
            if(e.map.ray(origin,interior.lerpVectors(origin,world,t)))a=t;
            else b=t;
          }
          palm.lerp(shoulder,1-Math.max(.04,a-.12));
        }
      }
      const elbow=joint(shoulder,palm,o.elbow.position.set(s*.48,-.87,-1),.417,.531);
      o.arm(shoulder, elbow);
      o.sleeve(elbow,wrist.lerpVectors(elbow,palm,.819));
      o.wrist(wrist.lerpVectors(elbow,palm,.79),palm);
      const grasping=!e.attackSide || e.attackSide===s;
      const extension=grasping ? reach : 0;
      hand.rotation.set(
        -extension * 1.46 - (gripping ? grip * .87 : 0) - (high ? 2.35*load*(1-reach) : 0),
        gripping ? s*.38+grip*(-s*1.83+turn(e.yaw,heldYaw)) : s*(.38-.54*reach),
        s * (.13-.87*reach),
        'YXZ',
      );
      // Opposed palms wrap the camera from either side. Roll about the
      // hand's own long axis, leaving the wrist target untouched. The
      // non-leading hand lets go slightly before the bracing hand.
      const release=caught?ease((end-(s===e.contactSide?.27:.15))/.43):0;
      const grasp=!grasping?0:caught?1-.64*release:attack?extension:miss?1-ease(age/11):0;
      if(grasp)hand.rotateY(-s*(1.67+.18*s)*grasp);
      const curl=gripping ? ease((grip-.52)/.48):0;
      for(let i=0;i<o.fingers.length;i++){
        const recoil=miss*(1-ease((age-i)/13));
        const pressure=caught&&grasping?1-.72*release:extension;
        const bias=i===4?.47:.85+.16*Math.sin(i*2+s*.8);
        o.fingers[i].rotation.x=-.36-.031*i-.96*curl-(.82*pressure+.68*recoil)*bias+
          .19*inhale+.22*miss*ease((age-i)/14);
      }
    }
  }
  return { update, root, limbs, pelvis, torso, skull, eyes, shadowMap:shadow.material.map };
}
