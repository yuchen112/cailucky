const EFFECTS={
 strike:{file:'light-strike',duration:.12,w:104,h:57},
 heavy:{file:'heavy-impact',duration:.175,w:145,h:103},
 magic:{file:'magic-impact',duration:.16,w:123,h:92},
 release:{duration:.12,w:70,h:56},
 ground:{file:'landing-dust',duration:.26,w:205,h:51,lift:13},
 shield:{file:'shield-ring',duration:.17,w:143,h:170},
 guardBreak:{file:'guard-break',duration:.22,w:153,h:145},
 escape:{file:'escape-pulse',duration:.20,w:158,h:123},
 zone:{file:'zone-marker'},
 letter:{file:'spell-letter'},comet:{file:'spell-comet'},leaf:{file:'spell-leaf'},drop:{file:'spell-drop'}
};
const magic=new Set(['skill','skill2','skillUp','skillDown','super']);
const heavy=new Set(['heavy','normalRise','launcher','airDown','finisher','dashHeavy','counter']);
const signals={block:'shield',break:'guardBreak',escape:'escape','land-impact':'ground',counter:'heavy','shield-hit':'shield','cast-release':'release'};
export function effectFor(e){
 if(e.type==='hit')return magic.has(e.key)?'magic':heavy.has(e.key)?'heavy':'strike';
 return signals[e.type]||null;
}
const spellFor=hero=>({dream:'letter',growth:'leaf',luck:'leaf',sadness:'drop',hope:'drop',memory:'letter'})[hero]||'comet';
export class EffectsPainter{
 constructor(ctx,image,opacity=()=>.9){this.ctx=ctx;this.image=image;this.opacity=i=>opacity(i)??.9;this.images=new Map();this.active=[];this.seen=0;}
 async load(){
  await Promise.allSettled(Object.entries(EFFECTS).filter(([,spec])=>spec.file).map(async ([id,spec])=>this.images.set(id,await this.image('effects/'+spec.file+'.webp'))));
 }
 clear(){this.active.length=0;this.seen=0;}
 catchUp(events){
  for(const event of events){
   if(event.id<=this.seen)continue;
   this.seen=event.id;
   const effect=effectFor(event);
   if(effect&&Number.isFinite(event.x)&&Number.isFinite(event.y))this.active.push({event,effect,age:0});
  }
  if(this.active.length>10)this.active.splice(0,this.active.length-10);
 }
 drawAsset(key,x,y,w,h,{alpha=1,facing=1,angle=0,stretch=false}={}){
  const img=this.images.get(key);
  if(!img||alpha<=0)return;
  const c=this.ctx;c.save();c.translate(x,y);c.scale(facing,1);c.rotate(angle);c.globalAlpha=Math.min(1,alpha);
  const ratio=Math.min(w/img.width,h/img.height);
  const width=stretch?w:img.width*ratio,height=stretch?h:img.height*ratio;
  c.drawImage(img,-width/2,-height/2,width,height);
  c.restore();
 }
 hazards(match,floor){
  for(const z of match.zones){
   const w=z.radius*2,h=w*.29,pending=z.delay>0;
   this.drawAsset('zone',z.x,floor-3,w,h,{alpha:pending?.64:.27,stretch:true});
   if(!pending)this.drawAsset(spellFor(match.fighters[z.owner]?.id),z.x,floor-105,96,100,{alpha:Math.min(.7,z.life*2)*this.opacity(z.owner)});
  }
 }
 shield(f){if(f.shield>0)this.drawAsset('shield',f.x,f.y-115,210,256,{alpha:.4});}
 projectiles(match){
  for(const p of match.projectiles){
   const size=p.radius*3.1;
   this.drawAsset(spellFor(match.fighters[p.owner]?.id),p.x,p.y,size,size,{facing:p.vx<0?-1:1,angle:Math.atan2(p.vy||0,Math.abs(p.vx))});
  }
 }
 contacts(dt,reduced){
  for(const item of this.active){
   const {event:e,effect,age}=item;
   const spec=EFFECTS[effect],t=age/spec.duration;
   if(t<1){
    const scale=reduced?1:.88+Math.min(1,t*3)*.18;
    const facing=e.facing===-1?-1:1;
    const intensity=['escape','shield','guardBreak'].includes(effect)?1:this.opacity(e.fighter);
    this.drawAsset(effect==='release'?spellFor(e.hero):effect,e.x,e.y-(spec.lift||0),spec.w*scale,spec.h*scale,{facing,alpha:Math.min(reduced?.66:1,(1-t)*2.1)*intensity,angle:effect==='ground'?0:(e.impactAxis||0)*.57});
   }
   item.age+=Math.min(.1,Math.max(0,dt));
  }
  this.active=this.active.filter(item=>item.age<EFFECTS[item.effect].duration);
 }
}
