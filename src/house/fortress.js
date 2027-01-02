import * as T from 'three';
import { Y } from './map.js';
import { roofline } from './roofline.js';

const sides = [-1, 1], ashlar = 0xcabc9e, field = 0xaea08b, soot = 0x423b38;
const front = 42.65, tower = 43.23, porch = 44.3, inside = 41.89;

// Measured from the finished floor. Both elevations use this same schedule.
// The old lights are filled with rubble. The replacement cross windows are
// leaded, with opaque, weathered back panes, retaining the exterior sight wall.
export const southWindows = [
  [5.6, 0, .42, 'filled'], [9.8, 0, .42], [14.5, 0, .65],
  [17.3, 0, .42, 'filled'], [29.5, 0, .42], [33.5, 0, .42], [38.8, 0, .42, 'filled'],
  [5.6, 1, 1.45], [9.8, 1, 1.45], [14.5, 1, 1.85], [17.3, 1, 1.45],
  [22, 1, 3.6], [29.5, 1, 1.85], [38.8, 1, 1.45],
].map(([x, f, w, fit]) => ({
  x, f, w, fit, sill: f ? 1.05 : 1.36, head: f ? 3.2 : 2.83,
}));

function southWall({ place: b }) {
  for (const f of [0, 1]) {
    // The thickening projects toward the moat. The collision face inside the
    // house stays on the original south line, including behind the beds.
    for (const [left, right, face] of [
      [1.9, 8.2, tower], [8.2, 20.2, front], [20.2, 23.8, porch],
      [23.8, 35.8, front], [35.8, 42.1, tower],
    ]) {
      const fill = (a, c, low, high, end = face) => {
        if (c - a < .001) return;
        b((a + c) / 2, f * Y + (low + high) / 2, (inside + end) / 2,
          c - a, high - low, end - inside, face === tower ? 0x968773 : field, 'stone');
      };
      if (face === porch && !f) {
        fill(left, right, 3.35, Y, front);
        continue;
      }
      let u = left;
      for (const { x, w, sill, head, fit, f: floor } of southWindows) {
        if (x < left || x > right || floor !== f) continue;
        const l = x - w / 2, r = l + w, h = head - sill, y = f * Y + sill;
        fill(u, l, 0, Y);
        fill(l, r, 0, sill, face === porch ? front : face);
        fill(l, r, head, Y);
        u = r;
        // A stepped sill, projecting label with pendant ends, and deep jambs.
        for (const s of sides) {
          const z = s < 0 ? inside : face;
          b(x, y - .075, z, w + .44, .15, .3, ashlar, 'stone');
          b(x, y + h + .11, z, w + .56, .2, .24, ashlar, 'stone');
          for (const a of sides) {
            b(x + a * (w / 2 + .085), y + h / 2, z, .17, h, .18, ashlar, 'stone');
            b(x + a * (w / 2 + .23), y + h - .12, z, .1, .28, .24, field, 'stone');
          }
        }
        if (fit === 'filled') {
          for (let j = 0; j < 6; j++)
            b(x, y + (j + .5) * h / 6, (inside + face) / 2, w, h / 6,
              face - inside - .085 - (j % 3) * .024, j % 2 ? 0x827058 : 0x695c4d, 'stone');
          continue;
        }
        const pane = face - .28, n = w < 1 ? 1 : Math.round(w / .78);
        const tint = x === 22 ? 0xffab4d : x === 29.5 || x === 9.8 ? 0xad5728 : 0x1d242e;
        for (let i = 0; i < n; i++) {
          const X = l + (i + .5) * w / n, p = w / n;
          // Opposite faces of the same assembly pick up the cold sky and the
          // rooms' warmth respectively. Keep the lower quarries much dimmer.
          for (let j = 0; j < 3; j++) {
            const Y = y + (j + .5) * h / 3;
            const cold = [0x222f3e, 0x334258, 0x41556b][j];
            const light = [.46, 1, .64][j] * (i % 2 ? 1 : .71);
            b(X, Y, pane, p, h / 3, .022, cold, 'lit');
            b(X, Y, pane + .025, p, h / 3, .022, new T.Color(tint).multiplyScalar(light), 'lit');
          }
          if (i) b(X - p / 2, y + h / 2, pane, .102, h, .29, ashlar, 'stone');
          b(X, y + h / 2, pane, .028, h, .09, soot);
        }
        for (let j = 1; j < 6; j++) {
          const bar = j === 4 && f;
          b(x, y + h * j / 6, pane, w, bar ? .11 : .017, bar ? .31 : .1, bar ? ashlar : soot);
        }
      }
      fill(u, right, 0, Y);
    }
  }
}

