/* 9종 미니게임 — 호스트(진행자 화면) 엔진 */
(function () {
  'use strict';
  var KP = window.KP;
  var ENG = KP.ENG = {};
  var C = KP.TEAM_COLORS, FACES = KP.FACES;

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
  function topN(H, n) {
    return H.list().slice(0, n);
  }
  function banner(g, W, text, sub) {
    g.fillStyle = '#16233F';
    rr(g, W - 470, 24, 446, sub ? 96 : 68, 18); g.fill();
    txt(g, text, W - 44, sub ? 58 : 58, 30, '#FFC93C', 'right', 700);
    if (sub) txt(g, sub, W - 44, 96, 20, '#BFD2F0', 'right');
  }

  /* =========================================================
     1. 단체 줄다리기
  ========================================================= */
  ENG.tug = {
    id: 'tug', name: '단체 줄다리기', emoji: '🤼', kind: 'team', dur: 20, rankBy: 'desc',
    desc: '조원 모두 스마트폰을 두드려 상대 조를 끌어내리는 20초 승부!',
    unit: '회',
    init: function (H) { H.eng = { pulls: new Array(H.teamCount).fill(0), flash: 0 }; },
    input: function (H, p, m) {
      if (m.a !== 'tap') return;
      var n = Math.min(6, m.n || 1), e = H.eng;
      p.g.combo = (p.g.combo || 0) + 1;
      var mult = p.g.combo > 40 ? 2 : (p.g.combo > 20 ? 1.5 : 1);
      var add = n * mult;
      e.pulls[p.team] += add; p.sc += n; p.g.lastTap = H.now;
      if (Math.random() < 0.04) { e.pulls[p.team] += 6; p.sc += 3; }
    },
    bot: function (H, p, dt) {
      if (p.bot) {
        p.g.bt = (p.g.bt || 0) - dt;
        if (p.g.bt <= 0) { p.g.bt = KP.rand(0.16, 0.42) / (p.skill || 1); this.input(H, p, { a: 'tap', n: 1 }); }
      }
    },
    tick: function (H, dt) { H.eng.flash = Math.max(0, H.eng.flash - dt); },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      var e = H.eng, tc = H.teamCount, pulls = e.pulls;
      var total = pulls.reduce(function (a, b) { return a + b; }, 0) || 1;
      var cx = W * 0.35, cy = Hh * 0.50, R = Math.min(Hh * 0.33, 288);
      // 아레나 링
      g.save();
      g.strokeStyle = '#16233F'; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, R + 26, 0, 7); g.stroke();
      g.strokeStyle = '#E7EEF9'; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, R + 26, 0, 7); g.stroke();
      // 팀 웨지
      var a0 = -Math.PI / 2;
      for (var i = 0; i < tc; i++) {
        var frac = pulls[i] / total, ang = Math.PI * 2 * frac;
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a0 + ang); g.closePath();
        g.fillStyle = C[i % C.length] + (i === 0 ? '' : 'CC'); g.fill();
        g.strokeStyle = '#FFFDF6'; g.lineWidth = 4; g.stroke();
        // 이름
        var mid = a0 + ang / 2, lx = cx + Math.cos(mid) * (R + 46), ly = cy + Math.sin(mid) * (R + 46);
        txt(g, (i + 1) + '조', lx, ly, tc > 9 ? 22 : 28, C[i % C.length], 'center', 700);
        a0 += ang;
      }
      // 중심 원
      g.fillStyle = '#FFFDF6'; g.beginPath(); g.arc(cx, cy, R * 0.30, 0, 7); g.fill();
      g.strokeStyle = '#16233F'; g.lineWidth = 7; g.stroke();
      // 깃발: 벡터 합
      var vx = 0, vy = 0;
      for (var j = 0; j < tc; j++) {
        var sh = pulls[j] / total, ang2 = -Math.PI / 2 + Math.PI * 2 * ((j + 0.5) / tc);
        vx += Math.cos(ang2) * sh; vy += Math.sin(ang2) * sh;
      }
      var mag = Math.min(1, Math.hypot(vx, vy) * (tc > 1 ? 1 : 0));
      var fx = cx + vx * R * 0.9, fy = cy + vy * R * 0.9;
      g.strokeStyle = '#16233F'; g.lineWidth = 5; g.setLineDash([12, 10]);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(fx, fy); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#F06449'; g.strokeStyle = '#16233F'; g.lineWidth = 5;
      g.beginPath(); g.arc(fx, fy, 40, 0, 7); g.fill(); g.stroke();
      txt(g, '🚩', fx, fy + 2, 40, '#fff', 'center');
      // 오른쪽: 조 파워
      var bw = 330, bx = W - bw - 132, by = 92, bh = Math.min(46, (Hh - 190) / tc - 6);
      txt(g, '조별 당기는 힘', bx, by - 34, 28, '#16233F', 'left', 700);
      var maxP = Math.max.apply(null, pulls) || 1;
      for (var k = 0; k < tc; k++) {
        var y = by + k * (bh + 9);
        g.fillStyle = '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
        rr(g, bx, y, bw, bh, bh / 2); g.fill(); g.stroke();
        var w = Math.max(0, (pulls[k] / maxP) * (bw - 8));
        if (w > 4) { g.fillStyle = C[k % C.length]; rr(g, bx + 4, y + 4, w, bh - 8, (bh - 8) / 2); g.fill(); }
        txt(g, (k + 1) + '조', bx + 14, y + bh / 2, Math.min(22, bh * 0.52), '#16233F', 'left', 700);
        txt(g, Math.round(pulls[k]), bx + bw + 104, y + bh / 2, Math.min(24, bh * 0.56), '#16233F', 'right', 700);
      }
      if (mag > 0.55) {
        var lead = pulls.indexOf(Math.max.apply(null, pulls));
        txt(g, (lead + 1) + '조가 끌고 있어요!', W / 2, Hh - 34, 30, C[lead % C.length], 'center', 700);
      }
    },
    result: function (H) {
      var tc = H.teamCount, sums = new Array(tc).fill(0);
      H.players.forEach(function (p) { sums[p.team] += p.sc; });
      var rows = [];
      for (var i = 0; i < tc; i++) rows.push({ name: (i + 1) + '조', team: i, score: Math.round(sums[i]), label: Math.round(sums[i]) + '회' });
      rows.sort(function (a, b) { return b.score - a.score; });
      return { mode: 'team', rows: rows };
    }
  };

  /* =========================================================
     2. 박 터뜨리기
  ========================================================= */
  ENG.pot = {
    id: 'pot', name: '박 터뜨리기', emoji: '🎊', kind: 'team', dur: 50, rankBy: 'desc',
    desc: '떨어지는 콩주머니를 위로 획! 상대 조의 박을 먼저 터뜨리면 승리!',
    unit: '점',
    init: function (H) {
      H.eng = { hp: new Array(H.teamCount).fill(100), flash: new Array(H.teamCount).fill(0), bombs: [] };
    },
    input: function (H, p, m) {
      if (m.a !== 'throw') return;
      var e = H.eng, target = (p.team + 1) % H.teamCount;
      var dmg = Math.round((2 + (p.g.combo || 0) * 0.1) * KP.clamp(m.acc == null ? 1 : m.acc, 0, 1));
      if (m.gold) dmg *= 5;
      dmg = Math.max(1, dmg);
      e.hp[target] = Math.max(0, e.hp[target] - dmg);
      e.flash[target] = 0.35;
      p.sc += dmg;
      e.bombs.push({ from: p.team, to: target, t: 0, dmg: dmg });
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      p.g.bt = (p.g.bt || 0) - dt;
      if (p.g.bt <= 0) {
        p.g.bt = KP.rand(0.7, 1.9) / (p.skill || 1);
        this.input(H, p, { a: 'throw', acc: KP.rand(0.5, 1), gold: Math.random() < 0.08 });
      }
    },
    tick: function (H, dt) {
      var e = H.eng;
      for (var i = 0; i < e.flash.length; i++) e.flash[i] = Math.max(0, e.flash[i] - dt);
      e.bombs.forEach(function (b) { b.t += dt; });
      e.bombs = e.bombs.filter(function (b) { return b.t < 1.2; });
      if (e.hp.some(function (v) { return v <= 0; })) { H.earlyEnd = true; }
    },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      var e = H.eng, tc = H.teamCount;
      var cols = tc <= 3 ? tc : (tc <= 8 ? 4 : 5);
      var rows = Math.ceil(tc / cols);
      var cw = (W - 80) / cols, chh = (Hh - 130) / rows;
      txt(g, '상대 조의 박을 터뜨려라!', 44, 44, 30, '#16233F', 'left', 700);
      txt(g, '콩주머니를 위로 획! (방향이 어긋나면 빗나감)', 44, 82, 20, '#6C7C99', 'left');
      for (var i = 0; i < tc; i++) {
        var c = i % cols, r = Math.floor(i / cols);
        var x = 40 + c * cw + cw / 2, yTop = 118 + r * chh;
        var hp = e.hp[i];
        var s = Math.min(cw * 0.20, chh * 0.27, 116) * (0.92 + hp / 520);
        var y = yTop + chh * 0.52;
        txt(g, (i + 1) + '조', x, yTop + 16, Math.min(24, chh * 0.13), C[i % C.length], 'center', 700);
        g.save(); g.translate(x, y);
        if (e.flash[i] > 0) g.rotate(Math.sin(e.flash[i] * 60) * 0.07);
        g.fillStyle = hp > 50 ? '#E8B071' : '#C98A55';
        g.strokeStyle = '#16233F'; g.lineWidth = 5;
        g.beginPath();
        g.moveTo(-s * 0.55, -s * 0.9);
        g.bezierCurveTo(-s * 1.05, -s * 0.35, -s * 0.92, s * 0.85, 0, s * 0.95);
        g.bezierCurveTo(s * 0.92, s * 0.85, s * 1.05, -s * 0.35, s * 0.55, -s * 0.9);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#B97A3F'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
        rr(g, -s * 0.58, -s * 1.0, s * 1.16, s * 0.22, s * 0.09); g.fill(); g.stroke();
        if (hp < 72) {
          g.strokeStyle = '#6B3A17'; g.lineWidth = 4; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(-s * 0.32, -s * 0.58); g.lineTo(-s * 0.1, -s * 0.3); g.lineTo(-s * 0.28, -s * 0.06); g.lineTo(-s * 0.06, s * 0.18); g.stroke();
          if (hp < 40) {
            g.beginPath(); g.moveTo(s * 0.3, -s * 0.6); g.lineTo(s * 0.08, -s * 0.26); g.lineTo(s * 0.3, 0); g.stroke();
            g.beginPath(); g.moveTo(0, s * 0.14); g.lineTo(s * 0.22, s * 0.36); g.stroke();
          }
        }
        if (hp <= 0) txt(g, '💥', 0, 0, s * 1.5, '#fff', 'center');
        g.restore();
        var bw = Math.min(cw * 0.66, 190), bh = 18, by = yTop + chh - 44;
        g.fillStyle = '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        rr(g, x - bw / 2, by, bw, bh, bh / 2); g.fill(); g.stroke();
        if (hp > 0) { g.fillStyle = C[i % C.length]; rr(g, x - bw / 2 + 3, by + 3, (bw - 6) * hp / 100, bh - 6, (bh - 6) / 2); g.fill(); }
        txt(g, hp <= 0 ? '터짐' : hp + '%', x + bw / 2 - 8, by + bh / 2, 15, '#16233F', 'right', 700);
      }
      e.bombs.forEach(function (b) { b.t += dt; });
      e.bombs = e.bombs.filter(function (b) { return b.t < 1.2; });
      if (e.hp.some(function (v) { return v <= 0; })) { H.earlyEnd = true; }
    },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      var e = H.eng, tc = H.teamCount;
      var cols = tc <= 3 ? tc : (tc <= 8 ? 4 : 5);
      var rows = Math.ceil(tc / cols);
      var cw = (W - 80) / cols, chh = (Hh - 130) / rows;
      txt(g, '상대 조의 박을 터뜨려라!', 44, 44, 30, '#16233F', 'left', 700);
      txt(g, '콩주머니를 위로 획! (방향이 어긋나면 빗나감)', 44, 82, 20, '#6C7C99', 'left');
      for (var i = 0; i < tc; i++) {
        var c = i % cols, r = Math.floor(i / cols);
        var x = 40 + c * cw + cw / 2, y = 120 + r * chh + chh / 2;
        var hp = e.hp[i];
        var s = Math.min(cw * 0.22, (chh - 78) * 0.30, 132) * (0.9 + hp / 500);
        g.save(); g.translate(x, y - 6);
        if (e.flash[i] > 0) g.rotate(Math.sin(e.flash[i] * 60) * 0.07);
        g.fillStyle = hp > 50 ? '#E8B071' : '#C98A55';
        g.strokeStyle = '#16233F'; g.lineWidth = 5;
        g.beginPath();
        g.moveTo(-s * 0.55, -s * 0.9);
        g.bezierCurveTo(-s * 1.05, -s * 0.35, -s * 0.92, s * 0.85, 0, s * 0.95);
        g.bezierCurveTo(s * 0.92, s * 0.85, s * 1.05, -s * 0.35, s * 0.55, -s * 0.9);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#B97A3F'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
        rr(g, -s * 0.58, -s * 1.0, s * 1.16, s * 0.22, s * 0.09); g.fill(); g.stroke();
        if (hp < 72) {
          g.strokeStyle = '#6B3A17'; g.lineWidth = 4; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(-s * 0.32, -s * 0.58); g.lineTo(-s * 0.1, -s * 0.3); g.lineTo(-s * 0.28, -s * 0.06); g.lineTo(-s * 0.06, s * 0.18); g.stroke();
          if (hp < 40) {
            g.beginPath(); g.moveTo(s * 0.3, -s * 0.6); g.lineTo(s * 0.08, -s * 0.26); g.lineTo(s * 0.3, 0); g.stroke();
            g.beginPath(); g.moveTo(0, s * 0.14); g.lineTo(s * 0.22, s * 0.36); g.stroke();
          }
        }
        if (hp <= 0) txt(g, '💥', 0, 0, s * 1.6, '#fff', 'center');
        g.restore();
        var bw = Math.min(cw * 0.72, 210), bh = 20;
        var by = y + s * 1.02 + 6;
        g.fillStyle = '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        rr(g, x - bw / 2, by, bw, bh, bh / 2); g.fill(); g.stroke();
        if (hp > 0) { g.fillStyle = C[i % C.length]; rr(g, x - bw / 2 + 3, by + 3, (bw - 6) * hp / 100, bh - 6, (bh - 6) / 2); g.fill(); }
        txt(g, (i + 1) + '조', x, y - s * 1.02 - 16, Math.min(26, chh * 0.14), C[i % C.length], 'center', 700);
        txt(g, hp <= 0 ? '터짐' : hp + '%', x, by + bh + 16, 18, '#16233F', 'center', 700);
      }
      e.bombs.forEach(function (b) {
        var t = b.t / 1.2;
        var tgtC = b.to % cols, tgtR = Math.floor(b.to / cols);
        var tx = 40 + tgtC * cw + cw / 2, ty = 120 + tgtR * chh + chh / 2;
        var sx = tx + (b.to - b.from) * 34, sy = Hh + 30;
        var bx2 = sx + (tx - sx) * t, by2 = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 200;
        if (t > 0.86) return;
        g.fillStyle = '#F06449'; g.strokeStyle = '#16233F'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(bx2, by2, 9, 0, 7); g.fill(); g.stroke();
      });
    },
    result: function (H) {
      var e = H.eng, tc = H.teamCount, rows = [], dmg = new Array(tc).fill(0);
      H.players.forEach(function (p) { if (p.team >= 0) dmg[p.team] += (p.sc || 0); });
      for (var i = 0; i < tc; i++) {
        var st = e.hp[i] === 0 ? '💥 박 터짐' : '내 박 ' + e.hp[i] + '%';
        rows.push({ name: (i + 1) + '조', team: i, score: Math.round(dmg[i]), label: Math.round(dmg[i]) + '점 · ' + st });
      }
      rows.sort(function (a, b) { return b.score - a.score; });
      return { mode: 'team', rows: rows };
    }
  };

  /* =========================================================
     3. 100미터 달리기
  ========================================================= */
  ENG.run = {
    id: 'run', name: '100미터 달리기', emoji: '🏃', kind: 'solo', dur: 25, rankBy: 'desc',
    desc: '왼발·오른발을 번갈아 터치! 같은 발을 두 번 누르면 속도가 뚝.',
    unit: 'm',
    init: function (H) { H.eng = { fin: [] }; },
    input: function (H, p, m) {
      if (m.a !== 'step') return;
      var g = p.g;
      if (g.d == null) { g.d = 0; g.v = 0; g.last = ''; }
      if (m.f === g.last) { g.v *= 0.55; g.wrong = 0.6; }
      else { g.v = Math.min(9.6, g.v + 1.05); }
      g.last = m.f; g.steps = (g.steps || 0) + 1;
      if (g.d < 100) p.sc = Math.round(g.d * 10) / 10;
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      var g = p.g; if (g.d == null) { g.d = 0; g.v = 0; g.last = ''; }
      g.bt = (g.bt || 0) - dt;
      if (g.bt <= 0) {
        g.bt = KP.rand(0.13, 0.26) / (p.skill || 1);
        this.input(H, p, { a: 'step', f: g.last === 'L' ? 'R' : 'L' });
      }
    },
    tick: function (H, dt) {
      var self = this;
      H.players.forEach(function (p) {
        var g = p.g; if (g.d == null) { g.d = 0; g.v = 0; g.last = ''; }
        g.wrong = Math.max(0, (g.wrong || 0) - dt);
        g.v = Math.max(0, g.v - (g.wrong > 0 ? 9 : 1.7) * dt);
        g.d = Math.min(100, g.d + g.v * dt * 0.66);
        p.sc = Math.round(g.d * 10) / 10;
        if (g.d >= 100 && !p.done) { p.done = true; p.finT = H.elapsed; }
      });
      H.eng.fin = H.list().filter(function (p) { return p.done; });
    },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      var list = H.list().filter(function (p) { return p.g.d != null; });
      var lead = list.slice(0, 5);
      var laneH = Math.min(96, (Hh - 190) / Math.max(1, lead.length));
      var x0 = 60, x1 = W - 380;
      txt(g, '100m 트랙', x0, 52, 30, '#16233F', 'left', 700);
      // 트랙 배경
      g.fillStyle = '#FFF3E4'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
      rr(g, x0 - 10, 84, x1 - x0 + 20, Hh - 170, 18); g.fill(); g.stroke();
      for (var i = 0; i < lead.length; i++) {
        var p = lead[i], y = 84 + laneH * (i + 0.5) + 10;
        g.strokeStyle = 'rgba(22,35,63,.18)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x0, y + laneH / 2 - 8); g.lineTo(x1, y + laneH / 2 - 8); g.stroke();
        var px = x0 + (x1 - x0) * (p.g.d / 100);
        g.fillStyle = C[p.team % C.length];
        g.beginPath(); g.arc(px, y, Math.min(26, laneH * 0.32), 0, 7); g.fill();
        g.strokeStyle = '#16233F'; g.lineWidth = 4; g.stroke();
        txt(g, (p.team + 1) + '조', px, y - Math.min(30, laneH * 0.38), 20, C[p.team % C.length], 'center', 700);
        if (i === 0) txt(g, p.name, px + 34, y, 22, '#16233F', 'left', 700);
      }
      // 결승선
      g.strokeStyle = '#F06449'; g.lineWidth = 6; g.setLineDash([10, 10]);
      g.beginPath(); g.moveTo(x1, 90); g.lineTo(x1, Hh - 90); g.stroke(); g.setLineDash([]);
      txt(g, 'FINISH', x1, Hh - 56, 26, '#F06449', 'center', 700);
      // 순위
      var bx = W - 340;
      txt(g, '중간 순위', bx, 52, 26, '#16233F', 'left', 700);
      H.list().slice(0, 9).forEach(function (p, i) {
        var y = 92 + i * 46;
        g.fillStyle = i < 3 ? '#FFF3C9' : '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        rr(g, bx, y, 262, 40, 12); g.fill(); g.stroke();
        txt(g, (i + 1), bx + 22, y + 20, 20, '#6C7C99', 'center', 700);
        txt(g, (p.team + 1) + '조 ' + p.name, bx + 44, y + 20, 19, '#16233F', 'left');
        txt(g, p.sc + 'm', bx + 246, y + 20, 20, '#16233F', 'right', 700);
      });
    },
    result: function (H) {
      var rows = H.list().map(function (p) {
        return { name: p.name, team: p.team, score: Math.round(p.g.d * 10) / 10, label: Math.round(p.g.d * 10) / 10 + 'm', done: !!p.done, finT: p.finT || 99 };
      });
      rows.sort(function (a, b) { return (b.score - a.score) || (a.finT - b.finT); });
      return { mode: 'solo', rows: rows };
    }
  };

  /* =========================================================
     4. 110m 허들
  ========================================================= */
  ENG.hurdle = {
    id: 'hurdle', name: '110m 허들', emoji: '🚧', kind: 'solo', dur: 30, rankBy: 'desc',
    desc: '자동으로 달립니다. 허들 앞에서 타이밍 맞춰 점프!',
    unit: 'm',
    HURDLES: [18, 29, 40, 51, 62, 73, 84, 95],
    init: function (H) {},
    input: function (H, p, m) {
      if (m.a !== 'jump') return;
      var g = p.g;
      if (g.fin) return;
      var near = null;
      this.HURDLES.forEach(function (h) { if (h > (g.d || 0) - 3 && h <= (g.d || 0) + 3.2 && !(g.passed || {})[h]) near = h; });
      if (near && Math.abs((g.d || 0) - near) <= 2.2) {
        g.passed = g.passed || {}; g.passed[near] = 1;
        g.v = Math.min(14, (g.v || 9) + 1.6); p.sc = Math.round(g.d * 10) / 10;
        g.jumpFx = 0.35; g.combo = (g.combo || 0) + 1;
        p.bonus = (p.bonus || 0) + 1;
      } else {
        g.stumble = 0.55; g.combo = 0;
      }
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      var g = p.g; g.d = g.d || 0;
      var self = this;
      this.HURDLES.forEach(function (h) {
        if (!(g.passed || {})[h] && g.d > h - 1.9 && g.d < h - 0.9) {
          if (Math.random() < 0.9) self.input(H, p, { a: 'jump' });
          else { g.passed = g.passed || {}; g.passed[h] = 2; g.stumble = 0.5; }
        }
      });
      // 지나친 허들은 실패 처리
      this.HURDLES.forEach(function (h) { if (g.d > h + 3 && !(g.passed || {})[h]) { g.passed = g.passed || {}; g.passed[h] = 2; g.stumble = 0.45; } });
    },
    tick: function (H, dt) {
      H.players.forEach(function (p) {
        var g = p.g; g.d = g.d || 0;
        g.stumble = Math.max(0, (g.stumble || 0) - dt);
        g.jumpFx = Math.max(0, (g.jumpFx || 0) - dt);
        var base = 14.5;
        g.v = g.v == null ? base : g.v;
        if (g.stumble > 0) g.v = Math.max(4.2, g.v - 16 * dt);
        else g.v = Math.min(17, g.v + (base - g.v) * 0.6 * dt);
        if (!g.fin) g.d = Math.min(110, g.d + g.v * dt * 0.62);
        p.sc = Math.round(g.d * 10) / 10;
        if (g.d >= 110 && !g.fin) { g.fin = true; p.finT = H.elapsed; }
        // 자동 실패 판정
        if (g.d > 3) {
          var hs = [18, 29, 40, 51, 62, 73, 84, 95];
          for (var i = 0; i < hs.length; i++) {
            var h = hs[i];
            if (g.d > h + 2.4 && !(g.passed || {})[h]) {
              g.passed = g.passed || {}; g.passed[h] = 2; g.stumble = 0.5;
            }
          }
        }
      });
    },
    draw: function (H, g, W, Hh) {
      bg(g, W, Hh);
      var x0 = 60, x1 = W - 340, mid = (Hh - 200) / 2 + 100;
      txt(g, '110m 허들', x0, 52, 30, '#16233F', 'left', 700);
      // 트랙
      g.fillStyle = '#EAF6FF'; g.strokeStyle = '#16233F'; g.lineWidth = 4;
      rr(g, x0 - 10, 96, x1 - x0 + 20, Hh - 190, 18); g.fill(); g.stroke();
      // 허들
      var self = this;
      this.HURDLES.forEach(function (h) {
        var hx = x0 + (x1 - x0) * (h / 110);
        g.strokeStyle = '#8B5CF6'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(hx, mid + 58); g.lineTo(hx, mid - 52); g.stroke();
        g.strokeStyle = '#16233F'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(hx - 14, mid - 52); g.lineTo(hx + 14, mid - 52); g.stroke();
      });
      var lead = H.list().slice(0, 4);
      lead.forEach(function (p, i) {
        var y = mid - 40 + i * 46;
        var px = x0 + (x1 - x0) * ((p.g.d || 0) / 110);
        var up = (p.g.jumpFx || 0) > 0 ? Math.sin((1 - p.g.jumpFx / 0.35) * Math.PI) * 34 : 0;
        g.fillStyle = C[p.team % C.length]; g.strokeStyle = '#16233F'; g.lineWidth = 4;
        g.beginPath(); g.arc(px, y - up, 15, 0, 7); g.fill(); g.stroke();
        txt(g, p.name, px + 20, y - up, 18, '#16233F', 'left', 700);
      });
      // 결승
      var fx = x0 + (x1 - x0);
      g.strokeStyle = '#F06449'; g.lineWidth = 6; g.setLineDash([10, 10]);
      g.beginPath(); g.moveTo(fx, 100); g.lineTo(fx, Hh - 100); g.stroke(); g.setLineDash([]);
      var bx = W - 310;
      txt(g, '현재 순위', bx, 52, 26, '#16233F', 'left', 700);
      H.list().slice(0, 8).forEach(function (p, i) {
        var y = 92 + i * 46;
        g.fillStyle = i < 3 ? '#FFF3C9' : '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        rr(g, bx, y, 272, 40, 12); g.fill(); g.stroke();
        txt(g, (i + 1), bx + 22, y + 20, 20, '#6C7C99', 'center', 700);
        txt(g, (p.team + 1) + '조 ' + p.name, bx + 44, y + 20, 18, '#16233F', 'left');
        txt(g, p.sc + 'm', bx + 256, y + 20, 19, '#16233F', 'right', 700);
      });
    },
    result: function (H) {
      var rows = H.list().map(function (p) {
        return { name: p.name, team: p.team, score: Math.round(p.g.d * 10) / 10, label: Math.round(p.g.d * 10) / 10 + 'm', finT: p.finT || 99 };
      });
      rows.sort(function (a, b) { return (b.score - a.score) || (a.finT - b.finT); });
      return { mode: 'solo', rows: rows };
    }
  };

  /* =========================================================
     5. 수영
  ========================================================= */
  ENG.swim = {
    id: 'swim', name: '수영', emoji: '🏊', kind: 'solo', dur: 40, rankBy: 'desc',
    desc: '좌·우 스트로크를 번갈아! "숨!" 신호에 맞춰 호흡 버튼을 누르세요.',
    unit: 'm',
    init: function (H) { H.eng = { breathT: 4, open: false, win: 0 }; },
    input: function (H, p, m) {
      var g = p.g; g.d = g.d || 0; g.v = g.v || 0;
      if (m.a === 'stroke') {
        if (m.side === g.last) { g.v *= 0.7; g.wrong = 0.5; }
        else g.v = Math.min(10, g.v + 1.0);
        g.last = m.side;
      } else if (m.a === 'breath') {
        if (H.eng.open) { g.v = Math.min(11, g.v + 2.2); g.breathOk = (g.breathOk || 0) + 1; H.eng.open = false; }
        else { g.tired = 1.2; }
      }
    },
    bot: function (H, p, dt) {
      if (!p.bot) return;
      var g = p.g; g.d = g.d || 0; g.v = g.v || 0;
      g.bt = (g.bt || 0) - dt;
      if (g.bt <= 0) { g.bt = KP.rand(0.24, 0.4) / (p.skill || 1); this.input(H, p, { a: 'stroke', side: g.last === 'L' ? 'R' : 'L' }); }
      if (H.eng.open && Math.random() < 0.9 * dt * 6) this.input(H, p, { a: 'breath' });
      if (!H.eng.open && Math.random() < 0.002) this.input(H, p, { a: 'breath' });
    },
    tick: function (H, dt) {
      var e = H.eng;
      e.breathT -= dt;
      if (e.breathT <= 0 && !e.open) { e.open = true; e.win = 1.5; e.breathT = 5.2; }
      if (e.open) { e.win -= dt; if (e.win <= 0) e.open = false; }
      H.players.forEach(function (p) {
        var g = p.g; g.d = g.d || 0; g.v = g.v || 0;
        g.wrong = Math.max(0, (g.wrong || 0) - dt);
        g.tired = Math.max(0, (g.tired || 0) - dt);
        g.v = Math.max(0, g.v - (g.tired > 0 ? 7 : (g.wrong > 0 ? 6 : 1.1)) * dt);
        if (!g.fin) g.d = Math.min(50, g.d + g.v * dt * 0.5);
        p.sc = Math.round(g.d * 10) / 10;
        if (g.d >= 50 && !g.fin) { g.fin = true; p.finT = H.elapsed; }
      });
    },
    draw: function (H, g, W, Hh) {
      g.fillStyle = '#EAF7FF'; g.fillRect(0, 0, W, Hh);
      var e = H.eng;
      var lanes = 6, x0 = 50, x1 = W - 330, lh = (Hh - 180) / lanes;
      txt(g, '50m 수영 레인', x0, 48, 30, '#16233F', 'left', 700);
      for (var i = 0; i < lanes; i++) {
        var y = 90 + i * lh;
        g.fillStyle = i % 2 ? '#D6EEFF' : '#C6E7FF';
        g.fillRect(x0, y, x1 - x0, lh - 8);
        g.strokeStyle = 'rgba(22,35,63,.14)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x0, y + lh - 8); g.lineTo(x1, y + lh - 8); g.stroke();
      }
      var lead = H.list().slice(0, lanes);
      lead.forEach(function (p, i) {
        var y = 90 + i * lh + lh / 2 - 4;
        var px = x0 + (x1 - x0) * ((p.g.d || 0) / 50);
        g.fillStyle = C[p.team % C.length]; g.strokeStyle = '#16233F'; g.lineWidth = 4;
        g.beginPath(); g.ellipse(px, y, 22, 14, 0, 0, 7); g.fill(); g.stroke();
        txt(g, p.name, px, y - 26, 18, '#16233F', 'center', 700);
      });
      // 호흡 신호
      var bs = e.open ? '숨! 지금!' : Math.max(0, e.breathT).toFixed(1) + '초 뒤 호흡';
      g.fillStyle = e.open ? '#22C39A' : '#fff';
      g.strokeStyle = '#16233F'; g.lineWidth = 5;
      rr(g, W / 2 - 190, 20, 380, 68, 18); g.fill(); g.stroke();
      txt(g, e.open ? '💨 숨! 지금!' : '다음 호흡까지 ' + bs, W / 2, 54, 30, e.open ? '#fff' : '#16233F', 'center', 700);
      var bx = W - 310;
      txt(g, '현재 순위', bx, 48, 26, '#16233F', 'left', 700);
      H.list().slice(0, 8).forEach(function (p, i) {
        var y = 88 + i * 46;
        g.fillStyle = i < 3 ? '#FFF3C9' : '#fff'; g.strokeStyle = '#16233F'; g.lineWidth = 3;
        rr(g, bx, y, 272, 40, 12); g.fill(); g.stroke();
        txt(g, (i + 1), bx + 22, y + 20, 20, '#6C7C99', 'center', 700);
        txt(g, (p.team + 1) + '조 ' + p.name, bx + 44, y + 20, 18, '#16233F', 'left');
        txt(g, p.sc + 'm', bx + 256, y + 20, 19, '#16233F', 'right', 700);
      });
    },
    result: function (H) {
      var rows = H.list().map(function (p) {
        return { name: p.name, team: p.team, score: Math.round(p.g.d * 10) / 10, label: Math.round(p.g.d * 10) / 10 + 'm', finT: p.finT || 99 };
      });
      rows.sort(function (a, b) { return (b.score - a.score) || (a.finT - b.finT); });
      return { mode: 'solo', rows: rows };
    }
  };
})();
