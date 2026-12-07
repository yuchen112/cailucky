import {equippedFor} from '../costumes.mjs';
import {battleChannel} from '../online.mjs';
import {HEROES,readProgress,settle} from '../progress.mjs';
import {ROUTES,ROUTE_NAMES,practiceText} from './routes.mjs';
import {arenaWidth} from './core.mjs?v=20261207-mobile153';
import {App} from './native.mjs';
import {cloudSync} from './cloud-save.mjs';
import {TRAINING_CHALLENGES,challengeState,updateChallenge,challengeText} from './training-challenges.mjs';
let exercise=null,routePractice=null;
import * as audioV2 from './audio-v2.mjs';
import {CAST,BY_ID,STAGES,MODES,LINES,ENDINGS,CONTROLS,ACTION_NAMES,ART,makeJourney,journeyOptions,advanceJourney,VERSION} from './cast.mjs?v=20261207-mobile153';
import {createMatch,step,DT,nextRound,resetTraining,prepareRoute,demonstration,restore,skillStatus,breakReady} from './core.mjs?v=20261207-mobile153';
import {storage} from './save.mjs?v=20261207-mobile153';
import {Painter,SELECT_ASSETS} from './render.mjs?v=20261207-mobile153';
import {Input} from './input.mjs?v=20261207-mobile153';
const $=s=>document.querySelector(s),screen=$('#screen'),modal=$('#modal'),cabinet=$('#cabinet'),db=storage();
let page='home',match=null,run=null,paused=false,loaded=false,selection={mode:'free',p1:'growth',p2:'dream',stage:'workshop',difficulty:'normal',cursor:0},result=null,roundHandled=false,storyRecorded=false,eventCursor=0,message='',messageUntil=0,frameTime=performance.now(),accumulator=0,hudAt=0,saveAt=0,fpsFrames=0,fpsAt=performance.now(),fps=0,lowSamples=0,music=null,musicId='',audioUnlocked=false,soundContext=null,soundAt=0,menuIndex=0,remapping=false;
const cloud=cloudSync(db,()=>{const line=$('#cloud-status');if(line)line.textContent=cloud.values().status;if(page==='home'&&loaded&&modal.hidden&&!!screen.querySelector('[data-action=resume]')!==!!resumable())render();});
const query=new URLSearchParams(location.search);
const requested=readProgress();
const onlineId=/^[0-9a-f]{24}$/.test(query.get('room')||'')?query.get('room'):null;
let channel=null,networkReward=0,networkRankReward=0,networkCaption='';
const mobile=onlineId||query.get('mobile')==='yes'&&['free','training','local'].includes(query.get('mode'))&&(requested.owned.includes(query.get('hero'))||query.get('mode')==='training'&&Object.hasOwn(HEROES,query.get('hero')));
if(mobile&&!onlineId){
 selection.mode=query.get('mode');selection.p1=query.get('hero');
 const opponent=query.get('opponent');
 selection.p2=Object.hasOwn(HEROES,opponent)&&opponent!==selection.p1?opponent:Object.keys(HEROES).find(id=>id!==selection.p1);
 selection.difficulty=['easy','normal','hard'].includes(query.get('difficulty'))?query.get('difficulty'):'normal';
}
const prefs=()=>db.get().settings,esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const trialCast=CAST;
const trialModes=MODES.filter(([id])=>['free','training','local'].includes(id));
const trialStages=STAGES.filter(stage=>stage.id==='workshop');
const resumable=()=>{const active=db.get().active;return active&&active.stage==='workshop'&&trialModes.some(([id])=>id===active.mode)&&active.fighters.every(f=>trialCast.some(c=>c.id===f.id));};
const asset=src=>paint.url(src);
const button=(label,action,data='',cls='')=>'<button type="button" class="art-button '+cls+'" data-action="'+action+'" '+data+'><img src="'+asset(action==='exit'?ART.return:ART.button)+'" alt=""><span'+(action==='exit'?' class="return-caption"':'')+'>'+label+'</span></button>';
const portrait=(id,extras='')=>'<img class="face" src="'+asset(BY_ID[id].portrait)+'" alt="'+BY_ID[id].name+'"><img class="frame" src="'+asset(ART.card)+'" alt="">'+extras;
function fileProgress(completed,total){const state={completed,total,failed:0,percent:total?Math.floor(completed/total*100):100,ready:completed===total};$('#load-status').textContent='準備試玩素材 '+state.percent+'%';}
const paint=new Painter($('#scene'),prefs),input=new Input(cabinet,()=>match,()=>loaded&&page==='battle'&&!paused&&!orientationBlocked()&&modal.hidden&&!document.hidden,prefs,menuKey);
function viewport(){
 const v=window.visualViewport;
 const width=v?.width||window.innerWidth||document.documentElement.clientWidth;
 const height=v?.height||window.innerHeight||document.documentElement.clientHeight;
 return {width,height,x:v?.offsetLeft||0,y:v?.offsetTop||0};
}
function orientationBlocked(){const {width,height}=viewport();return height>width;}
function rotationReturn(){
 const a=$('#rotate a');
 if(a)a.href=mobile?'../':'../../../?view=game-hub&v='+VERSION;
}
function resize(){
 const style=getComputedStyle(document.documentElement),safe=side=>parseFloat(style.getPropertyValue('--safe-'+side))||0;
 const v=viewport(),left=safe('left'),right=safe('right'),top=safe('top'),bottom=safe('bottom');
 const w=Math.max(1,v.width-left-right),h=Math.max(1,v.height-top-bottom),scale=Math.min(w/1280,h/720);
 cabinet.style.transform='scale('+scale+')';
 cabinet.style.left=v.x+left+(w-1280*scale)/2+'px';
 cabinet.style.top=v.y+top+(h-720*scale)/2+'px';
 const blocked=orientationBlocked(),was=!$('#rotate').hidden;
 $('#rotate').hidden=!blocked;
 if(blocked&&!was){input.reset();if(page==='battle'){paused=true;capture();}}
 else if(was&&!blocked&&page==='battle'&&loaded)showPause();
 paint.resize();
}
let resizeRequest=0;
function queueResize(){cancelAnimationFrame(resizeRequest);resizeRequest=requestAnimationFrame(resize);}
function preferences(){cabinet.style.setProperty('--controls-size',prefs().buttonSize);cabinet.style.setProperty('--controls-opacity',prefs().opacity);cabinet.style.setProperty('--control-x',prefs().offsetX+'px');cabinet.style.setProperty('--control-y',prefs().offsetY+'px');paint.resize();syncAudio();}
function barGeometry(type,i){const life=type==='life',a=paint.meta[life?'life-frame':'energy-frame'],b=a?.bounds,s=a?.slot,W=life?420:265,H=life?63:47,X=life?(i?0:70):0,Y=life?26:0;if(!b||!s)return{x:life?(i?25:92):27,y:life?41:15,w:life?368:210,h:life?22:15};const x=(s.x-b.x)/b.w*W,w=s.w/b.w*W;return{x:X+(i?W-x-w:x),y:Y+(s.y-b.y)/b.h*H,w,h:s.h/b.h*H};}
function fitBars(){for(let i=0;i<2;i++)for(const type of ['life','energy']){const g=barGeometry(type,i),window=$('#'+type+'-'+i),img=window.querySelector('img');window.style.left=g.x+'px';window.style.top=g.y+'px';window.style.width=g.w+'px';window.style.height=g.h+'px';img.style.width=g.w+'px';img.style.height=g.h+'px';}}
function capture(){if(!onlineId&&loaded&&match&&match.mode!=='training'){db.capture(match,run);cloud.dirty();}}
function fitUi(root){for(const img of root.querySelectorAll('img')){const src=paint.source(img.getAttribute('src'));if(!src?.startsWith('art/')||img.dataset.fitted===src)continue;const b=paint.meta[src.split('/').pop().replace('.webp','')]?.bounds;if(!b)continue;const style=getComputedStyle(img),box=img.dataset.baseBox?JSON.parse(img.dataset.baseBox):[parseFloat(style.width),parseFloat(style.height),parseFloat(style.left)||0,parseFloat(style.top)||0], [w,h,x,y]=box;img.dataset.baseBox=JSON.stringify(box);if(!(w>0&&h>0))continue;img.dataset.fitted=src;img.style.objectFit='fill';img.style.width=w/b.w+'px';img.style.height=h/b.h+'px';img.style.left=x-w*b.x/b.w+'px';img.style.top=y-h*b.y/b.h+'px';}if(root===screen){const el=root.querySelector('#battle-hint'),b=paint.meta['menu-button']?.bounds;if(el&&b){el.style.backgroundImage='url("'+asset(ART.button)+'")';const h=el.offsetHeight;el.style.backgroundSize=670/b.w+'px '+h/b.h+'px';el.style.backgroundPosition=-670*b.x/b.w+'px '+(-h*b.y/b.h)+'px';}}if(root===modal){modal.style.backgroundImage='url("'+asset(ART.panel)+'")';const b=paint.meta['panel-frame']?.bounds;if(b){modal.style.backgroundSize=900/b.w+'px '+560/b.h+'px';modal.style.backgroundPosition=-900*b.x/b.w+'px '+(-560*b.y/b.h)+'px';}}}
function dialog(title,html){input.reset();if(page==='battle')paused=true;modal.innerHTML='<h2>'+title+'</h2>'+html;modal.hidden=false;screen.inert=true;fitUi(modal);syncAudio();}
function close(){modal.hidden=true;screen.inert=false;remapping=false;input.bind=null;}
function notify(text,duration=2){message=text;messageUntil=performance.now()+duration*1000;}
function top(){return '<div class="top-actions">'+button('遊戲說明','help')+button('設定','settings')+button('全螢幕','fullscreen')+'</div>';}
function render(){cabinet.dataset.screen=page;if(['select','setup'].includes(page)&&['story','survival'].includes(selection.mode)){selection.cursor=0;selection.p2=journeyOptions(makeJourney(selection.mode,selection.p1,selection.difficulty,selection.stage)).p2;}close();screen.innerHTML='';queueMicrotask(()=>fitUi(screen));if(page==='home'){
 if(onlineId){
  screen.innerHTML='<div class="duel-cover"></div><div class="cover-content"><h1>線上對戰</h1><p>正在等候對手與戰鬥資料</p><div class="cover-options">'+button('返回大廳','home')+'</div></div>';
  return;
 }
 if(mobile){
  screen.innerHTML='<div class="duel-cover"></div><div class="cover-content"><h1>星願工坊</h1><p>'+BY_ID[selection.p1].name+' 對 '+BY_ID[selection.p2].name+'</p><div class="cover-options">'+button('進入對決','start','','primary-action')+button('返回大廳','home')+button('操作設定','settings')+'</div></div>';
  return;
 }
 const modes=[['free','開始對戰'],['training','訓練道場'],['local','本機雙人']];
 screen.innerHTML='<div class="duel-cover"></div><div class="cover-content"><h1>CxQ 心光對決</h1><p>森芽與露緹 · 星願工坊</p><div class="cover-options">'+modes.map(([id,name])=>button(name,'mode','data-mode="'+id+'"',id==='free'?'primary-action':'')).join('')+button('設定','settings')+(resumable()?button('接續對戰','resume'):'')+'</div></div>';
 return;
}
 if(page==='select'){
 screen.innerHTML='<div class="duel-select"><header><h1>選擇角色</h1><p>'+(!selection.cursor?'選擇 1P':'選擇對手')+'</p></header><div class="duel-cards">'+trialCast.map(c=>'<button data-action="pick" data-id="'+c.id+'" class="duel-card '+(selection[selection.cursor?'p2':'p1']===c.id?'selected':'')+'"><img src="'+asset(c.portrait)+'" alt=""><strong>'+c.name+'</strong><small>'+c.style+'</small></button>').join('')+'</div><footer>'+button('返回主選單','home')+button('試練所選角色','select-training')+button(selection.cursor?'確認對手':'確認 1P','confirm','','primary-action')+'</footer></div>';return;
 }
 if(page==='setup'){
 screen.innerHTML='<div class="duel-setup"><header><h1>星願工坊</h1><p>'+BY_ID[selection.p1].name+' 對 '+BY_ID[selection.p2].name+'</p></header><div class="stage-card" style="background-image:url(trial-art/workshop.webp)"><span>五座高低平台 · 單場決勝</span></div><div class="setup-difficulty">'+(selection.mode==='free'?['easy','normal','hard'].map((d,i)=>button(['入門','標準','挑戰'][i],'difficulty','data-difficulty="'+d+'" aria-pressed="'+(d===selection.difficulty)+'"')).join(''):'')+'</div><footer>'+button('返回選角','select')+button('開始對決','start','','primary-action')+'</footer></div>';return;
 }
 if(page==='battle'){screen.innerHTML=match.fighters.map((f,i)=>'<section class="hud p'+(i+1)+'"><div class="portrait">'+portrait(f.id)+'</div><span class="hero-name">'+(i+1)+'P '+BY_ID[f.id].name+'</span><span class="health" id="health-'+i+'"></span><img class="bar-frame" src="'+asset(ART.life)+'" alt=""><div class="fill-window" id="life-'+i+'"><img class="fill" src="'+asset(ART.lifeFill)+'" alt=""></div><span class="guard" id="guard-'+i+'"></span><span class="passive" id="passive-'+i+'"></span></section><section class="energy p'+(i+1)+'"><img src="'+asset(ART.energy)+'" alt=""><div class="fill-window" id="energy-'+i+'"><img class="fill" src="'+asset(ART.energyFill)+'" alt=""></div><span class="value" id="meter-'+i+'"></span></section>').join('')+'<div class="clock"><span id="clock"></span><small id="round-label"></small></div><div class="round-wins" style="left:35px" id="wins-0"></div><div class="round-wins" style="right:35px" id="wins-1"></div><div class="top-actions" style="top:178px;right:auto;left:570px">'+button('暫停','pause')+'</div>'+(match.mode==='training'?'<div class="training-tools">'+button('訓練工具','training')+'</div><div class="training-exit">'+button('返回主選單','home')+'</div>':'')+'<div class="arena-map" aria-label="競技場位置"><i></i><i></i></div><div class="control-area"><button id="joystick" aria-label="方向輪軸：左右移動，上推跳躍，下推下降，雙撥衝刺"><img class="base" src="'+asset(ART.stick)+'" alt=""><img class="knob" src="'+asset(ART.knob)+'" alt=""></button><div class="control-pad">'+['skill','skill2','super','light','heavy'].map(k=>'<button class="control" data-control="'+k+'" aria-label="'+ACTION_NAMES[k]+'"><img src="'+asset(ART['control-'+k])+'" alt=""><span>'+({light:'輕',heavy:'重',skill:'技一',skill2:'技二',super:'技三'})[k]+'</span></button>').join('')+'</div></div><div class="route-hud" id="route-hud" hidden><strong></strong><small></small></div><div class="battle-hint" id="battle-hint"></div><div class="announcement" id="announcement" hidden></div><div class="intro-line" id="intro-line"></div><div class="fps" id="fps"></div>';preferences();fitBars();hud();return;}
 if(page==='result'){
 const c=BY_ID[result.hero];
 screen.innerHTML='<div class="duel-result"><div class="result-character"><img src="'+asset(c.poses[result.win?'victory':'hurt'])+'" alt="'+c.name+'"></div><div class="result-panel"><p>'+c.name+' · 星願工坊</p><h1>'+ (result.win?'勝利':'落敗')+'</h1><dl><div><dt>最高連擊</dt><dd>'+result.combo+'</dd></div><div><dt>總傷害</dt><dd>'+result.damage+'</dd></div><div><dt>斷魔</dt><dd>'+result.escapes+'</dd></div></dl>'+(result.rankReward?'<p>天梯獎勵 ＋'+result.rankReward+' 點</p>':'')+(mobile&&result.reward?'<p>本場獎勵 ＋'+result.reward+' 點</p>':'')+(result.route?'<p>本場完成 · '+ROUTE_NAMES[result.route]+'</p>':'')+'<div class="result-buttons">'+(onlineId?button('返回大廳','home','','primary-action'):button('再戰','retry','','primary-action'))+(mobile?'':button('換角','select'))+(onlineId?'':button(result.route?'重練本場連段':'練招','result-training'))+button('主選單','home')+'</div></div></div>';return;
 }}
