import * as T from 'three';
import {platformBasis} from './continuous-view.js';

// Same fixed mapped scene during the full walk. No offscreen viewport,
// borrowed background, transplanted city tile, or synthetic replacement sky.
export function installOutdoorVisit(scene,frame,state){
 const out=platformBasis(frame,state.connection.start),root=state.hall.worldRoot;
 const into=out.clone().invert();
 root.matrix.copy(out);root.matrixAutoUpdate=false;
 scene.add(root);root.updateMatrixWorld(true);
 return {root,state,out,into,rotation:new T.Quaternion().setFromRotationMatrix(out)};
}
