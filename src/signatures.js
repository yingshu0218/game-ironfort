// One visual identity per equipment entry. Optical dimensions are
// independent of combat data. Entries are also used by the comparison view.
export const signatures=[
 {name:'橙红短点',note:'短促火舌，碰撞时迸出红橙火星',tint:[1,.143,.034],light:[1,.112,.018],width:.116,length:3.72,halo:.52,min:2.41,max:6.4,power:.114},
 {name:'熔火重弧',note:'三道宽弧，卷烟和碎火沿弹道散开',tint:[1,.254,.041],light:[1,.165,.029],width:.81,length:17.44,halo:2.62,min:7.76,max:27,power:1.04},
 {name:'银白梭光',note:'亮白梭形弹头，空爆迸出银色星芒',tint:[.83,.78,1],light:[.65,.57,1],width:.254,length:7.14,halo:1.17,min:4.34,max:14,power:.33},
 {name:'赤焰彗尾',note:'红橙宽焰，拖出翻卷的暖灰烟带',tint:[1,.174,.031],light:[1,.149,.023],width:.65,length:5.72,halo:2.2,min:5.6,max:26,power:.74},
 {name:'琥珀细弧',note:'琥珀光弧，落点溅起低矮的尘浪',tint:[1,.62,.105],light:[1,.454,.057],width:.302,length:9.33,halo:1.23,min:3.75,max:15.5,power:.412},
 {name:'冰青长针',note:'修长亮芯，击中后闪出青白光点',tint:[.098,.757,1],light:[.032,.57,1],width:.174,length:8.83,halo:.76,min:3.04,max:8.7,power:.125},
 {name:'赤铜重弹',note:'铜红脉冲，空爆留下深烟和下坠火雨',tint:[1,.342,.102],light:[1,.302,.073],width:.446,length:10.72,halo:1.96,min:5.83,max:20,power:.55},
 {name:'蓝焰冰锥',note:'蓝白锥焰，冷色烟迹沿弯道散开',tint:[.105,.413,1],light:[.068,.314,1],width:.42,length:5.11,halo:1.87,min:4.72,max:21,power:.74},
 {name:'金色珠链',note:'成串短亮节，快速闪烁的金色焰冠',tint:[1,.751,.092],light:[1,.646,.069],width:.145,length:6.81,halo:.56,min:2.78,max:7.5,power:.119}
].map((s,i)=>({...s,id:i+1,
 ink:['#ff8762','#ff9965','#d8cfff','#ff8162','#ffc463','#63deff','#ffae79','#7cbdff','#ffdf68'][i],
 // Length and lifetime of the brief flash at the original world position.
 flare:[1.08,4.76,1.98,2.44,2.72,1.65,2.51,1.94,.76][i],
 duration:[.075,.237,.12,.143,.163,.09,.19,.158,.048][i]
}))
export const displayOrder=[0,5,8,2,6,4,1,3,7]
