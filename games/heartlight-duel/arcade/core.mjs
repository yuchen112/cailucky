import {STRIKE_GEOMETRY} from './strike-geometry.mjs?v=0153';
import {ROUTES,GROUND_INPUTS,trackRouteHit} from './routes.mjs';
import {BY_ID,STAGES} from './cast.mjs?v=20261207-mobile153';
export const WIDTH=1280,HEIGHT=720,FLOOR=546,DT=1/60;
// Airborne opponents can pass when hips and shoulders clear each other.
const AIRBORNE_PUSH_CLEARANCE=108;
export const WORKSHOP_WIDTH=3360;
export const WORKSHOP_PLATFORMS=[{x:330,w:350,y:430},{x:850,w:300,y:318},{x:1390,w:350,y:410},{x:1890,w:300,y:318},{x:2420,w:390,y:424}];
const workshop=m=>m.stage==='workshop';
const trialFighter=(m,f)=>workshop(m)&&Object.hasOwn(BY_ID,f.id);
export const BREAK_MP=30;
const skillRules={
 skill:{cost:18,cd:3.2},skill2:{cost:28,cd:5.5},super:{cost:58,cd:10}
};
const skillSlot=key=>['skillUp','skillDown'].includes(key)?'skill':key;
const knockWeight={light:8,heavy:14,dashAttack:9,dashHeavy:12,normalRise:9,launcher:9,air:10,airDown:18,sweep:22,finisher:23,super:100};
export function skillStatus(f,key){
 const slot=skillSlot(key),rule=skillRules[slot];
 return rule?{...rule,remaining:f.cooldowns?.[slot]||0,affordable:f.meter>=rule.cost}:null;
}
export function breakReady(f){return f.stun>0&&!f.knock&&!f.rising&&(f.received||0)>=3&&f.meter>=BREAK_MP;}
const attackStep={light:.66,heavy:.48,normalRise:.43,launcher:.44,finisher:.38,dashAttack:.56,dashHeavy:.50,air:.36,airDown:.26};
export const arenaWidth=m=>workshop(m)?WORKSHOP_WIDTH:WIDTH;
const ground=f=>f.groundY??FLOOR;
const directionOf=f=>Number(!!f.held.right)-Number(!!f.held.left);
const airborne=f=>f.y<ground(f)-8;
function place(m){
 if(workshop(m))for(const f of m.fighters)f.x=WORKSHOP_WIDTH/2+(f.index?190:-190);
 return m;
}
function knockdown(f,duration=.62){
 f.action=null;f.buffer=null;f.rising=0;f.knock=duration;f.knockDuration=duration;f.breakCharge=0;
}

