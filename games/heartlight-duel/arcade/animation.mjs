const growth={
 'rise-palms':[.57,144],'rise-knee':[.55,221],'rise-boot':[.54,251],
 idle:[.53,280],getup:[.55,243],fall:[.50,281],rest:[.57,303],collapsed:[.56,305],kneel:[.57,267], 'walk-a':[.50,270], 'walk-b':[.52,272], 'walk-pass':[.49,274],
 crouch:[.54,251], guard:[.47,263], jump:[.48,251], hurt:[.62,265], down:[.62,308],
 light:[.43,268], heavy:[.37,263], skill:[.40,299], super:[.52,285], victory:[.58,277],
 windup:[.49,258], recover:[.48,267], sweep:[.45,216], launcher:[.46,290],
 air:[.46,242], finisher:[.45,257], throw:[.47,253]
};
const dream={
 'rise-palms':[.60,147],'rise-knee':[.65,216],'rise-boot':[.65,249],
 idle:[.52,273],getup:[.55,246],fall:[.49,272],rest:[.58,313],collapsed:[.57,309],kneel:[.55,261], 'walk-a':[.52,268], 'walk-b':[.55,271], 'walk-pass':[.54,269],
 crouch:[.51,244], guard:[.53,257], jump:[.52,239], hurt:[.61,263], down:[.63,302],
 light:[.44,264], heavy:[.51,252], skill:[.41,254], super:[.50,270], victory:[.52,276],
 windup:[.49,259], recover:[.51,261], sweep:[.52,219], launcher:[.47,270],
 air:[.49,234], finisher:[.46,255], throw:[.48,248]
};
// The second value is standing-frame height or the head-to-boot length for down.
const standard={
 idle:[.5,280],skill:[.49,280],victory:[.5,278],hurt:[.54,271],down:[.54,303],
 crouch:[.51,232],guard:[.5,260],jump:[.5,252],light:[.43,269],heavy:[.43,266],
 super:[.48,279],launcher:[.46,278],sweep:[.45,223],air:[.49,248],finisher:[.44,270],
 'walk-a':[.51,272],'walk-b':[.51,272]
};
const standardIds=['joy','night','sadness','trust','memory','healing','luck','hope'];
export const FRAME_BOXES={growth,dream,...Object.fromEntries(standardIds.map(id=>[id,standard]))};
export const RECOVERY_LEAD=.13;
const recoveryFrames=[
 {at:0,pose:'collapsed',from:0,to:-.12},
 {at:.07,pose:'rise-palms',from:-.12,to:0},
 {at:.18,pose:'rise-knee',from:-.52,to:0},
 {at:.32,pose:'rise-boot',from:-.21,to:-.03},
 {at:.43,pose:'kneel',from:-.12,to:0},
 {at:.485,pose:'idle',from:0,to:0}
];
const recoveryOffsets={
 growth:[0,0,8,13,4,0],
 dream:[0,-24,-18,-7,0,0]
};

export function recoveryFramesAt(id,time){
 const index=recoveryFrames.findLastIndex(frame=>time>=frame.at);
 const current=recoveryFrames[Math.max(0,index)],next=recoveryFrames[index+1];
 const progress=next?Math.min(1,Math.max(0,(time-current.at)/(next.at-current.at))):1;
 const ease=progress*progress*(3-2*progress);
 const mix=next?Math.min(1,Math.max(0,(time-next.at+.027)/.027)):0;
 const offsets=recoveryOffsets[id],offset=offsets[Math.max(0,index)];
 const frame={pose:current.pose,angle:current.from+(current.to-current.from)*ease,offset,alpha:1};
 if(!mix)return [frame];
 return [frame,{pose:next.pose,angle:next.from,offset:offsets[index+1],alpha:mix}];
}

const clamp=value=>Math.max(0,Math.min(1,value));
export function battlePose(f,m,floor){
 if(m.phase==='round'&&m.result?.winner===f.index)return {key:'victory'};
 if(f.knock>0)return {key:'down'};
 if(f.stun>0)return {key:'hurt',lean:-.045};
 if(f.rising>0)return {key:'crouch'};
 if(f.action){
  const a=f.action,elapsed=a.t,airborne=f.y<floor-8;
  const stepping=m.stage==='workshop'&&!airborne&&Math.abs(f.vx)>65&&(f.held.left||f.held.right);
  const stride=['growth','dream'].includes(f.id)?['walk-a','walk-pass','walk-b','walk-pass']:['walk-a','walk-b'];
  const step=stride[Math.floor(f.poseTime*(stride.length===2?9:16))%stride.length];
  if(elapsed<a.start){
   const progress=clamp(elapsed/a.start);
   return {key:airborne?'jump':progress<.28?(stepping?step:'idle'):'windup',lean:-.08*progress};
  }
  if(elapsed<a.start+a.active){
   const p=clamp((elapsed-a.start)/a.active);
   return {key:({normalRise:'launcher',dashAttack:'finisher',dashHeavy:'heavy',skillUp:'launcher',skillDown:'sweep',skill2:'skill',airDown:'air'})[a.key]||a.key,lean:.08*Math.sin(p*Math.PI)};
  }
  const p=clamp((elapsed-a.start-a.active)/a.end);
  return {key:airborne?'jump':p<.74?'recover':stepping?step:f.held.guard?'guard':f.held.down?'crouch':'idle',lean:.05*(1-p)};
 }
 if(f.y<floor-8)return {key:'jump',lean:Math.max(-.09,Math.min(.09,f.vx*f.facing/4200))};
 if(f.held.guard||f.blockStun)return {key:f.held.down?'crouch':'guard'};
 if(f.held.down)return {key:'crouch'};
 if(Math.abs(f.vx)>25){
  const stride=['growth','dream'].includes(f.id)?['walk-a','walk-pass','walk-b','walk-pass']:['walk-a','walk-b'];
  const phase=Math.floor(f.poseTime*(stride.length===2?9:16))%stride.length;
  return {key:stride[phase],lean:.055*Math.sign(f.vx)*f.facing};
 }
 return {key:'idle'};
}