async function start(options,existing=null,route=null){if(!loaded)return;const prepareAt=performance.now();exercise=null;routePractice=null;input.reset();const next=existing||createMatch(options);match=next;if(run?.mode==='survival'&&run.health!==null&&!existing)match.fighters[0].hp=Math.min(match.fighters[0].maxHp,Math.max(1,run.health));if(next.mode!=='training'){db.capture(next,run);cloud.dirty();}loaded=false;paused=true;music?.pause();$('#loading').hidden=false;try{await paint.battle(next,fileProgress);loaded=true;cabinet.dataset.matchReadyMs=Math.round(performance.now()-prepareAt);selection={...selection,...options};match=next;if(route){prepareRoute(next,route);routePractice=route;}page='battle';paused=false;roundHandled=false;storyRecorded=false;eventCursor=0;paint.fx.clear();accumulator=0;fpsFrames=0;fpsAt=performance.now();lowSamples=0;render();resize();paint.draw(match,0);$('#loading').hidden=true;capture();syncAudio();sound('ready');}catch(e){loaded=true;$('#loading').hidden=true;paused=true;dialog('對戰素材載入失敗','<p class="notice error">'+esc(e.message)+'<br>可重新開始或接續對戰，已保存的進度仍保留。</p><div class="actions">'+button('返回主選單','home')+'</div>');}}
function begin(){
 if(onlineId){location.href='../';return;}
 if(mobile){
  const p=readProgress(),hero=selection.p1;
  start({...selection,mobileGuest:selection.mode==='free'?{id:typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint32Array(4)),part=>part.toString(16).padStart(8,'0')).join(''),hero,difficulty:selection.difficulty}:null,mobileSkill:selection.mode==='free'?(p.skills[hero]||0):null,cosmetics:[equippedFor(p,hero),'']});
  return;
 }
 run=['story','survival'].includes(selection.mode)?makeJourney(selection.mode,selection.p1,selection.difficulty,selection.stage):null;start(run?journeyOptions(run):selection);}
