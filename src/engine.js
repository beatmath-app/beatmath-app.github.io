// MTG combat drill engine (MVP: vanilla + flying/reach, no new cards, no tricks)
// Side 0 = 自分, side 1 = 相手. Values are from 自分's perspective.
const WIN = 1000;

function canBlock(blk, att) {
  if (att.fly) return blk.fly || blk.reach;
  return true;
}

// ---------- 戦闘ダメージの共通処理（基本用・インスタント用の両エンジンで使う） ----------
// step: 0 = 先制なしの1回だけ, 1 = 先制ダメージ, 2 = 通常ダメージ（先制の後）
function ccDeals(c, step) { return step === 0 ? true : step === 1 ? (c.fs || c.ds) : (!c.fs || c.ds); }
function ccNeed(b, dmg, dt) { return dt ? 1 : Math.max(1, b.T - dmg); }   // 致死ダメージ（割り振り用。破壊不能・軽減は考慮しない）
// att[i]: {P,T,dmg,dt,tr,ll,ind,prev,fs,ds,alive,blocked}  blk[j]: {P,T,dmg,dt,ll,ind,prev,fs,ds,alive,target}
// 返り値: 攻撃側のダメージ割り振りの選び方ごとの結果
function ccCombat(att, blk) {
  let anyFS = false;
  for (const a of att) if (a.alive && (a.fs || a.ds)) anyFS = true;
  for (const b of blk) if (b.alive && (b.fs || b.ds)) anyFS = true;
  let states = [{ aDmg: att.map(a => a.dmg), bDmg: blk.map(b => b.dmg), aDT: att.map(() => false), bDT: blk.map(() => false),
    aAlive: att.map(a => a.alive), bAlive: blk.map(b => b.alive), toPlayer: 0, gain: [0, 0] }];
  for (const step of (anyFS ? [1, 2] : [0])) {
    const next = [];
    for (const st of states) for (const o of ccStep(att, blk, st, step)) { if (step === 2) o.s1 = st; next.push(o); }
    states = next;
  }
  return states;
}
// 先制ダメージ・ステップの後にも状況起因処理がある：そこで防御側のライフが0以下なら、通常ダメージ（防御側の絆魂など）の前に決着。
// 結果 o の、ライフ defLife の防御側に対して実際に起きる戦闘の結果（o 自身か、先制ステップで止まった o.s1）
function ccEffective(o, defLife) {
  return o.s1 && defLife - o.s1.toPlayer + o.s1.gain[1] <= 0 ? o.s1 : o;
}
function ccStep(att, blk, st, step) {
  const aAdd = att.map(() => 0), aDTn = att.map(() => false);
  let gainA = 0, gainD = 0, toP = 0;
  for (let j = 0; j < blk.length; j++) {               // ブロッカー → 攻撃クリーチャー
    const b = blk[j];
    if (!st.bAlive[j] || !ccDeals(b, step) || b.P <= 0) continue;
    const i = b.target;
    if (!st.aAlive[i] || att[i].prev) continue;
    aAdd[i] += b.P; if (b.dt) aDTn[i] = true; if (b.ll) gainD += b.P;
  }
  const choiceLists = [];
  for (let i = 0; i < att.length; i++) {               // 攻撃クリーチャー → ブロッカー／プレイヤー
    const a = att[i];
    if (!st.aAlive[i] || !ccDeals(a, step) || a.P <= 0) continue;
    if (!a.blocked) { toP += a.P; if (a.ll) gainA += a.P; continue; }
    const L = [];
    for (let j = 0; j < blk.length; j++) if (blk[j].target === i && st.bAlive[j]) L.push(j);
    if (!L.length) { if (a.tr) { toP += a.P; if (a.ll) gainA += a.P; } continue; }   // ブロッカーが全滅：トランプルなら全部通る
    choiceLists.push({ i, opts: ccAssign(a, L, blk, st, step) });
  }
  let combos = [[]];
  for (const cl of choiceLists) { const nx = []; for (const c of combos) for (const o of cl.opts) nx.push(c.concat([[cl.i, o]])); combos = nx; }
  return combos.map(combo => {
    const aDmg = st.aDmg.slice(), bDmg = st.bDmg.slice(), aDT = st.aDT.slice(), bDT = st.bDT.slice();
    const aAlive = st.aAlive.slice(), bAlive = st.bAlive.slice();
    let tp = st.toPlayer + toP, gA = st.gain[0] + gainA, gD = st.gain[1] + gainD;
    for (let i = 0; i < att.length; i++) { aDmg[i] += aAdd[i]; if (aDTn[i]) aDT[i] = true; }
    for (const [i, o] of combo) {
      const a = att[i];
      for (const [j, n] of o.to) { if (n <= 0 || blk[j].prev) continue; bDmg[j] += n; if (a.dt) bDT[j] = true; if (a.ll) gA += n; }
      if (o.player) { tp += o.player; if (a.ll) gA += o.player; }
    }
    for (let i = 0; i < att.length; i++) if (aAlive[i] && !att[i].ind && (aDmg[i] >= att[i].T || aDT[i])) aAlive[i] = false;
    for (let j = 0; j < blk.length; j++) if (bAlive[j] && !blk[j].ind && (bDmg[j] >= blk[j].T || bDT[j])) bAlive[j] = false;
    return { aDmg, bDmg, aDT, bDT, aAlive, bAlive, toPlayer: tp, gain: [gA, gD] };
  });
}
// 複数（または1体）にブロックされた攻撃クリーチャーのダメージの割り振り方
function ccAssign(a, L, blk, st, step) {
  const P = a.P;
  const need = L.map(j => ccNeed(blk[j], st.bDmg[j], a.dt));
  const sumNeed = need.reduce((x, y) => x + y, 0);
  if (a.tr && P >= sumNeed) return [{ to: L.map((j, k) => [j, need[k]]), player: P - sumNeed }];   // トランプル：全員に致死を割り振って残りを通す
  if (L.length === 1) return [{ to: [[L[0], P]], player: 0 }];
  const kill = L.map(j => !blk[j].ind && !blk[j].prev);
  const n = L.length, feas = [];
  for (let m = 1; m < (1 << n); m++) {
    let s = 0, ok = true;
    for (let k = 0; k < n; k++) if (m >> k & 1) { if (!kill[k]) { ok = false; break; } s += need[k]; }
    if (ok && s <= P) feas.push({ m, s });
  }
  const maxi = feas.filter(x => !feas.some(y => y.m !== x.m && (y.m & x.m) === x.m));
  const res = [];
  for (const { m, s } of maxi) {
    const base = []; for (let k = 0; k < n; k++) if (m >> k & 1) base.push([L[k], need[k]]);
    const left = P - s, others = [];
    for (let k = 0; k < n; k++) if (!(m >> k & 1) && kill[k]) others.push(k);
    if (left > 0 && others.length) for (const k of others) res.push({ to: base.concat([[L[k], left]]), player: 0 });
    else res.push({ to: base, player: 0 });
  }
  if (!res.length) { const k = kill.indexOf(true); res.push({ to: [[L[k >= 0 ? k : 0], P]], player: 0 }); }
  // 二段攻撃の先制ダメージは通常ダメージと合わせて効くので、倒しきれない分け方も意味がある（例：2/1二段攻撃が4/4に2点＋2点）。
  // その場合は分け方をすべて候補にする
  if (step === 1 && a.ds) {
    const ks = []; for (let k = 0; k < n; k++) if (kill[k]) ks.push(k);
    const seen = new Set(res.map(r => r.to.filter(t => t[1] > 0).map(t => t[0] + ':' + t[1]).sort().join()));
    const rec = (idx, left, cur) => {
      if (idx === ks.length - 1) {
        const to = cur.concat([[L[ks[idx]], left]]).filter(t => t[1] > 0);
        const k = to.map(t => t[0] + ':' + t[1]).sort().join();
        if (!seen.has(k)) { seen.add(k); res.push({ to, player: 0 }); }
        return;
      }
      for (let d = 0; d <= left; d++) rec(idx + 1, left - d, d ? cur.concat([[L[ks[idx]], d]]) : cur);
    };
    if (ks.length) rec(0, P, []);
  }
  return res;
}
// クリーチャーの盤面価値（評価関数）— 両エンジン共通
function ccValue(c, p, t) {
  return 6 * p + 4 * t + (c.fly ? 4 : 0) + (c.fs ? 3 : 0) + (c.ds ? 6 : 0) + (c.dt ? 4 : 0) + (c.tr ? 2 : 0) + (c.me ? 2 : 0)
    + (c.vg ? 2 : 0) + (c.ll ? 3 : 0) + (c.ind ? 5 : 0) + (c.hx ? 1 : 0) + (c.wd || 0) - (c.df ? 6 : 0);
}
function ccMenaceOK(attList, assign, nAtt) {
  for (let j = 0; j < nAtt; j++) {
    if (!attList[j].me) continue;
    let n = 0; for (const x of assign) if (x === j) n++;
    if (n === 1) return false;
  }
  return true;
}

