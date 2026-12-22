const E = require('../engine2.js'), U = E._t;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const A = (P, T, x = {}) => Object.assign({ P, T, dmg: 0, dt: false, tr: false, ll: false, ind: false, prev: false, fs: false, ds: false, alive: true, blocked: true }, x);
const B = (P, T, target, x = {}) => Object.assign({ P, T, dmg: 0, dt: false, ll: false, ind: false, prev: false, fs: false, ds: false, alive: true, target }, x);
const best = (outs, f) => outs.some(f);
// --- 戦闘の共通処理 ---
{ const o = U.ccCombat([A(2, 2, { fs: true })], [B(2, 2, 0)]); ok(o.every(r => r.aAlive[0] && !r.bAlive[0]), '先制攻撃 2/2 が 2/2 に一方的に勝つ'); }
{ const o = U.ccCombat([A(2, 2, { ds: true, blocked: false })], []); ok(o[0].toPlayer === 4, '二段攻撃：ブロックされなければ2回（4点）'); }
{ const o = U.ccCombat([A(2, 2, { ds: true })], [B(3, 3, 0)]); ok(o.every(r => !r.aAlive[0] && !r.bAlive[0]), '二段攻撃 2/2 vs 3/3：2回目で倒すが反撃で相打ち'); }
{ const o = U.ccCombat([A(1, 1, { dt: true })], [B(5, 5, 0)]); ok(o.every(r => !r.aAlive[0] && !r.bAlive[0]), '接死 1/1 が 5/5 と相打ち'); }
{ const o = U.ccCombat([A(2, 2, { dt: true, tr: true })], [B(4, 4, 0)]); ok(o.length === 1 && o[0].toPlayer === 1 && !o[0].bAlive[0], '接死＋トランプル：1点で倒して1点通す'); }
{ const o = U.ccCombat([A(5, 5, { tr: true })], [B(2, 2, 0)]); ok(o[0].toPlayer === 3, 'トランプル 5/5 vs 2/2：3点通る'); }
{ const o = U.ccCombat([A(3, 3, { ds: true, tr: true })], [B(2, 2, 0)]); ok(o[0].toPlayer === 4 && !o[0].bAlive[0], '二段攻撃＋トランプル：先制で倒して2回目は全部通る（1+3）'); }
{ const o = U.ccCombat([A(5, 5, { tr: true })], [B(2, 2, 0, { ind: true })]); ok(o[0].toPlayer === 3 && o[0].bAlive[0], 'トランプル vs 破壊不能：致死2点を割り振って3点通る（ブロッカーは生存）'); }
{ const o = U.ccCombat([A(3, 3, { ll: true, blocked: false })], []); ok(o[0].gain[0] === 3, '絆魂：ブロックされず3点→3点回復'); }
{ const o = U.ccCombat([A(3, 3, { ll: true })], [B(1, 1, 0)]); ok(o[0].gain[0] === 3, '絆魂：1/1に割り振った3点ぶん回復'); }
{ const o = U.ccCombat([A(1, 1)], [B(2, 2, 0, { ll: true })]); ok(o[0].gain[1] === 2, '絆魂のブロッカーも回復'); }
{ const o = U.ccCombat([A(5, 5)], [B(2, 2, 0, { ind: true })]); ok(o[0].bAlive[0], '破壊不能のブロッカーは死なない'); }
{ const o = U.ccCombat([A(2, 2, { fs: true })], [B(1, 1, 0, { dt: true })]); ok(o.every(r => r.aAlive[0] && !r.bAlive[0]), '先制攻撃は接死ブロッカーを先に倒す'); }
{ const o = U.ccCombat([A(4, 4, { dt: true })], [B(3, 3, 0), B(3, 3, 0), B(3, 3, 0)]); ok(o.some(r => r.bAlive.every(a => !a)), '接死 4/4：トリプルブロックを1点ずつで全滅させられる'); }
{ const o = U.ccCombat([A(2, 2, { ll: true })], [B(3, 3, 0, { prev: true })]); ok(o[0].gain[0] === 0, '軽減されたダメージでは絆魂は回復しない'); }
// --- 基本用エンジン（盤面の探索） ---
const V = (board, life, tapped = 0, ply = 6) => { const s = U.makeVanilla(board, ply); const st = { a: [(1 << board.me.length) - 1, (1 << board.op.length) - 1], life, turn: 0, tapped }; return { s, st, opts: s.rootOptions(st) }; };
{ const r = V({ me: [{ p: 3, t: 3, me: true }], op: [{ p: 1, t: 1 }] }, [20, 3]); ok(r.opts.find(o => o.attackers.length === 1).value > 900, '威迫：1体ではブロックできず3点で勝ち'); }
{ const r = V({ me: [{ p: 3, t: 3, df: true }], op: [{ p: 1, t: 1 }] }, [20, 1]); ok(r.opts.length === 1, '防衛は攻撃できない（選択肢は攻撃しないのみ）'); }
{ const r = V({ me: [{ p: 1, t: 4, vg: true }], op: [{ p: 3, t: 1 }] }, [3, 2]); ok(r.opts.find(o => o.attackers.length === 1).value > 900, '警戒 1/4：攻撃しても反撃の3/1をブロックでき、次のターンに勝ち'); }
{ const r = V({ me: [{ p: 1, t: 4 }], op: [{ p: 3, t: 1 }] }, [3, 2]); const v = r.opts.find(o => o.attackers.length === 1).value; ok(v < -900, '（比較）警戒なしだと同じ攻撃で反撃を受けて負け'); }
// --- インスタント用エンジン ---
const R = (board, life, hand, lands, hc, tapped = 0) => E.rootOptions(board, life, hand, lands, tapped, 8, 4, hc).opts;
{ const o = R({ me: [{ p: 1, t: 1 }], op: [{ p: 3, t: 3 }] }, [20, 1], [['C0'], []], [2, 0], [{ side: 0, p: 2, t: 2, haste: true, flash: false, cost: 2 }]);
  const w = o.find(x => x.pre && x.pre.card === 'C0');   // 戦闘前に唱える呪文（先打ち）として選ぶ。値は、その後の最善の攻撃（2体で攻撃）
  const top = Math.max(...o.map(x => x.value));
  ok(w && w.value === top && o.filter(x => x.value === top).length === 1 && w.value >= 999, '速攻クリーチャーを戦闘前に唱えて2体で攻撃→このターンに勝ち（唯一の最善）'); }
{ const o = R({ me: [{ p: 3, t: 3 }], op: [] }, [20, 3], [[], ['C0']], [0, 3], [{ side: 1, p: 1, t: 4, flash: true, haste: false, cost: 3 }]);
  const a = o.find(x => x.attackers.length === 1); ok(a && a.value < 900 && a.line.some(e => e.t === 'enter' && e.side === 1), '相手の瞬速クリーチャーが攻撃後に出てブロック'); }
{ const st = E.initialState({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3, hx: true }] }, [20, 20], [['ABRADE'], []], [2, 0], 0); st.phase = 'w4'; st.win = { prio: 0, passes: 0, stack: [] };
  ok(U.castOptions(st, 0).length === 0, '呪禁：相手の呪文の対象にならない'); }
{ U.setHandCreatures({ me: [], op: [] }, []);
  const st = E.initialState({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3, wd: 2 }] }, [20, 20], [['ABRADE'], []], [3, 0], 0); st.phase = 'w4'; st.win = { prio: 0, passes: 0, stack: [] };
  ok(U.castOptions(st, 0).length === 0, '護法2：削剥(2)は4マナないと対象にできない'); st.mana[0] = 4; ok(U.castOptions(st, 0).length === 1, '護法2：4マナなら唱えられる'); }
{ U.setHandCreatures({ me: [{ p: 1, t: 1 }], op: [] }, [{ side: 0, p: 2, t: 2, flash: true, haste: false, cost: 3 }]);
  const st = E.initialState({ me: [{ p: 1, t: 1 }], op: [{ p: 2, t: 2 }] }, [20, 20], [['ABRADE', 'C0'], []], [3, 0], 0); st.phase = 'w4'; st.win = { prio: 0, passes: 0, stack: [] };
  const os = U.castOptions(st, 0); ok(os.some(o => o.card === 'C0') && os.some(o => o.card === 'ABRADE'), 'マナ3：削剥(2)と瞬速(3)のどちらも唱えられる');
  st.mana[0] -= 3; ok(U.castOptions(st, 0).length === 0, 'どちらか一方を唱えるともう一方は唱えられない'); }
{ U.setHandCreatures({ me: [], op: [] }, []);
  const st = E.initialState({ me: [{ p: 1, t: 1, dt: true, ll: true }], op: [{ p: 6, t: 6 }] }, [5, 20], [['BITE'], []], [2, 0], 0); const ev = [];
  U.resolveSpell(st, { c: 'BITE', by: 0, tg: [[0, 0], [1, 0]] }, ev); ok(!st.cr[1][0].alive && st.life[0] === 6, '噛み締め：接死で6/6を倒し、絆魂で1点回復'); }
{ U.setHandCreatures({ me: [], op: [] }, []);
  const st = E.initialState({ me: [{ p: 5, t: 5, ind: true }], op: [] }, [20, 20], [[], []], [0, 0], 0); const ev = [];
  U.resolveSpell(st, { c: 'DOWNFALL', by: 1, tg: [[0, 0]] }, ev); ok(st.cr[0][0].alive, '破壊不能（固定）：英雄の破滅で死なない'); }
