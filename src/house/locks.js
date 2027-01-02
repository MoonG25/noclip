import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floorAt } from './map.js';
import { texture } from './studio.js';
import { panelling } from './timber.js';
import { timberShader } from './timberGrain.js';
import { impression } from './service.js';
import { leafAngle, leafSides } from './doorLeaf.js';

// Batch by moving part. Both the key bow and the escutcheon use the same trefoil.
function craft(parent) {
  const batches = new Map();
  function part(mat, shape, x, y, z) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(shape.translate(x, y, z));
  }
  function box(mat, x, y, z, w, h, d) {
    part(mat, new T.BoxGeometry(w, h, d), x, y, z);
  }
  function bow(mat, x, y, z, r) {
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      part(mat, new T.TorusGeometry(r, r * .29, 6, 18), x + Math.sin(a) * r, y + Math.cos(a) * r, z);
    }
  }
  function finish() {
    for (const [mat, pieces] of batches) {
      parent.add(new T.Mesh(mergeGeometries(pieces), mat));
      for (const geo of pieces) geo.dispose();
    }
  }
  return { box, part, bow, finish };
}

// Even moving leaves get the same physical grain coordinates as fixed work.
function leafBoards(parent, material, width, h, secret) {
  const parts=[];
  const add=(x,y,z,w,H,d,tint)=>parts.push({x,y,z,w,H,d,tint});
  if(secret) {
    panelling((x,y,z,...part)=>add(x+width/2,y,z,...part),width,0,h);
  } else {
    const boards=8;
    add(width/2,h/2,0,width,h,.135,0x21140f);
    for(let i=0;i<boards;i++) {
      add((i+.5)*width/boards,h/2,0,width/boards-.006,h,.18,i%3?0x593627:0x4b2b1b);
    }
    for(const side of [-1,1]) for(const y of [.17,h-.17])
      add(width/2,y,side*.1,width-.01,.16,.049,0x82593a);
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,parts.length);
  const M=new T.Matrix4(), color=new T.Color();
  parts.forEach(({x,y,z,w,H,d,tint},i)=>{
    mesh.setMatrixAt(i,M.makeScale(w,H,d).setPosition(x,y,z));
    mesh.setColorAt(i,color.setHex(tint));
  });
  parent.add(mesh);
}

