// ===== シフトのたたき台を自動で作る（本店）【R8.12.12】 =====
// 過去12週のシフトから曜日ごとの「いつもの顔ぶれ・時間・ポジション」を読み取り、
// 決まりごと（AUTO_RULES）と希望を守って、まだ手を入れていない日のたたき台を作る。
// 作ったたたき台は画面で確認してから「シフトに入れる」を押したときだけ保存する。
(function (root) {
  'use strict';

  // ---- 決まりごと（ここを書き換えると動きが変わる） ----
  var AUTO_RULES = {
    learnWeeks: 12,                       // 何週前までのシフトから傾向を読むか
    closedDow: [4],                       // 店休日の曜日（木曜）。管理画面で営業にした日は作る
    weeklyOff: { '勘田': [3] },           // 固定の社員の決まった休み（勘田は水曜）
    // 昼のパートの枠。平日（月火水金）：10時入り1人・10時30分入り1人・洗い場は11時入り1人
    weekdayDow: [1, 2, 3, 5],
    weekdaySlots: [
      { start: '10:00', kind: 'hall' },
      { start: '10:30', kind: 'hall' },
      { start: '11:00', kind: 'wash', pos: '洗い場' }
    ],
    // 土日祝：10時入り1人・10時30分入り2人・11時入り1人（ポジションはその人のいつもの持ち場）
    weekendSlots: [
      { start: '10:00', kind: 'any' },
      { start: '10:30', kind: 'any' },
      { start: '10:30', kind: 'any' },
      { start: '11:00', kind: 'any' }
    ],
    // ディナーにいるパートの人数（昼から通しの人も含む）：過去の同じ曜日のふつうの日（真ん中の値）に合わせる。
    // 土曜はディナーが忙しいので、過去どおりの人数を確保する。
    // 日曜・祝日のディナーはひまなので、過去の少なめの日（下から4分の1）に合わせる
    quietDinnerDow: [0],
    lunchOnlyEnd: '15:00',                // ランチのみの日に、遅くまでの人を何時上がりにするか
    defaultLunch: ['10:30', '15:00'],
    defaultDinner: ['17:30', '21:30'],
    defaultAll: ['10:30', '21:30'],
    // 忙しい日（三連休以上の初日・中日、GW・お盆・年末年始、大洗の「影響大」のイベント）は、
    // 土曜の顔ぶれで組み、昼の枠を1つ増やし、ディナーは忙しい土曜（土曜の上から4分の1）の人数にする
    busyLongWeekend: true,                // 三連休以上の初日・中日を忙しい日にする
    busyPeriods: [['04-29', '05-05', 'GW'], ['08-13', '08-16', 'お盆'], ['12-30', '01-03', '年末年始']],
    busyExtraSlots: [{ start: '11:00', kind: 'any' }],
    busyDinnerQuantile: 0.75,
    // 昨年の売上の実績：昨年のその日を、昨年の同じ時期（前後4週）のふだんの土曜の平均と比べて、
    //   1.2倍以上 → 忙しい日 ／ 1.4倍以上 → とても忙しい日（昼をもう1人、ディナーをもう1人）
    // GW・お盆・年末年始と、日付の決まった祝日（元日・建国記念の日など）は昨年の同じ日付、
    // それ以外（成人の日のように日付が動く祝日も）は52週前の同じ曜日と比べる
    lastYearBusy: 1.2,
    lastYearVeryBusy: 1.4,
    veryBusyExtraSlots: [{ start: '10:30', kind: 'any' }],
    // 人ごとの決まり【R8.12.13】
    defaultPos: { '塙': 'フロントマネージャー' },          // いつものポジション（洗い場の枠に入るときは洗い場）
    substitutes: { '武田': '半谷' },                        // 休みのときの代わり（武田が休みなら半谷）
    weekdayLunchOnly: ['梅原'],
    // ホールのできること【R8.12.13】。ここにいない人は、どのポジションもできる扱い（ただしむずかしいポジションは後回し）
    hallSkills: {
      all: ['塙', '寺山', 'タオ', '仲田', '梅原'],
      limited: { '石井': ['洗い場', 'フードランナー', 'ドリンカー'], '半谷': ['洗い場', 'フードランナー', 'ドリンカー'] },   // デシャップはほかにいなければ
      student: { '山﨑': ['フードランナー', 'バスボーイ', 'ドリンカー'], '山崎': ['フードランナー', 'バスボーイ', 'ドリンカー'], '佐々木': ['フードランナー', 'バスボーイ', 'ドリンカー'], '澤': ['フードランナー', 'バスボーイ', 'ドリンカー'] }
    },
    // 組み合わせの決まり【R8.12.14】（その時間帯にそろったとき。上から順に見る）
    hallPairs: [
      { when: ['塙', '寺山'], set: { '塙': 'フロントマネージャー', '寺山': '案内フォロワー' } },
      { when: ['寺山', '仲田'], unless: ['塙'], set: { '寺山': 'フロントマネージャー' } }
    ],                             // 基本は平日のランチだけ（土日祝・ディナーは希望がなければ入れない）
    // マルコが休みで本店が営業する日：マルコの人を本店に入れ、本店の社員のポジションを変える
    marcoClosedHonten: {
      pos: { '小沼': '刺場補助', '勘田': '揚場補助' },
      add: [{ name: '圷', start: '08:00', end: '22:00', pos: '揚場' }, { name: '仲田', start: '10:30', end: '21:30', pos: '案内フォロワー' }]
    },
    targetRate: 28,                       // 人件費率の目標（％）。売上は本店＋FishHackで見る
    // シフトの名前と、日別人件費ページの単価（給与システムの氏名）の名前が違う人
    nameAlias: { 'タオ': 'TRAN THI THAO', 'マガル': 'SOTI MAGAR BISHNU', '佳澄': '清水 佳澄' }
  };

  // ---- マルコの決まりごと（ランチ営業。人は曜日ごとに決まっている）----
  var MARCO_RULES = {
    learnWeeks: 12,
    closedDow: [4],                                   // 木曜は店休日
    fixedStart: { '圷': '08:00' },                     // 固定：圷は8時入り
    people: [
      { name: '仲田', dow: [3, 6, 0, 1], start: '10:00' },               // 水・土・日・月
      { name: 'タオ', dow: [2, 5], start: '10:00', note: '本店から出向' }, // 火・金
      { name: 'ラザ', dow: [6, 0, 1, 3], start: '09:00' }                 // 土・日・月・水
    ],
    defaultEnd: '15:00'
  };

  // ---- 時刻・日付の小道具 ----
  function mdOf(d) { return pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function toMin(t) { var p = String(t || '').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dateOf(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function weekKey(d) { return keyOf(addDays(d, -((d.getDay() + 6) % 7))); } // その週の月曜
  function arr(v) { return !v ? [] : Array.isArray(v) ? v.filter(Boolean) : Object.keys(v).map(function (i) { return v[i]; }).filter(Boolean); }
  function inc(o, k, n) { o[k] = (o[k] || 0) + (n || 1); }
  function topKey(o, skip) {
    var best = null, bv = -1;
    Object.keys(o || {}).forEach(function (k) { if (skip && skip(k)) return; if (o[k] > bv) { bv = o[k]; best = k; } });
    return best;
  }
  function quantile(a, q) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor((s.length - 1) * q)]; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor((s.length - 1) / 2)]; }

  // ---- 祝日（祝日は日曜の傾向で作る） ----
  function nthMonday(y, m, n) { var d = new Date(y, m, 1); var off = (8 - d.getDay()) % 7; return 1 + off + (n - 1) * 7; }
  function holidaySet(y) {
    var s = {}, add = function (m, d) { s[keyOf(new Date(y, m, d))] = 1; };
    add(0, 1); add(1, 11); add(1, 23); add(3, 29); add(4, 3); add(4, 4); add(4, 5); add(7, 11); add(10, 3); add(10, 23);
    add(0, nthMonday(y, 0, 2)); add(6, nthMonday(y, 6, 3)); add(8, nthMonday(y, 8, 3)); add(9, nthMonday(y, 9, 2));
    add(2, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));   // 春分の日
    add(8, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));   // 秋分の日
    Object.keys(s).forEach(function (k) {                                                 // 振替休日
      var d = dateOf(k); if (d.getDay() !== 0) return;
      var n = addDays(d, 1); while (s[keyOf(n)]) n = addDays(n, 1); s[keyOf(n)] = 1;
    });
    return s;
  }
  var _hol = {};
  function isHoliday(d) { var y = d.getFullYear(); if (!_hol[y]) _hol[y] = holidaySet(y); return !!_hol[y][keyOf(d)]; }
  function patternDow(d) { return isHoliday(d) ? 0 : d.getDay(); }

  // その日の人を「1人1行」にまとめる（シフトは時間帯ごとに同じ人が重ねて入っているため）
  function peopleOfDay(sh) {
    var p = {}, order = [];
    ['before', 'lunch', 'dinner'].forEach(function (se) {
      arr(sh && sh[se]).forEach(function (e) {
        if (!e.name) return;
        if (!p[e.name]) { p[e.name] = { name: e.name, start: e.start, end: e.end, pos: e.pos || '' }; order.push(e.name); }
      });
    });
    return order.map(function (n) { return p[n]; });
  }
  function isDinnerOnly(e) { return toMin(e.start) >= 16 * 60; }

  // ---- 傾向を読む ----
  // data: {shifts, dayStatus, editedDays, fixed, staff}
  function learn(data, today, rules) {
    rules = rules || AUTO_RULES;
    var fixedNames = arr(data.fixed).map(function (f) { return f.name; });
    var staffSet = {}; arr(data.staff).forEach(function (n) { staffSet[n] = 1; });
    var edited = {}; arr(data.editedDays).forEach(function (k) { edited[k] = 1; });
    var from = keyOf(addDays(today, -7 * rules.learnWeeks)), to = keyOf(today);
    var byDow = {}, person = {}, weekDays = {};
    Object.keys(data.shifts || {}).forEach(function (k) {
      if (k < from || k >= to || !edited[k]) return;
      var st = (data.dayStatus || {})[k] || 'open';
      if (st === 'closed') return;
      var d = dateOf(k), dw = patternDow(d);
      var L = byDow[dw] || (byDow[dw] = { days: 0, dinTot: [], ppl: {} });
      L.days++;
      var nTot = 0;
      peopleOfDay(data.shifts[k]).forEach(function (e) {
        if (fixedNames.indexOf(e.name) >= 0 || !staffSet[e.name]) return;
        var din = isDinnerOnly(e);
        if (toMin(e.end) > 17 * 60) nTot++;
        var P = L.ppl[e.name] || (L.ppl[e.name] = { n: 0, day: 0, din: 0, start: {}, end: {}, pos: {}, dStart: {}, dEnd: {}, dPos: {}, lunchOnlyEnd: {} });
        P.n++;
        if (din) { P.din++; inc(P.dStart, e.start); inc(P.dEnd, e.end); inc(P.dPos, e.pos); }
        else { P.day++; inc(P.start, e.start); inc(P.end, e.end); inc(P.pos, e.pos); if (st === 'lunch') inc(P.lunchOnlyEnd, e.end); }
        var G = person[e.name] || (person[e.name] = { n: 0, pos: {}, start: {}, end: {}, dStart: {}, dEnd: {} });
        G.n++; inc(G.pos, e.pos);
        if (din) { inc(G.dStart, e.start); inc(G.dEnd, e.end); } else { inc(G.start, e.start); inc(G.end, e.end); }
        inc(weekDays, e.name + '|' + weekKey(d));
      });
      if (st === 'open') L.dinTot.push(nTot);
    });
    // 1週あたりの最大出勤日数（これを超えて入れない）
    var cap = {};
    Object.keys(weekDays).forEach(function (k) { var n = k.split('|')[0]; cap[n] = Math.max(cap[n] || 0, weekDays[k]); });
    // 曜日ごとの「いつもの型」
    var tmpl = {};
    Object.keys(byDow).forEach(function (dw) {
      var L = byDow[dw], names = Object.keys(L.ppl).sort(function (a, b) { return L.ppl[b].n - L.ppl[a].n; });
      var dinTarget = rules.quietDinnerDow.indexOf(+dw) >= 0 ? quantile(L.dinTot, 0.25) : median(L.dinTot);
      // 夜だけ入る人を、入った回数の多い順に並べる（足りないときはこの順に声をかける）
      var dinRank = names.filter(function (n) { return L.ppl[n].din > 0; }).sort(function (a, b) { return L.ppl[b].din - L.ppl[a].din; }).map(function (n) {
        var P = L.ppl[n]; return { holder: n, start: topKey(P.dStart), end: topKey(P.dEnd), pos: topKey(P.dPos) || '', freq: P.din, of: L.dinTot.length, dinner: true };
      });
      tmpl[dw] = { days: L.days, dinTarget: dinTarget, dinRank: dinRank, ppl: L.ppl, dinTot: L.dinTot };
    });
    return { tmpl: tmpl, person: person, cap: cap, fixedNames: fixedNames, from: from, to: to };
  }

  // 決まった枠（開始時刻ごと）にいつも入っている人を当てる
  // kind: wash＝洗い場の人 / hall＝洗い場以外の人 / any＝だれでも（開始時刻に入った回数で選ぶ）
  function slotHolders(T, slotDefs) {
    var ppl = (T && T.ppl) || {}, used = {}, out = slotDefs.map(function () { return null; });
    var names = Object.keys(ppl).filter(function (n) { return ppl[n].day > 0; });
    var washy = function (n) { return (ppl[n].pos['洗い場'] || 0) * 2 > ppl[n].day; };
    var order = slotDefs.map(function (s, i) { return i; }).sort(function (a, b) { return (slotDefs[a].kind === 'wash' ? 0 : 1) - (slotDefs[b].kind === 'wash' ? 0 : 1) || a - b; });
    order.forEach(function (i) {
      var s = slotDefs[i];
      var cand = names.filter(function (n) {
        if (used[n]) return false;
        if (s.kind === 'wash') return (ppl[n].pos['洗い場'] || 0) > 0;
        if (s.kind === 'hall') return !washy(n);
        return true;
      });
      cand.sort(function (a, b) {
        if (s.kind === 'wash') return ((ppl[b].pos['洗い場'] || 0) - (ppl[a].pos['洗い場'] || 0)) || (ppl[b].day - ppl[a].day);
        return ((ppl[b].start[s.start] || 0) - (ppl[a].start[s.start] || 0)) || (ppl[b].day - ppl[a].day);
      });
      if (cand[0]) { used[cand[0]] = 1; out[i] = cand[0]; }
    });
    return out;
  }

  // ---- その日のシフトを時間帯（営業前・ランチ・ディナー）に分ける ----
  function toSessions(people, lunchOnly) {
    var sh = { before: [], lunch: [], dinner: [] };
    people.forEach(function (p) {
      var s = toMin(p.start), e = toMin(p.end), row = { name: p.name, start: p.start, end: p.end, pos: p.pos || '' };
      var inB = s <= 10 * 60 + 45, inL = s < 16 * 60 && e > 11 * 60, inD = !lunchOnly && e > 17 * 60 && s < 21 * 60;
      if (p.fixed) { inB = true; inL = true; inD = p.fixedDinner && !lunchOnly; row.pos = p.posB; }
      if (inB) sh.before.push(row);
      if (inL) sh.lunch.push(p.fixed ? { name: row.name, start: row.start, end: row.end, pos: p.posL } : row);
      if (inD) sh.dinner.push(p.fixed ? { name: row.name, start: row.start, end: row.end, pos: p.posD } : row);
      if (!inB && !inL && !inD) sh[s >= 16 * 60 ? 'dinner' : 'lunch'].push(row);
    });
    return sh;
  }

  // ---- 希望のメモの時間を読む【R8.12.13】 ----
  // 「11時〜」「11:00〜」「10時半から」「〜15時」「17時まで」「11-15」などから開始・終了を取り出す。なければ null
  function hhmm(t) {
    var m = String(t).match(/(\d{1,2})\s*(?:[:：]\s*(\d{2})|時\s*(半|(\d{1,2})\s*分?)?)?/);
    if (!m) return null;
    var h = +m[1], mi = m[2] ? +m[2] : m[3] === '半' ? 30 : m[4] ? +m[4] : 0;
    if (h > 29 || mi > 59) return null;
    return pad(h) + ':' + pad(mi);
  }
  function parseWishTime(note) {
    if (!note) return null;
    var n = String(note).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
    if (!/\d/.test(n)) return null;
    var parts = n.split(/〜|～|~|から|－|-|ー|―/), st = null, en = null;
    if (parts.length >= 2) { st = parts[0].trim() ? hhmm(parts[0]) : null; en = parts[1].trim() ? hhmm(parts[1]) : null; }
    else if (/まで/.test(n)) en = hhmm(n);
    else st = hhmm(n);
    return st || en ? { start: st, end: en } : null;
  }
  // マルコが休みで本店が営業する日の決まり（日を開いたときの直しに使う）
  function marcoClosedRule(day, lunchOnly, rules) {
    rules = rules || AUTO_RULES;
    var R = rules.marcoClosedHonten || { pos: {}, add: [] }, out = { before: [], lunch: [], dinner: [] }, changes = [], adds = [];
    ['before', 'lunch', 'dinner'].forEach(function (se) {
      arr(day && day[se]).forEach(function (e) {
        var r = { name: e.name, start: e.start, end: e.end, pos: e.pos || '' };
        if (R.pos[e.name] && r.pos !== R.pos[e.name]) { changes.push({ name: e.name, sess: se, from: r.pos, to: R.pos[e.name] }); r.pos = R.pos[e.name]; }
        out[se].push(r);
      });
    });
    var present = {}; peopleOfDay(out).forEach(function (e) { present[e.name] = 1; });
    var addP = R.add.filter(function (a) { return !present[a.name]; }).map(function (a) {
      var end = lunchOnly && toMin(a.end) > 16 * 60 ? rules.lunchOnlyEnd : a.end;
      adds.push({ name: a.name, start: a.start, end: end, pos: a.pos }); return { name: a.name, start: a.start, end: end, pos: a.pos };
    });
    var more = toSessions(addP, lunchOnly);
    ['before', 'lunch', 'dinner'].forEach(function (se) { out[se] = out[se].concat(more[se]); });
    return { day: out, changes: changes, adds: adds };
  }

  // ---- 忙しい日を見分ける ----
  // events: [{s:'YYYY-MM-DD', e:'YYYY-MM-DD', t:'名前', area:'大洗'|'全国', lv:1〜3}]
  // 戻り値：忙しくなければ null、忙しければ理由の文
  function isOffDay(d) { return d.getDay() === 0 || d.getDay() === 6 || isHoliday(d); }
  // sales: {YYYYMMDD:{sales}}（本店の日別売上）。渡すと昨年の実績も見る
  // 戻り値：{level: 0（ふつう）|1（忙しい）|2（とても忙しい）, why: 理由の文}
  function inPeriod(md, p) { return p[0] <= p[1] ? (md >= p[0] && md <= p[1]) : (md >= p[0] || md <= p[1]); }
  function busyInfo(d, events, rules, sales, today) {
    rules = rules || AUTO_RULES;
    var k = keyOf(d), md = mdOf(d), why = [], level = 0;
    // 三連休以上（土日・祝日の並び）の初日と中日。最終日は日曜と同じく、ふつうの扱い
    if (rules.busyLongWeekend !== false && isOffDay(d)) {
      var a = d, b = d;
      while (isOffDay(addDays(a, -1))) a = addDays(a, -1);
      while (isOffDay(addDays(b, 1))) b = addDays(b, 1);
      var len = Math.round((b - a) / 86400000) + 1;
      if (len >= 3 && keyOf(d) !== keyOf(b)) why.push(len + '連休の' + (keyOf(d) === keyOf(a) ? '初日' : '中日'));
    }
    var inBusyPeriod = false;
    (rules.busyPeriods || []).forEach(function (p) { if (inPeriod(md, p)) { why.push(p[2]); inBusyPeriod = true; } });
    (events || []).forEach(function (e) {
      if (e && (e.lv || 1) >= 3 && e.area !== '全国' && k >= e.s && k <= (e.e || e.s)) why.push(e.t);
    });
    if (why.length) level = 1;
    // 昨年の実績
    if (sales) {
      var sv = function (x) { return num((sales[keyOf(x).replace(/-/g, '')] || {}).sales); };
      var same = new Date(d.getFullYear() - 1, d.getMonth(), d.getDate());
      var ly = (inBusyPeriod || (isHoliday(d) && isHoliday(same))) ? same : addDays(d, -364);
      var lv = sv(ly), sat = [];
      for (var i = -28; i <= 28; i++) { var y = addDays(ly, i); if (y.getDay() === 6 && !isHoliday(y) && sv(y) > 0) sat.push(sv(y)); }
      var avg = sat.length ? sat.reduce(function (p, q) { return p + q; }, 0) / sat.length : 0;
      if (lv > 0 && avg > 0) {
        var r = lv / avg;
        if (r >= rules.lastYearBusy) {
          level = Math.max(level, r >= rules.lastYearVeryBusy ? 2 : 1);
          why.push('昨年の' + (ly.getMonth() + 1) + '/' + ly.getDate() + 'は売上' + Math.round(lv / 1000) / 10 + '万円（その頃の土曜の' + Math.round(r * 100) + '%）');
        }
      }
    }
    return { level: level, why: why.join('・') };
  }

  // ---- たたき台を作る ----
  // opt: {data, dates:[key...], today, wishes, busy:{key:{name:[start,end]}}, positions, rules}
  function build(opt) {
    var rules = opt.rules || AUTO_RULES, data = opt.data;
    var K = learn(data, opt.today, rules), usualPos = usualPosFn(data, opt.today, rules.learnWeeks);
    var staffSet = {}; arr(data.staff).forEach(function (n) { staffSet[n] = 1; });
    var edited = {}; arr(data.editedDays).forEach(function (k) { edited[k] = 1; });
    var wishBy = {};
    arr(opt.wishes).forEach(function (w) { (wishBy[w.date] || (wishBy[w.date] = {}))[w.name] = wishBy[w.date][w.name] && wishBy[w.date][w.name] === 'off' ? 'off' : w.type; });
    // 希望のメモの時間（11時〜 など）。出勤の希望の人は、この時間を優先する
    var wishTimeBy = {};
    arr(opt.wishes).forEach(function (w) { if (w && w.type !== 'off') { var t = parseWishTime(w.note); if (t) (wishTimeBy[w.date] || (wishTimeBy[w.date] = {}))[w.name] = t; } });
    var weekCnt = {}, days = [], skipped = [];
    // すでにシフトにある日（手を入れた日）の出勤も週の日数に数える
    Object.keys(data.shifts || {}).forEach(function (k) {
      if (!edited[k]) return;
      peopleOfDay(data.shifts[k]).forEach(function (e) { inc(weekCnt, e.name + '|' + weekKey(dateOf(k))); });
    });

    // 週ごとに、過去によく営業している曜日から先に人を決める（土日祝を先に。営業の少ない水曜は後回し）。
    // 1週の出勤日数に上限があるため、先に決めた日のほうがいつもの人が入りやすい。
    var order = opt.dates.slice().sort(function (a, b) {
      var da = dateOf(a), db = dateOf(b), wa = weekKey(da), wb = weekKey(db);
      if (wa !== wb) return wa < wb ? -1 : 1;
      var ta = K.tmpl[patternDow(da)], tb = K.tmpl[patternDow(db)];
      var pa = (ta ? ta.days : 0) + (patternDow(da) === 0 || da.getDay() === 6 ? 0.5 : 0), pb = (tb ? tb.days : 0) + (patternDow(db) === 0 || db.getDay() === 6 ? 0.5 : 0);
      return pb - pa || (a < b ? -1 : 1);
    });
    order.forEach(function (k) {
      var d = dateOf(k), st = (data.dayStatus || {})[k];
      if (st === 'closed') { skipped.push({ key: k, why: '休業日' }); return; }
      if (!st && rules.closedDow.indexOf(d.getDay()) >= 0) { skipped.push({ key: k, why: '店休日（木曜）' }); return; }
      if (edited[k]) { skipped.push({ key: k, why: 'すでに手を入れた日' }); return; }
      var lunchOnly = st === 'lunch', dw = patternDow(d), wk = weekKey(d);
      var weekend = d.getDay() === 0 || d.getDay() === 6 || isHoliday(d);
      // その曜日の過去がないとき（木曜を営業にした日など）は、近い曜日の傾向を使う
      var bi = busyInfo(d, opt.events, rules, opt.sales, opt.today), busy_ = bi.level ? bi.why : null;
      // 忙しい日は土曜の顔ぶれ（いつもの人・時間・ポジション）で組む
      var T = (busy_ && K.tmpl[6]) || K.tmpl[dw] || (weekend ? K.tmpl[0] || K.tmpl[6] : K.tmpl[5] || K.tmpl[1] || K.tmpl[2]), wish = wishBy[k] || {}, busy = (opt.busy && opt.busy[k]) || {};
      var out = [], used = {}, warn = [], wtime = wishTimeBy[k] || {};
      var add = function (p) {
        // 希望のメモの時間を優先する
        var wt = !p.fixed && wtime[p.name];
        if (wt) { if (wt.start) p.start = wt.start; if (wt.end) p.end = wt.end; p.why = (p.why ? p.why + '・' : '') + '希望の時間（' + (wt.start || '') + '〜' + (wt.end || '') + '）'; }
        used[p.name] = 1; out.push(p); if (!p.fixed) inc(weekCnt, p.name + '|' + wk);
      };

      // 1) 固定の社員はそのまま（決まった休みと休み希望だけ外す）
      arr(data.fixed).forEach(function (f) {
        if ((rules.weeklyOff[f.name] || []).indexOf(d.getDay()) >= 0) { used[f.name] = 1; return; }   // 決まった休みは注意に出さない
        if (wish[f.name] === 'off') { warn.push(f.name + 'は休み希望'); used[f.name] = 1; return; }
        var dinOk = !!(f.posDinner || f.pos) && toMin(f.end) >= 17 * 60;
        add({ name: f.name, start: f.start, end: f.end, fixed: true, fixedDinner: dinOk, posB: f.posBefore || f.pos || '', posL: f.posLunch || f.pos || '', posD: f.posDinner || f.pos || '', why: '固定' });
      });

      // マルコが休みで本店が営業する日：圷・仲田を本店に入れ、小沼・勘田のポジションを変える
      if (opt.marcoClosed && opt.marcoClosed[k] && rules.marcoClosedHonten) {
        var MC = rules.marcoClosedHonten;
        out.forEach(function (p) { if (p.fixed && MC.pos[p.name]) { p.posB = p.posL = p.posD = MC.pos[p.name]; p.why = 'マルコ休業日のポジション'; } });
        MC.add.forEach(function (a) {
          if (used[a.name]) return;
          if (wish[a.name] === 'off') { warn.push(a.name + 'さんはマルコ休業日ですが休み希望です'); used[a.name] = 1; return; }
          var end = lunchOnly && toMin(a.end) > 16 * 60 ? rules.lunchOnlyEnd : a.end;
          add({ name: a.name, start: a.start, end: end, pos: a.pos, why: 'マルコ休業日なので本店へ' });
        });
      }
      if (!T) { warn.push('この曜日の過去のシフトがないため、固定の社員だけ入れました'); }
      var defs = busy_ ? rules.weekendSlots.concat(rules.busyExtraSlots || [], bi.level >= 2 ? rules.veryBusyExtraSlots || [] : []) : weekend ? rules.weekendSlots : rules.weekdaySlots;
      var md = (d.getMonth() + 1) * 100 + d.getDate();
      if (md >= 1229 || md <= 103) warn.push('年末年始は特別な日です。人数を必ず見直してください');
      var slots = [];
      if (T) {
        var hold = slotHolders(T, defs);
        defs.forEach(function (s, i) {
          var P = hold[i] ? T.ppl[hold[i]] : null;
          var end = P ? (topKey(P.end) || '15:00') : '15:00';
          var pos = s.pos || (P ? (s.kind === 'hall' ? topKey(P.pos, function (x) { return x === '洗い場'; }) : topKey(P.pos)) : '') || '';
          slots.push({ holder: hold[i], start: s.start, end: end, pos: pos, freq: P ? P.day : 0, of: T.days, kind: s.kind });
        });
      }

      // 2) 枠を埋める（いつもの人 → 休みなら同じポジションの経験が多い人）
      function canWork(n, slot, over) {
        if (used[n] || !staffSet[n] || K.fixedNames.indexOf(n) >= 0) return false;
        var w = wish[n];
        if (w === 'off') return false;
        if (w === 'lunch' && slot.dinner) return false;
        if (w === 'dinner' && !slot.dinner && toMin(slot.end) <= 17 * 60) return false;
        if ((rules.weekdayLunchOnly || []).indexOf(n) >= 0 && !w && (weekend || slot.dinner)) return false;   // 梅原は平日のランチだけ
        if (busy[n] && toMin(busy[n][0]) < toMin(slot.end) && toMin(slot.start) < toMin(busy[n][1])) return false;
        if ((weekCnt[n + '|' + wk] || 0) >= (K.cap[n] || 0) + (over ? 1 : 0)) return false;
        return true;
      }
      function fill(slot) {
        var sub = slot.holder && rules.substitutes && rules.substitutes[slot.holder];   // 決まった代わりの人は上限日数を1日こえてよい
        var cands = Object.keys(K.person).filter(function (n) { return canWork(n, slot, n === sub); }), over = false;
        // 上限日数の人しかいないときは、昼の決まった枠に限り1日多く入ってもらう（注意を出す）
        if (!cands.length && !slot.optional) { cands = Object.keys(K.person).filter(function (n) { return canWork(n, slot, true); }); over = cands.length > 0; }
        var score = function (n) {
          var G = K.person[n], P = T.ppl[n] || null, s = 0;
          if (n === slot.holder) s += 1000;
          if (n === sub) s += 900;
          if (wish[n] && wish[n] !== 'off') s += 500;
          s += ((G.pos[slot.pos] || 0)) * 3;
          s += P ? (slot.dinner ? P.din : P.day) * 2 : 0;
          s += ((slot.dinner ? G.dStart : G.start)[slot.start] || 0);
          s -= (weekCnt[n + '|' + wk] || 0) * 4;
          return s;
        };
        cands.sort(function (a, b) { return score(b) - score(a) || (a < b ? -1 : 1); });
        var n = cands[0];
        if (!n) { if (slot.optional) return; warn.push((slot.dinner ? 'ディナー' : '昼') + ' ' + slot.start + '〜 ' + (slot.pos || '') + 'の枠に入れる人がいません'); return; }
        var end = slot.end;
        if (lunchOnly && toMin(end) > 16 * 60) end = rules.lunchOnlyEnd;
        if (wish[n] === 'lunch' && toMin(end) > 16 * 60) end = rules.lunchOnlyEnd;
        if ((rules.weekdayLunchOnly || []).indexOf(n) >= 0 && wish[n] !== 'all' && wish[n] !== 'dinner' && toMin(end) > 16 * 60) end = rules.lunchOnlyEnd;
        if (wish[n] === 'all' && !lunchOnly && toMin(end) < toMin(rules.defaultAll[1])) end = rules.defaultAll[1];   // 通しの希望は夜まで
        var why;
        if (n === slot.holder) why = 'いつもの人（この曜日' + slot.of + '回中' + slot.freq + '回）';
        else if (wish[n] && wish[n] !== 'off') why = '希望あり';
        else if (slot.dinner && !slot.holder) why = 'ディナーの人数合わせ';
        else if (n === sub) why = slot.holder + 'さんの代わり（決まった代わり）';
        else why = (slot.holder ? slot.holder + 'さんの代わり' : 'この枠') + '（' + (slot.pos || 'この仕事') + 'の経験' + (K.person[n].pos[slot.pos] || 0) + '回）';
        if (slot.holder && n !== slot.holder && wish[slot.holder] === 'off') why += '・' + slot.holder + 'さんは休み希望';
        if (over) { why += '・今週はいつもより1日多い'; warn.push(n + 'さんは今週いつもより1日多い出勤になります'); }
        var pos = (slot.pos !== '洗い場' && rules.defaultPos && rules.defaultPos[n]) || slot.pos;   // 塙はいつもフロントマネージャー
        add({ name: n, start: slot.start, end: end, pos: pos, why: why });
      }
      slots.forEach(fill);

      // 3) 出勤の希望を出している人で、まだ入っていない人を足す
      Object.keys(wish).forEach(function (n) {
        var w = wish[n];
        if (w === 'off' || used[n] || !staffSet[n]) return;
        var G = K.person[n] || { start: {}, end: {}, dStart: {}, dEnd: {}, pos: {} }, t;
        if (w === 'dinner') {
          if (lunchOnly) { warn.push(n + 'さんはディナー希望ですが、この日はランチのみです'); return; }
          t = [topKey(G.dStart) || rules.defaultDinner[0], topKey(G.dEnd) || rules.defaultDinner[1]];
        } else if (w === 'lunch' || lunchOnly) {
          t = [topKey(G.start) || rules.defaultLunch[0], topKey(G.end, function (x) { return toMin(x) > 16 * 60; }) || rules.defaultLunch[1]];
        } else t = [topKey(G.start) || rules.defaultAll[0], rules.defaultAll[1]];
        var pos = (rules.defaultPos && rules.defaultPos[n]) || topKey(G.pos) || '';
        add({ name: n, start: t[0], end: t[1], pos: pos, why: '希望（' + ({ lunch: 'ランチ', dinner: 'ディナー', all: '通し', work: '出勤' }[w] || w) + '）で追加' });
      });

      // 4) ディナーの人数を過去の傾向に合わせる（昼から通しの人・夜の希望の人も数える）
      if (T && !lunchOnly) {
        var night = function () { return out.filter(function (p) { return !p.fixed && toMin(p.end) > 17 * 60; }).length; };
        var r = 0;
        var dinTarget = busy_ && K.tmpl[6] ? Math.max(T.dinTarget, quantile(K.tmpl[6].dinTot, rules.busyDinnerQuantile)) + (bi.level >= 2 ? 1 : 0) : T.dinTarget;
        while (night() < dinTarget && r < T.dinRank.length) {
          var dr = T.dinRank[r]; r++;
          fill({ holder: dr.holder, start: dr.start, end: dr.end, pos: dr.pos, freq: dr.freq, of: dr.of, dinner: true, optional: true });
        }
        while (night() < dinTarget) {          // いつもの夜の人で足りなければ、入れる人を探す
          var before2 = out.length;
          fill({ holder: null, start: rules.defaultDinner[0], end: rules.defaultDinner[1], pos: '', dinner: true, optional: true });
          if (out.length === before2) { warn.push('ディナーの人数が過去より' + (dinTarget - night()) + '人少なくなります'); break; }
        }
      }

      if (T && !out.some(function (p) { return p.pos === '洗い場' || p.posB === '洗い場' || p.posL === '洗い場'; })) warn.push('昼に洗い場の人がいません');
      out.sort(function (a, b) { return (b.fixed ? 1 : 0) - (a.fixed ? 1 : 0) || toMin(a.start) - toMin(b.start); });
      // マルコに入っている時間帯は「マルコヘルプ」、入っていない日は本店のいつものポジション
      var adj = adjustForMarco(toSessions(out, lunchOnly), busy, usualPos), info = [];
      adj.changes.forEach(function (c) {
        var p = out.filter(function (x) { return x.name === c.name; })[0];
        if (p && p.fixed) { if (c.sess === 'before') p.posB = c.to; if (c.sess === 'lunch') p.posL = c.to; if (c.sess === 'dinner') p.posD = c.to; }
        else if (p && c.sess !== 'dinner') p.pos = c.to;
      });
      var byName = {}; adj.changes.forEach(function (c) { (byName[c.name] = byName[c.name] || []).push(c); });
      Object.keys(byName).forEach(function (n) {
        var c = byName[n], toHelp = c[0].to === HELP_POS;
        info.push(n + 'さんは' + (toHelp ? 'マルコに入る日なので、本店の' + c.map(function (x) { return { before: '営業前', lunch: 'ランチ', dinner: 'ディナー' }[x.sess]; }).join('・') + 'はマルコヘルプ'
          : 'マルコに入らない日なので、本店の' + c.map(function (x) { return { before: '営業前', lunch: 'ランチ', dinner: 'ディナー' }[x.sess] + 'は' + (x.to || '（未設定）'); }).join('・')));
      });
      // 平日ホールの決まり：フロントマネージャーがいるときは、もう一人のホールをデシャップに
      var lock = {}; if (opt.marcoClosed && opt.marcoClosed[k] && rules.marcoClosedHonten) rules.marcoClosedHonten.add.forEach(function (a) { lock[a.name] = a.pos; });
      var hr = hallAssign(adj.day, k, { busy: !!busy_, usualPos: usualPos, defaultPos: rules.defaultPos, skills: rules.hallSkills, pairs: rules.hallPairs, lunchOnly: lunchOnly, lock: lock });
      hr.notes.forEach(function (x) { warn.push(x); });
      hr.changes.forEach(function (c) {
        var p = out.filter(function (x) { return x.name === c.name; })[0];
        if (p && p.fixed) { if (c.sess === 'before') p.posB = c.to; if (c.sess === 'lunch') p.posL = c.to; if (c.sess === 'dinner') p.posD = c.to; }
        else if (p && c.sess !== 'dinner') p.pos = c.to;   // 一覧に出すのは昼のポジション（ディナーのポジションはシフトの中に入る）
      });
      days.push({ key: k, dow: d.getDay(), holiday: isHoliday(d), lunchOnly: lunchOnly, busy: busy_, busyLevel: bi.level, people: out, shifts: hr.day, warn: warn, info: info });
    });
    days.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
    skipped.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
    return { days: days, skipped: skipped, learned: K };
  }

  // ---- マルコのたたき台 ----
  // opt: {data, dates, today, wishes, rules}
  // 終わりの時刻とポジションは、マルコの過去12週でその人がいちばん多かったもの（同じ曜日を優先）。
  function buildMarco(opt) {
    var rules = opt.rules || MARCO_RULES, data = opt.data, today = opt.today;
    var edited = {}; arr(data.editedDays).forEach(function (k) { edited[k] = 1; });
    var staffSet = {}; arr(data.staff).forEach(function (n) { staffSet[n] = 1; });
    var from = keyOf(addDays(today, -7 * rules.learnWeeks)), to = keyOf(today), hist = {};
    Object.keys(data.shifts || {}).forEach(function (k) {
      if (k < from || k >= to || !edited[k]) return;
      var dw = dateOf(k).getDay();
      peopleOfDay(data.shifts[k]).forEach(function (e) {
        var H = hist[e.name] || (hist[e.name] = { all: { end: {}, pos: {} } });
        var W = H[dw] || (H[dw] = { end: {}, pos: {} });
        inc(W.end, e.end); inc(H.all.end, e.end); if (e.pos) { inc(W.pos, e.pos); inc(H.all.pos, e.pos); }
      });
    });
    var usual = function (n, dw, what) { var H = hist[n]; if (!H) return null; return topKey((H[dw] || {})[what]) || topKey(H.all[what]); };
    var wishBy = {};
    arr(opt.wishes).forEach(function (w) { (wishBy[w.date] || (wishBy[w.date] = {}))[w.name] = wishBy[w.date][w.name] === 'off' ? 'off' : w.type; });
    var days = [], skipped = [];
    opt.dates.forEach(function (k) {
      var d = dateOf(k), dw = d.getDay(), st = (data.dayStatus || {})[k];
      if (st === 'closed') { skipped.push({ key: k, why: '休業日' }); return; }
      if (!st && rules.closedDow.indexOf(dw) >= 0) { skipped.push({ key: k, why: '店休日（木曜）' }); return; }
      if (edited[k]) { skipped.push({ key: k, why: 'すでに手を入れた日' }); return; }
      var lunchOnly = st !== 'open', wish = wishBy[k] || {}, out = [], used = {}, warn = [];
      var put = function (n, start, why, fixed, f) {
        used[n] = 1;
        var end = (f && f.end) || usual(n, dw, 'end') || rules.defaultEnd;
        if (!fixed && lunchOnly && toMin(end) > 17 * 60) end = rules.defaultEnd;
        var pos = (f && (f.posLunch || f.pos)) || usual(n, dw, 'pos') || '';
        out.push(fixed ? { name: n, start: start, end: end, fixed: true, fixedDinner: !lunchOnly && toMin(end) > 17 * 60, posB: (f && f.posBefore) || pos, posL: pos, posD: (f && f.posDinner) || pos, why: why }
                       : { name: n, start: start, end: end, pos: pos, why: why });
      };
      // 1) 固定の人（圷は8時入り）
      // 曜日で決まっている人（タオなど）は、固定のリストに入っていても曜日の決まりを優先する
      var ruled = rules.people.map(function (r) { return r.name; });
      var fixedList = arr(data.fixed).filter(function (f) { return ruled.indexOf(f.name) < 0; });
      Object.keys(rules.fixedStart).forEach(function (n) { if (!fixedList.some(function (f) { return f.name === n; })) fixedList.push({ name: n }); });
      fixedList.forEach(function (f) {
        if (wish[f.name] === 'off') { warn.push(f.name + 'さんは休み希望です'); used[f.name] = 1; return; }
        put(f.name, rules.fixedStart[f.name] || f.start || '08:00', '固定', true, f);
      });
      // 2) 曜日で決まっている人
      rules.people.forEach(function (r) {
        if (r.dow.indexOf(dw) < 0 || used[r.name]) return;
        if (wish[r.name] === 'off') { warn.push(r.name + 'さん（' + r.start + '入り）は休み希望です。代わりの人を入れてください'); used[r.name] = 1; return; }
        put(r.name, r.start, '決まった曜日' + (r.note ? '（' + r.note + '）' : ''));
      });
      // 3) 出勤の希望を出している人
      Object.keys(wish).forEach(function (n) {
        var w = wish[n]; if (w === 'off' || used[n] || !staffSet[n]) return;
        if (w === 'dinner' && lunchOnly) { warn.push(n + 'さんはディナー希望ですが、この日はランチのみです'); return; }
        put(n, w === 'dinner' ? '17:00' : '10:00', '希望（' + ({ lunch: 'ランチ', dinner: 'ディナー', all: '通し', work: '出勤' }[w] || w) + '）で追加');
      });
      if (!lunchOnly) warn.push('ディナー営業の日です。ディナーの人は手で入れてください');
      out.sort(function (a, b) { return (b.fixed ? 1 : 0) - (a.fixed ? 1 : 0) || toMin(a.start) - toMin(b.start); });
      days.push({ key: k, dow: dw, holiday: isHoliday(d), lunchOnly: lunchOnly, people: out, shifts: toSessions(out, lunchOnly), warn: warn });
    });
    return { days: days, skipped: skipped };
  }

  // ===== マルコのシフトを見て本店のポジションを直す【R8.12.12】 =====
  // 本店のシフトに入っている人が、マルコにも入っている時間帯は「マルコヘルプ」にする。
  // マルコに入っていない日に「マルコヘルプ」になっている人は、本店でいつも担当しているポジションに戻す。
  var HELP_POS = 'マルコヘルプ';
  var SESS_WIN = { before: [8 * 60, 11 * 60], lunch: [11 * 60, 16 * 60], dinner: [17 * 60, 23 * 60] };
  // 本店でいつも担当しているポジション（過去12週・時間帯ごと。マルコヘルプは数えない）
  function usualPosFn(data, today, weeks) {
    var edited = {}; arr(data.editedDays).forEach(function (k) { edited[k] = 1; });
    var from = keyOf(addDays(today, -7 * (weeks || 12))), to = keyOf(today), cnt = {};
    Object.keys(data.shifts || {}).forEach(function (k) {
      if (k < from || k >= to || !edited[k]) return;
      ['before', 'lunch', 'dinner'].forEach(function (se) {
        arr(data.shifts[k][se]).forEach(function (e) {
          if (!e.name || !e.pos || e.pos === HELP_POS) return;
          var c = cnt[e.name] || (cnt[e.name] = { all: {} }); inc(c[se] || (c[se] = {}), e.pos); inc(c.all, e.pos);
        });
      });
    });
    return function (name, se) { var c = cnt[name]; return c ? topKey(c[se]) || topKey(c.all) || '' : ''; };
  }
  // day: 本店のその日のシフト {before,lunch,dinner} ／ marco: {名前:[開始,終了]}（その日マルコに入っている人）
  // 戻り値 {day: 直したシフト, changes: [{name, sess, from, to}]}。元の day は変えない
  function adjustForMarco(day, marco, usualPos) {
    marco = marco || {};
    var out = { before: [], lunch: [], dinner: [] }, changes = [];
    ['before', 'lunch', 'dinner'].forEach(function (se) {
      arr(day && day[se]).forEach(function (e) {
        var r = { name: e.name, start: e.start, end: e.end, pos: e.pos || '' }, m = marco[e.name], to = r.pos;
        var atMarco = m && toMin(m[0]) < SESS_WIN[se][1] && SESS_WIN[se][0] < toMin(m[1]);
        if (atMarco) to = HELP_POS;
        else if (r.pos === HELP_POS) to = (usualPos && usualPos(e.name, se)) || '';
        if (to !== r.pos) { changes.push({ name: e.name, sess: se, from: r.pos, to: to }); r.pos = to; }
        out[se].push(r);
      });
    });
    return { day: out, changes: changes };
  }
  // マルコの画面に出ているその日の人（手を入れた日は保存されたシフト、まだの日はマルコの固定の人）
  function marcoDayPeople(sh, fixed, isEdited, status) {
    var o = {};
    if (status === 'closed') return o;
    peopleOfDay(sh).forEach(function (e) { o[e.name] = [e.start, e.end]; });
    if (!isEdited) arr(fixed).forEach(function (f) { if (!o[f.name] && f.start && f.end) o[f.name] = [f.start, f.end]; });
    return o;
  }

  // ===== 平日ホールの決まり・デシャップは必ず置く【R8.12.12】 =====
  // 平日（月・火・水・金、祝日を除く）の営業前・ランチで、フロントマネージャーがいるときは、
  // もう一人のホールをデシャップにする（だれもデシャップでないときだけ。開始の早い人から）。
  var HALL_POS = ['デシャップ', 'デシャップ補助', 'ドリンカー', 'フードランナー', 'コース担当', 'バスボーイ', '案内フォロワー', 'フロントマネージャー'];
  var FRONT_POS = 'フロントマネージャー', DESHAP_POS = 'デシャップ', HALL_DOW = [1, 2, 3, 5];
  // さらに、ランチとディナーには必ずデシャップを置く（本店）。いなければ、ホールの人（フロントマネージャー以外）から
  // いつもデシャップをしている人を優先して、だれもいなければ開始の早い人を当てる。ホールの人がいなければ注意を出す。
  // usualPos: (名前, 時間帯) → いつものポジション（省略可） ／ lunchOnly: ランチのみの日はディナーを見ない
  function hallRule(day, key, usualPos, lunchOnly) {
    var d = dateOf(key), out = { before: [], lunch: [], dinner: [] }, changes = [], notes = [];
    var on = HALL_DOW.indexOf(d.getDay()) >= 0 && !isHoliday(d), SL = { before: '営業前', lunch: 'ランチ', dinner: 'ディナー' };
    ['before', 'lunch', 'dinner'].forEach(function (se) {
      var rows = arr(day && day[se]).map(function (e) { return { name: e.name, start: e.start, end: e.end, pos: e.pos || '' }; });
      var need = (se === 'lunch' || (se === 'dinner' && !lunchOnly && rows.length)) || (on && se === 'before' && rows.some(function (r) { return r.pos === FRONT_POS; }));
      if (need && !rows.some(function (r) { return r.pos === DESHAP_POS; })) {
        var cand = rows.filter(function (r) { return r.pos !== FRONT_POS && HALL_POS.indexOf(r.pos) >= 0; });
        cand.sort(function (a, b) {
          var ua = usualPos && usualPos(a.name, se) === DESHAP_POS ? 0 : 1, ub = usualPos && usualPos(b.name, se) === DESHAP_POS ? 0 : 1;
          return ua - ub || toMin(a.start) - toMin(b.start);
        });
        var other = cand[0];
        if (other) { changes.push({ name: other.name, sess: se, from: other.pos, to: DESHAP_POS }); other.pos = DESHAP_POS; }
        else if (rows.length) notes.push(SL[se] + 'にデシャップがいません（フロントマネージャー以外のホールの人がいないため）');
      }
      out[se] = rows;
    });
    return { day: out, changes: changes, notes: notes };
  }

  // ===== ホールのポジションを決める【R8.12.13】 =====
  // その時間帯のホールの人数に合わせて、次の順でポジションを埋める。
  //   ふつうの日：フロントマネージャー → デシャップ → ドリンカー → 案内フォロワー → フードランナー → バスボーイ（7人目からはフードランナー・バスボーイ）
  //   忙しい日　：フロントマネージャー → デシャップ → 案内フォロワー → ドリンカー → フードランナー → バスボーイ（各1人ずつ）
  //   ホールが1人だけならデシャップ。フロントマネージャー・案内フォロワーは1人まで。デシャップが1人いれば、次の人はドリンカー。
  // だれを当てるか：できる人の中から、今のポジション・いつものポジション（塙はフロントマネージャー）が同じ人、むずかしいポジションほど力のある人。
  var POS_FM = 'フロントマネージャー', POS_ANNAI = '案内フォロワー', POS_DRINK = 'ドリンカー', POS_FR = 'フードランナー', POS_BUS = 'バスボーイ';
  var HARD_POS = [POS_FM, POS_ANNAI, DESHAP_POS];
  function hallAbility(name, skills) {
    skills = skills || {};
    if ((skills.all || []).indexOf(name) >= 0) return { rank: 3, can: null };
    if (skills.limited && skills.limited[name]) return { rank: 1, can: skills.limited[name], fallback: [DESHAP_POS] };
    if (skills.student && skills.student[name]) return { rank: 0, can: skills.student[name] };
    return { rank: 2, can: null };   // わからない人は全部できる扱い（むずかしいポジションは力のある人のあと）
  }
  function canDo(ab, pos, fallback) { return !ab.can || ab.can.indexOf(pos) >= 0 || (fallback && (ab.fallback || []).indexOf(pos) >= 0); }
  function assignSession(rows, busy, opt) {
    var lock = opt.lock || {};
    var allHall = rows.filter(function (r) { return HALL_POS.indexOf(r.pos) >= 0 || r.pos === '' || (lock[r.name] && HALL_POS.indexOf(lock[r.name]) >= 0); });
    var changes = [], notes = [];
    // ポジションを決めてある人（マルコ休業日の仲田など）はそのまま。その人のポジションは埋まった扱い
    var taken = [];
    rows.forEach(function (r) { if (lock[r.name]) { if (r.pos !== lock[r.name]) { changes.push({ name: r.name, from: r.pos, to: lock[r.name] }); r.pos = lock[r.name]; } taken.push(r.pos); } });
    var hall = allHall.filter(function (r) { return !lock[r.name]; });
    if (!hall.length) { if (allHall.length && taken.indexOf(DESHAP_POS) < 0) notes.push('デシャップができる人がいません'); return { changes: changes, notes: notes }; }
    var n = hall.length, order;
    var base = busy ? [POS_FM, DESHAP_POS, POS_ANNAI, POS_DRINK, POS_FR, POS_BUS] : [POS_FM, DESHAP_POS, POS_DRINK, POS_ANNAI, POS_FR, POS_BUS];
    taken.forEach(function (p) { var i = base.indexOf(p); if (i >= 0) base.splice(i, 1); });
    // 組み合わせの決まり（塙と寺山がそろえば塙＝フロントマネージャー・寺山＝案内フォロワー など）。
    // 決まりのポジションは、デシャップのすぐあとまで順番を上げる（デシャップは必ず置くので、それより前にはしない）
    var names = hall.map(function (r) { return r.name; }), want = {};
    (opt.pairs || []).forEach(function (p) {
      if (!p.when.every(function (x) { return names.indexOf(x) >= 0; })) return;
      if ((p.unless || []).some(function (x) { return names.indexOf(x) >= 0; })) return;
      Object.keys(p.set).forEach(function (who) { if (!want[who]) want[who] = p.set[who]; });
    });
    Object.keys(want).forEach(function (who) {
      var pos = want[who], i = base.indexOf(pos), d = base.indexOf(DESHAP_POS);
      if (i > d + 1 && d >= 0) { base.splice(i, 1); base.splice(d + 1, 0, pos); }
    });
    if (n === 1 && taken.indexOf(DESHAP_POS) < 0) order = [DESHAP_POS];
    else order = base;
    while (order.length < n) order.push(order.length % 2 ? POS_BUS : POS_FR);
    var left = hall.slice(), got = {};
    order.slice(0, n).forEach(function (pos) {
      var pick = function (fb) {
        var c = left.filter(function (r) { return canDo(hallAbility(r.name, opt.skills), pos, fb); });
        c.sort(function (a, b) {
          var sa = 0, sb = 0, aa = hallAbility(a.name, opt.skills), ab = hallAbility(b.name, opt.skills);
          if (want[a.name] === pos) sa += 100; if (want[b.name] === pos) sb += 100;
          if (want[a.name] && want[a.name] !== pos) sa -= 60; if (want[b.name] && want[b.name] !== pos) sb -= 60;
          if (opt.defaultPos && opt.defaultPos[a.name] === pos) sa += 50; if (opt.defaultPos && opt.defaultPos[b.name] === pos) sb += 50;
          if (opt.defaultPos && opt.defaultPos[a.name] && opt.defaultPos[a.name] !== pos) sa -= 20; if (opt.defaultPos && opt.defaultPos[b.name] && opt.defaultPos[b.name] !== pos) sb -= 20;
          if ((opt.prefer || {})[a.name] === pos) sa += 30; if ((opt.prefer || {})[b.name] === pos) sb += 30;
          if (a.pos === pos) sa += 20; if (b.pos === pos) sb += 20;
          if (opt.usualPos && opt.usualPos(a.name) === pos) sa += 10; if (opt.usualPos && opt.usualPos(b.name) === pos) sb += 10;
          if (HARD_POS.indexOf(pos) >= 0) { sa += aa.rank * 5; sb += ab.rank * 5; } else { sa -= aa.rank; sb -= ab.rank; }   // やさしいポジションは力のある人を残す
          return sb - sa || toMin(a.start) - toMin(b.start);
        });
        return c[0];
      };
      var r = pick(false) || (pos === DESHAP_POS ? pick(true) : null);   // 石井・半谷はデシャップができる人がほかにいないときだけ
      if (!r) return;
      left.splice(left.indexOf(r), 1); got[r.name] = pos;
    });
    // 残った人（できるポジションが埋まっていた人）は、できるやさしいポジションへ
    left.forEach(function (r) {
      var ab = hallAbility(r.name, opt.skills);
      got[r.name] = [POS_FR, POS_DRINK, POS_BUS].filter(function (p) { return canDo(ab, p); })[0] || r.pos || POS_FR;
    });
    hall.forEach(function (r) { if (got[r.name] && got[r.name] !== r.pos) { changes.push({ name: r.name, from: r.pos, to: got[r.name] }); r.pos = got[r.name]; } });
    if (!hall.some(function (r) { return r.pos === DESHAP_POS; }) && taken.indexOf(DESHAP_POS) < 0) notes.push('デシャップができる人がいません');
    return { changes: changes, notes: notes };
  }
  // day: その日のシフト ／ opt: {busy, usualPos(名前,時間帯), defaultPos, skills, lunchOnly}
  // ランチで決めたポジションを営業前にもそのまま使い、ディナーはディナーの人数で決め直す（ランチと同じポジションを優先）
  function hallAssign(day, key, opt) {
    opt = opt || {};
    var out = { before: [], lunch: [], dinner: [] }, changes = [], notes = [], SL = { before: '営業前', lunch: 'ランチ', dinner: 'ディナー' };
    ['before', 'lunch', 'dinner'].forEach(function (se) { out[se] = arr(day && day[se]).map(function (e) { return { name: e.name, start: e.start, end: e.end, pos: e.pos || '' }; }); });
    var up = function (se) { return opt.usualPos ? function (n) { return opt.usualPos(n, se); } : null; };
    var L = assignSession(out.lunch, !!opt.busy, { skills: opt.skills, defaultPos: opt.defaultPos, usualPos: up('lunch'), lock: opt.lock, pairs: opt.pairs });
    L.changes.forEach(function (c) { c.sess = 'lunch'; changes.push(c); }); L.notes.forEach(function (x) { if (out.lunch.length) notes.push('ランチに' + x); });
    var lp = {}; out.lunch.forEach(function (r) { lp[r.name] = r.pos; });
    var beforeLeft = [];
    out.before.forEach(function (r) {
      if (HALL_POS.indexOf(r.pos) < 0 && r.pos !== '') return;
      if (lp[r.name] && HALL_POS.indexOf(lp[r.name]) >= 0) { if (r.pos !== lp[r.name]) { changes.push({ name: r.name, sess: 'before', from: r.pos, to: lp[r.name] }); r.pos = lp[r.name]; } }
      else beforeLeft.push(r);
    });
    if (beforeLeft.length) { var B = assignSession(beforeLeft, false, { skills: opt.skills, defaultPos: opt.defaultPos, usualPos: up('before'), lock: opt.lock, pairs: opt.pairs }); B.changes.forEach(function (c) { c.sess = 'before'; changes.push(c); }); }
    if (!opt.lunchOnly && out.dinner.length) {
      var D = assignSession(out.dinner, !!opt.busy, { skills: opt.skills, defaultPos: opt.defaultPos, usualPos: up('dinner'), prefer: lp, lock: opt.lock, pairs: opt.pairs });
      D.changes.forEach(function (c) { c.sess = 'dinner'; changes.push(c); }); D.notes.forEach(function (x) { notes.push('ディナーに' + x); });
    }
    return { day: out, changes: changes, notes: notes };
  }

  // ===== 希望を見てシフトを直す【R8.12.12】 =====
  // その人がいつも入っている時間（過去12週）。kind: 'dinner'＝夜だけ ／ 'lunch'＝昼 ／ 'all'＝通し
  function usualTimeFn(data, today, weeks) {
    var edited = {}; arr(data.editedDays).forEach(function (k) { edited[k] = 1; });
    var from = keyOf(addDays(today, -7 * (weeks || 12))), to = keyOf(today), c = {};
    Object.keys(data.shifts || {}).forEach(function (k) {
      if (k < from || k >= to || !edited[k]) return;
      peopleOfDay(data.shifts[k]).forEach(function (e) {
        var x = c[e.name] || (c[e.name] = { s: {}, e: {}, ds: {}, de: {} });
        if (toMin(e.start) >= 16 * 60) { inc(x.ds, e.start); inc(x.de, e.end); } else { inc(x.s, e.start); inc(x.e, e.end); }
      });
    });
    return function (name, kind) {
      var x = c[name] || { s: {}, e: {}, ds: {}, de: {} };
      if (kind === 'dinner') return [topKey(x.ds) || '17:30', topKey(x.de) || '21:30'];
      if (kind === 'lunch') return [topKey(x.s) || '10:30', topKey(x.e, function (t) { return toMin(t) > 16 * 60; }) || '15:00'];
      return [topKey(x.s) || '10:30', '21:30'];
    };
  }
  // day: その日のシフト ／ wish: {名前: off|lunch|dinner|all|work}
  // 戻り値 {removes:[名前], adds:[{name,start,end,pos,type}], notes:[文]}
  function wishCheck(day, wish, opt) {
    opt = opt || {};
    var present = {}, res = { removes: [], adds: [], notes: [], retime: [] };
    ['before', 'lunch', 'dinner'].forEach(function (se) { arr(day && day[se]).forEach(function (e) { (present[e.name] = present[e.name] || {})[se] = e; }); });
    Object.keys(wish || {}).forEach(function (n) {
      var w = wish[n], p = present[n];
      if (w === 'off') { if (p) res.removes.push(n); return; }
      if (opt.staff && opt.staff.indexOf(n) < 0) return;
      if (w === 'dinner' && opt.lunchOnly) { res.notes.push(n + 'さんはディナー希望ですが、この日はランチのみです'); return; }
      var need = w === 'dinner' ? 'dinner' : w === 'lunch' ? 'lunch' : null;   // 通し・出勤はどこかに入っていればよい
      var wt = opt.notes && parseWishTime(opt.notes[n]);
      if (p && wt) {   // 入っているが、希望のメモの時間と違う
        var cur = p.before || p.lunch || p.dinner;
        if ((wt.start && cur.start !== wt.start) || (wt.end && cur.end !== wt.end)) { res.retime.push({ name: n, start: wt.start || cur.start, end: wt.end || cur.end, from: cur.start + '〜' + cur.end }); return; }
      }
      if (p && (!need || p[need] || (need === 'lunch' && p.before))) return;
      if (p) { res.notes.push(n + 'さんは' + (w === 'dinner' ? 'ディナー' : 'ランチ') + '希望ですが、ほかの時間帯に入っています'); return; }
      var t = (opt.usualTime || function (x, k) { return k === 'dinner' ? ['17:30', '21:30'] : k === 'lunch' ? ['10:30', '15:00'] : ['10:30', '21:30']; })(n, opt.lunchOnly && w !== 'dinner' ? 'lunch' : w === 'dinner' ? 'dinner' : w === 'lunch' ? 'lunch' : 'all');
      if (wt) { if (wt.start) t = [wt.start, t[1]]; if (wt.end) t = [t[0], wt.end]; }
      res.adds.push({ name: n, start: t[0], end: t[1], pos: (opt.defaultPos && opt.defaultPos[n]) || (opt.usualPos && opt.usualPos(n, w === 'dinner' ? 'dinner' : 'lunch')) || '', type: w });
    });
    return res;
  }
  function applyWishFix(day, fix, lunchOnly) {
    var out = { before: [], lunch: [], dinner: [] };
    var rt = {}; (fix.retime || []).forEach(function (r) { rt[r.name] = r; });
    var keep = [];   // 時間を直す人（今のポジションは引き継ぐ）
    ['before', 'lunch', 'dinner'].forEach(function (se) {
      arr(day && day[se]).forEach(function (e) {
        if (rt[e.name]) { if (keep.indexOf(e.name) < 0) { keep.push(e.name); rt[e.name].pos = e.pos || ''; } return; }
        if (fix.removes.indexOf(e.name) < 0) out[se].push({ name: e.name, start: e.start, end: e.end, pos: e.pos || '' });
      });
    });
    // 時間を直す人は、新しい時間で時間帯（営業前・ランチ・ディナー）に入れ直す
    var add = toSessions(fix.adds.concat(keep.map(function (n) { return { name: n, start: rt[n].start, end: rt[n].end, pos: rt[n].pos }; })), lunchOnly);
    ['before', 'lunch', 'dinner'].forEach(function (se) { out[se] = out[se].concat(add[se]); });
    return out;
  }

  // ===== 人件費と売上の見込み【R8.12.12】 =====
  // 単価は日別人件費ページ（labor.html）が端末に保存している設定（localStorage の jinkenhi-v2）をそのまま使う。
  // 計算のしかたも日別人件費ページと同じ：
  //   時給の人＝時給×実働＋残業・深夜の割増25%＋交通費/日、会社負担の社会保険・雇用保険・労災を足す
  //   外注・派遣＝単価×実働
  //   月給の人＝目標総支給額÷その店の営業日数（＋会社負担の保険料）を営業日に均等に割り振る
  // 実働は、シフトの時間から休憩を引いたもの（6時間を超えたら45分、8時間を超えたら1時間。労働基準法の最低限）。
  function staffOf(cfg, name, key, rules) {
    var st = (cfg && cfg.staff) || {}, nm = null;
    if (st[name]) nm = name;
    else if (rules.nameAlias[name] && st[rules.nameAlias[name]]) nm = rules.nameAlias[name];
    else {
      var hit = Object.keys(st).filter(function (f) { return f.split(/[ 　]/)[0] === name; });
      hit = hit.filter(function (f) { return !(st[f].leave && st[f].leave < key); });
      if (hit.length === 1) nm = hit[0];
    }
    return nm ? { name: nm, st: st[nm] } : null;
  }
  function workOf(start, end) {
    var s = toMin(start), e = toMin(end); if (e <= s) e += 24 * 60;
    var span = e - s, brk = span > 8 * 60 ? 60 : span > 6 * 60 ? 45 : 0, work = (span - brk) / 60;
    var night = Math.max(0, Math.min(e, 29 * 60) - Math.max(s, 22 * 60)) / 60;
    return { work: work, ot: Math.max(0, work - 8), night: night };
  }
  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  // people: [{name,start,end}]（固定の社員も含めてよい。月給の人は下でまとめて数える）
  // ctx: {cfg, key, store:'本店', openDays:その月の営業日数, planDays:{名前:その月の出勤予定日数}}
  function dayLabor(people, ctx, rules) {
    rules = rules || AUTO_RULES;
    var cfg = ctx.cfg || {}, R = cfg.rates || {}, key = ctx.key, store = ctx.store || '本店';
    var sr = (num(R.kenpo) + num(R.kounen) + num(R.kosodate)) / 100;
    var res = { cost: 0, hourly: 0, monthly: 0, exec: 0, unknown: [], hours: 0 };
    var seen = {};
    (people || []).forEach(function (p) {
      if (seen[p.name]) return; seen[p.name] = 1;
      var m = staffOf(cfg, p.name, key, rules);
      if (!m) { res.unknown.push(p.name); return; }
      var st = m.st; if (st.include === false || st.type === '月給') return;
      var w = workOf(p.start, p.end), rate = num(st.rate), g = 0, er = 0;
      if (!rate) { res.unknown.push(p.name); return; }
      res.hours += w.work;
      if (st.type === '時給') {
        var cm = num(st.cmMonthly) ? num(st.cmMonthly) / Math.max(1, (ctx.planDays || {})[p.name] || 20) : 0;
        g = rate * w.work + rate * 0.25 * (w.ot + w.night) + num(st.commute) + cm;
        er = g * ((st.shaho ? sr + (st.kaigo ? num(R.kaigo) / 100 : 0) : 0) + (st.koyo ? num(R.koyo) / 100 : 0) + num(R.rousai) / 100);
      } else g = rate * w.work;   // 外注・派遣
      res.hourly += g + er;
    });
    var od = Math.max(1, ctx.openDays || 1);
    Object.keys(cfg.staff || {}).forEach(function (n) {
      var st = cfg.staff[n];
      if (st.type !== '月給' || st.include === false || (st.home || '本店') !== store) return;
      if (st.leave && st.leave < key) return; if (st.hire && st.hire > key) return;
      var g = num(st.rate) / od, er = g * ((st.shaho ? sr + (st.kaigo ? num(R.kaigo) / 100 : 0) : 0) + (st.koyo ? num(R.koyo) / 100 : 0) + num(R.rousai) / 100);
      res.monthly += g + er;
    });
    var ex = num(cfg.execPay);
    if (ex > 0) { var hp = Math.min(100, Math.max(0, num(cfg.execHonten != null ? cfg.execHonten : 73))) / 100; res.exec = ex * (store === '本店' ? hp : 1 - hp) / od; }
    res.cost = res.hourly + res.monthly + res.exec;
    return res;
  }
  // 売上の見込み：前年の同じ曜日（52週前）×直近8週の昨対。前年がない日・前年と比べられる日が28日未満のときは直近4週の同じ曜日の平均。
  // sales: {YYYYMMDD:{sales}}（WCSAの日別売上）／ fh: {YYYY-MM-DD:金額}（FishHackの納品）
  function k8(d) { return keyOf(d).replace(/-/g, ''); }
  // val：日別売上の1件から金額を取り出す（本店は sales、マルコは net／gross）
  function salesVal(e) { return e ? num(e.sales) : 0; }
  function salesGrowth(sales, today, val) {
    val = val || salesVal;
    var a = 0, b = 0, n = 0;
    for (var i = 1; i <= 56; i++) {
      var d = addDays(today, -i), x = val(sales[k8(d)]), y = val(sales[k8(addDays(d, -364))]);
      if (x > 0 && y > 0) { a += x; b += y; n++; }
    }
    var g = n >= 10 && b > 0 ? a / b : 1;
    return { g: Math.min(1.3, Math.max(0.7, g)), n: n };
  }
  function forecastSales(key, sales, fh, today, growth, val) {
    val = val || salesVal;
    sales = sales || {}; var d = dateOf(key), py = val(sales[k8(addDays(d, -364))]), h = 0, how;
    var gr = growth || salesGrowth(sales, today, val);
    // 前年と比べられる日が4週分そろわないうち（開店1年未満のマルコなど）は、前年を使わず直近の平均で見る
    if (py > 0 && gr.n >= 28) { h = py * gr.g; how = '前年同じ曜日×昨対' + Math.round(gr.g * 100) + '%'; }
    else {
      var v = [], x = addDays(today, -1);
      for (var i = 0; i < 70 && v.length < 4; i++, x = addDays(x, -1)) if (x.getDay() === d.getDay() && !isHoliday(x) && val(sales[k8(x)]) > 0) v.push(val(sales[k8(x)]));
      h = v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : 0; how = v.length ? '直近' + v.length + '週の同じ曜日の平均' : '売上の記録なし';
    }
    var f = 0;
    if (fh) { var t = 0; x = addDays(today, -1); var cnt = 0; for (i = 0; i < 56; i++, x = addDays(x, -1)) if (x.getDay() === d.getDay()) { t += num(fh[keyOf(x)]); cnt++; } f = cnt ? t / cnt : 0; }
    return { honten: Math.round(h), fh: Math.round(f), total: Math.round(h + f), how: how };
  }

  var api = { hallAssign: hallAssign, hallAbility: hallAbility, parseWishTime: parseWishTime, marcoClosedRule: marcoClosedRule, busyInfo: busyInfo, hallRule: hallRule, usualTimeFn: usualTimeFn, wishCheck: wishCheck, applyWishFix: applyWishFix, HELP_POS: HELP_POS, usualPosFn: usualPosFn, adjustForMarco: adjustForMarco, marcoDayPeople: marcoDayPeople, AUTO_RULES: AUTO_RULES, MARCO_RULES: MARCO_RULES, buildMarco: buildMarco, learn: learn, build: build, dayLabor: dayLabor, forecastSales: forecastSales, salesGrowth: salesGrowth, workOf: workOf, staffOf: staffOf, toSessions: toSessions, isHoliday: isHoliday, peopleOfDay: peopleOfDay, keyOf: keyOf, dateOf: dateOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AutoShift = api;
})(typeof window !== 'undefined' ? window : this);
