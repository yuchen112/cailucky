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