// --- 先制ダメージ・ステップの後の状況起因処理（そこで0以下なら通常ダメージの前に決着） ---
{ U.setHandCreatures({ me: [], op: [] }, []);
  const mk = fs => { const s = E.initialState({ me: [{ p: 3, t: 3, fs }, { p: 2, t: 2 }], op: [{ p: 2, t: 2, ll: true }] }, [20, 3], [[], []], [0, 0], 0);
    s.atk = 3; s.blk = [1]; s.phase = 'dmg'; return s; };
  const r = U.combatDamage(mk(true))[0].s;
  ok(r.life[1] <= 0 && r.cr[1][0].alive && r.cr[0][1].alive, '先制3点で相手ライフ3が0：通常ダメージ（絆魂の回復・相打ち）の前に決着');
  const r2 = U.combatDamage(mk(false))[0].s;
  ok(r2.life[1] === 2, '先制なしなら3点と絆魂2点は同時なので残りライフ2'); }
{ const board = { me: [{ p: 3, t: 3, fs: true, fly: true }, { p: 2, t: 2 }], op: [{ p: 2, t: 2, ll: true }] };
  const st = { a: [3, 1], life: [20, 3], turn: 0, tapped: 0 };
  // 飛行先制3点だけの攻撃（このターンの勝ち）と、2/2も加えた攻撃（絆魂でブロックされても先制で決着）が同じ評価になる
  const same = os => { const v = k => os.find(o => o.attackers.join() === k).value; return v('0') >= 900 && v('0,1') === v('0'); };
  ok(same(U.makeVanilla(board, 6).rootOptions(st)), '基本エンジン（埋め込み）：飛行先制3点＋2/2の攻撃は、絆魂ブロックされてもこのターンに勝ち');
  ok(same(require('../engine.js').makeSolver(board, 6).rootOptions(st)), '基本エンジン（engine.js）：同上');
  ok(same(E.rootOptions(board, [20, 3], [[], []], [0, 0], 0, 6, 99, []).opts), 'インスタント用エンジン：同上'); }
