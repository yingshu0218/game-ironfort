import {Euler,Quaternion} from 'three'
import {modelScale} from './legions.js'

// Match the YXZ order used by the instanced enemy meshes. Positions passed
// here are in model space, so even banked launches start on the right deck.
const attitude=new Euler(),q=new Quaternion()
export function unitPoint(e,x,y,z,out){
 attitude.set(e.bank+e.grade,e.turn,e.roll+e.cross,'YXZ')
 return out.set(x,y,z).applyQuaternion(q.setFromEuler(attitude)).multiplyScalar(modelScale[e.kind]).add(e.p)
}

// Model-space light points and the two sources of each vapour trail.
const lights={
 2:[.61,0,-1.06],5:[1.28,-.04,-1.74],7:[.55,-.03,-1.17],
 9:[.17,-.05,-.76],12:[.36,.1,-.74],14:[.374,.07,-.5],
 18:[1.73,-.18,-3.47],19:[1.049,-.228,-3.3],20:[.26,-.37,-2.36],
 22:[.32,.08,-1.07],23:[.476,-.092,-2.17],
 30:[.55,.02,-.46],31:[.66,-.039,-1.7],32:[2.64,.04,-2.14]
}
const tips={
 2:[1.79,.019,-.69],5:[2.1,0,-1.22],7:[1.72,.035,-.98],
 19:[3.02,-.095,-1.87],22:[.86,.04,-1.05],31:[2.37,0,-.85],32:[4.18,.1,-.82]
}
export function wakePoint(e,side,out,wing=false){
 const [x,y,z]=(wing&&tips[e.kind])||lights[e.kind]
 return unitPoint(e,x*side,y,z,out)
}
