// ===== 起動画面 11〜30：宇宙のデザイン【R8.12.20 追加】 =====
// index.html の WI_DESIGNS（1〜10）のうしろに20種類を足す。部品（wiRx・wiGlow・wiLine など）は index.html 側にある。
// 1つのデザイン＝ init（点の持ち物を決める）→ frame（毎コマの準備）→ pos（点の場所）→ col（点の色・明るさ・大きさ）→ under／over（点のうしろ／手前の絵と、進み具合の表示）
// 確かめるときは、アドレスの最後に ?intro=11〜30 を付ける。
//  11 土星        12 パルサー     13 ワームホール  14 超新星      15 ダイソン球
//  16 彗星        17 魚の星座     18 宇宙ステーション  19 軌道エレベーター  20 連星
//  21 太陽フレア  22 オーロラ     23 四次元キューブ  24 ロケット    25 月の満ち欠け
//  26 重力波      27 エイ型宇宙船  28 宇宙都市      29 惑星直列    30 ビッグバン
(function(){
if (typeof WI_DESIGNS === 'undefined') return;
var T = WI_TAU, PI = Math.PI, sin = Math.sin, cos = Math.cos;

// 立体の点を画面の場所に直す（index.html の点の描き方と同じ遠近）
function P(v, G){ var f = 1/(1 - v[2]*0.28); return [G.ox + v[0]*G.R*f, G.oy - v[1]*G.R*f, f]; }
function path(G, pts, rgb, a, w, glow, close){
  if (a <= 0.004 || pts.length < 2) return;
  var cx = G.cx; cx.save(); if (glow) { cx.shadowColor = 'rgba(' + rgb + ',.9)'; cx.shadowBlur = glow*G.dpr; }
  cx.strokeStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; cx.lineWidth = w*G.dpr; cx.lineJoin = 'round'; cx.beginPath();
  for (var i = 0; i < pts.length; i++) { if (i) cx.lineTo(pts[i][0], pts[i][1]); else cx.moveTo(pts[i][0], pts[i][1]); }
  if (close) cx.closePath(); cx.stroke(); cx.restore();
}
function sample(n, fn){ var o = []; for (var i = 0; i <= n; i++) o.push(fn(i/n)); return o; }
function dot(G, x, y, r, rgb, a){ if (a <= 0) return; var cx = G.cx; cx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; cx.beginPath(); cx.arc(x, y, r*G.dpr, 0, T); cx.fill(); }
function ball(G, x, y, r, rgb, a){ wiGlow(G.cx, x, y, r*G.dpr, rgb, a); wiGlow(G.cx, x, y, r*0.35*G.dpr, '255,255,255', a); }
// 計器の文字。せまい画面では出さない
function say(G, x, y, al, rgb, lines){ if (G.small) return; if (al === 'left') { var lg = 0; lines.forEach(function(t){ lg = Math.max(lg, t.length); }); x = Math.min(x, (G.W - G.ox - (lg*9 + 10)*G.dpr)/G.R); } for (var i = 0; i < lines.length; i++) wiText(G, lines[i], G.ox + x*G.R, G.oy - y*G.R + i*18*G.dpr, al, rgb, (i ? 0.75 : 0.95)*G.ha, i ? 11 : 13); }
// 画面の下に出す計器の場所。横長の画面では左の「%」と右のSKIPの間におさめる
function bar(G, up){ if (G.W < G.H) return {x:G.ox - G.R*1.42, w:G.R*2.84, y:G.oy + G.R*1.4}; var d = G.dpr, m = Math.min(64*d, G.W*0.05), a = m + 310*d, b = G.W - m - 125*d, w = Math.min(b - a, G.R*3.2), c = Math.max(a + w/2, Math.min(b - w/2, G.ox)); return {x:c - w/2, w:w, y:G.H - Math.min(56*d, G.H*0.05) - (up || 14)*d}; }
function pc(G){ return Math.round(G.pct*100) + '%'; }
function onSphere(p){ var y = 1 - 2*p.r2, r = Math.sqrt(Math.max(0, 1 - y*y)), a = p.r3*T; return [cos(a)*r, y, sin(a)*r]; }
function gv(){ var d = [wiGauss(), wiGauss(), wiGauss()], l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0]/l, d[1]/l, d[2]/l]; }
function C(c, a, s){ return [c[0], c[1], c[2], a, s]; }
var OFF = [0,0,0,0,0];

// ---------- 11 土星（傾いた輪がまわる。輪のすき間・星の影まで） ----------
function saturn(){
  var B = 0.56;
  function tilt(v){ return wiRz(wiRx(v, 0.36), 0.36); }
  return {name:'土星', acc:'255,214,150', neb:['255,180,100','110,120,255'], scale:1.12,
    init:function(p){
      if (p.r1 < 0.36) { p.k = 0; p.v = onSphere(p); p.v[2] = Math.abs(p.v[2]); }
      else { p.k = 1; var q = p.r2; p.rr = q < 0.55 ? 0.76 + q/0.55*0.30 : 1.13 + (q - 0.55)/0.45*0.24; p.a0 = p.r3*T; }
    },
    pos:function(p, G){ if (!p.k) return wiRz([p.v[0]*B, p.v[1]*B*0.95, p.v[2]*B], 0.36); var a = p.a0 + G.e*0.0008/Math.pow(p.rr, 1.5); return tilt([cos(a)*p.rr, 0, sin(a)*p.rr]); },
    col:function(p, v){
      if (!p.k) { if (v[2] < -0.05) return OFF; var li = wiCl((-v[0]*0.75 + v[1]*0.35 + v[2]*0.6)/B), by = p.v[1] + 0.36*p.v[2], b = 0.5 + 0.5*sin(by*19 + 1.2*sin(by*7)), c = wiMix([190,110,60], [255,236,196], b); return C(c, 0.05 + 0.95*li*(0.55 + 0.45*b), 2.3); }
      if (v[2] < 0 && v[0]*v[0] + v[1]*v[1] < B*B*0.95) return OFF;          // 星のうしろは見えない
      var sh = v[2] < 0 && v[0] > 0.25 && v[1] > -0.05 && v[1] < 0.5 && v[0] < 0.85 ? 0.25 : 1;   // 輪に落ちる星の影
      var g = 0.55 + 0.45*sin(p.rr*70); return C(wiMix([190,150,120], [255,236,205], g), (0.4 + 0.6*g)*sh, 1.5);
    },
    under:function(G){ wiGlow(G.cx, G.ox - G.R*0.2, G.oy - G.R*0.1, G.R*1.1, '255,180,100', 0.16*G.gAll*G.hud); },
    over:function(G){
      var ring = function(r, f){ return sample(Math.max(2, Math.round(140*f)), function(t){ var a = t*f*T - PI/2; return P(tilt([cos(a)*r, 0, sin(a)*r]), G); }); };
      path(G, ring(1.5, 1), '255,214,150', 0.16*G.ha, 1); var lit = ring(1.5, Math.max(0.01, G.pct)); path(G, lit, '255,214,150', 0.95*G.ha, 2.2, 10); var h = lit[lit.length - 1]; ball(G, h[0], h[1], 12, '255,225,170', G.ha);
      for (var m = 0; m < 3; m++) { var a = G.e*0.0007*(1 - m*0.25) + m*2.2, q = P(tilt([cos(a)*(1.62 + m*0.1), 0, sin(a)*(1.62 + m*0.1)]), G); dot(G, q[0], q[1], 2.6 - m*0.5, '235,235,255', 0.9*G.ha); }
      say(G, 1.75, 1.0, 'left', '255,220,165', ['SATURN VI', 'RING ORBIT ' + pc(G)]);
    }
  };
}

// ---------- 12 パルサー（高速でまわる星から2本の光の柱。下に電波の波形） ----------
function pulsar(){
  function rot(v, G){ return wiRx(wiRy(wiRz(v, 0.62), G.sp), 0.22); }
  return {name:'パルサー', acc:'120,220,255', neb:['60,120,255','190,80,255'], scale:1.05,
    init:function(p){
      if (p.r1 < 0.12) { p.k = 0; p.v = onSphere(p).map(function(x){ return x*0.17; }); }
      else if (p.r1 < 0.46) { p.k = 1; p.s = p.r2 < 0.5 ? 1 : -1; p.g = [wiGauss()*0.055, wiGauss()*0.055]; }
      else { p.k = 2; p.L = [0.62, 0.95, 1.32][Math.floor(p.r2*3)]; p.ph = Math.floor(p.r3*10)/10*T; }
    },
    frame:function(G){ G.sp = G.e*0.0042; var b = rot([0,1,0], G); G.fl = Math.pow(Math.abs(b[2]), 6); G.b = b; },
    pos:function(p, G){
      if (!p.k) return rot(p.v, G);
      if (p.k === 1) { var t = (p.r4 + G.e*0.0012) % 1; p.t = t; var d = 0.15 + t*1.65, w = 0.3 + t*1.5; return rot([p.g[0]*w, p.s*d, p.g[1]*w], G); }
      var th = 0.16 + ((p.r4 + G.e*0.00012) % 1)*(PI - 0.32), r = p.L*sin(th)*sin(th); p.th = th; return rot([cos(p.ph)*r*sin(th), r*cos(th), sin(p.ph)*r*sin(th)], G);
    },
    col:function(p, v){
      var zn = wiCl((v[2] + 1)/2);
      if (!p.k) return C([235,248,255], 0.9, 1.3);
      if (p.k === 1) return C(wiMix([255,255,255], [80,170,255], p.t), 0.95*(1 - p.t*0.75), 1.7 - p.t*0.6);
      return C(p.L > 1 ? [150,90,255] : [100,150,255], 0.25 + 0.6*zn, 1.1);
    },
    under:function(G){ var a = G.gAll*G.hud; wiGlow(G.cx, G.ox, G.oy, G.R*(0.5 + G.fl*1.6), '140,200,255', (0.45 + 0.5*G.fl)*a); wiGlow(G.cx, G.ox, G.oy, G.R*0.2, '255,255,255', 0.9*a); },
    over:function(G){
      // 電波の波形：左から描き進む
      var bb = bar(G), y0 = bb.y, x0 = bb.x, w = bb.w, pts = sample(220, function(t){ var u = (t*7) % 1, d = u - 0.5, y = Math.exp(-d*d*260) - 0.35*Math.exp(-(d - 0.12)*(d - 0.12)*300) + 0.03*sin(t*190); return [x0 + t*w, y0 - y*G.R*0.3]; });
      wiLine(G.cx, x0, y0, x0 + w, y0, '120,180,255', 0.2*G.ha, G.dpr);
      var n = Math.max(2, Math.round(220*G.pct)); path(G, pts.slice(0, n), '130,225,255', 0.95*G.ha, 1.8, 9); ball(G, pts[n - 1][0], pts[n - 1][1], 10, '150,230,255', G.ha);
      say(G, 1.5, 1.15, 'left', '150,225,255', ['PULSAR  J0626', 'PERIOD 1.496 s', 'SIGNAL ' + pc(G)]);
    }
  };
}

