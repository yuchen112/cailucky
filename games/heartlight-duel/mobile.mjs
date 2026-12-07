import {COSTUMES,wardrobeFor,equippedFor} from './costumes.mjs';
import {api,game as service,devLogin,logout} from './online.mjs';
import {CAST} from './cast.mjs';
import {HEROES,COST,AWARD,readProgress,choose,update} from './progress.mjs';
const root=document.querySelector('#app');
const version='0151';
let newRelease='';
async function detectUpdate(){
 try{
  const response=await fetch(new URL('release.json',location.href),{cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!response.ok)return;
  const release=await response.json();
  if(/^\d{4,10}$/.test(release.version)&&Number(release.version)>Number(version)){newRelease=release.version;render();}
 }catch{}
}
const tabs={home:'主頁',fight:'對戰',hero:'角色',exchange:'兌換',social:'社交'};
const difficulty={easy:'入門',normal:'標準',hard:'挑戰'};
const roster=Object.fromEntries(CAST.map(hero=>[hero.id,hero]));
const image=id=>'arcade/trial-art/'+id+(['growth','dream'].includes(id)?'-idle.webp':'-portrait.webp');
const button=(label,action,value='',disabled=false)=>'<button data-act="'+action+'" data-value="'+value+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const panel=(title,content)=>'<section class="panel"><h2>'+title+'</h2>'+content+'</section>';
const onlineAvailable=!document.querySelector('meta[name=cxq-online][content=unavailable]');
let page='home',social='mail',starterPreview=null,account=null,profile=null,config=null,notice='',busy=false,room=null,queue=null;
let friends=[],mail=[],ranking=[];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const current=()=>profile||readProgress();
const enter=id=>{location.href='arcade/index.html?room='+id;};
async function refresh(){
 if(!account)return;
 [profile,friends,mail,ranking]=await Promise.all([service('profile'),service('friends'),service('mail'),service('ranking')]);
}
function socialPanel(){
 const login=config?.google?'<a class="secondary" href="/api/oauth/start">用 Google 登入</a>':'<p>此站的共用 Google 帳號端點尚未配置。</p>';
 const local=config?.devLogin?'<form id="dev-login"><input id="dev-name" placeholder="開發帳號" required><input id="dev-password" type="password" placeholder="開發密碼" required><button name="act" value="login">登入</button><button name="act" value="register">建立開發帳號</button></form>':'';
 if(social==='profile')return panel('帳號',account?'<p>玩家代號 '+escape(account.name)+'</p><p>養成、點數與戰績存入帳號。</p>'+button('登出','logout'):login+local+'<p>訪客進度保留在這個瀏覽器。</p>');
 if(social==='mail')return panel('信箱',account?(mail.length?'<ul>'+mail.map(m=>'<li><span>'+escape(m.sender)+' 邀請你對戰'+(m.read_at?'':' · 未讀')+'</span>'+button('加入','mail-join',m.id)+button('標為已讀','read-mail',m.id,!!m.read_at)+'</li>').join('')+'</ul>':'<p>目前沒有邀請。</p>'):'<p>登入後可接收好友房邀請。</p>');
 if(!account)return panel('好友','<p>登入後可加入好友。</p>'+button('前往帳號','social','profile'));
 return panel('好友','<form id="friends-form"><input id="friend-name" placeholder="玩家代號" required maxlength="48"><button>送出好友申請</button></form><ul>'+friends.map(f=>{
  const other=f.sender===account.name?f.receiver:f.sender;
  return '<li><span>'+escape(other)+'</span>'+(f.accepted?button('邀請對戰','invite',escape(other)):f.receiver===account.name?button('接受','accept',escape(other)):'等待對方確認')+'</li>';
 }).join('')+'</ul>');
}
async function matchQueue(kind){
 const token={kind};queue=token;
 try{
  while(queue===token){
   const r=await service('queue','POST',{kind});
   if(queue!==token)return;
   if(r.id){enter(r.id);return;}
   notice=(kind==='rank'?'天梯配對':'真人配對')+' · 等候 '+r.elapsed+' 秒';render();
   await new Promise(r=>setTimeout(r,1000));
  }
 }catch(e){if(queue===token){queue=null;notice=e.message;render();}}
}
function game(mode,p,level='normal'){
 const opponents=CAST.filter(hero=>hero.id!==p.active);
 const opponent=opponents[p.records.length%opponents.length].id;
 const params=new URLSearchParams({mobile:'yes',mode,hero:p.active,opponent,difficulty:level,v:version});
 return 'arcade/index.html?'+params;
}
function render(){
 const updateNotice=newRelease?'<aside class="panel" role="status">已有更新 '+button('重新載入','update-client',newRelease)+'</aside>':'';
 const p=current();
 if(!p.starter){
  const preview=roster[starterPreview];
  const select=preview?'<section class="feature starter-detail"><div><h2>'+preview.name+'</h2><p>'+preview.tip+'</p>'+button('選擇 '+preview.name,'starter',preview.id)+'</div><img class="figure" src="'+image(preview.id)+'" alt=""></section>':'';
  root.innerHTML='<header class="launch"><div><h1>CxQ 心光對決</h1><p>選擇你的初始角色</p></div></header>'+(!account&&config?.google?'<a class="secondary" href="/api/oauth/start">用 Google 登入並接續帳號進度</a>':'')+select+'<div class="options roster-options">'+Object.entries(HEROES).map(([id,name])=>'<button class="starter" data-act="preview-starter" data-value="'+id+'" aria-pressed="'+(starterPreview===id)+'"><img src="'+image(id)+'" alt=""><strong>'+name+'</strong><small>'+roster[id].style+'</small></button>').join('')+'</div>';

  if(updateNotice)root.insertAdjacentHTML('afterbegin',updateNotice);
  if(config?.devLogin&&!account)root.insertAdjacentHTML('beforeend','<section class="panel"><form id="dev-login"><input id="dev-name" placeholder="開發帳號" required><input id="dev-password" type="password" placeholder="開發密碼" required><button name="act" value="login">登入</button><button name="act" value="register">建立開發帳號</button></form></section>');
  return;
 }
 const name=HEROES[p.active];
 const outfit=equippedFor(p,p.active),costumes=wardrobeFor(p,p.active);
 const avatar='<div class="hero-preview">'+(outfit?'<img class="costume-preview" src="arcade/trial-art/'+COSTUMES[outfit].art+'" alt="">':'')+'<img class="figure" src="'+image(p.active)+'" alt=""></div>';
 const actionItem=(label,act,id,disabled=false)=>'<button data-act="'+act+'" data-value="'+p.active+'" data-item="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const wardrobe=Object.entries(COSTUMES).map(([id,item])=>'<article class="costume-card"><img src="arcade/trial-art/'+item.art+'" alt=""><h3>'+item.name+'</h3>'+(costumes[id]?actionItem(outfit===id?'已穿戴':'穿戴','equip-costume',id,outfit===id):actionItem('兌換 · '+item.price+' 點','purchase-costume',id,p.points<item.price))+'</article>').join('');
 const owned=p.owned.map(id=>button(HEROES[id], 'select',id,p.active===id)).join('');
 let body;
 if(page==='home')body='<section class="feature hero-feature"><div><p class="eyebrow">星願工坊</p><h2>'+name+'</h2><button data-act="tab" data-value="fight" class="primary">開始對戰</button><a class="secondary" href="'+game('training',p)+'">訓練場</a></div>'+avatar+'</section>'+panel('對戰紀錄',p.records.length?'<ul>'+p.records.slice(0,4).map(r=>'<li>'+difficulty[r.difficulty]+' AI · '+(r.win?'勝利':'落敗')+'<strong>＋'+r.amount+' 點</strong></li>').join('')+'</ul>':'<p>完成單人對戰後，這裡會顯示戰績。</p>');
 if(page==='fight'){
  const modes=Object.keys(difficulty).map(id=>account?button(difficulty[id]+' ＋'+AWARD[id]+' 點','solo',id):'<a href="'+game('free',p,id)+'"><strong>'+difficulty[id]+'</strong><small>勝利 ＋'+AWARD[id]+' 點</small></a>').join('');
  const multiplayer=account?'<p>天梯等候 20 秒仍未找到合適玩家時，由相應難度的 AI 補位。</p>'+button('快速配對','queue','casual',!!queue)+button('天梯配對','queue','rank',!!queue)+(queue?button('取消配對','cancel-queue'):'')+button('建立好友房','create-room')+'<form id="join-room"><input id="room-id" placeholder="好友房代碼" required pattern="[a-f0-9]{24}"><button>加入房間</button></form>'+(room?'<p>房間代碼 '+escape(room)+'</p>'+button('進入好友房','enter-room',room):''):onlineAvailable?'<p>登入帳號後即可使用真人配對、天梯及好友房。</p>'+button('前往帳號','profile'):'<p>此官網版本提供單人對戰與訓練。線上服務尚未開放。</p>';
  const leaderboard=account?panel('天梯排行 · '+escape(profile.season)+' 賽季 · '+profile.rankPoints+' 點',ranking.length?'<ol>'+ranking.map(r=>'<li><span>'+escape(r.name)+'</span><strong>'+r.rating+'</strong></li>').join('')+'</ol>':'<p>目前沒有排名。</p>'):'';
  body=panel('單人對戰','<div class="bouts">'+modes+'</div>')+panel('訓練','<a class="secondary" href="'+game('training',p)+'">訓練場</a>')+panel('線上競技',multiplayer)+leaderboard;
 }
 if(page==='hero')body=panel('已解鎖角色','<div class="choices">'+owned+'</div>')+'<section class="feature"><div><p class="eyebrow">目前出戰</p><h2>'+name+'</h2><p>技能二 '+(p.skills[p.active]?'Lv. '+p.skills[p.active]:'未取得')+'</p>'+button(p.skills[p.active]===2?'技能二已滿級':p.skills[p.active]?'升級技能二 · 18 點':'取得技能二 · 12 點',p.skills[p.active]?'level':'skill',p.active,p.skills[p.active]===2||p.points<(p.skills[p.active]?COST.level:COST.skill))+'</div>'+avatar+'</section>'+panel('衣櫃','<div class="catalog">'+wardrobe+'</div>'+(outfit?actionItem('換回原裝','equip-costume',''):''));
 if(page==='exchange')body=panel('角色兌換','<div class="catalog">'+Object.keys(HEROES).map(id=>'<article><img src="'+image(id)+'" alt=""><h3>'+HEROES[id]+'</h3><p>'+roster[id].style+'</p>'+button(p.owned.includes(id)?'已解鎖':'解鎖 · 30 點','hero',id,p.owned.includes(id)||p.points<COST.hero)+'</article>').join('')+'</div>')+panel('服裝兌換','<div class="catalog">'+wardrobe+'</div>');
 if(page==='social')body='<div class="choices">'+button('信箱','social','mail',social==='mail')+button('好友','social','friends',social==='friends')+button('帳號','social','profile',social==='profile')+'</div>'+socialPanel();
 root.innerHTML='<header><h1>CxQ 心光對決</h1><span class="points">'+p.points+' 獎勵點</span></header><div class="content">'+updateNotice+(notice?'<p class="panel" role="status">'+escape(notice)+'</p>':'')+body+'</div><nav aria-label="遊戲主選單">'+Object.entries(tabs).map(([id,label])=>'<button data-act="tab" data-value="'+id+'" aria-current="'+(id===page?'page':'false')+'">'+label+'</button>').join('')+'</nav>';
}
root.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]');if(!el||busy)return;
 const {act,value,item}=el.dataset;
 if(act==='queue'){matchQueue(value);return;}
 if(act==='update-client'&&newRelease===value){
  const next=new URL(location.href);next.searchParams.set('v',newRelease);
  location.replace(next.href);return;
 }
 busy=true;
 try{
  if(act==='preview-starter'){starterPreview=value;window.scrollTo(0,0);}
  else if(act==='tab'){page=value;notice='';window.scrollTo(0,0);if(account)await refresh();}
  else if(act==='social'||act==='profile'){if(act==='profile'){page='social';social='profile';}else social=value;notice='';if(account)await refresh();}
  else if(!account){if(act==='starter')choose(value);else update(value,act,item);}
  else if(act==='solo'){const heroes=CAST.filter(c=>c.id!==profile.active);const opponent=heroes[profile.records.length%heroes.length].id;const r=await service('rooms','POST',{kind:'solo',difficulty:value,opponent});enter(r.id);return;}
  else if(act==='cancel-queue'){queue=null;await service('queue','DELETE');notice='已取消配對';}
  else if(act==='create-room'){room=(await service('rooms','POST',{})).id;}
  else if(act==='enter-room'){enter(value);return;}
  else if(act==='accept'){await service('friends','POST',{name:value,accept:true});await refresh();}
  else if(act==='invite'){
   if(!room)room=(await service('rooms','POST',{})).id;
   await service('mail','POST',{to:value,room});notice='已送出好友房邀請';
  }
  else if(act==='read-mail'){await service('mail','POST',{read:value});await refresh();}
  else if(act==='mail-join'){const message=mail.find(m=>m.id===value);if(message){await service('rooms/'+message.room+'/join','POST',{});await service('mail','POST',{read:value});enter(message.room);return;}}
  else if(act==='logout'){await logout();account=null;profile=null;page='home';}
  else profile=await service('profile','POST',{hero:value,action:act,item});
 }catch(error){notice=error.message;}
 finally{busy=false;render();}
});
root.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;busy=true;
 try{
  if(e.target.id==='dev-login'){
   account=await devLogin(document.querySelector('#dev-name').value,document.querySelector('#dev-password').value,e.submitter.value==='register');
   await refresh();page='home';
  }else if(e.target.id==='friends-form'){
   await service('friends','POST',{name:document.querySelector('#friend-name').value.trim()});await refresh();
  }else if(e.target.id==='join-room'){
   const code=document.querySelector('#room-id').value.trim();await service('rooms/'+code+'/join','POST',{});enter(code);return;
  }
 }catch(error){notice=error.message;}
 finally{busy=false;render();}
});
async function boot(){
 try{if(!onlineAvailable)return;config=await api('config');account=await api('session');await refresh();}
 catch{}
 render();
}
window.addEventListener('pageshow',()=>{if(account)refresh().then(render).catch(render);else render();});
render();boot();
detectUpdate();
setInterval(()=>{if(!document.hidden)detectUpdate();},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)detectUpdate();});
