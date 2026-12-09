/* Texture loading with one shared cache. */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const loader = new THREE.TextureLoader();

  const defs = {
    grass: { url: 'assets/tex/grass.png', wrap: true, repeat: [7, 11] },
    path: { url: 'assets/tex/path.png', wrap: false },
    plot: { url: 'assets/tex/plot.png' },
    spark: { url: 'assets/tex/spark.png' },
    dot: { url: 'assets/tex/dot.png' }
  };

  const cache = {};

  function loadOne(name, def) {
    return new Promise((resolve, reject) => {
      loader.load(def.url, tex => {
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = 4;
        if (def.wrap) {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          if (def.repeat) tex.repeat.set(def.repeat[0], def.repeat[1]);
        } else {
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
        }
        tex.name = name;
        cache[name] = tex;
        resolve(tex);
      }, undefined, err => {
        console.warn('Texture failed:', def.url, err);
        reject(new Error('Could not load ' + def.url));
      });
    });
  }

  function loadAll() {
    const jobs = Object.keys(defs).map(name => loadOne(name, defs[name]));
    return Promise.all(jobs).then(() => cache);
  }

  function get(name) {
    return cache[name];
  }

  function makeCanvasTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    draw(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 2;
    return tex;
  }

  root.Assets = { loadAll, get, makeCanvasTexture };
})(window);
