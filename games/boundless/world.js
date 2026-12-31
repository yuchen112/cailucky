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

  // The two choices select the same ordered trio as the in-game adoption desk.
  const pets = [
    ['柴犬','焰尾迴旋'], ['波士頓梗','短程衝鋒'], ['迷你安哥拉兔','棉絮甘露'],
    ['紅貴賓犬','旋舞鼓舞'], ['雪納瑞','鐵鬚碎甲'], ['英國藍貓','月藍屏障'],
    ['奶油博美犬','燈火絨球'], ['米格魯犬','循跡猛撲'], ['紅白琉金','漩流纏身'], ['美式短毛貓','銀紋追獵']
  ];
  const matches = [[0,7,1],[3,5,0],[7,3,9],[6,0,3],[2,5,3],[5,9,2],[4,1,9],[8,2,5],[9,8,4]];
  const prompts = [
    ['晴天的午後，想和牠去哪裡？', ['跑上山丘，看看遠方','在花園曬太陽','沿著溪流找寶藏']],
    ['遇到一條陌生的小徑，你會怎麼做？', ['跟著牠一起衝出去','先陪牠觀察四周','試試看另一條路']]
  ];
  const quiz = $('#quiz-content');
  const answers = [];
  function question(initial = false) {
    const step = answers.length;
    if (step < 2) {
      const [heading, options] = prompts[step];
      quiz.innerHTML = '<p tabindex="-1"><small>0' + (step+1) + ' / 02</small>' + heading + '</p>' +
        options.map((item,i) => '<button class="answer"><b>' + 'ABC'[i] + '</b>' + item + '</button>').join('') +
        (step ? '<button class="again">回上一題</button>' : '');
      all('.answer', quiz).forEach((button,i) => button.onclick = () => { answers.push(i); question(); });
      if (step) $('.again', quiz).onclick = () => { answers.pop(); question(); };
    } else {
      quiz.innerHTML = '<p tabindex="-1">這三位小夥伴想認識你！</p><div class="lineup">' +
        matches[answers[0]*3 + answers[1]].map(i =>
          '<div><img width="138" height="138" alt="" src="media/pet' + i + '.webp"><strong>' +
          pets[i][0] + '</strong><span>' + pets[i][1] + '</span></div>').join('') +
        '</div><button class="again">再測一次</button>';
      $('.again', quiz).onclick = () => { answers.length = 0; question(); };
    }
    if (!initial) $('p',quiz).focus({preventScroll:true});
  }
  question(true);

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