const ABORT = { abort: true };
function makeSolver(board, maxPly, deadline = 0) {
  // board: {me:[creature], op:[creature]}  creature: {p,t,fly,reach,fs,ds,dt,tr,me,vg,ll,ind,df,hx,wd}
  const sides = [board.me, board.op];
  const memos = new Map();   // 読みの深さごとの memo
  let memo = new Map();      // 読みの深さの限界や手順に依存する値（手数つきのキー）
  memos.set(maxPly, memo);
  const memoX = new Map();   // 限界にも手順にも依存しない値（手数なしのキー、勝敗は相対手数で保存）
  let capHit = false;       // 読みの深さの限界に当たったか
  let nodes = 0;
  // 同じ局面のくり返し：読んでいる手順の中の、各手番の開始局面（キー → その手数）。同じ局面がまた出たら、攻撃の有無に関係なく
  // 決着つかず（同じ局面では同じ判断をする前提なので、ずっとくり返す）。くり返しの間は生死もライフも変わらないので、
  // 決着つかずの値（盤面の評価）は、くり返さずに読み進めた場合と同じ。読んだ結果はふつうに記録して使い回す
  const path = new Map();
  const skey = st => st.a[0] + ',' + st.a[1] + ',' + st.life[0] + ',' + st.life[1] + ',' + st.turn + ',' + st.tapped;
  const toRel = (v, p) => v >= 900 ? v + p : v <= -900 ? v - p : v;
  const fromRel = (v, p) => v >= 900 ? v - p : v <= -900 ? v + p : v;

  function heuristic(st) {
    let v = 0;
    for (const side of [0, 1]) {
      const cs = sides[side], sg = side === 0 ? 1 : -1;
      for (let i = 0; i < cs.length; i++) if (st.a[side] >> i & 1) v += sg * ccValue(cs[i], cs[i].p, cs[i].t);
    }
    v += 3 * (st.life[0] - st.life[1]);
    return Math.max(-400, Math.min(400, v));
  }

  // 決着した時点の盤面の良さ（同じターンの勝ち・負けを比べる用）：自分のクリーチャー数 − 相手のクリーチャー数。
  // 決着した時点の盤面の良さ（同じターンの勝ち・負けを比べる用）：まず「自分のクリーチャー数 − 相手のクリーチャー数」、
  // それが同じならライフ（勝ちなら自分の残りライフ、負けなら相手の残りライフの少なさ）。大きさは見ない（相討ちは損にしない）。
  // 数の差1つ＝32、ライフ1点＝1（0〜31点で数える）の 1/1024 単位の端数
  function endBonus1(st, iWin) {
    let v = 0;
    for (const side of [0, 1]) {
      const cs = sides[side], sg = side === 0 ? 1 : -1;
      for (let i = 0; i < cs.length; i++) if (st.a[side] >> i & 1) v += sg;
    }
    return Math.max(-400, Math.min(400, 32 * v + lifeBonus(st.life))) / 1024;
  }

  function key(st, ply) {
    return st.a[0] + ',' + st.a[1] + ',' + st.life[0] + ',' + st.life[1] + ',' + st.turn + ',' + st.tapped + ',' + ply;
  }

  // blocks[k] = attackers のインデックス（-1 = ブロックしない）を、使えるブロッカーごとに列挙
  function forEachBlock(st, attackers, cb) {
    const att = st.turn, def = 1 - att;
    const dcs = sides[def], acs = sides[att];
    const avail = [];
    for (let i = 0; i < dcs.length; i++) if ((st.a[def] >> i & 1) && !(st.tapped >> i & 1)) avail.push(i);
    const attList = attackers.map(i => acs[i]);
    const assign = new Array(avail.length).fill(-1);
    let stop = false;
    function rec(k) {
      if (stop) return;
      if (k === avail.length) {
        if (!ccMenaceOK(attList, assign, attackers.length)) return;
        if (cb(avail, assign) === false) stop = true;
        return;
      }
      assign[k] = -1; rec(k + 1);
      for (let j = 0; j < attackers.length; j++) {
        if (vCanBlockFlat(dcs[avail[k]], attList[j])) { assign[k] = j; rec(k + 1); if (stop) return; }
      }
      assign[k] = -1;
    }
    rec(0);
  }
  function vCanBlockFlat(b, a) { return canBlock(b, a); }

  const flat = (c, extra) => Object.assign({ P: c.p, T: c.t, dmg: 0, dt: !!c.dt, tr: !!c.tr, ll: !!c.ll, ind: !!c.ind, prev: false, fs: !!c.fs, ds: !!c.ds, alive: true }, extra);

  // 戦闘の結果（誰が死に、何点通り、何点回復するか）は能力値が変わらないので、攻撃とブロックの組み合わせごとに覚えて使い回す
  const combatCache = new Map();
  function combatOuts(att, attackers, avail, assign) {
    let ck = att + ':' + attackers.join('.') + ':';
    for (let k = 0; k < avail.length; k++) if (assign[k] >= 0) ck += avail[k] + '>' + assign[k] + ',';
    let outs = combatCache.get(ck);
    if (outs) return outs;
    const def = 1 - att, acs = sides[att], dcs = sides[def];
    const A = attackers.map((ai, j) => flat(acs[ai], { blocked: assign.some(x => x === j) }));
    const B = [], bIdx = [];
    avail.forEach((bi, k) => { if (assign[k] >= 0) { B.push(flat(dcs[bi], { target: assign[k] })); bIdx.push(bi); } });
    const seen = new Set(); outs = [];
    const pack = o => {
      let deadAtt = 0, deadDef = 0;
      attackers.forEach((ai, j) => { if (!o.aAlive[j]) deadAtt |= 1 << ai; });
      bIdx.forEach((bi, j) => { if (!o.bAlive[j]) deadDef |= 1 << bi; });
      return { deadAtt, deadDef, toPlayer: o.toPlayer, gain: o.gain };
    };
    const okey = x => x.deadAtt + ',' + x.deadDef + ',' + x.gain[0] + ',' + (x.gain[1] - x.toPlayer);
    for (const o of ccCombat(A, B)) {
      const x = pack(o);
      // 先制ダメージ・ステップの後の状態（防御側のライフしだいでそこで決着する）。ライフは局面ごとに違うので resolve で判定
      if (o.s1) x.s1 = pack(o.s1);
      // 結果の局面が同じになるもの（残るクリーチャーとライフが同じ）は最初の1つだけ
      const k = okey(x) + (x.s1 ? '|' + okey(x.s1) : '');
      if (seen.has(k)) continue; seen.add(k);
      outs.push(x);
    }
    combatCache.set(ck, outs);
    return outs;
  }
  // 戦闘を解決 → 結果の局面の一覧（攻撃側のダメージ割り振りの選択ごと）
  function resolve(st, attackers, avail, assign) {
    const att = st.turn, def = 1 - att;
    const acs = sides[att];
    let tapped = 0;
    attackers.forEach(ai => { if (!acs[ai].vg) tapped |= 1 << ai; });   // 警戒は攻撃してもタップしない
    return combatOuts(att, attackers, avail, assign).map(o0 => {
      const o = ccEffective(o0, st.life[def]);   // 先制ダメージで決着したら通常ダメージは起きない
      const a = [st.a[0], st.a[1]];
      a[att] &= ~o.deadAtt; a[def] &= ~o.deadDef;
      const life = [st.life[0], st.life[1]];
      life[def] -= o.toPlayer; life[att] += o.gain[0]; life[def] += o.gain[1];
      const gainAbs = [0, 0]; gainAbs[att] = o.gain[0]; gainAbs[def] = o.gain[1];
      return { a, life, turn: def, tapped: tapped & a[att], dmg: o.toPlayer, deadAtt: o.deadAtt, deadDef: o.deadDef, gainAbs, pp: !attackers.length };
    });
  }


  function attackSubsets(st) {
    const att = st.turn, cs = sides[att];
    const elig = [];
    for (let i = 0; i < cs.length; i++) if ((st.a[att] >> i & 1) && !cs[i].df) elig.push(i);   // 防衛は攻撃できない
    const res = [];
    for (let m = 0; m < (1 << elig.length); m++) {
      const list = [];
      for (let k = 0; k < elig.length; k++) if (m >> k & 1) list.push(elig[k]);
      res.push(list);
    }
    return res;
  }

  // alpha-beta with transposition table. value from 自分's perspective.
  // 局面の値 ＝「攻撃しない」と「いずれかで攻撃する」の良いほう。
  // 相手が攻撃しなかった直後（st.pp）にこちらも攻撃しないと、同じ局面のくり返し（にらみ合い）として決着つかず。
  // 同じ局面では同じ判断をする前提なので、問題の選択肢として選んだ最初の「攻撃しない」も数える。
  function value(st, ply, alpha = -Infinity, beta = Infinity) {
    if (st.life[1] <= 0) return WIN - ply + endBonus1(st, true);
    if (st.life[0] <= 0) return -WIN + ply + endBonus1(st, false);
    const sk = skey(st);
    if (path.has(sk)) return heuristic(st);   // 同じ局面のくり返し → 決着つかず
    if (ply >= maxPly) { capHit = true; return heuristic(st); }
    path.set(sk, ply);
    try { return valueIn(st, ply, alpha, beta); } finally { path.delete(sk); }
  }
  function valueIn(st, ply, alpha, beta) {
    const maxer = st.turn === 0;
    let best = st.pp ? heuristic(st) : attackValue(st, ply, [], alpha, beta);
    let a = alpha, b = beta;
    if (maxer) { if (best > a) a = best; } else { if (best < b) b = best; }
    if (a >= b) return best;
    const av = bestAttack(st, ply, a, b);
    return maxer ? Math.max(best, av) : Math.min(best, av);
  }

  // 攻撃する選択肢（空でない攻撃の組み合わせ）の中での最善。直前に攻撃しなかったかどうかに依存しないので、それを除いたキーで保存
  function bestAttack(st, ply, alpha, beta) {
    const sk = skey(st);
    const k = sk + ',' + ply;
    let e = memoX.get(sk), ev;
    if (e) ev = fromRel(e.v, ply);
    else { e = memo.get(k); if (e) ev = e.v; }
    if (e) {
      if (e.f === 0 || (e.f === 1 && ev >= beta) || (e.f === 2 && ev <= alpha)) {
        if (e.cap) capHit = true;
        return ev;
      }
    }
    if ((++nodes & 1023) === 0 && deadline && Date.now() > deadline) throw ABORT;
    const sCap = capHit;
    capHit = false;
    const maxer = st.turn === 0;
    const subs = attackSubsets(st).filter(x => x.length);
    if (e && e.b >= 0 && e.b < subs.length) { const t = subs[e.b]; subs[e.b] = subs[0]; subs[0] = t; }
    let a = alpha, b = beta, best = maxer ? -Infinity : Infinity, bestSub = null;
    for (const s of subs) {
      const v = attackValue(st, ply, s, a, b);
      if (maxer) { if (v > best) { best = v; bestSub = s; } if (best > a) a = best; }
      else { if (v < best) { best = v; bestSub = s; } if (best < b) b = best; }
      if (a >= b) break;
    }
    const myCap = capHit;
    capHit = sCap || myCap;
    const f = best <= alpha ? 2 : best >= beta ? 1 : 0;
    const bi = bestSub ? attackSubsets(st).filter(x => x.length).findIndex(x => x.join() === bestSub.join()) : -1;
    if (!myCap) memoX.set(sk, { v: toRel(best, ply), f, b: bi });   // 深さの限界に依存しない値
    else memo.set(k, { v: best, f, b: bi, cap: true });
    return best;
  }

  function attackValue(st, ply, attackers, alpha = -Infinity, beta = Infinity) {
    // 相手が攻撃しなかった直後に、こちらも攻撃しない → お互い動かない局面のくり返し（にらみ合い）で決着つかず
    if (!attackers.length && st.pp) return heuristic(st);
    const maxer = st.turn === 0;
    let worst = maxer ? Infinity : -Infinity;
    let a = alpha, b = beta;
    forEachBlock(st, attackers, (avail, assign) => {
      const outs = resolve(st, attackers, avail, assign);
      let ov = maxer ? -Infinity : Infinity;
      let a2 = a, b2 = b;
      for (const o of outs) {
        const v = value(o, ply + 1, a2, b2);
        if (maxer) { if (v > ov) ov = v; if (ov > a2) a2 = ov; }
        else { if (v < ov) ov = v; if (ov < b2) b2 = ov; }
        if (a2 >= b2) break;
      }
      if (maxer) { if (ov < worst) worst = ov; if (worst < b) b = worst; }
      else { if (ov > worst) worst = ov; if (worst > a) a = worst; }
      if (a >= b) return false;
    });
    return worst;
  }

  // 読み筋（解説用）。深く読むと時間がかかることがあるので budgetMs で打ち切り、最後の手に cut を付ける
  // seeds: [[局面キー, 手数]] この局面より前の手番の開始局面（くり返しの判定用。インスタント用エンジンから引き継ぐとき）
  function line(st, ply, attackers, limit = 12, budgetMs = 2000, seeds = []) {
    const saved = deadline;
    deadline = Date.now() + budgetMs;
    const steps = [];
    path.clear(); for (const [k, p] of seeds) path.set(k, p);
    try { lineInner(st, ply, attackers, limit, steps); }
    catch (e) { if (e !== ABORT) throw e; if (steps.length) steps[steps.length - 1].cut = true; capHit = false; }
    finally { deadline = saved; path.clear(); }
    return steps;
  }
  function lineInner(st, ply, attackers, limit, steps) {
    let cur = st, p = ply, atk = attackers;
    while (steps.length < limit) {
      if (cur.life[0] <= 0 || cur.life[1] <= 0) break;
      if (path.has(skey(cur))) {   // 同じ局面のくり返し → 決着つかず
        steps.push({ side: cur.turn, attackers: [], blocks: [], dmg: 0, deadAtt: 0, deadDef: 0, gainAbs: [0, 0], life: cur.life.slice(), value: heuristic(cur), loop: true, rep: true });
        break;
      }
      if (p >= maxPly) break;
      path.set(skey(cur), p);
      if (!atk) {
        const maxer = cur.turn === 0;
        let best = maxer ? -Infinity : Infinity, bestA = [];
        for (const a of attackSubsets(cur)) {
          const v = attackValue(cur, p, a);
          if (maxer ? v > best : v < best) { best = v; bestA = a; }
        }
        atk = bestA;
      }
      if (!atk.length && cur.pp) {   // お互いに攻撃しない → にらみ合いで決着つかず
        steps.push({ side: cur.turn, attackers: [], blocks: [], dmg: 0, deadAtt: 0, deadDef: 0, gainAbs: [0, 0], life: cur.life.slice(), value: heuristic(cur), loop: true });
        break;
      }
      const maxer = cur.turn === 0;
      let worst = maxer ? Infinity : -Infinity, pick = null;
      forEachBlock(cur, atk, (avail, assign) => {
        const outs = resolve(cur, atk, avail, assign);
        let ov = maxer ? -Infinity : Infinity, oo = null;
        for (const o of outs) {
          const v = value(o, p + 1);
          if (maxer ? v > ov : v < ov) { ov = v; oo = o; }
        }
        if (maxer ? ov < worst : ov > worst) { worst = ov; pick = { avail: avail.slice(), assign: assign.slice(), out: oo }; }
      });
      const blocks = [];
      pick.avail.forEach((b, k) => { if (pick.assign[k] >= 0) blocks.push([b, atk[pick.assign[k]]]); });
      steps.push({ side: cur.turn, attackers: atk, blocks, dmg: pick.out.dmg, deadAtt: pick.out.deadAtt, deadDef: pick.out.deadDef, gainAbs: pick.out.gainAbs, life: pick.out.life.slice(), value: worst });
      cur = pick.out; p++; atk = null;
    }
    return steps;
  }

  function rootOptions(st) {
    path.clear(); path.set(skey(st), 0);   // 最初の局面に戻るのもくり返し（最初の「攻撃しない」も同じ判断として数える）
    // capped：その手の値が読みの深さの限界に当たったか（「決着つかず」が読み切れずに打ち切っただけかもしれない）
    try {
      return attackSubsets(st).map(a => {
        const sc = capHit; capHit = false;
        const value = attackValue(st, 0, a), capped = capHit;
        capHit = sc || capped;
        return { attackers: a, value, capped };
      });
    }
    finally { path.clear(); }
  }

  // 読みの深さを変える（手数に依存しない memoX はそのまま使い回す）
  function setDepth(d) {
    maxPly = d; memo = memos.get(d) || new Map(); memos.set(d, memo);
    capHit = false;
  }
  // 外から1局面だけ評価：値と、深さの限界に当たったか
  // seeds: line と同じ
  function top(st, ply, seeds = []) {
    capHit = false;
    path.clear(); for (const [k, p] of seeds) path.set(k, p);
    try { const v = value(st, ply); return { v, capped: capHit }; }
    finally { path.clear(); }
  }
  return { value, top, attackValue, rootOptions, line, setDepth, setDeadline: d => { deadline = d; }, capped: () => capHit, stats: () => ({ nodes, memo: memo.size, memoX: memoX.size }) };
}