// A single mesh for dressed arch blocks, soffits and spandrels. The arch axis
// runs along the gate passage or across the bridge. Joints radiate to the centre.
function arcades({ tex, root, zone }) {
  const xyz = [], uv = [], color = [];
  function span(x, spring, z, radius, rise, thickness, depth, top, cross, count) {
    function face(a, b, c, d, tint) {
      const tone = new T.Color(tint);
      for (const [u,v,w] of [a,b,c,a,c,d]) {
        xyz.push(x + (cross ? w : u), spring + v, z + (cross ? u : w));
        uv.push((u + w) * .36, (v + .54 * w) * .36);
        color.push(tone.r, tone.g, tone.b);
      }
    }
    const back = -depth / 2, front = depth / 2;
    for (let i = 0; i < count; i++) {
      const point = (j, r, w) => {
        const a = Math.PI * j / count;
        return [(radius + r) * Math.cos(a), (rise + r) * Math.sin(a), w];
      };
      const key = i === (count - 1) / 2;
      const tint = key ? 0xf4deb7 : [ashlar, 0xaa957b, 0xd8c49d, 0xb5ad97][i % 4];
      const lip = front + (key ? .14 : .07);
      for (const side of cross ? [-1, 1] : [1]) {
        const w = lip * side, f = (front - .01) * side;
        const a = point(i, thickness, f), b = point(i + 1, thickness, f);
        face(a, b, [b[0],top,f], [a[0],top,f], field);
        face(point(i, 0, w), point(i + 1, 0, w), point(i + 1, thickness, w), point(i, thickness, w), tint);
        face(a, b, point(i + 1, thickness, w), point(i, thickness, w), 0x857458);
        face(point(i, 0, w + side * .005), point(i + .045, 0, w + side * .005),
          point(i + .045, thickness, w + side * .005), point(i, thickness, w + side * .005), 0x544b3e);
      }
      const rear = cross ? -lip : back;
      face(point(i, 0, rear), point(i + 1, 0, rear), point(i + 1, 0, lip), point(i, 0, lip), tint);
    }
  }
  span(22, 3.35, (front + porch) / 2, 1.8, 1.12, .4, porch - front, 1.7, false, 17);
  for (const z of [46.5, 53.5, 60.5, 67.5]) span(22, -1.86, z, 2.87, 1.32, .38, 4.15, 1.79, true, 19);
  const geo = new T.BufferGeometry();
  for (const [k, arr, n] of [['position',xyz,3], ['uv',uv,2], ['color',color,3]])
    geo.setAttribute(k, new T.Float32BufferAttribute(arr, n));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex('stone'), vertexColors: true, side: T.DoubleSide }));
  root.add(mesh);
  zone(mesh, 'outside');
}

