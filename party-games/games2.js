/* 9종 미니게임 — 호스트 엔진 (6~9) */
(function () {
  'use strict';
  var KP = window.KP;
  var ENG = KP.ENG;
  var C = KP.TEAM_COLORS;

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function txt(g, s, x, y, size, color, align, weight) {
    g.font = (weight || 400) + ' ' + size + "px 'Black Han Sans','Jua','Noto Sans KR',sans-serif";
    g.fillStyle = color || '#16233F';
    g.textAlign = align || 'left';
    g.textBaseline = 'middle';
    g.fillText(s, x, y);
  }
  function bg(g, W, H) {
    g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(47,111,228,.06)';
    for (var y = 40; y < H; y += 64) for (var x = (y / 64 % 2 ? 40 : 72); x < W; x += 64) {
      g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
    }
  }
  function board(g, W, H, rows, n) {
    var bx = W - 320;
    txt(g, '현재 순위', bx, 48, 26, '#16233F', 'left', 700);
    rows.slice(0, n).forEach(function (r, i) {
      var y = 88 + i * 46;
      g.fillStyle = i < 3 ? '#FFF3C9' : '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
      rr(g, bx, y, 282, 40, 12); g.fill(); g.stroke();
      txt(g, (i + 1), bx + 22, y + 20, 20, '#6C7C99', 'center', 700);
      txt(g, r.nm, bx + 44, y + 20, r.small ? 16 : 18, '#16233F', 'left');
      txt(g, r.v, bx + 266, y + 20, 19, C[r.team % C.length], 'right', 700);
    });
  }

  /* =========================================================
     6. 두더지 게임
  ========================================================= */
  ENG.mole = {
    id: 'mole', name: '두더지 게임', emoji: '🔨', kind: 'solo', dur: 30, rankBy: 'desc',
    desc: '두더지 +10점, 강아지는 1.5초 정지, 폭탄은 −20점!',
    unit: '점',
    init: function (H) { H.eng = {}; },
    input: function (H, p, m) {
      if (m.a !== 'hit') return;
      var g = p.g, t = H.elapsed;
      if ((g.freeze || 0) > t) return;
      if (g.act && g.act.until > t && g.act.cell === m.cell) {
        if (g.act.type === 'mole') { p.sc += 10; p.g.hitFx = 0.25; p.g.ok = (p.g.ok || 0) + 1; }
        else if (g.act.type === 'bomb') { p.sc = Math.max(0, p.sc - 20); p.g.boomFx = 0.4; }
        else if (g.act.type === 'dog') { g.freeze = t + 1.5; p.g.dogFx = 0.5; }
        g.act = null;
      }
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      var g = p.g;
      if (g.act && g.act.until > H.elapsed && (g.freeze || 0) < H.elapsed) {
        g.bt = (g.bt || 0) - dt;
        if (g.bt <= 0) {
          g.bt = KP.rand(0.3, 0.6) / (p.skill || 1);
          if (Math.random() < 0.82) this.input(H, p, { a: 'hit', cell: g.act.cell });
          else this.input(H, p, { a: 'hit', cell: KP.rint(0, 8) });
        }
      }
    },
    spawn: function (H, p) {
      var g = p.g, t = H.elapsed;
      if (g.nextAt == null) g.nextAt = t + KP.rand(0.2, 1.0);
      if (t >= g.nextAt && !g.act) {
        var r = Math.random(), type = r < 0.70 ? 'mole' : (r < 0.84 ? 'bomb' : 'dog');
        g.act = { cell: KP.rint(0, 8), type: type, until: t + (type === 'mole' ? 1.25 : 1.0) };
        g.nextAt = t + KP.rand(0.85, 1.4);
      }
      if (g.act && g.act.until <= t) g.act = null;
    },
    tick: function (H, dt) {
      var self = this;
      H.players.forEach(function (p) {
        p.g.freeze = p.g.freeze || 0;
        p.g.hitFx = Math.max(0, (p.g.hitFx || 0) - dt);
        p.g.boomFx = Math.max(0, (p.g.boomFx || 0) - dt);
        p.g.dogFx = Math.max(0, (p.g.dogFx || 0) - dt);
        self.spawn(H, p);
      });
    },
    board: function (H, p) {
      var g = p.g;
      if (!g.act) return null;
      return [g.act.cell, g.act.type, Math.max(0, Math.round((g.act.until - H.elapsed) * 1000)),
        Math.max(0, Math.round(((g.freeze || 0) - H.elapsed) * 1000)), Math.max(0, Math.round((g.hitFx || 0) * 1000)),
        Math.max(0, Math.round((g.boomFx || 0) * 1000)), Math.max(0, Math.round((g.dogFx || 0) * 1000))];
    },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      txt(g, '두더지를 잡아라!', 44, 50, 32, '#16233F', 'left', 700);
      txt(g, '두더지 +10 · 폭탄 −20 · 강아지 1.5초 정지', 44, 90, 21, '#6C7C99', 'left');
      // 잔디 밭 + 3x3 데모 보드
      var fx = 40, fy = 130, fw = W - 400, fh = Hh - 190;
      g.fillStyle = '#DFF8EF'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
      rr(g, fx, fy, fw, fh, 20); g.fill(); g.stroke();
      var cs = Math.min((fw - 120) / 3, (fh - 120) / 3, 150);
      var gx = fx + (fw - cs * 3) / 2, gy = fy + (fh - cs * 3) / 2 - 10;
      for (var r2 = 0; r2 < 3; r2++) for (var c2 = 0; c2 < 3; c2++) {
        g.fillStyle = '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
        rr(g, gx + c2 * cs + 6, gy + r2 * cs + 6, cs - 12, cs - 12, 18); g.fill(); g.stroke();
      }
      var pop = Math.floor(H.elapsed * 2) % 9;
      var pcx = gx + (pop % 3) * cs + cs / 2, pcy = gy + Math.floor(pop / 3) * cs + cs / 2;
      txt(g, (pop % 4 === 0) ? '💣' : ((pop % 5 === 0) ? '🐶' : '🐹'), pcx, pcy, cs * 0.5, '#16233F', 'center');
      var totalHits = 0; H.players.forEach(function (p) { totalHits += (p.sc || 0); });
      txt(g, '지금까지 ' + totalHits + '점!', fx + fw / 2, fy + fh - 44, 34, '#0E8C6C', 'center', 700);
      txt(g, '참가자 화면에서 두더지를 잡는 중', fx + fw / 2, fy + 40, 22, '#6C7C99', 'center');
      var rows = H.list().map(function (p) { return { nm: (p.team + 1) + '조 ' + p.name, team: p.team, v: p.sc + '점' }; });
      board(g, W, Hh, rows, 9);
    },
    result: function (H) {
      var rows = H.list().map(function (p) { return { name: p.name, team: p.team, score: p.sc, label: p.sc + '점' }; });
      rows.sort(function (a, b) { return b.score - a.score; });
      return { mode: 'solo', rows: rows };
    }
  };

  /* =========================================================
     7. 10미터 권총 사격
  ========================================================= */
  ENG.shoot = {
    id: 'shoot', name: '10미터 권총 사격', emoji: '🎯', kind: 'solo', dur: 40, rankBy: 'desc',
    desc: '5발. 조준선이 중앙에 올 때 사격! 올림픽 채점 만점 10.9점.',
    unit: '점',
    init: function (H) {},
    input: function (H, p, m) {
      if (m.a !== 'shot') return;
      var g = p.g; g.shots = g.shots || [];
      if (g.shots.length >= 5) return;
      var off = KP.clamp(Math.abs(m.off == null ? 0 : m.off), 0, 1.2);
      var val = Math.max(0, 10.9 - off * 5.6);
      val = Math.round(val * 10) / 10;
      g.shots.push(val);
      p.sc = Math.round(g.shots.reduce(function (a, b) { return a + b; }, 0) * 10) / 10;
      p.g.lastShot = { v: val, t: H.elapsed };
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      var g = p.g; g.shots = g.shots || []; g.bt = (g.bt || 0) - dt;
      if (g.bt <= 0 && g.shots.length < 5) {
        g.bt = KP.rand(1.1, 2.2) / (p.skill || 1);
        this.input(H, p, { a: 'shot', off: KP.rand(0, 0.55) / (p.skill || 1) });
      }
    },
    tick: function () {},
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      txt(g, '10m 권총 사격', 44, 50, 32, '#16233F', 'left', 700);
      // 과녁
      var cx = W * 0.33, cy = Hh * 0.55, R = Math.min(Hh * 0.33, 300);
      g.fillStyle = '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 6;
      g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.stroke();
      for (var i = 0; i < 10; i++) {
        g.fillStyle = i % 2 ? '#FFFDF6' : '#16233F';
        g.beginPath(); g.arc(cx, cy, R * (1 - i / 10.5), 0, 7); g.fill();
        g.strokeStyle = 'rgba(22,35,63,.35)'; g.lineWidth = 2; g.stroke();
      }
      txt(g, '10.9', cx, cy, 30, '#F06449', 'center', 700);
      // 최고 기록 샷
      var best = H.list()[0];
      if (best && best.g.shots && best.g.shots.length) {
        txt(g, best.name + ' · ' + best.g.shots.join(' / '), cx, cy + R + 54, 26, '#16233F', 'center', 700);
        txt(g, '합계 ' + (best.sc || 0).toFixed(1) + '점', cx, cy + R + 92, 30, '#F06449', 'center', 700);
      }
      var rows = H.list().map(function (p) {
        var sh = (p.g.shots || []);
        return { nm: (p.team + 1) + '조 ' + p.name, team: p.team, v: (p.sc || 0).toFixed(1) + ' (' + sh.length + '/5)', small: true };
      });
      board(g, W, Hh, rows, 9);
    },
    result: function (H) {
      var rows = H.list().map(function (p) {
        return { name: p.name, team: p.team, score: Math.round((p.sc || 0) * 10) / 10, label: (p.sc || 0).toFixed(1) + '점', detail: (p.g.shots || []).join(' · ') };
      });
      rows.sort(function (a, b) { return b.score - a.score; });
      return { mode: 'solo', rows: rows };
    }
  };

  /* =========================================================
     8. 10초를 맞춰라
  ========================================================= */
  ENG.stop = {
    id: 'stop', name: '10초를 맞춰라', emoji: '⏱️', kind: 'solo', dur: 25, rankBy: 'asc',
    desc: '시작을 누르고 10.00초에 가장 가깝게 STOP! 감각이 전부입니다.',
    unit: '초',
    init: function (H) {},
    input: function (H, p, m) {
      var g = p.g;
      if (m.a === 'go') { if (!g.t0) { g.t0 = H.elapsed; g.diff = null; } }
      else if (m.a === 'stop') {
        if (g.t0 && g.diff == null) {
          var el = H.elapsed - g.t0;
          g.diff = Math.abs(el - 10); g.raw = el;
          p.sc = Math.round(g.diff * 1000) / 1000;
        }
      }
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      var g = p.g;
      if (!g.t0) { this.input(H, p, { a: 'go' }); g.botStopAt = KP.rand(9.4, 10.7) + (p.skill > 1.1 ? 0 : 0.2); }
      else if (g.diff == null && (H.elapsed - g.t0) >= (g.botStopAt || 10)) this.input(H, p, { a: 'stop' });
    },
    tick: function () {},
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      txt(g, '10.00초를 맞춰라', 44, 50, 32, '#16233F', 'left', 700);
      var cx = W * 0.33, cy = Hh * 0.52, R = Math.min(Hh * 0.31, 270);
      g.fillStyle = '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 10;
      g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.stroke();
      txt(g, '10.00', cx, cy - 16, 76, '#16233F', 'center', 700);
      txt(g, '초', cx, cy + 56, 30, '#6C7C99', 'center');
      var done = H.list().filter(function (p) { return p.g.diff != null; });
      txt(g, '도전 ' + done.length + ' / ' + H.players.size + '명', cx, cy + R + 54, 28, '#6C7C99', 'center', 700);
      var rows = H.list().filter(function (p) { return p.g.diff != null; }).map(function (p) {
        return { nm: (p.team + 1) + '조 ' + p.name, team: p.team, v: '±' + (p.g.diff).toFixed(2) + '초' };
      });
      board(g, W, Hh, rows, 9);
    },
    result: function (H) {
      var rows = H.list().filter(function (p) { return p.g.diff != null; }).map(function (p) {
        return { name: p.name, team: p.team, score: Math.round(p.g.diff * 1000) / 1000, label: '±' + p.g.diff.toFixed(2) + '초', detail: p.g.raw ? p.g.raw.toFixed(2) : '' };
      });
      rows.sort(function (a, b) { return a.score - b.score; });
      return { mode: 'solo', rows: rows };
    }
  };

  /* =========================================================
     9. 행운권 구슬 추첨
  ========================================================= */
  var BIN_PTS = [100, 40, 80, 25, 90, 35, 70, 20, 60, 15, 50, 10];
  ENG.marble = {
    id: 'marble', name: '행운권 구슬 추첨', emoji: '🔮', kind: 'solo', dur: 32, rankBy: 'desc',
    desc: '터보패드 → 탄성범퍼 → 차단게이트 → 회오리 → 물레방아, 7단계 대장정!',
    unit: '점',
    init: function (H) {
      var e = H.eng = { balls: [], built: false, bins: BIN_PTS.slice() };
      e.machine = { x: 90, y: 150, w: 980, h: 640 };
    },
    build: function (H, W, Hh) {
      var e = H.eng;
      var m = e.machine = { x: 70, y: 150, w: Math.max(640, W - 470), h: Hh - 220 };
      e.pegs = [];
      for (var r = 0; r < 7; r++) {
        var n = 7 + (r % 2);
        for (var i = 0; i < n; i++) {
          e.pegs.push({
            x: m.x + 40 + (m.w - 80) * ((i + 0.5) / n) + (r % 2 ? 24 : -24),
            y: m.y + 40 + (m.h - 150) * (r / 7),
            r: r === 3 ? 16 : 12, kind: r
          });
        }
      }
      e.built = true;
    },
    input: function (H, p, m) {
      if (m.a !== 'push') return;
      var b = p.g.ball;
      if (b && !b.done && (p.g.pushes || 0) < 3) { b.vx += KP.rand(-90, 90); p.g.pushes = (p.g.pushes || 0) + 1; }
    },
    bot: function () {},
    tick: function (H, dt) {
      var e = H.eng;
      if (!e.built) this.build(H, 1600, 900);
      var m = e.machine;
      // 공 생성
      var players = H.list();
      if (!e.balls.length) {
        players.forEach(function (p, i) {
          var b = { x: m.x + 30 + (m.w - 60) * ((i + 0.5) / Math.max(1, players.length)), y: m.y + 6, vx: KP.rand(-30, 30), vy: 0, r: 12, done: false, team: p.team, pid: p.id, delay: i * 0.06 };
          p.g.ball = b; e.balls.push(b);
        });
      }
      e.balls.forEach(function (b) {
        if (b.delay > 0) { b.delay -= dt; return; }
        if (b.done) return;
        b.vy += 900 * dt;
        b.vx *= 0.995;
        b.x += b.vx * dt; b.y += b.vy * dt;
        // 벽
        if (b.x < m.x + 14) { b.x = m.x + 14; b.vx = Math.abs(b.vx) * 0.7; }
        if (b.x > m.x + m.w - 14) { b.x = m.x + m.w - 14; b.vx = -Math.abs(b.vx) * 0.7; }
        // 펙
        e.pegs.forEach(function (pg) {
          var dx = b.x - pg.x, dy = b.y - pg.y, dd = Math.hypot(dx, dy);
          if (dd < b.r + pg.r) {
            var nx = dx / (dd || 1), ny = dy / (dd || 1);
            var boost = pg.kind === 3 ? 1.5 : 1;
            b.vx = nx * 150 * boost + b.vx * 0.4;
            b.vy = Math.abs(ny * 150 * boost) * 0.8 + 40;
            b.x = pg.x + nx * (b.r + pg.r + 1); b.y = pg.y + ny * (b.r + pg.r + 1);
          }
        });
        // 바닥 → 빈
        if (b.y > m.y + m.h - 40) {
          var idx = KP.clamp(Math.floor((b.x - m.x) / (m.w / 12)), 0, 11);
          b.done = true; b.bin = idx;
          var p = H.players.get(b.pid);
          if (p) { p.sc = BIN_PTS[idx]; p.g.bin = idx; }
        }
      });
    },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      var e = H.eng;
      if (!e.built || e.h !== Hh || e.w !== W) { this.build(H, W, Hh); e.h = Hh; e.w = W; }
      var m = e.machine;
      txt(g, '행운권 구슬 추첨', 44, 50, 32, '#16233F', 'left', 700);
      txt(g, '7단계 대장정 · 터보패드 → 범퍼 → 게이트 → 회오리 → 물레방아', 44, 90, 20, '#6C7C99', 'left');
      // 기계 프레임
      g.fillStyle = '#FFF3C9'; g.strokeStyle = '#16233F'; g.lineWidth = 6;
      rr(g, m.x, m.y, m.w, m.h, 22); g.fill(); g.stroke();
      // 단계 라벨
      var labels = ['터보패드', '탄성범퍼', '차단게이트', '회오리', '물레방아', '분배기', '행운의 문'];
      labels.forEach(function (lb, i) {
        var y = m.y + 40 + (m.h - 150) * (i / 7);
        txt(g, (i + 1) + '  ' + lb, m.x + m.w - 12, y - 26, 17, '#B08A2E', 'right', 700);
      });
      // 펙
      (e.pegs || []).forEach(function (pg) {
        g.fillStyle = ['#F06449', '#2F6FE4', '#22C39A', '#8B5CF6', '#F5A524', '#E0489B', '#0EA5C4'][pg.kind % 7];
        g.strokeStyle = '#16233F'; g.lineWidth = 3;
        g.beginPath(); g.arc(pg.x, pg.y, pg.r, 0, 7); g.fill(); g.stroke();
      });
      // 빈
      var bw = m.w / 12;
      for (var i = 0; i < 12; i++) {
        var x = m.x + i * bw;
        g.fillStyle = i % 2 ? '#fff' : '#FFE9A3'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        rr(g, x + 3, m.y + m.h - 38, bw - 6, 32, 8); g.fill(); g.stroke();
        txt(g, BIN_PTS[i], x + bw / 2, m.y + m.h - 22, 16, '#16233F', 'center', 700);
      }
      // 공
      (e.balls || []).forEach(function (b) {
        if (b.done) return;
        g.fillStyle = C[b.team % C.length]; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.stroke();
      });
      var rows = H.list().map(function (p) {
        return { nm: (p.team + 1) + '조 ' + p.name, team: p.team, v: p.g.bin == null ? '추첨 중' : BIN_PTS[p.g.bin] + '점' };
      });
      board(g, W, Hh, rows.sort(function (a, b) { return (parseInt(b.v) || 0) - (parseInt(a.v) || 0); }), 9);
    },
    result: function (H) {
      var rows = H.list().map(function (p) {
        return { name: p.name, team: p.team, score: p.sc || 0, label: (p.sc || 0) + '점', detail: p.g.bin == null ? '' : (p.g.bin + 1) + '번 홈' };
      });
      rows.sort(function (a, b) { return b.score - a.score; });
      return { mode: 'solo', rows: rows };
    }
  };

  KP.GAME_LIST = ['tug', 'pot', 'run', 'hurdle', 'swim', 'mole', 'shoot', 'stop', 'marble'];
  KP.games = function () { return KP.GAME_LIST.map(function (k) { return ENG[k]; }); };
})();
