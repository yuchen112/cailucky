import {FRAME_BOXES,battlePose,RECOVERY_LEAD,recoveryFramesAt} from './animation.mjs';
import {available} from './trial-art/poses.mjs';
import {CAST,BY_ID,STAGES,ART} from './cast.mjs?v=20261207-mobile142';
import {WIDTH,HEIGHT,FLOOR,hurtBox,attackBox,arenaWidth,WORKSHOP_PLATFORMS} from './core.mjs?v=20261207-mobile142';
export const BOOT_ASSETS=[ART.return,ART.menu,ART.logo,ART.button,ART.panel,BY_ID.growth.poses.idle,BY_ID.dream.poses.idle,BY_ID.growth.poses['walk-a'],BY_ID.growth.poses['walk-b']];
export const SELECT_ASSETS=[ART.select,ART.card,...CAST.filter(c=>['growth','dream'].includes(c.id)).flatMap(c=>[c.portrait,c.poses.idle])].filter(src=>!BOOT_ASSETS.includes(src));
export function matchAssets(m){return [...Object.values(ART),STAGES.find(s=>s.id===m.stage).art,...m.fighters.flatMap(f=>Object.values(BY_ID[f.id].poses))];}
async function mapImages(entries,load){
 let index=0;
 await Promise.all(Array.from({length:Math.min(4,entries.length)},async()=>{
  while(index<entries.length){const entry=entries[index++];await load(entry);}
 }));
}
export class Painter {
 constructor(canvas,settings){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.settings=settings;this.images=new Map();this.frameImages=new Map();this.meta={};this.pending=new Map();this.urls=new Map();this.sources=new Map();this.effects=[];this.seen=0;this.camera=null;this.outlines=new Map();this.low=false;addEventListener("cxq-quality-change",event=>{if(this.settings().quality==="auto"){this.low=event.detail.quality==="economy";this.resize();}});}
 url(src){return this.path(src)||'trial-art/clear.png';}
 path(src){
  if(src==='workshop-left'||src==='workshop-right')return available.has(src)?'trial-art/'+src+'.webp':'trial-art/workshop.webp';
  if([ART.menu,ART.select,STAGES.find(s=>s.id==='workshop').art].includes(src))return 'trial-art/workshop.webp';
  for(const id of ['growth','dream']){
   if(BY_ID[id].portrait===src)return 'trial-art/'+id+'-idle.webp';
   const pose=Object.keys(BY_ID[id].poses).find(key=>BY_ID[id].poses[key]===src);
   if(!pose)continue;
   const key=['light','heavy','skill','super','guard','jump','hurt','crouch','down','victory','walk-a','walk-b'].includes(pose)?pose:
     pose.startsWith('sweep')||pose.startsWith('finisher')?'heavy':pose.startsWith('launcher')?'skill':pose.startsWith('air')?'light':pose.startsWith('walk')?(pose==='walk-c'||pose==='walk-e'?'walk-a':'walk-b'):'idle';
   return 'trial-art/'+(available.has(id+'-'+key)?id+'-'+key:id+'-idle')+'.webp';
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
  await this.group([...matchAssets(m),'workshop-left','workshop-right'],progress);this.camera=null;
  const ids=[...new Set(m.fighters.map(f=>f.id))];
  const frames=[...available].filter(frame=>ids.some(id=>frame.startsWith(id+'-')));
  let loaded=0;
  progress(0,frames.length);
  await mapImages(frames,async frame=>{
   try{this.frameImages.set(frame,await this.image('trial-art/'+frame+'.webp'));}
   catch(error){console.warn(error.message);if(frame.endsWith('-idle'))throw error;}
   progress(++loaded,frames.length);
  });
 }
 resize(){const quality=this.settings().quality,ratio=quality==='low'||this.low||(quality==='auto'&&matchMedia('(pointer: coarse)').matches)?1:Math.min(1.5,devicePixelRatio||1);if(!this.ctx)throw Error('此瀏覽器無法啟用戰鬥畫布');
  const width=Math.round(WIDTH*ratio),height=Math.round(HEIGHT*ratio);
  if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
  this.ctx.setTransform(width/WIDTH,0,0,height/HEIGHT,0,0);}
 sprite(id,pose,x,y,height,facing=1,alpha=1,lean=0){
  const fallback={windup:'guard',recover:'idle',sweep:'heavy',launcher:'skill',air:'jump',finisher:'heavy',throw:'heavy','walk-pass':'idle'};
  const artPose=available.has(id+'-'+pose)?pose:fallback[pose]||'idle';
  const src=BY_ID[id].poses[artPose]||BY_ID[id].poses.idle;
  const img=this.frameImages.get(id+'-'+artPose)||this.images.get(src);
  if(!img)return;
  const [anchor,poseHeight]=FRAME_BOXES[id][artPose];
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
  if(this.costume===id)ctx.filter='hue-rotate(72deg)';
  ctx.drawImage(img,-w*anchor,-fullH,w,fullH);
  ctx.restore();
 }
 groundedPose(f,pose,angle,offset=0,lift=0,alpha=1){
  const id=f.id,img=this.frameImages.get(id+'-'+pose);
  if(!img){this.sprite(id,'idle',f.x,f.y,BY_ID[id].height,f.knockFacing||f.facing,alpha);return;}
  const [anchor,length]=FRAME_BOXES[id][pose],aspect=img.width/img.height;
  const w=pose==='collapsed'?length:length*aspect,h=w/aspect;
  const key=id+'-'+pose;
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
  if(this.costume===f.id)c.filter='hue-rotate(72deg)';
  c.translate(f.x+offset*facing,f.y-bottom-lift);
  c.scale(facing,1);
  c.rotate(angle);
  c.globalAlpha=alpha;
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
 draw(m,elapsed=1/60){this.costume=m.options?.mobileWear;const c=this.ctx;c.clearRect(0,0,WIDTH,HEIGHT);const stage=STAGES.find(s=>s.id===m.stage)||STAGES[0];const view=this.view(m,elapsed);
 if(arenaWidth(m)===WIDTH)this.bitmap(stage.art,0,0,WIDTH,HEIGHT);else{c.fillStyle='#10192c';c.fillRect(0,0,WIDTH,HEIGHT);}
 c.save();
 c.translate(-view.x*view.scale,FLOOR*(1-view.scale));
 c.scale(view.scale,view.scale);
 if(arenaWidth(m)>WIDTH)this.arena(m,view);const events=m.events.filter(e=>e.id>this.seen);for(const e of events){this.seen=Math.max(this.seen,e.id);if(['hit','block','counter','shield','land-impact'].includes(e.type))this.effects.push({...e,life:.23,max:.23});}
 c.save();const shake=!this.settings().reducedMotion&&m.hitstop>0?Math.min(7,2+m.hitstop*45):0;if(shake)c.translate(Math.sin(m.clock*93)*shake,0);
 for(const z of m.zones){const warning=z.delay>0;this.bitmap(warning?ART.block:ART.projectile,z.x-z.radius,FLOOR-250,z.radius*2,230,warning?.38:.8);}
 for(const f of m.fighters)this.shadow(f);
 for(const f of [...m.fighters].sort((a,b)=>a.y-b.y)){
  const pose=battlePose(f,m,f.groundY??FLOOR);
  const alpha=f.invuln>0&&!this.settings().reducedMotion&&Math.floor(m.clock*14)%2?.74:1;
  if(m.stage==='workshop'&&(f.id==='growth'||f.id==='dream')&&f.knockLanded!==undefined&&(f.knock>0||f.rising>0)){
   this.impactPose(f);
  }else if(m.stage==='workshop'&&f.knock>0){
   const t=(f.knockDuration||.62)-f.knock;
   if(t<.21)this.legacyFall(f);
   else{
    const bounce=Math.max(0,1-(t-.21)/.07)*Math.max(0,Math.sin((t-.21)*45))*7;
    this.sprite(f.id,'collapsed',f.x,f.y-bounce,BY_ID[f.id].height,f.knockFacing||f.facing);
    if(!this.settings().reducedMotion&&t<.39){
     const p=(t-.21)/.18;
     c.save();c.globalAlpha=.44*(1-p);c.strokeStyle='#f1cf9a';c.lineWidth=2;
     for(const side of [-1,1])for(let n=0;n<3;n++){
      const x=f.x+side*(38+n*11+p*35),y=f.y-3-p*(5+n*2);
      c.beginPath();c.moveTo(x,y);c.lineTo(x+side*(10-p*7),y);c.stroke();
     }
     c.restore();
    }
   }
  }else if(m.stage==='workshop'&&f.rising>0){
   const key=f.rising>.17?'getup':f.rising>.045?'kneel':'idle';
   this.sprite(f.id,key,f.x,f.y+(key==='getup'&&f.id==='growth'?18:0),BY_ID[f.id].height,key==='idle'?f.facing:f.knockFacing||f.facing);
  }
  else this.sprite(f.id,pose.key,f.x,f.y,BY_ID[f.id].height,f.facing,alpha,this.settings().reducedMotion?0:pose.lean||0);
  if(f.action?.contactBand){
   const band=attackBox(f);
   if(band){
    const end=f.facing>0?band.x+band.w:band.x;
    const center=band.y+band.h*.5;
    c.save();c.globalAlpha=this.settings().reducedMotion?.28:.53;
    c.strokeStyle=f.id==='dream'?'#eed1ff':'#edec9c';c.lineWidth=3;
    c.beginPath();c.moveTo(end-f.facing*band.w*.40,center+band.h*.2);
    c.quadraticCurveTo(end-f.facing*band.w*.12,center+band.h*.29,end,center);
    c.stroke();c.restore();
   }
  }
  if(f.shield>0)this.bitmap(ART.block,f.x-90,f.y-220,180,230,.35);
 }
 for(const p of m.projectiles)this.bitmap(ART.projectile,p.x-p.radius*1.7,p.y-p.radius*1.7,p.radius*3.4,p.radius*3.4,1,p.vx<0);
 for(const e of this.effects){
  e.life-=elapsed;
  if(e.life<=0)continue;
  const power=['heavy','normalRise','airDown','finisher','super'].includes(e.key);
  const progress=1-e.life/e.max,alpha=Math.min(1,e.life/.12);
  if(e.type==='land-impact'){
   c.save();c.translate(e.x,e.y);
   c.globalAlpha=alpha*(1-progress)*.85;
   c.strokeStyle='#f4d4a2';c.lineWidth=e.slam?4:2.5;
   c.beginPath();c.ellipse(0,0,16+progress*112,3+progress*13,0,0,Math.PI*2);c.stroke();
   if(!this.settings().reducedMotion)for(let i=0;i<7;i++){
    const dx=(i-3)*progress*42+(e.facing||1)*progress*24,dy=-Math.sin(Math.PI*progress)*(8+i*5);
    c.beginPath();c.moveTo(dx,dy);c.lineTo(dx+(i-3)*5,dy+4);c.stroke();
   }
   c.restore();
   continue;
  }
  const size=(power?145:96)*(1+progress*.58);
  if(e.type==='block'||e.type==='shield'){this.bitmap(ART.block,e.x-size/2,e.y-size/2,size,size,alpha);continue;}
  if(this.settings().reducedMotion){this.bitmap(ART.hit,e.x-28,e.y-28,56,56,alpha);continue;}
  c.save();c.translate(e.x,e.y);c.scale(e.facing||1,1);c.rotate((e.impactAxis||0)*Math.PI*.32);c.globalAlpha=alpha;
  c.strokeStyle=m.fighters[e.fighter]?.id==='dream'?'#e9b1ff':'#ffe29d';c.lineCap='round';c.lineWidth=power?5:3;
  for(let i=0;i<(power?9:5);i++){
   const angle=-1.17+i*.33,inner=10+progress*39,outer=inner+(power?62:40)*(1-progress*.52);
   c.beginPath();c.moveTo(Math.cos(angle)*inner,Math.sin(angle)*inner);
   c.lineTo(Math.cos(angle)*outer,Math.sin(angle)*outer);c.stroke();
  }
  if(progress<.32){c.lineWidth=power?4:2;c.strokeStyle='#fff4d9';c.beginPath();c.ellipse(0,0,18+progress*55,13+progress*38,-.35,0,Math.PI*2);c.stroke();}
  c.restore();
 }this.effects=this.effects.filter(e=>e.life>0);
 if(this.settings().hitboxes){for(const f of m.fighters){const h=hurtBox(f),a=attackBox(f);c.lineWidth=2;c.strokeStyle='#70ffcf';c.strokeRect(h.x,h.y,h.w,h.h);if(a){c.strokeStyle='#ff7357';c.strokeRect(a.x,a.y,a.w,a.h);}}}
 c.restore();c.restore();for(let i=0;i<2;i++){const hit=[...m.events].reverse().find(e=>['hit','counter'].includes(e.type)&&e.fighter===i&&e.combo>1&&m.clock-e.at<.85);if(hit){c.font='900 italic 38px system-ui';c.fillStyle='#fff0b0';c.textAlign=i?'right':'left';c.fillText(hit.combo+' HITS',i?WIDTH-35:35,235);}}c.textAlign='left';}
 showcase(left,right,t=0){this.bitmap(ART.select,0,0,WIDTH,HEIGHT);this.sprite(left,'idle',235,494,BY_ID[left].height*1.02,1);this.sprite(right,'idle',1045,494,BY_ID[right].height*1.02,-1);}
 menu(t){this.bitmap(ART.menu,0,0,WIDTH,HEIGHT);this.sprite('growth',Math.floor(t*2)%2?'walk-a':'walk-b',255,605,375,1);this.sprite('dream','idle',1030,605,350,-1);}
 result(id,win){this.bitmap(ART.menu,0,0,WIDTH,HEIGHT);this.sprite(id,win?'victory':'hurt',285,615,400,1);}
}

