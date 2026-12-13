import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const source=resolve(process.argv[2]||'.tmp/people-input');
const deps=resolve(process.env.PEOPLE_TOOLS||source);
const require=createRequire(pathToFileURL(resolve(deps,'package.json')));
const load=id=>import(pathToFileURL(require.resolve(id)).href);
const {NodeIO}=await load('@gltf-transform/core');
const {ALL_EXTENSIONS}=await load('@gltf-transform/extensions');
const {weld,dedup,prune,simplify,meshopt,resample,textureCompress}=await load('@gltf-transform/functions');
const {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier}=await load('meshoptimizer');
const {default:sharp}=await load('sharp');
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const author=[
 {id:'maya',file:'Maya.glb',url:'https://www.innerscene.com/tools/library/3d-parts/locomotion-collection-maya-3d-person-animated-1499b2fd'},
 {id:'sam',file:'Sam.glb',url:'https://www.innerscene.com/tools/library/3d-parts/locomotion-collection-sam-3d-person-animated-dc23800f'},
 {id:'harper',file:'HarperL.glb',url:'https://www.innerscene.com/tools/library/3d-parts/locomotion-collection-harper-3d-person-animated-797e1e2a'},
 {id:'jordan',file:'Jordan.glb',url:'https://www.innerscene.com/tools/library/3d-parts/locomotion-collection-jordan-3d-person-animated-911f1584'},
];
const save=resolve(process.argv[3]||'assets/people/people.pack');
const report=[],chunks=[],clips=new Set(['Idle_Standing','Walk_Relaxed','Walk_Brisk','Walk_Carry','Sit_Stand']);
let bytes=0;
for(const entry of author){
 const input=await readFile(resolve(source,entry.file));
 const head=JSON.parse(input.subarray(20,20+input.readUInt32LE(12)));
 if(!/CC0 1.0 Universal/i.test(head?.asset?.copyright??''))throw new TypeError(entry.file+' has no embedded CC0 declaration');
 for(const lod of ['near','far']){
  const doc=await io.readBinary(input);
  const root=doc.getRoot();
  for(const animation of root.listAnimations()){
   if(!clips.has(animation.getName())||(lod==='far'&&animation.getName()==='Walk_Brisk'))animation.dispose();
  }
  if(lod==='far')for(const node of root.listNodes()){
   if(/(?:teeth_base|eyelashes|fine scalp roots)/i.test(node.getName()))node.dispose();
  }
  await doc.transform(weld(),dedup(),prune(),resample(),
   simplify({simplifier:MeshoptSimplifier,ratio:lod==='near'?.25:.077,error:lod==='near'?.0019:.0056}),
   textureCompress({encoder:sharp,targetFormat:'webp',resize:lod==='near'?[1280,1280]:[640,640],quality:lod==='near'?87:79}),
   meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:15,quantizeTexcoord:13,quantizeWeight:10}),
   prune()
  );
  const packed=await io.writeBinary(doc);
  const tris=root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0);
  report.push({id:entry.id,lod,offset:bytes,bytes:packed.byteLength,triangles:tris,source:entry.url,sourceSha256:createHash('sha256').update(input).digest('hex')});
  chunks.push(packed);bytes+=packed.byteLength;
  console.log(entry.id,lod,tris,packed.byteLength);
 }
}
const json=Buffer.from(JSON.stringify({version:1,people:report,author:'Innerscene; MakeHuman/MPFB base assets',license:'CC0 1.0 Universal'}));
const header=Buffer.alloc(8);header.write('HPPL');header.writeUInt32LE(json.length,4);
await mkdir(new URL('./',pathToFileURL(save)),{recursive:true});
await writeFile(save,Buffer.concat([header,json,...chunks]));
await writeFile(save.replace(/\.pack$/,'.json'),JSON.stringify(report,null,2)+'\n');
console.log(save,Math.round(bytes/1024),'KiB');
