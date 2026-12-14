(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const nav = all('nav a');
  const sections = nav.map(link => $(link.hash));
  const header = $('header');
  const correction = $('.conclusion details');
  const correctionBody = correction.querySelector('.inside');
  let updateQueued = false, currentSection = -1;
  function updateLocation() {
    updateQueued = false;
    const threshold = header.offsetHeight + Math.min(150, innerHeight * .21);
    // Expanding the final note should not return the indicator to Results.
    const extra = correction.open ? correctionBody.offsetHeight : 0;
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - extra - 3;
    let index = 0;
    sections.forEach((section,i) => {
      if (section.getBoundingClientRect().top <= threshold) index = i;
    });
    if (bottom && scrollY > 0) index = sections.length - 1;
    if (index === currentSection) return;
    currentSection = index;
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
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const rotation = $('.rotation');
  let coverIndex = 0, detailIndex = 0;
  const wrap = i => (i + pictures.length) % pictures.length;

  // The zoom is also the slideshow clock. It can pause without an interval,
  // and the outgoing layer is kept only until the new photo has faded in.
  let zoom, outgoing, coverVisible = false, paused = false;
  function syncPlayback() {
    const enabled = motion.matches && !!mainImage.animate && 'IntersectionObserver' in window;
    rotation.hidden = !enabled;
    cover.querySelector('figcaption').setAttribute('aria-live',enabled && !paused ? 'off' : 'polite');
    if (!enabled) {
      zoom?.cancel();
      zoom = null;
      outgoing?.remove();
      outgoing = null;
      return;
    }
    if (paused || !coverVisible || document.hidden || viewer.open) {
      if (zoom?.playState === 'running') zoom.pause();
      return;
    }
    if (!mainImage.complete || !mainImage.naturalWidth) return;
    if (zoom) {
      if (zoom.playState === 'paused') zoom.play();
      else if (zoom.playState === 'finished') step(1);
      return;
    }
    zoom = mainImage.animate([{transform:'scale(1)'},{transform:'scale(1.075)'}],
      {duration:5000,easing:'linear',fill:'forwards'});
    // Use the instant the photo is ready even if the last frame ran long.
    zoom.startTime = performance.now();
    zoom.onfinish = event => { if (zoom === event.target) syncPlayback(); };
  }
  function changeCover(index) {
    outgoing?.remove();
    outgoing = null;
    if (motion.matches && mainImage.animate && mainImage.complete && mainImage.naturalWidth) {
      outgoing = mainImage.cloneNode();
      outgoing.removeAttribute('id');
      outgoing.setAttribute('aria-hidden','true');
      outgoing.className = 'outgoing';
      outgoing.style.transform = getComputedStyle(mainImage).transform;
      mainImage.after(outgoing);
    }
    zoom?.cancel();
    zoom = null;
    paintImage(mainImage,index,cover);
  }
  mainImage.addEventListener('load',() => {
    if (outgoing) {
      const previous = outgoing;
      const fade = previous.animate([{opacity:1},{opacity:0}],{duration:580,easing:'ease-in-out',fill:'forwards'});
      fade.onfinish = () => {
        previous.remove();
        if (previous === outgoing) outgoing = null;
      };
    }
    syncPlayback();
  });
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(([entry]) => {
      coverVisible = entry.isIntersecting && entry.intersectionRatio >= .12;
      syncPlayback();
    },{rootMargin:'-54px 0px 0px',threshold:.12});
    visibility.observe(cover);
  }
  rotation.addEventListener('click',() => {
    paused = !paused;
    rotation.classList.toggle('paused',paused);
    rotation.setAttribute('aria-label',paused ? '사진 자동 넘김 재개' : '사진 자동 넘김 일시 정지');
    syncPlayback();
  });
  document.addEventListener('visibilitychange',syncPlayback);
  motion.addEventListener('change',syncPlayback);
  viewer.addEventListener('close',syncPlayback);
  function paintImage(img, index, scope) {
    const [name, caption, position] = pictures[index];
    const src = 'assets/' + name + '.webp';
    img.classList.remove('new-image');
    img.alt = caption;
    img.style.setProperty('--y',position+'%');
    if (scope === viewer) img.onload = () => img.classList.add('new-image');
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
    syncPlayback();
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
      changeCover(coverIndex);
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
  let stagePending = false, readingQueued = false;
  function requestStage() {
    if (!layout.matches || stagePending) return;
    stagePending = true;
    requestReading();
  }
  addEventListener('scroll',requestStage,{passive:true});
  addEventListener('resize',requestStage);
  addEventListener('pageshow',requestStage);
  const compact = matchMedia('(max-width: 849px)');
  const counts = new Map();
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
    const shared = '.part > h2,.part-title,.steps .thumb,.steps h3,.conclusion details';
    const fragments = all(shared + (mobile
      ? ',.byline,h1,.hero-media,.comparison tr,.folds details'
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
      scheduleCounts();
      requestReading();
    }, {rootMargin:mobile ? '0px 0px -68px 0px' : '0px 0px -6% 0px'});
    // Re-arm only after an item has left the bottom of the screen completely.
    // Reading back up never hides visible content.
    if (mobile) {
      resetBelow = new IntersectionObserver(entries => {
        for (const {target,isIntersecting,boundingClientRect} of entries) {
          if (isIntersecting || boundingClientRect.top < innerHeight) continue;
          // A quick return scroll can re-trigger the entrance while counting.
          if (counts.get(target)?.frame != null) finishCount(target);
          target.classList.add('awaiting');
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
  const integer = new Intl.NumberFormat('ko-KR',{maximumFractionDigits:0});
  const decimal = new Intl.NumberFormat('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1});

  // Keep the original text in the layout and accessibility tree. Only the
  // temporary, non-selectable digits change during the animation.
  function counter(element) {
    const text = element.textContent.trim();
    const end = Number(text.replaceAll(',',''));
    const places = text.split('.')[1]?.length || 0;
    const box = document.createElement('span');
    const original = document.createElement('span');
    const digits = document.createElement('span');
    box.className = 'counter';
    original.textContent = text;
    digits.setAttribute('aria-hidden','true');
    box.append(original,digits);
    element.replaceChildren(box);
    return progress => {
      if (progress === 1) {
        element.textContent = text;
        return;
      }
      const value = end * progress;
      const next = text.includes(',') ? (places ? decimal : integer).format(value) : value.toFixed(places);
      if (digits.dataset.value !== next) digits.dataset.value = next;
    };
  }

  const inView = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      const count = counts.get(entry.target);
      if (count) count.visible = entry.isIntersecting && entry.intersectionRatio >= .12;
    }
    scheduleCounts();
  }, {threshold:.12});

  // Use the actual end of each reveal, including its stagger, instead of
  // guessing a delay. Concurrent counters use the same animation-frame clock.
  function scheduleCounts() {
    for (const [target,count] of counts) {
      if (!count.visible || count.frame != null || target.closest('.awaiting,details[data-fold]')) continue;
      if (target.closest('.metrics') && $('.intro p.waiting-ink,.intro p .ink')) continue;
      inView.unobserve(target);
      const section = target.closest('.hero, .comparison, #samples');
      let start;
      function tick(now) {
        if (counts.get(target) !== count) return;
        if (start == null) {
          const entering = section.getAnimations?.({subtree:true}).filter(a =>
            a.playState === 'running' && (a.animationName === 'enter' ||
              a.effect?.target?.matches('.reveal,.metrics')));
          if (entering?.length) {
            Promise.allSettled(entering.map(a => a.finished)).then(() => {
              if (counts.get(target) === count) count.frame = requestAnimationFrame(tick);
            });
            return;
          }
          start = now + count.delay;
        }
        const t = Math.max(0,(now-start)/count.duration);
        if (t >= 1) return finishCount(target);
        // Cubic ease-out: the rate is 3(1-t)², reaching zero at the final value.
        if (t > 0) count.draw(1 - (1-t)**3);
        count.frame = requestAnimationFrame(tick);
      }
      count.frame = requestAnimationFrame(tick);
    }
  }
  function finishCount(target) {
    const count = counts.get(target);
    if (!count) return;
    inView.unobserve(target);
    cancelAnimationFrame(count.frame);
    count.draw(1);
    counts.delete(target);
  }
  function startCount(target, draw, duration, delay = 0) {
    if (!motion.matches || !inView) return draw(1);
    draw(0);
    counts.set(target,{draw,duration,delay});
    inView.observe(target);
  }
  function finishAllCounts() {
    for (const target of counts.keys()) finishCount(target);
  }
  motion.addEventListener('change',finishAllCounts);
  addEventListener('beforeprint',finishAllCounts);

  all('.metrics > div').forEach((item,i) => {
    startCount(item,counter(item.querySelector('dd > span')),1650,i*145);
  });
  all('.comparison tbody tr').forEach((row,i) => {
    const bar = row.querySelector('.bar');
    const numbers = [...row.cells].slice(1).map(cell => counter(cell.querySelector('.bar') || cell));
    startCount(row, progress => {
      numbers.forEach(draw => draw(progress));
      if (progress === 1) bar.style.removeProperty('--progress');
      else bar.style.setProperty('--progress',progress);
    },1550,i*105);
  });

  const selectors = all('[data-model]');
  const samples = $('#samples'), raw = $('.raw'), plot = $('.plot');
  let selected = 0;
  function showModel(index) {
    finishCount(raw);
    finishCount(plot);
    selected = index;
    const model = models[index], delta = gap(model);
    selectors.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
    $('.raw caption').textContent = model.title+'의 로드셀 출력';
    $('#raw-rows').innerHTML = delta.map((v,i) => '<tr><th scope="row">'+(i+1)+'회</th><td>'+
      integer.format(model.off[i])+'</td><td>'+integer.format(model.on[i])+'</td><td>'+v+'</td></tr>').join('');
    $('#raw-average').innerHTML = '<tr><th scope="row">평균</th>'+[model.off,model.on,delta].map(values =>
      '<td>'+decimal.format(mean(values))+'</td>').join('')+'</tr>';
    $('#mean').textContent = decimal.format(mean(delta));
    // Keep the same scale for all three models.
    const x=i=>70+i*78, y=v=>181-v*0.46;
    const grid=[0,100,200,300].map(tick =>
      '<path d="M39 '+y(tick)+'H411" stroke="var(--thin)"/><text x="29" y="'+(y(tick)+4)+'" text-anchor="end">'+tick+'</text>');
    const bars=delta.map((value,i) =>
      '<rect x="'+(x(i)-14)+'" y="'+y(value)+'" width="28" height="'+(181-y(value))+'" rx="3" fill="var(--plot)"/>');
    const labels=delta.map((value,i) =>
      '<text class="value" x="'+x(i)+'" y="'+(y(value)-8)+'" text-anchor="middle" font-weight="620" fill="var(--ink)" stroke="var(--paper)" stroke-width="4" paint-order="stroke">'+value+'</text>'+
      '<text x="'+x(i)+'" y="204" text-anchor="middle">'+(i+1)+'회</text>');
    $('#plot').innerHTML = grid.join('') + bars.join('')+
      '<path class="average" d="M39 '+y(mean(delta))+'H411" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="5 4"/>'+
      labels.join('');
    $('#plot').setAttribute('aria-label',model.title+' 회차별 출력 차이 '+delta.join(', ')+'. 평균 '+mean(delta));
    if (!samples.open) return;

    // On phones the plot sits below the table. Start each when it is visible.
    const cells = all('.raw td').map(counter);
    startCount(raw, progress => cells.forEach(draw => draw(progress)),1600);
    const rects = all('#plot rect'), values = all('#plot .value');
    const line = $('#plot .average'), average = mean(delta), drawMean = counter($('#mean'));
    startCount(plot, progress => {
      drawMean(progress);
      line.setAttribute('d','M39 '+y(average*progress)+'H411');
      delta.forEach((value,i) => {
        const current = value*progress, top = y(current);
        rects[i].setAttribute('y',top);
        rects[i].setAttribute('height',y(0)-top);
        values[i].setAttribute('y',top-8);
        values[i].textContent = Math.round(current);
      });
    },1600);
  }
  selectors.forEach((b,i)=>b.addEventListener('click',()=>showModel(i)));
  samples.addEventListener('toggle',() => {
    if (samples.open) showModel(selected);
    else {
      finishCount(raw);
      finishCount(plot);
    }
  });
  showModel(0);

  // Reveal the existing text in reading order. Keeping the full lines in
  // the layout prevents the equations and the rest of the page from moving.
  const calculation = $('#calculation');
  let activeWriter;
  function createWriter(container, blocks, tail = []) {
    const parts = [...blocks,...tail];
    let inkFrame, inkObserver;
    const originalNodes = new Map();
    function restoreText() {
      for (const [wrapper,node] of originalNodes) wrapper.replaceWith(node);
      originalNodes.clear();
    }
    function stopWriting() {
      cancelAnimationFrame(inkFrame);
      inkObserver?.disconnect();
      inkObserver = null;
      restoreText();
      if (activeWriter === stopWriting) activeWriter = null;
      for (const part of parts) part.classList.remove('waiting-ink');
      requestReading();
    }
    function writeBlock(index) {
      const block = blocks[index];
      if (!block) return stopWriting();
      // A phone may only have room for one step. Wait until it is in view.
      inkObserver = new IntersectionObserver(([entry],observer) => {
        if (observer !== inkObserver) return;
        if (entry.target !== block || !block.classList.contains('waiting-ink')) return;
        if (!entry.isIntersecting && entry.boundingClientRect.bottom > 0) return;
        inkObserver.disconnect();
        block.classList.remove('waiting-ink');
        if (!entry.isIntersecting) return writeBlock(index+1);
        const glyphs = [];
        const walker = document.createTreeWalker(block,NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
        let delay = 0;
        for (const node of nodes) {
          const wrapper = document.createElement('span');
          originalNodes.set(wrapper,node);
          const heading = node.parentElement.matches('h3');
          if (node.previousSibling?.nodeName === 'BR') delay += 62;
          for (const char of node.data) {
            if (!char.trim()) { wrapper.append(char); delay += 5; continue; }
            const letter = document.createElement('span');
            letter.className = 'ink unwritten';
            letter.textContent = char;
            wrapper.append(letter);
            glyphs.push({letter,delay});
            delay += heading ? 32 : /[0-9]/.test(char) ? 13 : 17;
          }
          if (heading || node.data.endsWith('다.')) delay += 85;
          node.replaceWith(wrapper);
        }
        let next = 0, cursor;
        const start = performance.now();
        function draw(now) {
          const elapsed = now-start;
          if (next < glyphs.length && glyphs[next].delay <= elapsed) {
            cursor?.classList.remove('pen');
            while (next < glyphs.length && glyphs[next].delay <= elapsed) {
              cursor = glyphs[next++].letter;
              cursor.classList.remove('unwritten');
            }
            cursor.classList.add('pen');
          }
          if (elapsed < delay+110) inkFrame = requestAnimationFrame(draw);
          else { restoreText(); writeBlock(index+1); }
        }
        inkFrame = requestAnimationFrame(draw);
      });
      inkObserver.observe(block);
    }

    container.addEventListener('focusin',stopWriting);
    // Swiping across the copy must not skip its animation on a phone.
    container.addEventListener('pointerdown',event => {
      if (event.pointerType !== 'touch') stopWriting();
    });
    container.addEventListener('click',stopWriting);
    motion.addEventListener('change',stopWriting);
    addEventListener('beforeprint',stopWriting);
    return {
      prepare() {
        stopWriting();
        if (!motion.matches || !('IntersectionObserver' in window)) return;
        for (const part of parts) part.classList.add('waiting-ink');
      },
      start() {
        if (!blocks[0].classList.contains('waiting-ink') || activeWriter === stopWriting) return;
        activeWriter?.();
        activeWriter = stopWriting;
        writeBlock(0);
      },
      get active() { return activeWriter === stopWriting; },
      get pending() { return blocks[0].classList.contains('waiting-ink'); },
      finish:stopWriting
    };
  }
  const equations = createWriter(calculation.querySelector('.inside'),
    all('#calculation .math > div'),[$('#calculation .note')]);
  calculation.addEventListener('toggle',() => { if (!calculation.open) equations.finish(); });

  // A single cursor follows the reader. The active photo and heading settle
  // first, and a skipped step is completed without queuing its animation.
  function passage(region, paragraph, step = -1) {
    return {region,paragraph,step,writer:createWriter(paragraph,[paragraph])};
  }
  const hero = $('.hero');
  const passages = [
    passage(hero,$('.intro p')),
    ...steps.map((li,i) => passage(li,li.querySelector('p'),i)),
    ...all('.conclusion > div > p').map(p => passage($('.conclusion'),p))
  ];
  // Only arm the extra paragraphs when their disclosure opens. Each has its
  // own viewport check, including when the last paragraph is below the fold.
  const notes = all('.conclusion .inside p').map(p => passage(correction,p));
  const readingOrder = [...passages,...notes];
  const citations = new Map([[calculation,$('#calculation .note a')],[correction,$('.conclusion .source')]]);
  motion.addEventListener('change',() => {
    for (const link of citations.values()) link.classList.remove('waiting-source');
  });
  const watchedAnimations = new WeakSet();
  let navigationTimer;
  // Skip paragraphs that only flash past during smooth anchor navigation.
  function waitForDestination() {
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => {
      navigationTimer = null;
      requestReading();
    },120);
  }
  function requestReading() {
    if (readingQueued) return;
    readingQueued = true;
    requestAnimationFrame(readVisiblePassage);
  }
  function readVisiblePassage() {
    readingQueued = false;
    // A paragraph can finish on the same frame as a scroll. Pick the current
    // photo first, even when the previous writer had already queued this frame.
    if (stagePending) syncStage();
    scheduleCounts();
    if (!motion.matches || !inView || document.hidden) return;
    const top = header.offsetHeight;
    // A short screen may end before the citation. Start fading only after
    // both the last paragraph and the link itself have come into view.
    for (const [panel,link] of citations) {
      if (!link.classList.contains('waiting-source') || !panel.open || panel.dataset.fold) continue;
      const rect = link.getBoundingClientRect();
      if (rect.top >= innerHeight - 8 || rect.bottom <= top + 8) continue;
      if (panel.querySelector('.ink') || [...panel.querySelectorAll('.waiting-ink')].some(el => el.getBoundingClientRect().bottom > top)) continue;
      link.classList.remove('waiting-source');
    }
    if (equations.active) {
      const rect = calculation.getBoundingClientRect();
      if (rect.bottom <= top || rect.top >= innerHeight) equations.finish();
    }
    for (const {region,paragraph,step,writer} of readingOrder) {
      // Only play once per visit. Jumping past a section via a navigation
      // link must not consume its first appearance.
      if (!writer.pending && !writer.active) continue;
      if (region === correction && (!correction.open || correction.dataset.fold)) continue;
      const rect = paragraph.getBoundingClientRect();
      const pinned = layout.matches && step >= 0;
      if (rect.top >= innerHeight || rect.bottom <= top || (pinned && step !== currentStep)) {
        if (writer.active) writer.finish();
        continue;
      }
      if (navigationTimer || activeWriter || !writer.pending || calculation.dataset.fold || correction.dataset.fold) continue;
      if (Math.min(innerHeight,rect.bottom) - Math.max(top,rect.top) < Math.min(70,rect.height*.35)) continue;
      const surfaces = pinned ? [region,stage] : [region];
      if (surfaces.some(el => el.matches('.awaiting') || el.querySelector('h1.awaiting,h2.awaiting,h3.awaiting'))) continue;
      // Wait for existing effects without continuously polling the layout.
      const entering = surfaces.flatMap(el => el.getAnimations?.({subtree:true}) || [])
        .filter(a => a.playState === 'running' && (a.animationName === 'enter' ||
          a.effect?.target?.matches('.reveal,.steps li,.stage-photo img')));
      if (!entering.length) writer.start();
      for (const animation of entering) {
        if (watchedAnimations.has(animation)) continue;
        watchedAnimations.add(animation);
        animation.finished.then(requestReading,requestReading);
      }
    }
  }
  passages.forEach(({writer}) => writer.prepare());
  if (location.hash) waitForDestination();
  all('a[href^="#"]').forEach(link => link.addEventListener('click',waitForDestination));
  addEventListener('hashchange',waitForDestination);
  addEventListener('scroll',() => {
    if (navigationTimer) waitForDestination();
    requestReading();
  },{passive:true});
  addEventListener('resize',requestReading);
  addEventListener('pageshow',requestReading);
  document.addEventListener('visibilitychange',requestReading);
  document.fonts.ready.then(requestReading);

  // Keep the native summary controls. When reversed mid-animation, start
  // from the currently displayed height instead of snapping to either end.
  all('details').forEach(panel => {
    const summary = panel.querySelector('summary'), body = panel.querySelector('.inside');
    let slide, fade;
    function settle() {
      if (!slide) return;
      panel.open = panel.dataset.fold === 'opening';
      slide.cancel();
      fade.cancel();
      slide = fade = null;
      delete panel.dataset.fold;
      body.inert = false;
      if (panel === calculation && panel.open) equations.start();
      requestReading();
      queueUpdate();
      scheduleCounts();
    }
    summary.addEventListener('click',event => {
      if (!motion.matches || !panel.animate || event.defaultPrevented) return;
      event.preventDefault();
      const opening = !panel.open || panel.dataset.fold === 'closing';
      const from = panel.getBoundingClientRect().height;
      const alpha = panel.open ? getComputedStyle(body).opacity : 0;
      slide?.cancel();
      fade?.cancel();
      if (opening && inView) citations.get(panel)?.classList.add('waiting-source');
      if (panel === calculation && opening && !panel.open) equations.prepare();
      if (panel === calculation && opening && !equations.active) activeWriter?.();
      if (panel === correction) {
        if (opening) activeWriter?.();
        for (const {writer} of notes) {
          if (opening) writer.prepare();
          else writer.finish();
        }
      }
      panel.dataset.fold = opening ? 'opening' : 'closing';
      panel.open = true;
      body.inert = !opening;
      if (panel === samples && !opening) {
        finishCount(raw);
        finishCount(plot);
      }
      const full = panel.getBoundingClientRect().height;
      const height = body.getBoundingClientRect().height;
      const to = opening ? full : full-height;
      const fraction = Math.min(1,Math.abs(to-from)/Math.max(height,1));
      const duration = Math.max(110,(opening ? 490 : 350)*Math.sqrt(fraction));
      const options = {duration, easing:'cubic-bezier(.25,.78,.3,1)', fill:'both'};
      slide = panel.animate([{height:from+'px'},{height:to+'px'}],options);
      fade = body.animate([{opacity:alpha},{opacity:opening ? 1 : 0}],options);
      slide.onfinish = e => { if (e.target === slide) settle(); };
    });
    motion.addEventListener('change',settle);
    addEventListener('beforeprint',settle);
  });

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
})();