// ---------- キーワード付与（生成用） ----------
const KW_POOL_BASIC = [['fs', 3], ['ds', 1], ['dt', 3], ['tr', 3], ['me', 2], ['vg', 3], ['ll', 3], ['ind', 1], ['df', 2]];
const KW_POOL_SPELL = KW_POOL_BASIC.concat([['hx', 2], ['wd', 2]]);
function pickWeighted(pool) {
  const tot = pool.reduce((s, x) => s + x[1], 0);
  let r = Math.random() * tot;
  for (const [k, w] of pool) { if ((r -= w) < 0) return k; }
  return pool[pool.length - 1][0];
}
// c にキーワードを付ける（kwP: 1つ目が付く確率、kwMax: 最大個数）
function addKeywords(c, kwP, kwMax, pool) {
  let n = 0;
  while (n < kwMax && Math.random() < (n === 0 ? kwP : kwP * 0.35)) {
    const k = pickWeighted(pool);
    if (c[k] || (k === 'ds' && c.fs) || (k === 'fs' && c.ds)) continue;
    if (k === 'df' && (c.vg || c.me || c.tr || c.ds || c.p > 3)) continue;
    if (c.df && (k === 'vg' || k === 'me' || k === 'tr' || k === 'ds')) continue;
    if (k === 'wd') c.wd = Math.random() < 0.6 ? 1 : 2; else c[k] = true;
    n++;
  }
  return c;
}

