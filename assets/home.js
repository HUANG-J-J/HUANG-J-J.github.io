const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const isEn = () => document.documentElement.lang === 'en';

/* ================= 字符解码：先乱码，再逐字落定 ================= */
const scramble = (() => {
  let cjk = null;
  const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const running = new WeakMap();
  function pool() {
    if (!cjk) cjk = [...new Set(document.body.textContent.match(/[一-鿿]/g) || ['一'])];
    return cjk;
  }
  return function (el, total = 900) {
    if (reduce || !el) return;
    const nodes = [];
    const walk = n => n.childNodes.forEach(c => c.nodeType === 3 ? nodes.push(c) : walk(c));
    walk(el);
    const finals = nodes.map(n => (n.__final ??= n.nodeValue));
    const len = finals.reduce((a, s) => a + s.length, 0) || 1;
    const step = Math.min(55, (total - 250) / len);
    const t0 = performance.now();
    const id = {};
    running.set(el, id);
    const P = pool();
    // 保底：无论动画帧有没有跑完，到点一定落回原文
    setTimeout(() => {
      if (running.get(el) !== id) return;
      running.delete(el);
      nodes.forEach((n, j) => { n.nodeValue = finals[j]; });
    }, total + 300);
    (function frame(now) {
      if (running.get(el) !== id) return;
      let k = 0, done = true;
      nodes.forEach((n, j) => {
        let out = '';
        for (const ch of finals[j]) {
          const settle = 250 + k * step;
          k++;
          if (now - t0 >= settle || !/[一-鿿A-Za-z]/.test(ch)) { out += ch; continue; }
          done = false;
          out += /[A-Za-z]/.test(ch) ? latin[(Math.random() * latin.length) | 0] : P[(Math.random() * P.length) | 0];
        }
        n.nodeValue = out;
      });
      if (!done) requestAnimationFrame(frame);
    })(t0);
  };
})();
const heroLine = () => document.querySelector(isEn() ? '.state .en-only' : '.state .zh-only');

/* ================= 中英切换：默认中文，选择记在本机 ================= */
(function () {
  const root = document.documentElement;
  const btns = [...document.querySelectorAll('.lang button')];
  function set(l, save) {
    root.lang = l === 'en' ? 'en' : 'zh-CN';
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    if (save) { try { localStorage.setItem('lang', l); } catch (e) {} }
    window.dispatchEvent(new Event('langchange'));
  }
  btns.forEach(b => b.addEventListener('click', () => { set(b.dataset.l, true); scramble(heroLine(), 800); }));
  set(root.lang === 'en' ? 'en' : 'zh', false);
  document.fonts.ready.then(() => scramble(heroLine(), 1100));
})();

/* ================= 背景：鼠标点亮附近的点 ================= */
(function () {
  const fx = document.querySelector('.fx');
  if (!fx || !finePointer || reduce) return;
  let tx = -999, ty = -999, x = -999, y = -999, raf = 0;
  function tick() {
    x += (tx - x) * 0.18; y += (ty - y) * 0.18;
    fx.style.setProperty('--mx', x.toFixed(1) + 'px');
    fx.style.setProperty('--my', y.toFixed(1) + 'px');
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0;
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (x < -900) { x = e.clientX; y = e.clientY; }
    tx = e.clientX; ty = e.clientY;
    fx.style.setProperty('--on', 1);
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
  document.addEventListener('mouseleave', () => fx.style.setProperty('--on', 0));
})();

/* ================= 跟手倾斜 ================= */
(function () {
  if (!finePointer || reduce) return;
  document.querySelectorAll('[data-tilt]').forEach(el => {
    const amp = el.id === 'deck' ? 4 : 7;
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add('tilting');
      el.style.setProperty('--ry', ((px - 0.5) * amp).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - py) * amp * 0.75).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('tilting');
      el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    });
  });
})();

/* ================= 右侧位置指示 ================= */
(function () {
  const links = [...document.querySelectorAll('.spy a')];
  if (!links.length) return;
  const secs = links.map(a => document.querySelector(a.getAttribute('href')));
  function update() {
    const mid = innerHeight * 0.4;
    let k = 0;
    secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= mid) k = i; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) k = secs.length - 1;
    links.forEach((a, i) => { a.classList.toggle('on', i === k); a.toggleAttribute('aria-current', i === k); });
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
})();

