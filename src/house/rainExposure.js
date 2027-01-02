// Match the open shafts in court.js, including the roof over the gate.
// Exposure follows a physical coat. Neither the camera nor Q can wet it.
export function rainExposure({x,z},y) {
  if(y<0)return 0;
  if(z>=44.62&&z<=71&&x>=20.2&&x<=23.8&&y===0)
    return Math.min(1,(z-44.62)*1.6);
  if(x>=16.5&&x<=27.45&&z>=16.6&&z<=27.4)return 1;
  if(y>=8&&x>=16.55&&x<=27.35&&z>=28.35&&z<=41.9)return 1;
  if(y<16||z<2.3||z>15.9)return 0;
  if(z<8.35)return +((x>=8.4&&x<=15.3)||(x>=28.4&&x<=35.4));
  return +((x>=2&&x<=15)||(x>=28.4&&x<=41.4));
}
