import {flightName,flights} from './airspace.js'
// The same campaign plan drives spawning, field-guide models, and forecasts.
// Land, air and sea are properties of a chassis, not of its paint scheme.
export const isAir=k=>!!flights[k]
export const isSea=k=>[3,16,17,27,28,29].includes(k)
export const domain=k=>isAir(k)?flightName(k):isSea(k)?'海面':'地面'
export const modelScale=[.88,.97,1.14,1.17,2.1,1.64,.92,1.27,.85,.85,1.06,1.04,1.03,.96,1.17,1.06,1.17,1.35,2.42,2.67,2.2,1.98,2.36,2.34,1,1.35,1.65,.87,1.43,2.1,.68,1.45,2.55]
export const lore=[
 '冲近后打出短促连射，再侧向后撤。','驻停蓄力，抛射后沿侧翼换位。',
 '长机沿外圈拉升，僚机交替越过要塞，在另一侧高空重新编队。','沿海岸巡航，连续两次攻击后压舵转向。',
 '每五波出现的军团旗舰。停驻蓄力，发动五段重击。','在高处缓慢盘旋，分批投下三枚弹舱。',
 '披着楔形前甲，在冲锋和急退之间切换。','从高空分层俯冲，部分僚机穿越战场，从要塞另一侧急升。',
 '六足交替迈步，沿锯齿路线逼近并短跳。','振翼成群贴地飞行，绕圈后突然俯冲。',
 '背甲展开时停步，抛出一轮绿色孢囊。','高塔升起双列排烟管，驻停后连续抛射。',
 '双旋翼悬停，向两侧交替横移后短促连发。','悬浮离地，沿环形轨迹漂移，每轮过后反向绕行。',
 '光环旋转升空，俯冲时横扫甲板。','跟随受损友军，停驻聚能后修复附近最多三个单位。',
 '双体轻艇切过海浪，快速折返并留下两道尾流。','在外圈缓慢转舷，蓄力后连续发起三段重击。',
 '双体浮空重舰。推进舱缓慢偏转，盘绕下沉后从左右两侧交替投下熔核。',
 '翼展超过要塞车身的空中母舰。四组升力风扇持续旋转，进入战区后从两侧放出护航飞翼。',
 '巨大的膜翼交替翻动。虫母振翅俯冲，放出蜂刺飞虫后重新爬升。',
 '由六条重型机械腿托起的行走熔炉。行进中排出黑烟，停稳时释放熔岩星雨。',
 '悬浮的双层星环围绕晶核反向旋转。沿螺旋轨道变换高度，释放分岔的紫色星束。',
 '双翼随气流弯折。掠过要塞上空后沿反方向拉升，身后留下两条冰蓝尾迹。',
 '双足侦察机甲高速冲坡，左右脚交替支撑。打出脉冲后侧步脱离。',
 '四足交叉迈步，足底贴合斜坡。停稳后压低肩甲，射出两颗熔岩弹再横移。',
 '八条长腿分组落地，躯干随支点起伏。沿外圈缓步绕行，转动星核释放光轮。',
 '小型水翼艇穿过浪脊，连发两枚冰针后快速向外折返。',
 '修长的中型巡洋舰在中距离切入，转向后沿弧线从侧舷发起三轮攻势。',
 '大型双体母舰在外海低速航行，宽大的甲板随长浪起伏。两舷交替放出四道冰瀑。',
 '微型侦察蜂沿地表穿行，接近后突然跃升，绕到侧翼再压低高度。',
 '中型双尾战机俯冲突入，掠过要塞上空后抬头跃升，从另一端再次进场。',
 '超大型环翼飞行平台。从云顶下沉进入盘旋，升力环缓慢转动，向下洒出多重星尘。'
]
export const legions=[
 {name:'赤砧',title:'赤砧军团',theme:'#ff8766',motto:'赤红铆甲 · 轮履突击',color:0xd3341d,steel:0x736358,trim:0xf9d29b,glow:[3,.23,.023],trace:[1,.098,.048],
  ranks:[0,1,2,6,24],fleet:[0,1,2,6,24,3,27],solo:[6,0],weights:[6,2,4,3,3,4,2],alternate:[3,3,4,6,4,3,3],flank:'赤砧铁骑'},
 {name:'苍隼',title:'苍隼军团',theme:'#7ccaff',motto:'钴蓝翼尖 · 全域空袭',color:0x186ed6,steel:0xb4cdda,trim:0xe9f9ff,glow:[.26,1.87,4],trace:[.225,.48,1],
  ranks:[7,2,12,5,30,31,32],solo:[7,2],weights:[6,5,3,1,3,2,.56],alternate:[4,3,6,2,3,3,.6],flank:'隼翼机群'},
 {name:'毒棘',title:'毒棘军团',theme:'#b5ed65',motto:'荧绿甲壳 · 多足虫群',color:0x9eca28,steel:0x3c613d,trim:0xe4f6a0,glow:[1.1,3.8,.06],trace:[.36,1,.092],
  ranks:[8,9,10],solo:[8,9],weights:[8,5,2],alternate:[5,7,3],flank:'甲虫潮'},
 {name:'烬金',title:'烬金军团',theme:'#ffbf52',motto:'黄铜塔楼 · 重型车阵',color:0xe99618,steel:0x806248,trim:0xf3d592,glow:[4,1.36,.055],trace:[1,.32,.022],
  ranks:[11,6,12,1,25],fleet:[11,6,12,1,25,3,28],solo:[6,1],weights:[2,6,5,3,2,3,1],alternate:[5,4,4,3,3,3,1],flank:'熔炉纵队'},
 {name:'星蚀',title:'星蚀军团',theme:'#c5a1ff',motto:'紫晶光环 · 悬浮集群',color:0x9656ec,steel:0x535586,trim:0xdfdcff,glow:[2.1,.37,4.7],trace:[.81,.153,1],
  ranks:[13,14,15,26],solo:[13,14],weights:[9,5,2,.58],alternate:[6,8,2,.65],flank:'棱晶阵列'},
 {name:'霜潮',title:'霜潮军团',theme:'#74efe6',motto:'冰白船壳 · 海空巡弋',color:0x16aac2,steel:0xc2dedc,trim:0xd2ffff,glow:[.18,3.1,3.7],trace:[.14,.91,.86],
  ranks:[13,7,5],fleet:[16,17,3,7,5,27,28,29],solo:[13,7],weights:[8,4,1],alternate:[5,7,1],navalWeights:[6,2,4,5,1,3,1.5,.57],navalAlternate:[5,3,6,3,1,4,1.7,.58],flank:'破冰编队'}
]
// Solo waves are spaced through three tours. Every legion leads both modes.
// An elite always accompanies a mixed force, so a solo wave stays pure.
const soloSlots=new Set([1,5,6,8,15,16])
export function planWave(wave,map){
 const index=wave-1,legion=index%legions.length,army=legions[legion]
 const coast=map===1,elite=wave%5===0,mono=!elite&&soloSlots.has(index%18)
 const available=coast&&army.fleet?army.fleet:army.ranks
 const soloKind=legion===5&&coast?16:army.solo[Math.floor(index/18)%army.solo.length]
 const kinds=mono?[soloKind]:available.slice()
 // Each return to the same front can bring a different majority unit.
 const alternate=Math.floor(index/legions.length)%2===1
 const mix=coast&&army.navalWeights?(alternate?army.navalAlternate:army.navalWeights):(alternate?army.alternate:army.weights)
 const weights=mono?[1]:mix.slice(0,kinds.length)
 const lead=kinds[weights.indexOf(Math.max(...weights))]
 const sum=weights.reduce((a,b)=>a+b,0)
 const airOnly=kinds.every(isAir),waterOnly=kinds.every(isSea)
 const capacity=airOnly?38:waterOnly?36:legion===5&&coast?56:mono&&soloKind===1?52:76
 const giant=mono?null:18+legion
 const roster=kinds.slice()
 if(giant!=null)roster.push(giant)
 if(elite)roster.push(4)
 const air=kinds.filter(isAir),sea=kinds.filter(isSea),ground=kinds.filter(k=>!isAir(k)&&!isSea(k))
 const first=air.length?air:kinds
 const late=sea.length?sea:ground.length?ground:kinds
 const raids=[first,late]
 return {wave,map,legion,army,mono,elite,giant,lead,kinds,roster,weights,sum,airOnly,waterOnly,capacity,raids,
  label:mono?'单兵种':'混编', mode:elite?'精英混编':mono?'单兵种':'混编'}
}
export function pickKind(plan,t){
 let cursor=t*plan.sum
 for(let i=0;i<plan.kinds.length;i++){
  cursor-=plan.weights[i]
  if(cursor<0)return plan.kinds[i]
 }
 return plan.kinds.at(-1)
}
export const catalog=id=>[...new Set([...legions[id].ranks,...(legions[id].fleet||[]),18+id,4])]