/* ================= 带声音播放的弹窗 ================= */
const player = (() => {
  const dlg = document.getElementById('player');
  const pv = dlg.querySelector('video');
  document.getElementById('pclose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { pv.pause(); pv.removeAttribute('src'); pv.load(); window.dispatchEvent(new Event('playerclose')); });
  return (src, title) => {
    document.getElementById('ptitle').textContent = title;
    pv.src = src;
    dlg.showModal();
    pv.play().catch(() => {});
  };
})();

/* ================= 卡片叠（游戏、MV 共用） ================= */
function initDeck(root) {
  const deck = root.querySelector('.deck');
  const cards = [...deck.querySelectorAll('.card')];
  const n = cards.length;
  const q = sel => root.querySelector(sel);
  const nameEl = q('.d-name'), subEl = q('.d-sub'), idxEl = q('.d-idx'), goEl = q('.d-go');
  const dotsBox = deck.querySelector('.dots');
  const en = () => document.documentElement.lang === 'en';
  const nameOf = c => (en() && c.dataset.nameEn) || c.dataset.name;
  const subOf = c => (en() && c.dataset.subEn) || c.dataset.sub;
  let cur = 0, visible = false, hover = false, timer = 0, dialogOpen = false;
  const dots = cards.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', c.dataset.name);
    b.appendChild(document.createElement('i'));
    b.addEventListener('click', () => { cur = i; layout(); });
    dotsBox.appendChild(b);
    return b;
  });
  const infoEl = q('.deck-info');
  let bar = dots[0].firstElementChild;
  const AUTO = 6500;

  // 每个位置的样子：0 在最前；1~3 依次往右上错开；超过两张时，最后一个位置是刚飞出去的那张
  const pose = p => {
    if (p === 0) return ['translate(0,0) scale(1) rotate(0deg)', 1, 10];
    if (n > 2 && p === n - 1) return ['translate(-70%,8%) scale(.9) rotate(-14deg)', 0, 11];
    const k = Math.min(p, 3);
    return [`translate(${k * 6.5}%,${-k * 7}%) scale(${1 - k * 0.07}) rotate(${k * 2.4}deg)`, p > 2 ? 0 : 1 - k * 0.28, 10 - k];
  };

  function ensureVideo(c) {
    let v = c.querySelector('video');
    if (!v) {
      v = document.createElement('video');
      Object.assign(v, { src: c.dataset.src, muted: true, loop: true, playsInline: true, preload: 'auto' });
      v.setAttribute('aria-hidden', 'true');
      c.appendChild(v);
    }
    return v;
  }
  function syncVideo() {
    cards.forEach((c, i) => {
      if (!c.dataset.src) return;
      const v = c.querySelector('video');
      if (i === cur && visible && !dialogOpen && !reduce) {
        const vv = ensureVideo(c);
        vv.play().then(() => c.classList.add('live')).catch(() => {});
      } else if (v) { v.pause(); c.classList.remove('live'); }
    });
  }
  function info(animate) {
    const c = cards[cur];
    idxEl.textContent = String(cur + 1).padStart(2, '0');
    nameEl.textContent = nameOf(c);
    if (c.dataset.wip) {
      const t = document.createElement('span');
      t.className = 'wip';
      t.innerHTML = '<span class="zh-only">制作中</span><span class="en-only">WIP</span>';
      nameEl.appendChild(t);
    }
    subEl.textContent = subOf(c);
    if (goEl && c.dataset.href) goEl.href = c.dataset.href;
    if (animate) scramble({ childNodes: [nameEl.firstChild] }, 520);
  }
  function layout(animate = true) {
    cards.forEach((c, i) => {
      const p = (i - cur + n) % n;
      const [t, o, z] = pose(p);
      c.style.transform = t; c.style.opacity = o; c.style.zIndex = z;
      c.tabIndex = p === 0 ? 0 : -1;
      c.setAttribute('aria-hidden', String(p !== 0));
      c.setAttribute('aria-label', `${nameOf(c)}，${subOf(c)}`);
    });
    dots.forEach((d, i) => {
      d.setAttribute('aria-selected', String(i === cur));
      d.firstElementChild.style.transition = 'none';
      d.firstElementChild.style.transform = i < cur ? 'scaleX(1)' : 'scaleX(0)';
    });
    bar = dots[cur].firstElementChild;
    info(animate);
    syncVideo();
    restart();
  }
  // 手动切换才让读屏播报；自动轮播保持安静
  function go(d, auto) { infoEl.setAttribute('aria-live', auto ? 'off' : 'polite'); cur = (cur + d + n) % n; layout(); }
  function restart() {
    clearTimeout(timer);
    bar.style.transition = 'none'; bar.style.transform = 'scaleX(0)';
    if (reduce || !visible || hover || dialogOpen) return;
    bar.getBoundingClientRect();
    bar.style.transition = `transform ${AUTO}ms linear`; bar.style.transform = 'scaleX(1)';
    timer = setTimeout(() => go(1, true), AUTO);
  }

  // 点最前那张：游戏直接打开，MV 弹出播放
  function openCur() {
    const c = cards[cur];
    if (c.dataset.href) { location.href = c.dataset.href; return; }
    dialogOpen = true; syncVideo(); restart();
    player(c.dataset.full || c.dataset.src, `${nameOf(c)} / ${subOf(c)}`);
  }
  window.addEventListener('playerclose', () => { if (!dialogOpen) return; dialogOpen = false; syncVideo(); restart(); });

  // 鼠标在卡片叠上滚轮 = 切换（每次滚动只切一张）
  let wheelLock = 0;
  deck.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLock) return;
    wheelLock = now + 520;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    go(d > 0 ? 1 : -1);
  }, { passive: false });

  // 滑动切换；轻点最前那张 = 打开，点后面的 = 切过去
  let x0 = null, swiped = false;
  deck.addEventListener('pointerdown', e => { x0 = e.clientX; swiped = false; });
  deck.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; go(dx < 0 ? 1 : -1); }
  });
  cards.forEach((c, i) => c.addEventListener('click', () => {
    if (swiped) return;
    if (i === cur) openCur(); else { cur = i; layout(); }
  }));
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });

  root.addEventListener('pointerenter', () => { hover = true; restart(); });
  root.addEventListener('pointerleave', () => { hover = false; restart(); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; syncVideo(); restart(); }, { threshold: 0.35 }).observe(deck);
  window.addEventListener('langchange', () => layout(false));
  layout(false);
}
document.querySelectorAll('.mv').forEach(initDeck);

/* ================= 研究区 3D：快滚到时才加载（three.js 约 670 KB） ================= */
(function () {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    import(new URL(stage.dataset.src, document.baseURI).href);
  }, { rootMargin: '900px 0px' });
  io.observe(stage);
})();
