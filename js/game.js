/* ============================================================
   THE LAST STRAWBERRY — scene, simulation, UI and save game.
   All balance numbers live in js/config.js.
   ============================================================ */
(function (root) {
  'use strict';

  const THREE = root.THREE;
  const CFG = root.CONFIG;
  const M = root.Models;
  const A = root.Assets;

  const COLS = CFG.grid.cols;
  const ROWS = CFG.grid.rows;
  const HALF_C = (COLS - 1) / 2;
  const HALF_R = (ROWS - 1) / 2;
  const STEP = 1 / 60;
  const MAX_WAVE = CFG.economy.lastWave;
  const SAVE_KEY = 'tls.save.v1';
  const BEST_KEY = 'tls.best.v1';
  const SOUND_KEY = 'tls.sound.v1';

  const $ = id => document.getElementById(id);

  const dom = {
    canvas: $('scene'),
    gameUI: $('gameUI'),
    coinsVal: $('coinsVal'),
    livesVal: $('livesVal'),
    waveVal: $('waveVal'),
    pauseBtn: $('pauseBtn'),
    speedBtn: $('speedBtn'),
    speedVal: $('speedVal'),
    banner: $('banner'),
    toast: $('toast'),
    floaters: $('floaters'),
    flash: $('flash'),
    waveBar: $('waveBar'),
    waveHint: $('waveHint'),
    nextWave: $('nextWave'),
    nextWaveMain: document.querySelector('#nextWave .nw-main'),
    nextWaveSub: $('nextWaveSub'),
    waveProgress: $('waveProgress'),
    wpLabel: $('wpLabel'),
    wpCount: $('wpCount'),
    wpFill: $('wpFill'),
    towerDock: $('towerDock'),
    towerCards: Array.prototype.slice.call(document.querySelectorAll('.tower-card')),
    towerPanel: $('towerPanel'),
    tpBadge: $('tpBadge'),
    tpName: $('tpName'),
    tpMeta: $('tpMeta'),
    tpStats: $('tpStats'),
    upgradeBtn: $('upgradeBtn'),
    sellBtn: $('sellBtn'),
    closePanel: $('closePanel'),
    menuScreen: $('menuScreen'),
    startBtn: $('startBtn'),
    continueBtn: $('continueBtn'),
    newRunBtn: $('newRunBtn'),
    newRunConfirm: $('newRunConfirm'),
    confirmNewBtn: $('confirmNewBtn'),
    cancelNewBtn: $('cancelNewBtn'),
    howBtn: $('howBtn'),
    howPanel: $('howPanel'),
    bestLine: $('bestLine'),
    installBtn: $('installBtn'),
    pauseScreen: $('pauseScreen'),
    resumeBtn: $('resumeBtn'),
    pauseSoundBtn: $('pauseSoundBtn'),
    pauseHowBtn: $('pauseHowBtn'),
    pauseHow: $('pauseHow'),
    restartBtn: $('restartBtn'),
    restartConfirm: $('restartConfirm'),
    confirmRestartBtn: $('confirmRestartBtn'),
    cancelRestartBtn: $('cancelRestartBtn'),
    endScreen: $('endScreen'),
    endMark: $('endMark'),
    endKicker: $('endKicker'),
    endTitle: $('endTitle'),
    endLede: $('endLede'),
    endStats: $('endStats'),
    againBtn: $('againBtn'),
    endMenuBtn: $('endMenuBtn'),
    updateBtn: $('updateBtn')
  };

  // ------------------------------------------------------------------ state
  const S = {
    ready: false,
    started: false,
    paused: true,
    over: false,
    win: false,
    speed: 1,
    coins: CFG.economy.startCoins,
    lives: CFG.economy.lives,
    completed: 0,
    currentWave: 0,
    waveActive: false,
    waveTotal: 0,
    waveClock: 0,
    spawns: [],
    kills: 0,
    leaks: 0,
    earned: 0,
    damageDealt: 0,
    towers: new Map(),
    enemies: [],
    projectiles: [],
    pulses: [],
    placement: null,
    selectedTower: null,
    time: 0,
    acc: 0,
    shake: 0,
    goalShake: 0,
    hover: null,
    auto: false,
    tick: 0
  };

  const worldOf = (c, r) => ({ x: c - HALF_C, z: r - HALF_R });
  const tileKey = (c, r) => c + ',' + r;

  const BUILDABLE = new Set();
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (!CFG.pathTiles.has(tileKey(c, r))) BUILDABLE.add(tileKey(c, r));
    }
  }

  // Rasterised centre line of the path, with cumulative length.
  const SEGS = [];
  let PATH_LEN = 0;
  (function buildPath() {
    for (let i = 1; i < CFG.path.length; i++) {
      const a = CFG.path[i - 1], b = CFG.path[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      SEGS.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, dx, dz, len, start: PATH_LEN });
      PATH_LEN += len;
    }
  })();

  function samplePath(d) {
    const dist = Math.max(0, Math.min(PATH_LEN, d));
    let seg = SEGS[SEGS.length - 1];
    for (let i = 0; i < SEGS.length; i++) {
      if (dist <= SEGS[i].start + SEGS[i].len) { seg = SEGS[i]; break; }
    }
    const t = Math.max(0, Math.min(1, (dist - seg.start) / seg.len));
    return {
      x: seg.ax + seg.dx * t,
      z: seg.az + seg.dz * t,
      angle: Math.atan2(seg.dx, seg.dz)
    };
  }

  // ------------------------------------------------------------------ math
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  function lerpAngle(a, b, t) {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return a + d * t;
  }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  let seed = 20240607;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }
  const randRange = (a, b) => a + rnd() * (b - a);

  function setText(node, value) {
    if (node && node.textContent !== String(value)) node.textContent = String(value);
  }

  // ------------------------------------------------------------------ storage
  function storeGet(key) {
    try { return root.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { root.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }
  function storeRemove(key) {
    try { root.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }
  function getBest() {
    const n = parseInt(storeGet(BEST_KEY), 10);
    return isFinite(n) ? clamp(n, 0, MAX_WAVE) : 0;
  }
  function setBest(n) {
    if (n > getBest()) storeSet(BEST_KEY, String(n));
  }

  // ------------------------------------------------------------------ audio
  const AudioFX = (function () {
    let ctx = null;
    let master = null;
    let muted = storeGet(SOUND_KEY) === '0';
    let lastHit = -1;
    let lastCoin = -1;

    function ensure() {
      if (muted) return null;
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        try {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = 0.16;
          master.connect(ctx.destination);
        } catch (e) { ctx = null; return null; }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function blip(freq, dur, type, gain, slideTo, delay, curve) {
      const c = ensure();
      if (!c) return;
      const t0 = c.currentTime + (delay || 0);
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency[curve || 'exponentialRampToValueAtTime'](Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (gain || 0.3) * 0.6), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }

    function chord(notes, step, dur, type, gain) {
      notes.forEach((f, i) => blip(f, dur, type || 'triangle', gain || 0.28, null, i * step));
    }

    return {
      unlock() { ensure(); },
      get muted() { return muted; },
      setMuted(v) {
        muted = !!v;
        storeSet(SOUND_KEY, muted ? '0' : '1');
        if (!muted) ensure();
      },
      shoot() { blip(780, 0.055, 'square', 0.28, 520); },
      melon() { blip(190, 0.16, 'triangle', 0.4, 95); },
      frost() {
        blip(1050, 0.10, 'sine', 0.22, 1400);
        blip(1560, 0.16, 'sine', 0.14, 1900, 0.03);
      },
      hit() {
        if (S.time - lastHit < 0.055) return;
        lastHit = S.time;
        blip(340, 0.05, 'triangle', 0.16, 240);
      },
      coin() {
        if (S.time - lastCoin < 0.06) return;
        lastCoin = S.time;
        blip(1040, 0.05, 'sine', 0.2, 1320);
        blip(1520, 0.07, 'sine', 0.13, 1760, 0.045);
      },
      build() { blip(330, 0.08, 'triangle', 0.36, 470); blip(160, 0.10, 'sine', 0.22, 120, 0.02); },
      upgrade() { chord([523, 659, 784, 1046], 0.07, 0.16, 'triangle', 0.22); },
      leak() { blip(300, 0.3, 'sawtooth', 0.3, 90); },
      wave() { blip(392, 0.13, 'triangle', 0.3); blip(523, 0.18, 'triangle', 0.3, 587, 0.13); },
      boss() { blip(196, 0.24, 'sawtooth', 0.28, 150); blip(147, 0.36, 'sawtooth', 0.26, 110, 0.16); },
      win() { chord([523, 659, 784, 1046, 1318], 0.11, 0.34, 'triangle', 0.26); },
      lose() { chord([392, 330, 262, 196], 0.13, 0.34, 'sine', 0.3); },
      nope() { blip(190, 0.08, 'square', 0.22, 150); },
      splash() { blip(120, 0.18, 'triangle', 0.3, 55); }
    };
  })();

  function updateSoundButton() {
    const on = !AudioFX.muted;
    if (dom.pauseSoundBtn) {
      dom.pauseSoundBtn.textContent = on ? 'Sound on' : 'Sound off';
      dom.pauseSoundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  // ------------------------------------------------------------------ toast / banner / floaters
  let toastTimer = 0;
  function toast(message, kind) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { dom.toast.className = 'toast'; }, 1900);
  }

  let bannerTimer = 0;
  function showBanner(kicker, title, boss) {
    if (!dom.banner) return;
    const k = document.createElement('div');
    k.className = 'b-kicker';
    k.textContent = kicker;
    const t = document.createElement('div');
    t.className = 'b-title';
    t.textContent = title;
    dom.banner.replaceChildren(k, t);
    dom.banner.classList.toggle('boss', !!boss);
    dom.banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => dom.banner.classList.remove('show'), 2300);
  }

  function screenPoint(x, y, z) {
    const rect = dom.canvas.getBoundingClientRect();
    const v = new THREE.Vector3(x, y, z).project(camera);
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height
    };
  }

  function floater(text, x, y, z, hurt) {
    if (!dom.floaters) return;
    const p = screenPoint(x, y, z);
    const el = document.createElement('div');
    el.className = 'floater' + (hurt ? ' hurt' : '');
    el.textContent = text;
    el.style.left = (p.x + randRange(-9, 9)) + 'px';
    el.style.top = p.y + 'px';
    dom.floaters.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function flashScreen() {
    if (!dom.flash) return;
    dom.flash.style.opacity = '1';
    setTimeout(() => { dom.flash.style.opacity = '0'; }, 150);
  }

  // ------------------------------------------------------------------ scene globals
  let renderer = null;
  let scene = null;
  let camera = null;
  let worldGroup = null;
  let boardGroup = null;
  let decorGroup = null;
  let entityGroup = null;
  let fxGroup = null;
  let goalModel = null;
  let plotMat = null;
  let hoverMesh = null;
  let rangeGroup = null;
  let rangeFill = null;
  let rangeEdge = null;
  let sunLight = null;
  let ambientTime = 0;
  let butterflies = [];
  let clouds = [];
  let pollen = [];
  let contactGeo = null;
  let contactMat = null;

  const PATH_RISE = 0.045;
  const ENEMY_Y = 0.05;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmpVec = new THREE.Vector3();
  const tmpVec2 = new THREE.Vector3();

  // ------------------------------------------------------------------ scene
  function setupScene() {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: dom.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      fatal('This garden needs WebGL', 'Your browser could not start the 3D view. Try a current version of Chrome, Safari, Firefox or Edge.');
      return false;
    }

    const coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, coarse ? 2 : 2.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();

    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 120);
    camera.position.set(4.7, 17.3, 8.8);
    camera.lookAt(0, 0.3, 0.45);
    camera.updateMatrixWorld(true);

    const hemi = new THREE.HemisphereLight(0xeafbff, 0x6d8a55, 0.9);
    scene.add(hemi);
    scene.add(new THREE.AmbientLight(0xfff8e7, 0.14));

    sunLight = new THREE.DirectionalLight(0xfff0c9, 1.24);
    sunLight.position.set(6.5, 15, 7.5);
    sunLight.target.position.set(0, 0, 0.4);
    sunLight.castShadow = true;
    const shadowSize = coarse ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.left = -9;
    sunLight.shadow.camera.right = 9;
    sunLight.shadow.camera.top = 11;
    sunLight.shadow.camera.bottom = -11;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.bias = -0.0011;
    sunLight.shadow.normalBias = 0.022;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fill = new THREE.DirectionalLight(0xcdeff0, 0.46);
    fill.position.set(-8, 7, -5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffd9a8, 0.3);
    rim.position.set(-3, 5, 10);
    scene.add(rim);

    worldGroup = new THREE.Group();
    scene.add(worldGroup);
    boardGroup = new THREE.Group();
    decorGroup = new THREE.Group();
    entityGroup = new THREE.Group();
    fxGroup = new THREE.Group();
    worldGroup.add(boardGroup, decorGroup, entityGroup, fxGroup);

    return true;
  }

  function fitCamera() {
    if (!renderer || !camera) return;
    const w = dom.canvas.clientWidth || root.innerWidth || 360;
    const h = dom.canvas.clientHeight || root.innerHeight || 640;
    const aspect = w / Math.max(1, h);
    camera.updateMatrixWorld(true);

    const pts = [];
    const xs = [-4.5, 4.5], zs = [-6.2, 6.3], ys = [-3.8, 2.5];
    for (let i = 0; i < xs.length; i++) {
      for (let j = 0; j < zs.length; j++) {
        for (let k = 0; k < ys.length; k++) {
          pts.push(new THREE.Vector3(xs[i], ys[k], zs[j]).applyMatrix4(camera.matrixWorldInverse));
        }
      }
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(p => {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });

    const halfW = Math.max(Math.abs(minX), Math.abs(maxX)) + 0.28;
    const lowY = minY - 0.95;
    const highY = maxY + 0.35;
    let halfH = (highY - lowY) / 2;
    let cy = (highY + lowY) / 2;
    let vh = Math.max(halfH * 2, (halfW * 2) / aspect);
    const vw = vh * aspect;
    // keep a little extra breathing room below the gardening board for the dock
    cy -= vh * 0.04;

    camera.left = -vw / 2;
    camera.right = vw / 2;
    camera.top = cy + vh / 2;
    camera.bottom = cy - vh / 2;
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!renderer) return;
    const w = root.innerWidth;
    const h = root.innerHeight;
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2.5));
    renderer.setSize(w, h, false);
    fitCamera();
  }

  // ------------------------------------------------------------------ world
  function makePlane(w, h, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    return m;
  }

  function makeGridTexture() {
    const size = 128;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, size, size);
    g.strokeStyle = 'rgba(39, 64, 45, 0.24)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, size, size);
    g.strokeStyle = 'rgba(255, 248, 231, 0.18)';
    g.lineWidth = 1.5;
    g.strokeRect(2.2, 2.2, size - 4.4, size - 4.4);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(COLS, ROWS);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function contactShadow(rx, rz) {
    if (!contactGeo) {
      contactGeo = new THREE.CircleGeometry(1, 20);
      contactMat = new THREE.MeshBasicMaterial({
        color: 0x21382b, transparent: true, opacity: 0.17, depthWrite: false
      });
    }
    const m = new THREE.Mesh(contactGeo, contactMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx, rz, 1);
    m.renderOrder = 1;
    return m;
  }

  function buildWorld() {
    const grassTex = A.get('grass');
    const pathTex = A.get('path');
    const plotTex = A.get('plot');

    // grass cap
    const grassMat = new THREE.MeshLambertMaterial({ map: grassTex });
    const grass = makePlane(COLS, ROWS, grassMat, 0, 0, 0);
    boardGroup.add(grass);

    // faint tiled seams keep the grid readable from the isometric angle
    const grid = makePlane(COLS, ROWS, new THREE.MeshBasicMaterial({
      map: makeGridTexture(), transparent: true, opacity: 0.85, depthWrite: false
    }), 0, 0.014, 0);
    grid.receiveShadow = false;
    boardGroup.add(grid);

    // low garden-bed rails frame the play area and give the board an edge
    const railY = 0.075;
    const railOuterX = COLS / 2 + 0.09;
    const railOuterZ = ROWS / 2 + 0.09;
    [-1, 1].forEach(s => {
      const rail = M.box(0.16, 0.13, ROWS + 0.34, 0xb27a4f);
      rail.position.set(s * railOuterX, railY, 0);
      rail.receiveShadow = true;
      boardGroup.add(rail);
    });
    const bottomRail = M.box(COLS + 0.34, 0.13, 0.16, 0xb27a4f);
    bottomRail.position.set(0, railY, railOuterZ);
    bottomRail.receiveShadow = true;
    boardGroup.add(bottomRail);
    const gate = 0.62;
    const topSeg = (COLS / 2 + 0.17) - gate;
    [-1, 1].forEach(s => {
      const rail = M.box(topSeg, 0.13, 0.16, 0xb27a4f);
      rail.position.set(s * (gate + topSeg / 2), railY, -railOuterZ);
      rail.receiveShadow = true;
      boardGroup.add(rail);
    });
    [[-COLS / 2 - 0.17, -railOuterZ], [COLS / 2 + 0.17, -railOuterZ],
     [-COLS / 2 - 0.17, railOuterZ], [COLS / 2 + 0.17, railOuterZ],
     [-gate, -railOuterZ], [gate, -railOuterZ]].forEach(p => {
      const post = M.box(0.23, 0.28, 0.23, 0x7e5336);
      post.position.set(p[0], 0.14, p[1]);
      post.castShadow = true;
      boardGroup.add(post);
      const cap = M.box(0.3, 0.055, 0.3, 0xc49168);
      cap.position.set(p[0], 0.3, p[1]);
      cap.castShadow = true;
      boardGroup.add(cap);
    });

    // dark soil lip just beneath the grass
    const rim = M.box(COLS + 0.36, 0.34, ROWS + 0.36, 0x9a6848);
    rim.position.y = -0.18;
    rim.receiveShadow = true;
    boardGroup.add(rim);

    const soil = M.box(COLS + 0.1, 0.55, ROWS + 0.1, 0xa7704e);
    soil.position.y = -0.62;
    soil.receiveShadow = true;
    boardGroup.add(soil);

    // faceted floating rock
    const rockGeo = new THREE.ConeGeometry(6.35, 4.0, 9, 1);
    const rock = new THREE.Mesh(rockGeo, new THREE.MeshLambertMaterial({ color: 0x84543c, flatShading: true }));
    rock.rotation.x = Math.PI;
    rock.position.y = -2.7;
    rock.scale.set(0.665, 1, 0.945);
    rock.castShadow = true;
    boardGroup.add(rock);
    const rockLight = new THREE.Mesh(new THREE.ConeGeometry(5.9, 3.3, 8, 1), new THREE.MeshLambertMaterial({ color: 0x99644a, flatShading: true }));
    rockLight.rotation.x = Math.PI;
    rockLight.position.set(-0.5, -2.5, -0.4);
    rockLight.scale.set(0.63, 1, 0.9);
    boardGroup.add(rockLight);

    // dangling rocks around the underside
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.2;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(randRange(0.26, 0.5), 0), new THREE.MeshLambertMaterial({ color: i % 2 ? 0x84543c : 0x734832, flatShading: true }));
      chunk.position.set(Math.cos(a) * randRange(3.1, 4.1), randRange(-1.4, -0.7), Math.sin(a) * randRange(4.8, 6.0));
      chunk.castShadow = true;
      boardGroup.add(chunk);
    }

    // path tiles — shallow raised slabs so the trail reads as 3D
    const pathGroup = new THREE.Group();
    const pathTopMat = new THREE.MeshLambertMaterial({ map: pathTex });
    const pathSideMat = new THREE.MeshLambertMaterial({ color: 0xc79a6d });
    const pathEdgeMat = new THREE.MeshLambertMaterial({ color: 0x9c6b47 });
    const pathGeo = new THREE.BoxGeometry(1.02, 0.07, 1.02);
    CFG.pathTiles.forEach(code => {
      const parts = code.split(',');
      const c = parseInt(parts[0], 10), r = parseInt(parts[1], 10);
      if (c === CFG.goal.c && r === CFG.goal.r) return;
      const w = worldOf(c, r);
      const tile = new THREE.Mesh(pathGeo, [pathSideMat, pathSideMat, pathTopMat, pathEdgeMat, pathSideMat, pathSideMat]);
      tile.position.set(w.x, 0.012, w.z);
      tile.rotation.y = Math.floor(rnd() * 4) * (Math.PI / 2);
      tile.receiveShadow = true;
      pathGroup.add(tile);
    });
    boardGroup.add(pathGroup);

    // path edging: tiny plants and pebbles where dirt meets grass
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    CFG.pathTiles.forEach(code => {
      const parts = code.split(',');
      const c = parseInt(parts[0], 10), r = parseInt(parts[1], 10);
      if (c === CFG.goal.c && r === CFG.goal.r) return;
      const w = worldOf(c, r);
      around.forEach((d, i) => {
        if (rnd() > 0.34) return;
        const nc = c + d[0], nr = r + d[1];
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) return;
        if (CFG.pathTiles.has(tileKey(nc, nr))) return;
        const px = w.x + d[0] * 0.44 + randRange(-0.05, 0.05);
        const pz = w.z + d[1] * 0.44 + randRange(-0.05, 0.05);
        const roll = rnd();
        let prop;
        if (roll < 0.45) prop = M.grassTuft(randRange(0.38, 0.55));
        else if (roll < 0.78) prop = M.pebble(randRange(0.5, 0.9), i % 2 ? 0xc9c2b2 : 0xb0a795);
        else prop = M.flower(randRange(0.5, 0.7), i % 2 ? 0xfff8e7 : 0xffce55);
        prop.position.set(px, 0.03, pz);
        decorGroup.add(prop);
      });
    });

    // soft build plots, revealed while a seed packet is selected
    plotMat = new THREE.MeshBasicMaterial({
      map: plotTex, transparent: true, opacity: 0, depthWrite: false
    });
    const plotGeo = new THREE.PlaneGeometry(0.97, 0.97);
    BUILDABLE.forEach(code => {
      const parts = code.split(',');
      const w = worldOf(parseInt(parts[0], 10), parseInt(parts[1], 10));
      const p = new THREE.Mesh(plotGeo, plotMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(w.x, 0.028, w.z);
      boardGroup.add(p);
    });

    hoverMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.04), new THREE.MeshBasicMaterial({
      map: plotTex, transparent: true, opacity: 0.95, depthWrite: false, color: 0xffffff
    }));
    hoverMesh.rotation.x = -Math.PI / 2;
    hoverMesh.position.y = 0.05;
    hoverMesh.visible = false;
    boardGroup.add(hoverMesh);

    // selection range circle
    rangeGroup = new THREE.Group();
    rangeFill = new THREE.Mesh(new THREE.CircleGeometry(1, 56), new THREE.MeshBasicMaterial({
      color: 0x7cc24b, transparent: true, opacity: 0.075, depthWrite: false
    }));
    rangeFill.rotation.x = -Math.PI / 2;
    rangeFill.position.y = 0.002;
    rangeEdge = new THREE.Mesh(new THREE.RingGeometry(0.945, 1, 72), new THREE.MeshBasicMaterial({
      color: 0x7cc24b, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide
    }));
    rangeEdge.rotation.x = -Math.PI / 2;
    rangeEdge.position.y = 0.004;
    rangeGroup.add(rangeFill, rangeEdge);
    rangeGroup.visible = false;
    boardGroup.add(rangeGroup);

    // the last strawberry
    goalModel = M.strawberry();
    const g = worldOf(CFG.goal.c, CFG.goal.r);
    goalModel.position.set(g.x, 0.02, g.z);
    goalModel.rotation.y = 0.2;
    boardGroup.add(goalModel);

    // the burrow the pests crawl out of
    const spawn = CFG.spawn;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18), new THREE.MeshBasicMaterial({ color: 0x2f3b35, transparent: true, opacity: 0.85 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(spawn.x, 0.025, spawn.z);
    boardGroup.add(hole);
    const mound = M.mesh(new THREE.TorusGeometry(0.4, 0.09, 6, 14), M.lam(0x84543c));
    mound.rotation.x = -Math.PI / 2;
    mound.position.set(spawn.x, 0.03, spawn.z);
    mound.scale.z = 0.9;
    boardGroup.add(mound);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      const blade = M.grassTuft(0.5);
      blade.position.set(spawn.x + Math.cos(a) * 0.48, 0.02, spawn.z + Math.sin(a) * 0.48);
      boardGroup.add(blade);
    }

    // perimeter garden dressing (outside the playable tiles)
    for (let i = 0; i < 18; i++) {
      const side = i % 4;
      let x, z;
      if (side === 0) { x = randRange(-3.3, 3.3); z = -5.82; }
      else if (side === 1) { x = randRange(-3.3, 3.3); z = 5.82; }
      else if (side === 2) { x = -3.86; z = randRange(-5.2, 5.2); }
      else { x = 3.86; z = randRange(-5.2, 5.2); }
      if (Math.abs(x - spawn.x) < 1 && z < -4.6) continue;
      const roll = rnd();
      let prop;
      if (roll < 0.32) prop = M.mushroom(randRange(0.55, 0.85), rnd() < 0.5 ? 0xf0546a : 0xffce55);
      else if (roll < 0.6) prop = M.flower(randRange(0.7, 1.05), rnd() < 0.5 ? 0xfff8e7 : 0x9a8ce0);
      else if (roll < 0.82) prop = M.grassTuft(randRange(0.8, 1.25));
      else prop = M.pebble(randRange(0.9, 1.4));
      prop.position.set(x, 0.02, z);
      prop.rotation.y = rnd() * TAU;
      decorGroup.add(prop);
    }

    // small companion islands
    const islandA = M.miniIsland(1.0);
    islandA.position.set(-7.4, -1.4, -0.8);
    islandA.rotation.y = 0.6;
    decorGroup.add(islandA);
    const islandB = M.miniIsland(0.72);
    islandB.position.set(7.1, 0.4, 2.5);
    islandB.rotation.y = -0.4;
    decorGroup.add(islandB);
    const islandC = M.miniIsland(0.55);
    islandC.position.set(6.4, -2.8, -4.7);
    islandC.rotation.y = 1.3;
    decorGroup.add(islandC);

    // clouds
    const cloudSpots = [
      [-7.6, 3.4, -5.4, 1.35], [7.8, 4.6, -4.2, 1.0], [-2.6, 5.2, -7.4, 0.9],
      [4.8, 2.6, 6.4, 0.72], [-8.2, 1.2, 4.4, 0.62], [8.6, 2.0, 5.8, 0.55]
    ];
    cloudSpots.forEach((spot, i) => {
      const c = M.cloud(spot[3]);
      c.position.set(spot[0], spot[1], spot[2]);
      c.userData.baseX = spot[0];
      c.userData.baseY = spot[1];
      c.userData.phase = i * 1.7;
      c.userData.drift = 0.18 + i * 0.03;
      decorGroup.add(c);
      clouds.push(c);
    });

    // butterflies
    for (let i = 0; i < 3; i++) {
      const b = M.butterfly();
      b.userData.phase = i * 2.3;
      b.userData.radius = 1.1 + i * 0.5;
      b.userData.cx = -2 + i * 2.1;
      b.userData.cz = 1.5 - i * 1.6;
      b.position.set(b.userData.cx, 1.4, b.userData.cz);
      decorGroup.add(b);
      butterflies.push(b);
    }

    // golden pollen drifting through the air
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: A.get('dot'),
        color: i % 4 === 0 ? 0xffe08a : 0xfff6d8,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.setScalar(randRange(0.06, 0.16));
      const p = {
        sprite, mat,
        baseX: randRange(-5.2, 5.2),
        baseY: randRange(0.3, 3.2),
        baseZ: randRange(-6.4, 6.4),
        phase: rnd() * TAU,
        drift: randRange(0.18, 0.7),
        sway: randRange(0.12, 0.42),
        speed: randRange(0.22, 0.62),
        baseOpacity: randRange(0.28, 0.62)
      };
      sprite.position.set(p.baseX, p.baseY, p.baseZ);
      mat.opacity = p.baseOpacity;
      decorGroup.add(sprite);
      pollen.push(p);
    }

    // soft contact shadows under the big goal
    const contact = new THREE.Mesh(new THREE.CircleGeometry(0.86, 28), new THREE.MeshBasicMaterial({ color: 0x2f3b35, transparent: true, opacity: 0.13, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(g.x, 0.012, g.z + 0.08);
    boardGroup.add(contact);
  }

  // ------------------------------------------------------------------ effects
  const sparkPool = [];
  const dotPool = [];

  function makePool(pool, tex, count) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0, depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.scale.set(0.2, 0.2, 1);
      fxGroup.add(sprite);
      pool.push({
        sprite, mat, active: false, t: 0, life: 1, size: 0.2,
        gravity: 7, vel: new THREE.Vector3()
      });
    }
  }

  function initParticlePools() {
    makePool(sparkPool, A.get('spark'), 90);
    makePool(dotPool, A.get('dot'), 45);
  }

  function emit(x, y, z, opts) {
    opts = opts || {};
    const pool = opts.kind === 'dot' ? dotPool : sparkPool;
    const count = opts.count == null ? 8 : opts.count;
    const speed = opts.speed == null ? 1.9 : opts.speed;
    const life = opts.life == null ? 0.6 : opts.life;
    const size = opts.size == null ? 0.19 : opts.size;
    const gravity = opts.gravity == null ? 6 : opts.gravity;
    const up = opts.up == null ? 1.2 : opts.up;
    const color = opts.color == null ? 0xffffff : opts.color;
    for (let i = 0; i < count; i++) {
      let p = null;
      for (let k = 0; k < pool.length; k++) {
        if (!pool[k].active) { p = pool[k]; break; }
      }
      if (!p) p = pool[0];
      p.active = true;
      p.t = 0;
      p.life = life * randRange(0.65, 1.2);
      p.size = size * randRange(0.65, 1.25);
      p.gravity = gravity;
      const a = rnd() * TAU;
      const s = speed * randRange(0.4, 1.1);
      p.vel.set(Math.cos(a) * s, up * randRange(0.4, 1.2), Math.sin(a) * s);
      p.sprite.position.set(x, y, z);
      p.sprite.scale.set(p.size, p.size, 1);
      p.mat.color.set(color);
      p.mat.opacity = 1;
      p.sprite.visible = true;
    }
  }

  function updateParticles(dt) {
    [sparkPool, dotPool].forEach(pool => {
      pool.forEach(p => {
        if (!p.active) return;
        p.t += dt;
        const k = p.t / p.life;
        if (k >= 1) {
          p.active = false;
          p.sprite.visible = false;
          return;
        }
        p.vel.y -= p.gravity * dt;
        p.sprite.position.addScaledVector(p.vel, dt);
        const shrink = 1 - k * 0.45;
        p.sprite.scale.set(p.size * shrink, p.size * shrink, 1);
        p.mat.opacity = Math.pow(1 - k, 1.25);
      });
    });
  }

  // ------------------------------------------------------------------ health bars
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function makeBar(boss) {
    const w = boss ? 128 : 76;
    const h = boss ? 18 : 13;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 2;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(boss ? 1.4 : 0.72, boss ? 0.2 : 0.125, 1);
    return { sprite, tex, ctx, w, h, boss };
  }

  function drawBar(bar, ratio) {
    const ctx = bar.ctx, w = bar.w, h = bar.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(47,59,53,0.55)';
    roundRect(ctx, 1, 1, w - 2, h - 2, h / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,231,0.92)';
    roundRect(ctx, 2.5, 2.5, w - 5, h - 5, (h - 5) / 2);
    ctx.fill();
    const r = clamp(ratio, 0, 1);
    if (r > 0) {
      ctx.fillStyle = r > 0.52 ? '#7cc24b' : r > 0.26 ? '#ffce55' : '#f0546a';
      roundRect(ctx, 3.5, 3.5, Math.max(1, (w - 7) * r), h - 7, (h - 7) / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      roundRect(ctx, 4.5, 4.5, Math.max(1, (w - 9) * r), Math.max(1, (h - 9) * 0.45), 2);
      ctx.fill();
    }
    bar.tex.needsUpdate = true;
  }

  const BAR_Y = { snail: 1.02, wasp: 1.28, beetle: 1.08, queen: 2.35 };

  function updateBar(e) {
    if (!e.bar) return;
    drawBar(e.bar, e.hp / e.maxHp);
    e.bar.sprite.visible = !!e.def.boss || e.hp < e.maxHp;
  }

  // ------------------------------------------------------------------ enemies
  function spawnEnemy(type, hpMul, bossHp, speedMul) {
    const def = CFG.enemies[type];
    if (!def) return;
    const hp = Math.max(1, Math.round(def.boss && bossHp ? bossHp : def.hp * hpMul));
    const model = M.buildEnemy(type, !!def.boss);
    model.scale.setScalar(def.scale || 1);
    const start = samplePath(0);
    model.position.set(start.x, ENEMY_Y, start.z);
    entityGroup.add(model);

    const shadow = contactShadow(def.boss ? 0.62 : 0.29, def.boss ? 0.46 : 0.22);
    shadow.position.set(start.x, PATH_RISE + 0.006, start.z);
    entityGroup.add(shadow);

    const bar = makeBar(def.boss);
    bar.sprite.visible = false;
    fxGroup.add(bar.sprite);

    const ice = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 22), new THREE.MeshBasicMaterial({
      color: 0xc9c2ff, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide
    }));
    ice.rotation.x = -Math.PI / 2;
    ice.position.set(start.x, PATH_RISE + 0.008, start.z);
    ice.visible = false;
    entityGroup.add(ice);

    const e = {
      type, def, hp, maxHp: hp,
      dist: 0, x: start.x, z: start.z,
      model, bar, ice, shadow,
      slowUntil: 0, slowMul: 1, slowed: false,
      dead: false,
      speedMul: speedMul || 1,
      phase: rnd() * 10,
      flyY: def.flying ? 0.16 : 0,
      barY: BAR_Y[type] || 1
    };
    e.baseBarY = e.barY;
    S.enemies.push(e);
    updateBar(e);
    emit(start.x, 0.12, start.z, { count: 5, color: 0xd8c4a8, speed: 1.1, size: 0.16, life: 0.5, kind: 'dot', up: 0.7 });

    if (def.boss) {
      showBanner('Boss', 'The Queen Wasp', true);
      AudioFX.boss();
      S.shake = 0.55;
    }
  }

  function setSlowVisual(e, on) {
    if (e.slowed === on) return;
    e.slowed = on;
    e.ice.visible = on;
    if (on) {
      emit(e.x, 0.3, e.z, { count: 4, color: 0xc9c2ff, speed: 0.9, size: 0.15, life: 0.45, kind: 'spark', up: 0.8 });
    }
  }

  function damageEnemy(e, amount) {
    if (!e || e.dead) return;
    e.hp -= amount;
    S.damageDealt += Math.min(amount, Math.max(0, e.hp + amount));
    updateBar(e);
    if (e.hp <= 0) {
      killEnemy(e);
    } else {
      emit(e.x, (e.flyY || 0) + 0.45, e.z, {
        count: 3, color: e.def.color, speed: 1.2, size: 0.12, life: 0.35, up: 0.8
      });
      AudioFX.hit();
    }
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    S.kills++;
    const reward = e.def.reward;
    S.coins += reward;
    S.earned += reward;
    const color = e.def.color;
    emit(e.x, (e.flyY || 0) + 0.4, e.z, { count: e.def.boss ? 34 : 11, color, speed: e.def.boss ? 3.6 : 2.2, size: e.def.boss ? 0.3 : 0.2, life: 0.75, up: 1.6 });
    emit(e.x, (e.flyY || 0) + 0.3, e.z, { count: e.def.boss ? 16 : 6, color: 0xfff8e7, speed: 1.4, size: 0.22, life: 0.6, kind: 'dot', up: 1.1 });
    floater('+' + reward, e.x, (e.flyY || 0) + 0.9, e.z, false);
    if (e.def.boss) {
      S.shake = 0.8;
      showBanner('Victory', 'The Queen is beaten', true);
    }
    removeEnemy(e);
    AudioFX.coin();
    updateHUD();
    syncWaveUI();
  }

  function removeEnemy(e) {
    const idx = S.enemies.indexOf(e);
    if (idx >= 0) S.enemies.splice(idx, 1);
    if (e.model) {
      entityGroup.remove(e.model);
      disposeObject(e.model);
    }
    if (e.bar) {
      fxGroup.remove(e.bar.sprite);
      e.bar.tex.dispose();
      e.bar.sprite.material.dispose();
    }
    if (e.ice) {
      entityGroup.remove(e.ice);
      e.ice.geometry.dispose();
      e.ice.material.dispose();
    }
    if (e.shadow) {
      entityGroup.remove(e.shadow);
      e.shadow = null;
    }
  }

  function disposeObject(obj) {
    obj.traverse(o => {
      if (o.isMesh) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => { if (m && m.dispose) m.dispose(); });
        }
      }
    });
  }

  // ------------------------------------------------------------------ projectiles
  function makePeaMesh() {
    const g = new THREE.Group();
    const pea = M.mesh(new THREE.SphereGeometry(0.085, 7, 5), M.lam(0x8ccd60));
    g.add(pea);
    const shine = M.mesh(new THREE.SphereGeometry(0.03, 5, 4), M.basic(0xeaffd8), false, false);
    shine.position.set(-0.025, 0.03, 0.06);
    g.add(shine);
    return g;
  }

  function makeMelonMesh() {
    const g = new THREE.Group();
    const body = M.mesh(new THREE.SphereGeometry(0.17, 8, 6), M.lam(0x73b84f));
    body.scale.z = 1.12;
    g.add(body);
    for (let i = 0; i < 3; i++) {
      const stripe = M.mesh(new THREE.TorusGeometry(0.155, 0.016, 4, 9), M.lam(0x4b8a3e));
      stripe.rotation.x = Math.PI / 2;
      stripe.position.z = -0.1 + i * 0.1;
      stripe.scale.set(1, 1, 0.85);
      g.add(stripe);
    }
    return g;
  }

  // ------------------------------------------------------------------ simulation
  function update(dt) {
    if (!S.started || S.paused || S.over) return;
    S.time += dt;
    S.tick++;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.8);
    if (S.goalShake > 0) S.goalShake = Math.max(0, S.goalShake - dt * 1.8);
    S.waveClock += dt;

    updateSpawns();
    updateEnemies(dt);
    updateTowers(dt);
    updateProjectiles(dt);
    updatePulses(dt);
    updateParticles(dt);

    if (S.waveActive && !S.spawns.length && !S.enemies.length) completeWave();
  }

  function updateSpawns() {
    let spawned = 0;
    while (S.spawns.length && S.spawns[0].t <= S.waveClock) {
      const sp = S.spawns.shift();
      spawnEnemy(sp.type, sp.hpMul, sp.bossHp, sp.speedMul);
      spawned++;
    }
    if (spawned) syncWaveUI();
  }

  function updateEnemies(dt) {
    for (let i = S.enemies.length - 1; i >= 0; i--) {
      const e = S.enemies[i];
      if (!e || e.dead) continue;

      const slowed = e.slowUntil > S.time;
      if (slowed !== e.slowed) setSlowVisual(e, slowed);
      if (!slowed) e.slowMul = 1;

      const speed = e.def.speed * (slowed ? e.slowMul : 1) * (e.def.boss ? 1 : (e.speedMul || 1));
      e.dist += speed * dt;
      const p = samplePath(e.dist);
      e.x = p.x; e.z = p.z;

      const bob = e.def.flying ? Math.sin((S.time + e.phase) * 6.5) * 0.055 : Math.sin((S.time + e.phase) * 3.1) * 0.012;
      e.model.position.set(p.x, ENEMY_Y + (e.flyY || 0) + bob, p.z);
      e.model.rotation.y = p.angle;

      animateEnemy(e, dt);
      e.bar.sprite.position.set(p.x, e.baseBarY + 0.04 + (e.flyY || 0) + bob, p.z);
      e.ice.position.set(p.x, PATH_RISE + 0.008, p.z);
      e.shadow.position.set(p.x, PATH_RISE + 0.006, p.z);

      if (e.dist >= PATH_LEN) leakEnemy(e);
    }
  }

  function animateEnemy(e, dt) {
    const u = e.model.userData || {};
    const t = S.time + e.phase;
    if (e.type === 'snail') {
      if (u.head) u.head.rotation.x = Math.sin(t * 2.2) * 0.07;
      if (u.shell) u.shell.rotation.z = Math.sin(t * 1.7) * 0.06;
    } else if (e.type === 'wasp' || e.type === 'queen') {
      if (u.wings) {
        u.wings.forEach((w, i) => {
          w.rotation.z = (i === 0 ? -0.12 : 0.12) + Math.sin(t * 34) * 0.5;
        });
      }
      if (u.body) u.body.rotation.z = Math.sin(t * 3.2) * 0.08;
    } else if (e.type === 'beetle') {
      if (u.body) {
        u.body.rotation.z = Math.sin(t * 5.5) * 0.05;
        u.body.position.y = 0.26 + Math.abs(Math.sin(t * 5.5)) * 0.025;
      }
    }
  }

  function leakEnemy(e) {
    if (!e || e.dead) return;
    const leak = e.def.leak || 1;
    const goal = worldOf(CFG.goal.c, CFG.goal.r);
    e.dead = true;
    removeEnemy(e);
    S.lives -= leak;
    S.leaks++;
    S.goalShake = 1;
    S.shake = Math.max(S.shake, 0.5);
    flashScreen();
    AudioFX.leak();
    emit(goal.x, 0.8, goal.z, { count: 12, color: 0xf0546a, speed: 2.2, size: 0.23, life: 0.8, up: 1.3 });
    floater('-' + leak, goal.x, 1.9, goal.z, true);
    if (S.lives <= 0) {
      S.lives = 0;
      updateHUD();
      syncWaveUI();
      endRun(false);
      return;
    }
    updateHUD();
    syncWaveUI();
  }

  function towerStats(t) {
    const def = CFG.towers[t.type];
    return def.levels[clamp(t.level, 0, def.levels.length - 1)];
  }

  function investedFor(type, level) {
    const def = CFG.towers[type];
    let total = def.cost;
    for (let i = 0; i < level; i++) total += def.levels[i].upgrade || 0;
    return total;
  }

  function enemiesInRange(t, range) {
    const rr = range + 0.12;
    const r2 = rr * rr;
    const out = [];
    for (let i = 0; i < S.enemies.length; i++) {
      const e = S.enemies[i];
      if (e.dead) continue;
      const dx = e.x - t.x, dz = e.z - t.z;
      if (dx * dx + dz * dz <= r2) out.push(e);
    }
    return out;
  }

  function furthest(list) {
    let best = null;
    for (let i = 0; i < list.length; i++) {
      if (!best || list[i].dist > best.dist) best = list[i];
    }
    return best;
  }

  function bestCluster(list, splash) {
    let best = null, bestCount = -1;
    const r2 = (splash + 0.3) * (splash + 0.3);
    for (let i = 0; i < list.length; i++) {
      let count = 0;
      for (let j = 0; j < list.length; j++) {
        const dx = list[i].x - list[j].x, dz = list[i].z - list[j].z;
        if (dx * dx + dz * dz <= r2) count++;
      }
      if (count > bestCount || (count === bestCount && best && list[i].dist > best.dist)) {
        best = list[i];
        bestCount = count;
      }
    }
    return best;
  }

  function updateTowers(dt) {
    S.towers.forEach(t => {
      t.cooldown -= dt;
      const stats = towerStats(t);

      if (t.type === 'frost') {
        if (t.cooldown <= 0) {
          const list = enemiesInRange(t, stats.range);
          if (list.length) {
            frostPulse(t, stats, list);
            t.cooldown = stats.cooldown;
          }
        }
      } else {
        const list = enemiesInRange(t, stats.range);
        if (list.length) {
          const target = t.type === 'melon' ? bestCluster(list, stats.splash || 0.8) : furthest(list);
          if (target) {
            aimTower(t, target, dt);
            if (t.cooldown <= 0) {
              if (t.type === 'melon') fireMelon(t, target, stats);
              else firePea(t, target, stats);
              t.cooldown = stats.cooldown;
            }
          }
        }
      }
      animateTower(t, dt);
    });
  }

  function aimTower(t, target, dt) {
    const u = t.model.userData || {};
    const desired = Math.atan2(target.x - t.x, target.z - t.z);
    if (t.type === 'pea' && u.head) {
      u.head.rotation.y = lerpAngle(u.head.rotation.y, desired, clamp(dt * 12, 0, 1));
    } else if (t.type === 'melon') {
      t.model.rotation.y = lerpAngle(t.model.rotation.y, desired, clamp(dt * 4.5, 0, 1));
    }
  }

  function firePea(t, target, stats) {
    const u = t.model.userData || {};
    if (u.muzzle) u.muzzle.getWorldPosition(tmpVec);
    else tmpVec.set(t.x, 0.6, t.z);
    const mesh = makePeaMesh();
    mesh.position.copy(tmpVec);
    fxGroup.add(mesh);
    S.projectiles.push({
      kind: 'pea', mesh,
      x: tmpVec.x, y: tmpVec.y, z: tmpVec.z,
      tx: target.x, ty: (target.flyY || 0) + 0.3, tz: target.z,
      target, damage: stats.damage, speed: stats.speed, life: 3
    });
    t.anim.squash = 1;
    emit(tmpVec.x, tmpVec.y, tmpVec.z, { count: 2, color: 0xd8f5b8, speed: 0.7, size: 0.09, life: 0.22, up: 0.4 });
    AudioFX.shoot();
  }

  function fireMelon(t, target, stats) {
    const u = t.model.userData || {};
    if (u.muzzle) u.muzzle.getWorldPosition(tmpVec);
    else tmpVec.set(t.x, 0.8, t.z);
    const dist = Math.hypot(target.x - t.x, target.z - t.z);
    const mesh = makeMelonMesh();
    mesh.position.copy(tmpVec);
    fxGroup.add(mesh);
    S.projectiles.push({
      kind: 'melon', mesh,
      sx: tmpVec.x, sy: tmpVec.y, sz: tmpVec.z,
      tx: target.x, tz: target.z,
      t: 0, dur: clamp(dist / stats.speed, 0.45, 1.45),
      height: 0.9 + dist * 0.24,
      damage: stats.damage, splash: stats.splash
    });
    t.anim.armT = 0;
    AudioFX.melon();
  }

  function frostPulse(t, stats, list) {
    list.forEach(e => {
      if (e.dead) return;
      damageEnemy(e, stats.damage);
      if (!e.dead) applySlow(e, stats);
    });
    const mat = new THREE.MeshBasicMaterial({ color: 0xc9c2ff, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 56), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(t.x, 0.07, t.z);
    mesh.scale.set(0.16, 0.16, 0.16);
    fxGroup.add(mesh);
    S.pulses.push({ mesh, mat, t: 0, dur: 0.55, radius: stats.range });
    t.anim.pulse = 1;
    AudioFX.frost();
  }

  function applySlow(e, stats) {
    if (S.time < e.slowUntil) e.slowMul = Math.min(e.slowMul, stats.slow);
    else e.slowMul = stats.slow;
    e.slowUntil = Math.max(e.slowUntil, S.time + stats.slowTime);
  }

  function animateTower(t, dt) {
    const u = t.model.userData || {};
    const age = S.time - t.born;
    if (age < 0.42) {
      const k = easeOut(clamp(age / 0.42, 0, 1));
      t.model.scale.setScalar(0.55 + 0.45 * k);
    } else if (t.model.scale.x !== 1) {
      t.model.scale.setScalar(1);
    }

    if (t.type === 'pea' && u.head) {
      u.head.position.y = 0.52 + Math.sin((S.time + (t.phase || 0)) * 2.1) * 0.012;
      t.anim.squash = Math.max(0, (t.anim.squash || 0) - dt * 5.2);
      const q = t.anim.squash;
      u.head.scale.set(1 + q * 0.16, 1 - q * 0.2, 1 + q * 0.16);
    } else if (t.type === 'melon' && u.arm) {
      t.anim.armT = (t.anim.armT || 99) + dt;
      const k = clamp(t.anim.armT / 0.38, 0, 1);
      u.arm.rotation.x = (u.baseArm || -0.32) - Math.sin(k * Math.PI) * 0.72;
    } else if (t.type === 'frost') {
      if (u.flower) u.flower.rotation.y += dt * 0.42;
      if (u.shards) u.shards.rotation.y -= dt * 0.7;
      t.anim.pulse = Math.max(0, (t.anim.pulse || 0) - dt * 2.8);
      if (u.flower) {
        const s = 1 + t.anim.pulse * 0.22;
        u.flower.scale.setScalar(s);
      }
    }
  }

  function updateProjectiles(dt) {
    for (let i = S.projectiles.length - 1; i >= 0; i--) {
      const p = S.projectiles[i];
      let dead = false;

      if (p.kind === 'pea') {
        p.life -= dt;
        if (p.target && !p.target.dead) {
          p.tx = p.target.x;
          p.ty = (p.target.flyY || 0) + 0.3;
          p.tz = p.target.z;
        }
        const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > 0.0001) {
          const step = Math.min(d, p.speed * dt);
          p.x += (dx / d) * step;
          p.y += (dy / d) * step;
          p.z += (dz / d) * step;
        }
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.x += dt * 9;
        p.mesh.rotation.z += dt * 7;

        let hit = null;
        for (let j = 0; j < S.enemies.length; j++) {
          const e = S.enemies[j];
          if (e.dead) continue;
          const ex = e.x - p.x;
          const ey = ((e.flyY || 0) + 0.32) - p.y;
          const ez = e.z - p.z;
          const rr = (e.def.radius || 0.3) * 0.85 + 0.14;
          if (ex * ex + ey * ey + ez * ez <= rr * rr) { hit = e; break; }
        }
        if (hit) {
          damageEnemy(hit, p.damage);
          emit(p.x, p.y, p.z, { count: 4, color: 0xb9e986, speed: 1.3, size: 0.12, life: 0.32, up: 0.7 });
          dead = true;
        } else if (p.life <= 0 || d < 0.05) {
          dead = true;
        }
      } else if (p.kind === 'melon') {
        p.t += dt;
        const k = clamp(p.t / p.dur, 0, 1);
        const x = lerp(p.sx, p.tx, k);
        const z = lerp(p.sz, p.tz, k);
        const y = lerp(p.sy, 0.16, k) + 4 * p.height * k * (1 - k);
        p.mesh.position.set(x, y, z);
        p.mesh.rotation.x += dt * 7;
        p.mesh.rotation.z += dt * 4;
        if (k >= 1) {
          melonImpact(p.tx, p.tz, p.damage, p.splash);
          dead = true;
        }
      }

      if (dead) {
        fxGroup.remove(p.mesh);
        disposeObject(p.mesh);
        S.projectiles.splice(i, 1);
      }
    }
  }

  function melonImpact(x, z, damage, splash) {
    emit(x, 0.22, z, { count: 14, color: 0x73b84f, speed: 2.2, size: 0.22, life: 0.6, up: 1.4 });
    emit(x, 0.16, z, { count: 6, color: 0xfff8e7, speed: 1.5, size: 0.24, life: 0.5, kind: 'dot', up: 1 });
    const list = S.enemies.slice();
    list.forEach(e => {
      if (e.dead) return;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= splash + (e.def.radius || 0.3) * 0.4) {
        const falloff = 1 - clamp(d / (splash + 0.001), 0, 1) * 0.35;
        damageEnemy(e, damage * falloff);
      }
    });
    AudioFX.splash();
  }

  function updatePulses(dt) {
    for (let i = S.pulses.length - 1; i >= 0; i--) {
      const p = S.pulses[i];
      p.t += dt;
      const k = p.t / p.dur;
      if (k >= 1) {
        fxGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mat.dispose();
        S.pulses.splice(i, 1);
        continue;
      }
      const s = easeOut(k) * p.radius;
      p.mesh.scale.set(s, s, s);
      p.mat.opacity = (1 - k) * 0.72;
    }
  }

  // ------------------------------------------------------------------ waves
  function startNextWave() {
    if (!S.started || S.over || S.waveActive) return false;
    const n = S.completed + 1;
    if (n > MAX_WAVE) return false;
    const wave = CFG.waves[n - 1];
    if (!wave) return false;

    S.waveActive = true;
    S.currentWave = n;
    S.waveClock = 0;
    S.waveTotal = 0;
    S.spawns = [];
    wave.groups.forEach(g => {
      for (let i = 0; i < g.count; i++) {
        S.spawns.push({ t: g.delay + i * g.gap, type: g.type, hpMul: wave.hpMul, bossHp: wave.bossHp, speedMul: wave.speedMul });
      }
      S.waveTotal += g.count;
    });
    S.spawns.sort((a, b) => a.t - b.t);
    S.coins += wave.bonus;
    S.earned += wave.bonus;

    if (S.placement) {
      S.placement = null;
      if (plotMat) plotMat.opacity = 0;
      dom.towerCards.forEach(card => card.setAttribute('aria-pressed', 'false'));
      if (hoverMesh) hoverMesh.visible = false;
    }

    const copy = [
      ['Wave ' + n + ' of ' + MAX_WAVE, 'Here come the snails'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'Buzzing overhead'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'A proper picnic'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'Beetles on the path'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'The swarm thickens'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'Wings and shells'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'Hold the line'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'A yellow cloud'],
      ['Wave ' + n + ' of ' + MAX_WAVE, 'Everything at once'],
      ['Final wave', 'The Queen arrives']
    ][n - 1];

    showBanner(copy[0], copy[1], !!wave.boss);
    AudioFX.wave();
    updateHUD();
    updateWaveUI();
    return true;
  }

  function completeWave() {
    if (!S.waveActive || S.over) return;
    const n = S.currentWave;
    S.waveActive = false;
    S.currentWave = 0;
    S.completed = Math.max(S.completed, n);
    setBest(S.completed);

    if (n >= MAX_WAVE) {
      endRun(true);
      return;
    }

    const lines = [
      'Take a breath — plant something new.',
      'The path is quiet for a moment.',
      'Spend those coins while you can.',
      'A good time to grow a few flowers.',
      'The garden holds. For now.',
      'Wipe your brow and count your coins.',
      'The next lot are already on their way.',
      'Almost there — dig in.',
      'One more wave. Make it count.'
    ];
    showBanner('Wave ' + n + ' cleared', lines[n - 1], false);
    AudioFX.wave();
    saveGame();
    updateHUD();
    updateWaveUI();
  }

  function endRun(win) {
    if (S.over) return;
    S.over = true;
    S.win = !!win;
    S.paused = true;
    S.placement = null;
    S.selectedTower = null;
    if (plotMat) plotMat.opacity = 0;
    dom.towerCards.forEach(card => card.setAttribute('aria-pressed', 'false'));
    hidePanel();
    hideRange();
    storeRemove(SAVE_KEY);
    if (win) setBest(MAX_WAVE);
    else setBest(S.completed);
    updateHUD();
    updateWaveUI();
    if (win) AudioFX.win();
    else AudioFX.lose();
    const delay = win ? 900 : 750;
    setTimeout(() => showEnd(win), delay);
  }

  // ------------------------------------------------------------------ tower actions
  function buildTower(c, r, type, level, opts) {
    opts = opts || {};
    const key = tileKey(c, r);
    if (!BUILDABLE.has(key) || S.towers.has(key)) return null;
    const def = CFG.towers[type];
    if (!def) return null;
    level = clamp(level == null ? 0 : level, 0, def.levels.length - 1);
    const cost = def.cost;
    if (!opts.free) {
      if (S.coins < cost) {
        if (!opts.silent) {
          toast('Need ' + (cost - S.coins) + ' more coins for that plant.');
          AudioFX.nope();
        }
        return null;
      }
      S.coins -= cost;
    }

    const model = M.buildTower(type, level);
    const w = worldOf(c, r);
    model.position.set(w.x, 0.02, w.z);
    model.rotation.y = rnd() * 0.5 - 0.25;
    entityGroup.add(model);

    const shadow = contactShadow(0.34, 0.25);
    shadow.position.set(w.x, 0.016, w.z);
    entityGroup.add(shadow);

    const tower = {
      c, r, type, level, x: w.x, z: w.z,
      cooldown: randRange(0.15, 0.5),
      invested: investedFor(type, level),
      model, shadow,
      born: S.time - (opts.restore ? 5 : 0),
      phase: rnd() * 8,
      anim: { squash: 0, armT: 99, pulse: 0 }
    };
    S.towers.set(key, tower);

    if (!opts.restore) {
      emit(w.x, 0.18, w.z, { count: 10, color: 0xd9c3a0, speed: 1.7, size: 0.2, life: 0.5, kind: 'dot', up: 1.2 });
      emit(w.x, 0.4, w.z, { count: 5, color: 0xb9e986, speed: 1.1, size: 0.16, life: 0.5, up: 1.1 });
      if (!opts.silent) AudioFX.build();
    }
    updateHUD();
    if (!S.waveActive && !opts.silent) saveGame();
    return tower;
  }

  function setTowerLevel(t, level) {
    const def = CFG.towers[t.type];
    const old = t.model;
    const pos = old.position.clone();
    const rot = old.rotation.y;
    entityGroup.remove(old);
    disposeObject(old);
    const model = M.buildTower(t.type, level);
    model.position.copy(pos);
    model.rotation.y = rot;
    entityGroup.add(model);
    t.model = model;
    t.level = level;
    t.born = S.time;
    t.anim = { squash: 1, armT: 99, pulse: 1 };
    if (t.anim) {
      const u = model.userData || {};
      if (t.type === 'melon' && u.arm) u.arm.rotation.x = u.baseArm || -0.32;
    }
  }

  function upgradeTower(t, silent) {
    if (!t) return false;
    const def = CFG.towers[t.type];
    if (t.level >= def.levels.length - 1) {
      if (!silent) toast('This plant is fully grown.');
      return false;
    }
    const cost = def.levels[t.level].upgrade;
    if (S.coins < cost) {
      if (!silent) {
        toast('Need ' + (cost - S.coins) + ' more coins to grow it.');
        AudioFX.nope();
      }
      return false;
    }
    S.coins -= cost;
    t.invested += cost;
    setTowerLevel(t, t.level + 1);
    const u = t.model.userData || {};
    emit(t.x, 0.55, t.z, { count: 12, color: 0xffe9a3, speed: 1.7, size: 0.18, life: 0.65, up: 1.7 });
    emit(t.x, 0.3, t.z, { count: 6, color: 0xb9e986, speed: 1.2, size: 0.2, life: 0.55, up: 1.2 });
    if (!silent) AudioFX.upgrade();
    updateHUD();
    if (S.selectedTower === t) openPanel(t);
    if (!S.waveActive && !silent) saveGame();
    return true;
  }

  function sellTower(t) {
    if (!t) return;
    const refund = Math.floor(t.invested * CFG.economy.sellRate);
    S.coins += refund;
    const key = tileKey(t.c, t.r);
    S.towers.delete(key);
    entityGroup.remove(t.model);
    disposeObject(t.model);
    if (t.shadow) {
      entityGroup.remove(t.shadow);
      t.shadow = null;
    }
    emit(t.x, 0.35, t.z, { count: 12, color: 0x9fd47a, speed: 1.8, size: 0.2, life: 0.6, up: 1.3 });
    floater('+' + refund, t.x, 0.9, t.z, false);
    toast('Dug up for ' + refund + ' coins.');
    AudioFX.coin();
    if (S.selectedTower === t) clearSelection();
    updateHUD();
    if (!S.waveActive) saveGame();
  }

  // ------------------------------------------------------------------ ambience & visuals
  function updateAmbient(dt) {
    ambientTime += dt;
    clouds.forEach(c => {
      c.position.x = c.userData.baseX + Math.sin(ambientTime * 0.16 + c.userData.phase) * c.userData.drift;
      c.position.y = c.userData.baseY + Math.sin(ambientTime * 0.3 + c.userData.phase) * 0.08;
    });
    pollen.forEach(p => {
      const t = ambientTime * p.speed + p.phase;
      p.sprite.position.set(
        p.baseX + Math.sin(t) * p.drift,
        p.baseY + Math.sin(t * 1.6 + p.phase) * p.sway,
        p.baseZ + Math.cos(t * 0.8 + p.phase) * p.drift
      );
      p.mat.opacity = p.baseOpacity * (0.6 + 0.4 * Math.sin(t * 2.1 + p.phase));
    });
    butterflies.forEach((b, i) => {
      const t = ambientTime * 0.55 + b.userData.phase;
      const r = b.userData.radius;
      b.position.set(
        b.userData.cx + Math.cos(t) * r,
        1.45 + Math.sin(t * 2.2) * 0.22,
        b.userData.cz + Math.sin(t) * r * 0.72
      );
      b.rotation.y = -t + Math.PI / 2;
      if (b.userData.wings) {
        b.userData.wings.forEach((w, k) => {
          w.rotation.z = (k ? 1 : -1) * (0.25 + Math.sin(ambientTime * 21 + i) * 0.55);
        });
      }
    });
    if (goalModel) {
      goalModel.position.y = 0.02 + Math.sin(ambientTime * 1.35) * 0.012;
      if (goalModel.userData.halo) goalModel.userData.halo.rotation.z += dt * 0.35;
      if (goalModel.userData.crown) goalModel.userData.crown.rotation.y = Math.sin(ambientTime * 0.8) * 0.06;
    }
    if (plotMat) plotMat.opacity = S.placement ? (0.46 + Math.sin(ambientTime * 3.6) * 0.12) : 0;
  }

  function updateVisuals() {
    if (S.shake > 0) {
      worldGroup.position.set(Math.sin(S.time * 74) * 0.04 * S.shake, 0, Math.cos(S.time * 61) * 0.03 * S.shake);
    } else if (worldGroup.position.x !== 0 || worldGroup.position.z !== 0) {
      worldGroup.position.set(0, 0, 0);
    }

    if (goalModel) {
      if (S.goalShake > 0) {
        goalModel.rotation.z = Math.sin(S.time * 52) * 0.07 * S.goalShake;
        const s = 1 + Math.sin(S.time * 40) * 0.025 * S.goalShake;
        goalModel.scale.setScalar(s);
      } else if (goalModel.rotation.z !== 0 || goalModel.scale.x !== 1) {
        goalModel.rotation.z = 0;
        goalModel.scale.setScalar(1);
      }
    }

    if (rangeGroup && S.selectedTower) {
      rangeGroup.visible = true;
      const stats = towerStats(S.selectedTower);
      rangeFill.scale.set(stats.range, stats.range, 1);
      rangeEdge.scale.set(stats.range, stats.range, 1);
      const pulse = 0.55 + Math.sin(S.time * 4.2) * 0.12;
      rangeEdge.material.opacity = pulse;
      rangeFill.material.opacity = 0.06 + Math.sin(S.time * 4.2) * 0.02;
    } else if (rangeGroup) {
      rangeGroup.visible = false;
    }
  }

  // ------------------------------------------------------------------ HUD
  let lastHud = { coins: null, lives: null, wave: null };

  function bump(node) {
    if (!node) return;
    node.classList.remove('bump');
    void node.offsetWidth;
    node.classList.add('bump');
    setTimeout(() => node.classList.remove('bump'), 380);
  }

  function updateHUD() {
    if (!dom.coinsVal) return;
    if (lastHud.coins !== S.coins) {
      setText(dom.coinsVal, S.coins);
      if (lastHud.coins != null) bump(dom.coinsVal);
      lastHud.coins = S.coins;
    }
    if (lastHud.lives !== S.lives) {
      setText(dom.livesVal, S.lives);
      const stat = dom.livesVal.closest ? dom.livesVal.closest('.stat') : null;
      if (stat) stat.classList.toggle('low', S.lives <= 3);
      if (lastHud.lives != null) bump(dom.livesVal);
      lastHud.lives = S.lives;
    }
    const shownWave = S.waveActive
      ? S.currentWave
      : Math.min(S.completed + (S.completed < MAX_WAVE ? 1 : 0), MAX_WAVE);
    if (lastHud.wave !== shownWave) {
      setText(dom.waveVal, shownWave + '/' + MAX_WAVE);
      lastHud.wave = shownWave;
    }

    dom.towerCards.forEach(card => {
      const type = card.getAttribute('data-type');
      const def = CFG.towers[type];
      if (!def) return;
      card.classList.toggle('cant-afford', S.coins < def.cost);
      card.setAttribute('aria-pressed', S.placement === type ? 'true' : 'false');
      const cost = card.querySelector('.tc-cost');
      if (cost && cost.lastChild && cost.lastChild.nodeType === 3) {
        cost.lastChild.nodeValue = String(def.cost);
      }
    });

    if (S.selectedTower && S.towers.get(tileKey(S.selectedTower.c, S.selectedTower.r)) === S.selectedTower) {
      updatePanel();
    }
    updateSpeedUI();
  }

  function updateSpeedUI() {
    setText(dom.speedVal, S.speed + '×');
    dom.speedBtn.setAttribute('aria-pressed', S.speed === 2 ? 'true' : 'false');
    dom.speedBtn.setAttribute('aria-label', S.speed === 2 ? 'Use normal speed' : 'Use double speed');
  }

  function updateWaveUI() {
    if (!dom.waveBar) return;
    const active = S.waveActive && !S.over;
    dom.waveBar.classList.toggle('is-wave', active);
    dom.nextWave.classList.toggle('is-hidden', active);
    dom.waveProgress.classList.toggle('is-hidden', !active);

    if (active) {
      syncWaveUI();
      return;
    }

    const n = Math.min(S.completed + 1, MAX_WAVE);
    const wave = CFG.waves[n - 1] || CFG.waves[MAX_WAVE - 1];
    const complete = S.completed >= MAX_WAVE;

    dom.nextWave.classList.remove('is-hidden');
    dom.nextWave.disabled = complete || S.over;
    dom.nextWave.classList.toggle('boss-wave', !!(wave && wave.boss) && !complete);
    dom.nextWaveMain.textContent = complete ? 'Garden saved' : (n === MAX_WAVE ? 'Final wave' : 'Next wave');
    dom.nextWaveSub.textContent = complete
      ? 'All ' + MAX_WAVE + ' waves held'
      : 'Wave ' + n + ' · +' + wave.bonus;

    if (S.placement) {
      dom.waveHint.textContent = 'Tap a grassy plot to plant ' + CFG.towers[S.placement].name.toLowerCase();
    } else if (S.towers.size === 0) {
      dom.waveHint.textContent = 'Pick a plant, then tap a plot';
    } else if (S.lives <= 3) {
      dom.waveHint.textContent = 'Careful — the strawberry is fragile';
    } else {
      dom.waveHint.textContent = 'Ready when you are — call the next wave';
    }
  }

  function syncWaveUI() {
    if (!dom.wpFill) return;
    if (!S.waveActive) return;
    const total = S.waveTotal || 1;
    const left = S.enemies.length + S.spawns.length;
    const done = clamp(total - left, 0, total);
    setText(dom.wpLabel, 'Wave ' + S.currentWave);
    setText(dom.wpCount, done + ' / ' + total + ' pests');
    dom.wpFill.style.width = (done / total * 100).toFixed(1) + '%';
    dom.waveProgress.classList.toggle('danger', S.lives <= 3);
  }

  // ------------------------------------------------------------------ tower panel
  function iconMarkup(type) {
    const art = document.querySelector('.tower-card[data-type="' + type + '"] .tc-art');
    return art ? art.innerHTML : '';
  }

  function openPanel(t) {
    if (!t) return;
    S.selectedTower = t;
    const def = CFG.towers[t.type];
    const stats = towerStats(t);
    dom.towerPanel.classList.remove('is-hidden');
    dom.tpBadge.innerHTML = iconMarkup(t.type);
    dom.tpBadge.style.background = def.color + '2b';
    setText(dom.tpName, def.name);
    setText(dom.tpMeta, 'Lv ' + (t.level + 1) + ' · ' + stats.label);

    let line;
    if (t.type === 'melon') line = stats.damage + ' splash dmg · ' + stats.range.toFixed(1) + ' range';
    else if (t.type === 'frost') line = 'Slows to ' + Math.round(stats.slow * 100) + '% · ' + stats.range.toFixed(1) + ' range';
    else line = stats.damage + ' dmg · ' + stats.range.toFixed(1) + ' range · ' + stats.cooldown.toFixed(2) + 's';
    setText(dom.tpStats, line);

    const maxed = t.level >= def.levels.length - 1;
    const cost = maxed ? 0 : stats.upgrade;
    dom.upgradeBtn.textContent = maxed ? 'Fully grown' : 'Grow · ' + cost;
    dom.upgradeBtn.disabled = maxed || S.coins < cost || S.over;

    const refund = Math.floor(t.invested * CFG.economy.sellRate);
    dom.sellBtn.textContent = 'Dig up · +' + refund;
    dom.sellBtn.disabled = !!S.over;

    showRange(t);
  }

  function updatePanel() {
    const t = S.selectedTower;
    if (!t) return;
    const def = CFG.towers[t.type];
    const stats = towerStats(t);
    setText(dom.tpMeta, 'Lv ' + (t.level + 1) + ' · ' + stats.label);
    const maxed = t.level >= def.levels.length - 1;
    const cost = maxed ? 0 : stats.upgrade;
    dom.upgradeBtn.textContent = maxed ? 'Fully grown' : 'Grow · ' + cost;
    dom.upgradeBtn.disabled = maxed || S.coins < cost || S.over;
    dom.sellBtn.textContent = 'Dig up · +' + Math.floor(t.invested * CFG.economy.sellRate);
    dom.sellBtn.disabled = !!S.over;
  }

  function hidePanel() {
    if (dom.towerPanel) dom.towerPanel.classList.add('is-hidden');
  }

  function showRange(t) {
    if (!rangeGroup) return;
    rangeGroup.position.set(t.x, 0.055, t.z);
    const def = CFG.towers[t.type];
    rangeFill.material.color.set(def.color);
    rangeEdge.material.color.set(def.color);
    const stats = towerStats(t);
    rangeFill.scale.set(stats.range, stats.range, 1);
    rangeEdge.scale.set(stats.range, stats.range, 1);
    rangeGroup.visible = true;
  }

  function hideRange() {
    if (rangeGroup) rangeGroup.visible = false;
  }

  function clearSelection() {
    S.selectedTower = null;
    hidePanel();
    hideRange();
  }

  function selectTower(t) {
    S.placement = null;
    if (plotMat) plotMat.opacity = 0;
    if (hoverMesh) hoverMesh.visible = false;
    dom.towerCards.forEach(card => card.setAttribute('aria-pressed', 'false'));
    openPanel(t);
    updateWaveUI();
  }

  // ------------------------------------------------------------------ screens
  function showScreen(el) {
    if (el) el.classList.remove('is-hidden');
  }
  function hideScreen(el) {
    if (el) el.classList.add('is-hidden');
  }

  const WIN_MARK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8c7 0 12 4 14 10 5 2 8 7 8 13 0 12-13 24-22 29-9-5-22-17-22-29 0-6 3-11 8-13 2-6 7-10 14-10Z" fill="#F0546A" stroke="#2F3B35" stroke-width="3" stroke-linejoin="round"/><path d="M32 14c2 7 8 10 15 10-3 4-8 6-13 5 5 5 11 6 17 5-4 9-11 14-19 18-8-4-15-9-19-18 6 1 12 0 17-5-5 1-10-1-13-5 7 0 13-3 15-10Z" fill="#C2324A" opacity=".55"/><g fill="#FFEAA0" stroke="#C2324A" stroke-width="1.4"><ellipse cx="25" cy="25" rx="2" ry="3"/><ellipse cx="34" cy="22" rx="2" ry="3"/><ellipse cx="40" cy="31" rx="2" ry="3"/><ellipse cx="28" cy="37" rx="2" ry="3"/><ellipse cx="35" cy="42" rx="2" ry="3"/></g><path d="M32 14c-5-4-11-5-15-4 3 4 7 6 12 7M32 14c5-4 11-5 15-4-3 4-7 6-12 7" fill="#5FAF4A" stroke="#2F3B35" stroke-width="2" stroke-linejoin="round"/></svg>';
  const LOSE_MARK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 50c2-16 8-24 20-24 11 0 16 7 16 17 0 9-6 15-15 15-6 0-11-3-11-8 0-4 3-7 7-7 3 0 5 2 5 4" fill="none" stroke="#2F3B35" stroke-width="3.2" stroke-linecap="round"/><path d="M15 44c-4 1-7 4-8 8M19 32c-4-1-8 0-11 3" stroke="#2F3B35" stroke-width="3" stroke-linecap="round"/><circle cx="23" cy="22" r="10" fill="#F0546A" stroke="#2F3B35" stroke-width="3"/><path d="M18 24c2 2 4 2 6 0M21 19c-2-4-5-5-8-4 1 3 3 5 6 6" fill="none" stroke="#2F3B35" stroke-width="2" stroke-linecap="round"/></svg>';

  function showEnd(win) {
    if (!dom.endScreen) return;
    hideScreen(dom.menuScreen);
    hideScreen(dom.pauseScreen);
    dom.endMark.innerHTML = win ? WIN_MARK : LOSE_MARK;
    dom.endKicker.textContent = win ? 'The garden holds' : 'The garden falls quiet';
    dom.endTitle.textContent = win ? 'Garden saved!' : 'The last strawberry…';
    dom.endLede.textContent = win
      ? 'Every pest turned back. The last strawberry is safe and sound.'
      : 'The pests got through. The strawberry will regrow — try a different patch of flowers next time.';

    dom.endStats.replaceChildren();
    const stats = [
      [S.completed + '/' + MAX_WAVE, 'waves'],
      [S.kills, 'pests'],
      [S.earned, 'coins']
    ];
    stats.forEach(pair => {
      const box = document.createElement('div');
      box.className = 'end-stat';
      const val = document.createElement('span');
      val.className = 'es-val';
      val.textContent = String(pair[0]);
      const label = document.createElement('span');
      label.className = 'es-label';
      label.textContent = pair[1];
      box.appendChild(val);
      box.appendChild(label);
      dom.endStats.appendChild(box);
    });
    showScreen(dom.endScreen);
  }

  // ------------------------------------------------------------------ run lifecycle
  function clearEntities() {
    S.enemies.slice().forEach(removeEnemy);
    S.enemies.length = 0;
    S.towers.forEach(t => {
      entityGroup.remove(t.model);
      disposeObject(t.model);
      if (t.shadow) entityGroup.remove(t.shadow);
    });
    S.towers.clear();
    S.projectiles.forEach(p => {
      fxGroup.remove(p.mesh);
      disposeObject(p.mesh);
    });
    S.projectiles.length = 0;
    S.pulses.forEach(p => {
      fxGroup.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mat.dispose();
    });
    S.pulses.length = 0;
    [sparkPool, dotPool].forEach(pool => pool.forEach(p => {
      p.active = false;
      p.sprite.visible = false;
    }));
    if (dom.floaters) dom.floaters.replaceChildren();
    S.selectedTower = null;
    S.placement = null;
    S.hover = null;
    if (plotMat) plotMat.opacity = 0;
    if (hoverMesh) hoverMesh.visible = false;
    hidePanel();
    hideRange();
  }

  function resetRunData() {
    clearEntities();
    S.started = false;
    S.paused = true;
    S.over = false;
    S.win = false;
    S.speed = 1;
    S.coins = CFG.economy.startCoins;
    S.lives = CFG.economy.lives;
    S.completed = 0;
    S.currentWave = 0;
    S.waveActive = false;
    S.waveTotal = 0;
    S.waveClock = 0;
    S.spawns = [];
    S.kills = 0;
    S.leaks = 0;
    S.earned = 0;
    S.damageDealt = 0;
    S.time = 0;
    S.acc = 0;
    S.tick = 0;
    S.shake = 0;
    S.goalShake = 0;
    lastHud = { coins: null, lives: null, wave: null };
    if (worldGroup) worldGroup.position.set(0, 0, 0);
    if (goalModel) {
      goalModel.rotation.z = 0;
      goalModel.scale.setScalar(1);
    }
    updateSpeedUI();
  }

  function saveGame() {
    if (!S.started || S.over || S.waveActive) return;
    const data = {
      v: 1,
      coins: S.coins,
      lives: S.lives,
      completed: S.completed,
      kills: S.kills,
      leaks: S.leaks,
      earned: S.earned,
      towers: Array.from(S.towers.values()).map(t => ({
        c: t.c, r: t.r, type: t.type, level: t.level
      })),
      savedAt: Date.now()
    };
    storeSet(SAVE_KEY, JSON.stringify(data));
  }

  function readSave() {
    const raw = storeGet(SAVE_KEY);
    if (!raw) return null;
    let data;
    try { data = JSON.parse(raw); } catch (e) { return null; }
    if (!data || data.v !== 1) return null;
    const completed = clamp(Number(data.completed) || 0, 0, MAX_WAVE - 1);
    const lives = clamp(Number(data.lives) || 0, 0, 999);
    if (lives <= 0) return null;
    const coins = Math.max(0, Math.floor(Number(data.coins) || 0));
    const towers = [];
    const used = new Set();
    if (Array.isArray(data.towers)) {
      data.towers.slice(0, 40).forEach(t => {
        if (!t) return;
        const c = Number(t.c) | 0, r = Number(t.r) | 0;
        const type = String(t.type || '');
        const level = clamp(Number(t.level) | 0, 0, 2);
        const key = tileKey(c, r);
        if (!CFG.towers[type] || !BUILDABLE.has(key) || used.has(key)) return;
        if (level > CFG.towers[type].levels.length - 1) return;
        used.add(key);
        towers.push({ c, r, type, level });
      });
    }
    return {
      coins, lives, completed,
      kills: Math.max(0, Number(data.kills) || 0),
      leaks: Math.max(0, Number(data.leaks) || 0),
      earned: Math.max(0, Number(data.earned) || 0),
      towers
    };
  }

  function startNewRun() {
    resetRunData();
    S.started = true;
    S.paused = false;
    hideScreen(dom.menuScreen);
    hideScreen(dom.pauseScreen);
    hideScreen(dom.endScreen);
    dom.gameUI.classList.remove('is-hidden');
    updateHUD();
    updateWaveUI();
    updateSoundButton();
    showBanner('Wave 1 ready', 'Pick a plant, then tap a plot');
    AudioFX.unlock();
    saveGame();
  }

  function continueRun(quiet) {
    const data = readSave();
    if (!data) { startNewRun(); return false; }
    resetRunData();
    S.coins = data.coins;
    S.lives = data.lives;
    S.completed = data.completed;
    S.kills = data.kills;
    S.leaks = data.leaks;
    S.earned = data.earned;
    S.started = true;
    S.paused = false;
    data.towers.forEach(t => {
      buildTower(t.c, t.r, t.type, t.level, { free: true, restore: true, silent: true });
    });
    hideScreen(dom.menuScreen);
    hideScreen(dom.pauseScreen);
    hideScreen(dom.endScreen);
    dom.gameUI.classList.remove('is-hidden');
    updateHUD();
    updateWaveUI();
    updateSoundButton();
    if (!quiet) showBanner('Welcome back', 'Wave ' + (S.completed + 1) + ' is waiting');
    AudioFX.unlock();
    return true;
  }

  function backToMenu() {
    resetRunData();
    S.started = false;
    S.paused = true;
    dom.gameUI.classList.add('is-hidden');
    hideScreen(dom.pauseScreen);
    hideScreen(dom.endScreen);
    showScreen(dom.menuScreen);
    updateMenu();
  }

  function updateMenu() {
    const save = readSave();
    const best = getBest();
    if (dom.continueBtn) dom.continueBtn.hidden = !save;
    if (dom.newRunBtn) dom.newRunBtn.hidden = !save;
    if (dom.startBtn) {
      dom.startBtn.textContent = 'Start a new run';
      dom.startBtn.classList.toggle('btn-ghost', !!save);
    }
    if (dom.bestLine) {
      dom.bestLine.textContent = best >= MAX_WAVE
        ? 'Best: garden saved'
        : best > 0 ? 'Best: wave ' + best + ' of ' + MAX_WAVE : 'A fresh garden awaits';
    }
    if (dom.newRunConfirm) dom.newRunConfirm.hidden = true;
    if (dom.howPanel) dom.howPanel.hidden = true;
    if (dom.howBtn) dom.howBtn.setAttribute('aria-expanded', 'false');
  }

  // ------------------------------------------------------------------ pause
  function pauseGame(auto) {
    if (!S.started || S.over) return;
    if (S.paused) return;
    S.paused = true;
    S.acc = 0;
    if (hoverMesh) hoverMesh.visible = false;
    if (!S.waveActive) saveGame();
    updateSoundButton();
    showScreen(dom.pauseScreen);
    if (dom.restartConfirm) dom.restartConfirm.hidden = true;
    if (dom.pauseHow) dom.pauseHow.hidden = true;
    if (dom.pauseHowBtn) dom.pauseHowBtn.setAttribute('aria-expanded', 'false');
    if (!auto) AudioFX.unlock();
  }

  function resumeGame() {
    if (!S.started || S.over) return;
    S.paused = false;
    hideScreen(dom.pauseScreen);
    AudioFX.unlock();
  }

  // ------------------------------------------------------------------ input
  function pickTileAt(clientX, clientY) {
    const rect = dom.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster.ray.intersectPlane(groundPlane, tmpVec2);
    if (!hit) return null;
    const c = Math.round(tmpVec2.x + HALF_C);
    const r = Math.round(tmpVec2.z + HALF_R);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
    const w = worldOf(c, r);
    if (Math.abs(tmpVec2.x - w.x) > 0.6 || Math.abs(tmpVec2.z - w.z) > 0.6) return null;
    return { c, r, key: tileKey(c, r), world: w };
  }

  function handleTap(clientX, clientY) {
    if (!S.started || S.over) return;
    const tile = pickTileAt(clientX, clientY);
    if (!tile) {
      clearSelection();
      updateWaveUI();
      return;
    }
    const tower = S.towers.get(tile.key);
    if (tower) {
      selectTower(tower);
      return;
    }
    if (CFG.pathTiles.has(tile.key)) {
      const goalKey = tileKey(CFG.goal.c, CFG.goal.r);
      if (S.placement) {
        toast('Pests keep to the path — plant on the grass.', 'bad');
        AudioFX.nope();
      } else if (tile.key === goalKey) {
        toast('Protect the strawberry — pests follow this path.');
      } else {
        toast('That is the pest path. Try the grass.', 'bad');
        AudioFX.nope();
      }
      return;
    }
    if (S.placement) {
      buildTower(tile.c, tile.r, S.placement, 0, {});
      updateWaveUI();
      return;
    }
    clearSelection();
    updateWaveUI();
  }

  function updateHover(clientX, clientY) {
    if (!hoverMesh) return;
    if (!S.started || S.over || S.paused || !S.placement) {
      hoverMesh.visible = false;
      return;
    }
    const tile = pickTileAt(clientX, clientY);
    if (!tile) {
      hoverMesh.visible = false;
      return;
    }
    hoverMesh.visible = true;
    hoverMesh.position.set(tile.world.x, 0.05, tile.world.z);
    hoverMesh.material.color.set(CFG.pathTiles.has(tile.key) ? 0xf0546a : 0xffffff);
    hoverMesh.material.opacity = CFG.pathTiles.has(tile.key) ? 0.6 : 1;
  }

  function choosePlacement(type) {
    if (!S.started || S.over) return;
    AudioFX.unlock();
    const def = CFG.towers[type];
    if (!def) return;
    if (S.placement === type) {
      S.placement = null;
      if (plotMat) plotMat.opacity = 0;
      if (hoverMesh) hoverMesh.visible = false;
      updateHUD();
      updateWaveUI();
      return;
    }
    if (S.coins < def.cost) {
      toast('Need ' + (def.cost - S.coins) + ' more coins for ' + def.name + '.', 'bad');
      AudioFX.nope();
      return;
    }
    S.placement = type;
    clearSelection();
    updateHUD();
    updateWaveUI();
  }

  // ------------------------------------------------------------------ wiring
  function bindUI() {
    dom.towerCards.forEach(card => {
      card.addEventListener('click', () => choosePlacement(card.getAttribute('data-type')));
    });

    dom.nextWave.addEventListener('click', () => {
      AudioFX.unlock();
      if (S.paused || S.over || !S.started) return;
      if (!S.waveActive) startNextWave();
    });

    dom.pauseBtn.addEventListener('click', () => {
      AudioFX.unlock();
      if (S.paused) resumeGame();
      else pauseGame(false);
    });

    dom.speedBtn.addEventListener('click', () => {
      AudioFX.unlock();
      S.speed = S.speed === 2 ? 1 : 2;
      updateSpeedUI();
      toast(S.speed === 2 ? 'Double speed' : 'Normal speed');
    });

    dom.closePanel.addEventListener('click', () => {
      clearSelection();
      updateWaveUI();
    });

    dom.upgradeBtn.addEventListener('click', () => {
      if (S.selectedTower) upgradeTower(S.selectedTower);
    });
    dom.sellBtn.addEventListener('click', () => {
      if (S.selectedTower) sellTower(S.selectedTower);
    });

    dom.startBtn.addEventListener('click', () => {
      if (readSave()) {
        dom.newRunConfirm.hidden = false;
      } else {
        startNewRun();
      }
    });
    dom.continueBtn.addEventListener('click', () => continueRun(false));
    dom.newRunBtn.addEventListener('click', () => { dom.newRunConfirm.hidden = false; });
    dom.confirmNewBtn.addEventListener('click', () => {
      dom.newRunConfirm.hidden = true;
      startNewRun();
    });
    dom.cancelNewBtn.addEventListener('click', () => { dom.newRunConfirm.hidden = true; });

    dom.howBtn.addEventListener('click', () => {
      const open = dom.howPanel.hidden;
      dom.howPanel.hidden = !open;
      dom.howBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    dom.resumeBtn.addEventListener('click', () => resumeGame());
    dom.pauseSoundBtn.addEventListener('click', () => {
      AudioFX.setMuted(!AudioFX.muted);
      updateSoundButton();
      if (!AudioFX.muted) AudioFX.unlock();
    });
    dom.pauseHowBtn.addEventListener('click', () => {
      const open = dom.pauseHow.hidden;
      dom.pauseHow.hidden = !open;
      dom.pauseHowBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    dom.restartBtn.addEventListener('click', () => { dom.restartConfirm.hidden = false; });
    dom.confirmRestartBtn.addEventListener('click', () => {
      dom.restartConfirm.hidden = true;
      startNewRun();
    });
    dom.cancelRestartBtn.addEventListener('click', () => { dom.restartConfirm.hidden = true; });

    dom.againBtn.addEventListener('click', () => {
      hideScreen(dom.endScreen);
      startNewRun();
    });
    if (dom.endMenuBtn) {
      dom.endMenuBtn.addEventListener('click', () => {
        hideScreen(dom.endScreen);
        backToMenu();
      });
    }

    let down = null;
    dom.canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      AudioFX.unlock();
      down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
      try { dom.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    dom.canvas.addEventListener('pointerup', e => {
      if (!down || down.id !== e.pointerId) { down = null; return; }
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      const moved = Math.hypot(dx, dy);
      const elapsed = performance.now() - down.t;
      down = null;
      if (moved < 13 && elapsed < 800) handleTap(e.clientX, e.clientY);
    });
    dom.canvas.addEventListener('pointercancel', () => { down = null; });
    dom.canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') updateHover(e.clientX, e.clientY);
    });
    dom.canvas.addEventListener('pointerleave', () => {
      if (hoverMesh) hoverMesh.visible = false;
    });
    dom.canvas.addEventListener('contextmenu', e => e.preventDefault());

    root.addEventListener('keydown', e => {
      if (!S.started) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '1') choosePlacement('pea');
      else if (e.key === '2') choosePlacement('melon');
      else if (e.key === '3') choosePlacement('frost');
      else if (e.key === 'Escape') {
        if (S.placement) {
          S.placement = null;
          if (plotMat) plotMat.opacity = 0;
          if (hoverMesh) hoverMesh.visible = false;
          updateHUD();
          updateWaveUI();
        } else if (S.selectedTower) {
          clearSelection();
          updateWaveUI();
        } else if (S.paused) {
          resumeGame();
        } else {
          pauseGame(false);
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (S.paused) resumeGame();
        else pauseGame(false);
      } else if (e.code === 'Space') {
        if (!S.waveActive && !S.paused && !S.over) {
          e.preventDefault();
          startNextWave();
        }
      }
    });

    root.addEventListener('resize', resize);
    if (root.visualViewport) root.visualViewport.addEventListener('resize', resize);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && S.started && !S.over && !S.paused) pauseGame(true);
    });
    root.addEventListener('pagehide', () => saveGame());

    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
  }

  // ------------------------------------------------------------------ boot & loop
  let lastTime = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = clamp((now - lastTime) / 1000, 0, 0.12);
    lastTime = now;

    updateAmbient(raw);

    if (S.started && !S.paused && !S.over) {
      S.acc += raw * S.speed;
      let steps = 0;
      while (S.acc >= STEP && steps < 12) {
        update(STEP);
        S.acc -= STEP;
        steps++;
        if (S.paused || S.over) break;
      }
      if (steps >= 12) S.acc = 0;
    } else {
      S.acc = 0;
    }

    updateVisuals();
    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  function fatal(title, message) {
    const overlay = document.createElement('div');
    overlay.className = 'fatal-screen';
    const card = document.createElement('div');
    card.className = 'fatal-card';
    const h = document.createElement('h1');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = message;
    card.appendChild(h);
    card.appendChild(p);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    const boot = $('boot');
    if (boot) boot.classList.add('is-hidden');
  }

  function boot() {
    if (!setupScene()) return;
    buildWorld();
    initParticlePools();
    bindUI();
    resize();
    updateMenu();
    updateSoundButton();
    updateHUD();
    updateWaveUI();
    updateSpeedUI();
    updateAmbient(0.016);
    updateVisuals();

    S.ready = true;
    api.ready = true;
    document.documentElement.dataset.tlsReady = '1';
    const bootEl = $('boot');
    if (bootEl) {
      bootEl.classList.add('is-hidden');
      setTimeout(() => { if (bootEl.parentNode) bootEl.parentNode.removeChild(bootEl); }, 600);
    }
    lastTime = performance.now();
    requestAnimationFrame(frame);
    try { root.dispatchEvent(new CustomEvent('tls:ready')); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------ debug / test API
  function snapshot() {
    return {
      ready: S.ready,
      started: S.started,
      over: S.over,
      win: S.win,
      paused: S.paused,
      speed: S.speed,
      coins: S.coins,
      lives: S.lives,
      completed: S.completed,
      waveActive: S.waveActive,
      currentWave: S.currentWave,
      waveTotal: S.waveTotal,
      remaining: S.enemies.length + S.spawns.length,
      enemies: S.enemies.length,
      enemyInfo: S.enemies.map(e => ({
        type: e.type, dist: Math.round(e.dist * 100) / 100, hp: Math.round(e.hp), maxHp: e.maxHp,
        speedMul: e.speedMul, slowed: e.slowUntil > S.time
      })),
      kills: S.kills,
      leaks: S.leaks,
      earned: S.earned,
      damageDealt: Math.round(S.damageDealt),
      towers: Array.from(S.towers.values()).map(t => ({ c: t.c, r: t.r, type: t.type, level: t.level, invested: t.invested }))
    };
  }

  function advanceSim(seconds) {
    if (!S.started) return snapshot();
    let left = Math.max(0, Number(seconds) || 0);
    let guard = 0;
    while (left > 1e-6 && guard++ < 200000) {
      const dt = Math.min(STEP, left);
      update(dt);
      left -= dt;
      if (S.over) break;
    }
    updateVisuals();
    return snapshot();
  }

  const BOT_PLAN = [
    { act: 'build', type: 'pea', c: 4, r: 2 },
    { act: 'build', type: 'pea', c: 2, r: 4 },
    { act: 'build', type: 'frost', c: 3, r: 4 },
    { act: 'build', type: 'pea', c: 4, r: 8 },
    { act: 'upgrade', c: 4, r: 2 },
    { act: 'build', type: 'melon', c: 2, r: 6 },
    { act: 'upgrade', c: 3, r: 4 },
    { act: 'upgrade', c: 2, r: 4 },
    { act: 'build', type: 'melon', c: 3, r: 8 },
    { act: 'upgrade', c: 4, r: 8 },
    { act: 'build', type: 'frost', c: 2, r: 8 },
    { act: 'build', type: 'melon', c: 5, r: 4 },
    { act: 'upgrade', c: 2, r: 6 },
    { act: 'upgrade', c: 4, r: 2 },
    { act: 'build', type: 'frost', c: 5, r: 6 },
    { act: 'upgrade', c: 3, r: 8 },
    { act: 'upgrade', c: 2, r: 4 },
    { act: 'build', type: 'pea', c: 1, r: 6 },
    { act: 'upgrade', c: 2, r: 8 },
    { act: 'build', type: 'melon', c: 6, r: 6 },
    { act: 'upgrade', c: 5, r: 4 },
    { act: 'upgrade', c: 3, r: 4 },
    { act: 'upgrade', c: 4, r: 8 },
    { act: 'upgrade', c: 1, r: 6 },
    { act: 'upgrade', c: 2, r: 6 },
    { act: 'upgrade', c: 5, r: 6 },
    { act: 'upgrade', c: 3, r: 8 },
    { act: 'upgrade', c: 2, r: 8 },
    { act: 'build', type: 'pea', c: 3, r: 10 },
    { act: 'upgrade', c: 5, r: 4 },
    { act: 'upgrade', c: 6, r: 6 },
    { act: 'upgrade', c: 5, r: 6 },
    { act: 'upgrade', c: 6, r: 6 },
    { act: 'upgrade', c: 3, r: 10 },
    { act: 'upgrade', c: 3, r: 10 }
  ];

  const EXTRA_SPOTS = [
    { type: 'pea', c: 1, r: 2 }, { type: 'pea', c: 4, r: 6 },
    { type: 'pea', c: 1, r: 8 }, { type: 'pea', c: 6, r: 8 },
    { type: 'frost', c: 4, r: 10 }, { type: 'pea', c: 5, r: 10 },
    { type: 'pea', c: 1, r: 10 }, { type: 'pea', c: 6, r: 2 }
  ];

  let spendLog = [];

  function spendPlan(plan) {
    for (let i = 0; i < plan.length; i++) {
      const step = plan[i];
      if (step.done) continue;
      if (step.act === 'build') {
        const key = tileKey(step.c, step.r);
        if (S.towers.has(key)) { step.done = true; continue; }
        const def = CFG.towers[step.type];
        if (!def) { step.done = true; continue; }
        if (S.coins < def.cost) { spendLog.push(['skipBuild', i, step.c, step.r, S.coins]); continue; }
        const built = buildTower(step.c, step.r, step.type, 0, { silent: true });
        spendLog.push(['build', i, step.c, step.r, S.coins, !!built]);
        step.done = true;
        if (!built) continue;
      } else if (step.act === 'upgrade') {
        const t = S.towers.get(tileKey(step.c, step.r));
        if (!t) { spendLog.push(['noTower', i, step.c, step.r]); continue; }
        const def = CFG.towers[t.type];
        if (t.level >= def.levels.length - 1) { step.done = true; continue; }
        const cost = def.levels[t.level].upgrade;
        if (S.coins < cost) { spendLog.push(['skipUp', i, step.c, step.r, S.coins, cost]); continue; }
        upgradeTower(t, true);
        spendLog.push(['up', i, step.c, step.r, S.coins, t.level]);
        if (t.level >= def.levels.length - 1) step.done = true;
      }
    }
  }

  function spendLeftover() {
    let safety = 0;
    while (safety++ < 80) {
      let spent = false;
      const candidates = Array.from(S.towers.values())
        .filter(t => t.level < CFG.towers[t.type].levels.length - 1)
        .sort((a, b) => {
          const ca = CFG.towers[a.type].levels[a.level].upgrade || 0;
          const cb = CFG.towers[b.type].levels[b.level].upgrade || 0;
          return ca - cb;
        });
      for (let i = 0; i < candidates.length; i++) {
        const t = candidates[i];
        const cost = CFG.towers[t.type].levels[t.level].upgrade;
        if (S.coins >= cost) {
          upgradeTower(t, true);
          spent = true;
          break;
        }
      }
      if (!spent) {
        for (let i = 0; i < EXTRA_SPOTS.length; i++) {
          const spot = EXTRA_SPOTS[i];
          if (S.towers.has(tileKey(spot.c, spot.r))) continue;
          const def = CFG.towers[spot.type];
          if (S.coins >= def.cost) {
            buildTower(spot.c, spot.r, spot.type, 0, { silent: true });
            spent = true;
            break;
          }
        }
      }
      if (!spent) break;
    }
  }

  function autoPlay(planOption) {
    if (!S.started) startNewRun();
    S.paused = false;
    const plan = (planOption || BOT_PLAN).map(s => Object.assign({}, s, { done: false }));
    const log = [];
    spendLog = [];

    for (let w = 1; w <= MAX_WAVE && !S.over; w++) {
      const coinsBefore = S.coins;
      spendPlan(plan);
      spendLeftover();
      const coinsAfter = S.coins;
      if (S.over) break;
      if (!startNextWave()) break;

      let safety = 0;
      while (S.waveActive && !S.over && safety++ < 900) {
        advanceSim(0.2);
      }
      log.push({
        wave: w,
        coinsBefore,
        coinsAfter,
        completed: S.completed,
        lives: S.lives,
        coins: S.coins,
        towers: S.towers.size,
        kills: S.kills,
        leaks: S.leaks,
        clock: S.waveClock,
        over: S.over
      });
      if (!S.over && S.completed < w) break;
    }

    if (plan.every(s => s.done)) spendLeftover();
    updateHUD();
    updateWaveUI();
    updateVisuals();
    return {
      win: !!S.win,
      completed: S.completed,
      lives: S.lives,
      coins: S.coins,
      kills: S.kills,
      leaks: S.leaks,
      earned: S.earned,
      damageDealt: Math.round(S.damageDealt),
      over: S.over,
      pending: plan.filter(s => !s.done).map(s => ({ act: s.act, type: s.type, c: s.c, r: s.r })),
      spendLog,
      log,
      state: snapshot()
    };
  }

  const api = {
    ready: false,
    version: '1.1.0',
    config: CFG,
    state: snapshot,
    get scene() { return scene; },
    get camera() { return camera; },
    startNewRun,
    continueRun,
    backToMenu,
    place(c, r, type, level) {
      return !!buildTower(Number(c), Number(r), String(type), level == null ? 0 : Number(level), {});
    },
    upgrade(c, r) {
      const t = S.towers.get(tileKey(Number(c), Number(r)));
      return t ? upgradeTower(t, false) : false;
    },
    sell(c, r) {
      const t = S.towers.get(tileKey(Number(c), Number(r)));
      if (!t) return false;
      sellTower(t);
      return true;
    },
    nextWave() { return startNextWave(); },
    advance(seconds) { S.paused = false; return advanceSim(seconds); },
    autoPlay,
    pause() { pauseGame(false); },
    resume() { resumeGame(); },
    setSpeed(v) { S.speed = Number(v) === 2 ? 2 : 1; updateSpeedUI(); return S.speed; },
    clearSave() { storeRemove(SAVE_KEY); updateMenu(); },
    toast,
    snapshot
  };
  root.__TLS = api;

  // ------------------------------------------------------------------ start
  A.loadAll().then(boot).catch(err => {
    console.error(err);
    fatal('The garden would not grow', 'A texture failed to load. Check that the assets folder is next to index.html and reload.');
  });
})(window);