// ---------- 13 ワームホール（2つの宇宙をつなぐ光の抜け道） ----------
function wormhole(){
  function rad(y){ return 0.17 + 1.25*Math.pow(Math.abs(y), 2.1); }
  function v3(y, a){ var r = rad(y); return wiRz(wiRx([cos(a)*r, y*0.98, sin(a)*r], 0.5), 0.22); }
  return {name:'ワームホール', acc:'190,130,255', neb:['60,200,255','255,90,160'], scale:0.98,
    init:function(p){ p.k = p.r1 < 0.34 ? 0 : p.r1 < 0.62 ? 1 : 2; p.a0 = p.r2*T; p.ln = Math.floor(p.r2*18)/18*T; p.lv = (Math.floor(p.r3*17)/8 - 1); },
    pos:function(p, G){
      var y, a;
      if (p.k === 0) { y = p.lv; a = p.a0 + G.e*0.0003; } else if (p.k === 1) { y = 1 - 2*p.r3; a = p.ln + y*1.3 + G.e*0.0003; }
      else { var t = (p.r3 + G.e*0.00036*(0.7 + p.r4*0.6)) % 1; y = 1 - 2*t; a = p.a0 + G.e*0.0006 + 1.6/(Math.abs(y) + 0.28); }
      p.y = y; return v3(y, a);
    },
    col:function(p, v){
      var t = (1 - p.y)/2, c = t < 0.5 ? wiMix([70,220,255], [230,210,255], t*2) : wiMix([230,210,255], [255,90,150], t*2 - 1), near = 1 - Math.min(1, Math.abs(p.y)*1.1), zn = wiCl((v[2] + 1.3)/2.6);
      return C(c, (p.k === 2 ? 0.45 : 0.16) + 0.3*zn + 0.35*near, p.k === 2 ? 1.25 : 0.8);
    },
    under:function(G){ wiGlow(G.cx, G.ox, G.oy, G.R*0.55, '225,200,255', 0.7*G.gAll*G.hud); },
    over:function(G){
      // 進み具合：光の輪が上の宇宙から下の宇宙へ通り抜ける
      var y = 1 - 2*G.pct; for (var k = 0; k < 4; k++) { var yy = Math.min(1, y + k*0.1); path(G, sample(60, function(t){ return P(v3(yy, t*T), G); }), G.pct < 0.5 ? '130,235,255' : '255,140,190', (0.95 - k*0.27)*G.ha, 2.4 - k*0.5, k ? 0 : 12); }
      say(G, 1.7, 1.0, 'left', '130,230,255', ['SPACE A', 'ENTRY POINT']); say(G, 1.7, -0.95, 'left', '255,150,190', ['SPACE B', 'TRANSIT ' + pc(G)]);
    }
  };
}

// ---------- 14 超新星（星がつぶれ、はじけて、光の殻が広がる） ----------
function supernova(){
  return {name:'超新星', acc:'255,150,110', neb:['255,110,70','60,150,255'], scale:1.05,
    init:function(p){ var bs = 9; for (var i = 0; i < 5; i++) { var g = gv(), z = Math.abs(sin(g[0]*6 + 1.3*sin(g[1]*5)) + sin(g[1]*7 + 1.2*sin(g[2]*4)) + 0.6*sin(g[2]*9 + g[0]*5)); if (z < bs) { bs = z; p.v = g; } } var v = p.v; p.f = 1 + 0.17*sin(v[0]*7 + 1)*sin(v[1]*8)*sin(v[2]*7 + 2) + 0.10*sin(v[0]*17 + v[1]*13); p.in = p.r1 < 0.3; p.q = p.in ? 0.25 + p.r2*0.6 : 0.93 + p.r2*0.14; },
    frame:function(G){ var e = G.e; G.rr = e < 1500 ? 0.5 : e < 1900 ? 0.5 - 0.44*wiInout((e - 1500)/400) : 0.06 + 1.24*wiEase((e - 1900)/1700); G.bl = e > 1900 ? Math.exp(-(e - 1900)/330) : 0; G.ex = wiCl((e - 1900)/900); G.ry = e*0.0003; },
    pos:function(p, G){ var k = G.rr*(1 + (p.q*p.f - 1)*G.ex); return wiRx(wiRy([p.v[0]*k, p.v[1]*k, p.v[2]*k], G.ry), 0.3); },
    col:function(p, v, G){
      var fi = wiCl(0.5 + (p.f - 1)*3.4), c = G.ex < 0.02 ? wiMix([255,120,60], [255,220,150], p.r3) : wiMix([255,245,225], p.in ? wiMix([90,170,255], [190,130,255], p.r3) : (p.v[1] + 0.5*p.v[0] > 0.1 ? wiMix([255,80,70], [255,200,110], fi) : wiMix([60,200,220], [150,235,255], fi)), G.ex);
      return C(c, p.in ? 0.5 : 0.4 + 0.6*fi, 1.1 + 0.7*fi);
    },
    under:function(G){ var a = G.gAll*G.hud; wiGlow(G.cx, G.ox, G.oy, G.R*(0.5 + G.rr*0.6), '255,130,90', (0.4 - 0.2*G.ex)*a); if (G.bl > 0.01) { wiGlow(G.cx, G.ox, G.oy, G.R*2.6, '255,240,220', G.bl*a); wiLine(G.cx, G.ox - G.R*2.3*G.bl, G.oy, G.ox + G.R*2.3*G.bl, G.oy, '255,250,240', G.bl*a, 3*G.dpr); } if (G.ex > 0) wiGlow(G.cx, G.ox, G.oy, G.R*0.12, '220,240,255', a); },
    over:function(G){
      // 進み具合：爆風の光のとげが時計まわりに伸びる
      for (var i = 0; i < 90; i++) { var a = -PI/2 + i/90*T, on = i/90 < G.pct, l = on ? 0.07 + 0.10*Math.abs(sin(i*2.7)) : 0.025, r = 1.52; wiLine(G.cx, G.ox + cos(a)*r*G.R, G.oy + sin(a)*r*G.R, G.ox + cos(a)*(r + l)*G.R, G.oy + sin(a)*(r + l)*G.R, on ? '255,170,120' : '160,150,190', (on ? 0.95 : 0.25)*G.ha, 1.6*G.dpr); }
      if (G.ex > 0 && G.ex < 1) wiArc(G.cx, G.ox, G.oy, G.R*1.5*G.ex, 0, T, '190,225,255', 0.6*(1 - G.ex)*G.ha, 2*G.dpr);
      say(G, 1.8, 0.95, 'left', '255,190,150', [G.e < 1500 ? 'CORE STABLE' : G.e < 1900 ? 'CORE COLLAPSE' : 'SUPERNOVA', 'SHOCKWAVE ' + pc(G)]);
    }
  };
}

// ---------- 15 ダイソン球（六角形のパネルが飛んできて、星をつつむ） ----------
function dyson(){
  var M = 74, PN = [];
  for (var i = 0; i < M; i++) { var y = 1 - 2*(i + 0.5)/M, r = Math.sqrt(1 - y*y), a = i*PI*(3 - Math.sqrt(5)), n = [cos(a)*r, y, sin(a)*r], l = Math.hypot(n[2], n[0]) || 1, u = [n[2]/l, 0, -n[0]/l], w = [n[1]*u[2] - n[2]*u[1], n[2]*u[0] - n[0]*u[2], n[0]*u[1] - n[1]*u[0]]; PN.push({n:n, u:u, w:w, o:(i*29) % M}); }
  return {name:'ダイソン球', acc:'255,205,90', neb:['255,180,60','60,150,220'], scale:1.12,
    init:function(p){
      if (p.r1 < 0.13) { p.k = 0; var v = gv(), q = 0.3*Math.cbrt(p.r2); p.v = [v[0]*q, v[1]*q, v[2]*q]; return; }
      p.k = 1; p.b = PN[Math.floor(p.r2*M)]; var s = Math.floor(p.r3*6), t = p.r3*6 - s, a0 = s*PI/3, a1 = a0 + PI/3, x = cos(a0) + (cos(a1) - cos(a0))*t, y = sin(a0) + (sin(a1) - sin(a0))*t; p.ed = p.r4 < 0.72; var f = p.ed ? 0.195 : 0.195*Math.sqrt((p.r4 - 0.72)/0.28)*0.9; p.x = x*f; p.y = y*f;
    },
    frame:function(G){ G.ry = G.e*0.00042; },
    pos:function(p, G){
      if (!p.k) return wiRy(p.v, G.ry*3);
      var b = p.b, d = 1 + 1.6*(1 - wiEase((G.e - 900 - b.o/M*1500)/700)), v = [b.n[0]*d + b.u[0]*p.x + b.w[0]*p.y, b.n[1]*d + b.u[1]*p.x + b.w[1]*p.y, b.n[2]*d + b.u[2]*p.x + b.w[2]*p.y]; return wiRx(wiRy(v, G.ry), 0.35);
    },
    col:function(p, v, G){
      if (!p.k) return C([255,225,140], 0.85, 1.3); var zn = wiCl((v[2] + 1)/2), on = p.b.o/M < G.pct;
      return C(on ? [255,205,90] : [80,130,180], (p.ed ? 0.2 + 0.75*zn : 0.08 + 0.32*zn)*(on ? 1 : 0.6), p.ed ? 1.1 : 0.9);
    },
    under:function(G){ var a = G.gAll*G.hud, q = 0.9 + 0.1*sin(G.e*0.006); wiGlow(G.cx, G.ox, G.oy, G.R*1.1*q, '255,180,60', 0.55*a); wiGlow(G.cx, G.ox, G.oy, G.R*0.35, '255,245,210', 0.9*a); },
    over:function(G){ var n = Math.min(M, Math.round(G.pct*M)); for (var i = 0; i < M; i++) { var a = -PI/2 + i/M*T; dot(G, G.ox + cos(a)*G.R*1.5, G.oy + sin(a)*G.R*1.5, i < n ? 2.4 : 1.2, i < n ? '255,210,110' : '130,150,190', (i < n ? 1 : 0.4)*G.ha); } say(G, 1.7, 0.95, 'left', '255,215,130', ['DYSON SPHERE', 'PANEL ' + n + ' / ' + M, 'OUTPUT ' + pc(G)]); }
  };
}

