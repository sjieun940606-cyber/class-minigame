/* 학급 미니게임 공통 코드: 콘텐츠(JSON) 검사·적용, 용어 바꾸기, 결과 저장.
   게임 화면(index.html)과 연습 페이지(practice.html)가 함께 씁니다. 직원은 이 파일을 고치지 않습니다. */
(function () {
  'use strict';
  var CFG = window.MG_CONFIG || {};
  var LSX = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  /* 받침에 맞는 조사: J('수학여행','은') → 수학여행은, J('진로 박람회','은') → 진로 박람회는 */
  var JP = { '은': ['은', '는'], '는': ['은', '는'], '이': ['이', '가'], '가': ['이', '가'], '을': ['을', '를'], '를': ['을', '를'], '과': ['과', '와'], '와': ['과', '와'], '의': ['의', '의'] };
  function J(w, p) {
    w = String(w || ''); var c = w.charCodeAt(w.length - 1);
    var has = c >= 0xAC00 && c <= 0xD7A3 ? ((c - 0xAC00) % 28) > 0 : false;
    var m = JP[p]; return m ? w + (has ? m[0] : m[1]) : w + p;
  }

  var FIND = { '1위': 0, '2위': 1, '꼴등': 3 };
  var LIMIT = { title: 22, event: 12, group: 8, sceneTitle: 10, story: 95, label: 13, detail: 20, rankName: 8, question: 40, choice: 10, say: 50, comment: 30, intro: 110 };

  /* 콘텐츠 검사: 틀린 곳을 한국어로 알려 줌 */
  function validate(p) {
    var E = [], W = [];
    var s = function (v) { return typeof v === 'string' && v.trim().length > 0; };
    var len = function (v, n, where) { if (s(v) && v.length > n) W.push(where + ' 글자가 ' + v.length + '자예요. ' + n + '자 이내를 권장해요(화면에서 잘릴 수 있음).'); };
    var emo = function (v, where) { if (!s(v)) E.push(where + '에 이모지가 없어요.'); else if (v.length > 8) E.push(where + ' 이모지는 1개만 넣어 주세요.'); };
    if (!p || typeof p !== 'object' || Array.isArray(p)) return { ok: false, errors: ['JSON 전체가 { } 로 감싼 하나의 묶음이어야 해요.'], warnings: [] };
    if (p.format !== 'classroom-minigame/1') E.push('"format" 값은 "classroom-minigame/1" 이어야 해요.');
    if (!s(p.id) || !/^[a-z0-9-]{3,40}$/.test(p.id)) E.push('"id"는 영어 소문자·숫자·하이픈(-)만, 3~40자로 써 주세요. 예: "career-middle"');
    ['title', 'event', 'group', 'topic', 'target', 'intro'].forEach(function (k) { if (!s(p[k])) E.push('"' + k + '" 칸이 비어 있어요.'); });
    len(p.title, LIMIT.title, '제목(title)'); len(p.event, LIMIT.event, '행사 이름(event)'); len(p.group, LIMIT.group, '우리 집단 이름(group)'); len(p.intro, LIMIT.intro, '시작 이야기(intro)');
    if (s(p.intro) && !/100%/.test(p.intro)) W.push('시작 이야기(intro)에 "준비도 100%" 목표를 넣으면 게임 흐름이 자연스러워요.');
    if (!p.guide || !s(p.guide.name)) E.push('"guide"에 진행 캐릭터 이름(name)이 없어요.'); else emo(p.guide.emoji, '진행 캐릭터(guide)');
    if (!Array.isArray(p.scenes) || p.scenes.length !== 5) E.push('"scenes"(장면)는 꼭 5개여야 해요. 지금 ' + (Array.isArray(p.scenes) ? p.scenes.length : 0) + '개예요.');
    else p.scenes.forEach(function (c, i) {
      var w = (i + 1) + '번째 장면';
      if (!c || typeof c !== 'object') { E.push(w + '이 비어 있어요.'); return; }
      ['time', 'title', 'story'].forEach(function (k) { if (!s(c[k])) E.push(w + '의 "' + k + '"가 비어 있어요.'); });
      len(c.title, LIMIT.sceneTitle, w + ' 제목'); len(c.story, LIMIT.story, w + ' 이야기(story)'); len(c.time, 6, w + ' 시간 표시(time)');
      ['A', 'B'].forEach(function (k) {
        var o = c[k], ww = w + '의 ' + k + ' 선택지';
        if (!o || typeof o !== 'object') { E.push(ww + '가 없어요.'); return; }
        emo(o.emoji, ww); if (!s(o.label)) E.push(ww + '의 "label"이 비어 있어요.'); if (!s(o.detail)) E.push(ww + '의 "detail"이 비어 있어요.');
        len(o.label, LIMIT.label, ww + ' 이름(label)'); len(o.detail, LIMIT.detail, ww + ' 설명(detail)');
      });
    });
    var ranks = p.ranks == null ? [] : p.ranks;
    if (!Array.isArray(ranks) || ranks.length > 3) E.push('"ranks"(순위 찾기)는 0~3개까지 넣을 수 있어요.');
    else {
      var used = {};
      ranks.forEach(function (r, i) {
        var w = (i + 1) + '번째 순위 찾기';
        if (!r || typeof r !== 'object') { E.push(w + '가 비어 있어요.'); return; }
        if (!(r.afterScene >= 1 && r.afterScene <= 5 && Math.floor(r.afterScene) === r.afterScene)) E.push(w + '의 "afterScene"은 1~5 사이 숫자예요(몇 번째 장면 뒤에 나올지).');
        else if (used[r.afterScene]) E.push(w + ': 같은 장면 뒤에 순위 찾기를 두 번 넣을 수 없어요.');
        used[r.afterScene] = 1;
        if (!(r.find in FIND)) E.push(w + '의 "find"는 "1위", "2위", "꼴등" 중 하나예요.');
        emo(r.emoji, w); ['name', 'question', 'say'].forEach(function (k) { if (!s(r[k])) E.push(w + '의 "' + k + '"가 비어 있어요.'); });
        len(r.name, LIMIT.rankName, w + ' 이름(name)'); len(r.question, LIMIT.question, w + ' 질문'); len(r.say, LIMIT.say, w + ' 마무리 말(say)');
        if (!Array.isArray(r.choices) || r.choices.length !== 4) E.push(w + '의 "choices"(보기)는 꼭 4개예요.');
        else r.choices.forEach(function (o, j) { var ww = w + ' 보기 ' + (j + 1); if (!o || !s(o.label)) E.push(ww + '의 "label"이 비어 있어요.'); else len(o.label, LIMIT.choice, ww); emo(o && o.emoji, ww); });
      });
    }
    if (p.comments != null) { if (!Array.isArray(p.comments)) E.push('"comments"는 문장 목록 [ ] 이어야 해요.'); else p.comments.forEach(function (t) { len(t, LIMIT.comment, '연습용 소감(comments)'); }); }
    var all = JSON.stringify(p);
    if (/[\u{1FA70}-\u{1FAFF}]/u.test(all)) W.push('🫣🫶🪜 같은 최신 이모지는 학교 PC(윈도우)에서 □로 보일 수 있어요. 더 흔한 이모지로 바꿔 주세요.');
    if (/\d{2,3}-\d{3,4}-\d{4}/.test(all)) E.push('전화번호처럼 보이는 내용이 있어요. 개인정보는 넣지 마세요.');
    return { ok: E.length === 0, errors: E, warnings: W };
  }

  var DEF_BOTS = ['생각보다 재밌었어요', '우리 취향 진짜 다양하네요', '예측 다 틀렸지만 즐거웠어요', '오늘 많이 웃었어요', '서로 조금 더 알게 된 시간', '다음에 또 해요'];

  var MGK = {
    J: J, validate: validate, LS: LSX, loaded: false, raw: null, sent: '',
    title: '학급 미니게임', org: '우리 반', host: { e: '🦉', n: '진행자' }, intro: '', bots: DEF_BOTS,
    sheet: CFG.sheetUrl || '',
    /* 콘텐츠를 게임 안의 데이터로 바꿔 넣기 (게임 코드의 EVT·CH_FUN·RKS_FUN·RUSH를 채움) */
    apply: function (p) {
      var v = validate(p); if (!v.ok) { MGK.errors = v.errors; return false; }
      MGK.raw = p; MGK.title = p.title; MGK.org = p.group; MGK.host = { e: p.guide.emoji, n: p.guide.name }; MGK.intro = p.intro;
      MGK.bots = (p.comments && p.comments.length) ? p.comments : DEF_BOTS;
      /* eslint-disable no-undef */
      EVT = p.event;
      var z = ['', [0, 0, 0]];
      var opt = function (o) { return { e: o.emoji, t: o.label, d: o.detail, ok: z, no: z }; };
      CH_FUN.splice.apply(CH_FUN, [0, CH_FUN.length].concat(p.scenes.map(function (c) { return { time: c.time, title: c.title, text: c.story, A: opt(c.A), B: opt(c.B) }; })));
      var rk = (p.ranks || []).slice().sort(function (a, b) { return a.afterScene - b.afterScene; }).map(function (r) {
        return { after: r.afterScene - 1, tg: FIND[r.find], b: r.emoji + ' ' + r.name + ' 순위 찾기', rt: J(p.group, '의') + ' ' + r.name + ' 순위', say: r.say, mine: '내가 고른 ' + r.name, q: r.question, c: r.choices.map(function (o) { return [o.emoji, o.label]; }) };
      });
      RKS_FUN.splice.apply(RKS_FUN, [0, RKS_FUN.length].concat(rk));
      var ms = p.missions || {};
      ['count', 'relay', 'stick'].forEach(function (k, i) { var m = ms[k]; if (m && m.title) RUSH[i].t = m.title; if (m && m.desc) RUSH[i].m = m.desc; });
      setMode('fun');
      /* eslint-enable no-undef */
      document.title = p.title; MGK.loaded = true; return true;
    },
    /* 화면 글자 중 원래 게임(직장용) 표현을 콘텐츠의 표현으로 바꿈 */
    tx: function (s) {
      return s.replace(/나의 조직 이해도/g, '나의 이해도')
        .replace(/우리 조직(이|가|은|는|을|를|의|과|와)?/g, function (m, j) { return j ? J(MGK.org, j) : MGK.org; })
        .replace(/완벽한 송년의 밤 대작전/g, MGK.title).replace(/사무실로 들어가기/g, '입장하기');
    },
    meta: LSX.get('mg1_meta') || { org: '', cls: '', who: '' },
    metaLine: function () {
      var m = MGK.meta, t = [m.org, m.cls, m.who].filter(Boolean).join(' · ');
      return '<button class="ghost mgmeta" data-a="info">🏫 ' + (t ? esc2(t) + ' <u>바꾸기</u>' : '수업 정보 넣기 <small>(학교·학급, 결과 저장용)</small>') + '</button>';
    },
    infoForm: function (done) {
      var m = MGK.meta, d = document.createElement('div'); d.className = 'mgform';
      d.innerHTML = '<form><h2>🏫 수업 정보</h2><p>결과 시트에 함께 저장돼요. 학생 이름은 넣지 않아요.</p>' +
        '<label>학교·기관<input name="org" maxlength="30" placeholder="예: 한빛중학교" value="' + esc2(m.org) + '"></label>' +
        '<label>학년·반·대상<input name="cls" maxlength="30" placeholder="예: 2학년 3반" value="' + esc2(m.cls) + '"></label>' +
        '<label>강사<input name="who" maxlength="20" placeholder="예: 김OO" value="' + esc2(m.who) + '"></label>' +
        '<div class="mgbtns"><button type="button" class="ghost" data-x="1">닫기</button><button class="cta">저장</button></div></form>';
      document.body.appendChild(d);
      var f = d.querySelector('form'); f.org.focus();
      d.querySelector('[data-x]').onclick = function () { d.remove(); };
      f.onsubmit = function (e) { e.preventDefault(); MGK.meta = { org: f.org.value.trim(), cls: f.cls.value.trim(), who: f.who.value.trim() }; LSX.set('mg1_meta', MGK.meta); d.remove(); done && done(); };
    },
    send: function (row) {
      LSX.set('mg1_last', row);
      if (!MGK.sheet) return false;
      try { fetch(MGK.sheet, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(row) }).catch(function () {}); } catch (e) {}
      return true;
    },
    download: function (row) {
      var keys = Object.keys(row.cols), q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      var csv = '﻿' + keys.map(q).join(',') + '\n' + keys.map(function (k) { return q(row.cols[k]); }).join(',') + '\n';
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = '미니게임 결과_' + (row.cols['수업 일시'] || '').replace(/[: ]/g, '-') + '.csv'; a.click();
    },
    /* 게임을 시작하기 전에 콘텐츠를 준비: 강사는 ?pack= 또는 저장본, 참가자는 강사가 보낸 콘텐츠를 기다림 */
    ready: function (role, Q) {
      if (role !== 'host') return Promise.resolve();
      var id = Q.get('pack'), saved = LSX.get('mg1_hostpack');
      var use = function (p) {
        if (saved && p && saved.id !== p.id) LSX.del('mg1_host');
        if (!MGK.apply(p)) { showErr(MGK.errors); return new Promise(function () {}); }
        LSX.set('mg1_hostpack', p); return Promise.resolve();
      };
      if (id === 'custom') { var c = LSX.get('mg1_custom'); if (c) return use(c); showErr(['연습 페이지에서 만든 콘텐츠가 이 브라우저에 없어요. 연습 페이지에서 다시 "강사 화면으로 열기"를 눌러 주세요.']); return new Promise(function () {}); }
      if (id) return fetch('packs/' + encodeURIComponent(id) + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(use, function () { showErr(['"' + id + '" 콘텐츠를 찾지 못했어요. 주소의 pack= 뒤 이름을 확인해 주세요.']); return new Promise(function () {}); });
      if (saved) return use(saved);
      return chooser();
    }
  };
  function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function showErr(list) {
    document.getElementById('app').innerHTML = '<div class="land"><div class="bigem">🧩</div><h1 class="disp" style="font-size:36px">콘텐츠를 열 수 없어요</h1><ul class="mgerr">' + list.map(function (t) { return '<li>' + esc2(t) + '</li>'; }).join('') + '</ul><a class="ghost" style="max-width:300px" href="practice.html">연습 페이지로 가기</a></div>';
  }
  function chooser() {
    return fetch('packs/index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return []; }).then(function (list) {
      var cu = LSX.get('mg1_custom');
      document.getElementById('app').innerHTML = '<div class="land mgpick"><div class="bigem">🎲</div><h1 class="disp" style="font-size:40px">오늘 쓸 콘텐츠를 고르세요</h1><div class="mglist">' +
        list.map(function (x) { return '<a href="?host=1&pack=' + encodeURIComponent(x.id) + '"><b>' + esc2(x.title) + '</b><small>' + esc2(x.topic + ' · ' + x.target) + '</small></a>'; }).join('') +
        (cu ? '<a href="?host=1&pack=custom"><b>✏️ ' + esc2(cu.title) + '</b><small>연습 페이지에서 만든 콘텐츠</small></a>' : '') +
        '</div><a class="ghost" style="max-width:300px;margin-top:18px" href="practice.html">새 콘텐츠 연습하기</a></div>';
      return new Promise(function () {});
    });
  }
  /* 원래 게임 문구(직장·송년회)를 화면에 나오기 직전에 바꿈 */
  function fix(n) {
    if (n.nodeType === 3) { var pa = n.parentNode; if (pa && /^(SCRIPT|STYLE|TEXTAREA)$/.test(pa.nodeName)) return; var s = n.nodeValue; if (/조직|송년의 밤 대작전|사무실로/.test(s)) { var t = MGK.tx(s); if (t !== s) n.nodeValue = t; } return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    var w = document.createTreeWalker(n, 4), x; while ((x = w.nextNode())) fix(x);
  }
  new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); }); })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  window.MGK = MGK;
})();
