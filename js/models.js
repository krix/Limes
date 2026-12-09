/* Low-poly models built only from three.js primitives. */
(function (root) {
  'use strict';

  const P = {
    ink: 0x2f3b35, inkSoft: 0x4a5a4f,
    cream: 0xfff8e7, creamDark: 0xead9b8,
    leaf: 0x5faf4a, leafLight: 0x8ccd60, leafDark: 0x2f6b46, leafPale: 0xa9d97e,
    berry: 0xf0546a, berryDark: 0xc2324a, berryLight: 0xff7a80,
    sun: 0xffce55, sunDark: 0xe6a833,
    frost: 0x9a8ce0, frostLight: 0xc9c2ff, ice: 0xdffaff,
    soil: 0xa7704e, soilDark: 0x84543c, soilLight: 0xc49168,
    wood: 0xb27a4f, woodDark: 0x7e5336, woodLight: 0xd6a06e,
    shellBlue: 0x7fa8d9, shellLight: 0xb7d3f0,
    beetle: 0x6d5ab8, beetleLight: 0x9b8be0,
    yellow: 0xffc94a, white: 0xffffff,
    stone: 0xc9c2b2, stoneDark: 0x8e887a
  };

  let seed = 1337;
  function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }

  function lam(color, extra) {
    return new THREE.MeshLambertMaterial(Object.assign({ color: color, flatShading: true }, extra || {}));
  }
  function basic(color, extra) {
    return new THREE.MeshBasicMaterial(Object.assign({ color: color }, extra || {}));
  }
  function mesh(geo, material, cast, receive) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = cast !== false;
    m.receiveShadow = !!receive;
    return m;
  }
  function sphere(r, color, sx, sy, sz, seg) {
    const m = mesh(new THREE.SphereGeometry(r, seg || 8, Math.max(5, (seg || 8) - 2)), lam(color));
    m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    return m;
  }
  function cyl(rt, rb, h, color, seg) {
    return mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 8, 1), lam(color));
  }
  function cone(r, h, color, seg) {
    return mesh(new THREE.ConeGeometry(r, h, seg || 7, 1), lam(color));
  }
  function box(w, h, d, color) {
    return mesh(new THREE.BoxGeometry(w, h, d), lam(color));
  }
  function torus(r, tube, color, seg, arc) {
    return mesh(new THREE.TorusGeometry(r, tube, 5, seg || 12, arc || Math.PI * 2), lam(color));
  }
  function addTo(parent, child, x, y, z) {
    child.position.set(x || 0, y || 0, z || 0);
    parent.add(child);
    return child;
  }
  function shadowy(obj) {
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    return obj;
  }

  // ------------------------------------------------------------------ towers
  function peaShooter(level) {
    const g = new THREE.Group();
    const mound = cyl(0.30, 0.36, 0.10, P.soilDark, 8);
    addTo(g, mound, 0, 0.05, 0);
    const rim = torus(0.31, 0.045, P.leafDark, 10);
    rim.rotation.x = Math.PI / 2;
    addTo(g, rim, 0, 0.11, 0);
    // three little leaves around the soil
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.4;
      const leaf = cone(0.07, 0.24, P.leaf, 4);
      leaf.scale.z = 0.45;
      leaf.position.set(Math.cos(a) * 0.26, 0.16, Math.sin(a) * 0.26);
      leaf.rotation.z = Math.cos(a) * 0.7;
      leaf.rotation.x = Math.sin(a) * 0.7;
      g.add(leaf);
    }
    const stem = cyl(0.045, 0.062, 0.36, P.leafDark, 6);
    stem.position.set(0, 0.28, 0);
    stem.rotation.z = -0.06;
    g.add(stem);

    const head = new THREE.Group();
    head.position.set(0, 0.52, 0.02);
    g.add(head);
    const body = sphere(0.185, P.leaf, 1.0, 1.08, 1.02, 8);
    if (level >= 2) body.scale.multiplyScalar(1.06);
    head.add(body);
    const snout = cyl(0.105, 0.13, 0.22, P.leafDark, 8);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.005, 0.19);
    head.add(snout);
    const lip = cyl(0.115, 0.115, 0.035, P.ink, 8);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(0, 0.005, 0.31);
    head.add(lip);

    // eyes
    [-1, 1].forEach(s => {
      const white = sphere(0.052, P.white, 1, 1, 0.55, 6);
      white.position.set(0.075 * s, 0.065, 0.155);
      head.add(white);
      const pupil = sphere(0.026, P.ink, 1, 1, 0.6, 5);
      pupil.position.set(0.082 * s, 0.062, 0.195);
      head.add(pupil);
    });
    // sprout on top
    const sprout = new THREE.Group();
    sprout.position.set(0, 0.19, -0.02);
    const st = cyl(0.015, 0.02, 0.12, P.leafDark, 5);
    st.position.y = 0.05;
    sprout.add(st);
    for (let i = 0; i < 2; i++) {
      const lf = cone(0.055, 0.22, i ? P.leafLight : P.leaf, 4);
      lf.scale.z = 0.4;
      lf.position.set(i ? 0.06 : -0.06, 0.15, 0);
      lf.rotation.z = i ? -0.9 : 0.9;
      sprout.add(lf);
    }
    head.add(sprout);

    if (level >= 2) {
      const flower = new THREE.Group();
      flower.position.set(0.13, 0.14, -0.06);
      for (let i = 0; i < 5; i++) {
        const petal = sphere(0.055, P.cream, 1, 0.45, 0.7, 5);
        const a = i / 5 * Math.PI * 2;
        petal.position.set(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05);
        flower.add(petal);
      }
      const center = sphere(0.035, P.sun, 1, 1, 1, 5);
      flower.add(center);
      head.add(flower);
    }
    if (level >= 3) {
      const pod = new THREE.Group();
      pod.position.set(-0.16, 0.02, -0.09);
      pod.rotation.z = 0.5;
      for (let i = 0; i < 3; i++) {
        const pea = sphere(0.045, P.leafLight, 1, 1, 1, 5);
        pea.position.set(0, i * 0.055, 0);
        pod.add(pea);
      }
      head.add(pod);
    }

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.005, 0.36);
    head.add(muzzle);
    g.userData.head = head;
    g.userData.muzzle = muzzle;
    return shadowy(g);
  }

  function melonCatapult(level) {
    const g = new THREE.Group();
    // chunky log base
    const base = cyl(0.34, 0.40, 0.17, P.wood, 9);
    addTo(g, base, 0, 0.085, 0);
    const top = cyl(0.36, 0.34, 0.05, P.woodLight, 9);
    addTo(g, top, 0, 0.19, 0);
    const ring = torus(0.35, 0.035, P.woodDark, 12);
    ring.rotation.x = Math.PI / 2;
    addTo(g, ring, 0, 0.13, 0);
    // wheels
    [-1, 1].forEach(s => {
      const wheel = cyl(0.17, 0.17, 0.08, P.woodDark, 10);
      wheel.rotation.z = Math.PI / 2;
      addTo(g, wheel, s * 0.39, 0.19, 0);
      const hub = cyl(0.06, 0.06, 0.09, P.sun, 6);
      hub.rotation.z = Math.PI / 2;
      addTo(g, hub, s * 0.40, 0.19, 0);
    });
    // A-frame supports
    [-1, 1].forEach(s => {
      const leg = box(0.06, 0.44, 0.08, P.woodDark);
      leg.position.set(s * 0.16, 0.4, 0);
      leg.rotation.z = s * 0.22;
      g.add(leg);
    });
    const axle = cyl(0.035, 0.035, 0.4, P.inkSoft, 6);
    axle.rotation.z = Math.PI / 2;
    addTo(g, axle, 0, 0.58, 0);

    const arm = new THREE.Group();
    arm.position.set(0, 0.58, 0);
    arm.rotation.x = -0.32;
    g.add(arm);
    const beam = box(0.075, 0.075, 0.72, P.woodLight);
    beam.position.z = 0.12;
    arm.add(beam);
    const beamDark = box(0.085, 0.02, 0.7, P.woodDark);
    beamDark.position.set(0, 0.045, 0.12);
    arm.add(beamDark);
    const cup = cyl(0.15, 0.11, 0.075, P.woodDark, 8);
    cup.position.set(0, 0.06, 0.48);
    arm.add(cup);
    const counter = sphere(0.1, P.stoneDark, 1, 1, 1, 6);
    counter.position.set(0, -0.05, -0.25);
    arm.add(counter);

    const melon = sphere(level >= 3 ? 0.20 : level >= 2 ? 0.18 : 0.16, 0x73b84f, 1, 0.92, 1.1, 8);
    melon.position.set(0, 0.16, 0.48);
    arm.add(melon);
    if (level >= 2) {
      for (let i = 0; i < 3; i++) {
        const stripe = torus(0.155, 0.012, 0x4b8a3e, 10);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.set(0, 0.16, 0.39 + i * 0.09);
        stripe.scale.set(0.9, 1, 1);
        arm.add(stripe);
      }
    }
    // little pennant
    const pole = cyl(0.012, 0.016, 0.4, P.woodDark, 5);
    pole.position.set(0.32, 0.36, -0.18);
    g.add(pole);
    const flag = mesh(new THREE.PlaneGeometry(0.22, 0.12), lam(P.berry, { side: THREE.DoubleSide }));
    flag.position.set(0.42, 0.51, -0.18);
    g.add(flag);

    g.userData.arm = arm;
    g.userData.melon = melon;
    g.userData.baseArm = -0.32;
    g.userData.muzzle = cup;
    return shadowy(g);
  }

  function frostFlower(level) {
    const g = new THREE.Group();
    const mound = cyl(0.28, 0.34, 0.1, 0x6f7a9e, 8);
    addTo(g, mound, 0, 0.05, 0);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + 0.3;
      const lf = cone(0.065, 0.26, i % 2 ? P.leafPale : P.leaf, 4);
      lf.scale.z = 0.45;
      lf.position.set(Math.cos(a) * 0.22, 0.14, Math.sin(a) * 0.22);
      lf.rotation.z = Math.cos(a) * 0.8;
      lf.rotation.x = Math.sin(a) * 0.8;
      g.add(lf);
    }
    const stem = cyl(0.035, 0.05, 0.32, P.leafDark, 6);
    addTo(g, stem, 0, 0.27, 0);
    const flower = new THREE.Group();
    flower.position.set(0, 0.47, 0);
    g.add(flower);

    const petals = new THREE.Group();
    flower.add(petals);
    const petalCount = 6 + (level >= 2 ? 2 : 0);
    for (let i = 0; i < petalCount; i++) {
      const a = i / petalCount * Math.PI * 2;
      const petal = sphere(0.145, i % 2 ? P.frostLight : P.frost, 1, 0.32, 0.62, 6);
      petal.position.set(Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.15);
      petal.rotation.y = -a;
      flower.add(petal);
    }
    const center = sphere(level >= 3 ? 0.14 : 0.12, P.sun, 1, 0.7, 1, 7);
    center.position.y = 0.045;
    flower.add(center);
    for (let i = 0; i < 5; i++) {
      const dot = sphere(0.025, P.cream, 1, 1, 1, 4);
      const a = i / 5 * Math.PI * 2;
      dot.position.set(Math.cos(a) * 0.065, 0.09, Math.sin(a) * 0.065);
      flower.add(dot);
    }
    // floating ice shards
    const shards = new THREE.Group();
    for (let i = 0; i < (level >= 3 ? 5 : 3); i++) {
      const a = i / 3 * Math.PI * 2;
      const shard = mesh(new THREE.OctahedronGeometry(0.055, 0), lam(P.ice, { transparent: true, opacity: 0.9 }));
      shard.position.set(Math.cos(a) * 0.34, 0.16 + i * 0.05, Math.sin(a) * 0.34);
      shard.scale.y = 1.7;
      shards.add(shard);
    }
    flower.add(shards);
    if (level >= 2) {
      flower.scale.setScalar(1.08);
      const ring = torus(0.24, 0.022, P.frostLight, 10);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.03;
      flower.add(ring);
    }
    g.userData.flower = flower;
    g.userData.petals = petals;
    g.userData.shards = shards;
    return shadowy(g);
  }

  function buildTower(type, level) {
    if (type === 'pea') return peaShooter(level);
    if (type === 'melon') return melonCatapult(level);
    return frostFlower(level);
  }

  // ------------------------------------------------------------------ enemies
  function snail(boss) {
    const g = new THREE.Group();
    const bodyColor = boss ? 0xf5e8c4 : 0xdcebb8;
    const foot = sphere(0.26, bodyColor, 1.15, 0.4, 1.5, 7);
    foot.position.set(0, 0.11, 0.02);
    g.add(foot);
    // suction ripples on the foot
    for (let i = 0; i < 3; i++) {
      const band = torus(0.19 - i * 0.01, 0.012, 0xc9d8a0, 8);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1, 0.55, 1);
      band.position.set(0, 0.045, 0.16 - i * 0.14);
      g.add(band);
    }
    const head = new THREE.Group();
    head.position.set(0, 0.22, 0.38);
    g.add(head);
    const headBall = sphere(0.16, bodyColor, 1, 1, 1.1, 7);
    head.add(headBall);
    [-1, 1].forEach(s => {
      const stalk = cyl(0.018, 0.022, 0.17, bodyColor, 5);
      stalk.position.set(0.065 * s, 0.14, 0.03);
      stalk.rotation.z = -0.16 * s;
      head.add(stalk);
      const eye = sphere(0.05, P.white, 1, 1, 0.85, 5);
      eye.position.set(0.085 * s, 0.24, 0.035);
      head.add(eye);
      const pupil = sphere(0.024, P.ink, 1, 1, 0.6, 4);
      pupil.position.set(0.088 * s, 0.245, 0.075);
      head.add(pupil);
    });
    // tiny smile
    const smile = torus(0.045, 0.008, P.inkSoft, 6, Math.PI);
    smile.rotation.x = Math.PI / 2;
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.19, 0.155);
    head.add(smile);

    const shell = new THREE.Group();
    shell.position.set(0, 0.32, -0.07);
    g.add(shell);
    const dome = sphere(0.31, boss ? P.sun : P.shellBlue, 1.02, 0.9, 0.88, 8);
    dome.position.y = 0.08;
    shell.add(dome);
    const highlight = sphere(0.18, boss ? 0xffe9a3 : P.shellLight, 1, 0.55, 0.9, 6);
    highlight.position.set(-0.04, 0.26, 0.04);
    shell.add(highlight);
    [-1, 1].forEach(s => {
      const swirl = torus(0.145, 0.032, boss ? P.cream : 0xe6f0ff, 10, Math.PI * 1.55);
      swirl.rotation.y = Math.PI / 2;
      swirl.position.set(s * 0.255, 0.09, 0.0);
      swirl.scale.set(1, 1, 0.9);
      shell.add(swirl);
    });
    if (boss) {
      const crown = new THREE.Group();
      crown.position.set(0, 0.38, 0);
      const band = cyl(0.19, 0.21, 0.1, P.sunDark, 8);
      crown.add(band);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        const spike = cone(0.045, 0.18, P.sun, 4);
        spike.position.set(Math.cos(a) * 0.16, 0.12, Math.sin(a) * 0.16);
        crown.add(spike);
      }
      const jewel = sphere(0.045, P.berry, 1, 1, 1, 5);
      jewel.position.set(0, 0.08, 0.2);
      crown.add(jewel);
      shell.add(crown);
    }
    g.userData.head = head;
    g.userData.shell = shell;
    g.userData.wobble = 0;
    return g;
  }

  function wasp(boss) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.position.set(0, 0.5, 0);
    g.add(body);
    const thorax = sphere(0.17, boss ? P.yellow : P.yellow, 1, 1, 1.55, 7);
    thorax.position.z = 0.02;
    body.add(thorax);
    const abdomen = sphere(0.15, boss ? 0xffe08a : P.yellow, 0.95, 0.95, 1.1, 7);
    abdomen.position.set(0, -0.01, -0.28);
    body.add(abdomen);
    for (let i = 0; i < 3; i++) {
      const stripe = torus(0.145 - i * 0.012, 0.028, P.ink, 8);
      stripe.rotation.x = Math.PI / 2;
      stripe.scale.set(1, 1, 0.85);
      stripe.position.set(0, -0.01, -0.36 - i * 0.075);
      body.add(stripe);
    }
    const head = new THREE.Group();
    head.position.set(0, 0.03, 0.3);
    body.add(head);
    const face = sphere(0.14, P.ink, 1, 1, 0.9, 7);
    head.add(face);
    [-1, 1].forEach(s => {
      const eye = sphere(0.065, P.white, 1, 1.15, 0.55, 6);
      eye.position.set(0.075 * s, 0.02, 0.09);
      head.add(eye);
      const pupil = sphere(0.03, P.ink, 1, 1, 0.7, 5);
      pupil.position.set(0.078 * s, 0.02, 0.135);
      head.add(pupil);
      const antenna = cyl(0.012, 0.016, 0.2, P.ink, 4);
      antenna.position.set(0.04 * s, 0.16, 0.02);
      antenna.rotation.z = -0.45 * s;
      head.add(antenna);
    });
    const stinger = cone(0.06, 0.22, P.ink, 5);
    stinger.rotation.x = -Math.PI / 2;
    stinger.position.set(0, -0.01, -0.55);
    body.add(stinger);

    const wings = [];
    [-1, 1].forEach(s => {
      const pivot = new THREE.Group();
      pivot.position.set(0.08 * s, 0.12, 0.08);
      const wingMat = new THREE.MeshLambertMaterial({
        color: 0xeafcff, transparent: true, opacity: 0.62, side: THREE.DoubleSide, flatShading: true
      });
      const wing = mesh(new THREE.CircleGeometry(0.22, 7), wingMat, false, false);
      wing.scale.set(1.55, 0.6, 1);
      wing.rotation.x = -Math.PI / 2;
      wing.position.set(0.18 * s, 0.02, 0.04);
      pivot.add(wing);
      const wing2 = mesh(new THREE.CircleGeometry(0.16, 6), wingMat, false, false);
      wing2.scale.set(1.3, 0.5, 1);
      wing2.rotation.x = -Math.PI / 2;
      wing2.position.set(0.12 * s, 0.01, -0.14);
      pivot.add(wing2);
      pivot.rotation.z = s * 0.12;
      body.add(pivot);
      wings.push(pivot);
    });
    // little legs
    for (let i = 0; i < 3; i++) {
      [-1, 1].forEach(s => {
        const leg = cyl(0.012, 0.014, 0.22, P.inkSoft, 4);
        leg.position.set(0.13 * s, -0.11, 0.1 - i * 0.12);
        leg.rotation.z = s * 0.8;
        leg.rotation.x = 0.3;
        body.add(leg);
      });
    }
    if (boss) {
      const crown = new THREE.Group();
      crown.position.set(0, 0.18, 0.3);
      const band = cyl(0.13, 0.15, 0.08, P.sunDark, 7);
      crown.add(band);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        const spike = cone(0.035, 0.15, P.sun, 4);
        spike.position.set(Math.cos(a) * 0.12, 0.09, Math.sin(a) * 0.12);
        crown.add(spike);
      }
      head.add(crown);
      const cape = mesh(new THREE.ConeGeometry(0.3, 0.5, 5, 1, true), lam(P.berry, { side: THREE.DoubleSide }), false, false);
      cape.position.set(0, -0.02, -0.24);
      cape.rotation.x = 0.2;
      body.add(cape);
    }
    g.userData.body = body;
    g.userData.wings = wings;
    g.userData.head = head;
    return g;
  }

  function beetle() {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.position.y = 0.26;
    g.add(body);
    const shell = sphere(0.32, P.beetle, 1.08, 0.82, 1.3, 8);
    shell.position.z = -0.04;
    body.add(shell);
    const sheen = sphere(0.2, P.beetleLight, 1.15, 0.38, 0.9, 6);
    sheen.position.set(-0.03, 0.18, 0.06);
    body.add(sheen);
    const split = box(0.018, 0.02, 0.64, P.inkSoft);
    split.position.set(0, 0.27, -0.02);
    body.add(split);
    const head = sphere(0.17, 0x4a3a7a, 1, 0.95, 1, 7);
    head.position.set(0, -0.02, 0.38);
    body.add(head);
    [-1, 1].forEach(s => {
      const eye = sphere(0.04, P.sun, 1, 1, 0.7, 5);
      eye.position.set(0.08 * s, 0.06, 0.5);
      body.add(eye);
    });
    const horn = cone(0.055, 0.3, P.creamDark, 5);
    horn.position.set(0, 0.14, 0.52);
    horn.rotation.x = 0.9;
    body.add(horn);
    // six chunky legs
    for (let i = 0; i < 3; i++) {
      [-1, 1].forEach(s => {
        const leg = cyl(0.02, 0.028, 0.32, P.inkSoft, 4);
        leg.position.set(0.3 * s, -0.13, 0.16 - i * 0.18);
        leg.rotation.z = s * 0.95;
        leg.rotation.x = (i - 1) * 0.25;
        body.add(leg);
        const foot = sphere(0.045, P.ink, 1, 0.6, 1, 4);
        foot.position.set(0.42 * s, -0.22, 0.16 - i * 0.18);
        body.add(foot);
      });
    }
    g.userData.body = body;
    g.userData.legPhase = rnd() * 10;
    return g;
  }

  function buildEnemy(type, boss) {
    if (type === 'snail') return snail(boss);
    if (type === 'wasp') return wasp(boss);
    return beetle();
  }

  // ------------------------------------------------------------------ strawberry goal
  function strawberry() {
    const g = new THREE.Group();
    // grassy pedestal
    const pedestal = cyl(0.62, 0.72, 0.13, P.leafDark, 10);
    addTo(g, pedestal, 0, 0.065, 0);
    const pedestalTop = cyl(0.64, 0.60, 0.06, P.leaf, 10);
    addTo(g, pedestalTop, 0, 0.145, 0);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const blade = cone(0.05, 0.2, P.leafLight, 4);
      blade.position.set(Math.cos(a) * 0.56, 0.2, Math.sin(a) * 0.56);
      blade.rotation.z = Math.cos(a) * 0.8;
      blade.rotation.x = Math.sin(a) * 0.8;
      g.add(blade);
    }

    const bodyGeo = new THREE.SphereGeometry(0.62, 11, 8);
    const pos = bodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = Math.min(1, Math.max(0, (y + 0.62) / 1.24)); // 0 bottom, 1 top
      const taper = 0.18 + 0.82 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.5);
      x *= taper;
      z *= taper;
      y = y * 1.18 + (t < 0.12 ? -0.06 : 0);
      pos.setXYZ(i, x, y, z);
    }
    bodyGeo.computeVertexNormals();
    const body = mesh(bodyGeo, lam(P.berry));
    body.position.y = 0.82;
    g.add(body);

    // faceted seeds across the front
    const seedPositions = [
      [-0.24, 0.02, 0.48], [0.02, 0.12, 0.56], [0.29, 0.03, 0.46],
      [-0.14, -0.22, 0.5], [0.16, -0.2, 0.52], [0.38, -0.28, 0.3],
      [-0.36, -0.33, 0.28], [0.0, -0.44, 0.4], [-0.22, -0.53, 0.23],
      [0.24, -0.62, 0.18]
    ];
    seedPositions.forEach((p, i) => {
      const seed = sphere(0.042, P.cream, 1, 1.5, 0.55, 5);
      seed.position.set(p[0], 0.82 + p[1], p[2]);
      seed.rotation.x = -0.3;
      seed.rotation.z = (i % 2 ? 1 : -1) * 0.2;
      g.add(seed);
    });

    // little face
    [-1, 1].forEach(s => {
      const eye = sphere(0.045, P.ink, 1, 1.3, 0.5, 5);
      eye.position.set(0.16 * s, 0.92, 0.53);
      g.add(eye);
      const glint = sphere(0.013, P.white, 1, 1, 0.5, 4);
      glint.position.set(0.17 * s, 0.95, 0.565);
      g.add(glint);
    });
    const smile = torus(0.07, 0.012, P.berryDark, 6, Math.PI);
    smile.position.set(0, 0.81, 0.575);
    smile.rotation.x = Math.PI / 2;
    smile.rotation.z = Math.PI;
    g.add(smile);

    // leaf crown
    const crown = new THREE.Group();
    crown.position.set(0, 1.35, 0);
    g.add(crown);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const leafShape = new THREE.Shape();
      leafShape.moveTo(0, 0);
      leafShape.bezierCurveTo(0.09, 0.08, 0.08, 0.24, 0, 0.36);
      leafShape.bezierCurveTo(-0.08, 0.24, -0.09, 0.08, 0, 0);
      const leaf = mesh(new THREE.ShapeGeometry(leafShape), lam(i % 2 ? P.leaf : P.leafLight, { side: THREE.DoubleSide }), true, false);
      leaf.rotation.x = -Math.PI / 2;
      leaf.rotation.z = -a;
      leaf.position.set(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08);
      leaf.scale.set(1.1, 1.2, 1);
      leaf.rotation.y = 0.15;
      crown.add(leaf);
    }
    const stem = cyl(0.035, 0.05, 0.3, P.leafDark, 5);
    stem.position.y = 1.47;
    stem.rotation.z = 0.15;
    g.add(stem);

    // halo + shield
    const halo = torus(0.78, 0.018, P.cream, 24);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.08;
    g.add(halo);
    const shield = mesh(new THREE.SphereGeometry(1.05, 12, 8), new THREE.MeshBasicMaterial({
      color: 0xd6fff1, transparent: true, opacity: 0.055, depthWrite: false, side: THREE.DoubleSide
    }), false, false);
    shield.position.y = 0.85;
    g.add(shield);
    // tiny fireflies
    for (let i = 0; i < 3; i++) {
      const spark = sphere(0.022, P.sun, 1, 1, 1, 5);
      spark.position.set(Math.cos(i * 2.1) * 0.9, 1.1 + i * 0.12, Math.sin(i * 2.1) * 0.9);
      g.add(spark);
    }
    g.userData.body = body;
    g.userData.halo = halo;
    g.userData.shield = shield;
    g.userData.crown = crown;
    g.userData.baseY = 0;
    return shadowy(g);
  }

  // ------------------------------------------------------------------ scenery
  function mushroom(scale, capColor) {
    const g = new THREE.Group();
    const stem = cyl(0.06, 0.09, 0.26, P.cream, 6);
    stem.position.y = 0.13;
    g.add(stem);
    const cap = sphere(0.18, capColor || P.berry, 1, 0.62, 1, 7);
    cap.position.y = 0.29;
    g.add(cap);
    const capUnder = cyl(0.15, 0.13, 0.03, P.creamDark, 7);
    capUnder.position.y = 0.22;
    g.add(capUnder);
    for (let i = 0; i < 4; i++) {
      const dot = sphere(0.026, P.cream, 1, 0.6, 1, 4);
      const a = i * 1.7;
      dot.position.set(Math.cos(a) * 0.1, 0.33, Math.sin(a) * 0.1);
      g.add(dot);
    }
    g.scale.setScalar(scale || 1);
    return shadowy(g);
  }

  function flower(scale, color) {
    const g = new THREE.Group();
    const stem = cyl(0.015, 0.02, 0.26, P.leafDark, 4);
    stem.position.y = 0.13;
    g.add(stem);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const petal = sphere(0.06, color || P.cream, 1, 0.35, 0.7, 5);
      petal.position.set(Math.cos(a) * 0.05, 0.28, Math.sin(a) * 0.05);
      petal.rotation.y = -a;
      g.add(petal);
    }
    const center = sphere(0.035, P.sun, 1, 1, 1, 5);
    center.position.y = 0.29;
    g.add(center);
    const leaf = cone(0.04, 0.16, P.leaf, 4);
    leaf.position.set(0.05, 0.1, 0);
    leaf.rotation.z = 1.1;
    g.add(leaf);
    g.scale.setScalar(scale || 1);
    return shadowy(g);
  }

  function grassTuft(scale) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const b = cone(0.035, 0.22 + i * 0.03, i % 2 ? P.leafLight : P.leaf, 4);
      b.position.set((i - 1) * 0.045, 0.1, (i % 3 - 1) * 0.03);
      b.rotation.z = (i - 1) * 0.35;
      g.add(b);
    }
    g.scale.setScalar(scale || 1);
    return g;
  }

  function pebble(scale, color) {
    const m = mesh(new THREE.DodecahedronGeometry(0.1 * (scale || 1), 0), lam(color || P.stone));
    m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    m.scale.y = 0.6;
    return m;
  }

  function cloud(scale) {
    const g = new THREE.Group();
    const mat = lam(0xfffdf4);
    const blobs = [
      [0, 0, 0, 0.62], [0.55, -0.04, 0.05, 0.45], [-0.5, -0.05, 0.03, 0.42],
      [0.18, 0.22, 0.02, 0.42], [-0.18, 0.16, -0.02, 0.35]
    ];
    blobs.forEach(b => {
      const m = mesh(new THREE.SphereGeometry(b[3], 7, 5), mat, false, false);
      m.position.set(b[0], b[1], b[2]);
      g.add(m);
    });
    g.scale.setScalar(scale || 1);
    return g;
  }

  function miniIsland(scale) {
    const g = new THREE.Group();
    const top = cyl(0.9, 0.7, 0.22, P.leaf, 8);
    addTo(g, top, 0, 0.06, 0);
    const rim = cyl(0.92, 0.88, 0.16, P.soil, 8);
    addTo(g, rim, 0, -0.08, 0);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.0, 7, 1), lam(P.soilDark));
    rock.rotation.x = Math.PI;
    rock.position.y = -0.65;
    g.add(rock);
    const sprout = mushroom(0.75, P.berry);
    sprout.position.set(0.3, 0.16, 0.1);
    g.add(sprout);
    const f = flower(1.1, P.frostLight);
    f.position.set(-0.3, 0.16, 0.2);
    g.add(f);
    const t = grassTuft(1.2);
    t.position.set(0.2, 0.16, -0.3);
    g.add(t);
    g.scale.setScalar(scale || 1);
    return shadowy(g);
  }

  function butterfly() {
    const g = new THREE.Group();
    const body = cyl(0.015, 0.02, 0.16, P.ink, 4);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const wings = [];
    const mat = new THREE.MeshLambertMaterial({ color: P.frostLight, side: THREE.DoubleSide, flatShading: true });
    [-1, 1].forEach(s => {
      const pivot = new THREE.Group();
      const wing = mesh(new THREE.CircleGeometry(0.11, 6), mat, false, false);
      wing.scale.set(0.9, 1.3, 1);
      wing.position.set(0.1 * s, 0.02, 0);
      pivot.add(wing);
      g.add(pivot);
      wings.push(pivot);
    });
    g.userData.wings = wings;
    return g;
  }

  root.Models = {
    buildTower, buildEnemy, strawberry,
    mushroom, flower, grassTuft, pebble, cloud, miniIsland, butterfly,
    P, lam, basic, mesh, box
  };
})(window);