function impactFall(m,f,push,key){
 if(!trialFighter(m,f)){
  knockdown(f);
  f.knockFacing=-push;
  return;
 }
 if(f.knock>0)return;
 const slam=key==='airDown'||key==='skillDown';
 knockdown(f,.72);
 f.knockFacing=-push;
 f.knockLanded=null;
 f.knockSlam=slam;
 f.vx=push*(slam?245:key==='super'?530:440);
 if(slam&&airborne(f))f.vy=Math.max(f.vy,880);
 else f.vy=airborne(f)?Math.max(-210,f.vy):-310;
}

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,a=0,b=1e8)=>Number.isFinite(n)&&n>=a&&n<=b;
export function random(seed){let state=seed>>>0;const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);rng.state=()=>state;return rng;}
function makeFighter(id,index){const c=BY_ID[id];if(!c)throw Error('角色不存在');return{id,index,x:index?800:480,y:FLOOR,vx:0,vy:0,facing:index?-1:1,hp:c.hp,maxHp:c.hp,meter:0,guard:100,shield:0,shieldTime:0,recoverable:0,healUses:0,action:null,buffer:null,stun:0,blockStun:0,knock:0,rising:0,invuln:0,cooldown:0,slow:0,combo:0,comboTime:0,held:{},dash:0,lastTap:{},hits:0,blocked:0,damage:0,lastMove:'',poseTime:0,groundY:FLOOR,knockDuration:0,breakCharge:0,received:0,cooldowns:{},fallValue:0,escapes:0,passive:0,passiveLast:null,dashJump:false};}
export function createMatch(options={}){const mode=options.mode||'free';return place({version:2,mode,stage:options.stage||'festival',difficulty:options.difficulty||'normal',options:{...options,arena:4},fighters:[makeFighter(options.p1||'growth',0),makeFighter(options.p2||'luck',1)],time:60,clock:0,phase:'intro',intro:2.4,round:1,wins:[0,0],target:mode==='survival'||options.stage==='workshop'?1:2,projectiles:[],zones:[],events:[],nextId:0,hitstop:0,flash:0,rng:random(options.seed??Date.now()),aiWait:1,aiAttackWait:1,aiIntent:'approach',roundEnded:false,result:null,dummy:options.dummy||'stand',bestCombo:[0,0],totalDamage:[0,0],training:{damage:0,maxCombo:0,hits:0,blocks:0,misses:0,last:'向前接近對手，再按輕攻擊',lastBox:null},demo:null});}
function emit(m,type,data={}){m.events.push({id:++m.nextId,at:m.clock,type,...data});if(m.events.length>100)m.events.splice(0,m.events.length-100);}
export function setHeld(m,i,key,value){
 const fighter=m.fighters[i];
 if(!fighter)return;
 // A new defensive input supersedes an earlier buffered attack.
 if(key==='guard'&&value&&!fighter.held.guard)fighter.buffer=null;
 fighter.held[key]=!!value;
}
export function clearInputs(m){for(const f of m.fighters){f.held={};f.buffer=null;f.dash=0;if(!f.action&&!f.stun)f.vx=0;}}
export function hurtBox(f){if(f.knock>0)return{x:f.x-92,y:f.y-88,w:184,h:88};const low=(f.held.down||f.rising>0||f.action?.height==='low')&&f.y===ground(f),h=low?126:214;return{x:f.x-56,y:f.y-h,w:112,h};}
export function pushBox(f){return{x:f.x-47,y:f.y-130,w:94,h:130};}
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function rectangleContact(a,b){
 if(!overlaps(a,b))return null;
 return {
  x:(Math.max(a.x,b.x)+Math.min(a.x+a.w,b.x+b.w))/2,
  y:(Math.max(a.y,b.y)+Math.min(a.y+a.h,b.y+b.h))/2
 };
}
export function projectileContact(p,body){
 const x=clamp(p.x,body.x,body.x+body.w),y=clamp(p.y,body.y,body.y+body.h);
 return (p.x-x)**2+(p.y-y)**2<p.radius**2?{x,y,direction:Math.sign(p.vx)}:null;
}
export const zoneBox=z=>({x:z.x-z.radius,y:FLOOR-240,w:z.radius*2,h:240});
export function moveSpec(f,key){const air=f.y<ground(f)-12,low=!!f.held.down&&!air;let a={key,start:.10,active:.19,end:.17,damage:62,reach:156,top:174,boxHeight:128,stun:.36,knock:12,height:air?'overhead':low?'low':'mid',air,armor:false};
 if(key==='heavy')Object.assign(a,{start:.24,active:.23,end:.30,damage:116,reach:206,top:190,boxHeight:154,stun:.48,knock:35});
 if(key==='throw')Object.assign(a,{start:.10,active:.14,end:.35,damage:138,reach:105,top:190,boxHeight:185,stun:.68,knock:65,height:'throw'});
 if(key==='skill')Object.assign(a,{start:.21,active:.27,end:.30,damage:114,reach:196,top:218,boxHeight:186,stun:.45,knock:32});
 if(key==='super')Object.assign(a,{start:.32,active:.42,end:.54,damage:285,reach:268,top:240,boxHeight:226,stun:.8,knock:78});
 if(key==='normalRise')Object.assign(a,{start:.13,active:.17,end:.22,damage:87,reach:184,top:265,boxHeight:240,stun:.60,knock:5,launch:true});
 if(key==='launcher')Object.assign(a,{start:.16,active:.20,end:.24,damage:88,reach:158,top:282,boxHeight:255,stun:.58,knock:8,launch:true});
 if(key==='sweep')Object.assign(a,{start:.15,active:.22,end:.26,damage:82,reach:193,top:103,boxHeight:97,stun:.40,knock:22,height:'low'});
 if(key==='air')Object.assign(a,{start:.10,active:.24,end:.17,damage:92,reach:180,top:140,boxHeight:148,stun:.48,knock:12,height:'overhead',air:true});
 if(key==='finisher')Object.assign(a,{start:.20,active:.25,end:.38,damage:157,reach:215,top:205,boxHeight:180,stun:.68,knock:65});
 if(['dashAttack','dashHeavy','skillUp','skillDown','airDown','skill2','normalRise'].includes(key)){
  if(key==='skill2')Object.assign(a,f.id==='dream'?{start:.12,active:.18,end:.22,damage:72,reach:177,top:210,boxHeight:170,stun:.40,echo:true}:{start:.13,active:.19,end:.24,damage:100,reach:190,top:170,boxHeight:155,stun:.44,rush:490});
  if(key==='dashHeavy')Object.assign(a,f.id==='dream'?{start:.10,active:.17,end:.25,damage:78,reach:171,rush:420,stun:.44}:{start:.13,active:.19,end:.27,damage:104,reach:181,rush:540,stun:.46});
  if(key==='dashAttack')Object.assign(a,{start:.07,active:.16,end:.21,damage:72,reach:158,rush:650,stun:.42});
  if(key==='skillUp')Object.assign(a,{start:.12,active:.16,end:.20,damage:86,reach:149,top:291,boxHeight:235,stun:.53,launch:true});
  if(key==='skillDown')Object.assign(a,{start:.11,active:.17,end:.22,damage:79,reach:161,top:108,boxHeight:air?164:100,stun:.42,height:air?'overhead':'low'});
  if(key==='airDown')Object.assign(a,{start:.09,active:.30,end:.17,damage:99,reach:142,top:104,boxHeight:161,stun:.52,air:true});
  if(f.id==='dream'&&['dashHeavy','skillUp','skillDown'].includes(key)){
   Object.assign(a,{projectile:true,projectileY:key==='skillUp'?-420:key==='skillDown'?(air?500:160):0});
   delete a.launch;
  }
 }
 if(key==='launcher'&&['joy','luck'].includes(f.id))a.start*=.8;
 if(key==='sweep'&&['night','healing'].includes(f.id))a.reach+=25;
 if(key==='finisher'&&f.id==='trust'){a.armor=true;a.damage=184;a.start=.28;}
 if(key==='finisher'&&f.id==='memory'){a.echo=true;a.damage=120;}
 if(key==='air'&&['dream','hope'].includes(f.id)){a.reach+=35;a.damage=85;}
 if(low&&key==='light'){a.top=100;a.boxHeight=90;}if(low&&key==='heavy'){a.height='low';a.top=130;a.boxHeight=120;}
 if(air&&!['airDown','skillUp','skillDown'].includes(key)){a.top=125;a.boxHeight=130;a.reach+=22;}
 if(f.id==='trust'){a.damage*=1.08;a.start+=.035;a.reach+=16;}if(f.id==='joy')a.start*=.84;if(f.id==='luck')a.start*=.86;if(['growth','hope','sadness'].includes(f.id))a.reach+=20;
 if(key==='skill')switch(f.id){case'joy':a.rush=430;break;case'dream':Object.assign(a,{projectile:true,damage:96});break;case'night':Object.assign(a,{counter:true,start:0,active:.55,end:.22});break;case'sadness':Object.assign(a,{zone:'rain',damage:85});break;case'trust':Object.assign(a,{armor:true,start:.38,damage:164,reach:224});break;case'memory':Object.assign(a,{echo:true,damage:78});break;case'growth':Object.assign(a,{antiAir:true,top:320,boxHeight:300,damage:123});break;case'healing':Object.assign(a,{shield:true,damage:0});break;case'luck':Object.assign(a,{rush:610,height:'low',start:.12,top:126,boxHeight:115,damage:102});break;case'hope':Object.assign(a,{zone:'light',damage:98});}
 if(key==='super'){if(['dream','hope'].includes(f.id))a.projectile=true;if(f.id==='sadness')a.zone='rain';if(['joy','luck'].includes(f.id))a.rush=540;if(f.id==='night')a.reach=330;if(f.id==='trust')a.armor=true;if(f.id==='memory')a.echo=true;if(f.id==='growth')Object.assign(a,{antiAir:true,top:360,boxHeight:335});if(f.id==='healing')Object.assign(a,{height:'throw',reach:148});}
 if(key!=='throw'&&!a.projectile&&!a.zone&&!a.counter&&!a.shield){const metric=BY_ID[f.id].poseMetrics[key];if(metric){a.reach=Math.max(110,metric.forward*(low?.72:1)-22);if(key==='skill'&&a.antiAir)a.reach=Math.max(a.reach,130);}}
 return a;
}
const contactBands={
 light:[167,85,12],heavy:[183,117,10],dashAttack:[164,94,9],dashHeavy:[181,112,8],
 air:[136,105,10],airDown:[102,136,9],finisher:[193,132,10]
};
export function attackBox(f){
 const a=f.action;
 if(!a||a.t<a.start||a.t>=a.start+a.active||a.projectile||a.zone||a.counter||a.shield)return null;
 const phase=clamp((a.t-a.start)/a.active,0,1),extension=Math.sin(phase*Math.PI);
 const measured=a.contactBand&&!a.air?STRIKE_GEOMETRY[f.id]?.[a.key]:null;
 const reach=measured
  ?Math.max(1,(measured[2]-22)*(.85+.15*extension))
  :Math.max(1,a.reach*(.88+.12*extension)-(a.contactBand?.[2]||0));
 const top=measured?measured[0]-(1-extension)*8:(a.contactBand?.[0]??a.top);
 const height=measured?measured[1]-(1-extension)*16:(a.contactBand?.[1]??a.boxHeight);
 return {x:f.facing===1?f.x+22:f.x-22-reach,y:f.y-top,w:reach,h:height};
}
function rejection(m,f,key,why){if(f.index===0||m.mode==='local')emit(m,'reject',{fighter:f.index,key,why});return false;}
function trySkill(m,f,key){
 if(f.index===0&&key==='skill2'&&m.options.mobileSkill===0)return rejection(m,f,key,'請在角色頁取得技能二');
 const status=skillStatus(f,key);
 if(!status)return true;
 if(status.remaining>0)return rejection(m,f,key,'技能冷卻中');
 if(!status.affordable)return rejection(m,f,key,'魔力不足 · 需要 '+status.cost+' MP');
 return true;
}
function begin(m,f,key){const trial=trialFighter(m,f);if(f.y<ground(f)-12&&['throw','skill','super'].includes(key))return rejection(m,f,key,'落地後才能施放');if(!trial&&key==='skill'&&f.cooldown>0)return rejection(m,f,key,'技能準備中');if(key==='air'&&f.y>=ground(f)-12)return rejection(m,f,key,'跳躍後使用空中攻擊');if(!trial&&key==='super'&&f.meter<100)return rejection(m,f,key,'必殺能量尚未滿');if(trial&&!trySkill(m,f,key))return false;
 if(trial&&skills.has(key)){
  const slot=skillSlot(key),rule=skillRules[slot];
  f.meter-=rule.cost;f.cooldowns[slot]=rule.cd;
 }
 if(key==='super'){if(!trial)f.meter=0;m.flash=.18;emit(m,'super',{fighter:f.index,name:BY_ID[f.id].superName});}if(!trial&&['skillUp','skillDown','skill2'].includes(key)){if(f.meter<12)return rejection(m,f,key,'方向技能需要 12 能量');f.meter-=12;}if(!trial&&key==='skill')f.cooldown=f.id==='healing'?4:2.2;f.facing=workshop(m)&&directionOf(f)?directionOf(f):m.fighters[1-f.index].x>=f.x?1:-1;if(workshop(m)&&(skills.has(key)||skills.has(f.lastMove))){f.combo=0;f.comboTime=0;}
 const spec=moveSpec(f,key);
 if(f.index===0&&key==='skill2'&&m.options.mobileSkill===2)spec.damage=Math.round(spec.damage*1.15);
 f.action={...spec,t:0,hit:false,fired:false,route:key==='light'?0:-1};
 if(trial&&f.action.height!=='low'&&contactBands[key])f.action.contactBand=contactBands[key];
 f.lastMove=key;f.dash=0;if((!workshop(m)||!airborne(f))&&!(trialFighter(m,f)&&attackStep[key]))f.vx*=.25;emit(m,'attack',{fighter:f.index,key});return true;}