function finish(){const winner=match.result.winner,win=winner===0,hero=match.fighters[0].id,opponent=match.fighters[1].id;const display=onlineId?channel.player:winner===1&&match.mode==='local'?1:0;result={hero:match.fighters[display].id,opponent:match.fighters[1-display].id,route:match.fighters[display].lastRoute,win:onlineId?winner===display:match.mode==='local'?winner>=0:win,combo:match.bestCombo[display],damage:match.totalDamage[display],escapes:match.fighters[display].escapes,subtitle:match.mode==='local'?(winner+1)+'P 獲勝':'回合 '+match.wins.join(' : '),continue:false,ending:false};
 result.rankReward=networkRankReward;result.reward=onlineId?networkReward:settle(match.options?.mobileGuest,win);
 if(onlineId){channel.stop();input.network=null;page='result';paused=false;render();sound(result.win?'win':'lose');return;}
 db.finish({hero,opponent,win,combo:match.bestCombo[0],wins:[...match.wins],mode:match.mode});cloud.dirty();
 if(run){const progress=advanceJourney(run,win,match.fighters[0].hp);Object.assign(result,{ending:progress.ending,continue:progress.continue});if(win){if(run.mode==='story'){db.get().story[hero]={cleared:Math.max(db.get().story[hero]?.cleared||0,progress.cleared),completed:!!db.get().story[hero]?.completed||progress.ending};result.subtitle='故事旅程 '+progress.cleared+' / 5';}else result.subtitle='生存連勝 '+run.wins+' · 下一場生命 '+Math.round(run.health);if(result.continue)db.get().run=structuredClone(run);db.save();}else result.subtitle=run.mode==='survival'?'本次生存連勝 '+run.wins:'故事旅程停在第 '+(run.index+1)+' 場';}
 page='result';paused=false;render();sound(win?'win':'lose');syncAudio();}
