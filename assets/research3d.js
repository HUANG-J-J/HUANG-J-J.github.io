// FedAPF 单个客户端推理的 3D 爆炸图，按论文图 1(a)：
// 输入 x → 编码器 fθ → 全局分支（领域路由 + K 个领域头，蓝）/ 本地分支（类原型，橙）→ 门控 λ（绿）→ p(y|x)
// λ 随时间变化：两条分支连线的亮度、门控里的相对正确性分布、输出直方图都跟着变
import * as THREE from './vendor/three.module.min.js';

const stage = document.getElementById('stage');
const fallback = document.getElementById('fallback');
const L = Object.fromEntries([...stage.querySelectorAll('.lbl')].map(l => [l.dataset.k, l]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 论文图里的配色
const BLUE = '#5B8DEF', BLUE2 = '#9DBBF5', BLUE3 = '#3C6FD6';
const ORANGE = '#E8743B', GOLD = '#D9A520', GREEN = '#4E9A44', GATE = '#9CCB8B', GREY = '#8E9099';

function airplaneTexture(sketch) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 176;
  const g = c.getContext('2d');
  if (sketch) { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 256, 176); }
  else { const gr = g.createLinearGradient(0, 0, 0, 176); gr.addColorStop(0, '#8EC5F0'); gr.addColorStop(1, '#CFE6F7'); g.fillStyle = gr; g.fillRect(0, 0, 256, 176); }
  g.save(); g.translate(128, 92); g.rotate(-0.12);
  g.beginPath();
  g.ellipse(0, 0, 86, 13, 0, 0, Math.PI * 2);                       // 机身
  g.moveTo(-10, -6); g.lineTo(-42, -58); g.lineTo(-24, -58); g.lineTo(26, -6); // 上翼
  g.moveTo(-10, 6); g.lineTo(-42, 58); g.lineTo(-24, 58); g.lineTo(26, 6);     // 下翼
  g.moveTo(-70, -4); g.lineTo(-92, -34); g.lineTo(-80, -34); g.lineTo(-58, -4); // 尾翼
  if (sketch) { g.strokeStyle = '#2A2C33'; g.lineWidth = 3.2; g.stroke(); }
  else { g.fillStyle = '#FFFFFF'; g.fill(); }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function main() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    fallback.innerHTML = '<span class="zh-only">当前浏览器不支持 WebGL。</span><span class="en-only">WebGL is not available in this browser.</span>';
    Object.values(L).forEach(l => (l.style.display = 'none'));
    return;
  }
  fallback.remove();
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'FedAPF 推理流程的 3D 爆炸图 / 3D exploded view of FedAPF inference');
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a90, 1.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(4, 10, 6);
  scene.add(sun);

  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...extra });
  const edgeMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.3 });
  const plateMats = [];
  function recolor() {
    edgeMat.color.set(css('--ink'));
    plateMats.forEach(([m, tint]) => { m.color.set(tint || css('--card')); });
    inkMat.color.set(css('--ink'));
    linkInk.color.set(css('--muted'));
  }
  const inkMat = std('#222');

  const root = new THREE.Group();
  scene.add(root);
  const levels = [];   // 每层一个 group，按顺序往上叠
  function plate(level, w, d, x = 0, tint = null) {
    if (!levels[level]) { levels[level] = new THREE.Group(); root.add(levels[level]); }
    const g = new THREE.Group();
    g.position.x = x;
    const m = new THREE.MeshStandardMaterial({ transparent: true, opacity: tint ? 0.22 : 0.55, roughness: 0.9, depthWrite: false });
    plateMats.push([m, tint]);
    const box = new THREE.BoxGeometry(w, 0.05, d);
    g.add(new THREE.Mesh(box, m));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), edgeMat));
    g.userData.w = w;
    levels[level].add(g);
    return g;
  }

  // 0 输入 x：同一类别、两个领域（照片 / 素描）
  const P0 = plate(0, 3.6, 2.2);
  [[-0.85, false], [0.85, true]].forEach(([x, sk]) => {
    const tile = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.04, 0.93),
      [std('#ddd'), std('#ddd'), new THREE.MeshStandardMaterial({ map: airplaneTexture(sk), roughness: 0.8 }), std('#ddd'), std('#ddd'), std('#ddd')]);
    tile.position.set(x, 0.05, 0);
    P0.add(tile);
  });

  // 1 编码器 fθ（往上收窄的四棱台）+ 特征 h
  const P1 = plate(1, 3.6, 2.2);
  const enc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.95, 0.5, 4, 1), std(BLUE));
  enc.rotation.y = Math.PI / 4;
  enc.position.y = 0.28;
  P1.add(enc);
  const hBlues = ['#BCD2F7', '#9DBBF5', '#5B8DEF', '#3C6FD6', '#9DBBF5', '#BCD2F7'];
  hBlues.forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), std(c));
    b.position.set(-0.4 + i * 0.16, 0.62, 0);
    P1.add(b);
  });

  // 2 两个分支并排
  const PG = plate(2, 2.9, 2.2, -1.6, '#5B8DEF');
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 48), std(BLUE2));
  ringG.rotation.x = Math.PI / 2; ringG.position.set(-0.6, 0.1, 0.1);
  PG.add(ringG);
  [0.4, 2.3, 4.2].forEach(a => {                     // 领域中心 μ1..μ3
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), std(BLUE3));
    s.position.set(-0.6 + Math.cos(a) * 0.5, 0.1, 0.1 + Math.sin(a) * 0.5);
    PG.add(s);
  });
  const zG = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), inkMat);
  zG.position.set(-0.55, 0.12, -0.05); PG.add(zG);
  const heads = [];
  for (let k = 0; k < 3; k++) {                       // 领域头 g1..gK，叠放
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.55), std([BLUE2, BLUE, BLUE3][k]));
    h.position.set(0.72 + k * 0.06, 0.09 + k * 0.13, 0.1 - k * 0.06);
    PG.add(h); heads.push(h);
  }

  const PL = plate(2, 2.9, 2.2, 1.6, '#E8743B');
  const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.025, 8, 48), std('#F4C6A6'));
  ringL.rotation.x = Math.PI / 2; ringL.position.set(0, 0.1, 0);
  PL.add(ringL);
  const seed = (i => () => ((i = (i * 16807) % 2147483647) / 2147483647))(11);
  [[0.6, 0.18, ORANGE, 8], [2.6, 0.13, GOLD, 4], [4.5, 0.085, GREEN, 1]].forEach(([a, r, c, n]) => {
    const cx = Math.cos(a) * 0.58, cz = Math.sin(a) * 0.58;   // 类原型 P_c，大小 = 本地样本数
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), std(c));
    s.position.set(cx, 0.1 + r * 0.6, cz); PL.add(s);
    for (let k = 0; k < n; k++) {                              // 支撑它的本地样本
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), std(c, { transparent: true, opacity: 0.55 }));
      const aa = seed() * Math.PI * 2, rr = r + 0.08 + seed() * 0.16;
      d.position.set(cx + Math.cos(aa) * rr, 0.1, cz + Math.sin(aa) * rr); PL.add(d);
    }
  });
  const zL = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), inkMat);
  zL.position.set(0.08, 0.12, 0.12); PL.add(zL);

  // 3 门控：相对正确性 A ∈ {−1, 0, +1} 的分布 → λ
  const P3 = plate(3, 3.2, 2.0, 0, '#4E9A44');
  const gateBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.0), std(GATE));
  gateBox.position.y = 0.1; P3.add(gateBox);
  const qBars = [BLUE, GREY, ORANGE].map((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1, 0.32), std(c));
    b.position.set(-0.45 + i * 0.45, 0.18, 0); P3.add(b); return b;
  });

  // 4 输出 p(y|x) = (1−λ)·p̃G + λ·p̃L
  const P4 = plate(4, 2.4, 1.4);
  const pG = [0.10, 0.52, 0.22, 0.10, 0.06], pL = [0.04, 0.10, 0.22, 0.52, 0.12];
  const outBars = pG.map((_, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1, 0.24), std(GREY));
    b.position.set(-0.6 + i * 0.3, 0.03, 0); P4.add(b); return b;
  });

  // ---- 连线（世界坐标，挂在 scene 上）----
  const linkBlue = new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0.6 });
  const linkOrange = new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.6 });
  const linkInk = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });
  function link(mat, n) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const l = new THREE.LineSegments(g, mat);
    l.frustumCulled = false;
    scene.add(l);
    return l;
  }
  const lb = link(linkBlue, 2), lo = link(linkOrange, 2), li = link(linkInk, 2);
  const W = (obj, x, y, z) => obj.localToWorld(new THREE.Vector3(x, y, z));
  function seg(line, i, a, b) {
    const p = line.geometry.attributes.position;
    p.setXYZ(i * 2, a.x, a.y, a.z); p.setXYZ(i * 2 + 1, b.x, b.y, b.z); p.needsUpdate = true;
  }
  function updateLinks() {
    const h = W(P1, 0, 0.62, 0), gate = W(P3, 0, 0.1, 0);
    seg(li, 0, W(P0, 0, 0.05, 0), W(P1, 0, 0.05, 0));
    seg(lb, 0, h, W(PG, -0.6, 0.1, 0.1));
    seg(lb, 1, W(PG, 0.8, 0.3, 0), gate);
    seg(lo, 0, h, W(PL, 0, 0.1, 0));
    seg(lo, 1, W(PL, 0, 0.15, 0), gate);
    seg(li, 1, gate, W(P4, 0, 0.03, 0));
  }

  recolor();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---- 相机、拖动、爆炸进度 ----
  let Wd = 1, Ht = 1, azBase = 0.55, az = 0.55, el = 0.44, explode = reduce ? 1 : 0, dragging = false, lastX = 0, lastY = 0, idleAt = -1e9, swing = 0;
  function resize() {
    const r = stage.getBoundingClientRect();
    Wd = Math.max(1, r.width); Ht = Math.max(1, r.height);
    renderer.setSize(Wd, Ht, false);
    camera.aspect = Wd / Ht; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  stage.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    azBase -= (e.clientX - lastX) * 0.008;
    el = Math.min(1.1, Math.max(0.12, el + (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY;
    if (reduce) frame(performance.now());
  });
  const release = () => { dragging = false; idleAt = performance.now(); };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  const target = () => {
    if (reduce) return 1;
    const r = stage.getBoundingClientRect();
    return smooth(0.12, 0.5, 1 - (r.top + r.height / 2) / innerHeight);
  };

  const tmp = new THREE.Vector3();
  const labelAt = {
    in: () => W(P0, 1.8, 0, 0), enc: () => W(P1, 1.8, 0, 0),
    glob: () => W(PG, -1.45, 0, 0), loc: () => W(PL, 1.45, 0, 0),
    gate: () => W(P3, 1.6, 0, 0), out: () => W(P4, 1.2, 0, 0),
  };

  let last = performance.now(), running = false, raf = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    explode += (target() - explode) * (reduce ? 1 : Math.min(1, dt * 4));

    // 视角：没人拖时在初始角度附近轻轻摆动
    if (!dragging && !reduce && now - idleAt > 2500) swing += dt;
    az = azBase + (reduce ? 0 : Math.sin(swing * 0.35) * 0.35);

    const gap = 0.3 + explode * 1.15;
    levels.forEach((g, i) => { g.position.y = i * gap; });
    root.position.y = -(levels.length - 1) * gap / 2 - 0.2;

    // 门控权重 λ：不同样本信本地的程度不同
    const lam = reduce ? 0.62 : 0.5 + 0.4 * Math.sin(now / 1400);
    const q = [0.12 + 0.55 * (1 - lam), 0.28, 0.12 + 0.55 * lam];
    qBars.forEach((b, i) => { b.scale.y = q[i] * 1.1; b.position.y = 0.18 + q[i] * 0.55; });
    outBars.forEach((b, i) => {
      const p = (1 - lam) * pG[i] + lam * pL[i];
      b.scale.y = Math.max(0.05, p * 2.2); b.position.y = 0.03 + p * 1.1;
    });
    linkBlue.opacity = 0.15 + 0.75 * (1 - lam);
    linkOrange.opacity = 0.15 + 0.75 * lam;

    root.updateMatrixWorld(true);
    updateLinks();

    const R = 13.5 * Math.max(1, 1.2 / camera.aspect);
    camera.position.set(R * Math.cos(el) * Math.sin(az), R * Math.sin(el), R * Math.cos(el) * Math.cos(az));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    const op = smooth(0.45, 0.85, explode);
    for (const k in L) {
      const lb = L[k];
      const p = labelAt[k]().project(camera);
      let x = (p.x + 1) / 2 * Wd, y = (1 - p.y) / 2 * Ht;
      const w = lb.offsetWidth;
      x = lb.classList.contains('left') ? x - w - 8 : x + 8;
      x = Math.min(Wd - w - 8, Math.max(8, x));
      lb.style.transform = `translate(${x.toFixed(1)}px,${(y - 12).toFixed(1)}px)`;
      lb.style.opacity = op;
    }
  }
  function loop(now) { frame(now); if (running) raf = requestAnimationFrame(loop); }
  new IntersectionObserver(es => {
    const vis = es[0].isIntersecting;
    if (vis && !running) { running = !reduce; last = performance.now(); if (running) raf = requestAnimationFrame(loop); else frame(last); }
    if (!vis) { running = false; cancelAnimationFrame(raf); }
  }, { rootMargin: '100px' }).observe(stage);
  window.addEventListener('langchange', () => requestAnimationFrame(frame));
}
main();
