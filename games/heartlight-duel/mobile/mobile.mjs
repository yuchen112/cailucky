import {HEROES,COST,AWARD,readProgress,choose,update} from './progress.mjs';
const root=document.querySelector('#app');
const tabs={home:'主頁',fight:'對戰',hero:'角色',exchange:'兌換',social:'社交'};
const difficulty={easy:'入門',normal:'標準',hard:'挑戰'};
const image=id=>'arcade/trial-art/'+id+'-idle.webp';
const button=(label,action,value='',disabled=false)=>'<button data-act="'+action+'" data-value="'+value+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const panel=(title,content)=>'<section class="panel"><h2>'+title+'</h2>'+content+'</section>';
let page='home',social='mail';
function game(mode,p,level='normal'){
 const params=new URLSearchParams({mobile:'yes',mode,hero:p.active,difficulty:level,v:'0141'});
 return 'arcade/index.html?'+params;
}
function render(){
 const p=readProgress();
 if(!p.starter){
  root.innerHTML='<header><p class="eyebrow">星願工坊</p><h1>CxQ 心光對決</h1><p>選擇你的初始角色</p></header><div class="options">'+Object.entries(HEROES).map(([id,name])=>'<button class="starter" data-act="starter" data-value="'+id+'"><img src="'+image(id)+'" alt=""><strong>'+name+'</strong><small>'+(id==='growth'?'短杖近身 · 挑空追擊':'星信牽制 · 空中換邊')+'</small></button>').join('')+'</div>';
  return;
 }
 const name=HEROES[p.active];
 const avatar='<img class="figure '+(p.wear[p.active]?'moon':'')+'" src="'+image(p.active)+'" alt="">';
 const owned=p.owned.map(id=>button(HEROES[id], 'select',id,p.active===id)).join('');
 let body;
 if(page==='home')body='<section class="feature"><div><p class="eyebrow">星願工坊</p><h2>'+name+'</h2><button data-act="tab" data-value="fight" class="primary">開始對戰</button><a class="secondary" href="'+game('training',p)+'">訓練場</a></div>'+avatar+'</section>'+panel('最近戰績',p.records.length?'<ul>'+p.records.slice(0,4).map(r=>'<li>'+difficulty[r.difficulty]+' AI · '+(r.win?'勝利':'落敗')+'<strong>＋'+r.amount+' 點</strong></li>').join('')+'</ul>':'<p>完成單人對戰後，這裡會顯示戰績。</p>');
 if(page==='fight')body=panel('單人對戰','<div class="bouts">'+Object.keys(difficulty).map(id=>'<a href="'+game('free',p,id)+'"><strong>'+difficulty[id]+'</strong><small>勝利 ＋'+AWARD[id]+' 點</small></a>').join('')+'</div>')+panel('其他模式','<a class="secondary" href="'+game('training',p)+'">訓練場</a><a class="secondary" href="'+game('local',p)+'">本機雙人</a>')+panel('線上競技','<p>真人配對、好友房、天梯排行與 AI 補位尚未開放。</p>');
 if(page==='hero')body=panel('已解鎖角色','<div class="choices">'+owned+'</div>')+'<section class="feature"><div><p class="eyebrow">目前出戰</p><h2>'+name+'</h2><p>技能二 '+(p.skills[p.active]?'Lv. '+p.skills[p.active]:'未取得')+'</p>'+button(p.skills[p.active]===2?'技能二已滿級':p.skills[p.active]?'升級技能二 · 18 點':'取得技能二 · 12 點',p.skills[p.active]?'level':'skill',p.active,p.skills[p.active]===2||p.points<(p.skills[p.active]?COST.level:COST.skill))+(p.wardrobe[p.active]?button(p.wear[p.active]?'換回原色':'穿上月映配色','equip',p.active):'')+'</div>'+avatar+'</section>';
 if(page==='exchange')body=panel('角色兌換','<div class="catalog">'+Object.keys(HEROES).map(id=>'<article><img src="'+image(id)+'" alt=""><h3>'+HEROES[id]+'</h3>'+button(p.owned.includes(id)?'已解鎖':'解鎖 · 30 點','hero',id,p.owned.includes(id)||p.points<COST.hero)+'</article>').join('')+'</div>')+panel('月映配色',button(p.wardrobe[p.active]?'已兌換':'兌換 '+name+'配色 · 15 點','wear',p.active,p.wardrobe[p.active]||p.points<COST.wear));
 if(page==='social')body='<div class="choices">'+button('信箱','social','mail',social==='mail')+button('好友','social','friends',social==='friends')+button('帳號','social','profile',social==='profile')+'</div>'+(social==='mail'?panel('系統公告','<p><strong>手機實測開放</strong></p><p>可試玩單人 AI、角色養成和月映配色。</p>'):social==='friends'?panel('好友','<p>好友搜尋、邀請和跨帳號信件尚未開放。</p>'):panel('訪客進度','<p>目前進度存在這台裝置的瀏覽器。Google 登入與共用帳號備份尚未開放。</p>'));
 root.innerHTML='<header><p class="eyebrow">手機實測</p><h1>CxQ 心光對決</h1><span class="points">'+p.points+' 獎勵點</span></header><div class="content">'+body+'</div><nav aria-label="遊戲主選單">'+Object.entries(tabs).map(([id,label])=>'<button data-act="tab" data-value="'+id+'" aria-current="'+(id===page?'page':'false')+'">'+label+'</button>').join('')+'</nav>';
}
root.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 const {act,value}=el.dataset;
 if(act==='starter')choose(value);
 else if(act==='tab'){page=value;window.scrollTo(0,0);}
 else if(act==='social')social=value;
 else update(value,act);
 render();
});
window.addEventListener('pageshow',render);
render();