// ---------- 16 彗星（青い尾と金色の尾を引いて進む） ----------
function comet(){
  function way(t){ return [-1.6 + t*1.05, -1.0 + t*0.42 + 0.14*sin(t*2.2)]; }
  return {name:'彗星', acc:'150,230,255', neb:['70,160,255','255,190,110'], flat:true, scale:1.05,
    init:function(p){ p.k = p.r1 < 0.16 ? 0 : p.r1 < 0.52 ? 1 : 2; p.g = wiGauss(); p.g2 = wiGauss(); },
    frame:function(G){ G.h = way(wiInout(G.e/3600)); },
    pos:function(p, G){
      var h = G.h; if (!p.k) return [h[0] + p.g*0.07, h[1] + p.g2*0.07, 0];
      var t = (p.r2 + G.e*(p.k === 1 ? 0.0009 : 0.00042)*(0.6 + p.r3*0.6)) % 1, dx = 0.83, dy = 0.557; p.t = t;
      if (p.k === 1) { var w = p.g*(0.02 + 0.07*t) + 0.02*sin(t*14 - G.e*0.006); return [h[0] + dx*t*2.5 - dy*w, h[1] + dy*t*2.5 + dx*w, 0]; }
      var w2 = -0.62*t*t + p.g*(0.035 + 0.15*t); return [h[0] + dx*t*2.05 - dy*w2, h[1] + dy*t*2.05 + dx*w2, 0];
    },
    col:function(p){ if (!p.k) return C([235,250,255], 0.75, 1.4); var t = p.t; return p.k === 1 ? C(wiMix([200,240,255], [60,120,255], t), 0.85*(1 - t), 1.25) : C(wiMix([255,250,230], [255,170,90], t), 0.75*(1 - t)*(1 - t*0.3), 1.2 + p.r4*0.7); },
    under:function(G){ var a = G.gAll*G.hud, x = G.ox + G.h[0]*G.R, y = G.oy - G.h[1]*G.R; wiGlow(G.cx, x, y, G.R*0.75, '120,210,255', 0.6*a); wiGlow(G.cx, x, y, G.R*0.2, '255,255,255', a); },
    over:function(G){
      // 進み具合：太陽のまわりの大きな軌道を彗星が進む
      var bb = bar(G), f = function(t){ return [bb.x + bb.w*t, bb.y + (0.14 - 0.3*sin(t*PI))*G.R]; }, n = Math.max(2, Math.round(80*G.pct)), al = sample(80, f);
      path(G, al, '150,200,255', 0.2*G.ha, 1); path(G, al.slice(0, n + 1), '150,230,255', 0.95*G.ha, 2, 9); for (var i = 0; i <= 8; i++) { var q = f(i/8); dot(G, q[0], q[1], 2, i/8 <= G.pct ? '200,240,255' : '130,150,190', 0.9*G.ha); } var h = f(G.pct); ball(G, h[0], h[1], 14, '170,235,255', G.ha);
      say(G, -1.75, 1.15, 'left', '170,230,255', ['COMET  C/1907 S1', 'VELOCITY ' + (42 + G.pct*28).toFixed(1) + ' km/s']);
    }
  };
}

// ---------- 17 魚の星座（星と星が線でつながり、1匹の魚になる） ----------
function fishStars(){
  var S = [[-1.3,0.02],[-1.02,0.3],[-0.58,0.5],[0,0.54],[0.5,0.36],[0.88,0.12],[1.36,0.52],[1.12,0],[1.36,-0.52],[0.88,-0.12],[0.5,-0.34],[0,-0.5],[-0.58,-0.46],[-1.02,-0.27],[-0.22,0.54],[0.04,0.92],[0.36,0.44],[-0.64,0.36],[-0.5,0],[-0.64,-0.34],[-0.1,-0.5],[0.12,-0.82],[0.28,-0.42],[-0.95,0.12],[0.1,0.1],[0.5,0.02]];
  var E = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,10],[10,11],[11,12],[12,13],[13,0],[14,15],[15,16],[17,18],[18,19],[20,21],[21,22],[18,24],[24,25],[25,7]];
  S = S.map(function(s, i){ return [s[0], s[1], 0.35*sin(i*2.4)]; });
  function at(v, G){ return wiRz(wiRx(wiRy([v[0], v[1] + 0.03*sin(v[0]*3 - G.e*0.0025), v[2]], G.yaw), 0.08), 0.1); }
  return {name:'魚の星座', acc:'170,215,255', neb:['70,110,255','40,190,200'], scale:1.15,
    init:function(p){
      if (p.r1 < 0.3) { p.k = 0; p.i = Math.floor(p.r2*S.length); var s = S[p.i], g = 0.028; p.v = [s[0] + wiGauss()*g, s[1] + wiGauss()*g, s[2] + wiGauss()*g]; }
      else if (p.r1 < 0.72) { p.k = 1; p.i = Math.floor(p.r2*E.length); var a = S[E[p.i][0]], b = S[E[p.i][1]]; p.v = wiMix(a, b, p.r3); p.v[0] += wiGauss()*0.006; p.v[1] += wiGauss()*0.006; }
      else { p.k = 2; var x = -1.9 + p.r2*3.8; p.v = [x, x*0.5 + wiGauss()*0.26, -1.2 + p.r3*0.5]; }      // うしろの天の川
    },
    frame:function(G){ G.yaw = 0.42*sin(G.e*0.0007 - 0.6); G.n = wiCl((G.e - 700)/2400)*E.length; },
    pos:function(p, G){ return p.k === 2 ? p.v : at(p.v, G); },
    col:function(p, v, G){ if (p.k === 2) return C(p.r4 < 0.5 ? [140,170,255] : [210,190,255], 0.2 + 0.4*p.r3, 1.0); if (!p.k) return C([230,243,255], 0.85, 1.2); var on = wiCl(G.n - p.i); return C([120,200,255], 0.06 + 0.6*on, 0.85); },
    over:function(G){
      for (var i = 0; i < E.length; i++) { var f = wiCl(G.n - i); if (f <= 0) break; var a = P(at(S[E[i][0]], G), G), b = P(at(S[E[i][1]], G), G); wiLine(G.cx, a[0], a[1], a[0] + (b[0] - a[0])*f, a[1] + (b[1] - a[1])*f, '150,215,255', 0.7*G.ha, 1.3*G.dpr); }
      S.forEach(function(s, i){ var q = P(at(s, G), G), tw = 0.75 + 0.25*sin(G.e*0.005 + i*1.7), r = (i === 23 ? 20 : 12)*tw; ball(G, q[0], q[1], r, i === 23 ? '255,215,130' : '170,215,255', 0.9*G.ha); wiLine(G.cx, q[0] - r*0.8*G.dpr, q[1], q[0] + r*0.8*G.dpr, q[1], '210,235,255', 0.35*G.ha, G.dpr); wiLine(G.cx, q[0], q[1] - r*0.8*G.dpr, q[0], q[1] + r*0.8*G.dpr, '210,235,255', 0.35*G.ha, G.dpr); });
      say(G, -1.5, 1.15, 'left', '180,220,255', ['CONSTELLATION  PISCIS', 'LINKED ' + Math.min(E.length, Math.floor(G.n)) + ' / ' + E.length]);
    }
  };
}

// ---------- 18 宇宙ステーション（車輪の形の基地へドッキング） ----------
function station(){
  function view(v, G){ return wiRy(wiRx(wiRz(v, G.sp), 0.9), 0.5); }
  return {name:'宇宙ステーション', acc:'130,255,225', neb:['60,170,200','90,90,220'], scale:1.12,
    init:function(p){
      var r = p.r1, a = p.r2*T, b = p.r3*T, tr = function(R, t){ p.v = [cos(a)*(R + cos(b)*t), sin(a)*(R + cos(b)*t), sin(b)*t]; };
      if (r < 0.46) { p.k = 0; b = Math.floor(p.r3*8)/8*T; tr(1.02, 0.095); p.w = p.r4 < 0.16; }
      else if (r < 0.58) { p.k = 1; tr(0.5, 0.045); }
      else if (r < 0.72) { p.k = 2; var s = Math.floor(p.r2*6)/6*T, q = 0.12 + p.r3*0.83, o = (p.r4 < 0.5 ? -1 : 1)*0.028; p.v = [cos(s)*q - sin(s)*o, sin(s)*q + cos(s)*o, 0]; }
      else if (r < 0.86) { p.k = 3; p.v = [cos(a)*0.12, sin(a)*0.12, -0.75 + Math.floor(p.r3*16)/15*1.5]; }
      else { p.k = 4; var sd = p.r2 < 0.5 ? -1 : 1; p.v = [(p.r3*2 - 1)*0.62, (Math.floor(p.r4*6)/5 - 0.5)*0.26, sd*0.72]; }
    },
    frame:function(G){ G.sp = G.e*0.00055; },
    pos:function(p, G){ return view(p.v, G); },
    col:function(p, v, G){ var zn = wiCl((v[2] + 1)/2); if (p.k === 4) return C([90,150,255], 0.5 + 0.5*zn, 1.7); if (p.w) return C([255,225,150], 0.5 + 0.5*Math.abs(sin(G.e*0.002 + p.r2*40)), 1.8); return C(p.k === 2 ? [150,200,220] : [175,245,235], 0.25 + 0.75*zn, 1.35); },
    under:function(G){ wiGlow(G.cx, G.ox, G.oy, G.R*0.5, '120,255,225', 0.35*G.gAll*G.hud); },
    over:function(G){
      // 進み具合：四角いねらいの枠が縮んで、ぴったり合う
      var k = 1.75 - 0.4*wiInout(G.pct), s = k*G.R, l = 0.26*G.R, rgb = G.pct > 0.97 ? '130,255,170' : '130,255,225';
      [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(c){ var x = G.ox + c[0]*s, y = G.oy + c[1]*s; path(G, [[x - c[0]*l, y], [x, y], [x, y - c[1]*l]], rgb, 0.9*G.ha, 2.2, 8); });
      var off = (1 - wiInout(G.pct))*0.45*G.R; wiLine(G.cx, G.ox + off - 0.2*G.R, G.oy - off, G.ox + off + 0.2*G.R, G.oy - off, '255,205,120', 0.9*G.ha, 1.6*G.dpr); wiLine(G.cx, G.ox + off, G.oy - off - 0.2*G.R, G.ox + off, G.oy - off + 0.2*G.R, '255,205,120', 0.9*G.ha, 1.6*G.dpr); wiArc(G.cx, G.ox, G.oy, 0.12*G.R, 0, T, rgb, 0.8*G.ha, 1.6*G.dpr);
      var bw = s*1.2; wiLine(G.cx, G.ox - bw/2, G.oy + s, G.ox + bw/2, G.oy + s, '130,200,210', 0.2*G.ha, 3*G.dpr); wiLine(G.cx, G.ox - bw/2, G.oy + s, G.ox - bw/2 + bw*G.pct, G.oy + s, rgb, 0.9*G.ha, 3*G.dpr);
      say(G, 1.95, 0.95, 'left', '150,255,230', ['STATION  OTD-01', 'RANGE ' + Math.round((1 - G.pct)*1200) + ' m', G.pct > 0.97 ? 'DOCKED' : 'DOCKING ' + pc(G)]);
    }
  };
}