// ---------- classification & generation ----------
// value v → {cls:'win'|'loss'|'open', n}  (n = 何回目の攻撃で決着)
function classify(v) {
  v = Math.round(v);   // 端数（決着した時点の盤面の良さ）を除く
  if (v >= 900) { const p = 999 - v; return { cls: 'win', n: p / 2 + 1 }; }
  if (v <= -900) { const p = v + 999; return { cls: 'loss', n: (p + 1) / 2 }; }
  return { cls: 'open', n: 0 };
}

// grade each option: best / ok(勝てるが遅い) / draw / loss
function gradeOptions(opts) {
  const best = Math.max(...opts.map(o => o.value));
  const bc = classify(best);
  for (const o of opts) {
    const c = classify(o.value);
    o.c = c;
    if (bc.cls === 'win') o.grade = o.value === best ? 'best' : c.cls === 'win' && (bc.n !== 1 || c.n === 1) ? 'slow' : c.cls === 'open' && bc.n !== 1 ? 'open' : 'loss';   // この攻撃で勝てるのに勝ちを先に延ばす手は ×
    else if (bc.cls === 'open') o.grade = c.cls === 'open' ? 'best' : 'loss';
    else o.grade = o.value === best ? 'best' : 'loss';
  }
  return bc;
}

const LEVELS = {
  easy:   { me: [2, 3], op: [1, 2], maxPly: 60,  life: [2, 8],  flyP: 0.25, tapP: 0.15, kwP: 0,    kwMax: 0, reachP: 0 },   // キーワード能力は飛行だけ（到達なども付けない）
  normal: { me: [2, 3], op: [2, 3], maxPly: 60, life: [2, 12], flyP: 0.2,  tapP: 0.25, kwP: 0.45, kwMax: 2 },
  hard:   { me: [3, 4], op: [2, 4], maxPly: 60, life: [3, 14], flyP: 0.2,  tapP: 0.3,  kwP: 0.55, kwMax: 2, maxTotal: 6 },
};

