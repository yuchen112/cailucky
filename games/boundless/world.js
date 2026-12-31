(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const wrap = (i, list) => (i + list.length) % list.length;
  const count = (i, list) => String(i + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
  const mark = (el, current) => {
    if (current) el.setAttribute('aria-current', 'location');
    else el.removeAttribute('aria-current');
  };

  const mast = $('#mast'), menu = $('#menu'), links = all('#links a');
  function menuOpen(open) {
    mast.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '收合導覽' : '展開導覽');
    $('use', menu).setAttribute('href', open ? '#close' : '#navicon');
  }
  menu.onclick = () => menuOpen(!mast.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) menuOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mast.classList.contains('open')) {
      menuOpen(false);
      menu.focus();
    }
  });
  mast.addEventListener('focusout', e => {
    if (e.relatedTarget && !mast.contains(e.relatedTarget)) menuOpen(false);
  });
  const chapters = links.map(a => $(a.hash));
  let section = -1;
  function highlight() {
    mast.classList.toggle('docked', window.scrollY > 20);
    const idx = chapters.reduce((n, el, i) => el.getBoundingClientRect().top <= innerHeight * .34 ? i : n, 0);
    if (idx === section) return;
    section = idx;
    links.forEach((a, i) => mark(a, idx === i));
  }
  window.addEventListener('scroll', highlight, {passive:true});
  window.addEventListener('resize', highlight);
  highlight();

  const places = all('.places article'), pins = all('.pins a');
  const pages = all('.entries .page'), topics = all('.topics a');
  let station = 0;
  function showPlace(i) {
    station = wrap(i, places);
    places.forEach((el, n) => {
      el.hidden = n !== station;
      mark(pins[n], n === station);
    });
    $('[data-count]').textContent = count(station, places);
  }
  $('[data-prev]').onclick = () => showPlace(station - 1);
  $('[data-next]').onclick = () => showPlace(station + 1);
  pins.forEach((link, i) => {
    link.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      showPlace(i);
      if (matchMedia('(max-width:900px)').matches) $('.stops').scrollIntoView({block:'nearest'});
    };
  });
  function showTopic(i) {
    pages.forEach((page, n) => {
      page.hidden = n !== i;
      mark(topics[n], n === i);
    });
  }
  // Keep guide links shareable, including links from the map and browser history.
  function route(hash, fromTab = false) {
    const stop = pins.findIndex(el => el.hash === hash);
    if (stop >= 0) {
      showPlace(stop);
      $('.atlas').scrollIntoView();
      return;
    }
    const topic = topics.findIndex(el => el.hash === hash);
    if (topic < 0) return;
    showTopic(topic);
    if (!fromTab || $('.topics').getBoundingClientRect().top < mast.offsetHeight) {
      $('.topics').scrollIntoView();
    }
  }
  showPlace(0);
  showTopic(0);
  all('a[href^="#"]').forEach(link => {
    if (!topics.some(a => a.hash === link.hash)) return;
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      route(link.hash, topics.includes(link));
    });
  });
  window.addEventListener('hashchange', () => route(location.hash));
  document.documentElement.classList.add('js');
  if (location.hash) requestAnimationFrame(() => route(location.hash));

  // Each answer describes two preferences. Each of the ten possible pairs
  // occurs exactly three times, so the starting roster has equal exposure.
  const traits = {
    A:'活力挑戰', E:'探索尋寶', H:'互相照顧', C:'自在慢活', T:'觀察策略'
  };
  // The indices follow the game's starter pets (Pip26 icons 20 to 29).
  const pets = [
    ['柴犬','焰尾迴旋','AE','一聽見草叢有動靜，牠就想陪你跑去探個究竟。','衝擊目標和周圍 2.7 公尺內的敵人。'],
    ['波士頓梗','短程衝鋒','AT','牠適合喜歡先看好路線、抓準空檔就出發的旅人。','撞退目標，替你拉開距離。'],
    ['迷你安哥拉兔','棉絮甘露','CH','在小屋歇腳時，牠會安靜陪著你。到了前線，牠也能照顧你。','為旅人恢復生命值。'],
    ['紅貴賓犬','旋舞鼓舞','AH','你替隊友加油，牠用舞步為你打氣，適合一起迎接挑戰。','接下來 4 秒，旅人出招更快。'],
    ['雪納瑞','鐵鬚碎甲','TH','牠能在你看準時機後打破防線，為夥伴創造出手機會。','擊破目標防禦，破甲持續 4 秒。'],
    ['英國藍貓','月藍屏障','CT','牠穩穩守在身旁，讓你有時間觀察四周再決定下一步。','為旅人撐起最長 7 秒的護盾。'],
    ['奶油博美犬','燈火絨球','AC','在草坪上跑一圈，再一起曬太陽，正合你們的步調。','點燃目標，造成 3 秒持續灼燒。'],
    ['米格魯犬','循跡猛撲','ET','牠擅長循著足跡追查線索，適合陪你解開小徑上的謎。','鎖定單一目標，造成 1.5 倍直擊傷害。'],
    ['紅白琉金','漩流纏身','EC','陪你沿著水岸慢慢探索，偶爾停下來多看一眼風景。','讓目標移動變慢，持續 3 秒。'],
    ['美式短毛貓','銀紋追獵','EH','牠適合愛找祕密小路、也樂於帶朋友一起冒險的你。','命中後連鎖攻擊附近最多兩名其他敵人。']
  ];
  const prompts = [
    ['晴天的午後，想和牠去哪裡？', [
      ['AE','跑上沒去過的山丘'], ['CH','陪牠窩在花園曬太陽'], ['ET','循著溪邊的腳印找寶藏']]],
    ['石橋快升起了，你會怎麼走？', [
      ['CT','等下一趟，看清橋的規律'], ['EH','帶著落單的旅人找近路'], ['AT','算準時間，一口氣跑過去']]],
    ['第一次逛星夢樂園，先玩什麼？', [
      ['TH','幫朋友看準娃娃機的角度'], ['AH','拉朋友坐船頭，一起大叫'], ['EC','搭纜車找一座僻靜的小島']]],
    ['雨後出現一條小徑，你會怎麼走？', [
      ['AE','跳過水窪，往深處探險'], ['TH','先替大家標出安全路線'], ['AC','踩踩水，再找棵樹歇腳']]],
    ['小屋的庭院多了塊空地，想放什麼？', [
      ['CH','一張和夥伴共用的吊床'], ['AC','能玩飛盤也能午睡的草坪'], ['ET','藏著暗號的花園迷宮']]],
    ['走進水晶洞窟，哪件事最讓你開心？', [
      ['EC','慢慢逛，找最美的晶石'], ['AT','算好礦車班次，挑戰速採'], ['EH','帶新人找到第一條礦脈']]],
    ['遠征隊遇到鹿王，你會先做什麼？', [
      ['CT','看清角擊的節奏再閃避'], ['AE','搶先繞到側面試探弱點'], ['TH','提醒隊友站位，安排掩護']]],
    ['朋友一直釣不到魚，你會怎麼做？', [
      ['AH','和他比賽，一起打起精神'], ['ET','對照魚況，推敲新的釣點'], ['CH','坐在旁邊陪他聊聊天']]],
    ['花都舉辦慶典，你最想參加哪一場？', [
      ['EC','沿著燈海散步找隱藏攤位'], ['AH','上台替朋友伴舞'], ['AT','參加考驗反應的限時挑戰']]],
    ['旅程的最後一晚，你想和牠怎麼過？', [
      ['EH','探訪新朋友，交換旅途故事'], ['CT','靠窗喝茶，整理沿途筆記'], ['AC','追著晚風跑，再躺下看星星']]]
  ];

  function matchPets(answers) {
    const picks = prompts.map((q,i) => q[1][answers[i]][0]);
    // Two shared traits are worth four points, one shared trait is worth one.
    // Break ties by specific matches, then by preference in the later scenarios.
    return pets.map((pet, id) => {
      let points = 0, exact = 0, recent = 0;
      picks.forEach(pair => {
        const shared = Number(pair.includes(pet[2][0])) + Number(pair.includes(pet[2][1]));
        points += shared * shared;
        if (shared === 2) exact++;
        recent = 3 * recent + shared;
      });
      return {id,points,exact,recent};
    }).sort((a,b) => b.points - a.points || b.exact - a.exact || b.recent - a.recent || a.id - b.id)
      .slice(0,3).map(p=>p.id);
  }

  const quiz = $('#quiz-content');
  const test = $('#match');
  const answers = [];
  let step = 0;
  function showQuestion(initial = false) {
    const [heading, options] = prompts[step];
    test.scrollTop = 0;
    quiz.innerHTML = '<div class="progress"><span style="width:' + ((step+1)*100/prompts.length) + '%"></span></div>' +
      '<p tabindex="-1"><small>第 ' + (step+1) + ' 題　共 ' + prompts.length + ' 題</small>' + heading + '</p>' +
      options.map(([pair,text],i) => '<button class="answer" aria-pressed="' + (answers[step] === i) + '"><b>' +
        'ABC'[i] + '</b>' + text + '</button>').join('') +
      '<div class="quiz-back">' + (step ? '<button class="again">回上一題</button>' : '每題選一個最像你的答案') + '</div>';
    all('.answer',quiz).forEach((button,i) => button.onclick = () => {
      answers[step] = i;
      if (++step === prompts.length) showResults();
      else showQuestion();
    });
    if (step) $('.again',quiz).onclick = () => { step--; showQuestion(); };
    if (!initial) $('p',quiz).focus({preventScroll:true});
  }
  function showResults() {
    const matches = matchPets(answers);
    test.scrollTop = 0;
    quiz.innerHTML = '<p tabindex="-1">和你最合拍的三位夥伴<small>點選一隻，看看牠適合你的原因</small></p>' +
      '<div class="lineup" role="group" aria-label="依配對結果排序的三位旅伴">' +
      matches.map(i => '<button class="candidate"><img width="112" height="112" alt="" src="media/pet' +
        i + '.webp"><strong>' + pets[i][0] + '</strong><span>' + pets[i][1] + '</span></button>').join('') +
      '</div><div class="pet-info" aria-live="polite"></div>' +
      '<div class="quiz-back"><button class="again" data-revise>回上一題</button>' +
      '<button class="again" data-reset>重新測驗</button></div>';
    const buttons = all('.candidate',quiz);
    function preview(i) {
      const [name, skill, pair, reason, effect] = pets[matches[i]];
      buttons.forEach((button,n) => button.setAttribute('aria-pressed',String(i === n)));
      $('.pet-info',quiz).innerHTML = '<strong>' + traits[pair[0]] + ' · ' + traits[pair[1]] + '</strong>' +
        '<p>' + reason + '</p><p><b>' + skill + '</b>　' + effect + '</p>';
    }
    buttons.forEach((button,i) => button.onclick = () => preview(i));
    $('[data-revise]',quiz).onclick = () => { step = prompts.length - 1; showQuestion(); };
    $('[data-reset]',quiz).onclick = () => { answers.length = 0; step = 0; showQuestion(); };
    preview(0);
    $('p',quiz).focus({preventScroll:true});

  }
  $('#take-test').onclick = () => {
    answers.length = 0;
    step = 0;
    showQuestion(true);
    test.showModal();
    test.scrollTop = 0;
  };
  $('#close-test').onclick = () => test.close();
  test.onclick = e => { if (e.target === test) test.close(); };
  test.onclose = () => {
    answers.length = 0;
    step = 0;
    quiz.replaceChildren();
  };

  const viewer = $('#viewer'), player = $('#player'), shots = all('.shot img');
  let slide = -1;
  function openViewer(title) {
    $('#caption').textContent = title;
    $('#gallery-controls').hidden = slide < 0;
    if (!viewer.open) viewer.showModal();
  }
  function photo(i) {
    slide = wrap(i, shots);
    const img = shots[slide].cloneNode();
    img.loading = 'eager';
    player.replaceChildren(img);
    $('#shot-number').textContent = count(slide, shots);
    openViewer(img.alt);
  }
  shots.forEach((img,i) => img.parentNode.onclick = () => photo(i));
  $('[data-before]').onclick = () => photo(slide-1);
  $('[data-after]').onclick = () => photo(slide+1);
  viewer.addEventListener('keydown', e => {
    if (slide < 0) return;
    if (e.key === 'ArrowLeft') photo(slide-1);
    if (e.key === 'ArrowRight') photo(slide+1);
  });
  let start = null;
  player.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
  player.addEventListener('touchend', e => {
    if (!start || slide < 0 || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 45 && Math.abs(dy) < Math.abs(dx)) photo(slide - Math.sign(dx));
    start = null;
  });
  all('[data-film]').forEach(button => button.onclick = () => {
    slide = -1;
    const video = document.createElement('video');
    video.controls = video.playsInline = video.muted = true;
    video.src = 'media/travel.mp4';
    video.onerror = () => { $('#caption').textContent = '影片暫時無法播放，請先欣賞下方實機畫廊'; };
    player.replaceChildren(video);
    openViewer('旅人動作實錄 · 遊戲實拍／無聲');
    video.play().catch(() => {});
  });
  $('[data-close]').onclick = () => viewer.close();
  viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
  viewer.onclose = () => {
    const video = $('video', viewer);
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    player.replaceChildren();
  };
})();