// ---------- 19 軌道エレベーター（地球から宇宙へ、光のかごが昇る） ----------
function elevator(){
  var CY = -2.75, RE = 2.0, Y0 = CY + RE, Y1 = 1.32;
  return {name:'軌道エレベーター', acc:'110,225,255', neb:['40,130,255','90,220,255'], scale:1.05,
    init:function(p){
      var r = p.r1;
      if (r < 0.5) { p.k = 0; p.a = (p.r2 - 0.5)*1.9; p.b = Math.pow(p.r3, 1.4)*1.1; if (p.r4 < 0.3) p.a = Math.round(p.a*10)/10; else if (p.r4 < 0.55) p.b = Math.round(p.b*9)/9; p.city = p.r4 > 0.93; }
      else if (r < 0.62) { p.k = 1; p.a = (p.r2 - 0.5)*1.9; p.h = Math.pow(p.r3, 2.2)*0.16; }
      else if (r < 0.78) { p.k = 2; p.s = p.r2 < 0.5 ? -0.022 : 0.022; }
      else if (r < 0.92) { p.k = 3; p.a = p.r2*T; p.q = p.r3 < 0.6 ? 0.42 : p.r3 < 0.8 ? 0.22 : 0.42*p.r4; p.h = p.r3 < 0.6 ? (p.r4 - 0.5)*0.08 : 0; }
      else { p.k = 4; p.v = [(p.r2 - 0.5)*0.15, (p.r3 - 0.5)*0.2, (p.r4 - 0.5)*0.15]; }
    },
    frame:function(G){ G.c = Y0 + (Y1 - Y0 - 0.1)*wiInout(G.pct); },
    pos:function(p, G){
      if (p.k === 0) { var a = p.a + G.e*0.00004, cb = cos(p.b); return [sin(a)*cb*RE, CY + cos(a)*cb*RE, sin(p.b)*RE*0.6]; }
      if (p.k === 1) return [sin(p.a)*(RE + p.h), CY + cos(p.a)*(RE + p.h), 0];
      if (p.k === 2) return [p.s, Y0 + ((p.r3 + G.e*0.0002*(p.s > 0 ? 1 : -1) + 1) % 1)*(Y1 - Y0), 0];
      if (p.k === 3) { var b = p.a + G.e*0.0007; return [cos(b)*p.q, Y1 + p.h + sin(b)*p.q*0.28, sin(b)*p.q*0.4]; }
      return [p.v[0], G.c + p.v[1], p.v[2]];
    },
    col:function(p, v){ if (p.k === 0) return p.city ? C([255,215,130], 0.95, 1.5) : C([70,150,255], 0.22 + 0.6*(1 - p.b/1.1), 0.95); if (p.k === 1) return C([130,220,255], 0.65*(1 - p.h/0.17), 1.1); if (p.k === 2) return C([190,240,255], 0.6, 0.9); if (p.k === 3) return C([220,240,255], 0.75, 1.1); return C([255,235,170], 0.95, 1.3); },
    under:function(G){ var a = G.gAll*G.hud, y = G.oy - Y0*G.R; wiGlow(G.cx, G.ox, y, G.R*1.1, '60,160,255', 0.4*a); wiLine(G.cx, G.ox, y, G.ox, G.oy - Y1*G.R, '140,220,255', 0.5*a, 1.4*G.dpr); },
    over:function(G){
      var y = G.oy - G.c*G.R; path(G, [[G.ox, G.oy - Y0*G.R], [G.ox, y]], '255,225,150', 0.9*G.ha, 2.2, 10); ball(G, G.ox, y, 26, '255,225,150', G.ha);
      var x = G.ox + G.R*0.85, n = ['0', '12,000', '24,000', '36,000 km']; wiLine(G.cx, x, G.oy - Y0*G.R, x, G.oy - Y1*G.R, '130,200,255', 0.25*G.ha, G.dpr);
      for (var i = 0; i <= 24; i++) { var yy = G.oy - (Y0 + (Y1 - Y0)*i/24)*G.R, on = i/24 <= G.pct; wiLine(G.cx, x, yy, x + (i % 8 ? 5 : 12)*G.dpr, yy, on ? '255,225,150' : '130,170,220', (on ? 0.95 : 0.35)*G.ha, 1.3*G.dpr); if (i % 8 === 0) wiText(G, n[i/8], x + 17*G.dpr, yy + 4*G.dpr, 'left', on ? '255,230,170' : '150,180,220', 0.85*G.ha, G.small ? 8 : 10); }
      say(G, -0.7, 1.1, 'right', '150,225,255', ['ORBITAL ELEVATOR', 'OARAI BASE', 'LIFT ' + pc(G)]);
    }
  };
}

// ---------- 20 連星（赤い星から青い星へ、光の流れが渦を巻いて落ちる） ----------
function binary(){
  var A = [-0.72,0,0], B = [0.62,0,0];
  function view(v, G){ return wiRz(wiRx(wiRy(v, G.sp), 0.62), -0.12); }
  return {name:'連星', acc:'150,200,255', neb:['255,110,60','70,130,255'], scale:1.2,
    init:function(p){
      var r = p.r1; if (r < 0.34) { p.k = 0; var n = onSphere(p), s = 1 + (n[0] < 0 ? 0.55*Math.pow(-n[0], 3) : 0); p.v = [B[0] + n[0]*0.4*s, n[1]*0.4, n[2]*0.4]; p.n = n; }
      else if (r < 0.55) { p.k = 1; p.g = [wiGauss()*0.022, wiGauss()*0.022, wiGauss()*0.022]; }
      else if (r < 0.9) { p.k = 2; p.q = 0.15 + Math.pow(p.r2, 1.3)*0.42; p.a = p.r3*T; }
      else { p.k = 3; var d = gv(); p.v = [A[0] + d[0]*0.1, d[1]*0.1, d[2]*0.1]; }
    },
    frame:function(G){ G.sp = 0.5 + G.e*0.00055; },
    pos:function(p, G){
      if (p.k === 1) { var t = (p.r2 + G.e*0.0007) % 1, u = 1 - t, c0 = [0.03,0,0], c1 = [-0.28,0,0.42], c2 = [-0.72,0,0.5], c3 = [-1.12,0,0.12]; p.t = t; var v = [0,1,2].map(function(i){ return u*u*u*c0[i] + 3*u*u*t*c1[i] + 3*u*t*t*c2[i] + t*t*t*c3[i] + p.g[i]*(1 + t); }); return view(v, G); }
      if (p.k === 2) { var a = p.a - G.e*0.0013/Math.pow(p.q + 0.25, 1.5)*0.6; return view([A[0] + cos(a)*p.q, (p.r4 - 0.5)*0.03, sin(a)*p.q], G); }
      return view(p.v, G);
    },
    col:function(p, v, G){
      var zn = wiCl((v[2] + 1)/2);
      if (p.k === 0) { var g = 0.5 + 0.5*sin(p.n[0]*13 + G.e*0.002)*sin(p.n[1]*12 + 1)*sin(p.n[2]*11); return C(wiMix([255,80,40], [255,200,110], g), 0.35 + 0.45*zn, 1.15); }
      if (p.k === 1) return C(wiMix([255,150,80], [200,225,255], p.t), 0.8, 1.2);
      if (p.k === 2) return C(wiMix([235,245,255], [90,130,255], (p.q - 0.15)/0.42), 0.4 + 0.45*zn, 1.05); return C([240,250,255], 0.95, 1.5);
    },
    under:function(G){ var a = G.gAll*G.hud, q = P(view(A, G), G), r = P(view(B, G), G); wiGlow(G.cx, r[0], r[1], G.R*0.85, '255,110,50', 0.5*a); wiGlow(G.cx, q[0], q[1], G.R*0.6, '120,170,255', 0.6*a); wiGlow(G.cx, q[0], q[1], G.R*0.15, '255,255,255', a); },
    over:function(G){
      // 進み具合：赤と青の弧が両側から伸びて出会う
      var r = G.R*1.42; wiArc(G.cx, G.ox, G.oy, r, 0, T, '160,170,210', 0.14*G.ha, G.dpr); wiNeonArc(G, r, -PI/2, -PI/2 + PI*G.pct, '255,130,80', 0.95*G.ha, 2.4*G.dpr); wiNeonArc(G, r, -PI/2 - PI*G.pct, -PI/2, '120,175,255', 0.95*G.ha, 2.4*G.dpr);
      ball(G, G.ox + sin(PI*G.pct)*r, G.oy - cos(PI*G.pct)*r, 13, '255,150,90', G.ha); ball(G, G.ox - sin(PI*G.pct)*r, G.oy - cos(PI*G.pct)*r, 13, '140,190,255', G.ha);
      say(G, 1.6, 0.9, 'left', '180,205,255', ['BINARY STAR', 'MASS TRANSFER ' + pc(G)]);
    }
  };
}

// ---------- 21 太陽フレア（燃える表面と、立ち上がる炎の輪） ----------
function sun(){
  var B = 0.82, LP = []; for (var i = 0; i < 11; i++) { var a = i/11*T + 0.3*sin(i*5), z = 0.35*sin(i*3.1); LP.push({a:a, z:z, w:0.10 + 0.09*Math.abs(sin(i*2.3)), h:0.18 + 0.26*Math.abs(sin(i*1.7 + 1))}); }
  return {name:'太陽フレア', acc:'255,160,60', neb:['255,110,30','255,60,40'], scale:1.12,
    init:function(p){ if (p.r1 < 0.68) { p.k = 0; p.v = onSphere(p); } else { p.k = 1; p.l = LP[Math.floor(p.r2*LP.length)]; p.g = [wiGauss()*0.014, wiGauss()*0.014]; } },
    pos:function(p, G){
      if (!p.k) { var v = wiRx(wiRy(p.v, G.e*0.0003), 0.2); p.s = v; return [v[0]*B, v[1]*B, v[2]*B]; }
      var l = p.l, t = (p.r3 + G.e*0.0005) % 1, th = t*PI, up = 0.75 + 0.25*sin(G.e*0.0016 + l.a*3), al = l.a + G.e*0.00005, ang = al + cos(th)*l.w*1.3, r = B*0.99 + sin(th)*l.h*up + p.g[0]; p.t = t; return [cos(ang)*r - sin(al)*p.g[1], sin(ang)*r + cos(al)*p.g[1], l.z*0.3];
    },
    col:function(p, v, G){
      if (p.k) return C(wiMix([255,235,170], [255,90,40], sin(p.t*PI)), 0.85, 1.15);
      if (v[2] < -0.02) return OFF; var e = G.e*0.0012, q = p.v, n = sin(q[0]*9 + e)*sin(q[1]*10 - e*0.7)*sin(q[2]*9 + 1) + 0.5*sin(q[0]*21 - e)*sin(q[1]*19 + 2), t = wiCl(0.5 + n*0.65), rim = 1 - v[2]/B;
      return C(t < 0.5 ? wiMix([150,30,10], [255,120,30], t*2) : wiMix([255,120,30], [255,245,190], t*2 - 1), 0.3 + 0.7*t + 0.2*rim, 1.5 + 1.3*t);
    },
    under:function(G){ var a = G.gAll*G.hud; wiGlow(G.cx, G.ox, G.oy, G.R*1.75, '255,100,40', 0.3*a); wiGlow(G.cx, G.ox, G.oy, G.R*0.9, '200,40,10', 0.35*a); },
    over:function(G){
      // 進み具合：まわりの棒が炎のようにゆれながら灯る
      for (var i = 0; i < 72; i++) { var a = -PI/2 + i/72*T, on = i/72 < G.pct, l = on ? 0.05 + 0.13*Math.abs(sin(i*1.3 + G.e*0.004)*sin(i*0.7 - G.e*0.0027)) : 0.02, r = 1.42; wiLine(G.cx, G.ox + cos(a)*r*G.R, G.oy + sin(a)*r*G.R, G.ox + cos(a)*(r + l)*G.R, G.oy + sin(a)*(r + l)*G.R, on ? '255,180,80' : '190,130,110', (on ? 0.95 : 0.3)*G.ha, 2.6*G.dpr); }
      say(G, 1.75, 0.95, 'left', '255,195,120', ['SOLAR FLARE  X-CLASS', 'CORONA ' + (1 + G.pct*1.4).toFixed(2) + ' MK', 'CHARGE ' + pc(G)]);
    }
  };
}

