// スター・トレック（TRK）のインスタントと新しいルールの単体テスト（node test/unit_trk.js）
const E = require('../engine2.js'), U = E._t;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
U.useSet('trk');
const S = (board, life, hand, lands, hc = []) => { U.setHandCreatures(board, hc); return E.initialState(board, life, hand, lands, 0); };
const win = (s, ph, prio = 0) => { s.phase = ph; s.win = { prio, passes: 0, stack: [] }; return s; };
const opts = (s, by, id) => U.castOptions(s, by).filter(o => !id || o.card === id);
const res = (s, x) => { const ev = []; U.resolveSpell(s, x, ev); return ev; };
const R = (board, life, hand, lands, hc = [], tapped = 0, ply = 10) => { U.useSet('trk'); return E.rootOptions(board, life, hand, lands, tapped, ply, ply, hc).opts; };
const best = os => Math.max(...os.map(o => o.value));

// --- 戦闘前の先打ち：タップ状態のクリーチャーも対象にできる ---
{ const o = R({ me: [{ p: 3, t: 3 }], op: [{ p: 2, t: 3, art: true }, { p: 2, t: 1 }] }, [5, 6], [['GENESIS'], []], [5, 0], [], 1);
  ok(o.some(x => x.pre && x.pre.card === 'GENESIS' && x.pre.tg[0][1] === 0), '戦闘前：タップ状態のクリーチャーにもジェネシス効果を撃てる'); }
// --- 単独では攻撃できない ---
{ const o = R({ me: [{ p: 4, t: 3, alone: true }], op: [] }, [20, 4], [[], []], [0, 0]);
  ok(o.length === 1 && o[0].attackers.length === 0, '単独では攻撃できない：1体だけなら選択肢は「攻撃しない」のみ'); }
{ const o = R({ me: [{ p: 4, t: 3, alone: true }, { p: 1, t: 1 }], op: [] }, [20, 5], [[], []], [0, 0]);
  ok(o.some(x => x.attackers.length === 2 && x.value > 900) && !o.some(x => x.attackers.join() === '0'), '単独では攻撃できない：ほかの1体と一緒なら攻撃できる（5点で勝ち）'); }
{ const v = U.makeVanilla({ me: [{ p: 4, t: 3, alone: true }], op: [] }, 6);
  const os = v.rootOptions({ a: [1, 0], life: [20, 4], turn: 0, tapped: 0 }); ok(os.length === 1, '基本用エンジンでも単独では攻撃できない'); }

// --- スタン ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 20], [['PHASERS'], []], [1, 0]), 'w1');
  const o = opts(s, 0, 'PHASERS'); ok(o.length === 1 && o[0].m === 0, '戦闘前：フェイザーのスタンを相手のブロッカー候補に');
  res(s, { c: 'PHASERS', by: 0, tg: [[1, 0]], m: 0 });
  ok(s.cr[1][0].tap && s.cr[1][0].stun === 1, 'スタン：タップしてスタン・カウンター1個');
  const ev = []; s.phase = 'w4'; s.win = null;
  // 自分のターンの終わり → 相手のアンタップ・ステップでは、アンタップする代わりにカウンターを取り除く
  U.endTurn(s, ev); ok(s.act === 1 && s.cr[1][0].tap && s.cr[1][0].stun === 0, 'スタン：次のアンタップ・ステップではアンタップせずカウンターを取り除く');
  U.endTurn(s, ev); U.endTurn(s, ev); ok(!s.cr[1][0].tap, 'その次のアンタップ・ステップでアンタップする'); }
{ const o = R({ me: [{ p: 3, t: 3 }], op: [{ p: 4, t: 4 }] }, [20, 3], [['PHASERS'], []], [1, 0]);
  const w = o.find(x => x.attackers && x.attackers.length === 1);
  ok(w && w.value > 900, '攻撃してからブロッカーをスタン→3点通って勝ち'); }