function showPause(){if(page!=='battle')return;
 if(onlineId){dialog('線上對戰','<p class="notice">對局仍在進行。</p><div class="actions">'+button('繼續對戰','unpause')+button('返回大廳','home')+'</div>');return;}
 paused=true;capture();dialog('對戰暫停','<p class="notice">目前回合、生命與能量已保留。</p><div class="actions">'+button('繼續對戰','unpause')+button('角色招式','moves')+button('操作設定','settings')+button(mobile?'返回大廳':'保存並返回選角',mobile?'home':'leave')+'</div>');}
function moves(){
 const c=BY_ID[match?.fighters[0].id||selection.p1];
 const entries=Object.entries(ROUTES[c.id]||{}).map(([id,route])=>ROUTE_NAMES[id]+' · '+route.inputs).join('<br>');
 dialog(c.name+' · 招式表','<div class="moves"><p>'+entries+(entries?'':'站立上方向＋重攻挑空，命中後跳追。')+'</p><p>同一連段受擊滿三次且有至少 30 MP，長按輕攻可斷魔。<br>站立時上方向＋重攻可挑空，命中後可跳追。<br>輕推上方向瞄準，推過門檻起跳，下推穿越平台。</p></div><div class="actions">'+button(page==='battle'?'繼續對戰':'完成',page==='battle'?'unpause':'close')+'</div>');
}
function help(){dialog('心光對決 · 操作','<div class="moves"><p>手機左輪軸移動、跳躍、穿平台。<br>同方向快撥兩次衝刺。<br>右側兩格普攻、三格技能。</p><p>Windows 1P：A D 移動、W S 瞄向，空白跳躍，左 Shift 衝刺。<br>J K 普攻，L I U 三個技能。<br>受擊滿三次、有 30 MP 時，長按輕攻斷魔。</p></div><div class="actions">'+button('角色招式','moves')+button('完成','close')+'</div>');}
function cloudPanel(){
 const {account,status}=cloud.values();
 dialog('帳號與線上存檔','<p id="cloud-status">'+esc(status)+'</p>'+(account?'<p>帳號 '+esc(account.name)+'</p><div class="actions">'+button('立即同步','cloud-sync')+button('登出','cloud-logout')+'</div>':'<div class="cloud-fields"><label>存檔服務網址<input id="cloud-url" type="url" autocomplete="url" placeholder="https://"></label><label>帳號<input id="cloud-name" autocomplete="username"></label><label>密碼<input id="cloud-pass" type="password" autocomplete="current-password"></label></div><div class="actions">'+button('登入','cloud-login')+button('建立帳號','cloud-register')+'</div>')+'<div class="actions">'+button('返回設定','settings')+'</div>');
}
function settings(){const p=prefs();dialog('操作與畫面設定','<div class="settings-grid"><label>畫質<select data-setting="quality">'+[['auto','自動'],['high','高畫質'],['low','效能模式']].map(([v,t])=>'<option value="'+v+'" '+(p.quality===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+[['musicVolume','音樂音量',0,1,.05],['soundVolume','音效音量',0,1,.05],['effectP1','1P 裝飾特效強度',.35,1,.05],['effectP2','2P 裝飾特效強度',.35,1,.05],['buttonSize','按鈕大小',.8,1.15,.05],['opacity','按鈕透明度',.45,1,.05],['offsetX','向內位移',0,36,2],['offsetY','向上位移',0,24,2],['stickSense','輪軸靈敏度',.65,1.5,.05],['stickDead','中心死區',.10,.45,.01],['stickUp','上推門檻',.35,.85,.01],['stickDown','下降門檻',.35,.85,.01],['stickDashMs','雙撥間隔（毫秒）',140,400,10]].map(([key,title,min,max,inc])=>'<label>'+title+'<input type="range" data-setting="'+key+'" min="'+min+'" max="'+max+'" step="'+inc+'" value="'+p[key]+'"></label>').join('')+[['sound','音效'],['music','音樂'],['reducedMotion','減少震動'],['showFps','顯示 FPS'],['hitboxes','顯示判定框']].map(([key,title])=>'<label>'+title+'<input type="checkbox" data-setting="'+key+'" '+(p[key]?'checked':'')+'></label>').join('')+'</div><div class="actions">'+button('更換鍵盤按鍵','keys')+button('帳號與線上存檔','cloud')+button('輪軸試操','stick-test')+button(page==='battle'?'繼續對戰':'完成',page==='battle'?'unpause':'close')+'</div>');}
function keySettings(){const p=prefs();dialog('鍵盤配置','<p class="notice" id="binding-note">點選要更換的鍵位，再按新按鍵。</p><div class="keys">'+['p1','p2'].flatMap((group,i)=>Object.keys(CONTROLS[group]).map(key=>button((i+1)+'P '+ACTION_NAMES[key]+' · '+esc(p.keys[group][key].replace('Key','')),'bind','data-group="'+group+'" data-key="'+key+'"'))).join('')+'</div><div class="actions">'+button('回到設定','settings')+button(page==='battle'?'繼續對戰':'完成',page==='battle'?'unpause':'close')+'</div>');}
function training(){
 const role=match.fighters[0].id;
 const rows=Object.entries(ROUTES[role]||{}).map(([id,route])=>{
  const data='data-move="'+id+'"';
  return '<section class="route-row"><div><strong>'+ROUTE_NAMES[id]+'</strong><small>'+route.inputs+'</small></div>'+button('看示範','demo',data)+button('自己打','practice-route',data,'primary-action')+'</section>';
 }).join('');
 dialog(BY_ID[role].name+' · 訓練道場','<div class="route-menu">'+rows+'</div><div class="actions compact">'+button('近距離重置','reset-training','data-distance="close"')+button('遠距離重置','reset-training','data-distance="far"')+button(match.dummy==='counter'?'改用木樁':'反擊練習','dummy','data-dummy="'+(match.dummy==='counter'?'stand':'counter')+'"')+button('魔力與冷卻','rules-training')+button('斷魔練習','rules-pressure')+button('倒地示範','demo','data-move="super"')+button(prefs().hitboxes?'關閉判定框':'顯示判定框','hitboxes')+'</div><div class="actions compact">'+button('繼續練習','unpause')+(mobile?'':button('返回選角','leave'))+button('返回主選單','home')+'</div>');
}
function stickTest(){
 dialog('輪軸試操','<div id="stick-test" tabindex="0"><i></i></div><p id="stick-readout" class="notice">在圓盤拖動手指，試左右、上推和下降。</p><div class="actions">'+button('返回設定','settings')+'</div>');
 const pad=$('#stick-test'),knob=pad.firstElementChild,label=$('#stick-readout');
 const update=e=>{const r=pad.getBoundingClientRect(),p=prefs();let x=(e.clientX-r.left-r.width/2)/(r.width*.34),y=(e.clientY-r.top-r.height/2)/(r.height*.34);const d=Math.max(1,Math.hypot(x,y));x/=d;y/=d;knob.style.transform='translate('+x*58+'px,'+y*58+'px)';label.textContent=[x*p.stickSense<-p.stickDead?'左':x*p.stickSense>p.stickDead?'右':'',y*p.stickSense<-p.stickUp?'跳躍':y*p.stickSense<-Math.max(.16,p.stickUp-.24)?'向上瞄準':y*p.stickSense>p.stickDown?'下降':''].filter(Boolean).join('＋')||'中心死區';};
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);update(e);};
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))update(e);};
 pad.onlostpointercapture=()=>{knob.style.transform='';label.textContent='中心死區';};
}
function hud(){if(page!=='battle'||!match)return;for(let i=0;i<2;i++){const f=match.fighters[i];const life=barGeometry('life',i),energy=barGeometry('energy',i),ratio=f.hp/f.maxHp;$('#life-'+i).style.width=(life.w*ratio)+'px';$('#energy-'+i).style.width=(energy.w*f.meter/100)+'px';if(i===1){$('#life-'+i).style.left=(life.x+life.w*(1-ratio))+'px';$('#energy-'+i).style.left=(energy.x+energy.w*(1-f.meter/100))+'px';}const marker=screen.querySelectorAll('.arena-map i')[i];if(marker)marker.style.left=(match.fighters[i].x/arenaWidth(match)*100)+'%';$('#health-'+i).textContent=Math.ceil(f.hp)+' / '+f.maxHp;$('#guard-'+i).textContent='倒地累積 '+Math.floor(Math.min(100,f.fallValue||0))+'%'+(breakReady(f)?' · 可斷魔':'');const passive=$('#passive-'+i);passive.hidden=!['growth','dream'].includes(f.id);passive.textContent=(f.id==='growth'?'葉':'星')+' '+(f.passive||0)+'/3';passive.title=f.id==='growth'?'追擊疊層':'不同方向星信命中疊層';passive.classList.toggle('charged',f.passive>=3);$('#meter-'+i).textContent=Math.floor(f.meter)+' / 100 MP';$('#wins-'+i).textContent='勝利 '+match.wins[i]+' / '+match.target;}
 $('#clock').textContent=match.mode==='training'?'∞':Math.ceil(match.time);$('#round-label').textContent=networkCaption||'ROUND '+match.round;$('#fps').textContent=prefs().showFps?fps+' FPS'+(paint.low?' · 效能模式':''):'';const f=match.fighters[channel?.player??0];for(const [key,label] of [['skill','技一'],['skill2','技二'],['super','技三']]){
  const status=skillStatus(f,key),control=screen.querySelector('[data-control="'+key+'"]');
  control.classList.toggle('cooldown',status.remaining>0||!status.affordable);
  control.querySelector('span').textContent=status.remaining>0?status.remaining.toFixed(1)+' 秒':label+' · '+status.cost+' MP';
  if(key==='skill2'&&match.options.mobileSkill===0){control.classList.add('cooldown');control.querySelector('span').textContent='尚未取得';}
  control.title=status.remaining>0?'冷卻中':status.affordable?label:'魔力不足';
 }const hint=performance.now()<messageUntil?message:match.mode==='training'?(match.dummy==='pressure'?'受擊滿三段且 MP 足夠時，長按輕攻斷魔 · ':'')+match.training.last+' · '+match.events.filter(e=>e.type==='input').slice(-5).map(e=>({light:'輕',heavy:'重',dashAttack:'衝輕',dashHeavy:'衝重',jump:'跳',air:'跳輕',airDown:'落重',dashLeft:'左衝',dashRight:'右衝'})[e.key]||e.key).join(' › ')+' · 傷害 '+match.training.damage+' · 最大 '+match.training.maxCombo+' 段':'上方向＋重攻挑空 · 受擊滿三段可用 MP 斷魔';if(exercise&&match.mode==='training')updateChallenge(exercise,match.events,{demonstrating:!!match.demo});const routeHud=$('#route-hud');
 routeHud.hidden=!routePractice;
 if(routePractice){
  const route=ROUTES[f.id][routePractice],status=practiceText(match,routePractice);
  routeHud.dataset.complete=!!status.complete;
  routeHud.firstElementChild.textContent=ROUTE_NAMES[routePractice]+' · '+status.progress;
  routeHud.lastElementChild.textContent=route.inputs;
  $('#battle-hint').textContent=status.detail;
 }else $('#battle-hint').textContent=exercise&&match.mode==='training'?challengeText(exercise):hint;
 const announce=$('#announcement'),line=$('#intro-line');announce.hidden=true;line.textContent='';if(match.phase==='intro'){announce.textContent=match.intro>.65?'準備':'對決開始';announce.hidden=false;line.textContent=LINES[f.id][0];}else if(match.phase==='round'){announce.textContent=match.result.reason==='TIME'?'時間到':'K.O.';announce.hidden=false;line.textContent=match.result.winner<0?'平手 · 加賽回合':BY_ID[match.fighters[match.result.winner].id].name+' 拿下本回合';}fitUi(screen);}
