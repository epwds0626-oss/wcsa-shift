// 管理者パスワードの確認と変更【R8.12.31】 index.html・manual.html・shikomi.html で共通に使う
// ・パスワードそのものは、プログラムにもデータベースにも書かない。計算し直せない形（PBKDF2）だけを nippo_cfg/pw/admin に置く
// ・新しいパスワードが設定されるまでは、これまでのパスワードで入れる。設定した後は、新しい物だけになる
(function(){
  var PATH='nippo_cfg/pw/admin', ROUNDS=310000, MIN=10;
  var FIRST={s:'ea330d98e91054e0464627e25cea875d',h:'300cbb295b94961f8818e406d3406b21498c6ea8af1c5620be6f7d6cff6d40c2',n:310000};
  function norm(t){return String(t||'').normalize('NFKC').trim();}
  function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2);}).join('');}
  function hash(pw,salt,n){
    var e=new TextEncoder();
    return crypto.subtle.importKey('raw',e.encode(norm(pw)),'PBKDF2',false,['deriveBits']).then(function(k){
      return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:e.encode(salt),iterations:n},k,256);}).then(hex);
  }
  function limit(p){return Promise.race([p,new Promise(function(_,ng){setTimeout(function(){ng(new Error('timeout'));},10000);})]);}
  function current(db){
    if(!db)return Promise.reject(new Error('offline'));
    return limit(db.ref(PATH).once('value')).then(function(s){return s.val()||FIRST;},function(e){if(e&&e.code==='PERMISSION_DENIED')return FIRST;throw e;});
  }
  // 結果は 'ok'（合っている）・'ng'（違う）・'offline'（通信できず確かめられない）
  function check(db,pw){
    if(!norm(pw))return Promise.resolve('ng');
    return current(db).then(function(c){return hash(pw,c.s,c.n).then(function(h){return h===c.h?'ok':'ng';});})
      .catch(function(){return 'offline';});
  }
  // 変更。だめな時は、画面に出す文をそのまま返す。うまくいったら ''
  function change(db,old,a,b){
    a=norm(a);b=norm(b);
    if(a!==b)return Promise.resolve('新しいパスワードが、2つの欄で違っています');
    if(a.length<MIN)return Promise.resolve('新しいパスワードは'+MIN+'文字以上にしてください');
    if(/^\d+$/.test(a))return Promise.resolve('数字だけだと当てられやすいです。文字も入れてください');
    if(a===norm(old))return Promise.resolve('今と同じパスワードです');
    return check(db,old).then(function(r){
      if(r==='offline')return '通信できません。電波を確かめて、もう一度お試しください';
      if(r!=='ok')return '今のパスワードが違います';
      var salt=hex(crypto.getRandomValues(new Uint8Array(16)));
      return hash(a,salt,ROUNDS).then(function(h){return limit(db.ref(PATH).set({s:salt,h:h,n:ROUNDS,at:Date.now()}));})
        .then(function(){return '';},function(){return '変更できたか確かめられませんでした。電波を確かめて、新しいパスワードで入れるか試してください';});
    });
  }
  window.AdminPw={check:check,change:change,MSG:{ng:'パスワードが違います',offline:'通信できないため、確かめられません。電波を確かめてください'}};
})();
