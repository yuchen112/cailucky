export const ROUTE_NAMES={combo:'地面四段','chase-route':'衝刺追擊','air-route':'空中連段','long-route':'地面長連段'};
export const GROUND_INPUTS={
 growth:['light','light','heavy','heavy'],dream:['light','heavy','light','heavy'],
 joy:['light','light','light','heavy'],night:['light','heavy','heavy'],sadness:['light','heavy','light'],
 trust:['light','heavy','heavy'],memory:['light','light','heavy'],healing:['light','heavy','light'],
 luck:['light','light','heavy'],hope:['light','heavy','light']
};
const baseRoutes=Object.fromEntries(Object.entries(GROUND_INPUTS).map(([id,inputs])=>[id,{
 combo:{inputs:inputs.map(k=>k==='light'?'輕':'重').join(' → '),hits:inputs.map((key,i)=>i===3&&key==='heavy'?'finisher':key)}
}]));
export const ROUTES={
 ...baseRoutes,
 growth:{
  'long-route':{inputs:'向前：輕輕重重 → 輕輕重',hits:['light','light','normalRise','finisher','light','light','normalRise']},
  combo:{inputs:'輕 → 輕 → 重 → 重',hits:['light','light','normalRise','finisher']},
  'chase-route':{inputs:'衝刺輕 → 輕 → 輕 → 重',hits:['dashAttack','light','light','normalRise']},
  'air-route':{inputs:'輕 → 輕 → 重 → 跳 → 空中輕 → 重',hits:['light','light','normalRise','air','airDown']}
 },
 dream:{
  'long-route':{inputs:'向前：輕重輕重 → 輕重輕',hits:['light','heavy','light','finisher','light','heavy','light']},
  combo:{inputs:'輕 → 重 → 輕 → 重',hits:['light','heavy','light','finisher']},
  'chase-route':{inputs:'衝刺重 → 輕 → 重 → 輕',hits:['dashHeavy','light','heavy','light']},
  'air-route':{inputs:'往前跳過對手 → 回頭輕 → 重',hits:['air','airDown'],cross:true}
 }
};

export function trackRouteHit(fighter,target,key,combo){
 const routes=ROUTES[fighter.id];
 if(!routes)return;
 const hits=combo===1?[]:fighter.routeHits;
 if(hits?.length!==combo-1){
  fighter.routeHits=[];
  return;
 }
 const across=fighter.jumpSide===-Math.sign(target.x-fighter.x)&&fighter.facing===fighter.jumpSide*-1;
 hits.push({key,across});
 fighter.routeHits=hits;
 for(const [id,route] of Object.entries(routes)){
  if(route.hits.length!==hits.length)continue;
  if(!route.hits.every((move,i)=>hits[i].key===move))continue;
  if(route.cross&&!hits[0].across)continue;
  fighter.lastRoute=id;
 }
}

export function practiceText(match,id){
 const fighter=match.fighters[0];
 const route=ROUTES[fighter.id][id];
 const recent=match.events.filter(e=>e.type==='input').slice(-4).map(e=>({
  light:'輕',heavy:'重',dashAttack:'衝輕',dashHeavy:'衝重',jump:'跳',air:'空中輕',airDown:'落重',
  dashLeft:'左衝',dashRight:'右衝',skill:'技一',skillUp:'上技',skillDown:'下技',skill2:'技二',super:'技三'
 })[e.key]||e.key).join(' → ');
 if(fighter.lastRoute===id)return {progress:'完成 '+route.hits.length+'/'+route.hits.length+' 段',detail:'可從訓練工具重試或換一條連段',complete:true};
 const hits=fighter.routeHits||[];
 let count=0;
 while(count<hits.length&&hits[count].key===route.hits[count]&&(!route.cross||count>0||hits[0].across))count++;
 const last=match.training.last;
 const feedback=/打空|窗口已過|格擋/.test(last)?last
  :count<hits.length?'出招路線不同，等連段中斷後重試'
  :count>0&&!fighter.comboTime?'連段已中斷，請從第一擊重試'
  :count>0?'命中，接下一招':'等待第一擊命中';
 return {progress:(fighter.comboTime?count:0)+'/'+route.hits.length+' 段',detail:[feedback,recent&&'輸入 '+recent].filter(Boolean).join(' · ')};
}