function gatehouse({ place: b }) {
  for (const s of sides) {
    const x = 22 + s * 2.9;
    b(x, 2.93, 43.44, 2.2, 10.14, 1.72, field, 'stone');
    for (const i of sides) {
      const X = x + i * .44;
      // Paired engaged columns by the later mason, rebuilt over the old curtain.
      for (const y of [0, 4.42]) {
        const h = y ? 3.56 : 4.36;
        b(X, y + h * .5, 44.36, .44, h - .45, .44, ashlar, 'column');
        b(X, y + .27, 44.37, .59, .54, .59, field, 'stone');
        b(X, y + .55, 44.37, .58, .1, .58, ashlar, 'column');
        b(X, y + h - .38, 44.36, .55, .16, .55, ashlar, 'column');
        b(X, y + h - .14, 44.36, .68, .29, .64, ashlar, 'stone');
      }
    }
    b(x, 4.38, 44.36, 2.26, .23, .87, ashlar, 'stone');
    b(x, 3.3, 44.3, 2.25, .15, .33, ashlar, 'stone');
    b(x, 1.68, 44.35, .34, 1.47, .16, 0x221e20);
    b(x, 1.68, 44.45, .11, 1.21, .05, 0x9b4a23, 'lit');
    b(22 + s * 10.13, 5.84, front + .24, 1.14, 3.36, .08, 0xffffff, 'banner');
    b(22 + s * 10.13, 7.54, front + .16, 1.45, .085, .42, soot);
    for (const z of [43.04, 44.18]) {
      b(22 + s * 1.92, 1.66, z, .24, 3.32, .23, ashlar, 'stone');
      b(22 + s * 1.96, 3.28, z, .32, .14, .41, ashlar, 'stone');
    }
  }
  // The lowered western and eastern shoulders frame the heraldic crest.
  // Keep the central sight line from the belfry to the far bridge lamps.
  b(22, 8.24, 43.1, 8, .48, 2.42, field, 'stone');
  for (const y of [7.99, 8.5]) b(22, y, 43.13, 8.48, .17, 2.98, ashlar, 'stone');
  for (let i = -3; i <= 3; i++) {
    const x = 22 + 1.2 * i;
    if (!i) continue;
    b(x, 8.93, 43.94, .73, .79, .74, field, 'stone');
    b(x, 9.36, 43.94, .82, .13, .83, ashlar, 'stone');
    b(x, 8.24, 44.33, .22, .22, .12, soot, 'plain', 0, 0, Math.PI / 4);
  }
  b(22, 8.14, 44.69, 1.36, 1.23, .18, 0xffffff, 'banner');
  for (const s of sides) {
    b(22 + s * .83, 8.15, 44.73, .12, 1.55, .14, ashlar, 'stone', 0, 0, s * .48);
    b(22 + s * 3.55, 9.73, 43.91, .56, .86, .56, field, 'column');
    b(22 + s * 3.55, 10.28, 43.91, .61, .62, .61, ashlar, 'ball');
  }
}

function bridge({ place: b }) {
  for (const z of [43, 50, 57, 64, 71]) {
    b(22, -1.44, z, 4.15, 2.7, 1.26, 0x897f6a, 'stone');
    for (const s of sides) {
      const x = 22 + s * 2.08;
      b(x, -1.4, z, 1.22, 2.64, 1.22, 0x706858, 'stone', Math.PI / 4);
      b(x, -1.94, z, 1.29, .66, 1.29, 0x424942, 'stone', Math.PI / 4);
      b(x, -2.27, z, 1.54, .21, 1.54, 0x353d3b, 'stone', Math.PI / 4);
      b(x, -.08, z, 1.31, .14, 1.31, ashlar, 'stone', Math.PI / 4);
      b(x, .04, z, .91, .12, .91, field, 'stone', Math.PI / 4);
    }
  }
  for (const s of sides) {
    const x = 22 + s * 1.93;
    for (let i = 0; i < 28; i++) {
      b(x, .76, 43.07 + i, .43, .09, .982, i % 4 ? 0x9e9a8c : 0x808578, 'stone');
    }
    for (const z of [44.9, 50, 57, 64]) {
      b(x, 1.17, z, .51, .12, .52, ashlar, 'stone');
      for (const a of sides) b(x + a * .136, 1.42, z, .032, .38, .085, soot);
      b(x, 1.71, z, .11, .19, .11, soot, 'column');
    }
  }
  for (const s of sides) {
    b(22 + s * 11.1, -1.51, 42.28, 18.7, 3.33, 1.86, 0x6c756b, 'stone');
    b(22 + s * 11.1, -1.95, 42.63, 18.74, .84, 1.92, 0x3a4d4a, 'stone');
    b(22 + s * 11.1, .19, 42.44, 18.8, .31, 1.79, field, 'stone');
    // Abutment and low gate piers on the far bank. Their pinpoints of light
    // are visible beyond the parapet from both ends of the high gallery.
    b(22+s*9.51,-1.31,71.5,14.8,2.72,1.94,0x766954,'stone');
    b(22+s*2.72,1.47,71.4,1.05,2.94,1.12,field,'stone');
    b(22+s*2.72,2.94,71.4,1.31,.18,1.34,ashlar,'stone');
    b(22+s*2.72,3.39,71.4,.62,.76,.62,0xe7a052,'lit');
    b(22+s*2.72,3.79,71.4,.82,.12,.82,soot);
    b(22+s*9.83,.56,71.4,13.34,1.12,.7,field,'stone');
    b(22+s*9.83,1.17,71.4,13.37,.12,.86,ashlar,'stone');
    b(22+s*20.75,-1.24,22,1.48,2.7,41.08,0x776c56,'stone');
  }
  b(22,-1.24,1.25,42.98,2.7,1.48,0x776c56,'stone');
}