// --- 打ち消し ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 2, t: 2 }] }, [20, 20], [['GOODDAY'], ['ILLOGICAL']], [1, 2]), 'w3');
  s.win.stack.push({ c: 'GOODDAY', by: 0, tg: [[0, 0]], kick: false });
  const o = opts(s, 1, 'ILLOGICAL'); ok(o.length === 1 && o[0].tg[0][0] === 'S' && o[0].cost === 2, '非論理的だ：マナ総量1の呪文を2マナで打ち消せる');
  s.win.stack.push({ c: 'ILLOGICAL', by: 1, tg: [['S', 0]], kick: false });
  const x = s.win.stack.pop(); res(s, x); ok(s.win.stack[0].ctd, '打ち消された呪文に印');
  s.win.passes = 2; const ev = []; const s2 = E.advance(s, ev, 20); ok(ev.some(e => e.t === 'gone') && s.cr[0][0].tp === 0, '打ち消された呪文は解決しない'); }
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 2, t: 2 }] }, [20, 20], [['JIM'], ['ILLOGICAL']], [4, 3]), 'w4');
  s.win.stack.push({ c: 'JIM', by: 0, tg: [[1, 0]], kick: false });
  ok(opts(s, 1, 'ILLOGICAL').length === 0, 'マナ総量4：キッカーなし（3マナ）では打ち消せない'); s.mana[1] = 4;
  ok(opts(s, 1, 'ILLOGICAL').some(o => o.kick && o.cost === 4), 'キッカーを払えば打ち消せる'); }
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 2, t: 2 }] }, [20, 20], [['JIM'], ['CONSIDER']], [7, 3]), 'w4');
  s.win.stack.push({ c: 'JIM', by: 0, tg: [[1, 0]], kick: false }); s.mana[0] = 3;
  res(s, { c: 'CONSIDER', by: 1, tg: [['S', 0]], m: 0 }); ok(s.pend && s.pend.t === 'pay' && s.pend.side === 0, '最優先指令だ：{3}を払えるなら、払うかどうかをコントローラーが選ぶ');
  s.dec = 0; const ch = U.children(s, 20); ok(ch.length === 2 && ch.some(c => c.ev.some(e => e.t === 'pay') && c.s.mana[0] === 0) && ch.some(c => c.ev.some(e => e.t === 'nopay') && c.ev.some(e => e.t === 'gone') && c.s.mana[0] === 3), '払う（マナ3→0）／払わない（打ち消される）の2択');
  s.pend = null; s.mana[0] = 2; res(s, { c: 'CONSIDER', by: 1, tg: [['S', 0]], m: 0 }); ok(s.win.stack[0].ctd, '払えなければ打ち消される'); }
// --- 何食わぬはったり ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 20], [['BLUFF', 'JIM'], ['GOODDAY']], [2, 1]), 'w3');
  s.win.stack.push({ c: 'GOODDAY', by: 1, tg: [[1, 0]], kick: false });
  const o = opts(s, 0, 'BLUFF'); ok(o.length === 1 && o[0].tg[0][0] === 'S', 'はったり：相手のクリーチャーでない呪文を対象に');
  res(s, { c: 'BLUFF', by: 0, tg: [['S', 0]] }); ok(s.pend && s.pend.t === 'exile' && s.pend.side === 1, '相手が追放するか選ぶ');
  s.dec = 1; const ch = U.children(s, 20);
  ok(ch.some(c => c.ev.some(e => e.t === 'exiled')), '追放する');
  const keep = ch.find(c => c.s.pend && c.s.pend.t === 'free');
  ok(keep, '追放しなければ、あなたが手札の呪文をただで唱えるか選ぶ');
  keep.s.dec = 0; const ch2 = U.children(keep.s, 20);
  ok(ch2.some(c => c.ev.some(e => e.t === 'cast' && e.c === 'JIM' && e.free) && c.s.mana[0] === 2), '《彼は死んだよ》をマナを払わずに唱えられる'); }
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 20], [['BLUFF'], ['GOODDAY']], [2, 1]), 'w3');
  s.win.stack.push({ c: 'GOODDAY', by: 1, tg: [[1, 0]], kick: false });
  ok(opts(s, 0, 'BLUFF').length === 0, 'ほかに呪文がなければ、はったりは唱えない'); }
{ const o = R({ me: [{ p: 3, t: 3 }], op: [{ p: 2, t: 2 }] }, [20, 3], [['ILLOGICAL'], ['GOODDAY']], [2, 1]);
  ok(o.some(x => x.attackers && x.attackers.length && x.value > 900), '相手のトリックを打ち消して戦闘に勝つ読み'); }

// --- 多数の要求 ---
{ U.setHandCreatures({ me: [], op: [] }, []);
  const s = E.initialState({ me: [{ p: 5, t: 5, ll: true }], op: [{ p: 1, t: 1 }, { p: 1, t: 1 }] }, [10, 5], [[], ['NEEDS']], [0, 2], 0);
  s.atk = 1; s.blk = [-1, -1]; s.phase = 'w3'; s.win = { prio: 0, passes: 0, stack: [] };
  const o = opts(s, 1, 'NEEDS'); ok(o.length === 2 && o.every(x => x.sac !== undefined), '多数の要求：生け贄にするクリーチャーを選ぶ');
  const ev = []; U.payCast(s, 1, o[0], ev); ok(!s.cr[1][0].alive, '追加コストで生け贄');
  res(s, s.win.stack.pop()); ok(s.cr[1][1].ind && s.cr[1][1].hex, '残りは破壊不能・呪禁');
  const r = U.combatDamage(s)[0].s; ok(r.life[1] === 5 && r.life[0] === 10, '自分へのダメージを軽減：絆魂の回復もなし'); }

