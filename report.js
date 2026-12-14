(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const nav = all('nav a');
  const sections = nav.map(link => $(link.hash));
  const header = $('header');
  let updateQueued = false;
  function updateLocation() {
    updateQueued = false;
    const threshold = header.offsetHeight + Math.min(150, innerHeight * .21);
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    let index = 0;
    sections.forEach((section,i) => {
      if (section.getBoundingClientRect().top <= threshold) index = i;
    });
    if (bottom && scrollY > 0) index = sections.length - 1;
    nav.forEach((link,i) => {
      if (i === index) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function queueUpdate() {
    if (updateQueued) return;
    updateQueued = true;
    requestAnimationFrame(updateLocation);
  }
  addEventListener('scroll', queueUpdate, {passive:true});
  addEventListener('resize', queueUpdate);
  all('details').forEach(item => item.addEventListener('toggle',queueUpdate));
  updateLocation();

  // The cover and the enlarged viewer share photos, but keep independent positions.
  const pictures = [
    ['model', '풍동 안에 고정한 무인기 축소 모형', 46],
    ['tunnel', '우드락으로 제작한 간이 풍동', 54],
    ['fan', '풍동 끝에 설치한 공업용 환풍팬', 35],
    ['wing', '우드락을 잘라 만든 무인기 날개', 45],
    ['body', '동체와 V자 꼬리날개', 51],
    ['cubes', '한 변이 2 cm, 3 cm인 정육면체', 52],
    ['sensor', '휨형 로드셀과 HX711 증폭기', 53],
    ['board', '신호를 읽는 Arduino UNO Q', 52],
    ['mount', '모형과 지지대의 설치 위치', 35]
  ];
  const viewer = $('#viewer'), video = $('video'), detailImage = $('#detail-image');
  const cover = $('.hero-media'), detailTitle = $('#viewer-title'), mainImage = $('#main-image');
  let coverIndex = 0, detailIndex = 0;
  const wrap = i => (i + pictures.length) % pictures.length;
  function paintImage(img, index, scope) {
    const [name, caption, position] = pictures[index];
    const src = 'assets/' + name + '.webp';
    img.classList.remove('new-image');
    img.alt = caption;
    img.style.setProperty('--y',position+'%');
    img.onload = () => img.classList.add('new-image');
    img.src = src;
    scope.querySelector('.count b').textContent = String(index+1).padStart(2,'0');
    if (scope === viewer) detailTitle.textContent = caption;
    else {
      cover.querySelector('figcaption').textContent = (index+1)+' / '+pictures.length+'. '+caption;
      $('.photo-open').setAttribute('aria-label',caption+' 확대');
    }
  }
  function openViewer(index) {
    const film = index === 'film';
    $('.viewer-stage').classList.toggle('playing',film);
    viewer.querySelector('.pager').hidden = film;
    detailImage.hidden = film;
    video.hidden = !film;
    if (film) detailTitle.textContent = '무인기 축소 모형 풍동 실험';
    else {
      detailIndex = index;
      paintImage(detailImage, detailIndex, viewer);
    }
    viewer.showModal();
    if (film) {
      video.currentTime = 0;
      video.play().catch(() => { /* The native play control remains available. */ });
    }
  }
  function step(amount) {
    if (viewer.open) {
      if (!video.hidden) return;
      detailIndex = wrap(detailIndex+amount);
      paintImage(detailImage, detailIndex, viewer);
    } else {
      coverIndex = wrap(coverIndex+amount);
      paintImage(mainImage, coverIndex, cover);
    }
  }
  all('[data-step]').forEach(button => button.addEventListener('click', () => step(+button.dataset.step)));
  all('[data-image]').forEach(button => button.addEventListener('click', () => openViewer(+button.dataset.image)));
  all('.photo-open,.expand').forEach(button => button.addEventListener('click',()=>openViewer(coverIndex)));
  $('.play').addEventListener('click', () => openViewer('film'));
  $('.dismiss').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => {
    if (e.target === viewer || e.target.classList.contains('viewer-stage')) viewer.close();
  });
  viewer.addEventListener('close', () => video.pause());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (!viewer.open && !cover.contains(document.activeElement))) return;
    if (viewer.open && !video.hidden) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  for (const target of [$('.photo-open'),detailImage]) {
    let start;
    target.addEventListener('touchstart',e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    },{passive:true});
    target.addEventListener('touchend',e => {
      if (!start || e.touches.length) return;
      const dx=e.changedTouches[0].clientX-start.clientX, dy=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if (Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy)*1.5) {
        if (e.cancelable) e.preventDefault();
        step(dx<0 ? 1 : -1);
      }
    },{passive:false});
  }

  // Desktop pins the current photo next to its step. The same four photos
  // stay inline on smaller screens, in print, and with reduced motion.
  const stage = $('.stage'), stagePhoto = $('.stage-photo');
  const steps = all('.steps li'), ticks = all('.ticks span');
  const layout = matchMedia('(min-width: 850px) and (min-height: 590px) and (prefers-reduced-motion: no-preference)');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const frames = steps.map((item,i) => {
    const image = item.querySelector('img').cloneNode();
    image.alt = '';
    image.setAttribute('aria-hidden','true');
    stagePhoto.append(image);
    return image;
  });
  let currentStep = -1;
  function showStep(i) {
    if (i === currentStep) return;
    currentStep = i;
    steps.forEach((step,j) => {
      for (const el of [step,frames[j],ticks[j]]) el.classList.toggle('current', i===j);
    });
    stagePhoto.setAttribute('aria-label',steps[i].querySelector('button').getAttribute('aria-label'));
  }
  function showStage() { openViewer(+steps[currentStep].querySelector('button').dataset.image); }
  stagePhoto.addEventListener('click',showStage);
  $('.stage-zoom').addEventListener('click',showStage);
  function syncStage() {
    stagePending = false;
    if (!layout.matches) return;
    const bounds = stage.getBoundingClientRect();
    if (bounds.top > innerHeight) return showStep(0);
    if (bounds.bottom < 0) return showStep(steps.length-1);
    const center = (bounds.top+bounds.bottom)/2;
    const distance = steps.map(el => {
      const r = el.getBoundingClientRect();
      return Math.abs((r.top+r.bottom)/2-center);
    });
    showStep(distance.indexOf(Math.min(...distance)));
  }
  let stagePending = false;
  function requestStage() {
    if (!layout.matches || stagePending) return;
    stagePending = true;
    requestAnimationFrame(syncStage);
  }
  addEventListener('scroll',requestStage,{passive:true});
  addEventListener('resize',requestStage);
  addEventListener('pageshow',requestStage);
  const compact = matchMedia('(max-width: 849px)');
  let reveals, resetBelow;
  function layoutStory() {
    reveals?.disconnect();
    resetBelow?.disconnect();
    const sequence = $('.sequence');
    sequence.classList.toggle('pinned',layout.matches);
    showStep(0);
    requestStage();
    all('.reveal').forEach(el => {
      el.classList.remove('reveal','awaiting');
      el.style.removeProperty('--wait');
    });
    if (!motion.matches || !('IntersectionObserver' in window)) return;
    const mobile = compact.matches;
    const shared = '.part > h2,.part-title,.steps .thumb,.steps h3,.steps p,.conclusion > div > p,.conclusion details';
    const fragments = all(shared + (mobile
      ? ',.byline,h1,.intro p,.metrics > div,.hero-media,.comparison tr,.folds details'
      : ',.stage,.comparison,.folds'));
    // A fast swipe can bring several items into view on the same frame.
    // Keep their reading order and limit how long the last one has to wait.
    let nextStart = 0;
    reveals = new IntersectionObserver(entries => {
      const now = performance.now();
      for (const {isIntersecting,target} of entries) {
        if (!isIntersecting || !target.classList.contains('awaiting')) continue;
        if (mobile) {
          const delay = Math.min(420,Math.max(0,nextStart-now));
          target.style.setProperty('--wait',delay+'ms');
          nextStart = now + delay + 95;
        } else reveals.unobserve(target);
        target.classList.remove('awaiting');
      }
    }, {rootMargin:mobile ? '0px 0px -68px 0px' : '0px 0px -6% 0px'});
    // Re-arm only after an item has left the bottom of the screen completely.
    // Reading back up never hides visible content.
    if (mobile) {
      resetBelow = new IntersectionObserver(entries => {
        for (const {target,isIntersecting,boundingClientRect} of entries) {
          if (!isIntersecting && boundingClientRect.top >= innerHeight) target.classList.add('awaiting');
        }
      });
    }
    for (const el of fragments) {
      const rect = el.getBoundingClientRect();
      if (!rect.height || (mobile ? rect.bottom < 0 : rect.top < innerHeight*.9)) continue;
      el.classList.add('reveal','awaiting');
      reveals.observe(el);
      if (mobile) resetBelow.observe(el);
    }
  }
  layoutStory();
  layout.addEventListener('change',layoutStory);
  compact.addEventListener('change',layoutStory);
  motion.addEventListener('change',layoutStory);
  document.fonts.ready.then(requestStage);

  // 풍동실험 데이터 분석.xlsx / Sheet1. Rows 3, 11 and 18 retain all 40 sensor readings.
  const calibration = [
    [0, [418457,426833,421041,428904,430284]],
    [100, [460565,456836,455260,454624,452788]]
  ];
  const models = [
    {title:'무인기 1/8 모형',area:995.62,off:[410298,410337,410359,410349,410318],on:[410429,410371,410536,410362,410470]},
    {title:'3 cm 정육면체',area:900,off:[412397,412445,412469,412508,412522],on:[412501,412604,412598,412642,412663]},
    {title:'2 cm 정육면체',area:400,off:[412979,413101,412995,413009,413177],on:[413304,413248,413226,413275,413264]}
  ];
  const mean = values => values.reduce((a,b)=>a+b,0)/values.length;
  const gap = model => model.on.map((reading,i) => reading - model.off[i]);
  const integer = new Intl.NumberFormat('ko-KR');
  const decimal = new Intl.NumberFormat('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1});
  const selectors = all('[data-model]');
  function showModel(index) {
    const model = models[index], delta = gap(model);
    selectors.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
    $('.raw caption').textContent = model.title+'의 로드셀 출력';
    $('#raw-rows').innerHTML = delta.map((v,i) => '<tr><th scope="row">'+(i+1)+'회</th><td>'+
      integer.format(model.off[i])+'</td><td>'+integer.format(model.on[i])+'</td><td>'+v+'</td></tr>').join('');
    $('#raw-average').innerHTML = '<tr><th scope="row">평균</th>'+[model.off,model.on,delta].map(values =>
      '<td>'+decimal.format(mean(values))+'</td>').join('')+'</tr>';
    $('#mean').textContent = decimal.format(mean(delta));
    // A shared 0–350 scale keeps the scatter comparable when changing models.
    const x=i=>70+i*78, y=v=>181-v*0.46;
    const grid=[0,100,200,300].map(tick =>
      '<path d="M39 '+y(tick)+'H411" stroke="var(--thin)"/><text x="29" y="'+(y(tick)+4)+'" text-anchor="end">'+tick+'</text>');
    const bars=delta.map((value,i) =>
      '<rect x="'+(x(i)-14)+'" y="'+y(value)+'" width="28" height="'+(181-y(value))+'" rx="3" fill="var(--plot)"/>');
    const labels=delta.map((value,i) =>
      '<text x="'+x(i)+'" y="'+(y(value)-8)+'" text-anchor="middle" font-weight="620" fill="var(--ink)" stroke="var(--paper)" stroke-width="4" paint-order="stroke">'+value+'</text>'+
      '<text x="'+x(i)+'" y="204" text-anchor="middle">'+(i+1)+'회</text>');
    $('#plot').innerHTML = grid.join('') + bars.join('')+
      '<path d="M39 '+y(mean(delta))+'H411" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="5 4"/>'+
      labels.join('');
    $('#plot').setAttribute('aria-label',model.title+' 회차별 출력 차이 '+delta.join(', ')+'. 평균 '+mean(delta));
  }
  selectors.forEach((b,i)=>b.addEventListener('click',()=>showModel(i)));
  showModel(0);
  $('#export').addEventListener('click', () => {
    const rows = [['측정 대상','기준 하중(g)','정면 투영 면적(mm²)','회차','풍속(m/s)','로드셀 출력']];
    calibration.forEach(([grams,values]) => values.forEach((v,i) => rows.push(['로드셀 보정',grams,'',i+1,'',v])));
    models.forEach(m => {
      for (const [speed,values] of [[0,m.off],[1.4,m.on]]) {
        values.forEach((value,i) => rows.push([m.title,'',m.area,i+1,speed,value]));
      }
    });
    const file = new Blob(['\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = '풍동실험_측정값.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  if ('IntersectionObserver' in window) {
    const once = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('seen');
        once.unobserve(entry.target);
      }
    }, {threshold:.22});
    once.observe($('.comparison'));
  }
})();