// The watch rooms belong to the playable wall walk. Only their stone hoods,
// copings and turrets live here. No solid tower intersects a traversable level.
function crown(b, x, z, y, size, n, stone) {
  const pitch = (size - .74) / (n - 1);
  b(x, y, z, size, .25, size, stone, 'stone');
  b(x, y + .16, z, size + .22, .12, size + .22, ashlar, 'stone');
  b(x, y + .24, z, size - .96, .07, size - .96, 0x48535c);
  for (const sign of sides) for (const vertical of [false, true]) {
    const row = (u, v, h, W, D, H, c) =>
      b(x + (vertical ? v : u), y + h, z + (vertical ? u : v),
        vertical ? D : W, H, vertical ? W : D, c, 'stone');
    const edge = sign * (size / 2 - .37);
    row(0,edge,.41,size - (vertical ? 1.46 : 0),.7,.38,stone);
    for (let i=0; i<n; i++) {
      const u = (i - (n-1)/2)*pitch;
      if (i===0 || i===n-1) {
        if (vertical) continue;
      }
      row(u, edge, .99, .78, .7, .81, stone);
      row(u, edge, 1.44, .89, .81, .12, ashlar);
      // Two stepped corbels under the oversailing battlement.
      row(u, edge, -.23, .41, .51, .34, ashlar);
      row(u, edge - sign*.11, -.52, .28, .48, .32, stone);
    }
  }
}

