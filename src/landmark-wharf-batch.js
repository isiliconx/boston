// Kit primitives share textures, but cylinders with subtly different
// tapers use different instance pools. Bake only the small, compatible
// static pools; retain foliage animation, scenery LOD and boat movement.
export function compactWharfKit(k,m){
 const T=k.THREE,matches=new Map(),created=[],copied=[];
 const tint=o=>!!o.instanceColor;
 for(const o of k.group.children){
  if(!o.isInstancedMesh||!o.geometry?.attributes?.normal||o.geometry.attributes.color)continue;
  if(o.material?.transparent||o.material?.alphaTest>.02)continue;
  // An instance tint belongs to the kit's plain material, not to the
  // seasonal tree shader. No time-varying custom material is cloned.
  if(!tint(o)&&!m.has(o.material))continue;
  const {position}=o.geometry.attributes;
  if(position.count<4||o.count*(o.geometry.index?.count||position.count)>22500)continue;
  const key=[o.material.id,tint(o)?1:0,+o.castShadow,+o.receiveShadow].join(':');
  const row=matches.get(key)??[];row.push(o);matches.set(key,row);
 }
 const v=new T.Vector3(),mat=new T.Matrix4(),nm=new T.Matrix3(),color=new T.Color();
 for(const a of matches.values()){
  // Prevent a giant merged array from consuming the per-frame CPU budget.
  // Bucket sizes this district reaches are normally below 40k vertices.
  if(a.length<2)continue;
  const total=a.reduce((sum,o)=>sum+o.count*o.geometry.attributes.position.count,0);
  if(total>64000)continue;
  const elems=a.reduce((sum,o)=>sum+o.count*(o.geometry.index?.count||o.geometry.attributes.position.count),0);
  if(elems>173000)continue;
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),uv=new Float32Array(total*2);
  const rgb=tint(a[0])?new Float32Array(total*3):null;
  const indices=new Uint16Array(elems);
  let p=0,i=0;
  for(const o of a){
   const g=o.geometry,{position,normal}=g.attributes,tex=g.attributes.uv,index=g.index,count=position.count;
   o.updateMatrix();
   for(let n=0;n<o.count;n++){
    o.getMatrixAt(n,mat);mat.premultiply(o.matrix);
    nm.getNormalMatrix(mat);
    if(rgb)o.getColorAt(n,color);
    for(let j=0;j<count;j++){
     const x=p+j,px=x*3,tx=x*2;
     v.fromBufferAttribute(position,j).applyMatrix4(mat);pos[px]=v.x;pos[px+1]=v.y;pos[px+2]=v.z;
     v.fromBufferAttribute(normal,j).applyNormalMatrix(nm);nor[px]=v.x;nor[px+1]=v.y;nor[px+2]=v.z;
     if(tex){uv[tx]=tex.getX(j);uv[tx+1]=tex.getY(j)}
     if(rgb){rgb[px]=color.r;rgb[px+1]=color.g;rgb[px+2]=color.b}
    }
    if(index)for(let j=0;j<index.count;j++)indices[i++]=p+index.getX(j);
    else for(let j=0;j<count;j++)indices[i++]=p+j;
    p+=count;
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(indices,1));
  let material=a[0].material;
  if(rgb){
   g.setAttribute('color',new T.BufferAttribute(rgb,3));
   const source=material;material=source.clone();material.vertexColors=true;
   copied.push({source,material});
  }
  const obj=new T.Mesh(g,material);obj.name='Batched waterfront hardware';
  obj.castShadow=a[0].castShadow;obj.receiveShadow=a[0].receiveShadow;
  obj.frustumCulled=true;g.computeBoundingSphere();
  k.group.add(obj);created.push(g);
  // Preserve the kit's resource owners. InstancedMesh disposal releases
  // the instance buffers but not the shared primitive geometry/material.
  for(const o of a){o.visible=false;o.dispose();}
 }
 return {
  update(){for(const {source,material} of copied)material.roughness=source.roughness},
  dispose(){for(const g of created)g.dispose();for(const {material} of copied)material.dispose()},
 };
}