// 決着した時点のライフの差（0〜31点で数える。勝ちなら自分の残りライフ、負けなら相手の残りライフの少なさになる）
function lifeBonus(life) { const c = x => Math.max(0, Math.min(31, x)); return c(life[0]) - c(life[1]); }
function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function randCreature(flyP, kwP = 0, kwMax = 0, pool = KW_POOL_BASIC, reachP = 0.1) {
  const p = rint(1, 5);
  const t = Math.max(1, Math.min(6, p + rint(-2, 2)));
  const fly = Math.random() < flyP;
  const c = { p, t, fly, reach: !fly && Math.random() < reachP };
  return addKeywords(c, kwP, kwMax, pool);
}

// 20ターンまでは必ず読み、そこから時間の許すかぎり深く（最大 maxPly）読み直す。
// 同じ局面のくり返しは決着つかずとして打ち切るので、たいていは最後まで読み切れる。
const DEPTHS = [20, 30, 40, 60];
function solveDeep(board, st, maxPly, budgetMs = 8000, pre = null) {
  const t0 = Date.now();
  const depths = DEPTHS.filter(x => x < maxPly).concat([maxPly]);
  // pre: すでに最初の深さで解いた結果 { solver, opts }（生成時のふるいで解いたものを使い回す）
  const solver = pre ? pre.solver : makeSolver(board, depths[0]);
  let res = pre ? { solver, opts: pre.opts, maxPly: depths[0] } : null;
  if (res && !solver.capped()) return res;
  for (const d of pre ? depths.slice(1) : depths) {
    solver.setDepth(d);
    solver.setDeadline(res ? t0 + budgetMs : 0);   // 最初の深さは必ず読み切る
    try { res = { solver, opts: solver.rootOptions(st), maxPly: d }; }
    catch (e) { if (e !== ABORT) throw e; solver.setDepth(res.maxPly); break; }
    if (!solver.capped()) break;   // 深さの限界に一度も当たらず読み切れた
  }
  solver.setDeadline(0);
  return res;
}

