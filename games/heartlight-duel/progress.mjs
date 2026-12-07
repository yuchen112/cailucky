import {updateCostume} from './costumes.mjs';
import {CAST} from './cast.mjs';
export const HEROES=Object.fromEntries(CAST.map(hero=>[hero.id,hero.name]));
export const COST={hero:30,skill:12,level:18,wear:15};
export const AWARD={easy:8,normal:12,hard:18};
const KEY='cxq-heartlight-mobile-guest-v1';
export function readProgress(){
 try{
  const p=JSON.parse(localStorage.getItem(KEY));
  if(p&&Object.hasOwn(HEROES,p.starter)&&Array.isArray(p.owned)&&Object.hasOwn(HEROES,p.active)&&p.owned.includes(p.active)&&Number.isSafeInteger(p.points)&&p.points>=0)return p;
 }catch{}
 return {starter:null,active:null,owned:[],points:0,skills:{},wardrobe:{},wear:{},records:[]};
}
function save(p){localStorage.setItem(KEY,JSON.stringify(p));return p;}
export function choose(id){
 const p=readProgress();
 if(!p.starter&&Object.hasOwn(HEROES,id)){p.starter=id;p.active=id;p.owned=[id];return save(p);}
 return p;
}
export function update(id,kind,item){
 const p=readProgress();
 if(!Object.hasOwn(HEROES,id)||!p.starter)return p;
 if(['purchase-costume','equip-costume'].includes(kind))return updateCostume(p,id,kind,item)?save(p):p;
 let cost=0;
 if(kind==='hero'&&!p.owned.includes(id)){cost=COST.hero;if(p.points>=cost)p.owned.push(id);}
 else if(!p.owned.includes(id))return p;
 else if(kind==='select')p.active=id;
 else if(kind==='skill'&&!(p.skills[id]||0)){cost=COST.skill;if(p.points>=cost)p.skills[id]=1;}
 else if(kind==='level'&&p.skills[id]===1){cost=COST.level;if(p.points>=cost)p.skills[id]=2;}
 else if(kind==='wear'&&!p.wardrobe[id]){cost=COST.wear;if(p.points>=cost)p.wardrobe[id]=true;}
 else if(kind==='equip'&&p.wardrobe[id])p.wear[id]=!p.wear[id];
 else return p;
 if(p.points<cost)return p;
 p.points-=cost;return save(p);
}
export function settle(run,win){
 if(!run||!Object.hasOwn(AWARD,run.difficulty)||typeof run.id!=='string')return 0;
 const p=readProgress();
 if(!p.owned.includes(run.hero)||p.records.some(r=>r.id===run.id))return 0;
 const amount=win?AWARD[run.difficulty]:Math.floor(AWARD[run.difficulty]/3);
 p.points+=amount;p.records.unshift({...run,win,amount});p.records=p.records.slice(0,75);
 save(p);return amount;
}