const dashKeys=new Set(['dashLeft','dashRight']);
function canChase(f,target){
 const a=f.action;
 return a?.hit&&normalKeys.has(a.key)&&a.t>=a.start+.10&&target.stun>0;
}
export function command(m,i,key){const f=m.fighters[i];if(!f||m.phase!=='fight')return false;if(m.mode==='training'&&i===0&&!m.demo&&f.lastInputAt!==m.clock){f.lastInputAt=m.clock;emit(m,'input',{fighter:i,key});}if(workshop(m)&&f.rising&&['jump','light','heavy','skill','super','air','launcher','sweep','finisher','throw','dashAttack','dashHeavy','skillUp','skillDown','airDown','skill2','normalRise'].includes(key)){f.buffer={key,until:m.clock+.32};return false;}if(dashKeys.has(key)){
 const trial=trialFighter(m,f),target=m.fighters[1-i];
 if(f.stun||f.blockStun||f.knock||f.rising||f.y<ground(f))return false;
 if(f.action&&!(trial&&canChase(f,target))){
  if(trial&&normalKeys.has(f.action.key))f.buffer={key,until:m.clock+.22};
  return false;
 }
 if(dashKeys.has(f.buffer?.key))f.buffer=null;
 if(f.action)f.action=null;
 f.dash=workshop(m)?.30:.18;f.vx=(key==='dashLeft'?-1:1)*BY_ID[f.id].speed*2.25;emit(m,'dash',{fighter:i});return true;}if(key==='jump'){if(dashKeys.has(f.buffer?.key)){f.buffer.jump=true;return false;}if(['launcher','skillUp','normalRise'].includes(f.action?.key)&&f.action.hit&&f.action.t>=f.action.start+.07){f.vy=trialFighter(m,f)&&f.action.key==='launcher'?-1000:-820;f.action=null;f.jumpSide=Math.sign(m.fighters[1-i].x-f.x);f.held.down=false;emit(m,'jump',{fighter:i});return true;}if(f.stun||f.blockStun||f.knock||f.action||f.y<ground(f)){if(workshop(m)&&!f.knock)f.buffer={key,until:m.clock+(['normalRise','launcher','skillUp'].includes(f.action?.key)?.27:.17)};return false;}f.vy=workshop(m)?-1000:-880;f.jumpSide=Math.sign(m.fighters[1-i].x-f.x);f.dashJump=workshop(m)&&f.dash>0;f.held.down=false;emit(m,'jump',{fighter:i});return true;}if(!['light','heavy','skill','super','throw','launcher','sweep','air','finisher','dashAttack','dashHeavy','skillUp','skillDown','airDown','skill2','normalRise'].includes(key))return false;
 if(key==='throw'&&f.action&&['light','heavy'].includes(f.action.key)&&f.action.t<.10&&!f.action.fired){f.action=null;return begin(m,f,key);}
 if(trialFighter(m,f)&&!trySkill(m,f,key))return false;
 if(!trialFighter(m,f)&&['skillUp','skillDown','skill2'].includes(key)&&f.meter<12)return rejection(m,f,key,'方向技能需要 12 能量');
 if(!trialFighter(m,f)&&key==='super'&&f.meter<100)return rejection(m,f,key,'必殺能量尚未滿');if(!trialFighter(m,f)&&key==='skill'&&f.cooldown>0)return rejection(m,f,key,'技能準備中');
 if(canChain(m,f,key)){f.buffer=null;return confirmNormal(m,f,key);}
 const cancel=!workshop(m)&&f.action?.hit&&f.action.t>=f.action.start+.07&&((f.action.key==='light'&&['heavy','skill','super','launcher','sweep','finisher'].includes(key))||(['heavy','sweep','launcher','air'].includes(f.action.key)&&['skill','super','launcher','finisher'].includes(key)));
 if(cancel){f.action=null;return begin(m,f,key);}if(f.stun||f.blockStun||f.knock||f.action){f.buffer={key,until:m.clock+.32};return false;}return begin(m,f,key);
}
function bJump(f){return f.buffer?.key==='jump'&&['launcher','skillUp','normalRise'].includes(f.action?.key)&&f.action.hit&&f.action.t>=f.action.start+.07;}
const normalKeys=new Set(['light','heavy','launcher','dashAttack','dashHeavy','air','airDown','sweep','finisher','normalRise']);
const skills=new Set(['skill','skill2','skillUp','skillDown','super']);
const strings=GROUND_INPUTS;
function canChain(m,f,key){
 const a=f.action;
 if(!workshop(m)||!a?.hit||a.t<a.start+.032||!normalKeys.has(key)||!normalKeys.has(a.key))return false;
 if(trialFighter(m,f)&&airborne(f)&&m.fighters[1-f.index].stun>0&&['air','airDown'].includes(key)&&!a.air)return true;
 if(a.key==='dashAttack'||a.key==='dashHeavy')return key==='light'||key==='heavy';
 if(a.key==='normalRise')return key==='air'||key==='airDown'||key==='heavy'&&a.route===2;
 if(a.key==='air')return key==='airDown'||key==='heavy'||trialFighter(m,f)&&key==='air'&&a.t>=a.start+.135;
 if(trialFighter(m,f)&&a.key==='launcher')return key==='air'||key==='airDown';
 if(trialFighter(m,f)&&m.fighters[1-f.index].stun>0){
  if(['finisher','sweep','airDown'].includes(a.key))return key==='light'&&a.t>=a.start+.12;
  if(['light','heavy'].includes(a.key)&&['light','heavy','sweep','launcher'].includes(key))return true;
 }
 const route=strings[f.id];
 return !!route&&route[a.route+1]===key;
}
function confirmNormal(m,f,key){
 const a=f.action;
 const route=strings[f.id];
 const continuation=route?.[a?.route+1]===key;
 const next=['dashAttack','dashHeavy','finisher','sweep','airDown'].includes(a?.key)||!Number.isInteger(a?.route)?0:trialFighter(m,f)&&!continuation?(key==='light'?0:-1):a.route+1;
 f.action=null;
 const move=f.id==='growth'&&next===2&&key==='heavy'?'normalRise':next===3&&key==='heavy'?'finisher':key;
 const started=begin(m,f,move);
 if(started)f.action.route=next;
 return started;
}
function faceOpponent(m,f){
 if(f.action||f.stun||f.blockStun||f.knock||f.rising)return;
 const distance=(workshop(m)&&directionOf(f))||m.fighters[1-f.index].x-f.x;
 if(distance!==0)f.facing=Math.sign(distance);
}
function addDamage(m,attacker,target,s,impact=null){if(target.invuln>0||target.knock>0||target.rising>0||target.hp<=0)return false;faceOpponent(m,target);const front=(attacker.x-target.x)*target.facing>=-2,grounded=target.y>=ground(target)-1,push=impact?.direction||attacker.facing,counter=target.action?.counter&&target.action.t<=target.action.active;
 if(counter&&s.height!=='throw'){target.action=null;target.invuln=.25;const counterMove={key:'counter',damage:125,stun:.45,knock:36,height:'throw'};return addDamage(m,target,attacker,counterMove);}
 const blocked=!workshop(m)&&front&&grounded&&target.held.guard&&!target.stun&&!target.knock&&!target.action&&s.height!=='throw'&&(s.height==='mid'||s.height==='projectile'||s.height==='low'&&target.held.down||s.height==='overhead'&&!target.held.down);
 if(blocked){const cost=s.key==='super'?45:s.key==='heavy'?25:12;target.guard=Math.max(0,target.guard-cost);target.blockStun=.12;target.vx=attacker.facing*45;target.blocked++;target.meter=clamp(target.meter+7,0,100);attacker.meter=clamp(attacker.meter+4,0,100);if(s.key==='super')target.hp=Math.max(1,target.hp-15);if(attacker.index===0){m.training.blocks++;m.training.last='已被格擋：近距離輕重同按可使用投技';}emit(m,'block',{fighter:target.index,x:target.x,y:target.y-145});m.hitstop=.04;if(target.guard<=0){target.stun=.8;target.blockStun=0;target.guard=25;emit(m,'break',{fighter:target.index,x:target.x,y:target.y-132});}return true;}
 const activePassive=workshop(m)&&attacker.passive>=3&&['skill','skill2','skillUp','skillDown','airDown'].includes(s.key);
 if(activePassive)attacker.passive=0;
 const trial=trialFighter(m,target);
 if(trial&&!target.stun){attacker.combo=0;attacker.comboTime=0;target.received=0;}
 const scale=Math.max(.42,1-attacker.combo*.13)*(activePassive?1.14:1),armor=!!target.action?.armor;let amount=Math.round(s.damage*scale*(armor?.65:1));const absorbed=Math.min(target.shield,amount);target.shield-=absorbed;amount-=absorbed;const actual=Math.min(target.hp,amount);target.hp-=actual;target.recoverable=clamp(target.recoverable+actual*.55,0,target.maxHp-target.hp);attacker.damage+=actual;m.totalDamage[attacker.index]+=actual;attacker.hits++;attacker.combo++;
 if(!activePassive&&workshop(m)){
  const earns=attacker.id==='growth'&&['air','airDown','dashAttack','dashHeavy'].includes(s.key)||attacker.id==='dream'&&['skill','skillUp','skillDown'].includes(s.key)&&attacker.passiveLast!==s.key;
  if(earns){attacker.passive=Math.min(3,attacker.passive+1);attacker.passiveLast=s.key;}
 }
 attacker.comboTime=s.stun+.045;const combo=attacker.combo;m.bestCombo[attacker.index]=Math.max(m.bestCombo[attacker.index],combo);if(trial){
  if(!skills.has(s.key))attacker.meter=clamp(attacker.meter+7,0,100);
  if(actual)target.meter=clamp(target.meter+3,0,100);
  target.received=combo;
 }else{
  attacker.meter=clamp(attacker.meter+10+actual*.035,0,100);
  target.meter=clamp(target.meter+actual*.045,0,100);
 }
 if(!armor){target.action=null;target.buffer=null;target.stun=s.stun;target.blockStun=0;target.vx=push*(s.knock||15)*4;if(!trial&&s.stun>=.6&&!s.launch)impactFall(m,target,push,s.key);}
 if(s.launch&&!armor&&(workshop(m)||combo<5)){target.vy=trial&&s.key==='launcher'?-900:-620;target.knock=0;target.stun=Math.max(target.stun,.58);}
 if(workshop(m)&&s.key==='airDown'&&!armor&&!grounded)target.vy=Math.max(target.vy,850);
 if(workshop(m)){
  const repeated=trial&&target.lastReceived===s.key;
  target.fallValue=trial?Math.min(100,target.fallValue+(knockWeight[s.key]??15)+(repeated?3:0)):target.fallValue+(s.key==='light'?13:s.key==='air'?17:s.key==='launcher'?10:25);
  if(trial)target.lastReceived=s.key;
 }
 if(workshop(m)?target.fallValue>=100:combo>=5){target.stun=.5;impactFall(m,target,push,s.key);if(trial)emit(m,'knock-limit',{fighter:target.index});target.invuln=.55;if(!trialFighter(m,target))target.vx=push*220;attacker.combo=0;attacker.comboTime=0;}
 if(actual&&workshop(m)&&!m.demo)trackRouteHit(attacker,target,s.key,combo);
 if(s.slow)target.slow=1.2;if(attacker.index===0){m.training.damage+=actual;m.training.hits++;m.training.maxCombo=Math.max(m.training.maxCombo,combo);m.training.last=`命中 ${actual} · ${combo} 段${armor?' · 對手護甲':''}`;}
 m.hitstop=s.key==='super'?.11:workshop(m)?(s.key==='finisher'?.103:['heavy','normalRise','airDown'].includes(s.key)?.079:.040):s.key==='heavy'?.075:.05;emit(m,s.key==='counter'?'counter':actual?'hit':'shield-hit',{fighter:attacker.index,target:target.index,damage:actual,combo,x:impact?.x??target.x,y:impact?.y??target.y-145,key:s.key,facing:push,attackerY:attacker.y,targetY:target.y,attackerFloor:ground(attacker),targetFloor:ground(target),impactAxis:s.launch?-1:['airDown','skillDown'].includes(s.key)?1:0});return true;
}
function fire(m,f,a){a.fired=true;const big=a.key==='super';
 if(workshop(m)&&skills.has(a.key)&&!a.projectile&&!a.zone&&!a.echo&&!a.shield){
  emit(m,'cast-release',{fighter:f.index,hero:f.id,key:a.key,x:f.x+f.facing*86,y:f.y-132,facing:f.facing,impactAxis:a.key==='skillUp'?-1:a.key==='skillDown'?1:0});
 }if(a.shield){f.shield=Math.min(150,f.shield+90);f.shieldTime=3;if(f.healUses<2&&f.recoverable>0){const amount=Math.min(55,f.recoverable,f.maxHp-f.hp);f.hp+=amount;f.recoverable-=amount;f.healUses++;emit(m,'heal',{fighter:f.index,damage:amount,x:f.x,y:f.y-160});}if(f.index===0)m.training.last='暖心披肩：護盾 '+Math.round(f.shield)+' · 每回合最多兩次回復近期受傷';emit(m,'shield',{fighter:f.index,x:f.x,y:f.y-145});return;}
 if(a.projectile){m.projectiles.push({id:++m.nextId,owner:f.index,x:f.x+f.facing*80,y:f.y-122,vx:f.facing*(big?790:590),vy:a.projectileY||0,life:2.5,radius:big?42:25,spec:{...a,height:'projectile'}});return;}
 if(a.zone)m.zones.push({id:++m.nextId,owner:f.index,x:clamp(f.x+f.facing*(big?210:170),70,arenaWidth(m)-70),delay:big?.18:.28,life:.6,radius:big?210:125,hit:false,spec:{...a,height:'mid',slow:a.zone==='rain'}});
 if(a.echo)m.zones.push({id:++m.nextId,owner:f.index,x:clamp(f.x+f.facing*140,60,arenaWidth(m)-60),delay:.4,life:.4,radius:big?180:120,hit:false,spec:{...a,damage:big?85:58,height:'mid'}});
}
function tick(m,f,dt){const c=BY_ID[f.id],other=m.fighters[1-f.index],wasDown=f.knock>0;f.poseTime+=dt;for(const key of ['stun','blockStun','knock','rising','invuln','cooldown','slow','comboTime','dash','shieldTime'])f[key]=Math.max(0,f[key]-dt);if(wasDown&&!f.knock&&trialFighter(m,f)&&f.knockLanded===null)f.knock=dt;
 if(wasDown&&!f.knock){f.rising=trialFighter(m,f)&&Number.isFinite(f.knockLanded)?.37:workshop(m)?.30:.20;f.invuln=Math.max(workshop(m)?.38:.28,f.invuln);f.fallValue=0;}
 const trial=trialFighter(m,f);
 if(trial){
  for(const slot of Object.keys(f.cooldowns))f.cooldowns[slot]=Math.max(0,f.cooldowns[slot]-dt);
  if(!f.stun){f.received=0;f.lastReceived=null;}
 }
 if(workshop(m)&&f.held.lightHeld&&(trial?breakReady(f):f.stun>0&&!f.knock&&f.meter>=55)){
  f.breakCharge+=dt;
  if(f.breakCharge>=.18){const cost=trial?BREAK_MP:55;
   f.meter-=cost;f.escapes++;f.knockLanded=undefined;knockdown(f,.50);f.stun=0;
   if(trial){f.received=0;other.combo=0;other.comboTime=0;other.routeHits=[];}
   emit(m,'escape',{fighter:f.index,cost,x:f.x,y:f.y-105,facing:f.facing});}
 }else f.breakCharge=0;
 if(!f.stun&&!f.knock&&!f.rising)f.fallValue=Math.max(0,f.fallValue-dt*30);if(!f.shieldTime)f.shield=0;if(!f.comboTime)f.combo=0;if(!f.held.guard&&!f.stun&&!f.blockStun)f.guard=clamp(f.guard+16*dt,0,100);if(f.buffer&&f.buffer.until<m.clock){if(m.mode==='training'&&f.index===0)m.training.last='接招窗口已過：'+f.buffer.key;f.buffer=null;}
 if(f.buffer&&!f.stun&&!f.knock&&!f.blockStun&&!f.rising){const normal=canChain(m,f,f.buffer.key);const cancel=!workshop(m)&&f.action?.hit&&f.action.t>=f.action.start+.07&&((f.action.key==='light'&&['heavy','skill','super','launcher','sweep','finisher'].includes(f.buffer.key))||(['heavy','sweep','launcher','air'].includes(f.action.key)&&['skill','super','launcher','finisher'].includes(f.buffer.key)));const dash=dashKeys.has(f.buffer.key);if(dash?f.y>=ground(f)&&(!f.action||canChase(f,m.fighters[1-f.index])):!f.action||normal||cancel||bJump(f)){const b=f.buffer;f.buffer=null;if(dash){if(command(m,f.index,b.key)&&b.jump)command(m,f.index,'jump');}else if(normal)confirmNormal(m,f,b.key);else if(b.key==='jump')command(m,f.index,b.key);else{f.action=null;begin(m,f,b.key);}}}
 if(!f.action&&!f.stun&&!f.blockStun&&!f.knock&&!f.rising){const direction=(f.held.right?1:0)-(f.held.left?1:0);if(f.dash&&direction&&direction!==Math.sign(f.vx))f.dash=0;if(!f.dash){const speed=c.speed*(f.slow?.62:1)*(airborne(f)?(workshop(m)?f.dashJump?1.55:.9:.72):1);f.vx=(!workshop(m)&&f.held.guard)||f.held.down?0:direction*speed;}faceOpponent(m,f);}
 if(f.action){const a=f.action;a.t+=dt;if(a.rush&&a.t>=a.start&&a.t<a.start+a.active&&!a.hit)f.vx=f.facing*a.rush;else if(trialFighter(m,f)&&attackStep[a.key]){
  const direction=directionOf(f);
  const recovering=a.t>a.start+a.active;
  const moving=direction===f.facing||recovering;
  const velocity=f.held.down&&!airborne(f)?0:moving?direction*c.speed*attackStep[a.key]:0;
  f.vx+=(velocity-f.vx)*Math.min(1,dt*(airborne(f)?10:24));
 }else if(f.y>=ground(f))f.vx*=Math.exp(-dt*18);if(!a.fired&&a.t>=a.start)fire(m,f,a);const box=attackBox(f),contact=box&&!a.hit&&rectangleContact(box,hurtBox(other));if(contact&&!(a.height==='throw'&&airborne(other))){a.hit=addDamage(m,f,other,a,contact);m.training.lastBox=box;}if(a.t>=a.start+a.active+a.end){if(!a.hit&&!a.projectile&&!a.zone&&!a.shield&&!a.counter&&f.index===0){m.training.misses++;m.training.last='打空：向前接近，或選擇較長距離的招式';emit(m,'miss',{fighter:0,key:a.key});}if(f.action===a)f.action=null;}}
 f.x=clamp(f.x+f.vx*dt,64,arenaWidth(m)-64);
 if(f.stun||f.knock||f.blockStun){const drag=f.knock&&f.knockLanded===null?3.5:10;f.vx*=Math.exp(-dt*drag);}
 const previousY=f.y;
 f.vy+=2400*dt;
 const nextY=f.y+f.vy*dt;
 const platform=workshop(m)&&f.vy>=0&&!f.held.down&&WORKSHOP_PLATFORMS.find(p=>f.x>=p.x&&f.x<=p.x+p.w&&previousY<=p.y&&nextY>=p.y);
 f.groundY=platform?platform.y:FLOOR;
 f.y=Math.min(f.groundY,nextY);
 if(f.y===f.groundY){
  if(f.knock>0&&f.knockLanded===null){
   f.knock=Math.max(f.knock,.27);
   f.knockLanded=f.knock;
   f.vx*=.58;
   emit(m,'land-impact',{fighter:f.index,x:f.x,y:f.y,facing:-f.knockFacing,slam:f.knockSlam});
  }
  if(workshop(m)&&previousY<f.y&&f.action?.air&&f.action.t>=f.action.start){
   f.action=null;
   if(trial&&['air','airDown'].includes(f.buffer?.key))f.buffer.key=f.buffer.key==='air'?'light':'heavy';
  }
  f.vy=0;f.dashJump=false;
 }
}
function ai(m,dt){if(m.mode==='local'||m.demo)return;const f=m.fighters[1],p=m.fighters[0];if(m.mode==='training'){f.held={guard:m.dummy==='guard',down:m.dummy==='guard'&&p.action?.height==='low'};if(m.dummy==='pressure'){
 f.held[p.x<f.x?'left':'right']=Math.abs(p.x-f.x)>98&&!p.knock&&!p.rising;
 if(!p.knock&&!p.rising&&!p.invuln&&m.clock>=(m.drillNext||0)&&(!f.action||f.action.hit)){
  if(command(m,1,'light'))m.drillNext=m.clock+.24;
 }
 return;
}if(m.dummy!=='counter')return;}m.aiWait-=dt;m.aiAttackWait-=dt;if(m.aiWait>0)return;const d=m.difficulty==='hard'?2:m.difficulty==='easy'?0:1;m.aiWait=[.62,.38,.25][d]+m.rng()*.18;const distance=Math.abs(f.x-p.x),r=m.rng(),incoming=p.action&&p.action.t>.08&&distance<285||m.projectiles.some(b=>b.owner===0&&Math.abs(b.x-f.x)<270);f.held={};
 if(!workshop(m)&&incoming&&r<[.20,.48,.67][d]){f.held.guard=true;f.held.down=p.action?.height==='low';if(f.id==='night'&&f.cooldown<=0&&r<.22)command(m,1,'skill');return;}
 if(f.stun||f.knock||f.blockStun)return;const ranged=['dream','hope','sadness'].includes(f.id),desired=ranged?320:165;if(distance>desired+35){f.held.left=p.x<f.x;f.held.right=p.x>f.x;}else if(distance<115&&r<.3){f.held.left=p.x>f.x;f.held.right=p.x<f.x;}
 if(m.aiAttackWait>0||r<[.4,.25,.1][d])return;let key=null;const ready=key=>{
 if(!trialFighter(m,f))return key==='super'?f.meter>=100:f.cooldown<=0;
 const status=skillStatus(f,key);return status.affordable&&!status.remaining;
 };if(p.action&&p.action.t>p.action.start+p.action.active&&distance<260)key=r<.6||!ready('skill')?'heavy':'skill';else if(ready('super')&&distance<340&&r<.2)key='super';else if(ready('skill')&&(distance<250||ranged)&&r<.34)key='skill';else if(distance<135&&p.held.guard&&r<.3)key='throw';else if(distance<220)key=r<.75?'light':'heavy';else if(r<.07)key='jump';if(key){command(m,1,key);m.aiAttackWait=[.92,.65,.42][d]+m.rng()*.28;}}