export function locks({ root, map, game, escape, view }) {
  const metal = (color, emissive = 0) => new T.MeshPhongMaterial({ color, emissive, specular: 0xeeddae, shininess: 24 });
  const brass = metal(0xd29649, 0x331d05), iron = metal(0x717a80, 0x181c23);
  iron.specular.setHex(0x868d90);
  const strap = new T.MeshPhongMaterial({color:0x302e2d,specular:0x59524d,shininess:18});
  const dark = new T.MeshLambertMaterial({ color: 0x150e0a });
  const tex=view.tex || texture;
  const oak = new T.MeshLambertMaterial({ map: tex('wood') });
  timberShader(oak);
  const glintMap = tex('light');
  const leaves = [], keys = [], dir = new T.Vector3(), to = new T.Vector3();
  for (const [name, door] of Object.entries(map.doors)) {
    const frame = new T.Group(), gate = name === 'gate', secret = name === 'secret';
    root.add(frame);
    frame.position.set(door.x, floorAt(door), door.z);
    frame.rotation.y = Math.atan2(door.approach.x - door.x, door.approach.z - door.z);
    const width = Math.max(door.w, door.d) / (gate ? 2 : 1), h = door.height;
    for (const s of leafSides(door)) {
      const leaf = new T.Group();
      frame.add(leaf);
      leaf.position.x = -s * width * (gate ? 1 : .5);
      leaf.scale.x = s;
      leaves.push({ name, leaf, s });
      const { box, part, bow, finish } = craft(leaf);
      const cx = width / 2;
      leafBoards(leaf,oak,width,h,secret);
      if (!secret) {
        for (const y of gate ? [.46,1.95,h-.46] : [.37,h-.37]) {
          for (const face of [-1,1]) {
            const z=.114*face;
            box(strap,cx-.084,y,z,width-.168,.126,.046);
            part(strap,new T.BoxGeometry(.16,.16,.05).rotateZ(Math.PI/4),width-.178,y,z);
            part(strap,new T.CylinderGeometry(.056,.056,.31,10),.038,y,z);
            for(const dy of [-.138,.138])
              part(brass,new T.CylinderGeometry(.061,.061,.027,10),.038,y+dy,z);
            for (let x=.18;x<width-.12;x+=.337)
              part(brass,new T.SphereGeometry(.022,6,4),x,y,.14*face);
          }
        }
      }
      const x = width - .27;
      if (secret) {
        for(const y of [.46,h-.46]){
          part(strap,new T.CylinderGeometry(.031,.03,.263,10),.019,y,-.147);
          box(strap,.133,y,-.147,.233,.063,.025);
          for(const dx of [.061,.145,.205])part(dark,new T.SphereGeometry(.012,6,4),dx,y,-.162);
          for(const [dx,d] of [[.009,.212],[.026,.093],[.018,.134]]){
            part(dark,new T.SphereGeometry(1,6,5).scale(.005,d/2,.004),dx,y-.093-d/2,-.135);
          }
        }
        for(let j=0;j<9;j++)box(strap,x-.066+j*.016,1.318-.014*Math.cos(j),.104,.003,.021+.009*(j%3),.005);
        part(strap,new T.CircleGeometry(.134,8),x,1.456,.109);
        bow(brass, x, 1.44, .132, .061);
        part(dark, new T.CircleGeometry(.03, 16), x, 1.44, .152);
        box(dark, x, 1.4, .151, .032, .08, .012);
      } else if (gate) {
        for (const face of [-1,1]) {
          box(strap,x,1.41,.108*face,.218,.417,.039);
          part(brass,new T.TorusGeometry(.121,.021,6,18),x,1.39,.192*face);
          box(brass,x,1.52,.14*face,.09,.102,.15);
          part(dark,new T.CircleGeometry(.037,10).rotateY(face>0?0:Math.PI),x,1.335,.132*face);
          box(dark,x,1.286,.132*face,.029,.077,.012);
        }
      } else {
        box(strap,width-.36,1.29,.109,.72,.205,.035);
        box(iron,width-.36,1.29,.162,.74,.079,.078);
        for(const X of [width-.11,width-.57]) {
          box(brass,X,1.29,.171,.072,.19,.116);
          for(const s of [-1,1]) part(strap,new T.SphereGeometry(.014,6,4),X,1.29+s*.071,.231);
        }
        box(iron,width-.38,1.29,.229,.068,.064,.1);
        part(iron,new T.SphereGeometry(.068,10,6),width-.38,1.29,.302);
      }
      finish();
    }
    if (secret) {
      const wear = new T.MeshLambertMaterial({ color: 0xe8c694, transparent: true, opacity: .39,
        side:T.DoubleSide, depthWrite: false });
      const {part,finish}=craft(frame);
      for (const [offset,d,a,length] of [[.08,.033,.09,.96],[.136,.008,.11,.74],[.185,.04,.09,.59],
        [.185,.038,.71,.29],[.228,.012,.09,.69],[.31,.006,.09,.38]]) {
        const arc = new T.RingGeometry(width-offset-d,width-offset,32,1,a,length);
        part(wear,arc.rotateX(Math.PI/2),-width/2,.025,0);
      }
      finish();
    }
  }
  for (const name of ['brass', 'iron']) {
    const key = new T.Group(), q = map[name], mat = name === 'iron' ? iron : brass;
    root.add(key);
    key.position.set(q.x, q.y - .021, q.z);
    key.rotation.set(-Math.PI / 2, 0, .46);
    key.scale.setScalar(name === 'iron' ? 1.42 : 1);
    impression(root,key,name==='iron');
    const { box, part, bow, finish } = craft(key);
    if (name === 'brass') bow(mat, -.1, 0, 0, .034);
    else part(mat, new T.TorusGeometry(.069, .016, 8, 20), -.1, 0, 0);
    part(mat, new T.CylinderGeometry(.014, .014, .24, 10).rotateZ(Math.PI / 2), .052, 0, 0);
    for (const x of [.104, .15]) box(mat, x, -.031, 0, .026, .052, .024);
    finish();
    const glint = new T.Sprite(new T.SpriteMaterial({
      map: glintMap, blending: T.AdditiveBlending, depthWrite: false, color: name === 'iron' ? 0xd2efff : 0xffe1a0,
    }));
    glint.position.z = .033;
    key.add(glint);
    keys.push({ name, key, q, glint });
  }
  return function update(now) {
    for (const { name, leaf, s } of leaves) {
      const t = escape.motion[name];
      leaf.rotation.y = leafAngle(t, s);
    }
    game.camera.getWorldDirection(dir);
    for (const { name, key, q, glint } of keys) {
      key.visible = !escape[name];
      if (!key.visible) continue;
      to.copy(key.position).sub(game.camera.position);
      glint.visible = game.player.flashlight.intensity > 0 && to.length() < 12 &&
        dir.dot(to.normalize()) > .91 && map.ray(game.camera.position, key.position);
      if (glint.visible) {
        const near=Math.min(1,game.camera.position.distanceTo(key.position)/4);
        glint.material.opacity=.35+.63*near;
        glint.scale.setScalar(.07 + .34 * near * Math.max(0, Math.cos(now * .08 + q.x)) ** 12);
      }
    }
  };
}