// --- 不可能な選択（トークン） ---
{ const s = win(S({ me: [{ p: 3, t: 3 }], op: [{ p: 4, t: 4 }] }, [20, 20], [['IMPOSSIBLE'], []], [3, 0]), 'w4');
  ok(s.cr[1].length === 3, 'トークンの枠：相手側に2つ');
  res(s, { c: 'IMPOSSIBLE', by: 0, tg: [[1, 0]], m: 0 });
  ok(!s.cr[1][0].alive && s.cr[1][1].alive && s.cr[1][2].alive && s.cr[1][1].p === 1, '破壊して、そのコントローラーが1/1トークンを2体');
  const s2 = win(S({ me: [{ p: 3, t: 3 }], op: [{ p: 4, t: 4 }] }, [3, 2], [['IMPOSSIBLE'], []], [3, 0]), 'w4');
  ok(opts(s2, 0, 'IMPOSSIBLE').some(o => o.m === 1), 'ライフ2点：相手のライフが2以下なら候補');
  res(s2, { c: 'IMPOSSIBLE', by: 0, tg: [], m: 1 }); ok(s2.life[0] === 1 && s2.life[1] === 0, '各プレイヤーが2点失う'); }
{ const o = R({ me: [{ p: 3, t: 3 }], op: [{ p: 1, t: 1 }] }, [20, 3], [['IMPOSSIBLE'], []], [3, 0]);
  const pre = o.find(x => x.pre && x.pre.m === 0), atk = o.find(x => !x.pre && x.attackers.length === 1);
  ok(pre && atk && pre.value < atk.value && pre.line.filter(e => e.t === 'enter' && e.tok).length === 2, '戦闘前に1/1を破壊すると、2体のトークンにブロックされて勝ちが遅れる'); }

// --- プライオリティの試練（明滅） ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 20], [['PRIORITY'], []], [2, 0]), 'w4');
  s.cr[0][0].tap = true; s.cr[0][0].ctr = 1;
  ok(opts(s, 0, 'PRIORITY').length === 1, 'ターン終了時：タップ状態の自分のクリーチャーを明滅できる');
  res(s, { c: 'PRIORITY', by: 0, tg: [[0, 0]] }); ok(!s.cr[0][0].alive && s.cr[0][0].blink, '追放');
  const ev = []; U.endTurn(s, ev); ok(s.cr[0][0].alive && !s.cr[0][0].tap && s.cr[0][0].ctr === 0 && ev.some(e => e.t === 'return'), '終了ステップに戻る（アンタップ・カウンターなし）'); }
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 20], [['JIM'], ['PRIORITY']], [4, 2]), 'w4');
  s.win.stack.push({ c: 'JIM', by: 0, tg: [[1, 0]], kick: false });
  ok(opts(s, 1, 'PRIORITY').length === 1, '除去に対応して明滅できる');
  res(s, { c: 'PRIORITY', by: 1, tg: [[1, 0]] }); const ev = res(s, s.win.stack.pop());
  ok(ev.some(e => e.t === 'fizzle'), '除去は立ち消え'); }

// --- シャカ（相手が選んで生け贄） ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3, art: true, mv: 3 }, { p: 1, t: 1, art: true, mv: 1 }] }, [20, 20], [['DATHON'], []], [3, 0]), 'w4');
  res(s, { c: 'DATHON', by: 0, tg: [], m: 1 }); ok(s.pend && s.pend.t === 'sac' && s.pend.side === 1, 'アーティファクトが2つ：相手が選ぶ');
  s.dec = 1; const ch = U.children(s, 20); ok(ch.length === 2, '生け贄の選択肢は2つ');
  const s2 = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3, art: true }, { p: 1, t: 1 }] }, [20, 20], [['DATHON'], []], [3, 0]), 'w4');
  res(s2, { c: 'DATHON', by: 0, tg: [], m: 1 }); ok(!s2.cr[1][0].alive && s2.cr[1][1].alive, 'アーティファクトが1つ：それを生け贄'); }
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3, art: true, mv: 4 }, { p: 1, t: 1, art: true, mv: 2 }] }, [20, 20], [['COURAGE'], []], [1, 0]), 'w4');
  const o = opts(s, 0, 'COURAGE'); ok(o.length === 1 && o[0].tg[0][1] === 1, '度胸の試練：マナ総量3以下のアーティファクトだけ破壊できる'); }

