import {routes,pilot} from './house-path.mjs';

// Keep the long walks independent of the AI. Each bend is a player waypoint,
// including the full semicircle of the tower and the return to the bell rope.
const sprint = (...rows)=>rows.map(([x,z,use])=>[x,z,use,true]);
const tunnel = sprint([14,15],[12,13],[12,3],[14.5,3],[14.5,9.2],[19,9.2],
 [19,3],[21.9,3],[21.9,11.4],[37,11.4],[37,7.9]);
const returnStair = sprint([37,8],[31,8],[31,3],[29,3],[29,9.2],[35,9.2],[35,3],[38,3]);
const belfry = sprint([38,12.7],[30,12.8],[30,14],[30,3],[27,3.85],[24,4],[24,3],
 [12,3],[12,13.5],[15,13.5],[15,3],[12,3],[12,13.5],[16,14.64],[18.5,13.5],[18.5,3],[21,3],
 [21,5],[19.97,6],[19.97,11],[22,13.55],[24,13.55,'brass'],[22,14.8],[20.3,13],
 [20.3,5],[22,3],[25.5,3],[25.5,13.5],[28,14.64],[33,13.5],[33,3],[30,3],[30,13.5],
 [23,13.5],[12,13.5],[12,3],[24,3],[24,4],[27,3.85]);
const gallery = sprint([14,39.8],[18,39.8],[18,29]);
const spiral = [...sprint([8,9],[8,7.7],[7.4,6.6],[6,6],[4.6,6.6],[4,7.7],[4,9],[5.2,10.7,'brass']),
 ...routes.east.rows.slice(4)];
Object.assign(routes,{
  crypt:{seed:24,targets:{brass:[39,6]},rows:[...tunnel,[39,7.1,'brass'],...returnStair,
    [38,14.6],[33,14.6,null,true],...routes.cellar.rows.slice(11)]},
  ascent:{seed:9,targets:{brass:[24,12.5]},rows:[...tunnel,[39,7.1,null,true],...returnStair,
    ...belfry,[30,3],...sprint([30,14],[30,17.8]),...routes.east.rows.slice(9)]},
  musicians:{seed:7,rows:[...gallery,...sprint([14.5,29],[14.5,25.6],[11,25.6],[11,14],[9,14]),...spiral]},
  servants:{seed:7,rows:[...gallery,...sprint([23,30.5],[30,27.5],[33.9,27.5],[33,24],
    [33,17.8],[30,17.8],[30,14.1],[24.5,14.1],[24.5,11],[16,11],[16,14],[9,14]),...spiral]},
});
export {routes,pilot};
