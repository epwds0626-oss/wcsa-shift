// ===== 新米くん（会社のことを何でも知っているキャラクター）【R8.12.23 追加】 =====
// ・「米つぶ」の新米くん（R8.12.24 デザイン変更）。絵はSVG、動きはCSS。mood('think') のように呼ぶと表情と動きが替わる。
//     idle ふだん／look きょろきょろ／sleep うとうと／greet あいさつ／think 考え中／idea ひらめいた／oops しまった
// ・ホーム画面とシフト画面では右下に全身で立つ。ほかのタブでは右下の丸いボタンになる。
// ・タップすると、おじぎをして「今いる画面の使い方」と「ヒント帳の今日の企画」を教える。
// ・下の入力欄で質問すると答える。
//     答え方は2通り。(1) この中の知識（KNOW）から探す。どの端末でも動く。
//                     (2) この端末に Gemini のキーが入っていれば、AIが知識と画面の文字を読んで答える。
//     AIが混んでいる時は、自動で聞き直し、それでもだめなら別のモデルに替える（AI_BACKUP）。
// ・Musubu（お知らせ・ノート・タスク・チャット）と改善（店長の提案・スタッフの気づき）も、質問された時に読んで答える。
//     Musubu は、その端末で名前を選んでいる人にだけ答える。チャットと「スタッフ」フォルダのノートと人の名前は、AIには渡さない。
// ・マニュアル（manual.html）の手順は、質問された時に今の内容を読んで答える。ここに書き写さなくてよい。
//     キーは仕入帳の読み取り設定と同じ物（shiire_gemini_key）を使う。キーは端末の中だけに保存される。
// ・知識を足す時は、下の KNOW に1行ずつ足す。k＝探す言葉、a＝答え、go＝「開く」ボタンで開くタブ。
// ・スタッフも外部の人も読めるので、売上・原価・人件費などの社内の数字や、人の名前は書かない。
// ・確かめるときは、アドレスの最後に ?coach=1 を付けると、最初から吹き出しが開く。
(function () {
  'use strict';
  var NAME = '新米くん';
  var W = 112, H = 132;
  var KEY_MIN = 'wcsa_coach_min', KEY_AI = 'shiire_gemini_key', KEY_MODEL = 'shiire_gemini_model', DEF_MODEL = 'gemini-3.6-flash';
  var AI_BACKUP = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];  // 混んでいる時に使う控え
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }

  // ---------- タブの名前と、開いた時のコツ ----------
  var TABS = {
    home:     { n: 'ホーム', tip: ['上のカードから、よく使うページへすぐ行けます。', '「今日の言葉」は毎日かわります。朝礼のひと言に使えます。'] },
    shift:    { n: 'シフト', go: 'shift', tip: ['カレンダーで自分の出勤日を確かめられます。', '希望はメモに時間（例：11時〜）まで書くと、シフトに反映しやすくなります。', 'カレンダーの下の勉強会「1%の力」も読んでみてください。ムダを1%減らすと、修理や新商品や給料に回せます。'] },
    challenge:{ n: 'チャレンジ', go: 'challenge', tip: ['売上・デザート・客単価の目標と、今の進み具合が見られます。', '売上CSVの差分取込では、いつも1つ目のOK（差分取込）を押します。2つ目を押すと日曜の列に全部足されて、数字が壊れます。'] },
    musubu:   { n: 'Musubu', go: 'musubu', tip: ['チームの連絡はここで。どんな変更も、Musubuとグループで共有します。', 'お知らせ＝全員に伝えること。ノート＝手順や決まりを残すもの。タスク＝だれが・いつまでに。チャット＝ふだんの連絡です。', 'ノートを読んだら「確認」を押すと、読んだことがみんなに伝わります。', '左の「検索」で、ノート・タスク・お知らせをまとめて探せます。'] },
    shikomi:  { n: '仕込み', go: 'shikomi', tip: ['仕込みを始める前に、内容・優先順位・数量・何時までにやるかを書きます。', '書いた表は、そのまま引き継ぎのシートになります。'] },
    labor:    { n: '日別人件費', go: 'labor', tip: ['管理者向けのページです。パスワードで守られています。'] },
    nippo:    { n: '日報', go: 'nippo', tip: ['店長の1日の報告です。いちばん大事なのは改善の提案です。', '効果があって定着した改善は、マニュアルに「改善の結果」として入ります。'] },
    shiire:   { n: '仕入帳', go: 'shiire', tip: ['仕入れた品・数量・単価を記録します。文字でも写真でも入れられます。', '単価は、単価表と前回の値段から自動で入ります。'] },
    kaizen:   { n: '改善', go: 'kaizen', tip: ['気づいたことを書くページです。小さなことでも大歓迎です。', '「✍️ 気づいたことを書く」を押し、店・名前・気づいたことを書いて送ります。', '流れは、気づき → 店長が改善提案にする → 試す → 結果を書く、の順です。', '上の四角（判断待ち・試している・効果あり など）を押すと、その状態だけ見られます。'] },
    chosa:    { n: '市場調査', go: 'chosa', tip: ['ほかの店で気づいたことを共有します。投稿は自由で、勤務ではありません。', '全部の項目が必須です。いちばん大事なのは「取り入れるべきこと」です。'] },
    column:   { n: 'コラム', go: 'column', tip: ['1日1本、飲食の経営・サービス・料理の学びが増えていきます。'] },
    hint:     { n: 'ヒント帳', go: 'hint', tip: ['ほかの店の新しい料理やサービスと、本店・マルコで試せる企画が毎朝ふえます。'] },
    manual:   { n: 'マニュアル', go: 'manual', tip: ['仕事の手順はここ。迷ったら、まずマニュアルを開きましょう。'] },
    fish:     { n: '熟成台帳', go: 'fish', tip: ['魚ごとの熟成の日数と旨みの変わり方が見られます。'] },
    study:    { n: '魚の雑学', go: 'study', tip: ['お客様に話せる魚の豆知識です。会話のきっかけにどうぞ。'] },
    cooking:  { n: '料理のコツ', go: 'cooking', tip: ['おいしくなる理由がわかると、毎回同じ味で作れます。'] },
    otoshi:   { n: 'お通し', go: 'otoshi', tip: ['小鉢の献立です。'] }
  };

  // ---------- 新米くんの知識 ----------
  var KNOW = [
    { k: ['会社', 'ワンテーブル', 'One Table', '何の会社'], a: '株式会社One Table Designです。大洗で「海鮮和食 えんやどっと丸」（本店）と「パスタのマルコ」を営んでいます。大洗港の魚を飲食店に届けるFishHackもあります。' },
    { k: ['歴史', '創業', 'いつから', '清水商店'], a: '本店は1907年に「清水商店」として始まりました。今の形の店になったのは2006年です。100年以上つづくお店です。' },
    { k: ['本店', 'えんやどっと丸', '強み', '名物', 'どぶ汁', '鮟鱇', 'あんこう'], a: '本店の強みは、前浜の鮟鱇のどぶ汁、穴子、地魚、そして産地の表示です。これから鮨を主役にしていきます。カウンターは6席。注文はテーブルのiPadです。' },
    { k: ['定休', '休み', '木曜'], a: '本店の定休日は毎週木曜日です。' },
    { k: ['マルコ', 'パスタ'], a: 'パスタのマルコは2025年11月に開店しました。昼だけの営業で、サラダバー・ドリンクバー・QR注文・自家製のティラミスとチーズケーキ・ワイン棚の物販があります。' },
    { k: ['営業時間', '閉店', 'ラストオーダー', 'オーダーストップ', '何時まで'], a: 'マルコはランチ営業です。オーダーストップは15:30、閉店は16:00。15:40までは、お客様を受け入れます。' },
    { k: ['大盛り', '月曜'], a: 'マルコは月曜日に大盛り無料をしています。大盛りは麺が2倍です。' },
    { k: ['予約', '電話'], a: 'マルコは電話での予約を受けていません。Web予約は店内の席（カウンターを含む）が対象で、テラス席は予約に入れていません。' },
    { k: ['テラス', '雨'], a: 'マルコのテラスはテーブル9〜15で、各2名席です。雨の日は使えません。' },
    { k: ['閉店前', '片付け', 'サラダバー', '補充'], a: '閉店前でも、お客様がいる間はドリンクバーやサラダバーを片付けません。閉店間際のお客様にも満足してもらうためです。15時を過ぎて使う人がいなければ、小さい器に替えて量をしぼって補充します。' },
    { k: ['14時', '清掃', '退勤', '17時', '残業'], a: 'マルコでは14時を過ぎたら清掃と整理整頓に入ります。翌日の仕込みは翌朝にします。17時には全員が退勤するのが目標です。' },
    { k: ['大事', '一番', '整理整頓', 'そうじ', '掃除'], a: 'いちばん大事なのは清掃と整理整頓です。これがないと、利益もお店の継続もありません。' },
    { k: ['手洗い', 'まな板', '衛生'], a: '手洗いと、まな板などの調理器具の洗浄はセットです。片方だけで終わらせません。' },
    { k: ['優先', 'ホール', '順番', 'バッシング'], a: 'ホールの優先順位は、料理の提供 → 会計 → トイレのチェック → 案内 → バッシング（片付け）の順です。' },
    { k: ['トイレ'], a: 'お客様が1度でもトイレを使ったら、すぐにチェックします。' },
    { k: ['御膳', '丼', '時間がかかる', '20'], a: '御膳や丼ものの注文が20以上入っていたら、案内の時に「お時間をいただきます」と先に伝えます。' },
    { k: ['あいさつ', '挨拶'], a: 'シフトに入る時は、全員に明るく大きな声であいさつしましょう。あいさつは人生を豊かにする、大事なコミュニケーションです。' },
    { k: ['こころくばり', '心配り', '満足', '集客', 'お客様'], a: 'いちばんの集客は、今いるお客様に満足してもらうことです。「こころくばりできていたか？」を見ます。注文の仕方・荷物置き場・ドリンクの説明・寒さ暑さ・人数と注文数・未提供の料理・追加注文・トイレ・器とテーブルの汚れ・できたての提供・会計の仕方・明るい声かけ。本店はお会計が対面なので、ひと言話しかけましょう。' },
    { k: ['レジ', 'トッピング', 'サブメニュー'], a: '本店のレジは、親メニューを複数にすると、トッピングなどのサブメニューも同じ数になります。数量と金額を必ず確かめてください。' },
    { k: ['共有', 'LINE', '連絡', '変更'], a: 'どんな変更も、Musubuとグループで、チーム全員に共有します。', go: 'musubu' },
    { k: ['発注'], a: '翌日の仕込みと清掃・整理整頓の時に、発注も一緒に確かめます。' },
    { k: ['デシャップ'], a: '本店のランチとディナーには、必ずデシャップを置きます。' },
    { k: ['CSV', '取込', '取り込み', 'アップ'], a: 'チャレンジの売上CSVは毎日取り込みます。差分取込の画面では、いつも1つ目のOKを押します。2つ目を押すと日曜の列に全部足されて数字が壊れます。', go: 'challenge' },
    { k: ['目標', 'KPI', 'チャレンジ'], a: 'チャレンジでは、売上・デザート・客単価を目標にしています。毎日の進み具合が見られます。', go: 'challenge' },
    { k: ['研修費', '200円', '採用', '投稿'], a: '市場調査は、ルールどおりに投稿すると1本200円です。審査の4人全員が採用にすると、投稿した人1人分の会計の30%を研修費として出します（領収書が必要）。', go: 'chosa' },
    { k: ['FishHack', 'フィッシュハック', '卸'], a: 'FishHackは、大洗港の新鮮な魚をほかの飲食店に届ける仕事です。' }
  ];
  Object.keys(TABS).forEach(function (m) {
    var t = TABS[m]; if (!t.go) return;
    KNOW.push({ k: [t.n, t.n + 'の使い方', t.n + 'はどこ'], a: '「' + t.n + '」のページです。' + t.tip.join(''), go: t.go, tab: 1 });
  });

  function knowText() {
    return KNOW.map(function (x) { return '・' + x.a; }).join('\n');
  }

  // ---------- 見た目（DOM） ----------
  var css = '' +
    '#coach{position:fixed;right:10px;bottom:12px;z-index:350;display:none;font-family:"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif;-webkit-tap-highlight-color:transparent}' +
    '#coach.on{display:block}' +
    '#coach-cv{display:block;margin-bottom:13px;width:' + W + 'px;height:' + H + 'px;pointer-events:none;overflow:visible;filter:drop-shadow(0 4px 5px rgba(0,0,0,.22))}' +
    // 新米くんの部品。表情は f- と a-（腕）を、気分（data-mood）ごとに1つだけ見せる
    '.km g,.km path,.km ellipse{transform-box:view-box}.km .v{display:none}' +
    '[data-mood=idle] .m-idle,[data-mood=look] .m-look,[data-mood=sleep] .m-sleep,[data-mood=greet] .m-greet,[data-mood=think] .m-think,[data-mood=idea] .m-idea,[data-mood=oops] .m-oops{display:inline}' +
    '.k-all{transform-origin:200px 415px}.k-body{transform-origin:200px 400px}.k-leaf{transform-origin:198px 94px;transform:rotate(14deg);transition:transform .25s}.k-eye{transform-origin:200px 212px}.k-arm{transform-origin:312px 256px}.k-legL{transform-origin:160px 380px}.k-legR{transform-origin:240px 380px}' +
    '[data-mood=idea] .k-leaf{transform:rotate(0)}[data-mood=oops] .k-leaf{transform:rotate(68deg)}[data-mood=sleep] .k-leaf{transform:rotate(48deg)}' +
    '@media (prefers-reduced-motion:no-preference){' +
      '.k-body{animation:k-breathe 2.8s ease-in-out infinite}.k-leaf{animation:k-sway 3.4s ease-in-out infinite}.k-eye{animation:k-blink 4.6s infinite}' +
      '[data-mood=look] .k-look{animation:k-look 2.6s ease-in-out}[data-mood=look] .k-body{animation:k-lean 2.6s ease-in-out}' +
      '[data-mood=sleep] .k-body{animation:k-nod 3.2s ease-in-out infinite}[data-mood=sleep] .k-leaf{animation:none}[data-mood=sleep] .k-z{animation:k-z 3.2s ease-in infinite}[data-mood=sleep] .k-z2{animation-delay:1.6s}' +
      '[data-mood=greet] .k-all{animation:k-hop .5s ease-out 2}[data-mood=greet] .k-arm{animation:k-wave .36s ease-in-out infinite alternate}' +
      '[data-mood=think] .k-body{animation:k-think 1.6s ease-in-out infinite}[data-mood=think] .k-leaf{animation:k-spin .7s ease-in-out infinite alternate}[data-mood=think] .k-dot{animation:k-dot 1.2s infinite}[data-mood=think] .k-d2{animation-delay:.2s}[data-mood=think] .k-d3{animation-delay:.4s}' +
      '[data-mood=idea] .k-all{animation:k-jump .62s cubic-bezier(.3,0,.4,1) 2}[data-mood=idea] .k-leaf{animation:k-pop .5s ease-out}[data-mood=idea] .k-star{animation:k-star .7s ease-in-out infinite alternate}[data-mood=idea] .k-legL{animation:k-kick .31s ease-in-out 4 alternate}[data-mood=idea] .k-legR{animation:k-kick .31s ease-in-out 4 alternate-reverse}' +
      '[data-mood=oops] .k-all{animation:k-shake .4s linear 3}[data-mood=oops] .k-leaf{animation:none}[data-mood=oops] .k-drop{animation:k-drop 1.4s ease-in infinite}' +
    '}' +
    '@keyframes k-breathe{50%{transform:scale(1.015,.975)}}@keyframes k-sway{0%,100%{transform:rotate(7deg)}50%{transform:rotate(21deg)}}@keyframes k-blink{0%,93%,97%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}' +
    '@keyframes k-look{0%,100%{transform:none}20%,40%{transform:translateX(-20px)}60%,80%{transform:translateX(20px)}}@keyframes k-lean{0%,100%{transform:none}20%,40%{transform:rotate(-4deg)}60%,80%{transform:rotate(4deg)}}' +
    '@keyframes k-nod{0%{transform:none}70%{transform:rotate(9deg) scale(1.01,.97)}78%{transform:rotate(-2deg)}100%{transform:none}}@keyframes k-z{0%{opacity:0;transform:translate(0,20px)}30%{opacity:1}100%{opacity:0;transform:translate(26px,-50px)}}' +
    '@keyframes k-hop{0%,100%{transform:none}20%{transform:scale(1.06,.92)}55%{transform:translateY(-22px)}}@keyframes k-wave{from{transform:rotate(-14deg)}to{transform:rotate(16deg)}}' +
    '@keyframes k-think{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}@keyframes k-spin{from{transform:rotate(-22deg)}to{transform:rotate(34deg)}}@keyframes k-dot{0%,60%,100%{transform:none;opacity:.35}30%{transform:translateY(-12px);opacity:1}}' +
    '@keyframes k-jump{0%,100%{transform:none}18%{transform:scale(1.1,.86)}50%{transform:translateY(-52px) scale(.97,1.05)}84%{transform:scale(1.07,.91)}}@keyframes k-pop{0%{transform:rotate(14deg) scale(.6)}60%{transform:rotate(0) scale(1.35)}100%{transform:rotate(0) scale(1)}}@keyframes k-star{from{opacity:.35}to{opacity:1}}@keyframes k-kick{from{transform:rotate(0)}to{transform:rotate(12deg)}}' +
    '@keyframes k-shake{0%,100%{transform:none}25%{transform:translateX(-9px) rotate(-2deg)}75%{transform:translateX(9px) rotate(2deg)}}@keyframes k-drop{0%{opacity:0;transform:translateY(-14px)}25%{opacity:1}100%{opacity:0;transform:translateY(60px)}}' +
    '#coach{pointer-events:none}#coach-hit{position:absolute;right:22px;bottom:14px;width:62px;height:' + (H - 14) + 'px;pointer-events:auto;cursor:pointer;border-radius:30px}' +
    '#coach-name{position:absolute;right:6px;bottom:2px;background:#1d1d1f;color:#fff;font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;pointer-events:none;letter-spacing:.05em}' +
    '#coach-mini{position:fixed;right:10px;bottom:12px;z-index:450;display:none;width:50px;height:50px;border-radius:50%;border:2px solid #fff;background:#cfe3b4;color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3);padding:0}' +
    '#coach-mini svg{display:block;width:100%;height:100%;border-radius:50%}#coach-mini.on{display:block}#coach-mini small{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);white-space:nowrap;font:700 9px sans-serif;background:#2e9d4b;color:#fff;border-radius:99px;padding:1px 6px}' +
    '#coach-pan{position:fixed;right:8px;z-index:460;width:min(340px,calc(100vw - 16px));max-height:min(70vh,560px);display:none;flex-direction:column;background:#fff;color:#1d1d1f;border:1px solid #e0e2e1;border-radius:20px;box-shadow:0 10px 34px rgba(0,0,0,.18);font:400 14px/1.65 "Zen Kaku Gothic New","Hiragino Sans",sans-serif;overflow:hidden}' +
    '#coach-pan.on{display:flex;animation:coach-pop .26s cubic-bezier(.22,1,.36,1)}' +
    '#coach-pan header{position:static;height:auto;min-height:0;flex:none;flex-direction:row;flex-wrap:nowrap;justify-content:flex-start;display:flex;align-items:center;gap:8px;padding:6px 6px 0 16px;border:0;box-shadow:none;background:#fff}' +
    '#coach-pan header b{font-size:15px}#coach-pan header span{font-size:11px;color:#2e9d4b;font-weight:700;border:1px solid #2e9d4b;border-radius:99px;padding:0 7px}' +
    '#coach-pan header button{margin-left:auto;border:0;background:none;font-size:20px;color:#777;min-width:36px;min-height:36px;cursor:pointer}' +
    '#coach-pan header button+button{margin-left:0}' +
    '#coach-log{min-height:0;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px;flex:1}' +
    '.cm-k,.cm-u{max-width:92%;padding:8px 11px;border-radius:14px;white-space:pre-wrap;word-break:break-word}' +
    '.cm-k{align-self:flex-start;background:#f1f3f2;border-top-left-radius:4px}.cm-u{align-self:flex-end;background:#1d1d1f;color:#fff;border-top-right-radius:4px}' +
    '.cm-k .t{display:block;font-size:11px;font-weight:900;color:#c4213a}.cm-k .i{display:block;font-size:15px;font-weight:900;line-height:1.4;margin:2px 0}' +
    '.cm-k .s{display:block;font-size:12px;color:#5a6660;margin-top:4px}' +
    '.cm-k .st{display:block;border-top:1px solid #dde1df;padding:5px 0;margin-top:4px}.cm-k .st b{display:block;font-size:12px;color:#2e7d43}.cm-k .st em{display:block;font-style:normal;font-size:12px;color:#a3322f}' +
    '#mnd-manual{font-size:15px;line-height:1.75;color:var(--mtext,#1d1d1f);padding:4px 0 10px}#mnd-manual p{margin:3px 0;white-space:pre-wrap}#mnd-manual .nm-h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#e8f0fb;color:#173a63;border-radius:10px;padding:10px 12px;margin-bottom:10px;font-size:14px}#mnd-manual .nm-h b{flex:1 1 220px}' +
    '#mnd-manual .nm-h button{min-height:38px;border:1px solid #9db8d8;background:#fff;color:#173a63;border-radius:8px;padding:0 12px;font:700 13px sans-serif;cursor:pointer}#mnd-manual .nm-c{border-top:1px solid var(--mborder,#ddd);padding:9px 0}#mnd-manual .w{color:#a3322f}#mnd-manual .nm-k{background:#e9f6ef;color:#123;border-radius:10px;padding:9px 12px;margin:8px 0}' +
    '.cm-k .hd{display:block;font-size:12px;font-weight:900;margin-top:10px;color:#2e7d43}' +
    '.cm-k button{color:#1d1d1f;margin:6px 6px 0 0;min-height:32px;padding:0 12px;border-radius:99px;border:1.5px solid #1d1d1f;background:#fff;font:700 12px inherit;cursor:pointer}' +
    '.cm-k button.dr{display:block;width:100%;text-align:left;border:1px solid #cfd3d1;border-radius:10px;padding:6px 10px;margin:5px 0 0;font:700 13px/1.45 inherit;white-space:normal}.cm-k button.dr small{display:block;font-weight:400;font-size:11px;color:#5a6660}' +
    '#coach-chips{flex:none;display:flex;gap:6px;overflow-x:auto;padding:2px 12px 8px;scrollbar-width:none}' +
    '#coach-chips button{flex:none;min-height:32px;padding:0 11px;border-radius:99px;border:1px solid #cfd3d1;background:#fff;font:700 12px inherit;cursor:pointer;color:#1d1d1f}' +
    '#coach-f{display:flex;gap:6px;padding:4px 10px 10px}' +
    '#coach-q{flex:1;min-height:42px;border:1.5px solid #cfd3d1;border-radius:12px;padding:0 12px;font:16px inherit}' +
    '#coach-f button{min-width:56px;border:0;border-radius:12px;background:#1d1d1f;color:#fff;font:700 14px inherit;cursor:pointer}' +
    '.cm-dots{letter-spacing:3px;color:#999}' +
    '@keyframes coach-pop{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}' +
    '@media (prefers-reduced-motion:reduce){#coach-pan.on{animation:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- 米つぶの新米くんの絵 ----------
  function komeSVG(id, box, size) {
    var K = '#2b2328';
    function P(d, f, w, c) { return '<path d="' + d + '" fill="' + (f || 'none') + '" stroke="' + (c || K) + '" stroke-width="' + (w || 7) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
    function E(x, y, a, b, f) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + f + '"/>'; }
    function g(c, h) { return '<g class="' + c + '">' + h + '</g>'; }
    function star(x, y, r, f) { var k = r * .22; return '<path d="M' + x + ' ' + (y - r) + 'Q' + (x + k) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y + 'Q' + (x + k) + ' ' + (y + k) + ' ' + x + ' ' + (y + r) + 'Q' + (x - k) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y + 'Q' + (x - k) + ' ' + (y - k) + ' ' + x + ' ' + (y - r) + 'Z" fill="' + f + '"/>'; }
    function eye(x, y, dx, dy) { return E(x + (dx || 0), y + (dy || 0), 12, 14, K) + E(x + (dx || 0) + 4, y + (dy || 0) - 5, 4, 4, '#fff'); }
    function big(x, y) { return E(x, y, 21, 24, K) + star(x - 1, y - 2, 16, '#fff') + E(x + 9, y + 12, 3, 3, '#fff'); }
    function arm(d) { return P(d, '', 20) + P(d, '', 8, '#fffdf5'); }
    var B = 'M196 92C262 84 312 158 318 246C324 334 274 388 202 388C128 388 82 336 86 252C90 164 134 98 196 92Z';
    var cheeks = E(126, 244, 17, 10, '#f7a08e') + E(276, 240, 17, 10, '#f7a08e');
    var tongue = P('M180 236C186 246 196 246 200 238C204 246 216 246 220 236', '', 6) + P('M206 246C206 262 224 262 222 243Z', '#f08a86', 5);
    var smile = P('M178 236C190 230 212 230 224 236C222 268 182 268 178 236Z', '#c4413f', 6);
    var Ld = arm('M92 270C66 280 52 300 58 318'), Rd = arm('M312 262C340 268 352 288 344 306'), Lu = arm('M94 262C64 246 54 214 62 188'), Ru = arm('M310 254C340 240 350 208 344 180');
    var leafA = P('M200 50C168 54 142 38 134 8C170 2 196 20 200 50Z', '#f4d13c') + P('M200 50C232 54 258 38 266 8C230 2 204 20 200 50Z', '#55b04a');
    var leafB = P('M200 50C176 52 160 42 154 26C178 18 196 30 200 50Z', '#9cbf5a') + P('M200 50C222 50 238 42 246 24C222 16 204 30 200 50Z', '#7fa648');
    var z = function (x, y, n) { return g('k-z k-z' + n, P('M' + x + ' ' + y + 'l26 0l-26 30l26 0', '', 8, '#5f7fa8')); };
    return '<svg id="' + id + '" class="km" viewBox="' + box + '" ' + (size || '') + ' aria-hidden="true">' + g('k-all',
      g('k-legL', P('M160 372L156 414', '', 24) + E(150, 418, 24, 13, K)) + g('k-legR', P('M240 372L244 414', '', 24) + E(250, 418, 24, 13, K)) +
      g('k-body',
        g('v m-idle m-look m-sleep', Ld + Rd) + g('v m-think', Ld) + g('v m-greet', Ld + g('k-arm', Ru)) + g('v m-idea', Lu + Ru) + g('v m-oops', Rd) +
        g('k-leaf', P('M198 98C196 72 198 60 200 48', '', 9, '#3f8f3a') + g('v m-idle m-look m-greet m-think m-idea', leafA) + g('v m-sleep m-oops', leafB)) +
        '<clipPath id="' + id + '-c"><path d="' + B + '"/></clipPath>' + P(B, '#fffdf5') +
        '<g clip-path="url(#' + id + '-c)"><path d="M300 120C330 240 300 360 180 400L340 400L340 100Z" fill="#efe6cf"/><path d="M70 292C140 318 262 318 334 288L334 420L70 420Z" fill="#26332f"/>' + P('M70 292C140 318 262 318 334 288', '', 6) + P('M110 330l18 6M150 352l20 2M236 350l20-3M280 332l14-5M196 372l18 0', '', 5, '#4b5f57') + '</g>' + P(B) + P('M246 124C262 134 274 148 282 166', '', 6, '#d9ccac') +
        '<g transform="translate(202 336) rotate(-5)"><rect x="-40" y="-17" width="80" height="34" rx="7" fill="#fff" stroke="' + K + '" stroke-width="5"/><text x="0" y="9" font-size="24" font-weight="900" text-anchor="middle" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans CJK JP,sans-serif" fill="#c4213a">新米</text></g>' +
        cheeks +
        g('v m-idle', g('k-eye', eye(150, 214) + eye(250, 210)) + tongue) +
        g('v m-look', g('k-look', g('k-eye', eye(150, 214) + eye(250, 210))) + E(202, 244, 8, 9, '#7a2b22')) +
        g('v m-greet', P('M134 218C140 202 160 202 166 218M234 214C240 198 260 198 266 214') + smile) +
        g('v m-think', eye(150, 208, 6, -6) + eye(250, 204, 6, -6) + P('M190 246L212 242', '', 6) + arm('M312 262C330 288 290 300 246 272')) +
        g('v m-idea', big(152, 212) + big(250, 208) + smile) +
        g('v m-sleep', P('M134 214C140 226 160 226 166 214M234 210C240 222 260 222 266 210') + E(204, 246, 9, 11, '#7a2b22')) +
        g('v m-oops', P('M136 205L158 216L136 227M264 201L242 212L264 223') + P('M178 254C186 242 194 258 202 246C210 236 218 254 228 242', '', 6) + arm('M94 262C70 240 84 206 116 200'))) ) +
      g('v m-idea', g('k-star', star(84, 60, 24, '#f4b400') + star(330, 84, 18, '#f4b400') + star(340, 30, 12, '#f4b400'))) +
      g('v m-think', g('k-dot', E(322, 34, 11, 11, K)) + g('k-dot k-d2', E(354, 34, 11, 11, K)) + g('k-dot k-d3', E(386, 34, 11, 11, K))) +
      g('v m-sleep', z(326, 96, 1) + z(334, 66, 2)) +
      g('v m-oops', g('k-drop', P('M336 130C346 146 349 153 349 160A13 13 0 0 1 323 160C323 153 326 146 336 130Z', '#8fd0ee', 5))) + '</svg>';
  }

  var box = document.createElement('div'); box.id = 'coach';
  box.innerHTML = komeSVG('coach-cv', '-10 -60 420 500') + '<div id="coach-hit" role="button" tabindex="0" aria-label="' + NAME + '。タップすると、ヒントを教えてくれます"></div><span id="coach-name">' + NAME + '</span>';
  var mini = document.createElement('button'); mini.id = 'coach-mini'; mini.type = 'button'; mini.setAttribute('aria-label', NAME + 'に聞く'); mini.innerHTML = komeSVG('coach-ms', '64 100 276 276') + '<small>' + NAME + '</small>';
  var pan = document.createElement('section'); pan.id = 'coach-pan'; pan.setAttribute('aria-label', NAME);
  pan.innerHTML = '<header><b>' + NAME + '</b><button type="button" data-c="set" aria-label="設定">⋯</button><button type="button" data-c="close" aria-label="閉じる">×</button></header>' +
    '<div id="coach-log" aria-live="polite"></div><div id="coach-chips"></div>' +
    '<form id="coach-f"><input id="coach-q" type="text" enterkeyhint="send" placeholder="' + NAME + 'に聞いてみる" autocomplete="off"><button type="submit">聞く</button></form>';
  document.body.appendChild(box); document.body.appendChild(mini); document.body.appendChild(pan);
  var hit = box.querySelector('#coach-hit'), log = pan.querySelector('#coach-log'), chips = pan.querySelector('#coach-chips'), qIn = pan.querySelector('#coach-q');

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function shopName() { return (typeof currentShop !== 'undefined' && currentShop === 1) ? 'マルコ' : '本店'; }
  function greet() { var h = new Date().getHours(); return h < 11 ? 'おはようございます！' : h < 15 ? 'お疲れさまです！' : 'きょうもありがとうございます！'; }

  // ---------- 今どの画面か ----------
  function curMode() {
    var ws = document.querySelectorAll('[id$="-wrapper"]');
    for (var i = 0; i < ws.length; i++) { if (ws[i].style.display && ws[i].style.display !== 'none') return ws[i].id.replace('-wrapper', ''); }
    var hs = document.getElementById('home-screen'); if (hs && hs.style.display && hs.style.display !== 'none') return 'home';
    var ch = document.getElementById('page-challenge');
    if (ch && ch.offsetParent) return 'challenge';
    return 'shift';
  }
  function screenText(m) {
    // AIに渡す画面の文字。お金や人件費のページ、人の名前が並ぶページ（改善・市場調査・Musubu）は渡さない。
    if (/^(labor|nippo|shiire|challenge|kaizen|chosa|musubu)$/.test(m)) return '';
    try {
      var el = m === 'home' ? document.getElementById('home-screen') : m === 'shift' || m === 'challenge' ? document.body : null;
      if (!el) { var f = document.querySelector('#' + m + '-wrapper iframe'); el = f && f.contentDocument && f.contentDocument.body; }
      return el ? String(el.innerText || '').replace(/\s+\n/g, '\n').slice(0, 5000) : '';
    } catch (e) { return ''; }
  }
  function openTab(m) {
    try {
      closePan();
      if (/^(shift|challenge|musubu|shikomi|labor)$/.test(m)) { if (typeof hideHomeScreen === 'function') hideHomeScreen(); switchMode(m, typeof currentShop !== 'undefined' ? currentShop : 0); }
      else if (typeof menuGo === 'function') menuGo(m);
    } catch (e) {}
  }

  // ---------- ヒント帳の企画 ----------
  var news = null, idx = 0, lastShop = '';
  function loadNews() {
    if (news) return Promise.resolve(news);
    return fetch('hint-news.json?v=' + new Date().toISOString().slice(0, 10)).then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) { news = Array.isArray(d) ? d : []; return news; }).catch(function () { news = []; return news; });
  }
  function ideas() {
    var s = shopName() + 'の企画', a = (news || []).filter(function (x) { return x.forShop === s && x.idea && x.hint; });
    return a.length ? a : (news || []).filter(function (x) { return x.idea && x.hint; });
  }
  function ideaMsg(step) {
    var a = ideas(); if (!a.length) return null;
    if (lastShop !== shopName()) { lastShop = shopName(); idx = 0; step = 0; }
    idx = ((idx + (step || 0)) % a.length + a.length) % a.length;
    var x = a[idx];
    return '<span class="t">' + esc(shopName()) + 'で試せる企画 ' + (idx + 1) + '/' + a.length + '</span><span class="i">「' + esc(x.idea) + '」</span>' + esc(x.hint) +
      (x.measure ? '<span class="s">見る数字：' + esc(x.measure) + '</span>' : '') +
      '<button type="button" data-c="idea">次の企画</button><button type="button" data-go="hint">ヒント帳で読む</button>';
  }

  // ---------- マニュアル（manual.html の中身を読む） ----------
  // 編集した内容は Firebase の manualv2、元の内容と現場ルールは manual.html にある。質問された時に1回だけ読む。
  var MAN = null, manP = null, KZP = null;  // KZP：改善をどの項目に入れるかを決める関数（manual.html の kzPlace）
  var SECN = { hall: 'ホール', kitchen: 'キッチン', ops: 'オペレ' };
  function wait(p, ms) { return Promise.race([p, new Promise(function (ok, ng) { setTimeout(function () { ng(new Error('時間切れ')); }, ms); })]); }
  function clean(t) { return String(t == null ? '' : t).replace(/（(例|仮)[：）][^（）]*様[^（）]*）/g, '').replace(/^（仮）/, '').replace(/[、／]?[^、。／\n]*原価[約￥]?[0-9０-９][^、。／\n]*/g, '').replace(/[^。]*0626[^。]*。/g, '').trim(); }
  function loadManual() {
    if (MAN) return Promise.resolve(MAN);
    if (manP) return manP;
    var base = wait(fetch('manual.html').then(function (r) { if (!r.ok) throw r.status; return r.text(); }), 20000).then(function (t) {
      function cut(a, b) { var i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('マニュアルの形が変わりました'); return t.slice(i, j); }
      return new Function(cut('var DEFAULTS={', 'var state={') + '\n' + cut('var RULES=[', 'function renderRules') + '\nreturn {d:DEFAULTS,r:RULES,k:kzPlace};')();
    }).catch(function () { return { d: {}, r: [] }; });
    var fb = [];
    ['enya', 'marco'].forEach(function (sh) { ['hall', 'kitchen', 'ops'].forEach(function (sec) {
      fb.push(wait(Promise.resolve().then(function () { return firebase.database().ref('manualv2/' + sh + '/' + sec).once('value'); }), 8000)
        .then(function (x) { var v = x.val(); return { sh: sh, sec: sec, p: v && v.positions }; }).catch(function () { return { sh: sh, sec: sec }; }));
    }); });
    manP = Promise.all([base, Promise.all(fb)]).then(function (a) {
      var out = []; KZP = a[0].k || null;
      a[1].forEach(function (f) {
        var arr = f.p || ((a[0].d[f.sh] || {})[f.sec]) || [];
        (Array.isArray(arr) ? arr : Object.keys(arr).map(function (k) { return arr[k]; })).forEach(function (p, i) {
          // 原価・防犯・常連様の話は、社内の情報なので新米くんは話さない
          if (!p || !p.name || /未登録|原価|コスト/.test(p.name)) return;
          out.push({ sh: f.sh, sec: f.sec, i: i, name: p.name, raw: p, draft: /（仮）/.test(p.note || ''), note: clean(p.note),
            tl: (p.timeline || []).filter(Boolean).map(function (t) { return { time: t.time || '', task: clean(t.task), caution: clean(t.caution), limit: clean(t.limit) }; }),
            man: (p.manual || []).filter(function (m) { return m && !/常連|防犯|原価/.test(m.h || ''); }).map(function (m) { return { h: m.h || '', body: clean(m.body) }; }) });
        });
      });
      a[0].r.forEach(function (x) { out.push({ sh: '', sec: 'rules', name: '現場ルール ' + x.t, note: '', tl: [], man: [{ h: x.t, body: x.items.map(function (it) { return '・' + it[0]; }).join('\n') }] }); });
      manP = null; if (out.length) MAN = out;
      return out;
    });
    return manP;
  }
  var ALIAS = [[/刺し場/g, '刺場'], [/揚げ場/g, '揚場'], [/煮焼き場/g, '煮焼場'], [/フロア|接客/g, 'ホール'], [/厨房/g, 'キッチン'], [/クローズ|閉め作業/g, '閉店作業'], [/揚げ方/g, '揚げ方 '], [/ケーキ持ち込み|ドリンク持ち込み/g, '持ち込み']];
  function words(q) {
    ALIAS.forEach(function (a) { q = q.replace(a[0], a[1]); });
    q = q.replace(/本店|えんやどっと丸|パスタのマルコ|マルコ|マニュアル|手順|教えて|おしえて|ください|下さい|について|とは|やり方|仕方|しかた|方法|どうやって|どうする|どう|何|なに|ルール|知りたい|見せて|仕事|内容|流れ|大事|対応|確認/g, ' ');
    return (q.match(/[一-龥々ァ-ヶーA-Za-z0-9０-９]+(?:[いえきしちりけせてべめれげ][一-龥々]+)*/g) || []).filter(function (w) { return w.length >= 2; }).concat(q.match(/お通し|おしぼり|まな板|お盆|お吸い物/g) || []);
  }
  var WANT = /マニュアル|手順|しかた|流れ|仕事|方法|[いえきけしせちてめりれ]方|対応/;  // 手順を聞いている言葉
  function askShop(q) { return /マルコ/.test(q) ? 'marco' : /本店|えんや/.test(q) ? 'enya' : shopName() === 'マルコ' ? 'marco' : 'enya'; }
  // 質問に合うマニュアルを、合う順に返す。strong＝名前や見出しに言葉がそのまま入っている
  function findManual(q) {
    var all = JSON.stringify((MAN || []).map(function (p) { return [p.name, p.tl, p.man]; })), ws = [];
    // 「消灯時間」のように、そのままでは見つからない長い言葉は、2文字ずつに分けて探す
    words(q).forEach(function (w) { if (w.length >= 4 && all.indexOf(w) < 0) ws.push.apply(ws, [w.slice(0, 2), w.slice(2)].filter(function (x) { return !/^(時間|場所|内容|手順|作業)$/.test(x); })); else ws.push(w); });
    var sh = askShop(q), sec = /ホール|フロア|接客/.test(q) ? 'hall' : /キッチン|厨房/.test(q) ? 'kitchen' : '';
    var want = WANT.test(q), res = [];
    (MAN || []).forEach(function (p) {
      if (p.sh && p.sh !== sh) return;
      var sc = 0, strong = false, best = null, bs = 0;
      ws.forEach(function (w) {
        if (p.name.indexOf(w) >= 0) { sc += 6 + w.length; if (w.length >= 3 || p.name === w || want) strong = true; }
        p.man.forEach(function (m) { var s = m.h.indexOf(w) >= 0 ? 5 + w.length : m.body.indexOf(w) >= 0 ? 1 : 0; if (s > bs) { bs = s; best = m; } if (s > 1 && (w.length >= 3 || want)) strong = true; });
        if (p.tl.some(function (t) { return (t.task + t.caution).indexOf(w) >= 0; })) sc += 1.5;
      });
      sc += bs;
      if (sec && p.sec === sec && (want || sc)) { sc += 3; if (want) strong = true; }
      if (sc > 0 && p.sec === 'rules') sc += 0.6;  // 同じくらいなら現場ルールを先に
      if (sc > 0) res.push({ p: p, sc: sc, strong: strong, m: bs > 1 ? best : null });
    });
    return res.sort(function (a, b) { return (b.strong - a.strong) || (b.sc - a.sc); });
  }
  // この項目に入っている「効果ありの改善」（DOCS を読み終えている時だけ）
  function manKaizen(p) { return !KZP || !DOCS ? [] : DOCS.filter(function (d) { return d.st === '効果あり' && d.sh === p.sh && KZP(d.sh, d.p) === p.name; }); }
  function manTitle(p) { return (p.sh ? (p.sh === 'marco' ? 'マルコ' : '本店') + '・' + SECN[p.sec] + '「' : '「') + p.name + '」'; }
  function manHTML(p, only) {
    var h = '<span class="t">' + esc(p.sh ? 'マニュアル' : '本店・マルコ共通') + '</span><span class="i">' + esc(manTitle(p)) + '</span>';
    if (p.draft) h += '<span class="s">この内容は、まだ仮のものです。店長に確かめてください。</span>';
    if (only) h += '<b>' + esc(only.h) + '</b>\n' + esc(only.body);
    else {
      if (p.note) h += esc(p.note) + '\n';
      var kz = manKaizen(p);
      if (kz.length) h += '<span class="hd">改善で決まったこと</span>' + kz.map(docRow).join('');
      h += p.tl.map(function (t) { return '<span class="st"><b>' + esc(t.time) + '</b>' + esc(t.task) + (t.caution ? '<em>注意：' + esc(t.caution) + '</em>' : '') + (t.limit ? '<em>目安：' + esc(t.limit) + '</em>' : '') + '</span>'; }).join('');
      if (!p.tl.length) h += p.man.map(function (m) { return '<span class="st"><b>' + esc(m.h) + '</b>' + esc(m.body) + '</span>'; }).join('');
    }
    var k = MAN.indexOf(p);
    if (only && (p.tl.length || p.man.length > 1)) h += '<button type="button" data-man="' + k + '">全体の流れ</button>';
    if (!only && p.tl.length) h += p.man.slice(0, 6).map(function (m) { return '<button type="button" data-man="' + k + '" data-h="' + esc(m.h) + '">' + esc(m.h) + '</button>'; }).join('');
    return h + '<button type="button" data-open="' + k + '">マニュアルで見る</button>';
  }
  function manAnswer(q, r) {
    var p = r[0].p, want = !r[0].m || /マニュアル|流れ|仕事/.test(q);
    var more = r.slice(1).filter(function (x) { return x.strong && x.p.sec !== 'rules'; }).slice(0, 5).map(function (x) { return '<button type="button" data-man="' + MAN.indexOf(x.p) + '">' + esc(x.p.name) + '</button>'; }).join('');
    return manHTML(p, want ? null : r[0].m) + (more ? '<span class="s">ほかに合いそうなページ</span>' + more : '');
  }
  function manText(q) {  // AIに渡すマニュアルの文字
    var t = '';
    findManual(q).slice(0, 6).some(function (x) {
      var p = x.p, a = '■' + manTitle(p) + (p.draft ? '（仮の内容）' : '') + '\n' + p.note + '\n' + p.tl.map(function (y) { return y.time + '：' + y.task + (y.caution ? '（注意：' + y.caution + '）' : '') + (y.limit ? '（目安：' + y.limit + '）' : ''); }).join('\n') + '\n' + p.man.map(function (m) { return '【' + m.h + '】' + m.body; }).join('\n') + manKaizen(p).map(function (d) { return '\n【改善で決まったこと】' + d.title + '：' + (d.p.idea || d.p.result || ''); }).join('') + '\n';
      if (t.length + a.length > 12000) return true;
      t += a; return false;
    });
    return t;
  }
  // Musubuのノートのうち、マニュアルと同じ手順のもの。正しい中身はマニュアルなので、Musubuではマニュアルの今の内容を映す。
  // [店, 題名, 種類, 項目]。題名は前から順に見て、最初に合ったものを使う
  var NOTE_MAP = [
    ['enya', /^揚場マニュアル/, 'kitchen', '揚場'], ['enya', /^(煮方|焼き場)マニュアル/, 'kitchen', '煮焼場'], ['enya', /^刺し場・カウンターマニュアル|酢飯|ネタケース/, 'kitchen', '刺場'],
    ['enya', /^洗い場マニュアル/, 'kitchen', '洗い場'], ['enya', /^デシャップマニュアル/, 'kitchen', 'デシャップ'], ['enya', /^衛生管理マニュアル|^カウンター清掃マニュアル/, 'kitchen', '衛生・清掃（共通）'],
    ['enya', /^閉店作業マニュアル|^元栓の確認/, 'kitchen', '閉店作業（共通）'], ['enya', /^ホールマニュアル|^ご予約席セッティング/, 'hall', 'ホール（フロア）'], ['enya', /^電話対応マニュアル/, 'hall', '案内・電話対応'],
    ['enya', /^団体利用時/, 'hall', '団体・フリー対応'], ['enya', /^持ち込み料/, 'hall', '持ち込み・料金'],
    ['enya', /^ホール業務の優先順位|^トイレチェック・バッシング|^ホール営業中作業の優先順位/, 'ops', 'ホールの基本動作'], ['enya', /^営業終了後の(清掃|掃除)/, 'ops', '開店・閉店・照明'],
    ['marco', /^スタッフ行動優先順位/, 'hall', 'ホールの基本・優先順位'], ['marco', /^テーブルセッティング|^ホール改善点|^メニュー棚と椅子/, 'hall', '開店準備・セッティング'], ['marco', /締め作業マニュアル化（ホール）/, 'hall', '撤収・清掃（ホール）'],
    ['marco', /^閉店後の締め作業|^定休日前|^シンクの閉め方/, 'kitchen', '撤収・清掃（キッチン）'], ['marco', /^タイムラインと曜日別/, 'kitchen', 'キッチンの1日'], ['marco', /^パスタの仕上げのチーズ/, 'kitchen', '料理の基準'],
    ['marco', /^来客が少ない時/, 'ops', 'ヒマな時にすること'], ['marco', /^マルコ賄い/, 'ops', '営業時間と退勤の決まり'], ['marco', /^品切れメニュー/, 'hall', 'ホールの基本・優先順位']
  ];
  function noteMap(sh, title) { var t = String(title || '').trim(), m = NOTE_MAP.filter(function (x) { return x[0] === sh && x[1].test(t); })[0]; return m ? { sh: sh, sec: m[2], name: m[3] } : null; }
  // Musubuのノート画面に、マニュアルの今の内容を出す（index.html の MloadND から呼ぶ）
  var noteAsOld = '';   // 「元のノート」を開いているノート
  function showNoteManual(sh, n) {
    var ta = document.getElementById('mnd-body'), v = document.getElementById('mnd-manual'); if (!ta) return;
    if (!v) { v = document.createElement('div'); v.id = 'mnd-manual'; ta.parentNode.insertBefore(v, ta); }
    var m = noteMap(sh, n.title), key = sh + '/' + n.id;
    if (!m) { v.style.display = 'none'; ta.style.display = ''; v.removeAttribute('data-k'); return; }
    var old = noteAsOld === key; v.style.display = ''; ta.style.display = old ? '' : 'none'; ta.readOnly = false;
    if (v.getAttribute('data-k') === key + old) return;   // 同じノートの描き直しでは作り直さない（読んでいる途中で動かない）
    v.setAttribute('data-k', key + old);
    function head(t) { return '<div class="nm-h"><b>📘 ' + t + '</b><button type="button" data-n="open">マニュアルを開く</button><button type="button" data-n="old">' + (old ? 'マニュアルを見る' : '元のノートを見る') + '</button></div>'; }
    v.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-n') === 'open') openManual(m);
      else { noteAsOld = old ? '' : key; showNoteManual(sh, n); }
    };
    if (old) { v.innerHTML = head('下は、前に書かれたノートです。中身が違う時は、マニュアルが正しい内容です。'); return; }
    v.innerHTML = head('マニュアルを読んでいます…');
    Promise.all([loadManual(), loadDocs()]).then(function () {
      if (v.getAttribute('data-k') !== key + old) return;
      var p = (MAN || []).filter(function (x) { return x.sh === sh && x.sec === m.sec && x.name === m.name; })[0];
      if (!p) { v.innerHTML = head('マニュアルを読めませんでした。前のノートを出しています。'); ta.style.display = ''; v.removeAttribute('data-k'); return; }
      var w = p.raw, kz = manKaizen(p);
      v.innerHTML = head('マニュアル「' + esc(p.name) + '」の今の内容です。直す時は、マニュアルの方を直します。') + (w.note ? '<p>' + esc(w.note) + '</p>' : '') +
        (kz.length ? '<div class="nm-k"><b>🎉 改善で決まったこと</b>' + kz.map(function (d) { return '<p><b>' + esc(d.title) + '</b><br>' + esc(d.p.idea || d.p.result || '') + '</p>'; }).join('') + '</div>' : '') +
        arr(w.timeline).map(function (t) { return '<div class="nm-c"><b>' + esc(t.time) + (t.slot ? '　' + esc(t.slot) : '') + '</b><p>' + esc(t.task) + '</p>' + (t.caution ? '<p class="w">注意：' + esc(t.caution) + '</p>' : '') + (t.limit ? '<p class="w">目安：' + esc(t.limit) + '</p>' : '') + '</div>'; }).join('') +
        arr(w.manual).map(function (x) { return '<div class="nm-c"><b>' + esc(x.h) + '</b><p>' + esc(x.body) + '</p></div>'; }).join('');
    });
  }
  window.wcsaNoteManual = { show: showNoteManual, has: noteMap };
  function openManual(p) {
    openTab('manual'); var n = 0;
    var iv = setInterval(function () {
      var f = document.getElementById('manual-frame'), w = f && f.contentWindow; n++;
      try {
        if (w && w.setSec && w.state && w.document.readyState === 'complete') {
          clearInterval(iv); if (p.sh) w.setShop(p.sh); w.setSec(p.sec);
          if (p.sec !== 'rules') setTimeout(function () { try { var i = w.curList().map(function (x) { return x.name; }).indexOf(p.name); if (i >= 0) w.openPos(i); } catch (e) {} }, 700);
        }
      } catch (e) { clearInterval(iv); }
      if (n > 60) clearInterval(iv);
    }, 250);
  }

  // ---------- Musubu と改善（みんなが書いた中身を読む） ----------
  var DOCS = null, docAt = 0, docP = null, musubuOK = false;
  var STL = { '提案': '判断待ち', '採用・試行中': '試している', '効果あり（定着）': '効果あり', '効果なし（やめる）': '効果なし', '保留': '保留', '見送り': '見送り' };
  var SECRET = /パスワード|パスコード|暗証番号|口座番号|ログインID/i;
  function arr(v) { return (Array.isArray(v) ? v : Object.keys(v || {}).map(function (k) { return v[k]; })).filter(Boolean); }
  function md(ts) { var d = new Date(ts); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function loadDocs() {
    var me = store('musubu_username');
    if (DOCS && Date.now() - docAt < 180000 && musubuOK === !!me) return Promise.resolve(DOCS);
    if (docP) return docP;
    musubuOK = !!me;
    var out = [], bad = 0;
    function get(q) { return wait(Promise.resolve().then(function () { return q(firebase.database()).once('value'); }), 10000).then(function (x) { return x.val() || {}; }).catch(function () { bad++; return {}; }); }
    var jobs = [get(function (d) { return d.ref('kaizen_notes').orderByKey().limitToLast(300); }).then(function (v) {
      arr(v).forEach(function (n) { if (n.text) out.push({ src: 'kaizen', kind: '気づき', sh: n.shop === 'marco' ? 'marco' : 'enya', title: String(n.text).slice(0, 40), body: n.text + (n.idea ? '\nこうしたら：' + n.idea : ''), meta: md(n.at || 0) + '　' + (n.picked && n.picked.k && !n.picked.skip ? '店長が改善提案にしました' : n.picked && n.picked.skip ? '店長が読みました' : '店長が読むのを待っています'), ts: n.at || 0, find: String(n.text).slice(0, 12), ai: true }); });
    })];
    ['enya', 'marco'].forEach(function (sh) {
      // 日報からは改善提案だけを取り出す。数字や「社長への情報共有」は使わない
      jobs.push(get(function (d) { return d.ref('nippo/' + sh).orderByKey().limitToLast(400); }).then(function (v) {
        Object.keys(v).forEach(function (k) {
          if (!/^\d{8}$/.test(k)) return;
          arr((v[k] || {}).proposals).forEach(function (p) {
            if (!p.title) return; var st = STL[p.status] || '判断待ち';
            out.push({ src: 'kaizen', kind: '改善提案', sh: sh, st: st, p: p, title: p.title, ts: new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8)).getTime(), meta: st + '　' + (+k.slice(4, 6)) + '/' + (+k.slice(6, 8)) + 'の提案', find: p.title, ai: true,
              body: [['何が起きたか', p.problem], ['どう変える', p.idea], ['なぜ', p.cause], ['ねらい', p.effect], ['結果', p.result], ['代表から', p.decisionNote]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + '：' + x[1]; }).join('\n') });
          });
        });
      }));
      if (!me) return;
      var b = 'stock/' + sh + '/';
      jobs.push(get(function (d) { return d.ref(b + 'notices'); }).then(function (v) { arr(v).forEach(function (n, i) { out.push({ src: 'musubu', kind: 'お知らせ', sh: sh, title: n.title || '', body: n.body || '', meta: (n.kind === 'important' ? '重要　' : '') + (n.date || ''), imp: n.kind === 'important', ts: i, ai: true }); }); }));
      jobs.push(get(function (d) { return d.ref(b + 'notes'); }).then(function (v) { arr(v).forEach(function (n) {
        if (noteMap(sh, n.title)) return;   // マニュアルと同じ手順は、マニュアルの方で答える
        var c = arr(n.comments).map(function (x) { return x.text; }).filter(Boolean);
        out.push({ src: 'musubu', kind: 'ノート', sh: sh, id: n.id, title: n.title || '', body: (n.body || '') + (c.length ? '\n返信：' + c.join('／') : ''), meta: (n.important ? '重要　' : '') + (n.date || ''), imp: !!n.important, ts: n.seq || 0, ai: n.folder !== 'staff' });
      }); }));
      jobs.push(get(function (d) { return d.ref(b + 'tasks'); }).then(function (v) { arr(v).forEach(function (t, i) {
        var m = /^(\d+)\/(\d+)$/.exec(t.due || ''), over = m && !t.done && new Date(new Date().getFullYear(), +m[1] - 1, +m[2] + 1) <= new Date();
        out.push({ src: 'musubu', kind: 'タスク', sh: sh, title: t.text || '', body: '', done: !!t.done, over: !!over, meta: (t.done ? '完了' : over ? '期限切れ' : 'まだ') + (t.due && t.due !== '-' ? '　期限 ' + t.due : ''), who: t.assign || '', ts: i, ai: true });
      }); }));
      jobs.push(get(function (d) { return d.ref(b + 'chat').limitToLast(50); }).then(function (v) { arr(v).forEach(function (m) { if (m.text) out.push({ src: 'musubu', kind: 'チャット', sh: sh, title: String(m.text).slice(0, 40), body: m.text, meta: md(m.ts || 0) + ' ' + (m.time || ''), who: m.user || '', ts: m.ts || 0, ai: false }); }); }));
    });
    docP = Promise.all(jobs).then(function () {
      docP = null; DOCS = out.filter(function (d) { return !SECRET.test(d.title + d.body); });
      docAt = bad ? 0 : Date.now();   // 読めなかった物があれば、次の質問で読み直す
      DOCS.bad = bad; return DOCS;
    });
    return docP;
  }
  var LISTW = /改善|カイゼン|気づき|気付き|提案|Musubu|ムスブ|むすぶ|お知らせ|知らせ|連絡事項|連絡|チャット|会話|タスク|やること|ノート|ページ|一覧|最近|最新|新しい|新着|今日|未読|未完了|期限切れ|期限|残って|残り|状況|まとめ|試している|試してる|試し中|試行中|効果あり|効果なし|効果|判断待ち|保留|見送り|うまくいった|結果|ある|ない|全部|みんな|スタッフ|店長|出て|いる|こと|もの|から|書いて|届いて/gi;
  function docWords(q) { return words(q.replace(LISTW, ' ')); }
  function docKind(q) {
    if (/改善|カイゼン|気づき|気付き|試している|試してる|効果(あり|なし)/i.test(q)) return 'kaizen';
    if (/お知らせ/.test(q)) return 'お知らせ';
    if (/タスク|やること/.test(q)) return 'タスク';
    if (/チャット/.test(q)) return 'チャット';
    if (/ノート/.test(q) && !/マニュアル/.test(q)) return 'ノート';
    if (/Musubu|ムスブ|むすぶ|連絡事項|新しい連絡|最近の連絡/i.test(q)) return 'musubu';
    return '';
  }
  function inKind(d, k) { return !k || d.src === k || d.kind === k; }
  function findDocs(q) {
    var ws = docWords(q), k = docKind(q), sh = /マルコ/.test(q) ? 'marco' : /本店|えんや/.test(q) ? 'enya' : '', here = askShop(q);
    if (!ws.length && !k) { var one = /^[^一-龥]*([一-龥])[^一-龥]*$/.exec(q); if (one) ws = [one[1]]; }  // 「氷」のような1文字
    if (!ws.length) return [];
    return (DOCS || []).map(function (d) {
      if (!inKind(d, k) || (sh && d.sh !== sh)) return null;
      var sc = 0, all = true;
      ws.forEach(function (w) { var a = d.title.indexOf(w) >= 0 ? 5 + w.length : d.body.indexOf(w) >= 0 ? 2 : 0; if (!a) all = false; sc += a; });
      if (!sc) return null;
      return { d: d, sc: sc + (all ? 4 : 0) + (d.sh === here ? 1 : 0) + (d.kind === 'チャット' ? -1 : 0) - (d.done ? 2 : 0), all: all };
    }).filter(Boolean).sort(function (a, b) { return (b.all - a.all) || (b.sc - a.sc) || (b.d.ts - a.d.ts); });
  }
  var REG = [];  // ボタンと中身のひも付け。読み直しても、前のボタンが別の物を開かないようにする
  function rid(d) { if (d.rid === undefined) d.rid = REG.push(d) - 1; return d.rid; }
  var shopL = { enya: '本店', marco: 'マルコ' };
  function docRow(d) { return '<button type="button" class="dr" data-doc="' + rid(d) + '"><small>' + esc(shopL[d.sh] + '・' + d.kind + '　' + d.meta) + '</small>' + esc(d.title) + '</button>'; }
  function docHTML(d) {
    return '<span class="t">' + esc((d.src === 'kaizen' ? '改善' : 'Musubu') + '・' + shopL[d.sh] + '・' + d.kind) + '</span>' + (d.kind === 'チャット' || d.kind === '気づき' ? '' : '<span class="i">' + esc(d.title) + '</span>') +
      esc(d.body || '') + '<span class="s">' + esc(d.meta + (d.who ? '　' + d.who : '')) + '</span><button type="button" data-docopen="' + rid(d) + '">' + (d.src === 'kaizen' ? '改善' : 'Musubu') + 'で見る</button>';
  }
  function needName() { return 'Musubuの中身は、名前を選んだ人だけが見られます。Musubuを開いて、自分の名前を選んでから、もう一度聞いてください。<button type="button" data-go="musubu">「Musubu」を開く</button>'; }
  function badNote() { return DOCS && DOCS.bad ? '<span class="s">電波が弱く、読めなかった所があります。もう一度聞くと読み直します。</span>' : ''; }
  // 「お知らせは？」「試している改善は？」のように、一覧を聞かれた時の答え
  function listAnswer(q) {
    var k = docKind(q); if (!k || docWords(q).length || /書き方|どこ|(^|[^こ])とは|やり方|方法/.test(q)) return null;
    if (k !== 'kaizen' && !musubuOK) return needName();
    var both = k === 'kaizen' && !/本店|えんや|マルコ/.test(q), sh = askShop(q);
    var L = DOCS.filter(function (d) { return inKind(d, k) && (both || d.sh === sh); }), name = both ? '本店・マルコ' : shopL[sh];
    function top(a, n) { return a.slice().sort(function (x, y) { return ((y.imp ? 1 : 0) - (x.imp ? 1 : 0)) || (y.ts - x.ts); }).slice(0, n); }
    function sec(t, a, n) { return a.length ? '<span class="hd">' + esc(t) + '　' + a.length + '件</span>' + top(a, n).map(docRow).join('') : ''; }
    function of(x) { return L.filter(function (d) { return d.kind === x; }); }
    var h = '';
    if (k === 'kaizen') {
      var want = /試し|試行|試す/.test(q) ? '試している' : /効果なし/.test(q) ? '効果なし' : /効果|うまくいった|結果/.test(q) ? '効果あり' : /判断待ち/.test(q) ? '判断待ち' : /保留/.test(q) ? '保留' : /見送り/.test(q) ? '見送り' : '';
      var ps = of('改善提案'), only = /気づき|気付き/.test(q);
      (want ? [want] : only ? [] : ['試している', '効果あり', '判断待ち']).forEach(function (s) { h += sec(s, ps.filter(function (d) { return d.st === s; }), want ? 8 : 3); });
      if (!want) h += sec('スタッフの気づき', of('気づき'), only ? 8 : 3);
      return '<span class="i">' + esc(name) + 'の改善' + (want ? '（' + want + '）' : '') + '</span>' + (h || '今は、当てはまるものがありません。') + badNote() + '<button type="button" data-go="kaizen">「改善」を開く</button>';
    }
    var open = of('タスク').filter(function (d) { return !d.done && (!/期限切れ/.test(q) || d.over); }).sort(function (a, b) { return b.over - a.over; });
    if (k === 'タスク') h = open.length ? '<span class="hd">' + (/期限切れ/.test(q) ? '期限切れ' : 'まだ終わっていないタスク') + '　' + open.length + '件</span>' + open.slice(0, 8).map(docRow).join('') : '';
    else if (k === 'musubu') h = sec('お知らせ', of('お知らせ'), 3) + (open.length ? '<span class="hd">まだのタスク　' + open.length + '件</span>' + open.slice(0, 3).map(docRow).join('') : '') + sec('新しいノート', of('ノート'), 3) + sec('最近のチャット', of('チャット'), 4);
    else h = sec(k, L, 8);
    return '<span class="i">' + esc(name) + 'のMusubu</span>' + (h || '今は、当てはまるものがありません。') + badNote() + '<button type="button" data-go="musubu">「Musubu」を開く</button>';
  }
  function docAnswer(q) {   // 言葉で探した時の答え
    var a = findDocs(q); if (!a.length) return null;
    if (a.length === 1) return docHTML(a[0].d);
    return docHTML(a[0].d) + '<span class="hd">ほかにも見つかりました</span>' + a.slice(1, 5).map(function (x) { return docRow(x.d); }).join('');
  }
  function docMore(q) {   // ほかの答えの下に、関係のある書きこみを添える
    var a = findDocs(q).filter(function (x) { return x.all; }).slice(0, 3);
    return a.length ? '<span class="hd">Musubu・改善にもあります</span>' + a.map(function (x) { return docRow(x.d); }).join('') : '';
  }
  function docText(q) {   // AIに渡す文字。名前とチャットは渡さない
    var k = docKind(q), a = findDocs(q).map(function (x) { return x.d; }), t = '';
    if (k && a.length < 5) a = a.concat(DOCS.filter(function (d) { return inKind(d, k) && a.indexOf(d) < 0 && !d.done; }).sort(function (x, y) { return y.ts - x.ts; }).slice(0, 12));
    a.filter(function (d) { return d.ai; }).slice(0, 14).some(function (d) {
      var x = '■' + shopL[d.sh] + '・' + d.kind + '「' + d.title + '」（' + d.meta + '）\n' + (d.body || '').slice(0, 900) + '\n';
      if (t.length + x.length > 7000) return true; t += x; return false;
    });
    return t;
  }
  function openDoc(d) {
    if (d.src === 'musubu') {
      openTab('musubu');
      setTimeout(function () { try { if (typeof MSS === 'function') MSS(d.sh); var v = { 'お知らせ': 'notice', 'ノート': 'notes', 'タスク': 'tasks', 'チャット': 'chat' }[d.kind]; MSV(v); if (d.kind === 'ノート' && d.id) setTimeout(function () { try { MopenNote(d.id); } catch (e) {} }, 500); } catch (e) {} }, 300);
      return;
    }
    openTab('kaizen'); var n = 0;
    setTimeout(function () {
      var iv = setInterval(function () {
        var f = document.getElementById('kaizen-frame'), w = f && f.contentWindow; n++;
        try { if (w && w.state && w.state.loaded && w.document.getElementById('q')) { clearInterval(iv); w.state.shop = 'all'; w.state.status = null; w.state.q = d.find; w.render(); } } catch (e) { clearInterval(iv); }
        if (n > 60) clearInterval(iv);
      }, 250);
    }, 500);
  }

  // ---------- 会話 ----------
  var hist = [];  // AIに渡す直近の会話
  function say(html, who) {
    var d = document.createElement('div'); d.className = who === 'u' ? 'cm-u' : 'cm-k';
    if (who === 'u') d.textContent = html; else d.innerHTML = html;
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  function showTop(d) { log.scrollTop = Math.max(0, d.offsetTop - log.offsetTop - 8); }  // 長い答えは、頭から読めるようにする
  function setChips(m) {
    // ボタンは3つまで
    var c = { home: ['Musubuの新着', 'ホールの仕事', '今日の企画'], shift: ['今日やること', 'ホールの仕事', '使い方'], challenge: ['CSVの取り込み方', '使い方'],
      musubu: ['お知らせ', '今日やること', '使い方'], kaizen: ['試している改善', '改善の書き方'], chosa: ['研修費のルール', '使い方'] }[m] || ['使い方', 'Musubuの新着', '今日の企画'];
    chips.innerHTML = c.map(function (t) { return '<button type="button">' + esc(t) + '</button>'; }).join('');
  }
  function tipMsg(m) {
    var t = TABS[m] || TABS.shift;
    return '<span class="t">「' + esc(t.n) + '」のコツ</span>' + t.tip.map(esc).join('\n');
  }

  function localAnswer(q) {
    if (docKind(q)) {
      if (docKind(q) !== 'kaizen' && !musubuOK && docWords(q).length) return needName();
      var da = docAnswer(q); if (da) return da;
    }
    // 題名が質問とぴったり合う書きこみは、一般の説明より先に出す
    var t = findDocs(q)[0], tw = docWords(q);
    if (t && t.all && !/マニュアル|手順|原価|人件費|利益|給料|時給|売上|売り上げ/.test(q) && tw.length && tw.every(function (w) { return t.d.title.indexOf(w) >= 0; }) &&
      (tw.length >= 2 || (tw[0].length >= 3 && !KNOW.some(function (x) { return x.k.indexOf(tw[0]) >= 0; })))) return docAnswer(q);
    var base = baseAnswer(q);
    if (base) return base + (/社内の数字は/.test(base) ? '' : docMore(q));
    return docAnswer(q);
  }
  function baseAnswer(q) {
    var man = findManual(q), wantMan = WANT.test(q);
    // 社内の数字は答えない
    if (/原価|人件費|利益|給料|時給|売上|売り上げ/.test(q) && !/CSV|取り?込|チャレンジ/.test(q)) return '売上や原価などの社内の数字は、ぼくからはお答えできません。店長か社長に聞いてみてください。';
    if (man.length && man[0].strong) {
      var full = words(q).some(function (w) { return w.length >= 4 && KNOW.every(function (x) { return x.k.every(function (k) { return k !== w; }); }) && (man[0].p.name.indexOf(w) >= 0 || (man[0].m && man[0].m.h.indexOf(w) >= 0)); });
      if (wantMan || full) return manAnswer(q, man);
    }
    var best = null, bs = 0, s = q.replace(/\s/g, '');
    KNOW.forEach(function (x) {
      var sc = 0; x.k.forEach(function (k) { if (s.indexOf(k.replace(/\s/g, '')) >= 0) sc += /^(本店|マルコ)$/.test(k) ? 0.5 : k.length; });  // 店名だけの一致は軽く数える
      if (sc > bs) { bs = sc; best = x; }
    });
    // 店の名前だけ、またはページの紹介だけが合った時は、マニュアルの中身を先に出す
    if (best && man.length && words(q).length && ((bs <= 1 && man[0].strong) || (best.tab && man[0].strong && man[0].m))) return manAnswer(q, man);
    if (!best) {
      if (man.length && words(q).length) return manAnswer(q, man);
      var hit = (news || []).filter(function (x) { return [x.idea, x.title, x.hint].join(' ').indexOf(s) >= 0 && s.length >= 2; })[0];
      if (hit) return '<span class="i">「' + esc(hit.idea) + '」</span>' + esc(hit.hint) + '<button type="button" data-go="hint">ヒント帳で読む</button>';
      return null;
    }
    var t = best.go && TABS[best.go] ? TABS[best.go].n : '';
    return esc(best.a) + (best.go ? '<button type="button" data-go="' + best.go + '">「' + esc(t) + '」を開く</button>' : '');
  }

  function aiAnswer(q, m, note) {
    var key = store(KEY_AI), model = store(KEY_MODEL) || DEF_MODEL;
    var a = ideas().slice(0, 6).map(function (x) { return '・' + x.idea + '：' + x.hint; }).join('\n');
    var sys = 'あなたは飲食店の社内アプリ「WCSA」に住むキャラクター「' + NAME + '」です。新米だけど、会社とアプリのことは何でも知っています。\n' +
      '話し方：明るく、ていねい。やさしい言葉で短い文。答えは3〜5文。最後に、次にできる行動を1つ。手順やマニュアルを聞かれた時は、下の「マニュアル」の中身を、時間の順に1行ずつ書く（10行まで）。「マニュアルを見てください」だけで終わらせない。*や#の記号は使わない。\n' +
      '守ること：下の「知識」「マニュアル」「書きこみ」「画面の文字」にあることを根拠に答える。食い違う時は「現場ルール」と「知識」を優先する。わからない事は作らずに「わかりません。店長か社長に聞いてみてください」と言う。売上・原価・人件費などの社内の数字や、人の個人的なことは答えない。\n' +
      '今見ている店：' + shopName() + '。今の画面：' + ((TABS[m] || {}).n || m) + '。\n\n【知識】\n' + knowText() +
      '\n\n【マニュアル（質問に近い所）】\n' + (manText(q) || '（なし）') +
      '\n\n【Musubu・改善の書きこみ（質問に近い所。チャットは入っていない）】\n' + (docText(q) || '（なし）') +
      '\n\n【ヒント帳の今日の企画（' + shopName() + '）】\n' + a + '\n\n【アプリのタブ】\n' + Object.keys(TABS).map(function (k) { return TABS[k].n; }).join('、') +
      '\n\n【画面の文字】\n' + (screenText(m) || '（なし）');
    var body = JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: hist.concat([{ role: 'user', parts: [{ text: q }] }]), generationConfig: { temperature: 0.4, maxOutputTokens: 4000 } });
    var tries = [model, model].concat(AI_BACKUP.filter(function (x) { return x !== model; })), n = 0;
    function once(md) {
      var ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 25000);
      return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(md) + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: body, signal: ac ? ac.signal : undefined
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          clearTimeout(tm);
          if (!r.ok) { var e = new Error((j && j.error && j.error.message) || ('エラー ' + r.status)); e.code = r.status; throw e; }
          var t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ''; }).join('').trim();
          if (!t) throw new Error('答えが空でした');
          return t;
        });
      }, function (e) { clearTimeout(tm); throw e; });
    }
    function go() {
      return once(tries[n]).catch(function (e) {
        // 400・401・403 はキーや設定の問題なので、聞き直しても直らない
        if (/^(400|401|403)$/.test(e.code) || ++n >= tries.length) throw e;
        if (note) note();
        return new Promise(function (ok) { setTimeout(ok, n === 1 ? 1500 : 300); }).then(go);
      });
    }
    return go().then(function (t) {
      hist.push({ role: 'user', parts: [{ text: q }] }, { role: 'model', parts: [{ text: t }] }); hist = hist.slice(-8);
      return t;
    });
  }
  function aiError(e) {
    var c = e && e.code;
    if (window.console) console.warn('新米くんのAI:', c || '', e && e.message);
    if (/^(400|401|403)$/.test(c)) return 'AIのキーが使えませんでした。右上の「⋯」で、キーを確かめてください。';
    if (c === 429) return 'AIを使える回数の上限になりました。時間をおくと、また使えます。';
    if (c >= 500) return 'GoogleのAIが混み合っています。今は、登録してある内容から答えました。';
    return 'AIにつながりませんでした。今は、登録してある内容から答えました。';
  }

  function ask(q) {
    q = String(q || '').trim(); if (!q) return;
    say(q, 'u'); mood('idea', 1800);
    var m = curMode();
    if (/使い方|この画面|ここは|何ができ|書き方/.test(q)) {
      var q2 = q.replace(/ムスブ|むすぶ/g, 'Musubu').toLowerCase(), tk = Object.keys(TABS).filter(function (k) { return q2.indexOf(TABS[k].n.toLowerCase()) >= 0; })[0];
      if (tk || !/書き方/.test(q)) { say(tipMsg(tk || m) + (tk && tk !== m && TABS[tk].go ? '<br><button type="button" data-go="' + TABS[tk].go + '">「' + esc(TABS[tk].n) + '」を開く</button>' : '')); return; }
    }
    if (docKind(q) && !docWords(q).length && !/どこ|(^|[^こ])とは|やり方|方法/.test(q)) {
      mood('think'); var w0 = say('<span class="cm-dots">読んでいます…</span>');
      loadDocs().then(function () { w0.innerHTML = listAnswer(q); showTop(w0); mood('idea', 2600); }); return;
    }
    if (/企画|ヒント|アイデア|アイディア/.test(q) && q.length < 12) { loadNews().then(function () { say(ideaMsg(0) || 'ヒント帳の企画は、まだありません。'); }); return; }
    if (store(KEY_AI)) {
      mood('think'); var w = say('<span class="cm-dots">考えています…</span>');
      Promise.all([loadNews(), loadManual(), loadDocs()]).then(function () { return aiAnswer(q, m, function () { w.innerHTML = '<span class="cm-dots">混み合っています。もう一度聞いています…</span>'; }); }).then(function (t) {
        w.textContent = t; mood(/わかりません|答えられません/.test(t) ? 'oops' : 'idea', 2600);
        var f = findManual(q)[0]; if (f && f.strong) w.insertAdjacentHTML('beforeend', '<br><button type="button" data-open="' + MAN.indexOf(f.p) + '">マニュアルで見る</button>');
        w.insertAdjacentHTML('beforeend', docMore(q));
        w.scrollIntoView({ block: 'nearest' }); })
        .catch(function (e) { var l = localAnswer(q); w.innerHTML = (l || 'ごめんなさい、今は答えられませんでした。') + '<span class="s">' + esc(l ? aiError(e) : aiError(e).replace(/今は、登録してある内容から答えました。/, '少し待って、もう一度聞いてみてください。')) + '</span>'; showTop(w); mood(l ? 'idea' : 'oops', 2600); });
      return;
    }
    mood('think'); var w2 = say('<span class="cm-dots">調べています…</span>');
    Promise.all([loadNews(), loadManual(), loadDocs()]).then(function () {
      w2.innerHTML = (localAnswer(q) || 'ごめんなさい、それはまだ勉強中です。店長か社長に聞いてみてください。<span class="s">この端末にAIのキーを入れると、もっと何でも答えられます（右上の「⋯」）。</span>');
      showTop(w2); mood(/まだ勉強中です|お答えできません/.test(w2.textContent) ? 'oops' : 'idea', 2600);
    });
  }

  // ---------- 開く・閉じる ----------
  function openPan() {
    var m = curMode();
    pan.style.bottom = (m === 'home' || m === 'shift' || m === 'challenge') && !minimized ? (H + 30) + 'px' : '72px';
fitPan();
    if (!pan.classList.contains('on')) {
      pan.classList.add('on');
      if (!log.children.length) say(esc(greet()) + '\n何を知りたいですか？');  // 開いた時は1行だけ。使い方や企画は、聞かれたら答える
      setChips(m);
    }
  }
  function fitPan() { pan.style.maxHeight = Math.min(560, window.innerHeight - parseInt(pan.style.bottom, 10) - 12) + 'px'; }  // 画面の上にはみ出さない
  window.addEventListener('resize', function () { if (pan.classList.contains('on')) fitPan(); });
  function closePan() { pan.classList.remove('on'); }
  function tap() { bow(); if (pan.classList.contains('on')) closePan(); else openPan(); }
  hit.addEventListener('click', tap);
  hit.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  mini.addEventListener('click', function () { if (minimized && /^(home|shift|challenge)$/.test(curMode())) setMin(false); tap(); });
  pan.querySelector('#coach-f').addEventListener('submit', function (e) { e.preventDefault(); var q = qIn.value; qIn.value = ''; ask(q); });
  chips.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) ask(b.textContent); });
  pan.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var c = b.getAttribute('data-c'), g = b.getAttribute('data-go');
    var mk = b.getAttribute('data-man'), ok = b.getAttribute('data-open');
    if (mk !== null) { var mp = MAN[+mk], mh = b.getAttribute('data-h'); showTop(say(manHTML(mp, mh ? mp.man.filter(function (x) { return x.h === mh; })[0] : null))); }
    else if (ok !== null) openManual(MAN[+ok]);
    else if (b.hasAttribute('data-doc')) showTop(say(docHTML(REG[+b.getAttribute('data-doc')])));
    else if (b.hasAttribute('data-docopen')) openDoc(REG[+b.getAttribute('data-docopen')]);
    else if (g) openTab(g);
    else if (c === 'close') closePan();
    else if (c === 'idea') { mood('idea', 1800); say(ideaMsg(1)); }
    else if (c === 'set') aiSettings();
  });
  function aiSettings() {
    var has = !!store(KEY_AI);
    say('<span class="t">AIの設定（この端末だけ）</span>' + (has ? 'この端末はAIにつながっています。キーは仕入帳の読み取りと同じ物です。' : 'Google の Gemini APIキーを入れると、何でもAIで答えられるようになります。キーはこの端末の中だけに保存されます。管理者が入れてください。') +
      '<button type="button" data-c="key">' + (has ? 'キーを変える' : 'キーを入れる') + '</button>' + (has ? '<button type="button" data-c="nokey">AIを使わない</button>' : '') +
      '<button type="button" data-c="min">' + NAME + 'をたたむ</button>');
  }
  pan.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var c = b.getAttribute('data-c');
    if (c === 'key') { var k = window.prompt('Gemini APIキー（この端末だけに保存）', ''); if (k) { store(KEY_AI, k.trim()); say('キーを入れました。これで何でも聞いてください！'); } }
    else if (c === 'nokey') { store(KEY_AI, null); say('AIを使わない設定にしました。ほかのページ（仕入帳の読み取り）も端末内の読み取りに戻ります。'); }
    else if (c === 'min') { setMin(true); closePan(); }
  });

  var minimized = store(KEY_MIN) === '1';
  function setMin(v) { minimized = v; store(KEY_MIN, v ? '1' : null); place(); }

  // ---------- いつ出すか ----------
  // ホーム・シフト・チャレンジでは全身。ほかのタブでは丸いボタンだけ。メニューを開いている間は隠す。
  function place() {
    var m = curMode(), am = document.getElementById('all-menu'), menuOpen = am && am.classList.contains('open');
    var big = !menuOpen && !minimized && /^(home|shift|challenge)$/.test(m) && !(m === 'challenge' && window.innerWidth <= 700);   // スマホのチャレンジでは達成率の数字に重なるので、丸いボタンにする【R9.1.1】
    box.classList.toggle('on', big);
    mini.classList.toggle('on', !menuOpen && !big);
    if (menuOpen) closePan();
  }
  setInterval(place, 600);

  // ---------- 気分（表情と動き） ----------
  var moodT = 0, lastTouch = Date.now(), nowMood = 'idle';
  function mood(m, ms) {   // ms ミリ秒たったら、ふだんに戻る。0なら次に変えるまで続ける
    clearTimeout(moodT); nowMood = m;
    if (m !== 'look' && m !== 'sleep' && m !== 'idle') lastTouch = Date.now();
    [box, mini].forEach(function (e) { e.setAttribute('data-mood', 'none'); void e.offsetWidth; e.setAttribute('data-mood', m); });  // 同じ気分が続いても、動きを最初から見せる
    if (ms) moodT = setTimeout(function () { mood('idle'); }, ms);
  }
  function bow() { mood('greet', 1500); }
  // ひまな時：ときどき、きょろきょろする。1分さわられないと、うとうとする
  setInterval(function () {
    if (document.hidden || nowMood !== 'idle') return;
    if (Date.now() - lastTouch > 60000 && Math.random() < .5) mood('sleep', 13000);
    else if (Math.random() < .5) mood('look', 2700);
  }, 9000);

  function start() {
    place();
    mood('idle');
    setTimeout(function () { if (nowMood === 'idle') bow(); }, 3500);  // 画面を開いたら、手をふってあいさつ
    if (/[?&]coach=1/.test(location.search)) setTimeout(function () { setMin(false); bow(); openPan(); }, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
