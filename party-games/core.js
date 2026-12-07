/* 팀 협업 미니게임 아레나 — 공통 코어 (유틸·사운드·실시간 연결·QR) */
(function () {
  'use strict';
  var KP = window.KP = window.KP || {};

  KP.$ = function (s, r) { return (r || document).querySelector(s); };
  KP.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  KP.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  KP.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  KP.rand = function (a, b) { return a + Math.random() * (b - a); };
  KP.rint = function (a, b) { return Math.floor(KP.rand(a, b + 1)); };
  KP.fmt1 = function (v) { return (Math.round(v * 10) / 10).toFixed(1); };
  KP.fmt2 = function (v) { return (Math.round(v * 100) / 100).toFixed(2); };
  KP.pad2 = function (v) { return v < 10 ? '0' + v : '' + v; };
  KP.vibrate = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
  KP.code4 = function () {
    var L = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 4; i++) s += L[Math.floor(Math.random() * L.length)];
    return s;
  };
  KP.uid = function () { return Math.random().toString(36).slice(2, 8); };

  KP.TEAM_COLORS = ['#2F6FE4', '#F06449', '#22C39A', '#8B5CF6', '#F5A524', '#E0489B',
    '#0EA5C4', '#C2410C', '#7C3AED', '#0F766E', '#B91C1C', '#4D7C0F',
    '#1D4ED8', '#DB2777', '#CA8A04'];
  KP.FACES = ['🐯', '🐰', '🐻', '🦊', '🐼', '🐨', '🦁', '🐹', '🐶', '🐱', '🐷', '🐸', '🐵', '🐔', '🦄'];
  KP.teamName = function (i) { return (i + 1) + '조'; };
  KP.teamColor = function (i) { return KP.TEAM_COLORS[i % KP.TEAM_COLORS.length]; };
  KP.teamFace = function (i) { return KP.FACES[i % KP.FACES.length]; };

  /* ---------------- 사운드 ---------------- */
  var AC = null, muted = false, vol = 0.55;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
    return AC;
  }
  function tone(f, dur, type, g, slide) {
    var c = ac(); if (!c || muted) return;
    var o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    if (slide) { o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), c.currentTime + dur); }
    gn.gain.value = 0.0001;
    gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, (g == null ? 0.22 : g) * vol), c.currentTime + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(gn); gn.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur + 0.03);
  }
  KP.SND = {
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    setVol: function (v) { vol = KP.clamp(v, 0, 1); },
    vol: function () { return vol; },
    unlock: function () { ac(); },
    tap: function () { tone(660, 0.05, 'triangle', 0.12, 520); },
    ok: function () { tone(880, 0.09, 'triangle', 0.16); setTimeout(function () { tone(1180, 0.1, 'triangle', 0.14); }, 70); },
    bad: function () { tone(210, 0.18, 'sawtooth', 0.14, 120); },
    tick: function () { tone(520, 0.06, 'square', 0.08); },
    count: function (n) { tone(n > 0 ? 700 : 1000, n > 0 ? 0.12 : 0.35, 'square', 0.16); },
    fanfare: function () {
      var seq = [523, 659, 784, 1047], t = 0;
      seq.forEach(function (f, i) { setTimeout(function () { tone(f, 0.22, 'triangle', 0.18); }, t); t += 130; });
      setTimeout(function () { tone(1319, 0.45, 'triangle', 0.16); }, t);
    },
    pop: function () { tone(420, 0.08, 'sine', 0.18, 900); },
    whoosh: function () { tone(300, 0.16, 'sine', 0.1, 900); }
  };

  /* ---------------- 실시간 연결 (MQTT over WSS) ---------------- */
  var MQTT_CDN = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';
  var MQTT_CDN2 = 'https://unpkg.com/mqtt@5.17.0/dist/mqtt.min.js';
  var QR_CDN = 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
  var QR_CDN2 = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
  var BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var BASE = 'kpri-team-arena-v1';

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('load fail ' + src)); };
      document.head.appendChild(s);
    });
  }
  var mqttP = null;
  function ensureMqtt() {
    if (window.mqtt) return Promise.resolve();
    if (!mqttP) mqttP = loadScript(MQTT_CDN).catch(function () { return loadScript(MQTT_CDN2); });
    return mqttP;
  }
  var qrP = null;
  KP.buildQR = function (el, text) {
    if (!window.QRCode) {
      if (!qrP) qrP = loadScript(QR_CDN).catch(function () { return loadScript(QR_CDN2); });
      qrP.then(function () { KP.buildQR(el, text); }).catch(function () {
        el.innerHTML = '<div style="font-size:11px;color:#7C8AA6;text-align:center;padding:6px">QR 준비 중</div>';
      });
      return;
    }
    el.innerHTML = '';
    try {
      new window.QRCode(el, {
        text: text, width: 256, height: 256,
        colorDark: '#16233F', colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } catch (e) {}
  };

  function tryBroker(url, onStatus) {
    return new Promise(function (resolve, reject) {
      var settled = false, client;
      try {
        client = window.mqtt.connect(url, {
          clientId: 'kpa_' + Math.random().toString(16).slice(2, 11),
          clean: true, connectTimeout: 8000, reconnectPeriod: 2500, keepalive: 30
        });
      } catch (e) { reject(e); return; }
      var t = setTimeout(function () {
        if (settled) return; settled = true;
        try { client.end(true); } catch (e) {}
        reject(new Error('timeout'));
      }, 9500);
      client.on('connect', function () {
        if (settled) return; settled = true; clearTimeout(t); resolve(client);
      });
      client.on('error', function (err) {
        if (settled) return; settled = true; clearTimeout(t);
        try { client.end(true); } catch (e) {}
        reject(err || new Error('err'));
      });
    });
  }

  function Net(role, code, pid) {
    this.role = role; this.code = code; this.pid = pid || '';
    this.client = null; this.status = 'idle'; this.handlers = [];
    this.upTopic = BASE + '/' + code + '/up';
    this.dnTopic = BASE + '/' + code + '/dn';
    this.myTopic = BASE + '/' + code + '/j/' + (pid || '');
    this.subs = [];
    this.started = 0;
  }
  Net.prototype.on = function (fn) { this.handlers.push(fn); };
  Net.prototype.emit = function (m) { this.handlers.forEach(function (f) { try { f(m); } catch (e) {} }); };
  Net.prototype.setStatus = function (s) { this.status = s; KP.emitStatus && KP.emitStatus(s); };
  Net.prototype.open = function () {
    var self = this;
    return ensureMqtt().then(function () {
      var chain = Promise.reject(new Error('start'));
      BROKERS.forEach(function (u) {
        chain = chain.catch(function () {
          self.setStatus('connecting');
          return tryBroker(u);
        });
      });
      return chain;
    }).then(function (client) {
      self.client = client;
      self.started = Date.now();
      self.setStatus('online');
      client.on('message', function (topic, payload) {
        var obj;
        try { obj = JSON.parse(payload.toString()); } catch (e) { return; }
        if (obj && obj.t) self.emit(obj);
      });
      client.on('connect', function () {
        self.setStatus('online');
        self.subs.forEach(function (t) { client.subscribe(t, { qos: 0 }); });
      });
      client.on('reconnect', function () { self.setStatus('retry'); });
      client.on('offline', function () { self.setStatus('retry'); });
      client.on('close', function () { self.setStatus('retry'); });
      client.on('error', function () { self.setStatus('retry'); });
      return client;
    });
  };
  Net.prototype.sub = function (topic) {
    this.subs.push(topic);
    if (!this.client) return;
    this.client.subscribe(topic, { qos: 0 });
  };
  Net.prototype.pub = function (topic, obj) {
    if (!this.client) return false;
    try { this.client.publish(topic, JSON.stringify(obj), { qos: 0 }); return true; } catch (e) { return false; }
  };
  Net.prototype.send = function (obj) {
    return this.pub(this.role === 'host' ? this.dnTopic : this.upTopic, obj);
  };
  KP.Net = Net;
  KP.BASE = BASE;

  KP.statusLabel = function (s) {
    return s === 'online' ? '🟢 실시간 연결됨' : (s === 'retry' ? '🟡 재연결 중' : (s === 'connecting' ? '🟡 연결 중' : '⚪ 대기'));
  };
  KP.storage = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  KP.fs = function (el, on) { if (!el) return; if (on) el.classList.add('on'); else el.classList.remove('on'); };
})();
