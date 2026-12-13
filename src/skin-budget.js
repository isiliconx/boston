import {Frustum,Matrix4,Sphere,Vector3} from 'three';

// SkeletonUtils clones an independent Skeleton per skinned primitive. Hair,
// shoes and clothes can use the same pose palette as the body, but only when
// the exact ordered joints and inverse binds agree. Never share between people.
export function sharePoseMatrices(root){
  const all=new Set(),first=new Map();
  root.traverse(o=>{
    const s=o.isSkinnedMesh&&o.skeleton;
    if(!s?.bones?.length)return;
    const candidates=first.get(s.bones[0])??[];
    const same=candidates.find(other=>s===other||
      s.bones.length===other.bones.length&&s.bones.every((b,i)=>b===other.bones[i]&&s.boneInverses[i]?.equals(other.boneInverses[i])));
    if(same){
      if(s!==same){s.dispose();o.skeleton=same}
    }else{
      candidates.push(s);first.set(s.bones[0],candidates);all.add(s);
    }
  });
  return all;
}

// A skinned primitive's original mesh bounds describe the rest pose, not its
// animated player. Cut the full rig as one conservative, moving envelope.
// Only the final eye is culled. A second camera looking into a reflection
// still sees every person in its own frustum.
export class PeopleFrustum {
  constructor(){
    this.mat=new Matrix4();this.frustum=new Frustum();
    this.bounds=new Sphere(new Vector3(),1.58);this.restore=[];
  }
  begin(camera,passengers,platformPeople){
    camera.updateMatrixWorld(true);
    this.frustum.setFromProjectionMatrix(this.mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const person of passengers)this.test(person.root);
    for(const person of platformPeople)this.test(person.actor?.root);
  }
  test(root){
    if(!root?.visible)return;
    const c=this.bounds.center;
    root.getWorldPosition(c);c.y+=.90;
    if(this.frustum.intersectsSphere(this.bounds))return;
    root.visible=false;this.restore.push(root);
  }
  end(){
    for(const root of this.restore)root.visible=true;
    this.restore.length=0;
  }
}
