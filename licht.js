/* Licht: relights the painted view of Vienna for a time of day.
 *
 * The painting is not darkened as a whole. A depth map of the scene (and maps derived from it and from the painting)
 * tell the shader, for every point: how far away it is, how long it stays in the last light, which way it faces,
 * whether it was in sun or shade when Bellotto painted it, how low the sun must sink before something casts a shadow
 * on it, whether it is water, and whether it is a window that someone will light at dusk.
 *
 *   Licht.mount(canvas, {
 *     albedo: 'img/wien-3840.webp', albedoSmall: 'img/wien-1920.webp',
 *     maps: 'img/licht',            // prefix of licht-geo.webp, licht-win.webp, licht-light.webp (see the end of this file)
 *     anchor: [0.51, 0],            // like CSS object-fit: cover with this object-position
 *     clouds: videoElementOrNull    // the packed sky video; its cloud mask becomes shadows drifting over the land
 *   }).then(function (licht) { if (licht) licht.set(0.82); });
 *
 * tau: 0 midday (12:10), 0.5 the painter's own afternoon (17:00), 0.82 sunset (20:15), 1 dusk (21:10).
 * mount resolves to null where WebGL or the textures are not available (for instance a page opened from file://).
 */
(function () {
  'use strict';

  // ---- the course of the day: values at given moments, eased between them -------------------------------------------
  var K0 = [1.00, 0.93, 0.80], A0 = [0.36, 0.40, 0.47];          // sun and sky light in the painting as it was painted
  var KEYS = {
    sun:  [[0, [1.02, 0.99, 0.93]], [0.5, K0], [0.7, [1.08, 0.74, 0.46]], [0.82, [1.18, 0.50, 0.23]], [0.88, [0.75, 0.24, 0.11]], [0.93, [0, 0, 0]], [1, [0, 0, 0]]],
    amb:  [[0, [0.39, 0.43, 0.51]], [0.5, A0], [0.7, [0.36, 0.36, 0.46]], [0.82, [0.30, 0.28, 0.43]], [0.9, [0.20, 0.21, 0.38]], [1, [0.118, 0.142, 0.305]]],
    tan:  [[0, 1.5], [0.5, 0.62], [0.7, 0.26], [0.76, 0.14], [0.82, 0.035], [1, 0]],            // height of the sun (tangent)
    fill: [[0, 0.2], [0.5, 0], [1, 0]],                                                          // midday: painted shadows open up a little
    hs:   [[0, -1.5], [0.6, -1.5], [0.7, -0.5], [0.76, -0.1], [0.82, 0.2], [0.86, 0.85], [0.9, 1.7], [0.93, 2.6], [1, 2.6]],   // the shadow of the land climbs
    kd:   [[0, 0], [0.5, 0], [0.82, 0.6], [1, 0.6]],                                             // low sun favours what faces it
    glow: [[0, 0], [0.72, 0], [0.86, 0.55], [1, 0.34]],                                          // afterglow on west faces
    kw:   [[0, 0.15], [0.5, 0], [0.62, 0], [0.74, 0.35], [0.82, 0.85], [1, 0.9]],                // how much of the water is mirror
    wr:   [[0, 0.9], [0.5, 0.9], [0.82, 0.95], [1, 0.6]],                                        // what the mirror gives back: a little less than the sky at sunset, clearly less at dusk
    dusk: [[0, 0], [0.8, 0], [0.95, 1], [1, 1]],                                                 // low ground loses colour and contrast
    hb:   [[0, 0.0008], [0.5, 0], [0.7, 0.002], [0.82, 0.0042], [0.9, 0.0055], [1, 0.0066]],     // air between us and the distance
    on:   [[0, 0], [0.84, 0], [1, 1]],                                                           // windows
    open: [[0, 0], [0.5, 0], [0.82, 1], [1, 1]],                                                 // sky light: what stands high and open keeps more of it
    hzk:  [[0, 0.15], [0.82, 0.15], [1, 0.4]],
    hzv:  [[0, 1], [0.82, 1], [1, 0.86]]
  };
  // The page's own sky at these moments (sRGB, measured from the page): the haze and the water take their colour from it.
  var SKY_T = [0, 0.25, 0.5, 0.7, 0.82, 0.9, 1];
  var SKY = {
    top:   [[93, 133, 166], [103, 124, 144], [126, 121, 136], [153, 125, 147], [171, 131, 162], [152, 119, 144], [121, 99, 116]],
    mid:   [[129, 161, 179], [142, 152, 159], [168, 149, 149], [196, 152, 155], [214, 158, 165], [194, 145, 152], [158, 124, 129]],
    low:   [[172, 184, 181], [182, 178, 166], [201, 178, 157], [221, 184, 158], [233, 191, 163], [218, 177, 154], [184, 153, 138]],
    hills: [[187, 189, 176], [195, 185, 164], [211, 186, 156], [226, 193, 157], [236, 200, 162], [222, 186, 154], [190, 160, 140]]
  };
  function lin(c) { return [Math.pow(c[0] / 255, 2.2), Math.pow(c[1] / 255, 2.2), Math.pow(c[2] / 255, 2.2)]; }
  function srgb(c) { return c.map(function (v) { return Math.round(255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2)); }); }
  Object.keys(SKY).forEach(function (k) { KEYS['sky_' + k] = SKY[k].map(function (c, i) { return [SKY_T[i], lin(c)]; }); });

  function key(name, tau) {
    var p = KEYS[name], i = 0;
    while (i < p.length - 2 && tau >= p[i + 1][0]) i++;
    var t = Math.min(1, Math.max(0, (tau - p[i][0]) / (p[i + 1][0] - p[i][0])));
    t = t * t * (3 - 2 * t);
    var a = p[i][1], b = p[i + 1][1];
    return typeof a === 'number' ? a + (b - a) * t : a.map(function (v, j) { return v + (b[j] - v) * t; });
  }
  function mix(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }
  function state(tau) {
    tau = Math.min(1, Math.max(0, tau));
    var top = key('sky_top', tau), s = { tau: tau };
    ['sun', 'amb', 'tan', 'fill', 'hs', 'kd', 'glow', 'kw', 'hb', 'on', 'open', 'wr', 'dusk'].forEach(function (k) { s[k] = key(k, tau); });
    var v = key('hzv', tau);
    s.haze = mix(key('sky_hills', tau), top, key('hzk', tau)).map(function (x) { return x * v; });   // after sunset the air is lit from above
    s.skyLo = key('sky_low', tau);
    s.skyHi = mix(key('sky_mid', tau), top, 0.5);
    return s;
  }

  // ---- shaders ----------------------------------------------------------------------------------------------------------
  var VERT = [
    'attribute vec2 p;',
    'uniform vec4 uFit;',                       // picture uv = vec2(x, 1 - y) * uFit.xy + uFit.zw   (object-fit: cover)
    'varying vec2 vP;', 'varying vec2 vUv;',
    'void main(){ vP = p * 0.5 + 0.5; vUv = vec2(vP.x, 1.0 - vP.y) * uFit.xy + uFit.zw; gl_Position = vec4(p, 0.0, 1.0); }'
  ].join('\n');

  var HEAD = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 vP;', 'varying vec2 vUv;'
  ].join('\n');

  var LIGHT = HEAD + '\n' + [
    'uniform sampler2D uAlb, uGeo, uWin, uLit;',
    'uniform vec3 uSun, uAmb, uHaze, uSkyLo, uSkyHi;',
    'uniform float uTan, uFill, uHs, uKd, uGlow, uKw, uHb, uOn, uOpen, uWr, uDusk, uCache, uEdge;',
    'const vec3 K0 = vec3(1.00, 0.93, 0.80);', 'const vec3 A0 = vec3(0.36, 0.40, 0.47);', 'const vec3 LW = vec3(0.2126, 0.7152, 0.0722);', 'const float WREF = 0.30;',     // a little above the brightness of the pond's open water as painted (0.27)
    'float sh(float a, float t){ return smoothstep(0.72 * t, 1.25 * t + 0.01, a); }',          // is something standing between this point and a sun this low?
    'void main(){',
    '  vec4 t = texture2D(uAlb, vec2(clamp(vUv.x, uEdge, 1.0 - uEdge), vUv.y));',               // premultiplied; the cut-out is see-through in its outermost columns, so those repeat their neighbours
    '  float a = t.a;',
    '  if (a < 0.004) { gl_FragColor = vec4(0.0); return; }',
    '  vec3 c = pow(t.rgb / a, vec3(2.2));',
    '  float gy = clamp(vUv.y, 0.002, 0.998) * 0.5;',
    '  vec3 g1 = texture2D(uGeo, vec2(vUv.x, gy)).rgb;',                                        // how long in the light, ground distance, facing
    '  vec3 g2 = texture2D(uGeo, vec2(vUv.x, gy + 0.5)).rgb;',                                  // shadow horizon, window glow
    '  vec3 w = texture2D(uWin, vUv).rgb;',                                                     // window, its moment, water
    '  float Sb = texture2D(uLit, vec2(vUv.x, gy)).r;',                                         // sun or shade in the painting
    '  float dq = texture2D(uLit, vec2(vUv.x, gy + 0.5)).r;',                                   // depth (fourth root of nearness)
    '  float LL = g1.r * 2.9 - 0.7;',
    '  float Dn = dq * dq; Dn *= Dn;',
    '  float nx = g1.b * 2.0 - 1.0;',
    '  float A = g2.r * g2.r * 0.62;',
    '  float Wm = w.b;',
    // direct sun: the painted light, minus the shadows that grow as the sun sinks, minus the shadow of the land climbing from below
    '  float v = Sb + (1.0 - Sb) * uFill;',
    '  float extra = clamp(sh(A, uTan) - sh(A, 0.62), 0.0, 1.0);',
    '  float hv = smoothstep(uHs - 0.3, uHs + 0.3, LL);',
    '  float facing = clamp(1.0 - uKd * nx, 0.3, 1.7);',
    '  float direct = v * (1.0 - 0.85 * extra) * hv * facing;',
    // light of the sky: a little more for what stands high and open, and the afterglow on faces turned west
    '  vec3 ambpx = uAmb * mix(1.0, 0.9 + 0.12 * smoothstep(0.0, 1.5, LL), uOpen)',
    '             + uGlow * clamp(-nx, 0.0, 1.0) * (0.35 + 0.65 * smoothstep(0.0, 1.2, LL)) * vec3(0.22, 0.10, 0.07);',
    '  vec3 den = K0 * Sb + A0;',                                                               // take the painted light out ...
    '  vec3 sunL = c * uSun * direct / den;',                                                   // ... and put the light of this hour in
    // at dusk the eye loses colour and contrast first where it is darkest: the low ground falls into one cool shade,
    // light sand and dark lawn draw together, while walls and towers above keep their own lightness
    '  float lc = dot(c, LW);',
    '  float gw = uDusk * (1.0 - smoothstep(-0.2, 0.6, LL));',
    '  vec3 ca = mix(c, vec3(lc) * vec3(0.90, 0.98, 1.14), 0.65 * gw) * mix(1.0, min(1.1, pow(0.15 / max(lc, 0.02), 0.55)), gw);',
    '  vec3 ambL = ca * ambpx / den;',
    // Water mirrors the sky just above the horizon (it is seen at a shallow angle), a little dimmer than the sky itself.
    // The mirror is scaled by how bright the painter made each stroke of water, so the ripples stay, the reflections of
    // bank, wall and trees stay dark, and anything dark that is not water but lies inside the outline stays dark too.
    '  float wk = Wm * uKw;',
    '  float rel = min(pow(max(lc, 0.00001) / WREF, 0.8), 1.08);',                              // the lightest ripples stay below the sky they mirror
    '  vec3 mirror = mix(uSkyLo, uSkyHi, 0.3 * smoothstep(0.22, 0.6, Dn)) * rel * uWr;',
    // air: little over the garden, a veil over the city, most of the hills
    '  float hz = 1.0 - exp(-uHb / pow(Dn + 0.012, 1.3));',
    '  sunL *= (1.0 - wk) * (1.0 - hz);',
    '  ambL = (ambL * (1.0 - wk) + mirror * wk) * (1.0 - hz) + uHaze * hz;',
    // windows: each has its own moment to be lit
    '  float won = smoothstep(w.g * 0.9, w.g * 0.9 + 0.08, uOn);',
    '  float gon = smoothstep(w.g * 0.9, w.g * 0.9 + 0.10, uOn);',
    '  ambL += w.r * won * vec3(1.0, 0.60, 0.22) * 1.2 + g2.b * gon * vec3(1.0, 0.52, 0.18) * 0.9 * c;',
    '  vec3 l = ambL + sunL;',
    '  vec3 o = pow(clamp(l, 0.0, 1.0), vec3(1.0 / 2.2));',
    '  if (uCache > 0.5) gl_FragColor = vec4(o, clamp(dot(sunL, LW) / max(dot(l, LW), 0.0001), 0.0, 1.0));',   // colour + how much of it is direct sun
    '  else gl_FragColor = vec4(o * a, a);',
    '}'
  ].join('\n');

  // Per video frame: the cached light, minus the sun where a cloud passes. Three lookups and the picture's alpha.
  var COMP = HEAD + '\n' + [
    'uniform sampler2D uCacheTex, uAlb, uGeo, uCloud;',
    'uniform float uCs, uEdge;',
    'void main(){',
    '  float a = texture2D(uAlb, vec2(clamp(vUv.x, uEdge, 1.0 - uEdge), vUv.y)).a;',
    '  if (a < 0.004) { gl_FragColor = vec4(0.0); return; }',
    '  vec4 L = texture2D(uCacheTex, vP);',
    '  float zg = texture2D(uGeo, vec2(vUv.x, clamp(vUv.y, 0.002, 0.998) * 0.5)).g / 3.0;',     // 1 / distance over the ground
    '  float cloud = 1.0 - texture2D(uCloud, vec2(vP.x, 1.0 - 2.6 * zg)).r;',                   // the cloud above this place: the sky, mirrored at the horizon
    '  float s = L.a * uCs * smoothstep(0.3, 0.8, cloud);',
    '  vec3 f = pow(1.0 - s * vec3(1.0, 0.93, 0.80), vec3(1.0 / 2.2));',                        // the warm part of the light goes, the cool part stays
    '  gl_FragColor = vec4(L.rgb * f * a, a);',
    '}'
  ].join('\n');

  function program(gl, fs) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p: p, u: u };
  }
  function load(url) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () { ok(im); }; im.onerror = function () { no(new Error('cannot load ' + url)); };
      im.src = url;
    });
  }

  function mount(canvas, opt) {
    opt = opt || {};
    var maps = opt.maps || 'img/licht';
    var files = typeof maps === 'string' ? { geo: maps + '-geo.webp', win: maps + '-win.webp', light: maps + '-light.webp' } : maps;
    var anchor = opt.anchor || [0.5, 0.5];
    var attrs = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };
    var gl2 = null, gl = null;
    try { gl2 = canvas.getContext('webgl2', attrs); gl = gl2 || canvas.getContext('webgl', attrs); } catch (e) { gl = null; }
    if (!gl) return Promise.resolve(null);

    var maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    var dpr = function () { return Math.min(window.devicePixelRatio || 1, 2); };
    var wantBig = function () { return !!opt.albedo && maxTex >= 3840 && (!opt.albedoSmall || canvas.clientWidth * dpr() > 2100 || canvas.clientHeight * dpr() > 740); };
    var big = wantBig();

    // WebGL refuses pictures from another origin (a page opened from disk, or shown inside a sandboxed preview).
    // Then the same pictures are taken from one script file, where they sit as data URLs: those always count as the page's own.
    function usable(im) {
      try { var c = document.createElement('canvas'); c.width = c.height = 1; var x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); return true; }
      catch (e) { return false; }
    }
    function embedded() {
      return new Promise(function (ok, no) {
        if (window.LichtData) return ok(window.LichtData);
        var sc = document.createElement('script');
        sc.onload = function () { window.LichtData ? ok(window.LichtData) : no(new Error('no embedded pictures')); };
        sc.onerror = function () { no(new Error('cannot load the embedded pictures')); };
        sc.src = opt.embedded || (typeof maps === 'string' ? maps + '-data.js' : 'img/licht-data.js');
        document.head.appendChild(sc);
      });
    }
    var four = Promise.all([load(big ? opt.albedo : (opt.albedoSmall || opt.albedo)), load(files.geo), load(files.win), load(files.light)])
      .then(function (im) { if (!im.every(usable)) throw new Error('pictures are not readable here'); return im; })
      .catch(function () { return embedded().then(function (d) { return Promise.all([load(d.albedo), load(d.geo), load(d.win), load(d.light)]); }); });

    return four.then(function (im) {
      var light, comp, quad, tex = {}, cache = null, fbo = null, cloudCv = null, cloudCtx = null, cloudOk = false;
      var picW = 3840, picH = 1329;                                 // the picture's own proportions
      var tau = 0.5, shown = -1, dirty = true, raf = 0, dead = false, cloudsOn = false, albW = im[0].naturalWidth || 3840;

      function texture(image, mip) {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);     // throws on a page opened from file://
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (mip && gl2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return t;
      }
      function build() {
        light = program(gl, LIGHT); comp = program(gl, COMP);
        quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);       // colours next to the cut-out edge are filtered correctly: no fringe
        tex.alb = texture(im[0], true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        tex.geo = texture(im[1]); tex.win = texture(im[2]); tex.lit = texture(im[3]);
        tex.cloud = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.cloud);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        cache = null; fbo = gl.createFramebuffer();
      }
      try { build(); } catch (e) { if (window.console) console.warn('Licht: ' + e.message); return null; }

      function fit() {                                              // object-fit: cover with object-position = anchor
        var bw = canvas.clientWidth || 1, bh = canvas.clientHeight || 1;
        var sc = Math.max(bw / picW, bh / picH), rw = picW * sc, rh = picH * sc;
        return [bw / rw, bh / rh, (rw - bw) * anchor[0] / rw, (rh - bh) * anchor[1] / rh];
      }
      function size() {
        var bw = canvas.clientWidth, bh = canvas.clientHeight;
        if (!bw || !bh) return false;
        var k = dpr(), w = Math.round(bw * k), h = Math.round(bh * k), cap = Math.min(3840, maxTex);
        if (w > cap) { h = Math.round(h * cap / w); w = cap; }
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; cache = null; }
        return true;
      }
      function bind(unit, t, loc) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }
      function ensureCache() {
        if (cache) return;
        cache = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, cache);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cache, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        dirty = true;
      }
      function lighting(toCache) {
        var s = state(tau), u = light.u;
        gl.useProgram(light.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, toCache ? fbo : null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform4fv(u.uFit, fit()); gl.uniform1f(u.uEdge, 2.5 / albW);
        bind(0, tex.alb, u.uAlb); bind(1, tex.geo, u.uGeo); bind(2, tex.win, u.uWin); bind(3, tex.lit, u.uLit);
        gl.uniform3fv(u.uSun, s.sun); gl.uniform3fv(u.uAmb, s.amb); gl.uniform3fv(u.uHaze, s.haze); gl.uniform3fv(u.uSkyLo, s.skyLo); gl.uniform3fv(u.uSkyHi, s.skyHi);
        gl.uniform1f(u.uTan, s.tan); gl.uniform1f(u.uFill, s.fill); gl.uniform1f(u.uHs, s.hs); gl.uniform1f(u.uKd, s.kd); gl.uniform1f(u.uGlow, s.glow);
        gl.uniform1f(u.uKw, s.kw); gl.uniform1f(u.uHb, s.hb); gl.uniform1f(u.uOn, s.on); gl.uniform1f(u.uOpen, s.open); gl.uniform1f(u.uWr, s.wr); gl.uniform1f(u.uDusk, s.dusk); gl.uniform1f(u.uCache, toCache ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      function composite() {
        var u = comp.u;
        gl.useProgram(comp.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform4fv(u.uFit, fit()); gl.uniform1f(u.uEdge, 2.5 / albW);
        bind(0, cache, u.uCacheTex); bind(1, tex.alb, u.uAlb); bind(2, tex.geo, u.uGeo); bind(4, tex.cloud, u.uCloud);
        gl.uniform1f(u.uCs, 0.62);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      function clouds() {                                           // the mask part of the packed sky video, small: soft shadows for free
        var v = opt.clouds;
        if (!v || v.readyState < 2 || !v.videoWidth) return false;
        if (!cloudCv) { cloudCv = document.createElement('canvas'); cloudCv.width = 160; cloudCv.height = 90; cloudCtx = cloudCv.getContext('2d'); }
        try {
          cloudCtx.drawImage(v, 0, v.videoHeight * 2 / 3 + 1, v.videoWidth / 2, v.videoHeight / 3 - 1, 0, 0, 160, 90);
          gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex.cloud);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cloudCv);
          return true;
        } catch (e) { opt.clouds = null; return false; }
      }
      function draw() {
        raf = 0;
        if (dead || !size()) return;
        if (cloudsOn) cloudOk = clouds() || cloudOk;
        if (cloudsOn && cloudOk) {
          ensureCache();
          if (dirty) { lighting(true); dirty = false; shown = tau; }
          composite();
        } else if (dirty) { lighting(false); dirty = false; shown = tau; }
      }
      function ask() { if (!raf && !dead) raf = requestAnimationFrame(draw); }

      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; });
      canvas.addEventListener('webglcontextrestored', function () { try { build(); dead = false; dirty = true; ask(); } catch (e) { /* the page keeps its still image */ } });

      var api = {
        set: function (t) {
          t = Math.min(1, Math.max(0, +t || 0));
          if (Math.abs(t - shown) < 0.0015 && !dirty) { tau = t; return; }
          tau = t; dirty = true; ask();
        },
        resize: function () {
          if (!big && wantBig()) {                                  // the box grew: fetch the large picture once
            big = true;
            load(opt.albedo).then(function (image) {
              if (dead) return;
              gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); var t = texture(image, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
              gl.deleteTexture(tex.alb); tex.alb = t; albW = image.naturalWidth || albW; dirty = true; ask();
            }, function () {});
          }
          dirty = true; ask();
        },
        tick: function () { if (opt.clouds) { cloudsOn = true; ask(); } },
        palette: function (t) {
          var s = state(t === undefined ? tau : t);
          return { sun: srgb(s.sun), ambient: srgb(s.amb), haze: srgb(s.haze) };
        },
        render: function () { if (raf) cancelAnimationFrame(raf); dirty = true; draw(); },   // draw now (for tests)
        time: function (n) {                                         // milliseconds for one lighting update at the current size
          var px = new Uint8Array(4), t0 = performance.now(); n = n || 3;
          for (var i = 0; i < n; i++) { dirty = true; draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
          return (performance.now() - t0) / n;
        },
        gl: gl
      };
      api.set(opt.tau === undefined ? 0.5 : opt.tau);
      return api;
    }).catch(function (e) { if (window.console) console.warn('Licht: ' + (e && e.message)); return null; });
  }

  /* The maps (made once from the painting and a monocular depth map of it; all cover the same 3840 x 1329 picture):
   *   licht-light.webp  grey, 1920 x 1330.  Top half: the painter's own light (1 = in the sun, 0 = in shade, relative to
   *                     the surroundings). Bottom half: depth, stored as the fourth root of nearness (0 = the hills).
   *   licht-geo.webp    RGB, 960 x 666, lossless.  Top half: R how long a place stays in the last light ((R * 2.9) - 0.7:
   *                     below 0 the near gardens, 0 the garden line, 1 eye level, 2 the tip of the Stephansdom),
   *                     G 1 / distance over the ground (times 3) for laying cloud shadows on the land, B facing
   *                     (0 = turned left towards the evening sun, 1 = turned right).  Bottom half: R the height of the sun
   *                     below which something casts a shadow on this place (square root of tangent / 0.62),
   *                     G and B the spill of light around lit windows.
   *   licht-win.webp    RGB, 1920 x 665, lossless.  R windows that are lit at dusk, G the moment each one is lit
   *                     (0 early, 1 late), B water (the pond, without the people standing in front of it).
   */
  window.Licht = { mount: mount, state: state };
})();