// --- カーーーン！（X） ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 5 }] }, [20, 20], [['KHAN'], []], [5, 0]), 'w4');
  const o = opts(s, 0, 'KHAN'); ok(o.length && o[0].x === 3 && o[0].cost === 4, 'X=3（6点）で5点のタフネスを倒す最小のX');
  res(s, { c: 'KHAN', by: 0, tg: [[1, 0]], x: 3 }); ok(!s.cr[1][0].alive, '6点で死亡'); }

// --- 非常警報！（攻撃されているなら1マナ） ---
{ U.setHandCreatures({ me: [], op: [] }, []);
  const s = E.initialState({ me: [{ p: 2, t: 2 }], op: [{ p: 2, t: 2 }] }, [20, 20], [[], ['REDALERT']], [0, 1], 0);
  s.atk = 1; s.blk = [0]; s.phase = 'w3'; s.win = { prio: 1, passes: 0, stack: [] };
  const o = opts(s, 1, 'REDALERT'); ok(o.length === 1 && o[0].cost === 1, '非常警報！：攻撃されているなら1マナ');
  res(s, { c: 'REDALERT', by: 1, tg: [] }); ok(E.P(s.cr[1][0]) === 4, '自分のクリーチャーは+2/+0'); }

// --- アイデンティティの試練（クリンゴン・二段攻撃）、テンバ（トランプル） ---
{ const s = win(S({ me: [{ p: 2, t: 2, kl: true }, { p: 2, t: 2 }], op: [] }, [20, 20], [['IDENTITY'], []], [2, 0]), 'w3');
  const o = opts(s, 0, 'IDENTITY'); ok(o.length === 1 && o[0].tg[0][1] === 0, 'クリンゴンだけが対象');
  res(s, { c: 'IDENTITY', by: 0, tg: [[0, 0]] }); s.atk = 1; s.blk = []; s.phase = 'dmg';
  const r = U.combatDamage(s)[0].s; ok(r.life[1] === 14, '3/3 二段攻撃：6点'); }
{ const s = S({ me: [{ p: 2, t: 2 }], op: [{ p: 1, t: 1 }] }, [20, 20], [[], []], [0, 0]);
  res(s, { c: 'DATHON', by: 0, tg: [[0, 0]], m: 0 }); s.atk = 1; s.blk = [0]; s.phase = 'dmg';
  const r = U.combatDamage(s)[0].s; ok(r.life[1] === 16 && !r.cr[1][0].alive, 'テンバ：5/5トランプルが1/1を越えて4点'); }

// --- 未知との遭遇・プラズマ連鎖・両者0で引き分け ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [2, 2], [['ENCOUNTER'], []], [3, 0]), 'w4');
  res(s, { c: 'ENCOUNTER', by: 0, tg: [] }); ok(!s.cr[0][0].alive && s.cr[1][0].alive && s.life[0] === 0 && s.life[1] === 0, '各クリーチャーと各プレイヤーに2点');
  ok(U.terminal(s) === 0, '両方のライフが0：引き分け'); }
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 3], [['PLASMA'], []], [3, 0]), 'w4');
  ok(opts(s, 0, 'PLASMA').some(o => o.tg[0][0] === 'P'), 'プラズマ連鎖：致死ならプレイヤーへ'); s.pl = 8;
  ok(!opts(s, 0, 'PLASMA').some(o => o.tg[0][0] === 'P'), '呪禁のプレイヤーは対象にできない'); }

// --- 先導の失敗（破壊不能にも効く・攻撃中なら3マナ） ---
{ U.setHandCreatures({ me: [], op: [] }, []);
  const s = E.initialState({ me: [{ p: 2, t: 2 }], op: [{ p: 5, t: 5, ind: true }] }, [20, 20], [[], []], [0, 0], 0);
  s.act = 1; s.atk = 1; s.blk = [-1]; s.phase = 'w2'; s.win = { prio: 0, passes: 0, stack: [] }; s.hand[0] = ['GUIDANCE']; s.mana[0] = 3;
  const o = opts(s, 0, 'GUIDANCE'); ok(o.length === 1 && o[0].cost === 3, '先導の失敗：攻撃クリーチャーなら3マナ');
  res(s, { c: 'GUIDANCE', by: 0, tg: [[1, 0]] }); ok(!s.cr[1][0].alive, '破壊不能でもライブラリーへ'); }

