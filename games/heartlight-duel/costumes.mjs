export const COSTUMES={
 moon:{name:'月映斗篷',price:15,art:'moon-cloak.webp'},
 dawn:{name:'晨曦披肩',price:22,art:'dawn-cloak.webp'}
};
export function wardrobeFor(profile,hero){
 const old=profile.wardrobe?.[hero];
 return {...(old?{moon:true}:{}),...profile.costumes?.[hero]};
}
export function equippedFor(profile,hero){
 const id=profile.equipped?.[hero]??(profile.wear?.[hero]?'moon':'');
 return Object.hasOwn(COSTUMES,id)&&wardrobeFor(profile,hero)[id]?id:'';
}
export function updateCostume(profile,hero,action,id){
 if(!profile.owned?.includes(hero))return false;
 const owned=wardrobeFor(profile,hero);
 if(action==='purchase-costume'){
  if(!Object.hasOwn(COSTUMES,id)||owned[id]||profile.points<COSTUMES[id].price)return false;
  profile.points-=COSTUMES[id].price;
  profile.costumes??={};profile.costumes[hero]={...owned,[id]:true};
  return true;
 }
 if(action==='equip-costume'&&(id===''||Object.hasOwn(COSTUMES,id)&&owned[id])){
  profile.equipped??={};profile.equipped[hero]=id;
  return true;
 }
 return false;
}
