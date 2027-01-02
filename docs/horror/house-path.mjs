// Scripted walkthrough. No world mutations, enemy sensor reads or pathfinding at runtime.
// Each row is [destination X, Z, optional interaction, sprint, optional backwards].
const tower = [[14,14], [9,14], [8.8,11], [5.2,10.7,'brass'], [8.8,11], [8.9,14]];
const eastDoor = [[15,14], [29.8,14,null,true], [30,17.8,null,true], [33,17.8], [33,20,'secret'],
  [37.65,20,'iron',true,true], [37,22.9,'side',true,true], [37,25.5,null,true,true]];
const bridge = [[22,40.6,'gate',true], [22,50,null,true,true]];
const spiral = [[4,9], [4,7.7], [4.6,6.6], [6,6], [7.4,6.6], [8,7.7], [8,9]];
const eastExit = [[33.3,27.5,null,true,true],[30,27.5,null,true,true],
  [29.7,34.3,null,true,true], [25.9,34.3,null,true,true], ...bridge];
export const routes = {
  east: {seed:7, rows:[...tower, ...eastDoor, ...eastExit]},
  cellar: {seed:19, rows:[[14,15],[12,13],[12,3,null,true],[24,3,null,true],[24,5],[23,5,'brass'],[24,5],[24,3],
    [38,3,null,true],[38,14.6],[33,14.6],...eastDoor.slice(3), ...eastExit.slice(0,-2),[22,40.6,'gate',true,true],bridge[1]]},
  bedrooms: {seed:42, rows:[...tower.slice(0,4),[4,10],...spiral,[9,14],
    ...eastDoor,[33.4,27.8,null,true,true],[29.6,27.8,null,true,true],[28,30,null,true,true],
    [23,31.3,null,true,true],[18,29.1,null,true,true],[17.11,39.8,null,true,true],[22,40.6,'gate',true,true],bridge[1]]},
  west: {seed:41, rows:[...tower.slice(0,4),[4,10],...spiral,
    [9,14],[11,14],[11,20,'secret'],[6.35,20,'iron',true,true],[7,22.9,'side',true,true],
    [7,25.5,null,true,true],[10.8,25.5,null,true,true],[14.45,25.5,null,true],[14.45,14,null,true,true],
    [9,14,null,true,true],[8,10,null,true,true],...spiral.slice().reverse().map(([x,z])=>[x,z,null,false,true]),[4,10,null,true,true],[8.8,10,null,true,true],[8.8,15,null,true,true],[10.8,15,null,true,true],[12.8,18,null,true,true],[14,31,null,true,true],
    [14,39.5,null,true,true],[21,40,null,true,true],...bridge]},
};

export function pilot(route, player, send, look = (x,y) => player.look(x,y,1)) {
  let index = 0, held = new Set();
  const p = player;
  function move(...keys) {
    const next = new Set(keys.filter(Boolean));
    for (const k of held) if (!next.has(k)) send(k,false);
    for (const k of next) if (!held.has(k)) send(k,true);
    held = next;
  }
  function turn(x,z,back=false,pitch=-.07) {
    const yaw = p.yaw-Math.atan2(p.pos.x-x,p.pos.z-z)-(back?Math.PI:0);
    look(Math.atan2(Math.sin(yaw),Math.cos(yaw)), p.pitch-pitch);
  }
  function tap(k) { send(k,true); send(k,false); }
  tap('KeyF');
  const points = {
    east: {brass:[5,12], secret:[34,20], iron:[39,20], side:[37,24]},
    cellar: {brass:[23,4], secret:[34,20], iron:[39,20], side:[37,24]},
    west: {brass:[5,12], secret:[10,20], iron:[5,20], side:[7,24]},
  };
  const targets = { ...(points[route] || points.east), ...routes[route].targets, gate: [22,42] };
  let action;
  return {
    get index() { return index; },
    step() {
      if (action) {
        tap('KeyE');
        const name = action;
        action = null;
        index++;
        return name;
      }
      const [x,z,use,run,back] = routes[route].rows[index];
      if (Math.hypot(p.pos.x-x,p.pos.z-z) < .29) {
        if (use) {
          move();
          turn(...targets[use],false,['brass','iron'].includes(use)?-.48:-.14);
          action = use;
          return 'aim-' + use;
        }
        index++;
        return this.step();
      }
      turn(x,z,back);
      move(back?'KeyS':'KeyW',run && 'ShiftLeft');
    }
  };
}
