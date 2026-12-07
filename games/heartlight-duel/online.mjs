const tokenKey='cxq-heartlight-dev-session';
export async function api(path,method='GET',data){
 const token=sessionStorage.getItem(tokenKey);
 const response=await fetch('/api/'+path,{method,credentials:'same-origin',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(6500)});
 const payload=await response.json();
 if(!response.ok)throw Error(payload.error||'連線失敗');
 return payload;
}
export const game=(path,method,data)=>api('game/'+path,method,data);
export async function devLogin(name,password,register){
 const session=await api('session','POST',{name,password,register});
 sessionStorage.setItem(tokenKey,session.token);return session;
}
export async function logout(){
 await api('session','DELETE');sessionStorage.removeItem(tokenKey);
}
export function battleChannel(id,update,report){
 let closed=false,timer,seq=0,held=[],moves=[],failed=0,player=0;
 async function poll(){
  const pending=moves.splice(0,3);
  try{
   const state=await game('rooms/'+id+'/state','POST',{seq:++seq,held,moves:pending});
   if(closed)return;
   if(!state.waiting){player=state.player;seq=Math.max(seq,state.seq);await update(state);}
   failed=0;
  }catch(error){
   if(closed)return;
   if(++failed===3||/關閉|登入/.test(error.message)){report(error);closed=true;return;}
  }
  if(!closed)timer=setTimeout(poll,48);
 }
 return {
  get player(){return player;},
  start:poll,
  hold(next){held=next;},
  move(key){if(moves.length<6)moves.push(key);},
  stop(){closed=true;clearTimeout(timer);held=[];moves=[];}
 };
}