// --- 同じ局面のくり返し（攻撃があっても、何も変わらずに同じ局面に戻ったら決着つかず） ---
{ const board = { me: [{ p: 1, t: 3, vg: true }], op: [{ p: 1, t: 3, vg: true }] };   // 警戒の1/3同士：攻撃してもブロックされて何も起きない
  const st = { a: [1, 1], life: [5, 5], turn: 0, tapped: 0 };
  const s1 = require('../engine.js').makeSolver(board, 20); s1.rootOptions(st);
  ok(!s1.capped(), 'くり返し：警戒の1/3同士の無意味な攻撃は読みの上限に当たらず決着つかずになる（engine.js）');
  const r = E.rootOptions(board, [5, 5], [[], []], [0, 0], 0, 20, 99, []);
  ok(!r.solver.capped() && r.opts.every(o => o.value === 0), 'くり返し：インスタント用エンジンでも同じ（評価は五分）');
  const lineEv = r.opts.find(o => o.attackers.length).line;
  ok(lineEv[lineEv.length - 1].t === 'loop', 'くり返し：読み筋はくり返しで終わる'); }
{ U.setNoVanilla(true);
  const board = { me: [{ p: 2, t: 3, vg: true }, { p: 2, t: 2 }], op: [{ p: 1, t: 3 }, { p: 2, t: 3 }] };   // 相手が1/3で攻撃し続けても何も起きない
  const st = { a: [3, 3], life: [2, 4], turn: 0, tapped: 1 };
  const s1 = U.makeVanilla(board, 40), o1 = s1.rootOptions(st);
  const r = E.rootOptions(board, [2, 4], [[], []], [0, 0], 1, 40, 99, []);
  const v = (os, k) => os.find(o => o.attackers.join() === k).value;
  ok(!s1.capped() && !r.solver.capped() && v(o1, '0,1') === v(r.opts, '0,1'), 'くり返し：相手の無意味な攻撃のくり返しも読み切れて、両エンジンが一致');
  U.setNoVanilla(false); }
