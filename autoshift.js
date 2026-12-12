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
    defaultAll: ['10:30', '21:30']
  };

  // ---- 時刻・日付の小道具 ----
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
      tmpl[dw] = { days: L.days, dinTarget: dinTarget, dinRank: dinRank, ppl: L.ppl };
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

  // ---- たたき台を作る ----
  // opt: {data, dates:[key...], today, wishes, busy:{key:{name:[start,end]}}, positions, rules}
  function build(opt) {
    var rules = opt.rules || AUTO_RULES, data = opt.data;
    var K = learn(data, opt.today, rules);
    var staffSet = {}; arr(data.staff).forEach(function (n) { staffSet[n] = 1; });
    var edited = {}; arr(data.editedDays).forEach(function (k) { edited[k] = 1; });
    var wishBy = {};
    arr(opt.wishes).forEach(function (w) { (wishBy[w.date] || (wishBy[w.date] = {}))[w.name] = wishBy[w.date][w.name] && wishBy[w.date][w.name] === 'off' ? 'off' : w.type; });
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
      var T = K.tmpl[dw] || (weekend ? K.tmpl[0] || K.tmpl[6] : K.tmpl[5] || K.tmpl[1] || K.tmpl[2]), wish = wishBy[k] || {}, busy = (opt.busy && opt.busy[k]) || {};
      var out = [], used = {}, warn = [];
      var add = function (p) { used[p.name] = 1; out.push(p); if (!p.fixed) inc(weekCnt, p.name + '|' + wk); };

      // 1) 固定の社員はそのまま（決まった休みと休み希望だけ外す）
      arr(data.fixed).forEach(function (f) {
        if ((rules.weeklyOff[f.name] || []).indexOf(d.getDay()) >= 0) { used[f.name] = 1; return; }   // 決まった休みは注意に出さない
        if (wish[f.name] === 'off') { warn.push(f.name + 'は休み希望'); used[f.name] = 1; return; }
        var dinOk = !!(f.posDinner || f.pos) && toMin(f.end) >= 17 * 60;
        add({ name: f.name, start: f.start, end: f.end, fixed: true, fixedDinner: dinOk, posB: f.posBefore || f.pos || '', posL: f.posLunch || f.pos || '', posD: f.posDinner || f.pos || '', why: '固定' });
      });

      if (!T) { warn.push('この曜日の過去のシフトがないため、固定の社員だけ入れました'); }
      var defs = weekend ? rules.weekendSlots : rules.weekdaySlots;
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
        if (busy[n] && toMin(busy[n][0]) < toMin(slot.end) && toMin(slot.start) < toMin(busy[n][1])) return false;
        if ((weekCnt[n + '|' + wk] || 0) >= (K.cap[n] || 0) + (over ? 1 : 0)) return false;
        return true;
      }
      function fill(slot) {
        var cands = Object.keys(K.person).filter(function (n) { return canWork(n, slot); }), over = false;
        // 上限日数の人しかいないときは、昼の決まった枠に限り1日多く入ってもらう（注意を出す）
        if (!cands.length && !slot.optional) { cands = Object.keys(K.person).filter(function (n) { return canWork(n, slot, true); }); over = cands.length > 0; }
        var score = function (n) {
          var G = K.person[n], P = T.ppl[n] || null, s = 0;
          if (n === slot.holder) s += 1000;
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
        if (wish[n] === 'all' && !lunchOnly && toMin(end) < toMin(rules.defaultAll[1])) end = rules.defaultAll[1];   // 通しの希望は夜まで
        var why;
        if (n === slot.holder) why = 'いつもの人（この曜日' + slot.of + '回中' + slot.freq + '回）';
        else if (wish[n] && wish[n] !== 'off') why = '希望あり';
        else if (slot.dinner && !slot.holder) why = 'ディナーの人数合わせ';
        else why = (slot.holder ? slot.holder + 'さんの代わり' : 'この枠') + '（' + (slot.pos || 'この仕事') + 'の経験' + (K.person[n].pos[slot.pos] || 0) + '回）';
        if (slot.holder && n !== slot.holder && wish[slot.holder] === 'off') why += '・' + slot.holder + 'さんは休み希望';
        if (over) { why += '・今週はいつもより1日多い'; warn.push(n + 'さんは今週いつもより1日多い出勤になります'); }
        add({ name: n, start: slot.start, end: end, pos: slot.pos, why: why });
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
        var pos = topKey(G.pos) || '';
        add({ name: n, start: t[0], end: t[1], pos: pos, why: '希望（' + ({ lunch: 'ランチ', dinner: 'ディナー', all: '通し', work: '出勤' }[w] || w) + '）で追加' });
      });

      // 4) ディナーの人数を過去の傾向に合わせる（昼から通しの人・夜の希望の人も数える）
      if (T && !lunchOnly) {
        var night = function () { return out.filter(function (p) { return !p.fixed && toMin(p.end) > 17 * 60; }).length; };
        var r = 0;
        while (night() < T.dinTarget && r < T.dinRank.length) {
          var dr = T.dinRank[r]; r++;
          fill({ holder: dr.holder, start: dr.start, end: dr.end, pos: dr.pos, freq: dr.freq, of: dr.of, dinner: true, optional: true });
        }
        while (night() < T.dinTarget) {          // いつもの夜の人で足りなければ、入れる人を探す
          var before2 = out.length;
          fill({ holder: null, start: rules.defaultDinner[0], end: rules.defaultDinner[1], pos: '', dinner: true, optional: true });
          if (out.length === before2) { warn.push('ディナーの人数が過去より' + (T.dinTarget - night()) + '人少なくなります'); break; }
        }
      }

      if (T && !out.some(function (p) { return p.pos === '洗い場' || p.posB === '洗い場' || p.posL === '洗い場'; })) warn.push('昼に洗い場の人がいません');
      out.sort(function (a, b) { return (b.fixed ? 1 : 0) - (a.fixed ? 1 : 0) || toMin(a.start) - toMin(b.start); });
      days.push({ key: k, dow: d.getDay(), holiday: isHoliday(d), lunchOnly: lunchOnly, people: out, shifts: toSessions(out, lunchOnly), warn: warn });
    });
    days.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
    skipped.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
    return { days: days, skipped: skipped, learned: K };
  }

  var api = { AUTO_RULES: AUTO_RULES, learn: learn, build: build, toSessions: toSessions, isHoliday: isHoliday, peopleOfDay: peopleOfDay, keyOf: keyOf, dateOf: dateOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AutoShift = api;
})(typeof window !== 'undefined' ? window : this);
