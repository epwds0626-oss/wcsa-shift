/* 来客予測と仕込みの目安【R8.12.26】
   本店・マルコ共通。画面にもデータベースにも触らない計算だけのファイル。
   1. ふだんの客数：直近10週の似た日（同じ曜日。祝日は日曜）の平均。新しい週ほど重くみる
   2. 来客数＝予約＋ウォークイン。ウォークインは、似た日の「客数−予約」の平均。D.beta は予約が1人多い日に来客が何人増えるか
      （本店は1。席の少ないマルコは、予約が多いとウォークインが入りきらないので0.5）
   3. 雨：雨の日に実際に減った割合を学んで掛ける
   4. 年末年始・GW・お盆：前年の同じ日の客数に、今年の勢い（昨対）を掛ける
   5. 料理：1人あたりの出数 × 予測した人数。ぶれの分を足し、5日に4日は足りる量にする
   sales={YYYYMMDD:{cust}} rsv={YYYY-MM-DD:その日の予約} food={YYYYMMDD:{n,q}} wx={YYYY-MM-DD:{p}} isHol=function(Date)
   status={YYYY-MM-DD:'closed'|'lunch'|'open'}（シフトのカレンダーの営業区分。無くても動く） lunchAdj=true ならランチのみの日を分けて計算（本店） */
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
  function stOf(k, D) { return (D.status || {})[k] || ''; }
  function lunchDay(k, D) { return !!D.lunchAdj && stOf(k, D) === 'lunch'; }
  // ランチのみの日は、昼も夜も営業する同じ曜日の何倍の客数か（直近26週から学ぶ。記録が少ないうちは0.7に寄せる）
  function lunchRate(last, D) {
    var L = D._lun || (D._lun = {}); if (L[last]) return L[last];
    var a = 0, b = 0, n = 0;
    for (var i = 0; i < 182; i++) {
      var x = add(last, -i), c = custOf(x, D); if (!(c > 0) || !lunchDay(x, D) || season(x)) continue;
      var s = 0, m = 0;
      for (var j = 1; j <= 70; j++) { var y = add(x, -j), v = custOf(y, D); if (v > 0 && dowOf(y, D) === dowOf(x, D) && !lunchDay(y, D) && !season(y)) { s += v; m++; } }
      if (m >= 3) { a += c; b += s / m; n++; }
    }
    return L[last] = clip(n ? (a / b * n + 0.7 * 5) / (n + 5) : 0.7, 0.4, 1);
  }
  function fit(c, x, k, last, D) {           // x の日の客数 c を、k の日の営業区分（昼だけ／昼と夜）にそろえる
    var a = lunchDay(x, D), b = lunchDay(k, D); if (a === b) return c;
    var f = lunchRate(last, D); return b ? c * f : c / f;
  }
  function season(k) { var m = k.slice(5); return m >= '12-28' || m <= '01-05' || (m >= '04-29' && m <= '05-06') || (m >= '08-10' && m <= '08-16'); }
  function similar(k, last, D, noSeason) {   // last までの似た日
    var w = dowOf(k, D), out = [];
    for (var i = 0; i < WEEKS * 7; i++) {
      var x = add(last, -i); if (dowOf(x, D) !== w || (noSeason && season(x))) continue;
      var c = custOf(x, D); if (c > 0) out.push({ k: x, c: fit(c, x, k, last, D), w: Math.pow(0.5, i / HALF) });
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
      for (var i = 0; i < 56; i++) { var x = add(last, -i), c = custOf(x, D); if (c > 0 && off(x) === o && dowOf(x, D) !== dowOf(k, D) && !season(x)) s.push({ k: x, c: fit(c, x, k, last, D), w: 0.25 * Math.pow(0.5, i / HALF) }); }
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
  // 年末年始など：前年の同じ日の客数 × 今年の勢い（直近6週の1日平均 ÷ 前年の同じ6週の1日平均）
  function seasonV(k, last, sales, D, same) {
    var yr = function (x) { var a = x.split('-'); return (+a[0] - 1) + '-' + a[1] + '-' + a[2]; }, P = { sales: sales };
    var c = custOf(yr(k), P); if (!(c > 0)) return null;
    var avg = function (S, f) { var t = 0, n = 0; for (var i = 0; i < 42; i++) { var x = add(last, -i); if (season(x)) continue; var v = custOf(f ? yr(x) : x, S); if (v > 0) { t += v; n++; } } return n >= 10 ? t / n : null; };
    var a = avg(D), b = avg(P, true); if (!a || !b) return null;
    if (same) {                              // 昼だけ／昼と夜の違いをそろえる
      var c0 = c, top = c; c = fit(c, yr(k), k, last, D);
      if (c > c0) {                          // 夜の分を足す時は、前年のその前後2日の最多を超えない
        for (var j = -2; j <= 2; j++) top = Math.max(top, custOf(add(yr(k), j), P));
        c = Math.min(c, top);
      }
    }
    return c * (same ? clip(a / b, 0.6, 1.4) : a / b);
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
    if (stOf(k, D) === 'closed') return { n: sum.n, walk: 0, base: b.v || 0, rsv: sum, phone: false, why: [], days: 0, closed: true, off: true, lead: lead, season: season(k), rain: false };
    if (b.v == null) return { none: true, rsv: sum };
    var v = b.v;
    var sx = null;
    if (opt.season && season(k)) {
      sx = seasonV(k, last, D.sales, D, true); var from = '前年の同じ日の客数を元に計算';
      if (sx == null && D.sales2) { sx = seasonV(k, last, D.sales2, D, false); from = '本店の前年の同じ日を元に計算（参考値）'; }
      if (sx != null) {
        // 仕事納め・仕事始めの前後は、前年と平日・土日が違うと客数も変わる。ふだんのその曜日との中間にする
        var md = k.slice(5), off = function (x) { var z = dowOf(x, D); return z === 0 || z === 6; }, ly = (+k.slice(0, 4) - 1) + k.slice(4);
        if ((md === '12-28' || md === '01-04' || md === '01-05') && off(k) !== off(ly)) { sx = (sx + b.v) / 2; from += '。前年と平日・土日が違うため、ふだんとの中間'; }
        v = sx; why.push({ t: from + (lunchDay(k, D) ? '（ランチのみの分に直す）' : ''), d: v - b.v });
      }
      else why.push({ t: '年末年始・大型連休の記録がなく、参考値', d: 0, weak: true });
    }
    var w = D.wx && D.wx[k];
    if (opt.rain && w && num(w.p) >= 5) { var r = D._rain && D._rain.last === last ? D._rain : (D._rain = Object.assign(learnRain(last, D), { last: last })); if (r.n >= 3) { why.push({ t: '雨', d: v * r.f - v }); v *= r.f; } }
    // 予約：ふだんのその曜日の予約と比べる。朝の一覧がまだ来ていない日は、ウェブ予約だけで比べる
    var hasPdf = !!(day && day._pdf), pdfShop = Object.keys(D.rsv || {}).some(function (x) { return D.rsv[x] && D.rsv[x]._pdf; });
    var keys = Object.keys(D.rsv || {}).sort(), r0 = null, got = 0;
    if (keys.length && opt.beta) {
      r0 = wavg(b.s, function (x) { if (x.k < keys[0]) return null; got++; var y = D.rsv[x.k]; return pdfShop && !hasPdf ? webN(y) : rsvSum(rsvList(y))[lunchDay(k, D) ? 'lunch' : 'n']; });
      if (got >= 3) { r0 *= share(lead, today, D) * (sx != null && b.v ? Math.max(1, v / b.v) : 1); var dr = opt.beta * ((pdfShop && !hasPdf ? webN(day) : sum.n) - r0); v += dr; why.push({ t: '予約がふだんより' + (dr >= 0 ? '多い' : '少ない'), d: dr }); }
    }
    var top = 0; Object.keys(D.sales).forEach(function (x) { top = Math.max(top, num(D.sales[x] && D.sales[x].cust)); });
    if (top && v > top) why.push({ t: 'これまでの最多（' + top + '人）で頭打ち', d: top - v });
    v = Math.max(Math.min(v, top || v), sum.n, 1);   // これまでで一番多かった日は超えない
    return { n: v, walk: Math.max(0, v - sum.n), base: b.v, rsv: sum, phone: pdfShop && !hasPdf, why: why, days: b.s.length, lunch: lunchDay(k, D), closed: !stOf(k, D) && closedLike(k, last, D), lead: lead, season: season(k), rain: !!(w && num(w.p) >= 5) };
  }

  // 過去の日を「前日までの記録だけ」で予測し、実際と比べる
  function backtest(today, D, span, opt) {
    var out = [];
    for (var i = 1; i <= (span || 42); i++) {
      var k = add(today, -i), c = custOf(k, D); if (!(c > 0)) continue;
      var p = predict(k, k, D, opt); if (p.none || p.off) continue;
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

  // ---- 白ご飯・シャリ・お吸い物・漬物（本店） ----
  // 料理1食に付く数 [白ご飯, シャリ, お吸い物, 漬物]。レジの料理名から決める。違う料理は own（仕込み画面の設定）で直せる
  var SIDES = ['白ご飯', 'シャリ', 'お吸い物', '漬物'];
  // 漬物1人前の枚数：大根2枚（半月）・人参1枚（半月）・きゅうり1枚（斜め切り）【社長の指定 R8.12.26】
  // 3つ目は1本から取れる枚数。一般的な大きさ（大根 約1kg・人参 約150g・きゅうり 約100g）を5mm厚で切り、両端を除いた目安。
  // per（仕込み画面の設定 cut0〜cut2）があれば、そちらを使う。本数は半本単位で切り上げる
  var PICKLES = [['大根', 2, 100], ['人参', 1, 50], ['きゅうり', 1, 35]];
  // 食数を仕込みの単位に直す（Musubuのノートより：1人前200g、米1升＝炊き上がり3.3kg、シャリは合わせ酢10%、お吸い物は35客＝5合玉8杯）
  // 米は5合単位で切り上げる。j：0＝白ご飯 1＝シャリ 2＝お吸い物
  var AMOUNT = [200, 200, 205];
  function amount(j, n, per) {
    if (!(n > 0) || j > 2) return '';
    var g = n * (num((per || {})['p' + j]) || AMOUNT[j]);
    if (j === 2) return '5合玉' + Math.ceil(g / 900) + '杯';
    var go = Math.ceil(g / (j ? 363 : 330) / 5) * 5;
    return '米' + (go >= 10 ? Math.floor(go / 10) + '升' : '') + (go % 10 ? '5合' : '') + (j ? '＋合わせ酢' + go * 33 + 'g' : '');
  }
  function pickles(n, per) {
    return PICKLES.map(function (p, j) { var s = p[1] * n, c = num((per || {})['cut' + j]) || p[2]; return p[0] + s + '枚（' + Math.ceil(s / c * 2) / 2 + '本）'; }).join('・');
  }
  function sideOf(name, own) {
    if (own && own[name]) return own[name];
    var n = String(name).normalize('NFKC');
    if (/^T\.?O|テイクアウト|弁当/i.test(n)) return [0, 0, 0, 0];
    if (/雑炊/.test(n)) return [0.5, 0, 0, 0];                   // 〆の雑炊・お茶漬け・丼も、炊いたご飯を使う
    if (/茶漬/.test(n) || /^〆.*丼/.test(n)) return [1, 0, 0, 0];
    if (/^〆/.test(n)) return [0, 0, 0, 0];
    if (/ごはん大盛/.test(n)) return [0.5, 0, 0, 0];
    if (/単品ごはん/.test(n)) return [1, 0, 0, 0];
    if (/ごはんセット/.test(n)) return [1, 0, 1, 1];
    if (/はまなす膳|ばらちらし/.test(n)) return [0, 1, 1, 1];     // 鮨の膳
    if (/御膳|膳( |$|\()/.test(n) || /天丼|うな丼/.test(n)) return [1, 0, 1, 1];
    if (/丼/.test(n)) return [0, 1, 1, 1];                        // 刺身の丼
    return [0, 0, 0, 0];
  }
  function sideSum(k, D) {
    var f = (D.food || {})[k8(k)]; if (!f) return null;
    var t = [0, 0, 0, 0]; (f.n || []).forEach(function (nm, i) { sideOf(nm, D.own).forEach(function (v, j) { t[j] += v * num((f.q || [])[i]); }); });
    return t;
  }
  function sideRate(k, last, D) {            // 1人あたりの数（直近8週。平日どうし・土日どうしを重くみる）
    var w0 = dowOf(k, D), off = w0 === 0 || w0 === 6, C = 0, t = [0, 0, 0, 0], n = 0;
    for (var i = 0; i < 56; i++) {
      var x = add(last, -i), q = sideSum(x, D), c = custOf(x, D); if (!q || !(c > 0)) continue; n++;
      var w = dowOf(x, D), ww = Math.pow(0.5, i / HALF) * (((w === 0 || w === 6) === off) ? 1 : 0.4); C += c * ww;
      q.forEach(function (v, j) { t[j] += v * ww; });
    }
    return n >= 7 && C ? t.map(function (v) { return v / C; }) : null;
  }
  // first：5日に4日は使い切れる量（最初に作る量） avg：見込み max：5日に4日は足りる量
  function sides(k, today, D, n) {
    var r = sideRate(k, add(today, -1), D); if (!r) return null;
    var key = 'side' + today, z = D[key];
    if (!z) {
      z = D[key] = [[], [], [], []];
      for (var i = 1; i <= 42; i++) {
        var x = add(today, -i), a = sideSum(x, D); if (!a || !(custOf(x, D) > 0)) continue;
        var p = predict(x, x, D), q = p.none || p.off ? null : sideRate(x, add(x, -1), D); if (!q) continue;
        a.forEach(function (v, j) { if (q[j] * p.n >= 3) z[j].push(v / (q[j] * p.n)); });
      }
      z.forEach(function (l) { l.sort(function (a, b) { return a - b; }); });
    }
    return SIDES.map(function (nm, j) {
      var m = r[j] * n, l = z[j], at = function (v, d) { return l.length >= 10 ? l[Math.round((l.length - 1) * v)] : d; };
      return { name: nm, first: Math.round(m * Math.min(1, at(0.2, 0.7))), avg: Math.round(m), max: Math.round(m * Math.max(1, at(0.8, 1.3))) };
    });
  }

  // 漬物の手順【社長の指定 R8.12.26】：塩漬け1日 → 洗ってぬか漬け1日 → 提供前にカット。だから提供の2日前に本数を決める
  // 丸のまま漬ける本数は途中で足せないので「多い日」、カットは足せるので「最初に作る」数で始める
  function pickleWhole(n, per) {
    return PICKLES.map(function (p, j) { var c = num((per || {})['cut' + j]) || p[2]; return p[0] + Math.ceil(p[1] * n / c * 2) / 2 + '本'; }).join('・');
  }
  function pickleSteps(k, today, D, per) {   // k の日にやる3つの作業
    return [['塩漬け', 2], ['洗って、ぬか漬け', 1], ['提供前にカット', 0]].map(function (s) {
      var d = add(k, s[1]), p = predict(d, today, D), out = { step: s[0], day: d, ahead: s[1] };
      if (p.none) return out;
      if (p.off || (p.closed && !p.rsv.n)) { out.closed = true; return out; }
      var x = sides(d, today, D, p.n); if (!x) return out;
      out.first = x[3].first; out.avg = x[3].avg; out.max = x[3].max;
      out.text = s[1] ? pickleWhole(x[3].max, per) : pickles(x[3].first, per);
      return out;
    });
  }

  // ---- 祝日（autoshift.js と同じ決まり。LINEの方でも使うため、ここにも持つ） ----
  var _hol = {};
  function isHoliday(d) {
    var y = d.getFullYear();
    if (!_hol[y]) {
      var h = {}, set = function (m, n) { h[keyOf(new Date(y, m, n))] = 1; }, mon = function (m, n) { return 1 + (8 - new Date(y, m, 1).getDay()) % 7 + (n - 1) * 7; };
      [[0, 1], [1, 11], [1, 23], [3, 29], [4, 3], [4, 4], [4, 5], [7, 11], [10, 3], [10, 23], [0, mon(0, 2)], [6, mon(6, 3)], [8, mon(8, 3)], [9, mon(9, 2)]].forEach(function (a) { set(a[0], a[1]); });
      var e = function (b) { return Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)); }; set(2, e(20.8431)); set(8, e(23.2488));
      Object.keys(h).sort().forEach(function (k) { if (dateOf(k).getDay() !== 0) return; var n = add(k, 1); while (h[n]) n = add(n, 1); h[n] = 1; });
      _hol[y] = h;
    }
    return !!_hol[y][keyOf(d)];
  }

  // 予約であらかじめ決まっている料理（ウェブ予約のコース欄「料理名 ¥値段: 3名様分 / …」）と、アレルギーの記載。名前は持たない
  function booked(day) {
    var web = {}, c = {}, al = 0; day = day || {};
    Object.keys(day).forEach(function (k) { var r = day[k]; if (k.charAt(0) !== '_' && r && r.id) web[r.id] = r; });
    rsvList(day).forEach(function (r) {
      var w = (r.id && web[r.id]) || {}, note = String(r.note || '') + ' ' + String(w.note || '');
      if (/アレルギ|食べられな|除去/.test(note) && !/アレルギー?[^、。\/]{0,6}(なし|無し|無い|ない|ありません)/.test(note)) al++;
      String(r.course || w.course || '').split(' / ').forEach(function (t) {
        var m = t.match(/^\s*(.+?)\s*(?:¥[\d,]+)?\s*[:：]\s*(\d+)\s*名様分/); if (!m) return;
        var nm = m[1].replace(/[\s　]+/g, ' '); c[nm] = (c[nm] || 0) + num(m[2]);
      });
    });
    return { dishes: Object.keys(c).map(function (t) { return { name: t, n: c[t] }; }).sort(function (a, b) { return b.n - a.n; }), allergy: al };
  }
  // 予約の自動取り込みが動いているか：一番新しい受付・一覧の時刻
  function freshAt(rsv) {
    var t = 0;
    Object.keys(rsv || {}).forEach(function (d) { var y = rsv[d]; Object.keys(y || {}).forEach(function (k) { if (k !== '_cx' && y[k]) t = Math.max(t, num(y[k].at)); }); });
    return t;
  }

  // 計算に使うデータをまとめる（仕込み画面とシフトのカレンダーで同じ数字にするため、ここで作る）
  var KNOWN = { enya: { '2025-12-29': 'lunch' }, marco: {} };   // 記録が無いころの営業区分（予約一覧で夜の予約が0だった日）
  function make(shop, o) {
    return Object.assign({ beta: shop === 'marco' ? 0.5 : 1, lunchAdj: shop !== 'marco', isHol: isHoliday }, o, { status: Object.assign({}, KNOWN[shop], o.status) });
  }

  var api = { make: make, predict: predict, backtest: backtest, errOf: errOf, rangeOf: rangeOf, dishes: dishes, sides: sides, sideOf: sideOf, sideSum: sideSum, SIDES: SIDES, amount: amount, AMOUNT: AMOUNT, pickles: pickles, pickleSteps: pickleSteps, PICKLES: PICKLES, isHoliday: isHoliday, booked: booked, freshAt: freshAt, rsvList: rsvList, rsvSum: rsvSum, keyOf: keyOf, dateOf: dateOf, add: add };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Forecast = api;
})(typeof window !== 'undefined' ? window : this);
