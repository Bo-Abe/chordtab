/* app.js — logique de l'application */
(function () {
  'use strict';

  const C = window.Chords;
  const P = window.SongParser;
  const YTP = window.YTPlayer;

  const $ = function (id) { return document.getElementById(id); };
  const KEY_SONGS = 'gc.songs.v1';
  const KEY_SET = 'gc.settings.v1';
  const KEY_CUR = 'gc.current.v1';

  const DEMO = [
    '{title: Ma première chanson}',
    '{artist: Moi}',
    '{key: G}',
    '{capo: 0}',
    '',
    '{c: Intro}',
    '[G] [D] [Em] [C]',
    '',
    '{time: 0:12}',
    '{c: Couplet 1}',
    'Écris [G]ici tes propres pa[D]roles,',
    'et place les ac[Em]cords entre cro[C]chets.',
    '',
    '{soc: Refrain}',
    'Le re[C]frain se met en cou[G]leur,',
    'clique un ac[D]cord pour voir le dia[Em]gramme.',
    '{eoc}',
    '',
    '{c: Tablature}',
    '{sot}',
    'e|--3-----2-----0-----|',
    'B|--0-----3-----0-----|',
    'G|--0-----2-----0-----|',
    '{eot}'
  ].join('\n');

  /* ------------------------------- etat ------------------------------- */

  let songs = [];
  let current = null;
  let settings = {
    theme: 'dark', fontSize: 17, cols: false, flat: false,
    french: false, scrollSpeed: 30
  };
  let song = null;          // resultat de parse()
  let scrolling = false;
  let rafId = null, lastTs = 0, scrollAcc = 0;
  let followVideo = true;

  /* ----------------------------- persistance ---------------------------- */

  function loadAll() {
    try { songs = JSON.parse(localStorage.getItem(KEY_SONGS) || '[]'); } catch (e) { songs = []; }
    try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY_SET) || '{}')); } catch (e) { }
    if (!songs.length) {
      songs = [newSong('Ma première chanson', 'Moi', DEMO)];
    }
    const cur = localStorage.getItem(KEY_CUR);
    current = songs.filter(function (s) { return s.id === cur; })[0] || songs[0];
  }

  function saveSongs() { localStorage.setItem(KEY_SONGS, JSON.stringify(songs)); }
  function saveSettings() { localStorage.setItem(KEY_SET, JSON.stringify(settings)); }
  function saveCurrent() { if (current) localStorage.setItem(KEY_CUR, current.id); }

  function newSong(title, artist, content) {
    return {
      id: 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: title || 'Sans titre', artist: artist || '',
      content: content || '', video: '', transpose: 0, capo: 0,
      updated: Date.now()
    };
  }

  /* ------------------------------- rendu -------------------------------- */

  function refresh() {
    if (!current) return;
    song = P.parse(P.normalize(current.content || ''));
    const meta = song.meta;
    const title = current.title || meta.title || 'Sans titre';
    const artist = current.artist || meta.artist || '';
    $('hTitle').textContent = title;
    $('hArtist').textContent = artist;
    document.title = title + (artist ? ' — ' + artist : '') + ' | Accords & Paroles';

    if (meta.capo && !current._capoApplied) {
      current.capo = parseInt(meta.capo, 10) || 0;
      current._capoApplied = true;
    }

    const opts = {
      transpose: current.transpose || 0, capo: current.capo || 0,
      flat: settings.flat, french: settings.french
    };

    // en-tete
    let mb = '<h1>' + C.esc(title) + '</h1>';
    if (artist) mb += '<div class="sub">' + C.esc(artist) + '</div>';
    const tags = [];
    if (meta.key) tags.push('Tonalité : ' + C.esc(meta.key));
    if (current.capo) tags.push('Capo : ' + current.capo);
    if (current.transpose) tags.push('Transposé : ' + (current.transpose > 0 ? '+' : '') + current.transpose);
    if (meta.tempo) tags.push(meta.tempo + ' bpm');
    if (tags.length) mb += '<div class="tags">' + tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div>';
    $('metaBar').innerHTML = mb;

    // bandeau de diagrammes
    const uniq = P.uniqueChords(song, opts);
    $('chordStrip').innerHTML = uniq.map(function (ch) { return C.diagramSVG(ch, { width: 96 }); }).join('');

    // partition
    const sheet = $('sheet');
    sheet.innerHTML = P.render(song, opts);
    sheet.classList.toggle('cols', !!settings.cols);

    $('trVal').textContent = (current.transpose > 0 ? '+' : '') + (current.transpose || 0);
    $('capoVal').textContent = current.capo || 0;

    // video declaree dans le texte
    const v = current.video || meta.video;
    if (v && YTP.parseId(v) && YTP.parseId(v) !== YTP.videoId()) {
      $('videoUrl').value = v;
      if (!$('videoPanel').hidden) loadVideo(v);
    }
    $('btnVideo').classList.toggle('on', !!v);
  }

  function renderPreview() {
    const s = P.parse(P.normalize($('edText').value));
    $('livePreview').innerHTML = P.render(s, {
      transpose: current.transpose || 0, capo: current.capo || 0,
      flat: settings.flat, french: settings.french
    });
  }

  function renderList() {
    const q = ($('songSearch').value || '').toLowerCase();
    const ul = $('songList');
    ul.innerHTML = '';
    songs
      .filter(function (s) {
        return !q || (s.title + ' ' + s.artist).toLowerCase().indexOf(q) > -1;
      })
      .sort(function (a, b) { return b.updated - a.updated; })
      .forEach(function (s) {
        const li = document.createElement('li');
        li.className = current && s.id === current.id ? 'active' : '';
        li.innerHTML = '<span><span class="s-t">' + C.esc(s.title) + '</span>' +
          (s.artist ? '<br><span class="s-a">' + C.esc(s.artist) + '</span>' : '') + '</span>' +
          '<button class="icon-btn del" title="Supprimer">🗑</button>';
        li.addEventListener('click', function (e) {
          if (e.target.closest('.del')) {
            if (!confirm('Supprimer « ' + s.title + ' » ?')) return;
            songs = songs.filter(function (x) { return x.id !== s.id; });
            if (!songs.length) songs = [newSong()];
            if (current.id === s.id) current = songs[0];
            saveSongs(); saveCurrent(); renderList(); syncEditor(); refresh();
            return;
          }
          current = s; saveCurrent(); renderList(); syncEditor(); refresh(); closeDrawer();
        });
        ul.appendChild(li);
      });
  }

  function syncEditor() {
    $('edTitle').value = current.title || '';
    $('edArtist').value = current.artist || '';
    $('edText').value = current.content || '';
    renderPreview();
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.style.setProperty('--sheet-size', settings.fontSize + 'px');
  }

  /* ------------------------------- editeur ------------------------------- */

  function setEditing(on) {
    $('editor').hidden = !on;
    $('viewer').hidden = on;
    $('btnEdit').textContent = on ? '✓ Terminer' : '✎ Éditer';
    if (on) { syncEditor(); $('edText').focus(); stopScroll(); }
    else { refresh(); }
  }

  function touch() {
    current.title = $('edTitle').value.trim() || 'Sans titre';
    current.artist = $('edArtist').value.trim();
    current.content = $('edText').value;
    current.updated = Date.now();
    saveSongs();
  }

  function insertAtCaret(txt) {
    const ta = $('edText');
    const s = ta.selectionStart, e = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + txt + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = s + txt.length;
    ta.focus();
    touch(); renderPreview(); renderList();
  }

  /* --------------------------- defilement auto --------------------------- */

  function step(ts) {
    if (!scrolling) return;
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    scrollAcc += settings.scrollSpeed * dt;
    const px = Math.floor(scrollAcc);
    if (px >= 1) { window.scrollBy(0, px); scrollAcc -= px; }
    if (window.scrollY + window.innerHeight >= document.body.scrollHeight - 2) { stopScroll(); return; }
    rafId = requestAnimationFrame(step);
  }

  function startScroll() {
    if (scrolling) return;
    scrolling = true; lastTs = 0; scrollAcc = 0;
    $('scrollToggle').textContent = '⏸ Pause';
    $('scrollToggle').classList.add('on');
    rafId = requestAnimationFrame(step);
  }

  function stopScroll() {
    scrolling = false;
    if (rafId) cancelAnimationFrame(rafId);
    $('scrollToggle').textContent = '▶ Défilement';
    $('scrollToggle').classList.remove('on');
  }

  /* ------------------------------ popup accord --------------------------- */

  function showChordPop(el, chord) {
    const pop = $('chordPop');
    pop.innerHTML = C.diagramSVG(chord, { width: 120 });
    pop.hidden = false;
    const r = el.getBoundingClientRect();
    const top = window.scrollY + r.bottom + 6;
    let left = window.scrollX + r.left - 20;
    left = Math.min(left, window.scrollX + window.innerWidth - pop.offsetWidth - 10);
    pop.style.top = top + 'px';
    pop.style.left = Math.max(8, left) + 'px';
  }

  /* -------------------------------- video -------------------------------- */

  function loadVideo(url) {
    YTP.load('ytPlayer', url, 0).catch(function (err) { alert(err.message); });
  }

  function highlightAt(t) {
    if (!followVideo) return;
    const nodes = Array.prototype.slice.call(document.querySelectorAll('#sheet [data-time]'));
    if (!nodes.length) return;
    let target = null;
    nodes.forEach(function (n) {
      if (parseFloat(n.dataset.time) <= t + 0.15) target = n;
    });
    document.querySelectorAll('#sheet .now').forEach(function (n) { n.classList.remove('now'); });
    if (!target) return;
    target.classList.add('now');
    if (!scrolling) {
      const r = target.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 120) {
        window.scrollTo({ top: window.scrollY + r.top - window.innerHeight * 0.35, behavior: 'smooth' });
      }
    }
  }

  /* ----------------------------- selecteur -------------------------------- */

  const PICK_ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const PICK_TYPES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '6', 'm6', '9', 'add9', 'dim', 'aug', 'm7b5'];
  let pick = { root: 'C', type: '' };

  function renderPicker() {
    $('pickerRoots').innerHTML = PICK_ROOTS.map(function (r) {
      return '<button class="btn' + (r === pick.root ? ' sel' : '') + '" data-root="' + r + '">' +
        (settings.french ? C.toFrench(r) : r) + '</button>';
    }).join('');
    $('pickerTypes').innerHTML = PICK_TYPES.map(function (t) {
      return '<button class="btn' + (t === pick.type ? ' sel' : '') + '" data-type="' + t + '">' + (t || 'majeur') + '</button>';
    }).join('');
    $('pickerPreview').innerHTML = C.diagramSVG(pick.root + pick.type, { width: 130 });
  }

  /* ------------------------------ evenements ----------------------------- */

  function openDrawer() { $('drawer').hidden = false; $('scrim').hidden = false; renderList(); }
  function closeDrawer() { $('drawer').hidden = true; $('scrim').hidden = true; }

  function bind() {
    $('btnSongs').onclick = openDrawer;
    $('drawerClose').onclick = closeDrawer;
    $('scrim').onclick = closeDrawer;
    $('songSearch').oninput = renderList;

    $('btnNew').onclick = function () {
      const s = newSong();
      songs.push(s); current = s; saveSongs(); saveCurrent();
      renderList(); setEditing(true); closeDrawer();
    };
    $('btnDup').onclick = function () {
      const s = newSong(current.title + ' (copie)', current.artist, current.content);
      s.video = current.video; s.transpose = current.transpose; s.capo = current.capo;
      songs.push(s); current = s; saveSongs(); saveCurrent(); renderList(); syncEditor(); refresh();
    };
    $('btnExport').onclick = function () {
      const blob = new Blob([JSON.stringify(songs, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mes-chansons.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
    $('btnImport').onclick = function () { $('fileImport').click(); };
    $('fileImport').onchange = function (e) {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = function () {
        try {
          const data = JSON.parse(r.result);
          const list = Array.isArray(data) ? data : [data];
          list.forEach(function (s) {
            if (!s.content) return;
            songs.push(Object.assign(newSong(s.title, s.artist, s.content), {
              video: s.video || '', transpose: s.transpose || 0, capo: s.capo || 0
            }));
          });
          saveSongs(); renderList();
          alert(list.length + ' chanson(s) importée(s).');
        } catch (err) { alert('Fichier invalide : ' + err.message); }
      };
      r.readAsText(f);
      e.target.value = '';
    };

    // transposition / capo / taille
    $('trUp').onclick = function () { current.transpose = Math.min(11, (current.transpose || 0) + 1); saveSongs(); refresh(); };
    $('trDown').onclick = function () { current.transpose = Math.max(-11, (current.transpose || 0) - 1); saveSongs(); refresh(); };
    $('trVal').onclick = function () { current.transpose = 0; saveSongs(); refresh(); };
    $('capoUp').onclick = function () { current.capo = Math.min(11, (current.capo || 0) + 1); saveSongs(); refresh(); };
    $('capoDown').onclick = function () { current.capo = Math.max(0, (current.capo || 0) - 1); saveSongs(); refresh(); };
    $('capoVal').onclick = function () { current.capo = 0; saveSongs(); refresh(); };
    $('fsUp').onclick = function () { settings.fontSize = Math.min(34, settings.fontSize + 1); saveSettings(); applyTheme(); };
    $('fsDown').onclick = function () { settings.fontSize = Math.max(11, settings.fontSize - 1); saveSettings(); applyTheme(); };

    $('btnFlat').onclick = function (e) { settings.flat = !settings.flat; e.target.classList.toggle('on', settings.flat); saveSettings(); refresh(); };
    $('btnFrench').onclick = function (e) { settings.french = !settings.french; e.target.classList.toggle('on', settings.french); saveSettings(); refresh(); };
    $('btnCols').onclick = function (e) { settings.cols = !settings.cols; e.target.classList.toggle('on', settings.cols); saveSettings(); refresh(); };
    $('btnTheme').onclick = function () { settings.theme = settings.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); };
    $('btnPrint').onclick = function () { window.print(); };
    $('btnEdit').onclick = function () { setEditing($('editor').hidden); };

    // editeur
    $('btnDone').onclick = function () { touch(); setEditing(false); renderList(); };
    $('edTitle').oninput = $('edArtist').oninput = function () { touch(); renderList(); };
    $('edText').oninput = function () { touch(); renderPreview(); };
    $('btnHelp').onclick = function () { $('help').hidden = !$('help').hidden; };
    $('btnConvert').onclick = function () {
      const ta = $('edText');
      ta.value = P.plainToChordPro(ta.value);
      touch(); renderPreview();
    };
    $('btnChordPicker').onclick = function () { $('pickerModal').hidden = false; renderPicker(); };
    $('pickerClose').onclick = function () { $('pickerModal').hidden = true; };
    $('pickerRoots').onclick = function (e) {
      const b = e.target.closest('[data-root]'); if (!b) return;
      pick.root = b.dataset.root; renderPicker();
    };
    $('pickerTypes').onclick = function (e) {
      const b = e.target.closest('[data-type]'); if (!b) return;
      pick.type = b.dataset.type; renderPicker();
    };
    $('pickerInsert').onclick = function () {
      insertAtCaret('[' + pick.root + pick.type + ']');
      $('pickerModal').hidden = true;
    };

    // partition : accords cliquables + repere temporel
    $('sheet').addEventListener('click', function (e) {
      const seek = e.target.closest('[data-seek]');
      if (seek) {
        const t = parseFloat(seek.dataset.seek);
        if (!YTP.isReady()) { $('videoPanel').hidden = false; }
        YTP.seek(t); YTP.play();
        return;
      }
      const chip = e.target.closest('.chip');
      if (chip) { showChordPop(chip, chip.dataset.chord); e.stopPropagation(); }
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.chord-pop') && !e.target.closest('.chip')) $('chordPop').hidden = true;
    });

    // defilement
    $('scrollToggle').onclick = function () { scrolling ? stopScroll() : startScroll(); };
    $('scrollSpeed').oninput = function (e) {
      settings.scrollSpeed = +e.target.value;
      $('scrollSpeedVal').textContent = settings.scrollSpeed;
      saveSettings();
    };
    $('btnTop').onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('wheel', function () { if (scrolling) { lastTs = 0; } }, { passive: true });

    // video
    $('btnVideo').onclick = function () {
      const p = $('videoPanel');
      p.hidden = !p.hidden;
      if (!p.hidden) {
        const url = $('videoUrl').value || current.video || (song && song.meta.video);
        if (url && YTP.parseId(url) !== YTP.videoId()) { $('videoUrl').value = url; loadVideo(url); }
      }
    };
    $('videoClose').onclick = function () { $('videoPanel').hidden = true; YTP.pause(); };
    $('videoDock').onclick = function () { $('videoPanel').classList.toggle('mini'); };
    $('videoLoad').onclick = function () {
      const url = $('videoUrl').value.trim();
      if (!YTP.parseId(url)) { alert('Lien YouTube non reconnu.'); return; }
      current.video = url; current.updated = Date.now(); saveSongs();
      loadVideo(url);
    };
    $('videoUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('videoLoad').click(); });
    $('vPlay').onclick = function () { YTP.toggle(); };
    $('vBack').onclick = function () { YTP.nudge(-5); };
    $('vFwd').onclick = function () { YTP.nudge(5); };
    $('vRate').onchange = function (e) { YTP.setRate(parseFloat(e.target.value)); };
    $('vLoopA').onclick = function (e) { YTP.setLoopA(); e.target.classList.add('on'); e.target.textContent = 'A ' + P.secToTime(YTP.loop.a); };
    $('vLoopB').onclick = function (e) { YTP.setLoopB(); e.target.classList.add('on'); e.target.textContent = 'B ' + P.secToTime(YTP.loop.b); };
    $('vLoopOn').onclick = function (e) {
      if (YTP.loop.a == null || YTP.loop.b == null) { alert('Placez d’abord A et B.'); return; }
      YTP.loop.on = !YTP.loop.on; e.target.classList.toggle('on', YTP.loop.on);
    };
    $('vLoopClear').onclick = function () {
      YTP.clearLoop();
      $('vLoopA').textContent = 'A'; $('vLoopB').textContent = 'B';
      $('vLoopA').classList.remove('on'); $('vLoopB').classList.remove('on'); $('vLoopOn').classList.remove('on');
    };
    $('vMark').onclick = function () {
      const t = P.secToTime(YTP.time());
      if ($('editor').hidden) {
        alert('Repère ' + t + ' : passez en mode Édition et placez {time: ' + t + '} avant une section.');
        return;
      }
      insertAtCaret('{time: ' + t + '}\n');
    };
    YTP.on('time', function (t) {
      $('vTime').textContent = P.secToTime(t);
      highlightAt(t);
    });
    YTP.on('state', function (st) { $('vPlay').textContent = st === 1 ? '⏸' : '▶'; });

    // raccourcis clavier
    document.addEventListener('keydown', function (e) {
      const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.key === 'Escape') { closeDrawer(); $('pickerModal').hidden = true; $('chordPop').hidden = true; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); touch(); renderList(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); setEditing($('editor').hidden); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); $('drawer').hidden ? openDrawer() : closeDrawer(); return; }
      if (inField) return;
      if (e.key === ' ') { e.preventDefault(); scrolling ? stopScroll() : startScroll(); }
      if (e.key === '+' || e.key === '=') $('trUp').click();
      if (e.key === '-') $('trDown').click();
      if (e.key === 'k') YTP.toggle();
      if (e.key === 'ArrowLeft' && !$('videoPanel').hidden) YTP.nudge(-5);
      if (e.key === 'ArrowRight' && !$('videoPanel').hidden) YTP.nudge(5);
    });
  }

  /* -------------------------------- demarrage ---------------------------- */

  loadAll();
  applyTheme();
  bind();
  $('scrollSpeed').value = settings.scrollSpeed;
  $('scrollSpeedVal').textContent = settings.scrollSpeed;
  $('btnFlat').classList.toggle('on', settings.flat);
  $('btnFrench').classList.toggle('on', settings.french);
  $('btnCols').classList.toggle('on', settings.cols);
  renderList();
  syncEditor();
  refresh();
})();
