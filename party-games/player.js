/* 참가자(학생 스마트폰) 화면 */
(function () {
  'use strict';
  var KP = window.KP, $ = KP.$, $$ = KP.$$;
  var P = {
    code: '', id: '', name: '', team: -1, tc: 2, idx: -1,
    net: null, snap: null, ctrl: null, g: -1, ph: 'join', joined: false, res: null
  };
  window.KP_PLAYER = P;

  function q() { return new URLSearchParams(location.search); }
  var qs = q();
  P.code = (qs.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

  function showView(v) {
    $$('.pview').forEach(function (el) { el.hidden = el.dataset.pview !== v; });
    P.ph = v;
  }

  function bootPlayer() {
    $('#playerApp').hidden = false;
    if (!P.code) {
      $('#pRoomCode').textContent = '----';
      $('#pErr').textContent = '입장 코드가 없습니다. 진행자가 보여 준 QR을 다시 찍어 주세요.';
    }
    $('#pRoomCode').textContent = P.code || '----';
    var saved = KP.storage.get('pa_nick', '');
    $('#pNick').value = saved || '';
    var sel = $('#pTeam');
    var html = '<option value="">자동 배정</option>';
    for (var i = 0; i < 15; i++) html += '<option value="' + i + '">' + (i + 1) + '조</option>';
    sel.innerHTML = html;
    $('#pJoinBtn').addEventListener('click', tryJoin);
    $('#pNick').addEventListener('keydown', function (e) { if (e.key === 'Enter') tryJoin(); });
    document.addEventListener('click', function () { KP.SND.unlock(); }, { once: true });
    requestAnimationFrame(loop);
  }

  var joinTimer = null;
  function tryJoin() {
    var nm = ($('#pNick').value || '').trim().slice(0, 12);
    if (!nm) { $('#pNick').focus(); $('#pErr').textContent = '이름을 입력해 주세요.'; return; }
    if (!P.code) { $('#pErr').textContent = '입장 코드가 없습니다.'; return; }
    $('#pErr').textContent = '';
    P.name = nm; KP.storage.set('pa_nick', nm);
    P.id = KP.storage.get('pa_pid', '') || KP.uid();
    KP.storage.set('pa_pid', P.id);
    var tv = $('#pTeam').value;
    P.wantTeam = tv === '' ? -1 : parseInt(tv, 10);
    $('#pJoinBtn').textContent = '입장 중…';
    connectPlayer();
  }

  function connectPlayer() {
    if (P.net) { sendJoin(); return; }
    P.net = new KP.Net('player', P.code, P.id);
    KP.emitStatus = function (s) { setConn(s); };
    P.net.on(onMsg);
    P.net.open().then(function () {
      P.net.sub(P.net.dnTopic);
      P.net.sub(KP.BASE + '/' + P.code + '/j/' + P.id);
      sendJoin();
      if (joinTimer) clearInterval(joinTimer);
      joinTimer = setInterval(function () { if (!P.joined) sendJoin(); }, 2500);
    }).catch(function () {
      setConn('retry');
      setTimeout(connectPlayer, 4000);
    });
  }
  function sendJoin() {
    if (!P.net) return;
    P.net.send({ t: 'j', id: P.id, nm: P.name, team: P.wantTeam == null ? -1 : P.wantTeam });
  }
  function setConn(s) {
    var t = s === 'online' ? '🟢 연결됨' : (s === 'retry' ? '🟡 재연결 중' : '🟡 연결 중');
    ['#pConn', '#pConn2'].forEach(function (sel) { var el = $(sel); if (el) el.textContent = t; });
  }

  function onMsg(m) {
    if (m.t === 'ok') {
      P.joined = true; P.idx = m.idx; P.team = m.team; P.tc = m.tc;
      if (joinTimer) { clearInterval(joinTimer); joinTimer = null; }
      if (!P.keepTimer) P.keepTimer = setInterval(sendJoin, 8000);
      $('#pJoinBtn').textContent = '게임 로비 입장하기';
      $('#pMeName').textContent = P.name;
      $('#pMeName2').textContent = P.name;
      $('#pMeName3').textContent = P.name;
      applyTeam();
      if (m.cd > 0) { showLobby(); }
      else if (m.ph === 'play' || m.ph === 'result') { /* 스냅샷 대기 */ showLobby(); }
      else showLobby();
      KP.SND.ok(); KP.vibrate(20);
    } else if (m.t === 'st') {
      P.snap = m; P.tc = m.tc || P.tc;
      if (typeof m.g === 'number' && m.g !== P.g) P.g = m.g;
      applyTeam();
      if (m.ph === 'lobby') { P.res = null; showLobby(); }
      else if (m.ph === 'count' || m.ph === 'play') { if (P.ph !== 'play') P.res = null; enterGame(); }
      else if (m.ph === 'result') { if (!P.res) showLobby(); }
      if (P.ctrl) P.ctrl.update(m);
      updateHud(m);
    } else if (m.t === 'res') {
      P.res = m; showResult(m);
    }
  }

  function applyTeam() {
    var nm = P.team >= 0 ? (P.team + 1) + '조' : '조 배정 중';
    var el = $('#pTeamChip'); if (el) el.textContent = nm;
    var tag = $('#pTeamTag');
    if (tag) { tag.textContent = nm; tag.style.borderColor = KP.teamColor(P.team >= 0 ? P.team : 0); }
  }
  function updateHud(m) {
    var t = $('#pTime');
    if (t) t.textContent = m.ph === 'count' ? String(m.cd || '') : (Math.max(0, (m.tl || 0) / 1000)).toFixed(1);
  }

  function showLobby() {
    if (P.ctrl) { P.ctrl.unmount && P.ctrl.unmount(); P.ctrl = null; }
    var ng = KP.games ? KP.games()[P.g] : null;
    var nameEl = $('#pNextGame');
    if (nameEl && ng) nameEl.textContent = '다음 종목 · ' + ng.name + (P.tc > 1 ? ' · ' + P.tc + '팀' : '');
    $('#pLobbyTitle').textContent = P.snap && P.snap.ph === 'count' ? '곧 시작합니다!' : '잠시만 기다려 주세요';
    showView('lobby');
  }

  function enterGame() {
    showView('play');
    var gid = KP.GAME_LIST[P.g];
    if (!P.ctrl || P.ctrl.gid !== gid) {
      if (P.ctrl && P.ctrl.unmount) P.ctrl.unmount();
      P.ctrl = buildCtrl(gid);
      if (P.ctrl && P.ctrl.mount) P.ctrl.mount();
    }
    if (P.ctrl && P.ctrl.update && P.snap) P.ctrl.update(P.snap);
  }

  /* ---------------- 입력 큐(스로틀) ---------------- */
  var queue = {}, flushT = null;
  function send(a, extra) {
    if (a === 'tap') { queue.tap = (queue.tap || 0) + 1; }
    else { if (P.net) P.net.send(Object.assign({ t: 'i', id: P.id, a: a }, extra || {})); return; }
    if (!flushT) flushT = setTimeout(flush, 130);
  }
  function flush() {
    flushT = null;
    if (queue.tap && P.net) P.net.send({ t: 'i', id: P.id, a: 'tap', n: queue.tap });
    queue = {};
  }

  /* ---------------- 공통 DOM 헬퍼 ---------------- */
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function stage() { return $('#pStage'); }
  function bigBtn(label, cls, onDown, sub) {
    var b = el('<button class="pg-big ' + (cls || '') + '">' + label + (sub ? '<span style="display:block;font-size:16px;margin-top:6px;opacity:.85">' + sub + '</span>' : '') + '</button>');
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); onDown && onDown(e); });
    return b;
  }
  function stat(k, v) { return '<div class="pg-stat"><span>' + k + '</span><b>' + v + '</b></div>'; }

  /* ---------------- 게임별 컨트롤러 ---------------- */
  function buildCtrl(gid) {
    var me = function () { return { idx: P.idx, team: P.team, name: P.name }; };
    var api = { me: me, send: send, snap: function () { return P.snap; } };
    var CT = {};
    CT.gid = gid;

    /* 1. 줄다리기 */
    if (gid === 'tug') {
      var cnt = 0, share = '0%';
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var top = el('<div class="pg-note">우리 조 <b id="tgTeam">' + (P.team + 1) + '조</b> · 조원 모두 함께 당겨요!</div>');
        var bar = el('<div class="pg-bar"><i id="tgBar" style="width:0%"></i></div>');
        var stats = el('<div class="pg-row">' + stat('내 연타', '<span id="tgCnt">0</span>') + stat('우리 조', '<span id="tgShare">0%</span>') + '</div>');
        var b = bigBtn('두드려! 👊', '', function () { cnt++; send('tap'); KP.vibrate(12); if (cnt % 5 === 0) KP.SND.tap(); }, '빠르게 연타할수록 강해져요');
        b.style.flex = '1'; b.style.minHeight = '260px';
        s.appendChild(top); s.appendChild(bar); s.appendChild(stats); s.appendChild(b);
        CT._b = b;
      };
      CT.update = function (m) {
        var c = $('#tgCnt'); if (c) c.textContent = cnt;
        var tm = m.tm && m.tm[P.team];
        if (tm) {
          var total = (m.tm || []).reduce(function (a, x) { return a + x.s; }, 0) || 1;
          var pct = Math.round(tm.s / total * 100);
          var sb = $('#tgShare'); if (sb) sb.textContent = pct + '%';
          var bb = $('#tgBar'); if (bb) bb.style.width = pct + '%';
        }
      };
      CT.tick = function () { var c = $('#tgCnt'); if (c && c.textContent != String(cnt)) c.textContent = cnt; };
      return CT;
    }

    /* 2. 박 터뜨리기 */
    if (gid === 'pot') {
      var hits = 0, miss = 0, bags = [], cv, ctx, raf;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var target = (P.team + 1) % Math.max(1, P.tc);
        var note = el('<div class="pg-note">공격 대상 <b style="color:' + KP.teamColor(target) + '">' + (target + 1) + '조</b> · 콩주머니를 <b>위로 획!</b></div>');
        cv = el('<canvas class="pg-canvas" style="height:230px"></canvas>');
        var stats = el('<div class="pg-row">' + stat('명중', '<span id="ptHit">0</span>') + stat('빗나감', '<span id="ptMiss">0</span>') + '</div>');
        var pad = el('<div class="pg-big blue" style="flex:1;min-height:220px;font-size:30px">↑ 위로 획!<span style="display:block;font-size:15px;margin-top:8px;opacity:.85">누른 채 위로 밀었다 놓기</span></div>');
        var sy = null, sx = null, gold = false;
        function down(e) {
          var t = e.touches ? e.touches[0] : e;
          sy = t.clientY; sx = t.clientX; gold = Math.random() < 0.1;
          pad.style.transform = 'translateY(4px)';
          try { pad.setPointerCapture(e.pointerId); } catch (err) {}
        }
        function move(e) {
          if (sy == null) return;
          var t = e.touches ? e.touches[0] : e;
          var dy = sy - t.clientY, dx = Math.abs(t.clientX - sx);
          pad.style.background = dy > 40 ? 'linear-gradient(180deg,#7CE0C0,#22C39A)' : '';
        }
        function up(e) {
          if (sy == null) return;
          var t = e.changedTouches ? e.changedTouches[0] : e;
          var dy = sy - t.clientY, dx = Math.abs(t.clientX - sx);
          sy = null; pad.style.transform = ''; pad.style.background = '';
          if (dy < 45) { miss++; flash('너무 짧아요! 위로 쭉!'); KP.SND.bad(); return; }
          var acc = Math.max(0.3, 1 - (dx / Math.max(120, dy)) * 0.9);
          if (dx > Math.max(140, dy)) { miss++; flash('방향이 어긋났어요!'); KP.SND.bad(); return; }
          hits++; send('throw', { acc: acc, gold: gold });
          KP.SND.whoosh(); KP.vibrate(18);
          bags.push({ x: 50 + Math.random() * 40, y: 92, t: 0, gold: gold });
        }
        pad.addEventListener('pointerdown', down);
        pad.addEventListener('pointermove', move);
        pad.addEventListener('pointerup', up);
        pad.addEventListener('pointercancel', up);
        s.appendChild(note); s.appendChild(cv); s.appendChild(stats); s.appendChild(pad);
        ctx = cv.getContext('2d');
        var hint = el('<div id="ptHint" style="position:absolute;left:0;right:0;text-align:center;font-size:15px;color:#B93A24"></div>');
        function flash(msg) { var h = $('#ptHint'); if (h) { h.textContent = msg; setTimeout(function () { if (h.textContent === msg) h.textContent = ''; }, 900); } }
        s.style.position = 'relative';
        s.appendChild(hint);
        var last = performance.now();
        function draw(ts) {
          raf = requestAnimationFrame(draw);
          var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
          var r = cv.getBoundingClientRect();
          if (!r.width) return;
          var dpr = Math.min(2, window.devicePixelRatio || 1);
          if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          var W = r.width, Hh = r.height;
          ctx.clearRect(0, 0, W, Hh);
          ctx.fillStyle = '#EAF4FF'; ctx.fillRect(0, 0, W, Hh);
          // 상대 박
          ctx.fillStyle = '#E8B071'; ctx.strokeStyle = '#16233F'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(W * 0.35, Hh * 0.9); ctx.bezierCurveTo(W * 0.1, Hh * 0.6, W * 0.25, Hh * 0.1, W * 0.5, Hh * 0.12);
          ctx.bezierCurveTo(W * 0.75, Hh * 0.1, W * 0.9, Hh * 0.6, W * 0.65, Hh * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.font = "700 20px 'Black Han Sans',sans-serif"; ctx.fillStyle = '#16233F'; ctx.textAlign = 'center';
          ctx.fillText((P.team + 1) + '조 → ' + (((P.team + 1) % Math.max(1, P.tc)) + 1) + '조 박', W / 2, Hh - 12);
          // 떨어지는 콩주머니
          bags.forEach(function (b) { b.t += dt; });
          bags = bags.filter(function (b) { return b.t < 1.2; });
          bags.forEach(function (b) {
            var y = -20 + b.t * (Hh + 40);
            ctx.fillStyle = b.gold ? '#F5B524' : '#F06449'; ctx.strokeStyle = '#16233F'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(W * (b.x / 100), y, b.gold ? 16 : 13, 0, 7); ctx.fill(); ctx.stroke();
          });
        }
        raf = requestAnimationFrame(draw);
      };
      CT.update = function () {
        var h = $('#ptHit'); if (h) h.textContent = hits;
        var m2 = $('#ptMiss'); if (m2) m2.textContent = miss;
      };
      CT.tick = function () {};
      CT.unmount = function () { if (raf) cancelAnimationFrame(raf); };
      return CT;
    }

    /* 3. 100미터 */
    if (gid === 'run') {
      var lastF = '', d = 0;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">왼발·오른발을 <b>번갈아</b>! 같은 발을 두 번 누르면 느려져요</div>');
        var bar = el('<div class="pg-bar"><i id="runBar" style="width:0%"></i></div>');
        var dist = el('<div class="pg-row">' + stat('거리', '<span id="runD">0</span> m') + stat('속도', '<span id="runV">0</span>') + '</div>');
        var row = el('<div class="pg-row" style="flex:1"></div>');
        var L = bigBtn('왼발 👟', 'blue', function () { step('L'); });
        var R = bigBtn('오른발 👟', 'mint', function () { step('R'); });
        L.style.flex = '1'; R.style.flex = '1'; L.style.minHeight = '240px'; R.style.minHeight = '240px';
        L.style.fontSize = '32px'; R.style.fontSize = '32px';
        row.appendChild(L); row.appendChild(R);
        s.appendChild(note); s.appendChild(bar); s.appendChild(dist); s.appendChild(row);
        CT.L = L; CT.R = R;
      };
      function step(f) { send('step', { f: f }); lastF = f; KP.vibrate(10); KP.SND.tap(); }
      CT.update = function (m) {
        var sc = m.ps && m.ps[P.idx] != null ? m.ps[P.idx] : 0;
        var b = $('#runBar'); if (b) b.style.width = Math.min(100, sc) + '%';
        var dd = $('#runD'); if (dd) dd.textContent = sc;
        if (CT.L) { CT.L.style.opacity = lastF === 'L' ? '.55' : '1'; CT.R.style.opacity = lastF === 'R' ? '.55' : '1'; }
      };
      return CT;
    }

    /* 4. 허들 */
    if (gid === 'hurdle') {
      var jd = 0;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">자동으로 달려요! 허들 앞에서 <b>타이밍 점프!</b></div>');
        var cv = el('<canvas class="pg-canvas" style="height:200px"></canvas>');
        var bar = el('<div class="pg-bar"><i id="hdBar" style="width:0%"></i></div>');
        var info = el('<div class="pg-row">' + stat('거리', '<span id="hdD">0</span> m') + stat('남은 허들', '<span id="hdN">8</span>') + '</div>');
        var b = bigBtn('점프! 🦘', 'sun', function () { send('jump'); KP.vibrate(25); KP.SND.pop(); b.classList.add('jump'); setTimeout(function () { b.classList.remove('jump'); }, 150); });
        b.style.flex = '1'; b.style.minHeight = '230px';
        s.appendChild(note); s.appendChild(cv); s.appendChild(bar); s.appendChild(info); s.appendChild(b);
        var ctx = cv.getContext('2d'), raf, t = 0;
        var hs = [18, 29, 40, 51, 62, 73, 84, 95];
        function draw() {
          raf = requestAnimationFrame(draw); t += 0.016;
          var r = cv.getBoundingClientRect(); if (!r.width) return;
          var dpr = Math.min(2, devicePixelRatio || 1);
          if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          var W = r.width, Hh = r.height;
          ctx.clearRect(0, 0, W, Hh);
          ctx.fillStyle = '#FFF3E4'; ctx.fillRect(0, 0, W, Hh);
          hs.forEach(function (h) {
            var x = W * (h / 110);
            ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(x, Hh * 0.78); ctx.lineTo(x, Hh * 0.34); ctx.stroke();
          });
          ctx.font = "700 16px 'Black Han Sans',sans-serif"; ctx.fillStyle = '#16233F'; ctx.textAlign = 'center';
          ctx.fillText('🏃', W * (jd / 110), Hh * 0.62 + Math.sin(t * 8) * 3);
        }
        raf = requestAnimationFrame(draw);
        CT._raf = raf; CT._draw = draw;
      };
      CT.update = function (m) {
        var sc = m.ps && m.ps[P.idx] != null ? m.ps[P.idx] : 0;
        jd = sc;
        var b = $('#hdBar'); if (b) b.style.width = Math.min(100, sc / 110 * 100) + '%';
        var dd = $('#hdD'); if (dd) dd.textContent = sc;
        var n = [18, 29, 40, 51, 62, 73, 84, 95].filter(function (h) { return h > sc; }).length;
        var nn = $('#hdN'); if (nn) nn.textContent = n;
      };
      CT.unmount = function () { if (CT._raf) cancelAnimationFrame(CT._raf); };
      return CT;
    }

    /* 5. 수영 */
    if (gid === 'swim') {
      var swD = 0, lastS = '';
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">좌·우 스트로크를 번갈아! <b>숨! 신호</b>가 오면 호흡 버튼!</div>');
        var bar = el('<div class="pg-bar"><i id="swBar" style="width:0%"></i></div>');
        var info = el('<div class="pg-row">' + stat('거리', '<span id="swD">0</span> m') + stat('스트로크', '<span id="swN">0</span>') + '</div>');
        var breath = el('<button class="pg-big mint" id="swBreath" style="min-height:92px;font-size:26px;opacity:.5">💨 숨!</button>');
        var row = el('<div class="pg-row" style="flex:1"></div>');
        var L = bigBtn('왼팔 🌊', 'blue', function () { stroke('L'); });
        var R = bigBtn('오른팔 🌊', '', function () { stroke('R'); });
        L.style.flex = '1'; R.style.flex = '1'; L.style.minHeight = '180px'; R.style.minHeight = '180px';
        row.appendChild(L); row.appendChild(R);
        s.appendChild(note); s.appendChild(bar); s.appendChild(info); s.appendChild(breath); s.appendChild(row);
        breath.addEventListener('pointerdown', function () { send('breath'); KP.SND.whoosh(); KP.vibrate(30); });
        CT.L = L; CT.R = R; CT.B = breath;
      };
      var strokes = 0;
      function stroke(side) {
        if (side === lastS) { KP.SND.bad(); } else { KP.SND.tap(); }
        lastS = side; strokes++; send('stroke', { side: side }); KP.vibrate(10);
      }
      CT.update = function (m) {
        var sc = m.ps && m.ps[P.idx] != null ? m.ps[P.idx] : 0;
        swD = sc;
        var b = $('#swBar'); if (b) b.style.width = Math.min(100, sc / 50 * 100) + '%';
        var dd = $('#swD'); if (dd) dd.textContent = sc;
        var n = $('#swN'); if (n) n.textContent = strokes;
        var br = $('#swBreath');
        if (br) {
          var open = !!m.br;
          br.style.opacity = open ? '1' : '.45';
          br.style.filter = open ? 'brightness(1.15)' : 'none';
          br.textContent = open ? '💨 숨! 지금!' : '💨 숨 (대기)';
        }
        if (CT.L) { CT.L.style.opacity = lastS === 'L' ? '.55' : '1'; CT.R.style.opacity = lastS === 'R' ? '.55' : '1'; }
      };
      return CT;
    }

    /* 6. 두더지 */
    if (gid === 'mole') {
      var cells = [], lastBd = null;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">🐹 두더지 <b>+10</b> · 🐶 강아지 <b>1.5초 정지</b> · 💣 폭탄 <b>−20</b></div>');
        var grid = el('<div class="pg-grid" style="flex:1"></div>');
        var sc = el('<div class="pg-row">' + stat('내 점수', '<span id="mlSc">0</span>') + stat('정지', '<span id="mlFz">-</span>') + '</div>');
        for (var i = 0; i < 9; i++) {
          (function (i) {
            var c = el('<button class="pg-cell">🌱</button>');
            c.dataset.i = i;
            c.addEventListener('pointerdown', function (e) {
              e.preventDefault(); hit(i);
            });
            grid.appendChild(c); cells[i] = c;
          })(i);
        }
        s.appendChild(note); s.appendChild(grid); s.appendChild(sc);
      };
      function hit(i) {
        KP.SND.tap(); KP.vibrate(12);
        send('hit', { cell: i });
        cells[i].classList.add('hit');
        setTimeout(function () { cells[i] && cells[i].classList.remove('hit'); }, 120);
      }
      CT.update = function (m) {
        var sc = m.ps && m.ps[P.idx] != null ? m.ps[P.idx] : 0;
        var s1 = $('#mlSc'); if (s1) s1.textContent = sc;
        // 내 보드 상태
        var mine = null;
        (m.bd || []).forEach(function (arr) { if (arr[0] === P.idx) mine = arr; });
        var act = mine ? mine[1] : -1, type = mine ? mine[2] : '', fz = mine ? mine[4] : 0;
        var fzs = $('#mlFz'); if (fzs) fzs.textContent = fz > 0 ? (fz / 1000).toFixed(1) + '초' : '-';
        for (var i = 0; i < 9; i++) {
          var c = cells[i]; if (!c) continue;
          if (i === act) {
            c.textContent = type === 'mole' ? '🐹' : (type === 'bomb' ? '💣' : '🐶');
            c.style.background = type === 'bomb' ? '#FFE3DA' : (type === 'dog' ? '#EEE7FF' : '#DFF8EF');
          } else {
            c.textContent = '🌱'; c.style.background = '#fff';
          }
        }
        if (fz > 0) { stage().style.filter = 'grayscale(.7)'; } else { stage().style.filter = ''; }
      };
      return CT;
    }

    /* 7. 사격 */
    if (gid === 'shoot') {
      var shots = [], t0 = 0, fired = false, cv, ctx, raf, phase = 0;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">조준선이 <b>가운데</b>일 때 사격! 5발 · 만점 10.9점</div>');
        cv = el('<canvas class="pg-canvas" style="flex:1;min-height:280px"></canvas>');
        var info = el('<div class="pg-row">' + stat('내 합계', '<span id="shSc">0.0</span>') + stat('남은 탄', '<span id="shN">5</span>') + '</div>');
        var list = el('<div class="pg-note" id="shList" style="font-size:16px">기록 없음</div>');
        var b = bigBtn('사격! 🔫', '', function () { fire(); });
        b.style.minHeight = '150px';
        s.appendChild(note); s.appendChild(cv); s.appendChild(info); s.appendChild(list); s.appendChild(b);
        ctx = cv.getContext('2d'); t0 = performance.now();
        function draw(ts) {
          raf = requestAnimationFrame(draw);
          var r = cv.getBoundingClientRect(); if (!r.width) return;
          var dpr = Math.min(2, devicePixelRatio || 1);
          if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          var W = r.width, Hh = r.height, cx = W / 2, cy = Hh / 2, R = Math.min(W, Hh) * 0.4;
          ctx.clearRect(0, 0, W, Hh);
          ctx.fillStyle = '#F7FBFF'; ctx.fillRect(0, 0, W, Hh);
          for (var i = 0; i < 10; i++) {
            ctx.beginPath(); ctx.arc(cx, cy, R * (1 - i / 10.5), 0, 7);
            ctx.fillStyle = i % 2 ? '#fff' : '#16233F'; ctx.fill();
            ctx.strokeStyle = 'rgba(22,35,63,.3)'; ctx.lineWidth = 1.5; ctx.stroke();
          }
          // 조준선
          var t = (ts - t0) / 1000;
          phase = Math.sin(t * 2.6) * 0.72 + Math.sin(t * 5.3) * 0.22;
          var ax = cx + phase * R * 0.95;
          ctx.strokeStyle = '#F06449'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(ax, cy - 40); ctx.lineTo(ax, cy + 40); ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fillStyle = '#2F6FE4'; ctx.fill();
          ctx.font = "700 22px 'Black Han Black',sans-serif";
        }
        raf = requestAnimationFrame(draw);
      };
      function fire() {
        if (shots.length >= 5) return;
        var off = Math.abs(phase) / 1.0;
        off = Math.min(1, off);
        var v = Math.max(0, 10.9 - off * 5.6);
        v = Math.round(v * 10) / 10;
        shots.push(v);
        send('shot', { off: off });
        KP.SND.pop(); KP.vibrate(25);
        var l = $('#shList'); if (l) l.textContent = shots.map(function (x) { return x.toFixed(1); }).join(' · ');
      }
      CT.update = function (m) {
        var sc = m.ps && m.ps[P.idx] != null ? m.ps[P.idx] : 0;
        var s1 = $('#shSc'); if (s1) s1.textContent = (sc || 0).toFixed(1);
        var n = $('#shN'); if (n) n.textContent = Math.max(0, 5 - shots.length);
      };
      CT.unmount = function () { if (raf) cancelAnimationFrame(raf); };
      return CT;
    }

    /* 8. 10초 맞추기 */
    if (gid === 'stop') {
      var started = false, startT = 0, stopped = false, guess = 0;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">시작을 누르고 <b>10.00초</b>에 가장 가깝게 STOP! 감각이 전부예요.</div>');
        var disp = el('<div style="flex:1;display:grid;place-items:center"><div id="stDisp" style="font-family:\'Black Han Sans\';font-size:64px;color:#16233F">10.00</div></div>');
        var b = bigBtn('START ▶', '', function () { act(); });
        b.style.minHeight = '190px';
        s.appendChild(note); s.appendChild(disp); s.appendChild(b);
        CT._b = b; CT._d = disp;
      };
      function act() {
        if (!started) {
          started = true; startT = performance.now(); send('go');
          CT._b.textContent = 'STOP ■'; CT._b.style.background = 'linear-gradient(180deg,#6EA4FF,#2F6FE4)';
          var tick = setInterval(function () {
            if (stopped) { clearInterval(tick); return; }
            var el2 = performance.now() - startT;
            var d = document.getElementById('stDisp');
            if (d) d.textContent = (Math.floor(el2 / 1000 % 60) < 10 ? '0' : '') + Math.floor(el2 / 1000 % 60) + '.' + ('0' + Math.floor(el2 % 1000 / 10)).slice(-2);
            if (el2 > 25000) clearInterval(tick);
          }, 40);
        } else if (!stopped) {
          stopped = true; guess = (performance.now() - startT) / 1000;
          send('stop'); KP.SND.ok(); KP.vibrate(40);
          CT._b.textContent = '기록 완료!';
          CT._b.style.background = 'linear-gradient(180deg,#FFDF8A,#F5B524)';
          CT._b.style.color = '#4A3000';
          var d = document.getElementById('stDisp');
          if (d) d.textContent = guess.toFixed(2);
        }
      }
      CT.update = function () {};
      return CT;
    }

    /* 9. 구슬 추첨 */
    if (gid === 'marble') {
      var pushes = 0, myBall = null, cv, ctx, raf;
      CT.mount = function () {
        var s = stage(); s.innerHTML = '';
        var note = el('<div class="pg-note">내 구슬이 7단계를 지나 행운의 홈에! <b>응원 3번</b>까지 밀 수 있어요</div>');
        cv = el('<canvas class="pg-canvas" style="flex:1;min-height:300px"></canvas>');
        var info = el('<div class="pg-row">' + stat('내 점수', '<span id="mbSc">-</span>') + stat('남은 응원', '<span id="mbP">3</span>') + '</div>');
        var b = bigBtn('응원해서 밀기! 📣', 'sun', function () {
          if (pushes >= 3) return;
          pushes++; send('push'); KP.SND.whoosh(); KP.vibrate(20);
          var p = $('#mbP'); if (p) p.textContent = 3 - pushes;
          if (pushes >= 3) b.style.opacity = '.5';
        });
        b.style.minHeight = '120px';
        s.appendChild(note); s.appendChild(cv); s.appendChild(info); s.appendChild(b);
        ctx = cv.getContext('2d');
        var last = performance.now();
        function draw(ts) {
          raf = requestAnimationFrame(draw);
          var r = cv.getBoundingClientRect(); if (!r.width) return;
          var dpr = Math.min(2, devicePixelRatio || 1);
          if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          var W = r.width, Hh = r.height, t = ts / 1000;
          ctx.clearRect(0, 0, W, Hh);
          ctx.fillStyle = '#FFF3C9'; ctx.fillRect(0, 0, W, Hh);
          // 7단계 라벨
          for (var i = 0; i < 7; i++) {
            var y = 40 + (Hh - 90) * (i / 7);
            ctx.strokeStyle = 'rgba(22,35,63,.16)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(W - 10, y); ctx.stroke();
            ctx.font = "700 12px 'Jua',sans-serif"; ctx.fillStyle = '#B08A2E'; ctx.textAlign = 'right';
            ctx.fillText((i + 1) + '단계', W - 12, y - 8);
          }
          // 내 구슬
          var my = P.snap && P.snap.ps ? P.snap.ps[P.idx] : 0;
          var prog = 1;
          var bx = W / 2 + Math.sin(t * 3) * 18, by = Hh * 0.5 + Math.sin(t * 2) * Hh * 0.3;
          if (myBall) { bx = myBall.x; by = myBall.y; }
          ctx.fillStyle = KP.teamColor(P.team >= 0 ? P.team : 0); ctx.strokeStyle = '#16233F'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(bx, by, 15, 0, 7); ctx.fill(); ctx.stroke();
          ctx.font = "700 15px 'Jua',sans-serif"; ctx.fillStyle = '#16233F'; ctx.textAlign = 'center';
          ctx.fillText('★', bx, by + 1);
        }
        raf = requestAnimationFrame(draw);
      };
      CT.update = function (m) {
        var sc = m.ps && m.ps[P.idx] != null ? m.ps[P.idx] : 0;
        var s1 = $('#mbSc'); if (s1) s1.textContent = sc ? sc + '점' : '-';
      };
      CT.unmount = function () { if (raf) cancelAnimationFrame(raf); };
      return CT;
    }

    /* 기본(알 수 없는 게임) */
    CT.mount = function () { stage().innerHTML = '<div class="pg-note">곧 시작합니다!</div>'; };
    CT.update = function () {};
    return CT;
  }

  /* ---------------- 결과 ---------------- */
  function showResult(m) {
    if (P.ctrl) { P.ctrl.unmount && P.ctrl.unmount(); P.ctrl = null; }
    var rows = m.rows || [], mine = -1;
    for (var i = 0; i < rows.length; i++) if (rows[i][0] === P.name) { mine = i; break; }
    var myRow = mine >= 0 ? rows[mine] : null;
    var top = rows.slice(0, 3);
    var isTeam = m.mode === 'team';
    var trows = m.trows || [];
    var myTeamRow = -1;
    for (var j = 0; j < trows.length; j++) if (trows[j][1] === P.team) { myTeamRow = j; break; }
    var html = '<div class="pr-card">' +
      '<div class="pr-big">' + (isTeam ? ((myTeamRow >= 0 ? (myTeamRow + 1) + '위!' : '결과')) : (myRow ? '내 순위 ' + (mine + 1) + '위!' : '결과')) + '</div>' +
      '<div class="pr-sub">' + KP.esc(m.name) + ' · ' + (P.team + 1) + '조' + '</div>' +
      (myRow ? '<div class="pr-sub" style="font-family:\'Black Han Sans\';font-size:26px;color:#B93A24">' + KP.esc(myRow[3] || myRow[2]) + '</div>' : '') +
      '</div>';
    html += '<div class="pr-card"><div style="font-family:\'Black Han Sans\';font-size:21px;margin-bottom:6px">🏆 상위 3명</div><div class="pr-list">' +
      top.map(function (r, i) {
        return '<div class="pr-item ' + (r[0] === P.name ? 'me' : '') + '"><span class="r">' + (i + 1) + '</span><i style="width:12px;height:12px;border-radius:3px;border:2px solid #16233F;background:' + KP.teamColor(r[1]) + '"></i><span>' + KP.esc(r[0]) + '</span><span class="v">' + KP.esc(r[3] || r[2]) + '</span></div>';
      }).join('') + '</div></div>';
    if (!isTeam) {
      html += '<div class="pr-card"><div style="font-family:\'Black Han Sans\';font-size:21px;margin-bottom:6px">🤝 조 순위</div><div class="pr-list">' +
        trows.slice(0, 5).map(function (r, i) {
          return '<div class="pr-item ' + (r[1] === P.team ? 'me' : '') + '"><span class="r">' + (i + 1) + '</span><i style="width:12px;height:12px;border-radius:3px;border:2px solid #16233F;background:' + KP.teamColor(r[1]) + '"></i><span>' + KP.esc(r[0]) + '</span><span class="v">' + KP.esc(r[3] || r[2]) + '</span></div>';
        }).join('') + '</div></div>';
    }
    html += '<div class="pr-item" style="justify-content:center;background:#fff;font-size:15px;color:#6C7C99">다음 종목이 시작되면 화면이 자동으로 바뀝니다</div>';
    $('#pResult').innerHTML = html;
    showView('result');
    KP.SND.fanfare();
  }

  /* ---------------- 루프 ---------------- */
  var lastT = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;
    if (P.ctrl && P.ctrl.tick) P.ctrl.tick(dt, ts);
  }

  window.addEventListener('pagehide', function () {
    if (P.net && P.joined) P.net.send({ t: 'bye', id: P.id });
  });

  var isPlayer = !!P.code && qs.get('host') !== '1';
  if (isPlayer) bootPlayer();
  KP.playerBoot = bootPlayer;
})();
