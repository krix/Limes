/* ============================================================
   THE LAST STRAWBERRY — all gameplay balance lives here.
   Edit this file to tweak towers, enemies, waves or economy.
   ============================================================ */
(function (root) {
  'use strict';

  const GRID = { cols: 7, rows: 11, tile: 1 };

  // World position of a grid cell: col 0 is left, row 0 is the far/top side.
  const cellToWorld = (c, r) => ({ x: c - (GRID.cols - 1) / 2, z: r - (GRID.rows - 1) / 2 });

  // One winding path, given as corners in grid coordinates.
  // The first point sits just off the top edge (the spawn burrow).
  const PATH = [
    [3, -0.55], [3, 0], [3, 1], [5, 1], [5, 3], [1, 3], [1, 5],
    [3, 5], [3, 7], [5, 7], [5, 9], [2, 9], [2, 10]
  ].map(([c, r]) => cellToWorld(c, r));

  // Rasterise the path into blocked tiles, derived from PATH so there is one source of truth.
  const pathTiles = new Set();
  const key = (c, r) => c + ',' + r;
  for (let i = 1; i < PATH.length; i++) {
    const a = PATH[i - 1], b = PATH[i];
    const ac = a.x + (GRID.cols - 1) / 2, ar = a.z + (GRID.rows - 1) / 2;
    const bc = b.x + (GRID.cols - 1) / 2, br = b.z + (GRID.rows - 1) / 2;
    const steps = Math.max(1, Math.round(Math.max(Math.abs(bc - ac), Math.abs(br - ar)) * 4));
    for (let s = 0; s <= steps; s++) {
      const c = Math.round(ac + (bc - ac) * (s / steps));
      const r = Math.round(ar + (br - ar) * (s / steps));
      if (r >= 0) pathTiles.add(key(c, r));
    }
  }
  // The final strawberry tile is also off-limits.
  pathTiles.add(key(2, 10));

  const CONFIG = {
    grid: GRID,
    path: PATH,
    pathTiles,
    spawn: PATH[0],
    goal: { c: 2, r: 10 },

    economy: {
      startCoins: 150,
      lives: 10,
      sellRate: 0.7,
      startingWave: 1,
      lastWave: 10
    },

    towers: {
      pea: {
        name: 'Pea Shooter',
        role: 'Fast single shots',
        blurb: 'Cheap and cheerful. Keeps the little ones moving.',
        cost: 60,
        color: '#7CC24B',
        deep: '#2F6B46',
        icon: 'pea',
        levels: [
          { damage: 7,  range: 2.35, cooldown: 0.80, speed: 9,  upgrade: 70,  label: 'Sprout' },
          { damage: 10, range: 2.55, cooldown: 0.68, speed: 10, upgrade: 100, label: 'Snapper' },
          { damage: 14, range: 2.80, cooldown: 0.56, speed: 11, upgrade: null, label: 'Pea Pod' }
        ]
      },
      melon: {
        name: 'Melon Catapult',
        role: 'Slow splash damage',
        blurb: 'One heavy melon, a whole crowd of bruises.',
        cost: 110,
        color: '#F0A15A',
        deep: '#A85E33',
        icon: 'melon',
        levels: [
          { damage: 26, range: 3.00, cooldown: 2.10, speed: 5.5, splash: 0.95, upgrade: 110, label: 'Seedling' },
          { damage: 40, range: 3.20, cooldown: 1.85, speed: 6.0, splash: 1.10, upgrade: 150, label: 'Thumper' },
          { damage: 58, range: 3.50, cooldown: 1.60, speed: 6.5, splash: 1.30, upgrade: null, label: 'Melonarch' }
        ]
      },
      frost: {
        name: 'Frost Flower',
        role: 'Chills the crowd',
        blurb: 'A cold snap in a flowerbed. Slows every pest nearby.',
        cost: 80,
        color: '#9A8CE0',
        deep: '#5C5090',
        icon: 'frost',
        levels: [
          { damage: 3, range: 2.40, cooldown: 1.35, slow: 0.55, slowTime: 1.5, upgrade: 75,  label: 'Snowbud' },
          { damage: 5, range: 2.70, cooldown: 1.20, slow: 0.50, slowTime: 1.8, upgrade: 105, label: 'Frostbell' },
          { damage: 7, range: 3.00, cooldown: 1.05, slow: 0.42, slowTime: 2.2, upgrade: null, label: 'Glacier' }
        ]
      }
    },

    enemies: {
      snail: {
        name: 'Snail',
        hp: 38,
        speed: 1.05,
        reward: 6,
        leak: 1,
        radius: 0.28,
        color: '#7FA8D9',
        trail: '#DCEBB8',
        scale: 1
      },
      wasp: {
        name: 'Wasp',
        hp: 22,
        speed: 2.08,
        reward: 7,
        leak: 1,
        radius: 0.26,
        color: '#FFC94A',
        trail: '#2F3B35',
        scale: 0.92,
        flying: true
      },
      beetle: {
        name: 'Beetle',
        hp: 150,
        speed: 0.66,
        reward: 12,
        leak: 2,
        radius: 0.38,
        color: '#6D5AB8',
        trail: '#C9BFF0',
        scale: 1.08
      },
      queen: {
        name: 'Queen Wasp',
        hp: 2200,
        speed: 0.62,
        reward: 140,
        leak: 10,
        radius: 0.72,
        color: '#FFB52E',
        trail: '#2F3B35',
        scale: 2.1,
        flying: true,
        boss: true
      }
    },

    // Groups spawn relative to the "Next wave" press. hpMul scales every enemy in that wave.
    waves: [
      { bonus: 20, hpMul: 1.00, speedMul: 1.00, groups: [
        { type: 'snail', count: 6, gap: 1.15, delay: 0.2 }
      ]},
      { bonus: 22, hpMul: 1.12, speedMul: 1.00, groups: [
        { type: 'snail', count: 8, gap: 1.05, delay: 0.2 },
        { type: 'wasp', count: 3, gap: 0.9, delay: 5.0 }
      ]},
      { bonus: 26, hpMul: 1.30, speedMul: 1.00, groups: [
        { type: 'snail', count: 10, gap: 0.95, delay: 0.2 },
        { type: 'wasp', count: 6, gap: 0.8, delay: 4.0 }
      ]},
      { bonus: 30, hpMul: 1.52, speedMul: 1.03, groups: [
        { type: 'beetle', count: 5, gap: 1.6, delay: 0.4 },
        { type: 'wasp', count: 8, gap: 0.7, delay: 3.0 }
      ]},
      { bonus: 34, hpMul: 1.80, speedMul: 1.07, groups: [
        { type: 'snail', count: 12, gap: 0.85, delay: 0.2 },
        { type: 'wasp', count: 8, gap: 0.7, delay: 4.0 },
        { type: 'beetle', count: 5, gap: 1.5, delay: 8.0 }
      ]},
      { bonus: 38, hpMul: 2.15, speedMul: 1.12, groups: [
        { type: 'wasp', count: 16, gap: 0.55, delay: 0.3 },
        { type: 'beetle', count: 7, gap: 1.4, delay: 3.0 }
      ]},
      { bonus: 42, hpMul: 2.55, speedMul: 1.18, groups: [
        { type: 'snail', count: 16, gap: 0.7, delay: 0.2 },
        { type: 'wasp', count: 12, gap: 0.6, delay: 4.0 },
        { type: 'beetle', count: 7, gap: 1.3, delay: 6.0 }
      ]},
      { bonus: 50, hpMul: 3.00, speedMul: 1.25, groups: [
        { type: 'wasp', count: 20, gap: 0.5, delay: 0.2 },
        { type: 'beetle', count: 10, gap: 1.2, delay: 2.5 }
      ]},
      { bonus: 60, hpMul: 3.55, speedMul: 1.33, groups: [
        { type: 'snail', count: 20, gap: 0.65, delay: 0.2 },
        { type: 'wasp', count: 16, gap: 0.55, delay: 3.0 },
        { type: 'beetle', count: 11, gap: 1.1, delay: 5.0 }
      ]},
      { bonus: 80, hpMul: 4.20, speedMul: 1.42, bossHp: 4600, groups: [
        { type: 'beetle', count: 16, gap: 0.95, delay: 0.4 },
        { type: 'wasp', count: 24, gap: 0.45, delay: 2.0 },
        { type: 'snail', count: 14, gap: 0.7, delay: 4.0 },
        { type: 'queen', count: 1, gap: 1, delay: 14.0 }
      ], boss: true }
    ]
  };

  root.CONFIG = CONFIG;
  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
