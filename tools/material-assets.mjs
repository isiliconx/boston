import {readFileSync,readdirSync} from 'node:fs';
const aliases={asphalt_04:'asphalt',gravel_floor_03:'ballast',concrete_wall_008:'concrete'};
const root=new URL('../assets/materials/',import.meta.url);
export const materialAssets=Object.fromEntries(readdirSync(root)
  .filter(name=>/^[a-z0-9_-]+\.webp$/i.test(name)).sort()
  .map(file=>{const key=file.slice(0,-5);return [aliases[key]||key,'data:image/webp;base64,'+readFileSync(new URL(file,root)).toString('base64')]}));
