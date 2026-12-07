import {EffectsPainter} from './effects.mjs?v=0153';
import {REDRAW_FRAMES} from './redraw-frames.mjs';
import {COSTUMES} from '../costumes.mjs';
import {FRAME_BOXES,battlePose,RECOVERY_LEAD,recoveryFramesAt} from './animation.mjs';
import {available} from './trial-art/poses.mjs';
import {CAST,BY_ID,STAGES,ART} from './cast.mjs?v=20261207-mobile153';
import {WIDTH,HEIGHT,FLOOR,hurtBox,attackBox,zoneBox,arenaWidth,WORKSHOP_PLATFORMS} from './core.mjs?v=20261207-mobile153';
const CAST_BODY=new Set(['joy','night','trust','memory','healing','hope']);
const CAST_HEAVY_POSE=new Set(['sadness','luck']);
export const BOOT_ASSETS=[ART.return,ART.menu,ART.logo,ART.button,ART.panel,BY_ID.growth.poses.idle,BY_ID.dream.poses.idle,BY_ID.growth.poses['walk-a'],BY_ID.growth.poses['walk-b']];
export const SELECT_ASSETS=[ART.select,ART.card,...CAST.flatMap(c=>[c.portrait,c.poses.idle])].filter(src=>!BOOT_ASSETS.includes(src));
export function matchAssets(m){return [...Object.values(ART),STAGES.find(s=>s.id===m.stage).art,...m.fighters.flatMap(f=>Object.values(BY_ID[f.id].poses))];}
async function mapImages(entries,load){
 let index=0;
 await Promise.all(Array.from({length:Math.min(4,entries.length)},async()=>{
  while(index<entries.length){const entry=entries[index++];await load(entry);}
 }));
}
export class Painter {
 constructor(canvas,settings){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.settings=settings;this.images=new Map();this.frameImages=new Map();this.meta={};this.pending=new Map();this.urls=new Map();this.sources=new Map();this.fx=new EffectsPainter(this.ctx,path=>this.image(path),index=>this.settings()[index===1?'effectP2':'effectP1']);this.camera=null;this.outlines=new Map();this.low=false;addEventListener("cxq-quality-change",event=>{if(this.settings().quality==="auto"){this.low=event.detail.quality==="economy";this.resize();}});}
 url(src){return this.path(src)||'trial-art/clear.png';}
 path(src){
  if(src==='workshop-left'||src==='workshop-right')return available.has(src)?'trial-art/'+src+'.webp':'trial-art/workshop.webp';
  if([ART.menu,ART.select,STAGES.find(s=>s.id==='workshop').art].includes(src))return 'trial-art/workshop.webp';
  for(const {id} of CAST){
   if(BY_ID[id].portrait===src)return 'trial-art/'+id+(['growth','dream'].includes(id)?'-idle.webp':'-portrait.webp');
   const pose=Object.keys(BY_ID[id].poses).find(key=>BY_ID[id].poses[key]===src);
   if(!pose)continue;
   const key=['light','heavy','skill','super','guard','jump','hurt','crouch','down','victory','walk-a','walk-b'].includes(pose)?pose:
     pose.startsWith('sweep')?'sweep':pose.startsWith('finisher')?'finisher':pose.startsWith('launcher')?'launcher':pose.startsWith('air')?'air':pose.startsWith('walk')?(pose==='walk-c'||pose==='walk-e'?'walk-a':'walk-b'):'idle';
   const generic=key==='idle'&&['skill','victory'].includes(pose)?pose:key;
   return 'trial-art/'+(available.has(id+'-'+generic)?id+'-'+generic:id+'-idle')+'.webp';
  }
  return null;
 }
 image(path){
  if(!this.pending.has(path)){
   const result=new Promise((resolve,reject)=>{
    const image=new Image();
    const timer=setTimeout(()=>reject(Error('圖片載入逾時：'+path)),14000);
    image.onload=()=>{clearTimeout(timer);resolve(image);};
    image.onerror=()=>{clearTimeout(timer);reject(Error('無法讀取圖片：'+path));};
    image.src=path;
   }).catch(error=>{this.pending.delete(path);throw error;});
   this.pending.set(path,result);
  }
  return this.pending.get(path);
 }
 async group(files, progress=()=>{}){
  let complete=0;
  const sources=[...new Set(files)].filter(src=>this.path(src));
  progress(0,sources.length);
  await mapImages(sources,async src=>{
   this.images.set(src,await this.image(this.path(src)));
   progress(++complete,sources.length);
  });
 }
 async load(progress){await this.group(BOOT_ASSETS,progress);this.resize();}
 source(src){return this.sources.get(src)||src;}
 async battle(m,progress=()=>{}){
  this.fx.clear();
  await this.fx.load();
  await this.group([...matchAssets(m),'workshop-left','workshop-right'],progress);this.camera=null;
  const cosmetics=[...new Set(m.options?.cosmetics||[])].filter(id=>Object.hasOwn(COSTUMES,id));
  await mapImages(cosmetics,async id=>{
   try{this.frameImages.set('costume-'+id,await this.image('trial-art/'+COSTUMES[id].art));}
   catch(error){console.warn(error.message);}
  });
  const ids=[...new Set(m.fighters.map(f=>f.id))];
  const repaints=ids.flatMap(id=>Object.keys(REDRAW_FRAMES[id]||{}).map(pose=>id+'-'+pose));
  const redrawn=new Set(repaints);
  const originals=[...available].filter(frame=>ids.some(id=>frame.startsWith(id+'-'))&&!redrawn.has(frame));
  const frames=[...originals,...repaints];
  let loaded=0;
  progress(0,frames.length);
  await mapImages(frames,async frame=>{
   try{
    const key=redrawn.has(frame)?frame+'-repaint':frame;
    const hero=frame.endsWith('-skill')?frame.slice(0,-6):null;
    const file=CAST_BODY.has(hero)?frame+'-body':CAST_HEAVY_POSE.has(hero)?hero+'-heavy-repaint':key;
    this.frameImages.set(key,await this.image('trial-art/'+file+'.webp'));
   }catch(error){
    console.warn(error.message);
    if(redrawn.has(frame)&&available.has(frame)){
     this.frameImages.set(frame,await this.image('trial-art/'+frame+'.webp'));
    }else if(frame.endsWith('-idle'))throw error;
   }
   progress(++loaded,frames.length);
  });
 }
 resize(){const quality=this.settings().quality,ratio=quality==='low'||this.low||(quality==='auto'&&matchMedia('(pointer: coarse)').matches)?1:Math.min(1.5,devicePixelRatio||1);if(!this.ctx)throw Error('此瀏覽器無法啟用戰鬥畫布');
  const width=Math.round(WIDTH*ratio),height=Math.round(HEIGHT*ratio);
  if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
  this.ctx.setTransform(width/WIDTH,0,0,height/HEIGHT,0,0);}
 sprite(id,pose,x,y,height,facing=1,alpha=1,lean=0){
  const fallback={windup:'guard',recover:'idle',sweep:'heavy',launcher:'skill',air:'jump',finisher:'heavy',throw:'heavy','walk-pass':'idle'};
  const requested=pose==='skill'&&CAST_HEAVY_POSE.has(id)?'heavy':pose;
  const artPose=available.has(id+'-'+requested)?requested:fallback[requested]||'idle';
  const src=BY_ID[id].poses[artPose]||BY_ID[id].poses.idle;
  const repaint=this.frameImages.get(id+'-'+artPose+'-repaint');
  const img=repaint||this.frameImages.get(id+'-'+artPose)||this.images.get(src);
  if(!img)return;
  const [anchor,poseHeight]=repaint?REDRAW_FRAMES[id][artPose]:FRAME_BOXES[id][artPose];
  const length=poseHeight*height/BY_ID[id].height;
  const aspect=img.width/img.height;
  const w=['down','rest','collapsed'].includes(artPose)?length:length*aspect;
  const fullH=w/aspect;
  const ctx=this.ctx;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(facing,1);
  ctx.rotate(lean);
  ctx.globalAlpha=alpha;
  this.drawCostume(artPose,fullH);
  ctx.drawImage(img,-w*anchor,-fullH,w,fullH);
  ctx.restore();
 }
 drawCostume(pose,height){
  const img=this.frameImages.get('costume-'+this.actorCostume);
  if(!img)return;
  const low=['collapsed','down','rest'].includes(pose);
  const h=height*(low?.59:.49),w=h*img.width/img.height;
  this.ctx.drawImage(img,-w*.94,-height*(low?.79:.57),w,h);
 }
 groundedPose(f,pose,angle,offset=0,lift=0,alpha=1){
  const id=f.id,repaint=this.frameImages.get(id+'-'+pose+'-repaint');
  const img=repaint||this.frameImages.get(id+'-'+pose);
  if(!img){this.sprite(id,'idle',f.x,f.y,BY_ID[id].height,f.knockFacing||f.facing,alpha);return;}
  const [anchor,length]=repaint?REDRAW_FRAMES[id][pose]:FRAME_BOXES[id][pose],aspect=img.width/img.height;
  const w=['collapsed','down'].includes(pose)?length:length*aspect,h=w/aspect;
  const key=id+'-'+pose+(repaint?'-repaint':'');
  if(!this.outlines.has(key)){
   const sample=document.createElement('canvas');sample.width=72;sample.height=72;
   const context=sample.getContext('2d',{willReadFrequently:true});
   context.drawImage(img,0,0,72,72);
   const pixels=context.getImageData(0,0,72,72).data,points=[];
   for(let x=0;x<72;x++)for(let y=71;y>=0;y--){
    if(pixels[(y*72+x)*4+3]>130){points.push([x/71,y/71]);break;}
   }
   this.outlines.set(key,points);
  }
  const sin=Math.sin(angle),cos=Math.cos(angle),facing=f.knockFacing||f.facing;
  const bottom=Math.max(...this.outlines.get(key).map(([x,y])=>(x-anchor)*w*sin+(y-1)*h*cos));
  const c=this.ctx;
  c.save();

  c.translate(f.x+offset*facing,f.y-bottom-lift);
  c.scale(facing,1);
  c.rotate(angle);
  c.globalAlpha=alpha;
  this.drawCostume(pose,h);
  c.drawImage(img,-w*anchor,-h,w,h);
  c.restore();
 }
 impactPose(f){
  if(f.knockLanded===null){
   const span=f.knockSlam?.14:.26;
   const p=Math.min(1,((f.knockDuration||.72)-f.knock)/span);
   const turn=.12+1.20*p*p*(3-2*p);
   this.groundedPose(f,'fall',-turn,28*p);
   return;
  }
  if(f.knock>RECOVERY_LEAD){
   const p=Math.min(1,(f.knockLanded-f.knock)/.12);
   this.groundedPose(f,'collapsed',-.10*(1-p),-10*(1-p),4*Math.sin(Math.PI*p));
   return;
  }
  const elapsed=f.knock?RECOVERY_LEAD-f.knock:RECOVERY_LEAD+.37-f.rising;
  const frames=recoveryFramesAt(f.id,elapsed);
  for(const frame of frames)this.groundedPose(f,frame.pose,frame.angle,frame.offset,0,frame.alpha);
 }
 rosterRecovery(f){
  const time=f.knock?RECOVERY_LEAD-f.knock:RECOVERY_LEAD+.37-f.rising;
  if(time<.05){this.groundedPose(f,'down',-.16*Math.max(0,time/.05));return;}
  if(time<.18){
   const p=(time-.05)/.13;
   this.groundedPose(f,'rise-palms',-.26*(1-p),-7*(1-p));
   return;
  }
  if(time<.38){
   const p=(time-.18)/.20;
   this.groundedPose(f,'rise-knee',-.22*(1-p),6*p);
   return;
  }
  const p=Math.min(1,(time-.38)/.095);
  this.groundedPose(f,'idle',-.09*(1-p),5*(1-p));
 }
 legacyFall(f){
  const id=f.id,img=this.frameImages.get(id+'-fall');
  if(!img)return;
  const [anchor,height]=FRAME_BOXES[id].fall;
  const w=img.width*height/img.height;
  if(!this.outlines.has(id)){
   const sample=document.createElement('canvas');
   sample.width=72;sample.height=72;
   const c=sample.getContext('2d',{willReadFrequently:true});
   c.drawImage(img,0,0,72,72);
   const data=c.getImageData(0,0,72,72).data,points=[];
   for(let x=0;x<72;x++){
    for(let y=0;y<72;y++)if(data[(y*72+x)*4+3]>90){points.push([x/71,y/71]);break;}
    for(let y=71;y>=0;y--)if(data[(y*72+x)*4+3]>90){points.push([x/71,y/71]);break;}
   }
   this.outlines.set(id,points);
  }
  const phase=f.knock>0?Math.min(1,Math.max(0,((f.knockDuration||.62)-f.knock)/.21)):Math.min(1,f.rising/.30);
  const eased=phase*phase*(3-2*phase);
  const angle=-Math.PI*.34*eased;
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const bottom=Math.max(0,...this.outlines.get(id).map(([x,y])=>(x-anchor)*w*sin+(y-1)*height*cos));
  const c=this.ctx;
  c.save();
  c.translate(f.x,f.y-bottom-52*Math.sin(phase*Math.PI));
  c.scale(f.knockFacing||f.facing,1);c.rotate(angle);
  c.drawImage(img,-anchor*w,-height,w,height);
  c.restore();
 }
 arena(m,view){
  const c=this.ctx,wing=(arenaWidth(m)-WIDTH)/2;
  const top=FLOOR-FLOOR/view.scale,height=HEIGHT/view.scale;
  this.bitmap('workshop-left',0,top,wing,height);
  this.bitmap(ART.menu,wing,top,WIDTH,height);
  this.bitmap('workshop-right',wing+WIDTH,top,wing,height);
  c.fillStyle='rgba(8,16,33,.31)';c.fillRect(0,top,arenaWidth(m),height);
  for(const p of WORKSHOP_PLATFORMS){
   const {x,y,w}=p;
   c.fillStyle='#081427';
   c.beginPath();c.moveTo(x-5,y-3);c.lineTo(x+w+5,y-3);c.lineTo(x+w-12,y+33);c.lineTo(x+12,y+33);c.closePath();c.fill();
   c.fillStyle='#17616f';
   c.beginPath();c.moveTo(x,y+8);c.lineTo(x+w,y+8);c.lineTo(x+w-13,y+27);c.lineTo(x+13,y+27);c.closePath();c.fill();
   c.fillStyle='#083342';c.fillRect(x+19,y+15,w-38,9);
   c.fillStyle='#79e4ee';c.fillRect(x,y,w,8);
   c.fillStyle='#e3ffff';c.fillRect(x+6,y,w-12,2);
   c.fillStyle='#a9f5f9';
   for(const edge of [x+16,x+w-16]){
    c.beginPath();c.moveTo(edge-5,y+10);c.lineTo(edge+5,y+10);c.lineTo(edge,y+17);c.closePath();c.fill();
   }
   c.fillStyle='#42b9c7';c.fillRect(x+w/2-14,y+21,28,3);
  }
 }
 view(m,elapsed){
  const width=arenaWidth(m),[a,b]=m.fighters;
  if(width===WIDTH)return {x:0,scale:1};
  const separation=Math.abs(a.x-b.x);
  const scale=Math.min(.59,WIDTH/(separation+520));
  const midpoint=(a.x+b.x)/2;
  const factor=Math.min(1,elapsed*12);
  this.camera??={center:midpoint,scale};
  this.camera.center+=(midpoint-this.camera.center)*factor;
  this.camera.scale+=(scale-this.camera.scale)*factor;
  const zoom=Math.min(scale,this.camera.scale);
  const left=Math.max(0,Math.max(a.x,b.x)+150-WIDTH/zoom);
  const right=Math.min(width-WIDTH/zoom,Math.min(a.x,b.x)-150);
  let x=this.camera.center-WIDTH/(2*zoom);
  x=Math.max(0,Math.min(width-WIDTH/zoom,Math.max(left,Math.min(right,x))));
  return {x,scale:zoom};
 }
 shadow(f){
  const floor=f.groundY??FLOOR,c=this.ctx,air=Math.max(0,floor-f.y),size=f.knock>0?77:49;
  c.save();
  c.globalAlpha=Math.max(.09,.37-air/850);
  c.fillStyle='#080e20';
  c.beginPath();
  c.ellipse(f.x,floor+2,size+air*.12,9+air*.016,0,0,Math.PI*2);
  c.fill();
  c.restore();
 }
 bitmap(src,x,y,w,h,alpha=1,flip=false){const img=this.images.get(src);if(!img){
  if(![ART.hit,ART.block,ART.projectile].includes(src))return;
  const c=this.ctx,cx=x+w/2,cy=y+h/2;
  c.save();c.translate(cx,cy);c.scale(w/2,h/2);c.globalAlpha=alpha;
  c.strokeStyle=src===ART.hit?'#ffe4a4':src===ART.block?'#a3fff0':'#cfb4ff';
  c.fillStyle=c.strokeStyle;c.lineWidth=.055;c.beginPath();
  if(src===ART.block){c.ellipse(0,0,.72,.89,0,0,Math.PI*2);c.stroke();}
  else{for(let i=0;i<16;i++){let a=i*Math.PI/8,r=i%2?.25:.86;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fill();}
  c.restore();return;
 }const b=this.meta[src.split('/').pop().replace('.webp','')]?.bounds||{x:0,y:0,w:1,h:1},c=this.ctx;c.save();c.globalAlpha=alpha;c.translate(flip?x+w:x,y);if(flip)c.scale(-1,1);c.drawImage(img,-w*b.x/b.w,-h*b.y/b.h,w/b.w,h/b.h);c.restore();}
 draw(m,elapsed=1/60){const c=this.ctx;c.clearRect(0,0,WIDTH,HEIGHT);const stage=STAGES.find(s=>s.id===m.stage)||STAGES[0];const view=this.view(m,elapsed);
 if(arenaWidth(m)===WIDTH)this.bitmap(stage.art,0,0,WIDTH,HEIGHT);else{c.fillStyle='#10192c';c.fillRect(0,0,WIDTH,HEIGHT);}
 c.save();
 c.translate(-view.x*view.scale,FLOOR*(1-view.scale));
 c.scale(view.scale,view.scale);
 if(arenaWidth(m)>WIDTH)this.arena(m,view);
 this.fx.catchUp(m.events);
 c.save();const reduced=this.settings().reducedMotion;
 const shake=!reduced&&m.hitstop>.075?Math.min(4,m.hitstop*32):0;
 if(shake)c.translate(Math.sin(m.clock*93)*shake,0);
 this.fx.hazards(m,FLOOR);
 for(const f of m.fighters)this.shadow(f);
 for(const f of [...m.fighters].sort((a,b)=>a.y-b.y)){
  this.actorCostume=m.options?.cosmetics?.[f.index];
  const pose=battlePose(f,m,f.groundY??FLOOR);
  const alpha=f.invuln>0&&!this.settings().reducedMotion&&Math.floor(m.clock*14)%2?.74:1;
  if(m.stage==='workshop'&&(f.id==='growth'||f.id==='dream')&&f.knockLanded!==undefined&&(f.knock>0||f.rising>0)){
   this.impactPose(f);
  }else if(m.stage==='workshop'&&f.knock>0&&this.frameImages.has(f.id+'-fall')){
   const t=(f.knockDuration||.62)-f.knock;
   if(t<.21)this.legacyFall(f);
   else{
    const bounce=Math.max(0,1-(t-.21)/.07)*Math.max(0,Math.sin((t-.21)*45))*7;
    this.sprite(f.id,'collapsed',f.x,f.y-bounce,BY_ID[f.id].height,f.knockFacing||f.facing);

   }
  }else if(m.stage==='workshop'&&f.rising>0&&this.frameImages.has(f.id+'-getup')){
   const key=f.rising>.17?'getup':f.rising>.045?'kneel':'idle';
   this.sprite(f.id,key,f.x,f.y+(key==='getup'&&f.id==='growth'?18:0),BY_ID[f.id].height,key==='idle'?f.facing:f.knockFacing||f.facing);
  }
  else if(m.stage==='workshop'&&Number.isFinite(f.knockLanded)&&this.frameImages.has(f.id+'-rise-knee-repaint')&&(f.rising>0||f.knock>0&&f.knock<=RECOVERY_LEAD)){
   this.rosterRecovery(f);
  }
  else if(f.knock&&f.knockLanded===null){
   const p=Math.min(1,((f.knockDuration||.72)-f.knock)/.28);
   this.sprite(f.id,'hurt',f.x,f.y,BY_ID[f.id].height,f.knockFacing||f.facing,1,-.12-p*.81);
  }
  else this.sprite(f.id,f.rising>0?'crouch':pose.key,f.x,f.y,BY_ID[f.id].height,f.facing,alpha,this.settings().reducedMotion?0:pose.lean||0);
  this.fx.shield(f);
 }
 this.actorCostume=null;
 this.fx.projectiles(m);
 this.fx.contacts(elapsed,reduced);
 if(this.settings().hitboxes){
  c.save();c.lineWidth=2;
  for(const f of m.fighters){
   const h=hurtBox(f),a=attackBox(f);
   c.strokeStyle='#70ffcf';c.strokeRect(h.x,h.y,h.w,h.h);
   if(a){c.strokeStyle='#ff7357';c.strokeRect(a.x,a.y,a.w,a.h);}
  }
  c.strokeStyle='#ff7357';
  for(const p of m.projectiles){c.beginPath();c.arc(p.x,p.y,p.radius,0,Math.PI*2);c.stroke();}
  for(const z of m.zones){
   const b=zoneBox(z);
   c.setLineDash(z.delay>0?[8,6]:[]);
   c.strokeRect(b.x,b.y,b.w,b.h);
  }
  c.restore();
 }
 c.restore();c.restore();for(let i=0;i<2;i++){const hit=[...m.events].reverse().find(e=>['hit','counter'].includes(e.type)&&e.fighter===i&&e.combo>1&&m.clock-e.at<.85);if(hit){c.font='900 italic 38px system-ui';c.fillStyle='#fff0b0';c.textAlign=i?'right':'left';c.fillText(hit.combo+' HITS',i?WIDTH-35:35,235);}}c.textAlign='left';}
 showcase(left,right,t=0){this.bitmap(ART.select,0,0,WIDTH,HEIGHT);this.sprite(left,'idle',235,494,BY_ID[left].height*1.02,1);this.sprite(right,'idle',1045,494,BY_ID[right].height*1.02,-1);}
 menu(t){this.bitmap(ART.menu,0,0,WIDTH,HEIGHT);this.sprite('growth',Math.floor(t*2)%2?'walk-a':'walk-b',255,605,375,1);this.sprite('dream','idle',1030,605,350,-1);}
 result(id,win){this.bitmap(ART.menu,0,0,WIDTH,HEIGHT);this.sprite(id,win?'victory':'hurt',285,615,400,1);}
}
