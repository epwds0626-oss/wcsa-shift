/* 来客予測と仕込みの目安【R8.12.26】
   本店・マルコ共通。画面にもデータベースにも触らない計算だけのファイル。
   1. ふだんの客数：直近10週の似た日（同じ曜日。祝日は日曜）の平均。新しい週ほど重くみる
   2. 来客数＝予約＋ウォークイン。ウォークインは、似た日の「客数−予約」の平均。D.beta は予約が1人多い日に来客が何人増えるか
      （本店は1。席の少ないマルコは、予約が多いとウォークインが入りきらないので0.5）
   3. 雨：雨の日に実際に減った割合を学んで掛ける
   4. 年末年始・GW・お盆：前年の同じ日が、その頃のふだんの日の何倍だったかを掛ける
   5. 料理：1人あたりの出数 × 予測した人数。ぶれの分を足し、5日に4日は足りる量にする
   sales={YYYYMMDD:{cust}} rsv={YYYY-MM-DD:その日の予約} food={YYYYMMDD:{n,q}} wx={YYYY-MM-DD:{p}} isHol=function(Date) */
(function (root) {
  'use strict';
  var DAY = 864e5, WEEKS = 10, HALF = 28, OPT = { beta: 1, rain: true, season: true };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dateOf(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function add(k, n) { var d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); }
  function k8(k) { return k.replace(/-/g, ''); }
  function num(v) { return +v || 0; }
  function clip(v, a, b) { return Math.min(b, Math.max(a, v)); }

  // ---- 予約 ----
  // シフトのカレンダーと同じ数え方：朝の一覧（_pdf）＋そのあとのウェブ予約−そのあとのキャンセル
  function rsvList(day) {
    if (!day) return [];
    var pdf = day._pdf, cx = day._cx || {}, ids = {}, out = [];
    var web = Object.keys(day).filter(function (k) { return k.charAt(0) !== '_' && day[k]; }).map(function (k) { return day[k]; });
    if (!(pdf && pdf.list)) return web;
    pdf.list.forEach(function (r) { out.push(r); if (r.id) ids[r.id] = 1; });
    web.forEach(function (w) { if (!(w.id && ids[w.id]) && num(w.at) > num(pdf.at)) out.push(w); });
    return out.filter(function (r) { return !(r.id && cx[r.id] && cx[r.id] > num(pdf.at)); });
  }
  function rsvSum(list) {
    var s = { g: 0, n: 0, lunch: 0, dinner: 0, to: 0, big: 0 };
    list.forEach(function (r) {
      if (r.to) { s.to++; return; }
      var n = num(r.n); s.g++; s.n += n; if (n >= 8) s.big++;
      if (parseInt(r.t, 10) >= 16) s.dinner += n; else s.lunch += n;
    });
    return s;
  }
  function webN(day) {
    return Object.keys(day || {}).filter(function (k) { return k.charAt(0) !== '_' && day[k] && !day[k].to; }).reduce(function (a, k) { return a + num(day[k].n); }, 0);
  }

  // ---- 日の種類 ----
  function dowOf(k, D) { var d = dateOf(k); return D.isHol && D.isHol(d) ? 0 : d.getDay(); }
  function custOf(k, D) { return num((D.sales[k8(k)] || {}).cust); }
  function season(k) { var m = k.slice(5); return m >= '12-30' || m <= '01-05' || (m >= '04-29' && m <= '05-06') || (m >= '08-10' && m <= '08-16'); }
  function similar(k, last, D, noSeason) {   // last までの似た日
    var w = dowOf(k, D), out = [];
    for (var i = 0; i < WEEKS * 7; i++) {
      var x = add(last, -i); if (dowOf(x, D) !== w || (noSeason && season(x))) continue;
      var c = custOf(x, D); if (c > 0) out.push({ k: x, c: c, w: Math.pow(0.5, i / HALF) });
    }
    return out;
  }
  function wavg(a, f) { var s = 0, t = 0; a.forEach(function (x) { var v = f(x); if (v == null) return; s += v * x.w; t += x.w; }); return t ? s / t : null; }
  function closedLike(k, last, D) {          // 直近6週の同じ曜日が、ほとんど休みだったか
    var w = dateOf(k).getDay(), n = 0, open = 0;
    for (var i = 0; i < 42; i++) { var x = add(last, -i); if (dateOf(x).getDay() !== w) continue; n++; if (custOf(x, D) > 0) open++; }
    return n > 0 && open * 2 < n;
  }

  // ふだんの客数（雨・予約・季節を見ない）
  function baseOf(k, last, D) {
    var s = similar(k, last, D, true);
    if (s.length < 3) {                      // 少ない曜日は、平日どうし・土日どうしで補う
      var off = function (x) { var w = dowOf(x, D); return w === 0 || w === 6; }, o = off(k);
      for (var i = 0; i < 56; i++) { var x = add(last, -i), c = custOf(x, D); if (c > 0 && off(x) === o && dowOf(x, D) !== dowOf(k, D) && !season(x)) s.push({ k: x, c: c, w: 0.25 * Math.pow(0.5, i / HALF) }); }
    }
    return { v: wavg(s, function (x) { return x.c; }), s: s };
  }
  function learnRain(last, D) {              // 雨の日（1日5mm以上）は、ふだんの何倍か
    var a = 0, b = 0, n = 0;
    for (var i = 0; i < 84; i++) {
      var x = add(last, -i), w = D.wx && D.wx[x], c = custOf(x, D);
      if (!(c > 0) || !w || !(num(w.p) >= 5) || season(x)) continue;
      var m = baseOf(x, add(x, -1), D).v; if (!m) continue; a += c; b += m; n++;
    }
    return { f: n && b ? clip(1 + (a / b - 1) * n / (n + 5), 0.6, 1.05) : 1, n: n };
  }
  function seasonX(k, sales, D) {            // 前年の同じ日 ÷ 前年のその頃のふだんの日
    var a = k.split('-'), py = (+a[0] - 1) + '-' + a[1] + '-' + a[2], P = { sales: sales, isHol: D.isHol };
    var c = custOf(py, P); if (!(c > 0)) return null;
    var w = dowOf(py, P), off = w === 0 || w === 6, s = 0, n = 0;
    for (var i = -42; i <= 42; i++) { var x = add(py, i), xw = dowOf(x, P), v = custOf(x, P); if (v > 0 && !season(x) && (xw === 0 || xw === 6) === off) { s += v; n++; } }
    return n >= 4 ? clip(c / (s / n), 0.5, 3) : null;
  }
  // 予約は日が近づくほど増える。lead日前の時点で、最終の何割が入っているか（ウェブ予約の受付時刻から学ぶ）
  function share(lead, k, D) {
    if (lead <= 0) return 1;
    var a = 0, b = 0;
    Object.keys(D.rsv || {}).forEach(function (d) {
      if (d >= k) return; var day = D.rsv[d], lim = dateOf(d).getTime() - (lead - 1) * DAY - 7 * 36e5;
      Object.keys(day).forEach(function (id) { var r = day[id]; if (id.charAt(0) === '_' || !r || r.to || !r.at) return; b += num(r.n); if (r.at <= lim) a += num(r.n); });
    });
    return b >= 60 ? clip(a / b, 0.1, 1) : clip(1 - 0.12 * lead, 0.3, 1);
  }

  // k の予測。today より前の記録だけを使う
  function predict(k, today, D, opt) {
    opt = Object.assign({}, OPT, D.beta != null ? { beta: D.beta } : {}, opt || {});
    var last = add(today, -1), lead = Math.max(0, Math.round((dateOf(k) - dateOf(today)) / DAY));
    var b = baseOf(k, last, D), day = (D.rsv || {})[k], sum = rsvSum(rsvList(day)), why = [];
    if (b.v == null) return { none: true, rsv: sum };
    var v = b.v;
    if (opt.season && season(k)) {
      var sx = seasonX(k, D.sales, D), from = '前年の同じ日';
      if (sx == null && D.sales2) { sx = seasonX(k, D.sales2, D); from = '本店の前年の同じ日'; }
      if (sx != null) { v *= sx; why.push({ t: from + 'から', d: v - b.v }); }
      else why.push({ t: '年末年始・大型連休の記録がなく、参考値', d: 0, weak: true });
    }
    var w = D.wx && D.wx[k];
    if (opt.rain && w && num(w.p) >= 5) { var r = D._rain && D._rain.last === last ? D._rain : (D._rain = Object.assign(learnRain(last, D), { last: last })); if (r.n >= 3) { why.push({ t: '雨', d: v * r.f - v }); v *= r.f; } }
    // 予約：ふだんのその曜日の予約と比べる。朝の一覧がまだ来ていない日は、ウェブ予約だけで比べる
    var hasPdf = !!(day && day._pdf), pdfShop = Object.keys(D.rsv || {}).some(function (x) { return D.rsv[x] && D.rsv[x]._pdf; });
    var keys = Object.keys(D.rsv || {}).sort(), r0 = null, got = 0;
    if (keys.length && opt.beta) {
      r0 = wavg(b.s, function (x) { if (x.k < keys[0]) return null; got++; var y = D.rsv[x.k]; return pdfShop && !hasPdf ? webN(y) : rsvSum(rsvList(y)).n; });
      if (got >= 3) { r0 *= share(lead, today, D); var dr = opt.beta * ((pdfShop && !hasPdf ? webN(day) : sum.n) - r0); v += dr; why.push({ t: '予約がふだんより' + (dr >= 0 ? '多い' : '少ない'), d: dr }); }
    }
    var top = 0; Object.keys(D.sales).forEach(function (x) { top = Math.max(top, num(D.sales[x] && D.sales[x].cust)); });
    v = Math.max(Math.min(v, top || v), sum.n, 1);   // これまでで一番多かった日は超えない
    return { n: v, walk: Math.max(0, v - sum.n), base: b.v, rsv: sum, phone: pdfShop && !hasPdf, why: why, days: b.s.length, closed: closedLike(k, last, D), lead: lead, season: season(k), rain: !!(w && num(w.p) >= 5) };
  }

  // 過去の日を「前日までの記録だけ」で予測し、実際と比べる
  function backtest(today, D, span, opt) {
    var out = [];
    for (var i = 1; i <= (span || 42); i++) {
      var k = add(today, -i), c = custOf(k, D); if (!(c > 0)) continue;
      var p = predict(k, k, D, opt); if (p.none) continue;
      out.push({ k: k, c: c, p: p.n, base: p.base });
    }
    return out;
  }
  function errOf(bt) { var s = 0, c = 0; bt.forEach(function (x) { s += Math.abs(x.p - x.c); c += x.c; }); return bt.length ? { mae: s / bt.length, pct: s / c, n: bt.length } : null; }
  function rangeOf(p, bt) {                  // 5日に4日は入る幅
    var r = bt.map(function (x) { return x.c / x.p; }).sort(function (a, b) { return a - b; });
    if (r.length < 10) return { lo: p.n * 0.7, hi: p.n * 1.3 };
    var q = function (z) { return r[Math.round((r.length - 1) * z)]; };
    return { lo: Math.max(p.rsv.n, p.n * Math.min(1, q(0.1))), hi: p.n * Math.max(1, q(0.9)) };
  }

  // 料理ごとの仕込み目安
  function dishes(k, today, D, n, cv) {
    var last = add(today, -1), w0 = dowOf(k, D), off = w0 === 0 || w0 === 6, C = 0, T = {}, last14 = {}, nd = 0;
    for (var i = 0; i < 56; i++) {
      var x = add(last, -i), f = (D.food || {})[k8(x)], c = custOf(x, D); if (!f || !(c > 0)) continue; nd++;
      var w = dowOf(x, D), ww = Math.pow(0.5, i / HALF) * (((w === 0 || w === 6) === off) ? 1 : 0.4); C += c * ww;
      (f.n || []).forEach(function (nm, j) { var q = num((f.q || [])[j]); T[nm] = (T[nm] || 0) + q * ww; if (i < 14 && q) last14[nm] = 1; });
    }
    if (nd < 7 || !C) return null;
    return Object.keys(T).filter(function (nm) { return last14[nm]; }).map(function (nm) {
      var m = T[nm] / C * n; return { name: nm, avg: m, p80: Math.ceil(m + 0.84 * Math.sqrt(1.3 * m + Math.pow(cv * m, 2)) - 0.5) };
    }).filter(function (r) { return r.avg >= 0.8; }).sort(function (a, b) { return b.p80 - a.p80 || b.avg - a.avg; });
  }

  // 予約であらかじめ決まっているコース・要望（名前は持たない）
  function booked(list) {
    var c = {}, al = 0;
    list.forEach(function (r) {
      if (/アレルギ|食べられ|除去/.test(String(r.note || '')) && !/アレルギー[^、。\/]{0,6}(なし|無し|ない|ありません)/.test(r.note)) al++;
      var t = String(r.course || '').replace(/\s+/g, ' ').trim(); if (!t) return;
      var x = c[t] || (c[t] = { t: t, g: 0, n: 0 }); x.g++; x.n += num(r.n);
    });
    return { courses: Object.keys(c).map(function (t) { return c[t]; }).sort(function (a, b) { return b.n - a.n; }), allergy: al };
  }

  var api = { predict: predict, backtest: backtest, errOf: errOf, rangeOf: rangeOf, dishes: dishes, booked: booked, rsvList: rsvList, rsvSum: rsvSum, keyOf: keyOf, dateOf: dateOf, add: add };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Forecast = api;
})(typeof window !== 'undefined' ? window : this);