function tryPuzzle(levelName, lazy = false) {
  const L = LEVELS[levelName];
  let nm = rint(L.me[0], L.me[1]), no = rint(L.op[0], L.op[1]);
  if (L.maxTotal && nm + no > L.maxTotal) { if (Math.random() < 0.5) nm--; else no--; }
  const board = { me: [], op: [] };
  for (let i = 0; i < nm; i++) board.me.push(randCreature(L.flyP, L.kwP, L.kwMax, undefined, L.reachP));
  for (let i = 0; i < no; i++) board.op.push(randCreature(L.flyP, L.kwP, L.kwMax, undefined, L.reachP));
  board.me.sort((a, b) => b.p - a.p || b.t - a.t);
  board.op.sort((a, b) => b.p - a.p || b.t - a.t);
  let tapped = 0;
  if (Math.random() < L.tapP) for (let i = 0; i < no; i++) if (Math.random() < 0.5 && !board.op[i].df) tapped |= 1 << i;
  if (board.me.every(c => c.df)) return null;
  const st = { a: [(1 << nm) - 1, (1 << no) - 1], life: [rint(L.life[0], L.life[1]), rint(L.life[0], L.life[1])], turn: 0, tapped };
  // まず20ターンで解いて条件をふるい、通ったものだけ深く読み直して確かめる
  const r = [Math.random(), Math.random(), Math.random()];   // ふるいの乱数は2回の判定で共通に
  const s20 = makeSolver(board, DEPTHS[0], Date.now() + 15000);
  let pre;
  try { pre = s20.rootOptions(st); } catch (e) { if (e === ABORT) return null; throw e; }
  s20.setDeadline(0);
  if (!basicOK(pre, board, r)) return null;
  const { solver, opts, maxPly } = solveDeep(board, st, L.maxPly, 8000, { solver: s20, opts: pre });
  if (!basicOK(opts, board, r)) return null;
  if (unsure(opts)) return null;   // 読み切れずに「決着つかず」になった手がある（本当は勝ち・負けかもしれない）問題は出さない
  const bc = gradeOptions(opts);
  const lineFn = attackers => solver.line(st, 0, attackers, maxPly, 1000);
  const p = { level: levelName, board, st, best: bc, maxPly,
    opts: opts.map(o => ({ attackers: o.attackers, value: o.value, grade: o.grade, c: o.c, line: lazy ? undefined : lineFn(o.attackers) })) };
  if (lazy) p.lineFn = lineFn;   // 読み筋を後から作る関数（ワーカー内だけで使う）
  return p;
}
// 読みの深さの限界で打ち切った「決着つかず」（勝ち・負けは限界に当たっても確か。決着つかずだけ、もっと読むと変わりうる）
const unsure = opts => opts.some(o => o.capped && classify(o.value).cls === 'open');
function basicOK(opts, board, r) {
  const bc = gradeOptions(opts);
  // --- filters ---
  if (bc.cls !== 'win') return false;                     // 勝てる手がない（決着つかず・負けだけの手は正解にしない）
  const nBest = opts.filter(o => o.grade === 'best').length;
  if (nBest / opts.length > 0.4) return false;             // 正解が多すぎる
  const nElig = board.me.filter(c => !c.df).length;
  const all = opts.find(o => o.attackers.length === nElig);
  const none = opts.find(o => o.attackers.length === 0);
  if (all.grade === 'best' && none.grade !== 'best' && r[0] < 0.6) return false; // 全員攻撃が正解の問題は減らす
  if (all.grade === 'best' && none.grade === 'best') return false;
  if (none.grade === 'best' && r[1] < 0.7) return false; // 「攻撃しない」が正解の問題は少なめ
  const bad = opts.filter(o => o.grade === 'open' || o.grade === 'loss').length;
  if (bad === 0) return false;                             // どれでも勝てる
  if (bc.n === 1 && r[2] < 0.5) return false;     // 即死問題は少なめ
  return true;
}

function generate(levelName, budgetMs = 4000, lazy = false) {
  const t0 = Date.now();
  let tries = 0;
  while (Date.now() - t0 < budgetMs) {
    tries++;
    const p = tryPuzzle(levelName, lazy);
    if (p) { p.tries = tries; return p; }
  }
  return false;
}

// Explain a chosen attack: principal variation
function explain(puzzle, attackers) {
  const s = makeSolver(puzzle.board, puzzle.maxPly);
  return s.line(puzzle.st, 0, attackers, puzzle.maxPly);
}

if (typeof module !== 'undefined') module.exports = { makeSolver, solveDeep, WIN, classify, gradeOptions, generate, explain, LEVELS };
