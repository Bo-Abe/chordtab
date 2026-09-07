/* player.js — lecteur YouTube embarque (IFrame API) */
(function (global) {
  'use strict';

  let api = null;          // promesse de chargement de l'API
  let player = null;
  let ready = false;
  let currentId = null;
  let tick = null;
  const listeners = { time: [], state: [] };

  const loop = { a: null, b: null, on: false };

  function parseId(input) {
    if (!input) return null;
    const s = String(input).trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const pats = [
      /[?&]v=([\w-]{11})/,
      /youtu\.be\/([\w-]{11})/,
      /youtube\.com\/embed\/([\w-]{11})/,
      /youtube\.com\/shorts\/([\w-]{11})/,
      /youtube\.com\/live\/([\w-]{11})/
    ];
    for (const p of pats) {
      const m = p.exec(s);
      if (m) return m[1];
    }
    return null;
  }

  function loadAPI() {
    if (api) return api;
    api = new Promise(function (resolve) {
      if (global.YT && global.YT.Player) return resolve(global.YT);
      const prev = global.onYouTubeIframeAPIReady;
      global.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') prev();
        resolve(global.YT);
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    });
    return api;
  }

  function emit(kind, val) { listeners[kind].forEach(function (f) { f(val); }); }

  function startTick() {
    if (tick) return;
    tick = setInterval(function () {
      if (!ready || !player.getCurrentTime) return;
      const t = player.getCurrentTime();
      if (loop.on && loop.a != null && loop.b != null && t >= loop.b) {
        player.seekTo(loop.a, true);
        return;
      }
      emit('time', t);
    }, 250);
  }

  /** cree ou recharge le lecteur dans #elId */
  function load(elId, urlOrId, startSec) {
    const id = parseId(urlOrId);
    if (!id) return Promise.reject(new Error('URL YouTube invalide'));
    return loadAPI().then(function (YT) {
      return new Promise(function (resolve) {
        if (player && ready) {
          currentId = id;
          player.loadVideoById({ videoId: id, startSeconds: startSec || 0 });
          player.pauseVideo();
          resolve(player);
          return;
        }
        currentId = id;
        player = new YT.Player(elId, {
          videoId: id,
          playerVars: {
            playsinline: 1, rel: 0, modestbranding: 1,
            start: Math.floor(startSec || 0), origin: location.origin
          },
          events: {
            onReady: function () { ready = true; startTick(); resolve(player); },
            onStateChange: function (e) { emit('state', e.data); }
          }
        });
      });
    });
  }

  const api_ = {
    parseId: parseId,
    load: load,
    isReady: function () { return ready; },
    videoId: function () { return currentId; },
    play: function () { if (ready) player.playVideo(); },
    pause: function () { if (ready) player.pauseVideo(); },
    toggle: function () {
      if (!ready) return;
      const st = player.getPlayerState();
      if (st === 1) player.pauseVideo(); else player.playVideo();
    },
    isPlaying: function () { return ready && player.getPlayerState() === 1; },
    seek: function (sec) { if (ready) { player.seekTo(Math.max(0, sec), true); } },
    nudge: function (delta) { if (ready) player.seekTo(Math.max(0, player.getCurrentTime() + delta), true); },
    time: function () { return ready ? player.getCurrentTime() : 0; },
    duration: function () { return ready ? player.getDuration() : 0; },
    setRate: function (r) { if (ready) player.setPlaybackRate(r); },
    setVolume: function (v) { if (ready) player.setVolume(v); },
    loop: loop,
    setLoopA: function (t) { loop.a = t == null ? api_.time() : t; },
    setLoopB: function (t) { loop.b = t == null ? api_.time() : t; },
    clearLoop: function () { loop.a = loop.b = null; loop.on = false; },
    on: function (kind, fn) { if (listeners[kind]) listeners[kind].push(fn); }
  };

  global.YTPlayer = api_;
})(window);