// --- ワープ・コア射出（キッカー：生け贄） ---
{ const s = win(S({ me: [{ p: 2, t: 2 }, { p: 1, t: 1 }], op: [{ p: 5, t: 5 }] }, [20, 20], [['EJECT'], []], [2, 0]), 'w4');
  const o = opts(s, 0, 'EJECT'); ok(o.some(x => x.kick && x.sac === 1), 'キッカー：自分のクリーチャーを生け贄に-6/-6');
  const k = o.find(x => x.kick && x.sac === 1); const ev = []; U.payCast(s, 0, k, ev); res(s, s.win.stack.pop());
  ok(!s.cr[0][1].alive && !s.cr[1][0].alive, '5/5が死亡、生け贄も墓地へ'); }

// --- いや、私は医者であって......（アンタップ） ---
{ const s = win(S({ me: [{ p: 2, t: 2 }], op: [{ p: 3, t: 3 }] }, [20, 20], [['DOCTOR'], []], [1, 0]), 'w4');
  s.cr[0][0].tap = true; res(s, { c: 'DOCTOR', by: 0, tg: [[0, 0]] });
  ok(!s.cr[0][0].tap && s.cr[0][0].ctr === 1 && E.P(s.cr[0][0]) === 4, 'カウンター・アンタップ・+1/+1');
  const s2 = S({ me: [{ p: 2, t: 2 }], op: [] }, [20, 20], [[], []], [0, 0]); s2.cr[0][0].tap = true; s2.cr[0][0].stun = 1;
  res(s2, { c: 'DOCTOR', by: 0, tg: [[0, 0]] }); ok(s2.cr[0][0].tap && s2.cr[0][0].stun === 0, 'スタン・カウンターがあれば、アンタップの代わりに取り除く'); }

// --- このターンに勝てるのに逃した手は × ---
{ const g = vs => { const o = vs.map(v => ({ value: v })); E.gradeOptions(o); return o.map(x => x.grade).join(); };
  ok(g([E.WIN, E.WIN - 2, E.WIN - 4, 0]) === 'best,loss,loss,loss', '最善がこのターンの勝ち：次ターン以降の勝ち・決着つかずは ×');
  ok(g([E.WIN - 2, E.WIN - 4, 0]) === 'best,slow,open', '最善が次ターンの勝ち：遅い勝ちは ○ のまま');
  const R = cs => ({ cells: cs.map(v => ({ c: E.classify(v), score: 1 })), ev: 1 });
  const os = [R([E.WIN, E.WIN]), R([E.WIN - 2, E.WIN])]; E._t.gradeRead(os);
  ok(os[0].grade === 'best' && os[1].grade === 'loss', '読み：どの候補でもこのターンに勝てる手があれば、そうでない手は ×');
  const p = E.solveFdn(require('./q_lethal.json'), 0, false);
  const c = p.opts.find(o => o.pre && o.pre.card === 'C0');
  ok(c.grade === 'best' && E.winNow(c.c) && p.opts.filter(o => o.grade !== 'loss').length === 1 && E._t.fdnOK(p), '報告の問題：速攻クリーチャーを戦闘前に唱えればこのターンに勝てる。殴らない手などは ×'); }
{ const p = E.solveFdn(require('./q_counter.json'), 0, false);
  const c = p.opts.find(o => o.pre && o.pre.card === 'C0');
  ok(c && c.c.n === 2 && !p.opts.some(o => E.winNow(o.c)), '速攻クリーチャーも戦闘前に唱える呪文として扱い、相手は打ち消せる（このターンには勝てない）'); }

// --- 麻痺でタップされたまま攻撃できない手番は、にらみ合い（決着つかず）に数えない ---
{ const p = E.solveFdn(require('./q_stun.json'), 0, false);
  const g = a => p.opts.find(o => !o.cast && !o.pre && o.attackers.join() === a);
  ok(g('0,1').grade === 'best' && g('0,1').c.n === 3 && g('0').c.cls === 'win' && g('1').c.cls === 'win', '報告の問題：A・Bで攻撃が正解（3ターン目に勝ち）。Aだけでも、麻痺したBが戻れば勝てる'); }

// --- 生成 ---
for (const lv of ['easy', 'hard']) {
  const p = E.generate(lv, 60000, false, 'trk');
  ok(p && p.mode === 'trk' && p.set === 'trk' && p.board.me.every(c => c.cid >= 0), `生成（インスタント・${lv}）：スター・トレックのカードだけ`);
  ok(p && p.hand[0].concat(p.hand[1]).every(id => /^C\d+$/.test(id) || E.TRK_IDS.includes(id)), '手札もスター・トレックのカード');
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