// ---------- 22 オーロラ（惑星の極をつつむ、ゆれる光のカーテン） ----------
function aurora(){
  var B = 0.86;
  function view(v, G){ return wiRz(wiRx(wiRy(v, G.e*0.00022), 0.72), -0.18); }
  return {name:'オーロラ', acc:'110,255,190', neb:['40,220,150','170,70,255'], scale:1.05,
    init:function(p){ if (p.r1 < 0.36) { p.k = 0; p.v = onSphere(p); if (p.r4 < 0.35) { var y = Math.round(p.v[1]*6)/6, r = Math.sqrt(Math.max(0, 1 - y*y)); p.v = [cos(p.r3*T)*r, y, sin(p.r3*T)*r]; } } else { p.k = p.r1 < 0.84 ? 1 : 2; p.a = p.r2*T; p.h = Math.pow(p.r3, 1.5); } },
    pos:function(p, G){
      if (!p.k) return view([p.v[0]*B, p.v[1]*B, p.v[2]*B], G);
      var e = G.e*0.001, th = (p.k === 1 ? 0.62 : 0.36) + 0.07*sin(p.a*3 + e*1.1) + 0.035*sin(p.a*7 - e*1.7), r = B + p.h*(p.k === 1 ? 0.62 : 0.4)*(0.65 + 0.35*sin(p.a*4 - e*1.4)); return view([cos(p.a)*sin(th)*r, cos(th)*r, sin(p.a)*sin(th)*r], G);
    },
    col:function(p, v, G){
      if (!p.k) { if (v[2] < -0.03) return OFF; var rim = 1 - v[2]/B; return C(wiMix([40,90,170], [120,220,255], rim*rim), 0.25 + 0.7*rim*rim, 1.5); }
      if (v[2] < 0 && v[0]*v[0] + v[1]*v[1] < B*B*0.97) return OFF;
      var ray = 0.45 + 0.55*Math.pow(Math.abs(sin(p.a*26 + sin(p.a*5 + G.e*0.001)*2 + G.e*0.0016)), 2), c = p.h < 0.45 ? wiMix([110,255,170], [70,235,220], p.h/0.45) : wiMix([70,235,220], [225,80,255], (p.h - 0.45)/0.55); return C(c, ray*(1 - p.h*0.45), 1.5);
    },
    under:function(G){ var a = G.gAll*G.hud, q = P(view([0, B, 0], G), G); wiGlow(G.cx, q[0], q[1], G.R*1.2, '60,230,160', 0.24*a); },
    over:function(G){
      // 進み具合：光の色の帯（スペクトル）が左から伸びる
      var bb = bar(G, 4), x = bb.x, w = bb.w, y = bb.y, n = 54;
      for (var i = 0; i < n; i++) { var t = i/(n - 1), on = t <= G.pct, c = t < 0.5 ? wiMix([110,255,170], [70,220,255], t*2) : wiMix([70,220,255], [230,80,255], t*2 - 1), h = on ? (0.07 + 0.09*Math.abs(sin(i*0.8 + G.e*0.003)))*G.R : 0.02*G.R; wiLine(G.cx, x + w*t, y, x + w*t, y - h, c.map(Math.round).join(','), (on ? 0.95 : 0.3)*G.ha, 2.4*G.dpr); }
      say(G, 1.45, 1.05, 'left', '150,255,205', ['AURORA BOREALIS', 'KP INDEX ' + (3 + G.pct*6).toFixed(1), 'SPECTRUM ' + pc(G)]);
    }
  };
}

// ---------- 23 四次元キューブ（4次元の立方体が、裏返りながらまわる） ----------
function tesseract(){
  var V = [], E = []; for (var i = 0; i < 16; i++) V.push([i&1 ? 1 : -1, i&2 ? 1 : -1, i&4 ? 1 : -1, i&8 ? 1 : -1]); for (var a = 0; a < 16; a++) for (var b = 0; b < 4; b++) if (!(a & (1<<b))) E.push([a, a | (1<<b)]);
  function pr(v, G){ var c = G.c1, s = G.s1, x = v[0]*c - v[3]*s, w = v[0]*s + v[3]*c, y = v[1]*G.c2 - v[2]*G.s2, z = v[1]*G.s2 + v[2]*G.c2, f = 1.18/(2.75 - w); G.w = w; return wiRx(wiRy([x*f, y*f, z*f], 0.55 + G.e*0.00018), 0.42); }
  return {name:'四次元キューブ', acc:'170,140,255', neb:['110,80,255','40,210,255'], scale:1.15,
    init:function(p){ p.k = p.r1 < 0.16 ? 0 : 1; if (!p.k) { var s = V[Math.floor(p.r2*16)]; p.v = s.map(function(x){ return x + wiGauss()*0.035; }); } else { var e = E[Math.floor(p.r2*32)], A = V[e[0]], B = V[e[1]], t = p.r3; p.v = A.map(function(x, i){ return x + (B[i] - x)*t + wiGauss()*0.009; }); } },
    frame:function(G){ var t = G.e*0.00075; G.c1 = cos(t); G.s1 = sin(t); G.c2 = cos(t*0.6); G.s2 = sin(t*0.6); },
    pos:function(p, G){ var v = pr(p.v, G); p.w = G.w; return v; },
    col:function(p){ var t = wiCl((p.w + 1.4)/2.8), c = wiMix([130,80,255], [110,240,255], t); return C(p.k ? c : [255,255,255], (p.k ? 0.28 : 0.6) + 0.5*t, 0.75 + 0.75*t); },
    over:function(G){
      V.forEach(function(v){ var q = P(pr(v, G), G), t = wiCl((G.w + 1.4)/2.8); ball(G, q[0], q[1], 7 + 11*t, '170,170,255', (0.4 + 0.6*t)*G.ha); });
      // 進み具合：ひし形の枠の4辺が順に灯る
      var r = G.R*1.62, Q = [[0,-1],[1,0],[0,1],[-1,0],[0,-1]].map(function(d){ return [G.ox + d[0]*r, G.oy + d[1]*r]; }); path(G, Q, '150,140,230', 0.18*G.ha, 1);
      for (var i = 0; i < 4; i++) { var f = wiCl(G.pct*4 - i), A = Q[i], B = Q[i + 1]; if (f > 0) path(G, [A, [A[0] + (B[0] - A[0])*f, A[1] + (B[1] - A[1])*f]], i % 2 ? '110,235,255' : '180,140,255', 0.95*G.ha, 2.2, 10); if (f >= 1) ball(G, B[0], B[1], 10, '200,190,255', G.ha); }
      say(G, 1.45, 1.05, 'left', '195,175,255', ['HYPERCUBE  4D', 'AXIS X-W / Y-Z', 'FOLD ' + pc(G)]);
    }
  };
}

// ---------- 24 ロケット発射（秒読みから点火、上へ） ----------
function rocket(){
  function prof(y){ return y > 0.5 ? 0.17*Math.sqrt(wiCl((1.02 - y)/0.52)) : y < -0.42 ? 0.17 - (y + 0.42)*0.25 : 0.17; }
  return {name:'ロケット発射', acc:'255,190,110', neb:['255,130,50','60,110,255'], scale:1.02,
    init:function(p){
      var r = p.r1; if (r < 0.36) { p.k = 0; p.y = -0.55 + p.r2*1.57; p.a = p.r3*T; if (p.r4 < 0.4) p.y = [-0.55,-0.42,-0.05,0.12,0.5][Math.floor(p.r4/0.08)]; }
      else if (r < 0.44) { p.k = 1; var f = Math.floor(p.r2*4)/4*T + 0.5, q = p.r3; p.a = f; p.q = 0.17 + q*0.2; p.y = -0.6 + p.r4*(0.42*(1 - q) + 0.02) - 0.06*q; }
      else { p.k = 2; p.g = wiGauss(); p.g2 = wiGauss(); }
    },
    frame:function(G){ G.ig = wiCl((G.e - 1300)/500); G.up = 0.62*wiInout((G.e - 1900)/1700); G.y = -0.32 + G.up + (G.ig > 0 && G.up < 0.5 ? 0.008*sin(G.e*0.09) : 0); },
    pos:function(p, G){
      if (p.k < 2) { var a = p.a + G.e*0.0005, q = p.k ? p.q : prof(p.y); return [cos(a)*q, p.y + G.y, sin(a)*q]; }
      var t = (p.r2 + G.e*0.0013*(0.6 + p.r3*0.7)) % 1; p.t = t; var w = 0.07 + 0.42*t*t; return [p.g*w, G.y - 0.6 - t*1.75*(0.35 + 0.65*G.ig), p.g2*w*0.6];
    },
    col:function(p, v, G){
      if (p.k < 2) { var li = wiCl(0.45 - v[0]*2.6 + v[2]*1.4), red = p.k === 1 || (p.y > -0.06 && p.y < 0.13); return C(red ? [255,110,90] : [215,230,255], 0.2 + 0.75*li, 1.05); }
      if (G.ig <= 0) return OFF; var t = p.t, c = t < 0.22 ? wiMix([255,255,255], [255,220,120], t/0.22) : t < 0.6 ? wiMix([255,220,120], [255,110,40], (t - 0.22)/0.38) : wiMix([255,110,40], [110,110,170], (t - 0.6)/0.4); return C(c, (1 - t)*0.9*G.ig, 1.5 + t*1.4);
    },
    under:function(G){
      var a = G.gAll*G.hud, y = G.oy - (G.y - 0.66)*G.R; wiGlow(G.cx, G.ox, y, G.R*1.1, '255,150,60', 0.75*G.ig*a); wiGlow(G.cx, G.ox, y, G.R*0.28, '255,255,240', G.ig*a);
      for (var i = 0; i < 26; i++) { var f = (i*0.137 + G.e*0.0012*(0.4 + G.up*1.8)) % 1, x = G.ox + ((i*0.618) % 1*2 - 1)*G.R*2, yy = (f*1.3 - 0.15)*G.H; wiLine(G.cx, x, yy, x, yy + G.R*(0.04 + 0.5*G.up), '160,200,255', 0.3*wiCl(G.up*4)*a, G.dpr); }
    },
    over:function(G){
      // 進み具合：左の高度計。右には秒読み
      var x = G.ox - G.R*1.15, y0 = G.oy + G.R*1.1, h = G.R*2.2; for (var i = 0; i <= 30; i++) { var on = i/30 <= G.pct, y = y0 - h*i/30; wiLine(G.cx, x - (i % 5 ? 7 : 16)*G.dpr, y, x, y, on ? '255,200,120' : '140,160,210', (on ? 0.95 : 0.3)*G.ha, 1.6*G.dpr); } var yp = y0 - h*G.pct; path(G, [[x + 4*G.dpr, yp], [x + 13*G.dpr, yp - 5*G.dpr], [x + 13*G.dpr, yp + 5*G.dpr]], '255,215,140', G.ha, 2, 8, true);
      var s = G.e < 1300 ? 'T-' + Math.max(1, 3 - Math.floor(G.e/434)) : 'LIFTOFF'; wiText(G, s, G.ox + G.R*0.62, G.oy - G.R*0.75, 'left', '255,220,160', G.ha, G.small ? 15 : 24); say(G, 0.62, 0.55, 'left', '180,205,255', ['ALT ' + (G.pct*G.pct*408).toFixed(0) + ' km', 'OARAI LAUNCH SITE']);
    }
  };
}