function menuKey(code){if(remapping||!loaded)return;if(orientationBlocked())return;if(code==='Escape'){if(page==='battle')modal.hidden?showPause():unpause();else if(!modal.hidden)close();else if(page==='home')return;else{page='home';render();}return;}if(!modal.hidden){if(code==='Enter')modal.querySelector('[data-action="unpause"],[data-action="close"]')?.click();return;}if(page==='select'){const key=selection.cursor?'p2':'p1',index=trialCast.findIndex(c=>c.id===selection[key]);const delta={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1,ArrowUp:-5,ArrowDown:5}[code];if(delta!==undefined){selection[key]=trialCast[(index+delta+trialCast.length*5)%trialCast.length].id;render();}if(code==='Enter')confirmSelection();}else if(page==='home'){if(code==='ArrowDown')menuIndex=(menuIndex+1)%trialModes.length;if(code==='ArrowUp')menuIndex=(menuIndex+trialModes.length-1)%trialModes.length;if(code==='Enter')mode(trialModes[menuIndex][0]);screen.querySelectorAll('[data-action="mode"]')[menuIndex]?.focus();}else if(page==='setup'&&code==='Enter')begin();else if(page==='result'&&code==='Enter')action(result.continue?'continue':'retry');}
function warmAssets(files){void paint.group(files).catch(()=>{});}
async function mode(id){if(!loaded)return;const prepareAt=performance.now();loaded=false;$('#loading').hidden=false;try{await paint.group(SELECT_ASSETS,fileProgress);cabinet.dataset.selectionReadyMs=Math.round(performance.now()-prepareAt);selection.mode=id;selection.cursor=0;page='select';render();warmAssets(Object.values(ART));warmAssets([STAGES.find(s=>s.id===selection.stage).art]);}catch(e){dialog('選角素材載入失敗','<p class="notice error">'+esc(e.message)+'</p><div class="actions">'+button('完成','close')+'</div>');}finally{loaded=true;$('#loading').hidden=true;}}
function confirmSelection(){warmAssets(Object.values(BY_ID[selection.p1].poses));if(['story','survival'].includes(selection.mode)){selection.p2=journeyOptions(makeJourney(selection.mode,selection.p1,selection.difficulty,selection.stage)).p2;page='setup';render();warmAssets(Object.values(BY_ID[selection.p2].poses));}else if(selection.cursor===0){selection.cursor=1;render();}else{page='setup';render();warmAssets(Object.values(BY_ID[selection.p2].poses));}}
function unpause(){if(orientationBlocked())return;close();input.reset();paused=false;accumulator=0;syncAudio();}
async function action(a,el={dataset:{}}){const d=el.dataset;
 if(a==='select-training'){selection={...selection,mode:'training'};begin();}else if(a==='result-training'){run=null;start({...selection,mode:'training',p1:result.hero,p2:result.opponent},null,result.route||(ROUTES[result.hero]?'combo':null));}else if(a==='mode')mode(d.mode);else if(a==='pick'){selection[selection.cursor?'p2':'p1']=d.id;render();}else if(a==='cursor'){selection.cursor=Number(d.player);render();}else if(a==='confirm')confirmSelection();
 else if(a==='home'){if(mobile){channel?.stop();location.href='../';return;}capture();input.reset();page='home';paused=false;match=null;run=null;render();syncAudio();}else if(a==='select'||a==='leave'){capture();input.reset();page='select';selection.cursor=0;paused=false;render();}
 else if(a==='stage'){selection.stage=d.stage;render();warmAssets([STAGES.find(s=>s.id===selection.stage).art]);}else if(a==='difficulty'){selection.difficulty=d.difficulty;render();}else if(a==='start'){
 try{begin();}catch(e){dialog('無法開始對戰','<p class="notice error">'+esc(e.message)+'</p><div class="actions">'+button('返回大廳','home')+'</div>');}
 }
 else if(a==='resume'&&resumable()){try{const s=db.get();run=s.run?structuredClone(s.run):null;start({mode:s.active.mode,p1:s.active.fighters[0].id,p2:s.active.fighters[1].id,stage:s.active.stage,difficulty:s.active.difficulty},restore(s.active));}catch(e){dialog('接續失敗','<p class="notice error">'+esc(e.message)+'</p><div class="actions">'+button('完成','close')+'</div>');}}
 else if(a==='pause')showPause();else if(a==='unpause')unpause();else if(a==='close')close();else if(a==='settings')settings();else if(a==='keys')keySettings();else if(a==='moves')moves();else if(a==='help')help();
 else if(a==='exercise'){resetTraining(match,'close');match.dummy=d.exercise==='throw'?'guard':'stand';exercise=challengeState(d.exercise,match.nextId);unpause();}else if(a==='training')training();else if(a==='rules-training'||a==='rules-pressure'){
 routePractice=null;exercise=null;match.rulesTraining=true;
 resetTraining(match,'close');match.dummy=a==='rules-pressure'?'pressure':'stand';
 match.fighters[1].x=match.fighters[0].x+106;match.drillNext=match.clock+.4;
 unpause();
 }else if(a==='practice-route'){exercise=null;match.rulesTraining=false;prepareRoute(match,d.move);routePractice=d.move;unpause();}else if(a==='demo'){exercise=null;routePractice=null;demonstration(match,d.move);unpause();}else if(a==='reset-training'){routePractice=null;exercise=null;resetTraining(match,d.distance);unpause();}else if(a==='dummy'){match.dummy=d.dummy;training();}else if(a==='hitboxes'){prefs().hitboxes=!prefs().hitboxes;db.save();training();}
 else if(a==='next-round'){close();nextRound(match);roundHandled=false;paused=false;input.reset();capture();}
 else if(a==='match-result'){close();finish();}
 else if(a==='continue'){if(run)start(journeyOptions(run));}else if(a==='retry')begin();
 else if(a==='reconnect')location.reload();
 else if(a==='fullscreen'){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();if(window.screen.orientation?.lock)await window.screen.orientation.lock('landscape').catch(()=>{});}catch{notify('此瀏覽器不支援全螢幕，可直接橫向遊玩');}}
 else if(a==='exit'){capture();location.href='../../../?view=game-hub&v='+VERSION;}
 else if(a==='bind'){remapping=true;$('#binding-note').textContent='請按新的 '+ACTION_NAMES[d.key]+' 按鍵…';input.bind=code=>{remapping=false;if(['Escape','Tab','MetaLeft','MetaRight'].includes(code)||['p1','p2'].some(g=>Object.entries(prefs().keys[g]).some(([key,v])=>v===code&&(g!==d.group||key!==d.key)))){$('#binding-note').textContent='此按鍵已被使用或保留，請重新選擇。';return;}prefs().keys[d.group][d.key]=code;db.save();keySettings();};}
 else if(a==='cloud')cloudPanel();
 else if(a==='stick-test')stickTest();
 else if(a==='cloud-sync')await cloud.sync();
 else if(a==='cloud-logout'){await cloud.logout();cloudPanel();}
 else if(a==='cloud-login'||a==='cloud-register'){
  const line=$('#cloud-status');
  line.textContent='連線中';
  try{await cloud.login($('#cloud-url').value,$('#cloud-name').value,$('#cloud-pass').value,a==='cloud-register');if(page==='home')render();cloudPanel();}
  catch(error){if(line.isConnected)line.textContent=error.message;}
 }}
