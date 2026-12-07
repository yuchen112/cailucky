const key='cxq-heartlight-account-v1';
const ownerKey='cxq-heartlight-save-owner';
const queueKey='cxq-heartlight-sync-pending';
export function cloudSync(db,changed){
 let account=JSON.parse(localStorage.getItem(key)||'null'),status=account?'等待同步':'尚未登入',revision=0,timer,running=false,again=false,initialized=false;
 function notice(value){status=value;changed();}
 const values=()=>({account,status});
 const pending=()=>account&&localStorage.getItem(queueKey)===account.name+'@'+account.url;
 function request(path,method='GET',body){
  return fetch(account.url+path,{method,headers:{'Content-Type':'application/json',...(account.token?{Authorization:'Bearer '+account.token}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8500)}).then(async res=>{
   const payload=await res.json();if(!res.ok){const error=new Error(payload.error);error.status=res.status;throw error;}return payload;
  });
 }
 const payload=()=>{const {story,records,unlocks,active,run,savedAt}=db.get();return {story,records,unlocks,active,run,savedAt};};
 function merge(remote,preferLocal){
  if(!remote)return;
  const current=payload(),story={...remote.story};
  for(const [id,entry] of Object.entries(current.story)){
   const existing=story[id];story[id]={cleared:Math.max(existing?.cleared||0,entry.cleared),completed:!!(existing?.completed||entry.completed)};
  }
  const records=[...current.records,...remote.records].sort((a,b)=>b.at-a.at);
  const unique=Array.from(new Map(records.map(record=>[JSON.stringify([record.at,record.hero,record.opponent,record.mode,record.win]),record])).values()).slice(0,50);
  db.applyCloud({story,records:unique,unlocks:[...new Set([...current.unlocks,...remote.unlocks])],active:preferLocal?current.active:remote.active,run:preferLocal?current.run:remote.run});
 }
 async function sync(){
  if(!account)return;
  if(running){again=true;return;}
  const session=account;running=true;
  try{
   const dirty=pending();
   if(!initialized){
    const remote=await request('/api/save');if(account!==session)return;
    revision=remote.revision;merge(remote.save,dirty);initialized=true;
    if(remote.save===null)localStorage.setItem(queueKey,session.name+'@'+session.url);
   }
   if(pending()){
    notice('同步中');
    const data=payload();
    try{const saved=await request('/api/save','PUT',{revision,save:data});if(account!==session)return;revision=saved.revision;}
    catch(error){
     if(error.status!==409)throw error;
     const remote=await request('/api/save');if(account!==session)return;
     revision=remote.revision;merge(remote.save,true);again=true;return;
    }
    if(!again&&JSON.stringify(data)===JSON.stringify(payload()))localStorage.removeItem(queueKey);else again=true;
   }
   notice('已同步');
  }catch(error){if(account===session){notice(error.status===401?'登入已過期':'離線或同步失敗，待重試');}}
  finally{running=false;if(again){again=false;schedule();}}
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(sync,550);}
 function dirty(){if(!account)return;localStorage.setItem(queueKey,account.name+'@'+account.url);if(running)again=true;schedule();}
 async function login(url,name,password,register){
  const target=new URL(url||location.origin);
  if(target.protocol!=='https:'&&!(target.protocol==='http:'&&['localhost','127.0.0.1'].includes(target.hostname)))throw Error('服務網址須使用 HTTPS');
  const previous=account;
  account={url:target.origin};initialized=false;
  try{
   const result=await request('/api/session','POST',{name,password,register});
   account={...account,...result};
   const owner=account.name+'@'+account.url,previousOwner=localStorage.getItem(ownerKey);
   if(previousOwner&&previousOwner!==owner){
    db.applyCloud({story:{},records:[],unlocks:[],active:null,run:null});localStorage.removeItem(queueKey);
   }
   localStorage.setItem(ownerKey,owner);localStorage.setItem(key,JSON.stringify(account));await sync();
  }catch(error){account=previous;throw error;}
 }
 async function logout(){
  if(!account)return;
  try{await request('/api/session','DELETE');}catch{}
  account=null;initialized=false;localStorage.removeItem(key);notice('尚未登入');
 }
 window.addEventListener('online',schedule);
 window.addEventListener('focus',schedule);
 if(account)schedule();
 return {values,dirty,login,logout,sync};
}
