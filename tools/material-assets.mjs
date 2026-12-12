import {readFileSync} from 'node:fs';
const sources={asphalt:'asphalt_04',ballast:'gravel_floor_03',concrete:'concrete_wall_008'};
export const materialAssets=Object.fromEntries(Object.entries(sources).map(([k,n])=>[k,'data:image/webp;base64,'+readFileSync('assets/materials/'+n+'.webp').toString('base64')]));