function towers({ place: b, glow }) {
  for (const s of sides) {
    const left = s < 0, x = left ? 5 : 39;
    const stone = left ? 0x968976 : 0xb1a08a;
    // A library belvedere and a taller chapel turret rise out of the south roof.
    const y = left ? 14.5 : 16.35;
    b(x, (12+y)/2, 39.69, 6.68, y-12, 7.12, stone, 'stone');
    crown(b,x,39.69,y,7.59,5,stone);
    // The west stair turret has a spire. The other has an open parapet.
    const tx = x + 1.58*s, tz = 37.88;
    b(tx, y + 1.86, tz, 2.45, 3.74, 2.45, field, 'stone');
    b(tx, y + 3.79, tz, 2.66, .29, 2.66, ashlar, 'stone');
    b(tx, y + 2.51, tz + 1.24, .21, 1.37, .04, 0x1b1722);
    if (!left) crown(b, tx, tz, y+3.97, 2.65, 2, field);
    for (const i of sides) {
      const X = x + i * 1.57;
      const h = left ? 1.35 : 2.1;
      b(X, y - .72 - h/2, 43.26, .64, h, .09, 0x201e21);
      b(X, y - .72 - h/2, 43.33, .29, h-.2, .05, s*i>0 ? 0xcb7138 : 0x252832, 'lit');
      b(X, y - .82 - h, 43.33, .9, .17, .32, ashlar, 'stone');
      b(X, y - .61, 43.33, .98, .19, .35, ashlar, 'stone');
      b(X, y - .72 - h/3, 43.37, .43, .07, .11, soot);
    }
    // Quoin blocks sit entirely outside the triple height east window.
    b(x+s*3.18, 6.02, 41.12, .3, 12.03, 4.22, stone, 'stone');
    for(let i=0;i<Math.floor(y/.64);i++) {
      const d=i%2 ? .47 : .84;
      b(x+s*(3.48-d/2), i*.64+.32, 43.08, d, .632, .71, i%3?ashlar:field,'stone');
    }
    // The northern pair frame the patrol path rather than filling it.
    if (!left) b(x,20.42,5,6.04,.85,6.04,stone,'stone');
    crown(b,x,5,left ? 20.07 : 20.9,6.68,5,stone);
    const point = left ? 22.5 : 22.95;
    b(x+s*1.57,point,3.5,2.17,4.6,2.17,stone,'stone');
    b(x+s*1.57,point+.94,4.6,.22,1.37,.06,0x1b1722);
    b(x+s*1.57,point+2.26,3.5,2.47,.23,2.47,ashlar,'stone');
    if(left) crown(b,x+s*1.57,3.5,point+2.46,2.47,2,stone);
    // Buttresses run up from the water, between the chapel and library lights.
    for (const a of [9.35,13.35]) {
      const X=22+s*a;
      b(X,1.93,42.94,.74,3.34,.66,field,'stone');
      b(X,3.77,42.81,.86,.23,.93,ashlar,'stone',0,.44);
      b(X,.69,43.06,1.13,.93,.94,field,'stone');
    }
    for (const h of [3.91,7.96,11.85]) {
      b(x,h,43.19,6.94,.18,.54,field,'stone');
      b(22+s*(h>10?10:9),h+.05,42.62,h>10?8.38:10.5,.24,.69,ashlar,'stone');
    }
    glow(left ? 11 : 35, 10.05, 41.44, 10, left ? 0xffb866 : 0x78a1ff, 5.2);
  }

  // Join the deep outer jambs to the glazing already cut in the actual plan.
  for(const [west,east,X,depth] of [[1.68,8.29,6,1.13],[8.29,16,11,.55],
      [28,36.4,35,.55],[36.4,42.32,39,1.13]]) {
    const front = 42.1+depth;
    const fill = (a,c,y,h) => {
      if(c>a) b((a+c)/2,y,42.1 + depth/2,c-a,h,depth,field,'stone');
    };
    // The east return starts at the glazing edge so it cannot slice the bay.
    const a=X-1.2, c=X+1.2;
    fill(west,a,9.95,3.91);
    fill(c,east,9.95,3.91);
    fill(a,c,8.5,1);
    fill(a,c,11.54,.68);
    b(X,8.98,front,2.9,.14,.4,ashlar,'stone');
    b(X,11.33,front,3,.23,.44,ashlar,'stone');
    b(X,10.14,front,.106,2.13,.18,ashlar,'stone');
    b(X,10.6,front,2.4,.102,.18,ashlar,'stone');
    for(const s of sides) {
      b(X+s*1.27,10.12,front,.18,2.23,.23,ashlar,'stone');
      b(X+s*1.43,11.08,front,.14,.35,.29,ashlar,'stone');
    }
  }

  // Each outer buttress changes section above the thrust of the chapel's
  // springing. The protecting hoods align with the leaded lights behind them.
  for (const z of [32.55,39.45]) {
    for (const [low,high,width,reach] of [[-2.3,4,.93,1.32],[4,8,.71,1],[8,11.69,.53,.69]]) {
      b(42+reach/2,(low+high)/2,z,reach,high-low,width,field,'stone');
      b(42+reach/2,high,z,reach+.11,.16,width+.13,ashlar,'stone',0,0,-.31);
    }
  }
  for (const y of [0,4,8]) {
    b(42.19,y+1,36,.45,.19,6.27,ashlar,'stone');
    b(42.15,y+3.33,36,.33,.16,6.64,ashlar,'stone');
    for (let i=0;i<=5;i++) {
      const z=33+i*1.2;
      b(42.13,y+2.1,z,.31,2.14,.084,ashlar,'stone');
      if (i<5) for(const a of sides)
        b(42.15,y+2.98,z+.6+a*.29,.27,.095,.66,ashlar,'stone',0,a*.43);
    }
  }
  // Course of rainheads and corbels along the exposed upper terrace.
  for (const s of sides) {
    const x = 22+s*5.81;
    for (const z of [28.35,31.91,34.45,37.01,41.16]) {
      b(x,11.62,z,.49,.39,.32,ashlar,'stone');
      b(x+s*.028,11.36,z,.31,.2,.25,field,'stone');
    }
    b(x,11.12,34.45,.25,.4,.32,0x514e48,'shade',0,Math.PI);
    b(x,9.65,34.45,.126,2.79,.126,0x4c4845,'column');
    for(const y of [8.42,9.91,10.81])b(x,y,34.45,.16,.072,.16,0x937653,'column');
    b(x-s*.09,8.17,34.45,.137,.34,.137,0x544d48,'column',0,0,-s*.71);
  }

  // High bell stage with a continuous weathering, corner shafts and pinnacles.
  for (const s of sides) {
    for(const k of sides) {
      const x=22+s*6, z=9+k*7;
      b(x+s*.22,20,z+k*.22,.56,7.99,.56,field,'stone');
      for (const h of [16.3,19.86,23.82]) b(x+s*.22,h,z+k*.22,.74,.29,.74,ashlar,'stone');
      b(x+s*.22,24.48,z+k*.22,.46,1.17,.46,field,'stone');
      b(x+s*.22,25.14,z+k*.22,.56,.24,.56,ashlar,'stone');
      b(x+s*.22,25.45,z+k*.22,.45,.48,.45,field,'ball');
    }
    for (const y of [19.93,23.86]) {
      if (y>20 || s<0) b(22,y,9+s*7.18,12.32,.2,.42,ashlar,'stone');
      else for(const a of sides) b(22+a*4.12,y,16.18,4.08,.2,.42,ashlar,'stone');
      b(22+s*6.18,y,9,.42,.2,14.32,ashlar,'stone');
    }
  }
  for (const x of [16.48,19.48,24.52,27.52]) {
    b(x,21.8,16.22,.36,3.6,.52,0xa28f75,'stone');
    for(const y of [20.29,22.9,23.67]) b(x,y,16.23,.63,.21,.58,ashlar,'stone');
    b(x,22.18,16.5,.4,1.26,.065,0xffffff,'banner');
  }
  for (const x of [18,22,26]) for(const s of sides) {
    const half=x===22?2:1;
    const pitch=Math.atan2(.51,half);
    b(x+s*half/2,23.36,16.44,Math.hypot(half,.51),.15,.3,ashlar,'stone',0,0,-s*pitch);
  }
  // Final heraldic vane above the dormer roof, visible over the low gateway.
  b(22,30.6,9,.11,3.6,.11,soot,'column');
  b(22,31.19,9,2.32,.094,.094,ashlar);
  b(22,32.34,9,.24,.26,.24,0xb18942,'ball');
  b(22.8,31.18,9,.55,.55,.09,0xae8843,'plain',0,0,Math.PI/4);
  for(const s of sides) b(21,31.19+s*.22,9,.63,.1,.1,ashlar,'plain',0,0,-s*.65);
}
function dawn(root) {
  // Depth-tested after the opaque scene, so the shader only runs on open sky.
  const sky = new T.Mesh(new T.SphereGeometry(1, 20, 12), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 direction;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(123.1,34.1))) * 43758.5); }
      float cloud(vec2 p){
        vec2 a = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(a), hash(a+vec2(1,0)), f.x),
                   mix(hash(a+vec2(0,1)), hash(a+1.), f.x), f.y);
      }
      void main(){
        vec3 v = normalize(direction);
        vec2 p = v.xz * vec2(2.1,4.1) / (.2+max(0.,v.y));
        float n = .5*cloud(p)+.27*cloud(p*2.8)+.16*cloud(p*6.)+.07*cloud(p*14.);
        float light = smoothstep(.18,.84,n) * (1.-smoothstep(.14,.87,v.y));
        vec3 color = mix(vec3(.011,.021,.044),vec3(.086,.145,.235),light);
        // Two distant ridges and a nearer, ragged tree line. The trees shift
        // down the skyline as the player gains height on the northern towers.
        vec2 az=v.xz / max(.01,length(v.xz));
        float east=pow(max(0.,az.x),4.);
        color+=vec3(.105,.061,.041)*east*(1.-smoothstep(.0,.34,v.y));
        float farRidge=.151*cloud(az*5.)+.042*cloud(az*13.)+.01*cloud(az*47.)-.035;
        float treeLine=.127*cloud(az*11.)+.042*cloud(az*38.)+.019*cloud(az*168.)-.074-cameraPosition.y*.005;
        color=mix(vec3(.027,.043,.065),color,smoothstep(farRidge-.002,farRidge+.003,v.y));
        color=mix(vec3(.008,.014,.021),color,smoothstep(treeLine-.001,treeLine+.002,v.y));
        if(v.y<-.001){
          vec2 shore=cameraPosition.xz-v.xz*(cameraPosition.y+2.46)/v.y;
          vec2 dist=abs(shore-vec2(22.,28.));
          float edge=max(dist.x-35.,dist.y-42.);
          float water=1.-smoothstep(-.3,.3,edge+2.*cloud(shore*.4));
          float ripple=cloud(shore*vec2(.35,3.6));
          color=mix(color,vec3(.005,.012,.014)*(.74+.35*ripple),water);
        }
        gl_FragColor = vec4(color,1.);
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 20;
  root.add(sky);
}

export function fortress(ctx) {
  southWall(ctx);
  roofline(ctx);
  dawn(ctx.root);
  towers(ctx);
  ctx.exterior(() => {
    gatehouse(ctx);
    bridge(ctx);
    arcades(ctx);
  });
}