// ---------- 25 月の満ち欠け（新月から満月へ、光が満ちていく） ----------
function moon(){
  var CR = []; for (var i = 0; i < 46; i++) { var a = i*2.4, q = Math.sqrt((i + 0.5)/46)*0.95; CR.push([cos(a)*q, sin(a)*q, i % 7 === 0 ? 0.16 : 0.035 + 0.06*Math.abs(sin(i*3.3))]); } var SEA = [[-0.35,0.42,0.3],[-0.5,0.02,0.3],[0.15,0.4,0.2],[0.42,0.22,0.22],[0.55,-0.02,0.17],[-0.2,-0.3,0.17]];
  function phase(cx, x, y, r, t, rgb, a){ cx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; cx.beginPath(); cx.arc(x, y, r, -PI/2, PI/2); var k = (1 - 2*t)*r; cx.ellipse(x, y, Math.abs(k), r, 0, PI/2, -PI/2, k > 0); cx.fill(); }
  return {name:'月の満ち欠け', acc:'235,235,255', neb:['120,140,220','200,200,255'], scale:1.2,
    init:function(p){
      if (p.r1 > 0.93) { p.k = 1; p.a = p.r2*T; p.q = 1.02 + Math.pow(p.r3, 2)*0.35; return; } p.k = 0; var r = Math.sqrt(p.r2)*0.999, a = p.r3*T, x = cos(a)*r, y = sin(a)*r; p.v = [x, y, Math.sqrt(1 - r*r)];
      var b = 0.78 + 0.18*p.r4; SEA.forEach(function(s){ var d = Math.hypot(x - s[0], y - s[1])/s[2]; if (d < 1) b = Math.min(b, 0.30 + 0.34*d*d); }); p.n = 0; CR.forEach(function(c){ var d = Math.hypot(x - c[0], y - c[1])/c[2]; if (d < 0.82) b *= 0.72; else if (d < 1.12) { b = Math.min(1, b + 0.3); p.n = (x - c[0])/c[2]; } }); p.b = b;
    },
    frame:function(G){ var a = PI*(1 - wiInout((G.e - 500)/2700)); G.L = [sin(a), 0.12, cos(a)]; },
    pos:function(p, G){ if (p.k) return [cos(p.a)*p.q, sin(p.a)*p.q, 0]; return p.v; },
    col:function(p, v, G){ if (p.k) return C([200,210,255], 0.25*(1.4 - p.q), 0.8); var l = wiCl((v[0]*G.L[0] + v[1]*G.L[1] + v[2]*G.L[2])*1.5 + p.n*0.14*G.L[0]); return C(wiMix([60,90,170], [255,250,235], Math.min(1, l*1.6)), 0.10 + p.b*l*0.9, 2.2); },
    under:function(G){
      var cx = G.cx, a = G.gAll*G.hud, r = G.R; wiGlow(cx, G.ox, G.oy, r*1.8, '190,205,255', 0.3*G.pct*a);
      // 月の地の色と、海・クレーターのかげ
      cx.globalCompositeOperation = 'source-over'; cx.fillStyle = 'rgba(10,14,34,' + a.toFixed(3) + ')'; cx.beginPath(); cx.arc(G.ox, G.oy, r, 0, T); cx.fill(); cx.save(); cx.beginPath(); cx.arc(G.ox, G.oy, r, 0, T); cx.clip();
      phase(cx, G.ox, G.oy, r, wiCl((1 + G.L[2])/2), '176,172,168', 0.85*a);
      SEA.forEach(function(s){ var x = G.ox + s[0]*r, y = G.oy - s[1]*r, g = cx.createRadialGradient(x, y, 0, x, y, s[2]*r*1.15); g.addColorStop(0, 'rgba(30,34,60,' + (0.6*a).toFixed(3) + ')'); g.addColorStop(0.7, 'rgba(30,34,60,' + (0.45*a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(30,34,60,0)'); cx.fillStyle = g; cx.fillRect(x - s[2]*r*1.2, y - s[2]*r*1.2, s[2]*r*2.4, s[2]*r*2.4); });
      CR.forEach(function(c){ var x = G.ox + c[0]*r, y = G.oy - c[1]*r, q = c[2]*r, f = Math.sqrt(Math.max(0.1, 1 - c[0]*c[0] - c[1]*c[1])), an = Math.atan2(-c[1], c[0]); cx.fillStyle = 'rgba(24,28,52,' + (0.35*a).toFixed(3) + ')'; cx.beginPath(); cx.ellipse(x, y, q*f, q, an, 0, T); cx.fill(); if (c[0]*G.L[0] + Math.sqrt(Math.max(0, 1 - c[0]*c[0] - c[1]*c[1]))*G.L[2] > 0.02) { cx.strokeStyle = 'rgba(255,250,235,' + (0.5*a).toFixed(3) + ')'; cx.lineWidth = 1.3*G.dpr; cx.beginPath(); cx.ellipse(x, y, q*f, q, an, 0, T); cx.stroke(); } });
      cx.restore(); cx.globalCompositeOperation = 'lighter';
    },
    over:function(G){
      // 進み具合：下に並んだ8つの月が、順に満ちていく
      var bb = bar(G, 16), st = bb.w/8; for (var i = 0; i < 8; i++) { var x = bb.x + (i + 0.5)*st, y = bb.y - G.R*0.04, on = G.pct >= (i + 0.5)/8, r = Math.min(0.105*G.R, st*0.4); wiArc(G.cx, x, y, r, 0, T, '190,205,255', (on ? 0.8 : 0.3)*G.ha, G.dpr); if (i) phase(G.cx, x, y, r*0.92, i/7, on ? '255,248,225' : '120,130,170', (on ? 0.95 : 0.22)*G.ha); }
      say(G, 1.3, 0.95, 'left', '225,230,255', ['LUNA', 'PHASE ' + pc(G), 'TIDE  OARAI +' + (G.pct*1.4).toFixed(1) + ' m']);
    }
  };
}

// ---------- 26 重力波（2つの黒い星がまわり、空間の布が波打つ） ----------
function gwave(){
  function h(r, a, G){ return (0.17*sin(r*8 - G.e*0.0075 + a*2)*Math.exp(-r*0.75)*G.am) - 0.16*Math.exp(-r*r*7); }
  function view(v){ var q = wiRx(v, 0.62); q[1] += 0.05; return q; }
  return {name:'重力波', acc:'140,170,255', neb:['90,80,255','40,220,200'], scale:1.15,
    init:function(p){ p.sp = p.r1 < 0.62; p.q = 0.1 + 1.5*(p.sp ? Math.floor(p.r2*26)/25 : p.r2); p.a = (p.sp ? p.r3 : Math.floor(p.r3*44)/44)*T; },
    frame:function(G){ var m = wiCl((G.e - 300)/2600); G.d = 0.42*Math.pow(1 - m, 0.45); G.an = -G.e*0.0016 - 7*Math.pow(m, 4); G.am = 0.6 + 1.2*m; G.mg = G.d < 0.03 ? Math.min(1, Math.exp(-(G.e - 2900)/500)) : 0; },
    pos:function(p, G){ var y = h(p.q, p.a, G); p.h = y; return view([cos(p.a)*p.q, y, sin(p.a)*p.q]); },
    col:function(p, v){ var t = wiCl((p.h + 0.13)/0.28), c = t < 0.5 ? wiMix([70,50,190], [80,150,255], t*2) : wiMix([80,150,255], [170,255,235], t*2 - 1); return C(c, (0.22 + 0.7*t)*wiCl((1.72 - p.q)*2.2), 0.85 + 0.65*t); },
    under:function(G){ if (G.mg > 0) { wiGlow(G.cx, G.ox, G.oy, G.R*1.1, '190,220,255', 0.55*G.mg*G.gAll*G.hud); var b = wiCl((G.e - 2880)/700); if (b > 0) { G.cx.save(); G.cx.translate(G.ox, G.oy); G.cx.scale(1, 0.58); wiArc(G.cx, 0, 0, G.R*1.7*b, 0, T, '200,240,255', (1 - b)*G.ha, 3*G.dpr); G.cx.restore(); } } },
    over:function(G){
      [0, 1].forEach(function(i){ var a = G.an + i*PI, q = P(view([cos(a)*G.d, 0.13, sin(a)*G.d]), G), r = G.R*(i ? 0.105 : 0.13), cx = G.cx; wiGlow(cx, q[0], q[1], r*2.6, i ? '255,170,120' : '150,190,255', 0.8*G.ha); cx.globalCompositeOperation = 'source-over'; cx.fillStyle = 'rgba(0,0,0,' + G.ha.toFixed(3) + ')'; cx.beginPath(); cx.arc(q[0], q[1], r, 0, T); cx.fill(); cx.globalCompositeOperation = 'lighter'; wiArc(cx, q[0], q[1], r, 0, T, i ? '255,205,160' : '200,220,255', 0.95*G.ha, 1.8*G.dpr); });
      // 進み具合：だんだん高くなる波の記録（チャープ）
      var bb = bar(G, 22), x = bb.x, w = bb.w, y = bb.y, f = function(t){ var am = t < 0.86 ? 0.25 + 0.75*Math.pow(t/0.86, 2.5) : Math.exp(-(t - 0.86)*26); return [x + w*t, y - sin(30*t + 46*Math.pow(t, 4))*am*G.R*0.17]; }, al = sample(260, f); path(G, al, '130,150,220', 0.2*G.ha, 1); path(G, al.slice(0, Math.max(2, Math.round(261*G.pct))), '170,245,235', 0.95*G.ha, 1.8, 8);
      say(G, 1.35, 1.15, 'left', '170,195,255', ['GRAVITATIONAL WAVE', 'STRAIN 1.0e-21', G.d < 0.03 ? 'MERGED' : 'INSPIRAL ' + pc(G)]);
    }
  };
}

// ---------- 27 エイ型宇宙船（海のエイの姿の船が、星の間を羽ばたく） ----------
function manta(){
  function wing(u, s, G){ var au = Math.abs(u), hn = (au - 0.13)/0.035, ld = 0.56 - 0.80*Math.pow(au, 1.7) + 0.2*Math.exp(-hn*hn), tr = -0.52 + 0.24*Math.pow(au, 0.55), z = tr + (ld - tr)*s, th = 0.17*Math.pow(1 - au, 1.6)*sin(PI*wiCl(s*0.9 + 0.08)), fl = 0.34*Math.pow(au, 1.6)*sin(G.e*0.0034 - au*1.7); return [u*1.32, th + fl, z, th]; }
  function view(v, G){ var q = wiRx(wiRy(wiRz(v, 0.10*sin(G.e*0.0012)), -0.42 + 0.16*sin(G.e*0.0007)), -0.98); q[1] += 0.14 + 0.05*sin(G.e*0.0017); return q; }
  return {name:'エイ型宇宙船', acc:'90,240,255', neb:['30,170,230','150,80,255'], scale:1.15,
    init:function(p){
      var r = p.r1; p.lo = p.r4 < 0.28; if (r < 0.24) { p.k = 0; p.u = Math.floor(p.r2*23)/11 - 1; p.s = p.r3; } else if (r < 0.46) { p.k = 0; p.u = p.r2*2 - 1; p.s = Math.floor(p.r3*8)/7; } else if (r < 0.60) { p.k = 5; p.u = p.r2*2 - 1; p.s = p.r3 < 0.6 ? 1 : 0; } else if (r < 0.76) { p.k = 1; p.u = p.r2*2 - 1; p.s = p.r3; } else if (r < 0.86) { p.k = 2; } else { p.k = 3; p.sd = p.r2 < 0.5 ? -1 : 1; p.g = [wiGauss(), wiGauss()]; }
    },
    pos:function(p, G){
      if (p.k === 2) { var t = p.r2; return view([0.09*t*sin(G.e*0.003 - t*5), 0.02 + 0.06*t*sin(G.e*0.0026 - t*4), -0.5 - t*1.15], G); }
      if (p.k === 3) { var q = (p.r3 + G.e*0.0016) % 1; p.t = q; return view([p.sd*0.3 + p.g[0]*(0.02 + 0.05*q), p.g[1]*(0.02 + 0.05*q), -0.42 - q*0.75], G); }
      var w = wing(p.u, p.s, G); if (p.lo) w[1] -= w[3]*1.5; return view(w, G);
    },
    col:function(p, v, G){
      if (p.k === 3) return C(wiMix([255,255,255], [70,160,255], p.t), 0.9*(1 - p.t), 1.5); if (p.k === 2) return C([170,220,255], 0.75*(1 - p.r2*0.6), 1);
      var pu = Math.max(0, 1 - Math.abs(((Math.abs(p.u) - G.e*0.0007) % 1 + 1) % 1 - 0.5)*5), c = wiMix(p.k === 5 ? [190,250,255] : [60,160,225], [150,255,235], pu); return C(c, (p.k === 5 ? 0.95 : p.k ? 0.3 : 0.5) + 0.4*pu, p.k === 5 ? 1.5 : 1.15);      // 体を光の帯が走る
    },
    under:function(G){ var a = G.gAll*G.hud; [-1, 1].forEach(function(s){ var q = P(view([s*0.3, 0, -0.46], G), G); wiGlow(G.cx, q[0], q[1], G.R*0.34, '90,190,255', 0.7*a); }); },
    over:function(G){
      [-1, 1].forEach(function(s){ var w = wing(s*0.2, 0.9, G), q = P(view([w[0], w[1] + 0.02, w[2]], G), G); ball(G, q[0], q[1], 9, '255,225,150', G.ha); });
      // 進み具合：矢印が左から順に灯って加速する
      var bb = bar(G, 16), n = 16, w = bb.w, y = bb.y, h = Math.min(0.075*G.R, w/n*0.6); for (var i = 0; i < n; i++) { var on = i/n < G.pct, x = bb.x + w*(i + 0.5)/n; path(G, [[x - h*0.6, y - h], [x + h*0.4, y], [x - h*0.6, y + h]], on ? '110,245,255' : '130,160,200', (on ? 0.95 : 0.25)*G.ha, 2.2, on && i/n > G.pct - 0.14 ? 9 : 0); }
      say(G, 1.35, 1.15, 'left', '140,245,255', ['STARSHIP  MANTA', 'CRUISE ' + (G.pct*0.92).toFixed(2) + ' c']);
    }
  };
}

// ---------- 28 宇宙都市（透明なドームの中に、光の塔がのびる） ----------
function city(){
  var TW = [[0,0,1.0,0.085]]; for (var r = 1; r < 4; r++) for (var i = 0, n = r*6 - 1; i < n; i++) { var a = i/n*T + r*0.4; TW.push([cos(a)*r*0.27, sin(a)*r*0.27, (0.86 - r*0.17)*(0.45 + 0.6*Math.abs(sin(i*2.9 + r*1.3))), 0.045 + 0.025*Math.abs(sin(i*5 + r))]); }
  var D = 1.06, Y = -0.42;
  function view(v, G){ return wiRx(wiRy(v, G.e*0.0003), 0.34); }
  return {name:'宇宙都市', acc:'255,200,130', neb:['255,150,90','70,120,255'], scale:1.15,
    init:function(p){
      var r = p.r1; if (r < 0.55) { p.k = 0; p.i = Math.floor(Math.pow(p.r2, 1.15)*TW.length); var t = TW[p.i], c = Math.floor(p.r3*4), sx = c === 0 || c === 3 ? -1 : 1, sz = c < 2 ? -1 : 1; p.f = p.r4 < 0.5 ? p.r3*4 % 1 : Math.ceil(p.r4*16)/16; var e = (p.r3*4 % 1)*2 - 1; p.x = t[0] + (p.r4 < 0.5 ? sx : c % 2 ? sx : e)*t[3]; p.z = t[1] + (p.r4 < 0.5 ? sz : c % 2 ? e : sz)*t[3]; p.warm = p.r2*97 % 1 < 0.5; }
      else if (r < 0.71) { p.k = 1; p.a = p.r2 < 0.6 ? Math.floor(p.r2/0.6*14)/14*T : p.r3*T; p.b = p.r2 < 0.6 ? p.r3*PI/2 : Math.floor(p.r4*4)/4*PI/2 + 0.05; }
      else if (r < 0.95) { p.k = 2; p.a = p.r2*T; p.q = p.r3 < 0.35 ? D : D*(1 - Math.pow((p.r3 - 0.35)/0.65, 1.0)); p.y = p.r3 < 0.35 ? (Math.floor(p.r4*3) - 1)*0.03 : -0.04 - (D - p.q)*0.62; }
      else { p.k = 3; p.a = p.r2*T; var ln = Math.floor(p.r3*3); p.q = 1.2 + ln*0.1; p.y = 0.12 + ln*0.16 + wiGauss()*0.006; }
    },
    pos:function(p, G){
      if (p.k === 0) { var t = TW[p.i], g = wiInout((G.e - 700 - Math.hypot(t[0], t[1])*1100)/1300); return view([p.x, Y + p.f*t[2]*g, p.z], G); }
      if (p.k === 1) return view([cos(p.a)*cos(p.b)*D, Y + sin(p.b)*D, sin(p.a)*cos(p.b)*D], G);
      if (p.k === 2) return view([cos(p.a)*p.q, Y + p.y, sin(p.a)*p.q], G);
      var a = p.a - G.e*0.0009; return view([cos(a)*p.q, Y + p.y, sin(a)*p.q], G);
    },
    col:function(p, v){ var zn = wiCl((v[2] + 1.1)/2.2); if (p.k === 0) return C(p.warm ? [255,205,130] : [130,215,255], 0.4 + 0.6*zn, 1.35); if (p.k === 1) return C([150,200,255], 0.2 + 0.35*zn, 1.0); if (p.k === 2) return C([170,185,230], 0.15 + 0.4*zn, 0.9); return C([255,130,110], 0.85, 1.5); },
    under:function(G){ var q = P(view([0, Y + 0.2, 0], G), G); wiGlow(G.cx, q[0], q[1], G.R*0.95, '255,165,90', 0.26*G.gAll*G.hud); },
    over:function(G){
      TW.forEach(function(t, i){ var g = wiInout((G.e - 700 - Math.hypot(t[0], t[1])*1100)/1300), h = Y + t[2]*g, w = t[3], Q = [[-1,-1],[1,-1],[1,1],[-1,1]], rgb = i % 2 ? '130,215,255' : '255,205,130', top = Q.map(function(c){ return P(view([t[0] + c[0]*w, h, t[1] + c[1]*w], G), G); }); if (g <= 0.01) return; path(G, top, rgb, 0.9*G.ha, 1.2, 0, true); Q.forEach(function(c, k){ var b = P(view([t[0] + c[0]*w, Y, t[1] + c[1]*w], G), G); wiLine(G.cx, b[0], b[1], top[k][0], top[k][1], rgb, 0.5*G.ha, G.dpr); }); if (!i) ball(G, (top[0][0] + top[2][0])/2, (top[0][1] + top[2][1])/2, 16, '255,225,170', G.ha); });
      // 進み具合：街の外側の環状線が灯っていく
      var f = function(m){ return sample(Math.max(2, Math.round(110*m)), function(t){ var a = t*m*T + PI/2; return P(wiRx([cos(a)*1.34, Y - 0.02, sin(a)*1.34], 0.34), G); }); }; path(G, f(1), '160,180,230', 0.2*G.ha, 1); var l = f(Math.max(0.02, G.pct)); path(G, l, '255,205,130', 0.95*G.ha, 2.4, 10); var h = l[l.length - 1]; ball(G, h[0], h[1], 14, '255,220,160', G.ha);
      say(G, 1.5, 1.0, 'left', '255,215,160', ['SPACE CITY  MUSUBU', 'TOWERS ' + Math.round(G.pct*TW.length) + ' / ' + TW.length, 'POWER ' + pc(G)]);
    }
  };
}

// ---------- 29 惑星直列（8つの惑星が、まっすぐ1列に並ぶ） ----------
function planets(){
  var L = [['水星',0.30,5,'200,190,180'],['金星',0.43,8,'255,220,150'],['地球',0.57,9,'100,180,255'],['火星',0.70,7,'255,120,80'],['木星',0.94,18,'255,205,150'],['土星',1.14,15,'240,215,150'],['天王星',1.31,11,'150,235,240'],['海王星',1.46,11,'100,130,255']];
  function view(v){ return wiRz(wiRx(v, 0.72), -0.2); }
  function ang(i, G){ return 0.35 + (i*2.1 + 1.2 + G.e*0.00045*(8 - i)*0.5)*G.un; }
  return {name:'惑星直列', acc:'255,220,140', neb:['255,190,90','60,100,255'], scale:1.2,
    init:function(p){ var r = p.r1; if (r < 0.14) { p.k = 0; var v = gv(), q = 0.15*Math.cbrt(p.r2); p.v = [v[0]*q, v[1]*q, v[2]*q]; } else if (r < 0.72) { p.k = 1; p.i = Math.floor(Math.pow(p.r2, 0.7)*8); p.a = p.r3*T; } else { p.k = 2; p.a = p.r2*T; p.q = 0.815 + wiGauss()*0.025; p.y = wiGauss()*0.014; } },
    frame:function(G){ G.un = 1 - wiInout((G.e - 500)/2600); },
    pos:function(p, G){ if (!p.k) return view(p.v); if (p.k === 1) { var q = L[p.i][1]; return view([cos(p.a)*q, 0, sin(p.a)*q]); } var a = p.a + G.e*0.0003; return view([cos(a)*p.q, p.y, sin(a)*p.q]); },
    col:function(p, v, G){ if (!p.k) return C([255,235,170], 0.9, 1.3); if (p.k === 2) return C([190,170,150], 0.5, 0.8); var d = ((ang(p.i, G) - p.a) % T + T) % T, tr = Math.exp(-d*1.5), c = L[p.i][3].split(',').map(Number); return C(c, 0.13 + 0.8*tr, 0.75 + 0.5*tr); },
    under:function(G){ var a = G.gAll*G.hud; wiGlow(G.cx, G.ox, G.oy, G.R*0.65, '255,190,80', 0.65*a); wiGlow(G.cx, G.ox, G.oy, G.R*0.14, '255,255,240', a); },
    over:function(G){
      var al = wiCl((0.06 - G.un)/0.06), e1 = P(view([cos(0.35)*1.75, 0, sin(0.35)*1.75]), G); if (al > 0) path(G, [[G.ox, G.oy], e1], '255,230,170', 0.75*al*G.ha, 1.6, 12);
      var sc = G.R/170/G.dpr;
      L.forEach(function(q, i){
        var a = ang(i, G), z = P(view([cos(a)*q[1], 0, sin(a)*q[1]]), G), r = q[2]*Math.max(0.55, Math.min(1.2, sc)), cx = G.cx; wiGlow(cx, z[0], z[1], r*2*G.dpr, q[3], 0.7*G.ha); cx.globalCompositeOperation = 'source-over'; var g = cx.createRadialGradient(z[0] - r*0.3*G.dpr, z[1] - r*0.3*G.dpr, 0, z[0], z[1], r*0.75*G.dpr); g.addColorStop(0, 'rgba(255,255,255,' + G.ha.toFixed(3) + ')'); g.addColorStop(0.45, 'rgba(' + q[3] + ',' + G.ha.toFixed(3) + ')'); g.addColorStop(1, 'rgba(20,20,50,' + G.ha.toFixed(3) + ')'); cx.fillStyle = g; cx.beginPath(); cx.arc(z[0], z[1], r*0.7*G.dpr, 0, T); cx.fill(); cx.globalCompositeOperation = 'lighter';
        if (i === 5) { cx.strokeStyle = 'rgba(255,235,190,' + (0.9*G.ha).toFixed(3) + ')'; cx.lineWidth = 1.8*G.dpr; cx.beginPath(); cx.ellipse(z[0], z[1], r*1.35*G.dpr, r*0.42*G.dpr, 0.35, 0, T); cx.stroke(); }
        // 進み具合：下に並んだ惑星の名前が順に灯る
        var on = G.pct >= (i + 0.6)/8, bb = bar(G, 22), x = bb.x + bb.w*(i + 0.5)/8, y = bb.y; dot(G, x, y, on ? 4 : 2.5, on ? q[3] : '130,140,180', (on ? 1 : 0.5)*G.ha); cx.globalCompositeOperation = 'source-over'; cx.font = (G.small ? 10 : 12)*G.dpr + 'px "Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(235,238,255,' + ((on ? 0.95 : 0.4)*G.ha).toFixed(3) + ')'; cx.fillText(q[0], x, y + 19*G.dpr); cx.textAlign = 'left'; cx.globalCompositeOperation = 'lighter';
      });
      say(G, 1.35, 1.2, 'left', '255,225,160', ['PLANETARY ALIGNMENT', 'SYNC ' + pc(G)]);
    }
  };
}

// ---------- 30 ビッグバン（1つの点から宇宙が生まれ、銀河の網になる） ----------
function bigbang(){
  var ND = []; for (var i = 0; i < 30; i++) { var y = 1 - 2*(i + 0.5)/30, r = Math.sqrt(1 - y*y), a = i*2.39996, q = 0.45 + 0.75*((i*0.618) % 1); ND.push([cos(a)*r*q, y*q, sin(a)*r*q]); }
  var LK = []; ND.forEach(function(n, i){ ND.map(function(m, j){ return [Math.hypot(n[0] - m[0], n[1] - m[1], n[2] - m[2]), j]; }).sort(function(a, b){ return a[0] - b[0]; }).slice(1, 4).forEach(function(o){ if (o[1] > i || Math.random() < 0.3) LK.push([i, o[1]]); }); });
  return {name:'ビッグバン', acc:'255,235,200', neb:['150,110,255','255,150,90'], scale:1.15,
    init:function(p){ if (p.r1 < 0.2) { p.k = 0; var n = ND[Math.floor(p.r2*30)], g = 0.032; p.v = [n[0] + wiGauss()*g, n[1] + wiGauss()*g, n[2] + wiGauss()*g]; } else if (p.r1 < 0.88) { p.k = 1; var l = LK[Math.floor(p.r2*LK.length)], m = wiMix(ND[l[0]], ND[l[1]], p.r3), s = 0.012 + 0.014*sin(p.r3*PI); p.v = [m[0] + wiGauss()*s, m[1] + wiGauss()*s, m[2] + wiGauss()*s]; } else { p.k = 2; var d = gv(); p.v = d.map(function(x){ return x*(0.3 + p.r2*1.1); }); } p.d = gv(); },
    frame:function(G){ var e = G.e - 1150; G.x = e <= 0 ? 0 : wiEase(e/1900); G.web = wiInout((G.e - 1500)/1500); G.fl = e > 0 ? Math.exp(-e/380) : 0; G.ry = G.e*0.00035; },
    pos:function(p, G){ var s = G.x*1.02 + 0.012, b = G.x*(0.5 + p.r4*0.75), w = G.web, v = [p.d[0]*b*(1 - w) + p.v[0]*s*w, p.d[1]*b*(1 - w) + p.v[1]*s*w, p.d[2]*b*(1 - w) + p.v[2]*s*w]; return wiRx(wiRy(v, G.ry), 0.3); },
    col:function(p, v, G){ var zn = wiCl((v[2] + 1.2)/2.4), c = p.k === 0 ? [255,225,170] : p.k === 1 ? wiMix([170,110,255], [90,170,255], p.r4) : [255,140,150]; return C(wiMix([255,250,240], c, wiCl(G.x*1.3)), (p.k === 0 ? 0.6 : 0.5) + 0.4*zn, p.k === 0 ? 1.4 : 1.35); },
    under:function(G){ var a = G.gAll*G.hud; wiGlow(G.cx, G.ox, G.oy, G.R*(0.3 + 0.12*sin(G.e*0.02)), '255,245,225', (1 - G.x)*a); if (G.fl > 0.01) { wiGlow(G.cx, G.ox, G.oy, G.R*3, '255,240,225', G.fl*a); wiArc(G.cx, G.ox, G.oy, G.R*2.4*G.x, 0, T, '255,230,200', G.fl*a, 3*G.dpr); } },
    over:function(G){
      if (G.web > 0.4) { var s = G.x*1.02, A = ND.map(function(n){ return P(wiRx(wiRy([n[0]*s, n[1]*s, n[2]*s], G.ry), 0.3), G); }), w0 = (G.web - 0.4)/0.6; LK.forEach(function(l){ wiLine(G.cx, A[l[0]][0], A[l[0]][1], A[l[1]][0], A[l[1]][1], '170,140,255', 0.3*w0*G.ha, G.dpr); }); A.forEach(function(q){ ball(G, q[0], q[1], 11, '255,215,160', 0.7*w0*G.ha); }); }
      // 進み具合：宇宙の歴史の年表
      var bb = bar(G, 22), x = bb.x + bb.w*0.05, w = bb.w*0.9, y = bb.y, M = [[0,'誕生'],[0.34,'38万年'],[0.67,'92億年'],[1,'138億年']]; wiLine(G.cx, x, y, x + w, y, '190,180,230', 0.25*G.ha, 1.4*G.dpr); path(G, [[x, y], [x + w*G.pct, y]], '255,225,170', 0.95*G.ha, 2.4, 10); ball(G, x + w*G.pct, y, 13, '255,230,190', G.ha);
      M.forEach(function(m){ var on = G.pct >= m[0] - 0.01, cx = G.cx; dot(G, x + w*m[0], y, 3, on ? '255,235,195' : '150,150,190', G.ha); cx.globalCompositeOperation = 'source-over'; cx.font = (G.small ? 10 : 12)*G.dpr + 'px "Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(255,240,220,' + ((on ? 0.95 : 0.45)*G.ha).toFixed(3) + ')'; cx.fillText(m[1], x + w*m[0], y + 20*G.dpr); cx.textAlign = 'left'; cx.globalCompositeOperation = 'lighter'; });
      say(G, 1.4, 1.1, 'left', '255,230,195', ['BIG BANG', 'EXPANSION x' + (1 + G.x*1100).toFixed(0)]);
    }
  };
}

[saturn, pulsar, wormhole, supernova, dyson, comet, fishStars, station, elevator, binary, sun, aurora, tesseract, rocket, moon, gwave, manta, city, planets, bigbang].forEach(function(f){ WI_DESIGNS.push(f()); });
})();
