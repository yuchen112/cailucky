import {CONTROLS} from './cast.mjs?v=20261008-complete2';
import {command,setHeld,clearInputs} from './core.mjs?v=20261008-complete2';
const heldKeys=['left','right','up','down','lightHeld'];
export class Input {
 constructor(stage,getMatch,active,settings,menu){this.stage=stage;this.getMatch=getMatch;this.active=active;this.settings=settings;this.menu=menu;this.sources=new Map();this.order=0;this.attacks=new Map();this.taps=[{},{}];this.gamepadPrevious=[];this.pointerMoves=new Map();this.stickId=null;this.bind=null;
 for(const name of ['dblclick','gesturestart','gesturechange','gestureend'])stage.addEventListener(name,e=>e.preventDefault(),{passive:false});
 stage.addEventListener('dragstart',e=>e.preventDefault());
 stage.addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('keydown',e=>this.key(e,true));document.addEventListener('keyup',e=>this.key(e,false));window.addEventListener('blur',()=>this.reset());
 stage.addEventListener('pointerdown',e=>this.pointer(e));window.addEventListener('pointermove',e=>this.move(e));window.addEventListener('pointerup',e=>this.release(e));window.addEventListener('pointercancel',e=>this.release(e));stage.addEventListener('lostpointercapture',e=>this.release(e));window.addEventListener('gamepaddisconnected',()=>this.reset());}
 merged(){
  const m=this.getMatch();if(!m)return;
  for(let i=0;i<(m.mode==='local'?2:1);i++){
   const sources=[...this.sources.values()].filter(source=>source.i===i);
   const order=key=>Math.max(0,...sources.map(source=>source.order[key]||0));
   const left=order('left'),right=order('right');
   setHeld(m,i,'left',left>right);setHeld(m,i,'right',right>left);
   for(const key of ['up','down','lightHeld'])setHeld(m,i,key,order(key)>0);
  }
 }
 put(source,i,keys){
  const previous=this.sources.get(source);
  if(keys.length===previous?.keys.length&&keys.every(key=>previous.keys.includes(key)))return;
  if(!keys.length&&!previous)return;
  if(keys.length){
   const order=Object.fromEntries(keys.map(key=>[key,previous?.order[key]||++this.order]));
   this.sources.set(source,{i,keys,order});
  }else this.sources.delete(source);
  this.merged();
 }
 attackEdge(source,i,key,down){
  if(key==='light')this.put(source+':held',i,down?['lightHeld']:[]);
  if(!down){this.attacks.delete(source);return;}
  if(this.attacks.has(source))return;
  const now=performance.now();
  const opposite=key==='light'?'heavy':'light';
  const chord=this.getMatch()?.stage!=='workshop'&&[...this.attacks.values()].find(press=>press.i===i&&press.key===opposite&&now-press.at<105);
  this.attacks.set(source,{i,key,at:now});
  if(chord){chord.at=-Infinity;this.attacks.get(source).at=-Infinity;}
  this.action(i,chord?'throw':key);
 }
 action(i,key){
  const m=this.getMatch();if(!this.active()||!m)return;
  const fighter=m.fighters[i];
  if(key==='light'&&fighter.stun>0)return;
  const air=fighter.y<(fighter.groundY??546)-12;
  if(key==='dash')key=(fighter.held.left||(!fighter.held.right&&fighter.facing<0))?'dashLeft':'dashRight';
  else if(key==='skill'&&fighter.held.up)key='skillUp';
  else if(key==='skill'&&fighter.held.down)key='skillDown';
  else if(key==='heavy'&&air&&(fighter.held.down||fighter.action?.key==='air'))key='airDown';
  else if(['light','heavy'].includes(key)&&air)key='air';
  else if(['light','heavy'].includes(key)&&fighter.dash>0)key=key==='heavy'?'dashHeavy':'dashAttack';
  else if(key==='heavy'&&fighter.held.up&&m.stage==='workshop'&&['growth','dream'].includes(fighter.id))key='launcher';
  else if(key==='heavy'&&fighter.held.down)key='sweep';
  
  command(m,i,key);
 }
 key(e,down){if(this.bind&&down){e.preventDefault();const fn=this.bind;this.bind=null;fn(e.code);return;}if(!down){this.attacks.delete('key:'+e.code);this.put('key:'+e.code+':held',0,[]);}if(e.target.matches?.('input,select,textarea'))return;if(!this.active()){if(down&&!e.repeat)this.menu(e.code);return;}if(e.code==='Escape'){if(down&&!e.repeat)this.menu('Escape');return;}for(let i=0;i<2;i++){if(i===1&&this.getMatch()?.mode!=='local')continue;const map=this.settings().keys?.[i?'p2':'p1']||CONTROLS[i?'p2':'p1'];for(const[key,code]of Object.entries(map))if(code===e.code){e.preventDefault();if(heldKeys.includes(key)){this.put('key:'+code,i,down?[key]:[]);if(down&&!e.repeat&&['left','right'].includes(key)){const now=performance.now(),last=this.taps[i][key]??-Infinity;if(now-last<240)this.action(i,key==='left'?'dashLeft':'dashRight');this.taps[i][key]=now;}}else if(down&&!e.repeat){if(key==='light'||key==='heavy')this.attackEdge('key:'+e.code,i,key,true);else this.action(i,key);}}}}
 pointer(e){const control=e.target.closest('[data-control],#joystick');if(!control||!this.active())return;e.preventDefault();control.setPointerCapture?.(e.pointerId);if(control.id==='joystick'){if(this.stickId!==null)return;this.stickId=e.pointerId;this.moveStick(e);return;}const key=control.dataset.control;this.pointerMoves.set(e.pointerId,key);control.classList.add('pressed');if(heldKeys.includes(key))this.put('pointer:'+e.pointerId,0,[key]);else if(key==='light'||key==='heavy')this.attackEdge('pointer:'+e.pointerId,0,key,true);else this.action(0,key);}
 moveStick(e){const el=this.stage.querySelector('#joystick');if(!el)return;const p=this.settings(),sense=p.stickSense??1,dead=p.stickDead??.24,up=p.stickUp??.56,down=p.stickDown??.52;const r=el.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width*.34),dy=(e.clientY-r.top-r.height/2)/(r.height*.34),length=Math.hypot(dx,dy),nx=dx/Math.max(1,length),ny=dy/Math.max(1,length);const keys=[];if(nx*sense<-dead)keys.push('left');if(nx*sense>dead)keys.push('right');if(ny*sense>down)keys.push('down');if(ny*sense<-Math.max(.16,up-.24))keys.push('up');this.put('pointer:'+e.pointerId,0,keys);
  const direction=keys.find(key=>key==='left'||key==='right');
  if(direction&&direction!==this.stickDirection){
   const now=performance.now(),last=this.taps[0][direction]??-Infinity;
   if(now-last<(p.stickDashMs??240))this.action(0,direction==='left'?'dashLeft':'dashRight');
   this.taps[0][direction]=now;
  }
  this.stickDirection=direction;
  if(ny*sense<-up&&!this.stickJump){this.stickJump=true;this.action(0,'jump');}
  if(ny*sense>-up*.55)this.stickJump=false;
  const knob=el.querySelector('.knob');knob.style.transform='translate('+nx*47+'px,'+ny*47+'px)';}
 move(e){if(e.pointerId===this.stickId)this.moveStick(e);}
 release(e){this.attacks.delete('pointer:'+e.pointerId);this.put('pointer:'+e.pointerId+':held',0,[]);this.put('pointer:'+e.pointerId,0,[]);const key=this.pointerMoves.get(e.pointerId);this.pointerMoves.delete(e.pointerId);if(key&&!Array.from(this.pointerMoves.values()).includes(key))this.stage.querySelector('[data-control="'+key+'"]')?.classList.remove('pressed');if(e.pointerId===this.stickId){this.stickId=null;this.stickJump=false;this.stickDirection=null;const knob=this.stage.querySelector('.knob');if(knob)knob.style.transform='';}}
 poll(){const pads=Array.from(navigator.getGamepads?.()||[]).filter(Boolean).slice(0,2);for(let i=0;i<2;i++){const p=i===1&&this.getMatch()?.mode!=='local'?null:pads[i],previous=this.gamepadPrevious[i]||{};if(!p){for(const key of ['light','heavy'])this.attacks.delete('pad:'+i+':'+key);this.put('pad:'+i+':light:held',i,[]);this.put('pad:'+i,i,[]);this.gamepadPrevious[i]={};continue;}const b=n=>!!p.buttons[n]?.pressed,x=p.axes[0]||0,y=p.axes[1]||0,keys=[];if(x<-.3||b(14))keys.push('left');if(x>.3||b(15))keys.push('right');if(y>.4||b(13))keys.push('down');if(y<-.4||b(12))keys.push('up');const now={light:b(0),heavy:b(1),skill:b(2),skill2:b(4)||b(6),jump:b(3),dash:b(10),super:b(5)||b(7),pause:b(9),left:keys.includes('left'),right:keys.includes('right'),down:keys.includes('down')};if(this.active()){this.put('pad:'+i,i,keys);
  for(const direction of ['left','right'])if(now[direction]&&!previous[direction]){
   const time=performance.now(),last=this.taps[i]['pad-'+direction]??-Infinity;
   if(time-last<240)this.action(i,direction==='left'?'dashLeft':'dashRight');
   this.taps[i]['pad-'+direction]=time;
  }for(const k of ['light','heavy'])if(now[k]!==!!previous[k])this.attackEdge('pad:'+i+':'+k,i,k,now[k]);
  for(const k of ['skill','skill2','jump','dash','super'])if(now[k]&&!previous[k])this.action(i,k);if(now.pause&&!previous.pause)this.menu('Escape');}else if(i===0){for(const[k,code]of [['left','ArrowLeft'],['right','ArrowRight'],['down','ArrowDown'],['jump','ArrowUp'],['light','Enter'],['heavy','Escape']])if(now[k]&&!previous[k])this.menu(code);}this.gamepadPrevious[i]=now;} }
 reset(){this.sources.clear();this.attacks.clear();this.pointerMoves.clear();this.stickId=null;this.stickJump=false;this.stickDirection=null;this.taps=[{},{}];const m=this.getMatch();if(m)clearInputs(m);this.stage.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'));const knob=this.stage.querySelector('.knob');if(knob)knob.style.transform='';}
}

