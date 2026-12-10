/* 32강 빌런 월드컵 — 토너먼트 엔진 (앱팩 스낵 시리즈) */
(function () {
  'use strict';

  var S = window.WC;
  if (!S || !S.themes || !S.themes.length) return;

  var KEY = S.storageKey || 'ap_villain_worldcup_v1';
  var THEMES = S.themes;
  var TMAP = {};
  THEMES.forEach(function (t) { TMAP[t.id] = t; });

  var state = {
    theme: THEMES[0].id,
    size: 32,
    running: false,
    round: 1,
    roundLen: 0,
    bracket: 32,
    pool: [],
    next: [],
    match: 0,
    played: 0,
    picks: [],
    champions: {}
  };

  function clampTheme(id) { return TMAP[id] ? id : THEMES[0].id; }

  /* ── 저장 ─────────────────────────────── */
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (!raw) return;
    try {
      var p = JSON.parse(raw);
      if (!p || p.v !== 1) return;
      state.theme = clampTheme(p.theme);
      if (p.size === 16 || p.size === 32) state.size = p.size;
      if (p.champions && typeof p.champions === 'object') {
        Object.keys(p.champions).forEach(function (k) {
          if (TMAP[k] && p.champions[k] && p.champions[k].title) state.champions[k] = p.champions[k];
        });
      }
      if (p.running && Array.isArray(p.pool) && p.pool.length > 1 &&
          Array.isArray(p.next) && Array.isArray(p.picks) &&
          typeof p.match === 'number' && typeof p.played === 'number') {
        var n = TMAP[state.theme].items.length;
        var validPool = p.pool.every(function (i) { return typeof i === 'number' && i >= 0 && i < n; });
        var validNext = p.next.every(function (i) { return typeof i === 'number' && i >= 0 && i < n; });
        if (validPool && validNext) {
          state.running = true;
          state.pool = p.pool.slice();
          state.next = p.next.slice();
          state.match = Math.max(0, Math.min(p.pool.length / 2 - 1, p.match));
          state.played = Math.max(0, p.played);
          state.picks = p.picks.slice(-80);
          state.round = p.round || 1;
          state.roundLen = p.pool.length;
          state.bracket = (typeof p.bracket === 'number' && p.bracket >= 4) ? p.bracket : state.roundLen;
        }
      }
    } catch (e) {}
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1,
        theme: state.theme,
        size: state.size,
        running: state.running,
        round: state.round,
        bracket: state.bracket,
        pool: state.pool,
        next: state.next,
        match: state.match,
        played: state.played,
        picks: state.picks.slice(-80),
        champions: state.champions
      }));
    } catch (e) {}
  }

  /* ── DOM ─────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  var setup = $('setup'), play = $('play'), result = $('result');
  var themesBox = $('themes'), sizesBox = $('sizes');
  var pickA = $('pickA'), pickB = $('pickB');
  var pickATitle = $('pickATitle'), pickADesc = $('pickADesc');
  var pickBTitle = $('pickBTitle'), pickBDesc = $('pickBDesc');
  var playTheme = $('playTheme'), roundName = $('roundName'), progressText = $('progressText'), progressFill = $('progressFill');
  var pickedCount = $('pickedCount');
  var historyBox = $('historyBox'), historyList = $('historyList');

  function theme() { return TMAP[state.theme]; }
  function item(i) { return theme().items[i]; }

  function applyAccent() {
    var t = theme();
    var root = document.documentElement;
    root.style.setProperty('--accent', t.accent);
    root.style.setProperty('--accent-soft', t.accentSoft);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t.accent);
  }

  /* ── 랜덤 ─────────────────────────────── */
  function rnd(n) {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1); window.crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function roundLabel(len) {
    if (len >= 32) return '32강';
    if (len >= 16) return '16강';
    if (len === 8) return '8강';
    if (len === 4) return '4강';
    if (len === 2) return '결승';
    return len + '강';
  }

  /* ── 설정 화면 ─────────────────────────── */
  function renderThemes() {
    themesBox.innerHTML = '';
    THEMES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-card';
      b.setAttribute('data-theme', t.id);
      b.setAttribute('aria-pressed', t.id === state.theme ? 'true' : 'false');
      b.innerHTML = '';
      var e = document.createElement('span'); e.className = 'emoji'; e.textContent = t.emoji;
      var l = document.createElement('span'); l.className = 't-label'; l.textContent = t.label;
      var d = document.createElement('span'); d.className = 't-desc'; d.textContent = t.desc;
      var c = document.createElement('span'); c.className = 't-count'; c.textContent = '후보 ' + t.items.length + '개';
      b.appendChild(e); b.appendChild(l); b.appendChild(d); b.appendChild(c);
      themesBox.appendChild(b);
    });
  }

  function paintSizes() {
    Array.prototype.forEach.call(sizesBox.children, function (b) {
      b.setAttribute('aria-pressed', (+b.dataset.size === state.size) ? 'true' : 'false');
    });
  }

  function renderHistory() {
    var keys = Object.keys(state.champions);
    if (!keys.length) { historyBox.hidden = true; return; }
    historyBox.hidden = false;
    historyList.innerHTML = '';
    keys.forEach(function (k) {
      var t = TMAP[k];
      if (!t) return;
      var c = state.champions[k];
      var el = document.createElement('span');
      el.className = 'history-item';
      var b = document.createElement('b'); b.textContent = c.title;
      var s = document.createElement('span'); s.textContent = t.short + ' · ' + (c.size || 32) + '강' + (c.date ? ' · ' + c.date : '');
      el.appendChild(b); el.appendChild(s);
      historyList.appendChild(el);
    });
  }

  function renderSetup() {
    applyAccent();
    renderThemes();
    paintSizes();
    renderHistory();
    setup.hidden = false; play.hidden = true; result.hidden = true;
  }

  /* ── 시작 ─────────────────────────────── */
  function startGame(themeId, size) {
    state.theme = clampTheme(themeId);
    state.size = size === 16 ? 16 : 32;
    applyAccent();

    var all = theme().items.map(function (_, i) { return i; });
    var n = 1;
    var limit = Math.min(state.size, all.length);
    while (n * 2 <= limit && n * 2 <= 32) n *= 2;
    if (n < 4) { toast('이 주제는 후보가 부족해 시작할 수 없습니다'); return; }

    var picked = shuffle(all).slice(0, n);
    state.running = true;
    state.round = 1;
    state.roundLen = n;
    state.bracket = n;
    state.pool = picked;
    state.next = [];
    state.match = 0;
    state.played = 0;
    state.picks = [];
    save();
    showPlay();
  }

  function showPlay() {
    setup.hidden = true; result.hidden = true; play.hidden = false;
    document.body.classList.add('is-playing');
    playTheme.textContent = theme().short;
    renderMatch();
  }

  function renderMatch() {
    var a = state.pool[state.match * 2];
    var b = state.pool[state.match * 2 + 1];
    if (a == null || b == null) return;

    roundName.textContent = roundLabel(state.roundLen);
    var total = Math.max(1, state.bracket - 1);
    var done = Math.min(total, state.played);
    progressText.textContent = (done + 1) + ' / ' + total;
    progressFill.style.width = (done / total * 100).toFixed(1) + '%';
    pickedCount.textContent = '총 ' + total + '경기 중 ' + done + '경기 완료';

    pickATitle.textContent = item(a).t;
    pickADesc.textContent = item(a).d;
    pickBTitle.textContent = item(b).t;
    pickBDesc.textContent = item(b).d;
    pickA.classList.remove('win');
    pickB.classList.remove('win');
    busy = false;
    pickA.setAttribute('aria-label', '1번 후보 ' + item(a).t + ' 선택');
    pickB.setAttribute('aria-label', '2번 후보 ' + item(b).t + ' 선택');
  }

  var busy = false;
  function pick(side) {
    if (!state.running || play.hidden || busy) return;
    var a = state.pool[state.match * 2];
    var b = state.pool[state.match * 2 + 1];
    if (a == null || b == null) return;
    var winner = side === 0 ? a : b;
    var loser = side === 0 ? b : a;

    busy = true;
    var btn = side === 0 ? pickA : pickB;
    btn.classList.add('win');
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }

    state.picks.push({ a: a, b: b, w: winner, l: loser, r: state.roundLen });
    if (state.picks.length > 80) state.picks = state.picks.slice(-80);
    state.next.push(winner);
    state.played += 1;

    var lastOfRound = (state.match + 1) * 2 >= state.pool.length;

    if (lastOfRound) {
      if (state.next.length === 1) {
        state.running = false;
        finishTournament(winner, loser);
        return;
      }
      state.pool = state.next;
      state.next = [];
      state.match = 0;
      state.round += 1;
      state.roundLen = state.pool.length;
      save();
      setTimeout(function () { busy = false; renderMatch(); }, 130);
      return;
    }

    state.match += 1;
    save();
    setTimeout(function () { busy = false; renderMatch(); }, 130);
  }

  /* ── 결과 ─────────────────────────────── */
  var lastResult = null;

  function finishTournament(champIdx, runnerIdx) {
    var now = new Date();
    var date = now.getFullYear() + '.' + (now.getMonth() + 1) + '.' + now.getDate();
    var semi = [];
    state.picks.forEach(function (p) {
      if (p.r === 4) semi.push(p.l);
    });
    var champ = item(champIdx);
    var runner = item(runnerIdx);

    lastResult = {
      theme: state.theme,
      themeLabel: theme().label,
      size: state.bracket,
      title: champ.t,
      desc: champ.d,
      runner: runner.t,
      semi: semi.map(function (i) { return item(i).t; }),
      matches: state.bracket - 1,
      date: date
    };

    state.champions[state.theme] = { title: champ.t, size: lastResult.size, date: date };
    save();
    renderResult();
  }

  function renderResult() {
    var r = lastResult;
    if (!r) { renderSetup(); return; }
    setup.hidden = true; play.hidden = true; result.hidden = false;
    document.body.classList.remove('is-playing');

    $('resultTheme').textContent = r.themeLabel + ' · ' + r.size + '강';
    $('champTitle').textContent = r.title;
    $('champDesc').textContent = r.desc;
    $('resultMeta').textContent = '총 ' + r.matches + '경기 · ' + r.date;

    var podium = $('podium');
    podium.innerHTML = '';
    function row(rank, name) {
      var d = document.createElement('div');
      d.className = 'podium-row';
      var k = document.createElement('span'); k.className = 'rank'; k.textContent = rank;
      var n = document.createElement('span'); n.className = 'p-name'; n.textContent = name;
      d.appendChild(k); d.appendChild(n);
      podium.appendChild(d);
    }
    if (r.runner) row('준우승', r.runner);
    r.semi.forEach(function (n) { row('4강', n); });

    var box = $('nextThemes');
    box.innerHTML = '';
    THEMES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = t.emoji + ' ' + t.label + (t.id === r.theme ? ' (다시)' : ' 이어하기');
      b.addEventListener('click', function () { startGame(t.id, r.size); });
      box.appendChild(b);
    });
    result.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* ── 공유 ─────────────────────────────── */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div'); toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function summary(r) {
    var lines = [];
    lines.push('🏆 ' + r.themeLabel + ' ' + r.size + '강 우승: ' + r.title);
    lines.push('준우승: ' + r.runner);
    if (r.semi.length) lines.push('4강: ' + r.semi.join(', '));
    lines.push('앱팩 32강 빌런 월드컵 ' + location.origin + '/');
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function wrapLines(g, text, maxW, maxLines) {
    var lines = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var test = line + text[i];
      if (g.measureText(test).width > maxW && line) {
        lines.push(line); line = text[i];
        if (lines.length === maxLines) break;
      } else { line = test; }
    }
    if (lines.length < maxLines && line) lines.push(line);
    if (lines.length === maxLines && line && g.measureText(line).width > maxW) {
      lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
    }
    return lines;
  }

  function makeCard(r) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    /* 카드의 한글은 시스템 폰트로 그린다(웹폰트 서브셋 두부 방지). */
    var body = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Gothic A1",sans-serif';
    var accent = theme().accent;
    var accentSoft = theme().accentSoft;

    var bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(1, accentSoft);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = accent; g.fillRect(0, 0, W, 24);

    g.textAlign = 'left';
    g.fillStyle = '#7A6469';
    g.font = '800 30px ' + body;
    g.fillText('앱팩 스낵 · 32강 빌런 월드컵', 80, 116);

    g.fillStyle = accent;
    g.font = '800 32px ' + body;
    g.fillText(r.themeLabel + ' · ' + r.size + '강', 80, 178);

    g.font = '400 96px ' + body;
    g.fillText('👑', 74, 306);

    g.fillStyle = '#7A6469';
    g.font = '800 30px ' + body;
    g.fillText('우 승', 80, 372);

    g.fillStyle = '#1E1417';
    var size = 84;
    var lines;
    do {
      g.font = '800 ' + size + 'px ' + body;
      lines = wrapLines(g, r.title, W - 160, 2);
      if (lines.length * size * 1.2 <= 250) break;
      size -= 6;
    } while (size > 44);
    var y = 372 + size + 22;
    lines.forEach(function (ln) { g.fillText(ln, 80, y); y += size * 1.18; });

    g.fillStyle = '#5C4A4F';
    g.font = '600 30px ' + body;
    y += 6;
    wrapLines(g, r.desc, W - 170, 3).forEach(function (ln) { g.fillText(ln, 80, y); y += 44; });

    y = Math.max(y + 34, 720);
    g.strokeStyle = '#F0DCDF'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(80, y); g.lineTo(W - 80, y); g.stroke();
    y += 70;

    g.fillStyle = '#7A6469';
    g.font = '800 26px ' + body;
    g.fillText('준우승', 80, y);
    g.fillStyle = '#1E1417';
    g.font = '800 44px ' + body;
    g.fillText(wrapLines(g, r.runner, W - 320, 1)[0] || r.runner, 210, y + 2);
    y += 86;

    if (r.semi.length) {
      g.fillStyle = '#7A6469';
      g.font = '800 26px ' + body;
      g.fillText('4강', 80, y);
      g.fillStyle = '#5C4A4F';
      g.font = '700 38px ' + body;
      var semiText = r.semi.slice(0, 4).join(' · ');
      var semiLines = wrapLines(g, semiText, W - 320, 2);
      semiLines.forEach(function (ln, i) { g.fillText(ln, 210, y + i * 50); });
    }

    g.fillStyle = '#1E1417';
    g.fillRect(0, H - 150, W, 150);
    g.fillStyle = '#FFFFFF';
    g.font = '800 30px ' + body;
    g.fillText('villain-worldcup.pages.dev', 80, H - 82);
    g.textAlign = 'right';
    g.fillStyle = accent;
    g.font = '700 28px ' + body;
    g.fillText('총 ' + r.matches + '경기 · ' + r.date, W - 80, H - 82);
    g.textAlign = 'left';

    return cv;
  }

  function canvasBlob(cv) {
    return new Promise(function (resolve) {
      if (cv.toBlob) cv.toBlob(function (b) { resolve(b); }, 'image/png');
      else {
        var url = cv.toDataURL('image/png');
        var bin = atob(url.split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: 'image/png' }));
      }
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }

  function safeName(s) { return String(s).replace(/[\\/:*?"<>|\s]+/g, '-'); }

  function canShareFiles(file) {
    if (!navigator.canShare || !navigator.share) return false;
    try { if (!navigator.canShare({ files: [file] })) return false; } catch (e) { return false; }
    return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  function shareCard() {
    var r = lastResult;
    if (!r) { toast('먼저 토너먼트를 끝내 주세요'); return; }
    Promise.resolve(canvasBlob(makeCard(r))).then(function (blob) {
      if (!blob) { toast('카드 이미지를 만들지 못했어요'); return; }
      var file = new File([blob], 'villain-worldcup-' + safeName(r.title) + '.png', { type: 'image/png' });
      var text = summary(r);
      if (canShareFiles(file)) {
        return navigator.share({ files: [file], title: '32강 빌런 월드컵 결과', text: text }).then(function () {
          toast('공유 창을 열었어요');
        }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          downloadBlob(blob, file.name);
          return copyText(text).then(function (ok) {
            toast(ok ? '이미지를 저장하고 결과 문구를 복사했어요' : '이미지를 다운로드 폴더에 저장했어요');
          });
        });
      }
      downloadBlob(blob, file.name);
      return copyText(text).then(function (ok) {
        toast(ok ? '이미지를 저장하고 결과 문구를 복사했어요' : '이미지를 다운로드 폴더에 저장했어요');
      });
    }).catch(function () { toast('카드 만들기에 실패했어요'); });
  }

  /* ── 이벤트 ───────────────────────────── */
  themesBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-theme]');
    if (!b) return;
    state.theme = b.dataset.theme;
    applyAccent();
    renderThemes();
    save();
  });
  sizesBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-size]');
    if (!b) return;
    state.size = +b.dataset.size === 16 ? 16 : 32;
    paintSizes();
    save();
  });
  $('startBtn').addEventListener('click', function () { startGame(state.theme, state.size); });
  pickA.addEventListener('click', function () { pick(0); });
  pickB.addEventListener('click', function () { pick(1); });
  $('quitBtn').addEventListener('click', function () {
    state.running = false;
    save();
    renderSetup();
    toast('토너먼트를 그만뒀어요. 다시 시작할 수 있습니다');
  });
  $('shareCard').addEventListener('click', shareCard);
  $('copyResult').addEventListener('click', function () {
    if (!lastResult) { toast('먼저 토너먼트를 끝내 주세요'); return; }
    copyText(summary(lastResult)).then(function (ok) { toast(ok ? '결과 문구를 복사했어요' : '복사에 실패했어요'); });
  });
  $('againBtn').addEventListener('click', function () {
    if (!lastResult) { renderSetup(); return; }
    startGame(lastResult.theme, lastResult.size);
  });

  var helpModal = $('helpModal');
  if (helpModal) {
    var helpOpen = $('helpBtn'), helpCloseBtn = $('helpClose');
    if (helpOpen) helpOpen.addEventListener('click', function () {
      if (helpModal.showModal) helpModal.showModal(); else helpModal.setAttribute('open', '');
    });
    if (helpCloseBtn) helpCloseBtn.addEventListener('click', function () {
      if (helpModal.close) helpModal.close(); else helpModal.removeAttribute('open');
    });
    helpModal.addEventListener('click', function (e) {
      if (e.target === helpModal && helpModal.close) helpModal.close();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (play.hidden) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); pick(0); }
    else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); pick(1); }
  });

  /* ── 시작 ─────────────────────────────── */
  load();
  applyAccent();
  if (state.running) {
    renderThemes(); paintSizes(); renderHistory();
    showPlay();
  } else {
    renderSetup();
  }
})();