// --- 絆魂の攻撃をブロックした自分のクリーチャーを除去で取り除く ---
{ U.setHandCreatures({ me: [], op: [] }, []);
  const mk = ll => { const st = E.initialState({ me: [{ p: 4, t: 5, ll }], op: [{ p: 5, t: 6 }, { p: 1, t: 1 }] }, [4, 5], [[], ['JOUST', 'ABRADE', 'DOWNFALL']], [0, 5], 0);
    st.atk = 1; st.blk = [-1, 0]; st.phase = 'w3'; st.win = { prio: 1, passes: 0, stack: [] }; return st; };
  const own = os => os.filter(o => o.tg.length && o.tg[0][0] === 1).map(o => o.card).sort().join();
  ok(own(U.castOptions(mk(true), 1)) === 'ABRADE,DOWNFALL,JOUST', '絆魂の攻撃をブロックした自分の1/1に、突き通し・削剥・英雄の破滅を撃てる');
  ok(own(U.castOptions(mk(false), 1)) === '', '絆魂がなければ自分のブロッカーには撃たない'); }
{ const p = E.solveFdn({ level: 'hard', board: { me: [{ p: 4, t: 5, ll: true }, { p: 2, t: 4 }, { p: 2, t: 1, df: true }], op: [{ p: 5, t: 6, fly: true, vg: true }, { p: 1, t: 1 }] },
    life: [4, 5], tapped: 0, hand: [['SURE'], ['JOUST']], lands: [2, 2], hc: [] }, 0, true);
  ok(p.best.cls === 'loss', 'チャンプブロックした1/1に突き通し：絆魂で回復させず、どの手でも負け（Discordの報告）'); }
// --- 画面側のコードから、ワーカーの中にしかない V1・V2 を呼んでいない（呼ぶと答え合わせの画面が出なくなる） ---
{ const t = require('fs').readFileSync(require('path').join(__dirname, '../template4.html'), 'utf8');
  const ui = t.slice(t.indexOf('self.postMessage({ id, puzzle: keepLines(p) });'));
  ok(ui.length > 1000 && !/\bV[12]\./.test(ui), '画面側のコードで V1・V2 を使っていない'); }
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