screen.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el)action(el.dataset.action,el);});modal.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el)action(el.dataset.action,el);});
modal.addEventListener('change',async e=>{const el=e.target;if(el.dataset.setting){const key=el.dataset.setting;prefs()[key]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;db.save();preferences();}});
function syncAudio(){audioV2.configure({...prefs(),music:prefs().music&&!paused},page,match?.stage||selection.stage);}
function sound(type,event={}){audioV2.play(type,{character:match?.fighters[event.fighter]?.id,key:event.key,side:event.fighter||0});}
for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>{audioUnlocked=true;audioV2.unlock();syncAudio();},{once:true});
function frame(t){const elapsed=Math.min(.1,(t-frameTime)/1000);frameTime=t;input.poll();if(loaded){if(page==='battle'&&match){if(!onlineId&&!paused&&!orientationBlocked()&&!document.hidden){accumulator+=elapsed;let n=0;while(accumulator>=DT&&n++<8){step(match);accumulator-=DT;}if(n>=8)accumulator=0;}else accumulator=0;try{paint.draw(match,elapsed);}catch(e){
  paused=true;input.reset();
  dialog('戰鬥畫面已暫停','<p class="notice error">'+esc(e.message)+'</p><div class="actions">'+button('重新進場','start')+button('返回大廳','home')+'</div>');
  page='recover';
 }for(const e of match.events){if(e.id<=eventCursor)continue;eventCursor=e.id;if(['hit','block','super','counter','jump','dash','throw','shield','break','fight','land-impact'].includes(e.type))sound(e.type,e);if(e.type==='shield-hit')sound('block',e);if(e.type==='attack'){sound('swing',e);if(e.key==='skill')sound('skill',e);}if(e.type==='reject')notify(e.why);if(e.type==='break')notify('格擋崩解！');if(e.type==='knock-limit')notify((e.fighter+1)+'P · 擊倒值已滿');
 if(e.type==='escape')notify((e.fighter+1)+'P · 斷魔 −'+e.cost+' MP');}if(t-hudAt>66){hud();hudAt=t;}if(match.phase==='round'&&!roundHandled&&!orientationBlocked()){roundHandled=true;paused=true;capture();setTimeout(()=>{if(page!=='battle'||match.phase!=='round')return;dialog(match.result.winner<0?'本回合平手':BY_ID[match.fighters[match.result.winner].id].name+' 拿下本回合','<p class="notice">'+match.wins.join(' : ')+' · '+(match.result.reason==='TIME'?'時間到':'K.O.')+'</p><div class="actions">'+button(match.result.matchOver?'查看戰績':'下一回合',match.result.matchOver?'match-result':'next-round')+'</div>');},900);}if(t-saveAt>10000){capture();saveAt=t;}}
 else if(page==='home')paint.menu(t/1000);else if(page==='select'||page==='setup')paint.showcase(selection.p1,selection.p2,t/1000);else if(page==='result')paint.result(result.hero,result.win);
 fpsFrames++;if(t-fpsAt>=1000){fps=Math.round(fpsFrames*1000/(t-fpsAt));fpsFrames=0;fpsAt=t;if(page==='battle'&&!paused&&prefs().quality==='auto'&&fps<45)lowSamples++;else lowSamples=0;if(lowSamples>=3&&!paint.low){paint.low=true;paint.resize();notify('已切換效能模式，維持操作流暢');}}}requestAnimationFrame(frame);}
