import { floors, inPlan } from './levels.js';
import { pt, D, floorAt, stairs, stairPoint, stairT } from './map.js';

const distance = (a,b) => a.f === b.f && a.f < 2 ? D(a,b) : Math.hypot(D(a,b),floorAt(a)-floorAt(b));
function join(a,b) {
  const d = distance(a,b);
  a.edges.push([b,d]);
  b.edges.push([a,d]);
}


// A room choice completely determines the fixed obstacles. Share only the sealed
// graph for that plan. Portal edges, search costs and paths belong to one run.
const plans = new Map();
export class Nav {
  constructor(map) {
    this.map = map;
    this.crossings = new Map();
    let graph = plans.get(map.room);
    if (!graph) {
      graph = this.graph(map);
      plans.set(map.room,graph);
    }
    Object.assign(this,graph);
    this.cost = new Float64Array(this.nodes.length);
    this.est = new Float64Array(this.nodes.length);
    this.via = new Array(this.nodes.length);
  }
  graph(map) {
    this.nodes = [];
    const add = ({x,z,f}) => {
      const p = {x,z,f,id:this.nodes.length,edges:[]};
      this.nodes.push(p);
      return p;
    };
    this.ends = stairs.map((s,i) => {
      const offset = s.spiral ? .6 : .6*Math.sign(s.lo-s.hi);
      const row = [add(pt(s.spiral ? 4 : s.x, s.lo+offset, s.from))];
      if (s.spiral) {
        for (let j=0;j<=8;j++) row.push(add(stairPoint(i,j/8)));
      } else row.push(add(stairPoint(i,.5)));
      row.push(add(pt(s.spiral ? 8 : s.x, s.hi+(s.spiral ? offset : -offset), s.to)));
      for (let j=1;j<row.length;j++) join(row[j-1], row[j]);
      return row;
    });
    this.portals = new Map();
    for (const b of Object.values(map.doors)) {
      const dx = b.w < b.d ? .66 : 0, dz = dx ? 0 : .66;
      this.portals.set(b.name,[add(pt(b.x-dx,b.z-dz,b.f)),add(pt(b.x+dx,b.z+dz,b.f))]);
    }
    this.byFloor = {};
    for (const f of floors) {
      const ns = this.byFloor[f] = this.nodes.filter(p => p.f === f);
      for (const b of map.bounds[f]) for (const sx of [-1,1]) for (const sz of [-1,1]) {
        const p = pt(b.x+sx*(b.w/2+.46), b.z+sz*(b.d/2+.46), f);
        if (inPlan(p) && map.clear(p,p,.36) && !ns.some(n => D(p,n)<.27)) ns.push(add(p));
      }
      for (let i=1;i<ns.length;i++) for (let j=0;j<i;j++) {
        const a = ns[i], b = ns[j];
        if (D(a,b)<16 && map.clear(a,b,.34)) join(a,b);
      }
    }
    const { nodes, ends, portals, byFloor } = this;
    return { nodes, ends, portals, byFloor };
  }
  open(door) {
    this.destination=null;
    const [a,b] = this.portals.get(door.name);
    this.crossings.set(a,b);
    this.crossings.set(b,a);
  }
  links(p) {
    if (p.f >= 2) {
      const row = this.ends[p.f-2];
      if (row.length === 3) return row;
      const j = Math.floor(stairT(p, stairs[p.f-2])*8)+1;
      return row.slice(j-1,j+2);
    }
    let links = this.byFloor[p.f].filter(n => D(p,n)<16 && this.map.clear(p,n,.28));
    // At rounded wall corners a disc may touch the padded square. Attach locally.
    if (!links.length) links = this.byFloor[p.f].filter(n => D(p,n)<3.5 && this.map.clear(p,n,.065));
    for (const row of this.ends) {
      for (const j of [0,row.length-1]) {
        const n = row[j];
        // Within one capsule radius of the landing the padded hole overlaps
        // the actor. Keep BOTH exits, or a replan can send them back down.
        if (n.f === p.f && Math.abs(p.x-n.x)<.62 && Math.abs(p.z-n.z)<.61) {
          if (!links.includes(n)) links.push(n);
          links.push(row[j===0?1:j-1]);
        }
      }
    }
    return links;
  }
  path(a,b) {
    if (this.map.clear(a,b,.28)) return [b];
    // Several footstep and visibility queries in one tick end at exactly
    // the same point. Reuse only the connections, never a moving actor.
    const last=this.destination;
    if(!last || last.f!==b.f || last.x!==b.x || last.z!==b.z)
      this.destination={x:b.x,z:b.z,f:b.f,ends:new Set(this.links(b))};
    const {ends}=this.destination;
    if(!ends.size)return [];
    const open = new Set(this.links(a));
    const { cost, est, via } = this;
    cost.fill(Infinity);
    via.fill(null);
    for (const p of open) {
      cost[p.id] = distance(a,p);
      est[p.id] = cost[p.id]+distance(p,b);
    }
    while (open.size) {
      let u, low = Infinity;
      for (const n of open) {
        const c = est[n.id];
        if (c<low) { low=c; u=n; }
      }
      if (ends.has(u)) {
        const route = [b];
        for (let n=u; n; n=via[n.id]) route.unshift(pt(n.x,n.z,n.f));
        return route;
      }
      open.delete(u);
      const visit = (v,d) => {
        const c = cost[u.id]+d;
        if (c < cost[v.id]) {
          if (this.map.leaves.length && u.f === v.f && !this.map.clearLeaves(u,v,.285)) return;
          via[v.id] = u;
          cost[v.id] = c;
          est[v.id] = c+distance(v,b);
          open.add(v);
        }
      };
      for (const [v,d] of u.edges) visit(v,d);
      const opposite = this.crossings.get(u);
      if (opposite) visit(opposite,distance(u,opposite));
    }
    return [];
  }
}