function endRound(m){if(m.roundEnded)return;m.roundEnded=true;const [a,b]=m.fighters,ratio=a.hp/a.maxHp-b.hp/b.maxHp,winner=Math.abs(ratio)<.0001?-1:ratio>0?0:1;if(winner>=0)m.wins[winner]++;m.phase='round';m.result={winner,reason:a.hp<=0||b.hp<=0?'KO':'TIME',matchOver:winner>=0&&m.wins[winner]>=m.target,round:m.round};m.projectiles=[];m.zones=[];for(const f of m.fighters){f.held={};f.buffer=null;f.action=null;f.vx=0;}emit(m,'round',m.result);}
export function nextRound(m){if(m.phase!=='round'||m.result.matchOver)return false;const old=m.fighters;m.fighters=old.map((f,i)=>({...makeFighter(f.id,i),meter:f.meter*.5,lastRoute:f.lastRoute}));place(m);m.round++;m.time=60;m.intro=2.1;m.phase='intro';m.roundEnded=false;m.result=null;m.aiWait=1;m.aiAttackWait=1;m.hitstop=0;return true;}
export function resetTraining(m,distance='close'){m.fighters=m.fighters.map((f,i)=>({...makeFighter(f.id,i),x:(workshop(m)?WORKSHOP_WIDTH/2-640:0)+(distance==='close'?(i?725:555):(i?850:430)),meter:m.rulesTraining?30:100}));m.projectiles=[];m.zones=[];m.events=[];m.hitstop=0;m.phase='fight';m.training={damage:0,maxCombo:0,hits:0,blocks:0,misses:0,last:'選擇招式開始練習',lastBox:null};m.bestCombo=[0,0];m.totalDamage=[0,0];m.demo=null;}
export function prepareRoute(m,key){
 resetTraining(m);
 m.dummy='stand';
 if(workshop(m))m.fighters[1].x=m.fighters[0].x+(key==='chase-route'?150:108);
}
export function demonstration(m,key){
 m.rulesTraining=false;if(['combo','chase-route','air-route','long-route'].includes(key))prepareRoute(m,key);else resetTraining(m);if(key==='air'){command(m,0,'jump');m.demo={key,at:0,step:0};return true;}m.dummy='stand';if(['combo','chase-route','air-route','long-route'].includes(key)){
 m.demo={key,at:0,step:0};
}else{command(m,0,key);m.demo={key,at:0,step:99};}return true;}
export function step(m,dt=DT){if(!finite(dt,.00001,.05))return;m.clock+=dt;if(m.phase==='intro'){m.intro-=dt;if(m.intro<=0){m.phase='fight';emit(m,'fight',{round:m.round});}return;}if(m.phase!=='fight')return;if(m.hitstop>0){m.hitstop=Math.max(0,m.hitstop-dt);return;}if(m.mode!=='training')m.time=Math.max(0,m.time-dt);m.flash=Math.max(0,m.flash-dt);if(m.demo){m.demo.at+=dt;const f=m.fighters[0];if(m.demo.key==='skill'&&f.id==='night'&&m.demo.step===99&&m.demo.at>.18){command(m,1,'light');m.demo.step=100;}if(m.demo.key==='air'&&m.demo.step===0&&m.demo.at>.18){command(m,0,'air');m.demo.step=99;}if(['combo','chase-route','air-route','long-route'].includes(m.demo.key)){
 const demo=m.demo;
 const route=!workshop(m)?BY_ID[f.id].comboRoute:demo.key==='long-route'?(f.id==='growth'?['light','light','heavy','heavy','light','light','heavy']:['light','heavy','light','heavy','light','heavy','light']):demo.key==='chase-route'?(f.id==='growth'?['dashRight','dashAttack','light','light','heavy']:['dashRight','dashHeavy','light','heavy','light']):demo.key==='air-route'?(f.id==='growth'?['light','light','heavy','jump','air','airDown']:['jump','air','airDown']):strings[f.id];
 if(demo.key==='long-route')setHeld(m,0,'right',demo.step<route.length);
 const wanted=route[demo.step];
 const cross=workshop(m)&&demo.key==='air-route'&&f.id==='dream';
 if(cross){
  const opponent=m.fighters[1];
  if(demo.step===0)setHeld(m,0,'right',true);
  if(demo.step===1&&f.x>opponent.x){setHeld(m,0,'right',false);setHeld(m,0,'left',true);}
  if(demo.step>1)setHeld(m,0,'left',false);
 }
 if(wanted){
  const previous=route[demo.step-1];
  const permitted=demo.step===0||previous==='dashRight'||previous==='jump'&&airborne(f)&&(!cross||f.x>m.fighters[1].x)||f.action?.hit||!f.action&&f.combo>0;
  if(permitted){if(!workshop(m)&&wanted==='air'&&!airborne(f))command(m,0,'jump');else if(command(m,0,wanted))demo.step++;}
 }
 }if(m.demo.at>4.5){if(['air-route','long-route'].includes(m.demo.key)){setHeld(m,0,'left',false);setHeld(m,0,'right',false);}m.demo=null;}}ai(m,dt);
 for(const f of m.fighters)tick(m,f,dt);const[a,b]=m.fighters;if(Math.abs(a.y-b.y)<AIRBORNE_PUSH_CLEARANCE&&overlaps(pushBox(a),pushBox(b))){const edge=arenaWidth(m)-64,sign=a.x<=b.x?-1:1,overlap=94-Math.abs(a.x-b.x);a.x=clamp(a.x+sign*overlap/2,64,edge);b.x=clamp(b.x-sign*overlap/2,64,edge);if(Math.abs(a.x-b.x)<94){if(a.x===64||a.x===edge)b.x=clamp(a.x-sign*94,64,edge);else a.x=clamp(b.x+sign*94,64,edge);}}
 for(const f of m.fighters)faceOpponent(m,f);
 for(const p of m.projectiles){p.x+=p.vx*dt;p.y+=(p.vy||0)*dt;p.life-=dt;const target=m.fighters[1-p.owner],contact=projectileContact(p,hurtBox(target));if(p.life>0&&contact&&addDamage(m,m.fighters[p.owner],target,p.spec,contact)){const actor=m.fighters[p.owner];if(actor.action?.key===p.spec.key)actor.action.hit=true;p.life=0;}}m.projectiles=m.projectiles.filter(p=>p.life>0&&p.x>-100&&p.x<arenaWidth(m)+100&&p.y>-140&&p.y<FLOOR+65);
 for(const z of m.zones){z.delay-=dt;if(z.delay>0)continue;z.life-=dt;const target=m.fighters[1-z.owner],contact=!z.hit&&rectangleContact(zoneBox(z),hurtBox(target));if(contact)z.hit=addDamage(m,m.fighters[z.owner],target,z.spec,contact);}m.zones=m.zones.filter(z=>z.delay>0||z.life>0);
 if(m.mode==='training'){for(const f of m.fighters){if(f.hp<=0||f.hp<f.maxHp&&!f.stun&&!f.knock&&!m.fighters[1-f.index].comboTime){f.hp=f.maxHp;f.recoverable=0;}if(!m.rulesTraining)f.meter=100;}return;}if(a.hp<=0||b.hp<=0||m.time<=0)endRound(m);
}
export function snapshot(m){return{version:2,mode:m.mode,stage:m.stage,difficulty:m.difficulty,options:m.options,time:m.time,clock:m.clock,phase:m.phase,intro:m.intro,round:m.round,wins:[...m.wins],target:m.target,roundEnded:m.roundEnded,result:m.result,dummy:m.dummy,bestCombo:[...m.bestCombo],totalDamage:[...m.totalDamage],training:{...m.training},rngState:m.rng.state(),aiWait:m.aiWait,aiAttackWait:m.aiAttackWait,hitstop:m.hitstop,flash:m.flash,nextId:m.nextId,fighters:m.fighters.map(f=>({...f,held:{},buffer:null,lastTap:{}})),projectiles:structuredClone(m.projectiles),zones:structuredClone(m.zones)};}
export function restore(raw){if(!raw||![1,2].includes(raw.version)||!['story','free','survival','training','local'].includes(raw.mode)||!STAGES.some(s=>s.id===raw.stage)||!['easy','normal','hard'].includes(raw.difficulty)||!Array.isArray(raw.fighters)||raw.fighters.length!==2||!raw.fighters.every((f,i)=>BY_ID[f.id]&&f.index===i&&finite(f.hp,0,BY_ID[f.id].hp)&&f.maxHp===BY_ID[f.id].hp&&finite(f.x,0,raw.stage==='workshop'?WORKSHOP_WIDTH:1400)&&finite(f.y,-2000,594)&&finite(f.meter,0,100))||!finite(raw.time,0,60)||!['intro','fight','round'].includes(raw.phase)||!Number.isInteger(raw.round)||raw.round<1||raw.round>10000||!Array.isArray(raw.wins)||raw.wins.length!==2||raw.wins.some(v=>!Number.isInteger(v)||v<0||v>2)||!finite(raw.clock)||raw.phase==='round'&&(!raw.result||![-1,0,1].includes(raw.result.winner)||typeof raw.result.matchOver!=='boolean'))throw Error('對戰紀錄不正確');
 const m=createMatch({mode:raw.mode,p1:raw.fighters[0].id,p2:raw.fighters[1].id,stage:raw.stage,difficulty:raw.difficulty});m.time=raw.time;m.clock=raw.clock;m.round=raw.round;m.wins=[...raw.wins];m.phase=raw.phase;m.intro=raw.phase==='intro'?2:0;m.result=raw.result?structuredClone(raw.result):null;m.roundEnded=raw.phase==='round';m.dummy=['stand','guard','counter'].includes(raw.dummy)?raw.dummy:'stand';m.bestCombo=Array.isArray(raw.bestCombo)&&raw.bestCombo.length===2&&raw.bestCombo.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(trialFighter(m,m.fighters[i])?100:5))?[...raw.bestCombo]:[0,0];m.totalDamage=Array.isArray(raw.totalDamage)&&raw.totalDamage.length===2&&raw.totalDamage.every(v=>finite(v))?[...raw.totalDamage]:raw.fighters.map(f=>finite(f.damage)?f.damage:0);
 m.fighters=m.fighters.map((f,i)=>{const old=raw.fighters[i];Object.assign(f,{hp:old.hp,meter:old.meter,x:clamp(raw.version===1?old.x/1400*1280:old.x+(raw.stage==='workshop'?raw.options?.arena===4?0:raw.options?.arena===3?320:1040:0),64,arenaWidth(m)-64),y:FLOOR,facing:[-1,1].includes(old.facing)?old.facing:f.facing});for(const key of ['guard','recoverable','healUses','cooldown','shield','shieldTime'])if(finite(old[key],0,key==='guard'?100:1e4))f[key]=old[key];if(raw.version===1){f.invuln=.35;return f;}
 if([1,-1].includes(old.jumpSide))f.jumpSide=old.jumpSide;
 if(Array.isArray(old.routeHits)&&old.routeHits.length<=100&&old.routeHits.every(h=>h&&typeof h.key==='string'&&typeof h.across==='boolean'))f.routeHits=old.routeHits;
 if(typeof old.lastRoute==='string'&&Object.hasOwn(ROUTES[f.id]||{},old.lastRoute))f.lastRoute=old.lastRoute;
 f.knockLanded=old.knockLanded===null?null:finite(old.knockLanded,0,2)?old.knockLanded:undefined;f.knockSlam=old.knockSlam===true;
 if(trialFighter(m,f)){
  for(const slot of Object.keys(skillRules))if(finite(old.cooldowns?.[slot],0,skillRules[slot].cd))f.cooldowns[slot]=old.cooldowns[slot];
  f.received=Number.isInteger(old.received)&&finite(old.received,0,100)?old.received:0;
 }
 f.knockFacing=[-1,1].includes(old.knockFacing)?old.knockFacing:undefined;f.groundY=[FLOOR,...WORKSHOP_PLATFORMS.map(p=>p.y)].includes(old.groundY)?old.groundY:FLOOR;f.knockDuration=finite(old.knockDuration,0,2)?old.knockDuration:old.knock;f.fallValue=finite(old.fallValue,0,200)?old.fallValue:0;f.passive=finite(old.passive,0,3)?old.passive:0;f.passiveLast=typeof old.passiveLast==='string'?old.passiveLast:null;f.escapes=finite(old.escapes,0,1000)?old.escapes:0;
 for(const key of ['stun','blockStun','knock','rising','invuln','slow','comboTime','dash','poseTime','hits','blocked','damage','combo']){if(!finite(old[key],0,key==='combo'?(trialFighter(m,f)?100:5):1e8))throw Error('角色狀態不正確');f[key]=old[key];}
 for(const key of ['vx','vy','y']){if(!finite(old[key],key==='y'?-2000:-3000,key==='y'?FLOOR:3000))throw Error('動作位置不正確');f[key]=old[key];}
 if(old.action){const a=old.action;if(!['light','heavy','skill','super','throw','launcher','sweep','air','finisher','dashAttack','dashHeavy','skillUp','skillDown','airDown','skill2','normalRise'].includes(a.key)||!finite(a.t,0,4)||typeof a.hit!=='boolean'||typeof a.fired!=='boolean')throw Error('招式紀錄不正確');f.held.down=a.height==='low';f.y=a.air?Math.min(f.y,FLOOR-13):f.y;const spec=moveSpec(f,a.key);f.held={};if(a.t>spec.start+spec.active+spec.end+.05)throw Error('招式時間不正確');f.action={...spec,...(trialFighter(m,f)&&spec.height!=='low'&&contactBands[a.key]?{contactBand:contactBands[a.key]}:{}),t:a.t,hit:a.hit,fired:a.fired,route:Number.isInteger(a.route)&&a.route>=-1&&a.route<=3?a.route:-1};}return f;});
 if(raw.version===2){if(!Array.isArray(raw.projectiles)||!Array.isArray(raw.zones)||raw.projectiles.length>20||raw.zones.length>20)throw Error('場上攻擊紀錄不正確');const attack=s=>{if(!s||!['skill','super','dashAttack','dashHeavy','skillUp','skillDown','skill2'].includes(s.key)||!finite(s.damage,0,400)||!finite(s.stun,0,2)||!finite(s.knock,0,200))throw Error('攻擊資料不正確');return structuredClone(s);};
 m.projectiles=raw.projectiles.map(p=>{if(![0,1].includes(p.owner)||!finite(p.x,-150,arenaWidth(m)+150)||!finite(p.y,-2000,FLOOR+65)||('vy'in p&&!finite(p.vy,-550,550))||!finite(p.vx,-1500,1500)||!finite(p.life,0,3)||!finite(p.radius,1,100))throw Error('飛行攻擊位置不正確');return{...p,spec:attack(p.spec)};});
 m.zones=raw.zones.map(z=>{if(![0,1].includes(z.owner)||!finite(z.x,0,arenaWidth(m))||!finite(z.delay,-5,2)||!finite(z.life,-.1,2)||!finite(z.radius,1,300)||typeof z.hit!=='boolean')throw Error('場地攻擊位置不正確');return{...z,spec:attack(z.spec)};});
 m.intro=finite(raw.intro,0,3)?raw.intro:0;m.hitstop=finite(raw.hitstop,0,.2)?raw.hitstop:0;m.flash=finite(raw.flash,0,.2)?raw.flash:0;m.aiWait=finite(raw.aiWait,-5,3)?raw.aiWait:.5;m.aiAttackWait=finite(raw.aiAttackWait,-1000,3)?raw.aiAttackWait:.5;m.rng=random(Number.isInteger(raw.rngState)?raw.rngState:Date.now());m.nextId=Number.isInteger(raw.nextId)?Math.max(0,raw.nextId):0;
 if(raw.training&&['damage','maxCombo','hits','blocks','misses'].every(k=>finite(raw.training[k])))m.training={...raw.training,last:String(raw.training.last).slice(0,200)};
 }else m.training={damage:m.totalDamage[0],maxCombo:m.bestCombo[0],hits:0,blocks:0,misses:0,last:'舊版進度已保留，依新規則接續回合',lastBox:null};return m;
}