cabinet.addEventListener('scroll',()=>{if(cabinet.scrollTop||cabinet.scrollLeft){cabinet.scrollTop=0;cabinet.scrollLeft=0;}},{passive:true});
window.addEventListener('resize',queueResize);
window.addEventListener('orientationchange',queueResize);
window.visualViewport?.addEventListener('resize',queueResize);document.addEventListener('visibilitychange',()=>{if(document.hidden&&page==='battle')showPause();input.reset();syncAudio();});window.addEventListener('pagehide',()=>{capture();input.reset();audioV2.pause();});
if(App){
 App.addListener('appStateChange',({isActive})=>{if(!isActive&&page==='battle'){showPause();audioV2.pause();}});
 if(globalThis.Capacitor.getPlatform()==='android'){
  App.addListener('backButton',()=>{if(page==='home'&&modal.hidden)App.minimizeApp();else if(page==='battle'&&!modal.hidden&&match?.phase==='round')capture();else menuKey('Escape');});
 }
}
try{rotationReturn();resize();await paint.load(fileProgress);loaded=true;cabinet.dataset.menuReadyMs=Math.round(performance.now());$('#loading').hidden=true;preferences();render();if(db.damaged())dialog('存檔需要檢查','<p class="notice">無法讀取本機存檔。已有帳號的玩家可重新登入同步。</p><div class="actions">'+button('操作設定','settings')+button('完成','close')+'</div>');}catch(e){$('#load-status').textContent='載入失敗：'+e.message+'。請重新整理再試。';}
if(onlineId&&loaded){
 let first=true;
 channel=battleChannel(onlineId,async state=>{
  networkReward=state.reward;networkRankReward=state.rankReward;
  networkCaption=state.kind==='solo'?'單人 AI':state.kind==='rank'?(state.ai?'天梯 · AI 補位':'天梯 · 真人'):state.kind==='friend'?'好友對戰':'線上對戰';
  if(state.ended){match=state.match;finish();return;}
  if(first){
   await paint.battle(state.match,fileProgress);
   first=false;
   match=state.match;page='battle';paused=false;roundHandled=false;eventCursor=0;paint.fx.clear();render();resize();
  }else match=state.match;
 },error=>dialog('連線中斷','<p class="notice error">'+esc(error.message)+'</p><div class="actions">'+button('重新連線','reconnect')+button('返回大廳','home')+'</div>'));
 input.network=channel;channel.start();
}
requestAnimationFrame(frame);
