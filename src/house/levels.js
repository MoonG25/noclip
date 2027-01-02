// f is a surface ID shared with the original movement and pursuit code.
// IDs >= 2 always mean a flight. New landings use reserved negative IDs,
// independent of elevation, to preserve that contract and the original saves.
export const floors = [-2, -1, 0, 1, -3, -4, -5, -6];
export const storey = f => f <= -3 ? -f - 1 : f;
export const elevation = f => storey(f) * Y;
export function floorName(f) {
  const n=storey(f);
  return n<0 ? (n===-1 ? '지하' : '지하 '+(-n)+'층') : (n+1)+'층';
}
export const Y = 4;
export const stairs = [
  { x: 18, lo: 38, hi: 30, width: 3, from: 0, to: 1, name: '대계단' },
  { x: 30, lo: 12, hi: 4, width: 2.2, from: 0, to: 1, name: '주방 뒷계단' },
  { x: 6, lo: 8, hi: 8, width: 2, from: 0, to: 1, name: '북서 나선탑', spiral: true },
  { x: 12, lo: 4, hi: 12, width: 2.2, from: -1, to: 0, name: '포도주 계단' },
  { x: 38, lo: 4, hi: 12, width: 2.2, from: -1, to: 0, name: '하인 계단' },
  { x: 19, lo: 3.7, hi: 8.5, width: 1.8, from: -2, to: -1, name: '수문 계단' },
  { x: 29, lo: 3.7, hi: 8.5, width: 1.8, from: -2, to: -1, name: '납골당 계단' },
  { x: 12, lo: 4, hi: 12, width: 2, from: 1, to: -3, name: '장서각 계단' },
  { x: 29, lo: 32, hi: 40, width: 2, from: 1, to: -3, name: '가족관 계단' },
  { x: 15, lo: 12, hi: 4, width: 2, from: -3, to: -4, name: '제본실 계단' },
  { x: 30, lo: 12, hi: 4, width: 2, from: -3, to: -4, name: '무기고 계단' },
  { x: 12, lo: 4, hi: 12, width: 2, from: -4, to: -5, name: '서쪽 성벽 계단' },
  { x: 33, lo: 4, hi: 12, width: 2, from: -4, to: -5, name: '동쪽 성벽 계단' },
  { x: 18.25, lo: 12, hi: 4, width: 2, from: -5, to: -6, name: '타종 계단' },
  { x: 25.75, lo: 12, hi: 4, width: 2, from: -5, to: -6, name: '보초 계단' },
];

// Each row is [west, east, north, south]. Roof slabs have no walkable ID.
export const footprints = {
  '-2': [[10,42,2,14]], '-1': [[10,42,2,14]],
  0: [[2,42,2,42]], 1: [[2,42,2,42]], '-3': [[2,42,2,42]],
  '-4': [[2,42,2,16],[2,16,16,42],[28,42,16,42]],
  '-5': [[2,42,2,16]], '-6': [[2,8,2,8],[16,28,2,16],[36,42,2,8]],
};
export const openings = {
  1: [[11.78,13.45,16,24.45],[7.4,13.45,26.46,31.5],
      [36.95,41.84,31,35.45],[40.55,41.84,35.45,41]],
  '-3': [[33,41.84,31,41]],
};
export function inPlan(p) {
  if (!p.f && p.z >= 42) return Math.abs(p.x-22)<1.8 && p.z < 51;
  const {x,z,f}=p;
  if(f===-6) return x>16 && x<28 && z>2 && z<16;
  if(f===-4 && z>=16)return false;
  if([0,1,-3].includes(f) && Math.abs(x-22)<=6 && Math.abs(z-22)<=6)return false;
  return footprints[f].some(([l,r,t,b])=>x>l && x<r && z>t && z<b);
}

