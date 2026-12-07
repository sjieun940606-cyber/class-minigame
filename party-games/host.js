/* 진행자(호스트) 화면 — 로비·실시간 진행·결과 */
(function () {
  'use strict';
  var KP = window.KP, $ = KP.$, $$ = KP.$$, SND = KP.SND;
  var H = {
    code: '', role: 'host', net: null, phase: 'lobby', game: 0,
    teamCount: 2, players: new Map(), order: [], idxSeq: 0,
    elapsed: 0, dur: 0, t0: 0, countT: 0, lastPub: 0, lastTick: 0,
    result: null, rankTab: 'team'
  };
  window.KP_HOST = H;

  H.list = function () {
    var arr = [];
    H.players.forEach(function (p) { arr.push(p); });
    var asc = H.engine && H.engine.rankBy === 'asc';
    arr.sort(function (a, b) { return asc ? ((a.sc || 0) - (b.sc || 0)) : ((b.sc || 0) - (a.sc || 0)); });
    return arr;
  };

  function isHostMode() {
    var q = new URLSearchParams(location.search);
    return q.get('host') === '1' || !q.get('room');
  }

  /* ---------- 초기화 ---------- */
  function boot() {
    var q = new URLSearchParams(location.search);
    var code = (q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (!code) code = KP.code4();
    H.code = code;
    history.replaceState(null, '', '?room=' + code + '&host=1');
    H.teamCount = KP.clamp(parseInt(KP.storage.get('pa_teams', 2), 10) || 2, 2, 15);

    $('#hostApp').hidden = false;
    renderGameGrid();
    renderSeg();
    renderTeamGrid();
    renderHero();
    $('#roomCode').textContent = code;
    var url = location.origin + location.pathname + '?room=' + code;
    $('#joinUrl').textContent = url.replace(/^https?:\/\//, '');
    KP.buildQR($('#qrBox'), url);

    bindUI();
    connect();
    requestAnimationFrame(loop);
  }

  /* ---------- 네트워크 ---------- */
  function connect() {
    H.net = new KP.Net('host', H.code);
    KP.emitStatus = function (s) { /* 헤더 상태 표시는 별도 없음 */ document.body.dataset.net = s; };
    H.net.open().then(function () {
      H.net.sub(KP.BASE + '/' + H.code + '/up');
      publishState(true);
    }).catch(function () {
      setTimeout(connect, 5000);
    });
    H.net.on(function (m) {
      if (m.t === 'j') onJoin(m);
      else if (m.t === 'i') onInput(m);
      else if (m.t === 'bye') onBye(m);
    });
  }

  function onJoin(m) {
    if (!m.id || !m.nm) return;
    var id = String(m.id).slice(0, 12);
    var name = String(m.nm).slice(0, 12);
    var p = H.players.get(id);
    if (!p) {
      p = { id: id, name: name, team: m.team == null ? -1 : KP.clamp(m.team | 0, 0, H.teamCount - 1), idx: H.idxSeq++, bot: false, skill: 1, sc: 0, g: {}, lastSeen: Date.now() };
      if (p.team < 0) p.team = autoTeam();
      H.players.set(id, p); H.order.push(id);
      SND.ok();
    } else {
      p.lastSeen = Date.now();
      if (p.name !== name) p.name = name;
    }
    H.net.pub(KP.BASE + '/' + H.code + '/j/' + id, { t: 'ok', idx: p.idx, team: p.team, tc: H.teamCount, g: H.game, ph: H.phase, cd: Math.max(0, H.countT) });
    renderTeamGrid(); renderHeader(); renderHero(); publishState(true);
  }
  function onBye(m) {
    if (m.id && H.players.has(m.id) && !H.players.get(m.id).bot) {
      var p = H.players.get(m.id);
      if (H.phase === 'play') return; // 진행 중엔 유지(재접속 대비)
      H.players.delete(m.id);
      H.order = H.order.filter(function (x) { return x !== m.id; });
      renderTeamGrid(); renderHeader(); publishState(true);
    }
  }
  function onInput(m) {
    var p = H.players.get(m.id);
    if (!p) return;
    p.lastSeen = Date.now();
    if (H.phase === 'play' && H.engine && H.engine.input) H.engine.input(H, p, m);
  }

  function autoTeam() {
    var cnt = new Array(H.teamCount).fill(0);
    H.players.forEach(function (p) { if (p.team >= 0 && p.team < H.teamCount) cnt[p.team]++; });
    var best = 0;
    for (var i = 1; i < cnt.length; i++) if (cnt[i] < cnt[best]) best = i;
    return best;
  }

  /* ---------- 봇 ---------- */
  function addBots(n) {
    for (var i = 0; i < n; i++) {
      var id = 'bot' + (Date.now() % 100000) + '_' + i;
      var p = {
        id: id, name: '봇' + (KP.rint(1, 99)), team: autoTeam(), idx: H.idxSeq++, bot: true,
        skill: KP.rand(0.8, 1.35), sc: 0, g: {}, lastSeen: Date.now()
      };
      H.players.set(id, p); H.order.push(id);
    }
    renderTeamGrid(); renderHeader(); renderHero(); publishState(true);
  }
  function clearBots() {
    var keep = [];
    H.players.forEach(function (p, id) { if (!p.bot) keep.push(id); });
    var map = new Map();
    keep.forEach(function (id) { map.set(id, H.players.get(id)); });
    H.players = map;
    H.order = keep;
    renderTeamGrid(); renderHeader(); renderHero(); publishState(true);
  }

  /* ---------- 렌더: 로비 ---------- */
  function renderHeader() {
    $('#hdPeople').textContent = '👥 ' + H.players.size + '명 참여';
    $('#hdTeams').textContent = '🤝 ' + H.teamCount + '팀';
    $('#teamCount').textContent = H.players.size + '명 · ' + H.teamCount + '개 조';
  }
  function renderGameGrid() {
    var box = $('#gameGrid');
    box.innerHTML = KP.games().map(function (g, i) {
      return '<button class="g ' + (i === H.game ? 'on' : '') + '" data-i="' + i + '">' +
        '<div class="topline" style="background:' + ['#F06449', '#2F6FE4', '#22C39A', '#8B5CF6', '#0EA5C4', '#F5A524', '#E0489B', '#2F6FE4', '#22C39A'][i] + '"></div>' +
        '<span class="tg' + (g.kind === 'solo' ? ' s' : '') + '">' + (g.kind === 'team' ? '팀전' : '개인전') + '</span>' +
        '<div class="row1"><div class="ic" style="background:' + ['#FFE9A3', '#DDEBFF', '#DFF8EF', '#EEE7FF', '#DDF6FB', '#FFF3C9', '#FFE4F1', '#DDEBFF', '#DFF8EF'][i] + '">' + g.emoji + '</div>' +
        '<div class="no">' + ('0' + (i + 1)).slice(-2) + '</div></div>' +
        '<h3>' + g.name + '</h3><p>' + g.desc + '</p></button>';
    }).join('');
    $$('#gameGrid .g').forEach(function (el) {
      el.addEventListener('click', function () {
        if (H.phase === 'play') return;
        H.game = parseInt(el.dataset.i, 10);
        renderGameGrid(); renderHero(); publishState(true);
        SND.tap();
      });
    });
  }
  function renderHero() {
    var g = KP.games()[H.game];
    $('#heroEmoji').textContent = g.emoji;
    $('#heroEyebrow').textContent = '지금 진행할 종목 · ' + (H.game + 1) + '번';
    $('#heroTitle').textContent = g.name;
    $('#heroDesc').textContent = g.desc;
    var mem = { tug: '회', pot: '점', run: 'm', hurdle: 'm', swim: 'm', mole: '점', shoot: '점', stop: '초', marble: '점' };
    $('#heroMeta').innerHTML =
      '<span class="chip">' + (g.kind === 'team' ? '팀전 · ' + H.teamCount + '개 조 대항' : '개인전 · 전원 참여') + '</span>' +
      '<span class="chip">⏱ ' + g.dur + '초</span>' +
      '<span class="chip">🎮 ' + H.players.size + '명 동시 플레이</span>';
  }
  function renderSeg() {
    var opts = [2, 3, 4, 5, 6, 8, 10, 12, 15];
    $('#teamSeg').innerHTML = opts.map(function (n) {
      return '<b data-n="' + n + '" class="' + (n === H.teamCount ? 'on' : '') + '">' + n + '팀</b>';
    }).join('');
    $$('#teamSeg b').forEach(function (el) {
      el.addEventListener('click', function () { setTeamCount(parseInt(el.dataset.n, 10)); });
    });
  }
  function setTeamCount(n) {
    H.teamCount = n; KP.storage.set('pa_teams', n);
    // 재배치
    var i = 0;
    H.players.forEach(function (p) { p.team = i % n; i++; });
    renderSeg(); renderTeamGrid(); renderHeader(); renderHero(); publishState(true);
  }
  function renderTeamGrid() {
    var grid = $('#teamGrid'), out = '', counts = new Array(H.teamCount).fill(0), meIdx = {};
    H.players.forEach(function (p) { if (p.team >= 0) { counts[p.team]++; (meIdx[p.team] = meIdx[p.team] || []).push(p); } });
    for (var i = 0; i < H.teamCount; i++) {
      var mem = meIdx[i] || [];
      var dots = '';
      for (var d = 0; d < Math.min(5, Math.max(1, mem.length)); d++) {
        dots += '<i class="' + (mem[d] ? (mem[d].bot ? 'f' : 'f') : '') + '"></i>';
      }
      out += '<div class="tm ' + (mem.length ? 'full' : '') + '">' +
        '<div class="face" style="background:' + KP.teamColor(i) + '33">' + KP.teamFace(i) + '</div>' +
        '<div class="nm">' + (i + 1) + '조</div>' +
        '<div class="dots">' + dots + '</div>' +
        '</div>';
    }
    grid.innerHTML = out;
    grid.className = 'tgrid' + (H.teamCount > 9 ? ' many' : '');
    renderHeader();
  }

  /* ---------- 진행 ---------- */
  function startGame() {
    if (H.players.size === 0) { flashFoot('참가자가 없습니다. QR로 입장하거나 봇을 추가해 리허설해 보세요.'); return; }
    var g = KP.games()[H.game];
    H.engine = g; H.result = null; H.rankTab = g.kind === 'team' ? 'team' : 'solo';
    H.players.forEach(function (p) { p.sc = 0; p.g = {}; p.done = false; p.finT = 0; });
    H.engine.init(H);
    H.phase = 'count'; H.countT = 3.2; H.elapsed = 0; H.dur = g.dur;
    showView('play');
    $('#playRound').textContent = '종목 ' + ('0' + (H.game + 1)).slice(-2);
    $('#playTitle').textContent = g.name;
    $('#playKind').textContent = g.kind === 'team' ? '팀전' : '개인전';
    $('#playPeople').textContent = H.players.size + '명';
    $('#footInfo').textContent = '3초 뒤 시작합니다. 참가자 화면이 자동으로 바뀌었습니다.';
    SND.count(3);
    publishState(true);
    startPublishLoop();
  }
  function endGame() {
    H.phase = 'result';
    H.result = H.engine.result(H);
    H.result.mode = H.result.mode || H.engine.kind;
    // 조 집계
    var sums = new Array(H.teamCount).fill(0), cnts = new Array(H.teamCount).fill(0);
    H.result.rows.forEach(function (r) { if (r.team >= 0) { sums[r.team] += r.score; cnts[r.team]++; } });
    var trows = [];
    var u = (H.engine && H.engine.unit) || '점';
    for (var i = 0; i < H.teamCount; i++) trows.push({ name: (i + 1) + '조', team: i, score: Math.round(sums[i] * 10) / 10, label: (Math.round(sums[i] * 10) / 10) + u });
    trows.sort(function (a, b) { return H.engine.rankBy === 'asc' ? a.score - b.score : b.score - a.score; });
    H.result.trows = trows;
    SND.fanfare();
    renderResult();
    showView('result');
    publishResult();
    setTimeout(function () { if (H.phase === 'result') startPublishLoop(); }, 300);
  }
  function goLobby() {
    H.phase = 'lobby'; H.result = null;
    showView('lobby');
    renderHero(); publishState(true); startPublishLoop();
  }
  function showView(v) {
    $$('.view').forEach(function (el) { el.hidden = el.dataset.view !== v; });
  }
  function flashFoot(msg) { var el = $('#footInfo'); if (el) el.textContent = msg; }

  /* ---------- 결과 렌더 ---------- */
  function renderResult() {
    var r = H.result, mode = r.mode;
    if (H.engine && (H.engine.id === 'run' || H.engine.id === 'hurdle' || H.engine.id === 'swim')) {
      r.rows.forEach(function (x) { if (x.finT) x.label = x.finT.toFixed(1) + '초'; });
      r.rows.sort(function (a, b) { return (b.score - a.score) || ((a.finT || 99) - (b.finT || 99)); });
    }
    $('#resRound').textContent = '종목 ' + ('0' + (H.game + 1)).slice(-2) + ' · ' + H.engine.name;
    $('#resTitle').textContent = H.engine.name + ' 결과';
    var top = r.rows.slice(0, 3);
    var faces = mode === 'team' ? [1, 2, 3] : [1, 2, 3];
    var order = [1, 0, 2]; // 2,1,3 배치
    var html = '';
    order.forEach(function (k) {
      var row = top[k];
      if (!row) { html += '<div class="pod"></div>'; return; }
      var face = mode === 'team' ? KP.teamFace(row.team) : KP.teamFace(row.team);
      var best0 = Math.max(1, (top[0] && top[0].score) || 1);
      var hh = Math.max(90, Math.round(210 * ((row.score || 0) / best0)));
      html += '<div class="pod p' + (k + 1) + '">' +
        '<div class="face" style="background:' + KP.teamColor(row.team) + '33">' + face + '</div>' +
        '<div class="nm">' + KP.esc(row.name) + '</div>' +
        '<div class="sc">' + KP.esc(row.label || String(row.score)) + '</div>' +
        '<div class="bar" style="height:' + hh + 'px">' + (k + 1) + '</div></div>';
    });
    $('#podium').innerHTML = html;
    var unit = H.engine.unit || '';
    var best = top[0];
    $('#podiumNote').textContent = best ? ('우승 ' + best.name + ' · ' + (best.label || (best.score + unit))) : '결과 없음';

    var tabs = $('#rankTabs');
    tabs.innerHTML = '<button data-mode="team" class="' + (H.rankTab === 'team' ? 'on' : '') + '">조 순위</button>' +
      '<button data-mode="solo" class="' + (H.rankTab === 'solo' ? 'on' : '') + '">개인 순위</button>';
    $$('#rankTabs button').forEach(function (b) {
      b.addEventListener('click', function () { H.rankTab = b.dataset.mode; renderResult(); });
    });
    renderRankList();
  }
  function renderRankList() {
    var r = H.result, rows = H.rankTab === 'team' ? r.trows : r.rows;
    $('#rankMode').textContent = H.rankTab === 'team' ? '조 순위 (조원 합산)' : '개인 순위';
    $('#rankList').innerHTML = rows.slice(0, 30).map(function (row, i) {
      var color = row.team >= 0 ? KP.teamColor(row.team) : '#DCE5F3';
      return '<div class="rk ' + (i < 3 ? 'top' + (i + 1) : '') + '">' +
        '<div class="n">' + (i + 1) + '</div>' +
        '<div class="who"><i style="background:' + color + '"></i><span>' + KP.esc(row.name) + '</span></div>' +
        '<div class="val">' + KP.esc(row.label || String(row.score)) + '</div></div>';
    }).join('');
  }

  /* ---------- 실시간 publish ---------- */
  var pubTimer = null;
  function startPublishLoop() {
    if (pubTimer) return;
    pubTimer = setInterval(function () {
      if (H.phase === 'play') publishState();
    }, 160);
  }
  function sortedRows() {
    var arr = [];
    H.players.forEach(function (p) { arr.push(p); });
    var asc = H.engine && H.engine.rankBy === 'asc';
    arr.sort(function (a, b) { return asc ? (a.sc - b.sc) : (b.sc - a.sc); });
    return arr;
  }
  function publishState(force) {
    if (!H.net) return;
    var ps = H.order.map(function (id) { var p = H.players.get(id); return p ? Math.round((p.sc || 0) * 10) / 10 : 0; });
    var top = sortedRows().slice(0, 10).map(function (p) { return [p.name, p.team, Math.round((p.sc || 0) * 10) / 10]; });
    var tm = [];
    for (var i = 0; i < H.teamCount; i++) tm.push({ p: 0, s: 0 });
    H.players.forEach(function (p) { if (p.team >= 0 && tm[p.team]) { tm[p.team].p++; tm[p.team].s += (p.sc || 0); } });
    var msg = {
      t: 'st', ph: H.phase, g: H.game, tc: H.teamCount, n: H.players.size,
      tl: Math.max(0, Math.round((H.dur - H.elapsed) * 1000)),
      cd: H.phase === 'count' ? Math.max(0, Math.ceil(H.countT)) : 0,
      ps: ps, top: top, tm: tm
    };
    if (H.engine && H.engine.id === 'mole' && H.phase === 'play') {
      var bd = [];
      H.players.forEach(function (p) { var b = H.engine.board(H, p); if (b) bd.push([p.idx].concat(b)); });
      msg.bd = bd;
    }
    if (H.engine && H.engine.id === 'swim') { msg.br = H.eng.open ? 1 : 0; msg.bt = Math.max(0, H.eng.breathT); }
    if (H.engine && H.engine.id === 'pot' && H.phase === 'play') { msg.hp = H.eng.hp; }
    H.net.pub(H.net.dnTopic, msg);
    H.lastPub = Date.now();
  }
  function publishResult() {
    if (!H.net) return;
    var r = H.result;
    H.net.pub(H.net.dnTopic, {
      t: 'res', g: H.game, mode: r.mode, name: H.engine.name, unit: H.engine.unit,
      rows: r.rows.slice(0, 40).map(function (x) { return [x.name, x.team, x.score, x.label || '']; }),
      trows: r.trows.map(function (x) { return [x.name, x.team, x.score, x.label || '']; }),
      tc: H.teamCount
    });
  }

  /* ---------- 메인 루프 ---------- */
  var last = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.06, (ts - last) / 1000 || 0.016);
    last = ts;
    if (H.phase === 'count') {
      var prev = Math.ceil(H.countT);
      H.countT -= dt;
      var now = Math.ceil(H.countT);
      if (now !== prev && now >= 0) SND.count(now);
      updatePlayHud();
      if (H.countT <= 0) {
        H.phase = 'play'; H.elapsed = 0; H.t0 = performance.now();
        flashFoot('게임 진행 중! 참가자 화면을 함께 봐 주세요.');
        publishState(true);
      }
    } else if (H.phase === 'play') {
      H.elapsed += dt;
      H.now = H.elapsed;
      var eng = H.engine;
      H.players.forEach(function (p) { if (p.bot && eng.bot) eng.bot(H, p, dt); });
      if (eng.tick) eng.tick(H, dt);
      if (H.elapsed >= H.dur || H.earlyEnd) { H.earlyEnd = false; endGame(); }
      updatePlayHud();
    }
    drawStage();
  }
  function updatePlayHud() {
    var g = KP.games()[H.game];
    var left = Math.max(0, g.dur - H.elapsed);
    $('#playTimer').textContent = (H.phase === 'count') ? Math.max(0, H.countT).toFixed(1) : left.toFixed(1);
    $('#playTimerBar').style.width = Math.max(0, Math.min(100, (H.phase === 'count' ? 100 : left / g.dur * 100))) + '%';
  }
  function drawStage() {
    var cv = $('#stageCanvas');
    if (!cv || $('#hostApp').hidden) return;
    var rect = cv.getBoundingClientRect();
    if (!rect.width) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(rect.width * dpr) || cv.height !== Math.round(rect.height * dpr)) {
      cv.width = Math.round(rect.width * dpr); cv.height = Math.round(rect.height * dpr);
    }
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, rect.width, rect.height);
    var LW = 1600, LH = Math.round(KP.clamp(1600 * rect.height / rect.width, 620, 1000)), sc = Math.min(rect.width / LW, rect.height / LH);
    var ox = (rect.width - LW * sc) / 2, oy = (rect.height - LH * sc) / 2;
    g.save(); g.translate(ox, oy); g.scale(sc, sc);
    if (H.phase === 'lobby') drawLobbyStage(g, LW, LH);
    else if (H.phase === 'count') { if (H.engine.draw) H.engine.draw(H, g, LW, LH); drawCount(g, LW, LH); }
    else if (H.phase === 'play' && H.engine && H.engine.draw) H.engine.draw(H, g, LW, LH);
    else if (H.phase === 'result') drawResultStage(g, LW, LH);
    g.restore();
  }
  function drawLobbyStage(g, W, Hh) {
    g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, W, Hh);
    var g0 = KP.games()[H.game];
    g.font = "400 220px 'Segoe UI Emoji',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#EAF1FB'; g.fillText(g0.emoji, W / 2, Hh / 2 - 40);
    g.font = "400 86px 'Black Han Sans',sans-serif";
    g.fillStyle = '#16233F'; g.fillText('참가자를 기다리는 중', W / 2, Hh / 2 + 120);
    g.font = "400 40px 'Jua',sans-serif"; g.fillStyle = '#6C7C99';
    g.fillText('QR을 찍고 입장하면 여기에 모습이 나타납니다 · ' + H.players.size + '명 접속', W / 2, Hh / 2 + 190);
    g.font = "400 150px 'Segoe UI Emoji',sans-serif"; g.fillText('📱', W / 2, Hh / 2 + 330);
  }
  function drawCount(g, W, Hh) {
    g.fillStyle = 'rgba(255,253,246,.86)'; g.fillRect(0, 0, W, Hh);
    var n = Math.max(1, Math.ceil(H.countT));
    var R = Math.min(Hh * 0.30, 210);
    g.beginPath(); g.arc(W / 2, Hh / 2, R, 0, 7);
    g.fillStyle = n <= 1 ? '#F06449' : '#2F6FE4';
    g.save(); g.shadowColor = 'rgba(22,35,63,.35)'; g.shadowBlur = 0; g.shadowOffsetY = 14;
    g.fill(); g.restore();
    g.strokeStyle = '#16233F'; g.lineWidth = 12; g.beginPath(); g.arc(W / 2, Hh / 2, R, 0, 7); g.stroke();
    g.font = "400 " + Math.round(R * 1.25) + "px 'Black Han Sans',sans-serif";
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(String(n), W / 2, Hh / 2 + 8);
    g.font = "400 44px 'Jua',sans-serif"; g.fillStyle = '#16233F';
    g.fillText('곧 시작합니다!', W / 2, Hh / 2 + R + 70);
  }
  function drawResultStage(g, W, Hh) {
    g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, W, Hh);
    g.font = "400 160px 'Segoe UI Emoji',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('🏆', W / 2, Hh / 2 - 120);
    g.font = "400 84px 'Black Han Sans',sans-serif"; g.fillStyle = '#16233F';
    g.fillText(H.engine.name + ' 결과 발표!', W / 2, Hh / 2 + 40);
    g.font = "400 44px 'Jua',sans-serif"; g.fillStyle = '#6C7C99';
    g.fillText('오른쪽 순위표에서 조별 · 개인 순위를 확인하세요', W / 2, Hh / 2 + 130);
  }

  /* ---------- UI 바인딩 ---------- */
  function bindUI() {
    $('#btnStart').addEventListener('click', startGame);
    $('#btnReset').addEventListener('click', function () { if (H.phase !== 'play') goLobby(); });
    $('#btnAgain').addEventListener('click', function () { H.game = H.game; startGame(); });
    $('#btnSkip').addEventListener('click', function () { if (H.phase === 'play') { H.elapsed = H.dur; } });
    $('#btnShowResult').addEventListener('click', function () { if (H.phase === 'play') endGame(); });
    $('#btnToLobby').addEventListener('click', goLobby);
    $('#btnResAgain').addEventListener('click', function () { startGame(); });
    $('#btnNextGame').addEventListener('click', function () { H.game = (H.game + 1) % 9; goLobby(); renderGameGrid(); renderHero(); });
    $('#bot1').addEventListener('click', function () { addBots(1); SND.pop(); });
    $('#bot5').addEventListener('click', function () { addBots(5); SND.pop(); });
    $('#botN').addEventListener('click', function () {
      var v = prompt('추가할 봇 수를 입력하세요 (1~100)', '10');
      var n = parseInt(v, 10);
      if (n > 0) addBots(Math.min(100, n));
    });
    $('#botClear').addEventListener('click', clearBots);
    $('#btnSound').addEventListener('click', function () {
      var m = !SND.isMuted(); SND.setMuted(m);
      $('#btnSound').textContent = m ? '🔇' : '🔊';
    });
    $('#volRange').addEventListener('input', function (e) { SND.setVol(e.target.value / 100); });
    $('#btnFull').addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(function () {});
    });
    document.addEventListener('click', function () { SND.unlock(); }, { once: true });
    // 플레이어 정리 (로비에서만)
    setInterval(function () {
      if (H.phase !== 'lobby') return;
      var now = Date.now(), changed = false;
      H.players.forEach(function (p, id) {
        if (!p.bot && now - p.lastSeen > 30000) { H.players.delete(id); changed = true; }
      });
      if (changed) { H.order = H.order.filter(function (id) { return H.players.has(id); }); renderTeamGrid(); publishState(true); }
    }, 5000);
  }

  /* 시작 */
  if (isHostMode()) boot();
  KP.hostBoot = boot;
})();
