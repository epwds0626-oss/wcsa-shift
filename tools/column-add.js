/* 今日のコラムに新しいコラムを加える道具（2026-12-26）
   使い方： node tools/column-add.js 新しいコラム.json [YYYY-MM-DD（日本時間の今日。省略可）]
   JSON は配列。項目：vid（元の動画の番号の末尾6桁。同じ物を2回入れないための印）、t、lead、body（段落の配列）、ex（【本店】【マルコ】【共通】の3つ）、try、q
   ・もう出たコラムと今日のコラムは動かさない。明日から、新しいコラムと「料理の科学」を1日おきに並べる
   ・見せる側（column.html・index.html）は変えない
   ・引数なしで動かすと、入っている動画の番号の一覧と本数だけを出す */
const fs = require('fs'), path = require('path');
const F = path.join(__dirname, '..', 'column-data.js');
const src = fs.readFileSync(F, 'utf8');
const load = s => { const w = {}; new Function('window', s)(w); return w; };
const cur = load(src);
const a = src.indexOf('window.WCSA_COLUMNS = ['), b = src.lastIndexOf('];');
const head = src.slice(0, src.indexOf('[', a) + 1), tail = src.slice(b);
// 1本ずつの文字のかたまりに分ける（前に付いている出典の印も一緒に持つ）
const blocks = src.slice(head.length, b).match(/(?:\/\*(?:(?!\*\/)[^])*\*\/\s*)?^\{\s*$[^]*?^\s*\}(?=,?\s*$)/gm) || [];
if (blocks.length !== cur.WCSA_COLUMNS.length) throw new Error('コラムの数が合わない ' + blocks.length + '/' + cur.WCSA_COLUMNS.length);
const vids = (src.match(/\/\* 動画 (\d{6}) /g) || []).map(x => x.match(/\d{6}/)[0]);
if (!process.argv[2]) { console.log('本数', blocks.length, '読んだ動画', vids.join(' ')); process.exit(0); }
const add = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter(c => !vids.includes(c.vid));
const NG = /スキッパーズ|潮見|SKIPPERS|shiomi|東條|TikTok|ティックトック/i, titles = cur.WCSA_COLUMNS.map(c => c.t);
add.forEach(c => {
  const s = JSON.stringify(c), e = m => { throw new Error(m + '：' + c.t); };
  if (!/^\d{6}$/.test(c.vid || '')) e('vid がおかしい');
  if (!c.t || !c.lead || !c.try || !c.q || !(c.body || []).length) e('項目が足りない');
  if ((c.ex || []).length !== 3 || !['本店', 'マルコ', '共通'].every((k, i) => c.ex[i].startsWith('【' + k + '】'))) e('具体例は【本店】【マルコ】【共通】の順に3つ');
  if (NG.test(s)) e('元の店の名前が入っている');
  if (titles.includes(c.t)) e('同じ題名がある');
});
const js = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
const day = process.argv[3] || new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const nb = add.map(c => `/* 動画 ${c.vid} ${day} */\n{\n t:${js(c.t)},\n lead:${js(c.lead)},\n body:[\n${c.body.map(x => '  ' + js(x)).join(',\n')}\n ],\n ex:[\n${c.ex.map(x => '  ' + js(x)).join(',\n')}\n ],\n try:${js(c.try)},\n q:${js(c.q)}\n}`);
const idx = Math.round((Date.parse(day) - Date.parse(cur.WCSA_COLUMN_START)) / 864e5);   // 今日のコラムの位置
if (!(idx >= 0)) throw new Error('日付がおかしい');
const keepN = Math.min(blocks.length, idx + 1), done = blocks.slice(0, keepN), rest = blocks.slice(keepN);
const isSci = x => /\/\* 出典：/.test(x), isVid = x => /^\/\* 動画 /.test(x);
const sci = rest.filter(isSci), old = rest.filter(x => !isSci(x) && !isVid(x)), fresh = rest.filter(isVid).concat(nb);
const out = [];
let wantSci = !isSci(done[done.length - 1]);
while (fresh.length) { if (wantSci && sci.length) out.push(sci.shift()); else out.push(fresh.shift()); wantSci = !wantSci; }
// 残りは、2種類の数の割合に合わせて均等に混ぜる
const S = sci.length, O = old.length;
let s = 0, o = 0;
while (s < S || o < O) { if (s < S && (o >= O || (s + .5) / S <= (o + .5) / O)) out.push(sci[s++]); else out.push(old[o++]); }
const next = head + '\n' + done.concat(out).join(',\n') + '\n' + tail;
const chk = load(next).WCSA_COLUMNS;
if (chk.length !== blocks.length + nb.length) throw new Error('数が合わない');
if (JSON.stringify(chk.slice(0, keepN)) !== JSON.stringify(cur.WCSA_COLUMNS.slice(0, keepN))) throw new Error('もう出たコラムが動いた');
if (new Set(chk.map(c => c.t)).size !== new Set(titles).size + nb.length) throw new Error('コラムが消えた');
fs.writeFileSync(F, next);
console.log('加えた', nb.length, '合計', chk.length);
chk.slice(keepN, keepN + 8).forEach((c, i) => console.log(new Date(Date.parse(day) + (i + 1) * 864e5).toISOString().slice(5, 10), 'No.' + (keepN + i + 1), c.t));
