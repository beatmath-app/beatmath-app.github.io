// MTG combat drill engine v2: public instants (Foundations), priority/stack, first strike.
// Side 0 = 自分, side 1 = 相手. Values from 自分's perspective.
'use strict';
const WIN = 1000;

// kind: buff = own creature, harm = opponent creature（絆魂の攻撃をブロックした自分のクリーチャーにも撃てる：OWN_KILL）, bite = own+opp
const CARDS = {
  GG:      { ja: '巨大化', en: 'Giant Growth', mana: '{G}', cost: 1, kind: 'buff', desc: 'クリーチャー1体を+3/+3（ターン終了時まで）' },
  STAB:    { ja: '突き刺し', en: 'Stab', mana: '{B}', cost: 1, kind: 'harm', desc: 'クリーチャー1体を-2/-2（ターン終了時まで）' },
  SURE:    { ja: '確実な一撃', en: 'Sure Strike', mana: '{1}{R}', cost: 2, kind: 'buff', desc: 'クリーチャー1体を+3/+0し、先制攻撃を与える（ターン終了時まで）' },
  JOUST:   { ja: '突き通し', en: 'Joust Through', mana: '{W}', cost: 1, kind: 'harm', desc: '攻撃中かブロック中のクリーチャー1体に3点ダメージ。あなたは1点のライフを得る' },
  ABRADE:  { ja: '削剥', en: 'Abrade', mana: '{1}{R}', cost: 2, kind: 'harm', desc: 'クリーチャー1体に3点ダメージ（または、アーティファクト1つを破壊）' },
  BURST:   { ja: '噴出の稲妻', en: 'Burst Lightning', mana: '{R}', cost: 1, kind: 'harm', desc: '任意の対象に2点ダメージ。キッカー{4}を払っていれば4点' },
  DIVINE:  { ja: '神聖なる反発', en: 'Divine Resilience', mana: '{W}', cost: 1, kind: 'buff', desc: '自分のクリーチャー1体に破壊不能（ターン終了時まで）。キッカー{2}{W}なら好きな数の自分のクリーチャーに' },
  FLIGHT:  { ja: '束の間の飛行', en: 'Fleeting Flight', mana: '{W}', cost: 1, kind: 'buff', desc: 'クリーチャー1体に+1/+1カウンターを置き、飛行を与える（ターン終了時まで）。このターン、それが受ける戦闘ダメージをすべて軽減' },
  DISTRACT:{ ja: '一瞬の散漫', en: 'Fleeting Distraction', mana: '{U}', cost: 1, kind: 'harm', desc: 'クリーチャー1体を-1/-0（ターン終了時まで）。カードを1枚引く' },
  DOWNFALL:{ ja: '英雄の破滅', en: "Hero's Downfall", mana: '{1}{B}{B}', cost: 3, kind: 'harm', desc: 'クリーチャーかプレインズウォーカー1体を破壊' },
  BITE:    { ja: '噛み締め', en: 'Bite Down', mana: '{1}{G}', cost: 2, kind: 'bite', desc: '自分のクリーチャー1体が、相手のクリーチャー1体にパワーに等しいダメージを与える' },
  VEIL:    { ja: '蛇皮のヴェール', en: 'Snakeskin Veil', mana: '{G}', cost: 1, kind: 'buff', desc: '自分のクリーチャー1体に+1/+1カウンターを置き、呪禁を与える（ターン終了時まで）' },
  WINGS:   { ja: '壊れた翼', en: 'Broken Wings', mana: '{2}{G}', cost: 3, kind: 'harm', desc: 'アーティファクト、エンチャント、飛行を持つクリーチャーのうち1つを破壊' },
  MOVE:    { ja: '次の一手', en: 'Make Your Move', mana: '{2}{W}', cost: 3, kind: 'harm', desc: 'アーティファクト、エンチャント、パワー4以上のクリーチャーのうち1つを破壊' },
  REBUKE:  { ja: '光明の叱責', en: 'Luminous Rebuke', mana: '{4}{W}', cost: 5, kind: 'harm', desc: 'クリーチャー1体を破壊。タップ状態のクリーチャーが対象なら{3}安くなる' },
};
const CARD_IDS = Object.keys(CARDS);

// ---------- スター・トレック（TRK）：インスタントとクリーチャー ----------
// modes: モード（m＝番号）。minCost: 唱えられる最小のマナ（コストが下がる・X があるカード）
const TRK_CARDS = {
  BLUFF:     { ja: '何食わぬはったり', en: 'Brazen Bluff', mana: '{R}{R}', cost: 2, mv: 2, r: 'R',
    desc: '対戦相手の、クリーチャーでない呪文1つを対象とする。その呪文のコントローラーはそれを追放してもよい。追放しなかったら、あなたは手札のクリーチャーでない呪文1つを、マナ・コストを支払わずに唱えてもよい' },
  PHASERS:   { ja: 'フェイザーを構えて......', en: 'Set Phasers to . . .', mana: '{W}', cost: 1, mv: 1, r: 'C',
    modes: [{ ja: 'スタン', desc: 'クリーチャー1体をタップし、スタン・カウンターを1個置く' }, { ja: '3点', desc: '攻撃クリーチャー1体に3点ダメージ' }] },
  SHIELDS:   { ja: 'シールドを張れ！', en: 'Shields Up!', mana: '{1}{W}', cost: 2, mv: 2, r: 'C', desc: '自分のクリーチャー1体は、ターン終了時まで呪禁と破壊不能を得る。それに+1/+1カウンターを1個置く' },
  NEEDS:     { ja: '多数の要求', en: 'The Needs of the Many', mana: '{1}{W}', cost: 2, mv: 2, r: 'R', sac: true,
    desc: '追加コストとして自分のクリーチャー1体を生け贄に捧げる。ターン終了時まで、自分のクリーチャーは呪禁と破壊不能を、自分は呪禁を得る。このターン、自分に与えられるダメージをすべて軽減する' },
  CONSIDER:  { ja: '最優先指令だ', en: 'Consider the Prime Directive', mana: '{2}{U}', cost: 3, mv: 3, r: 'C',
    modes: [{ ja: '打ち消し', desc: '呪文1つを、そのコントローラーが{3}を支払わないかぎり打ち消す（払うかどうかはコントローラーが選ぶ）' }, { ja: 'スタン', desc: 'クリーチャー最大1体をタップし、スタン・カウンターを1個置く。カードを1枚引く' }] },
  GUIDANCE:  { ja: '先導の失敗', en: 'Guidance Failure', mana: '{3}{U}', cost: 4, mv: 4, r: 'C', minCost: 3, desc: 'クリーチャー1体を、オーナーのライブラリーの一番上か一番下に置く。攻撃クリーチャーが対象なら{1}安くなる' },
  ILLOGICAL: { ja: '非論理的だ', en: 'Highly Illogical', mana: '{1}{U}', cost: 2, mv: 2, r: 'U', kickCost: 2, desc: 'マナ総量2以下の呪文1つを打ち消す。キッカー{1}{U}を払っていれば、代わりに呪文1つを打ち消す' },
  PRIORITY:  { ja: 'プライオリティの試練', en: 'Test of Priorities', mana: '{1}{U}', cost: 2, mv: 2, r: 'U', desc: '自分のクリーチャー1体を追放する。次の終了ステップの開始時に、それを戦場に戻す' },
  GOODDAY:   { ja: '死ぬのに良き日', en: 'A Good Day to Die', mana: '{B}', cost: 1, mv: 1, r: 'C', desc: 'クリーチャー1体を+2/+0（ターン終了時まで）' },
  EJECT:     { ja: 'ワープ・コア射出', en: 'Eject the Warp Core', mana: '{1}{B}', cost: 2, mv: 2, r: 'C', desc: 'クリーチャー1体を-2/-2（ターン終了時まで）。キッカー（自分のアーティファクトかクリーチャー1つを生け贄に捧げる）を払っていれば、代わりに-6/-6' },
  JIM:       { ja: '彼は死んだよ', en: "He's Dead, Jim", mana: '{3}{B}', cost: 4, mv: 4, r: 'C', desc: 'クリーチャー1体を破壊する' },
  IMPOSSIBLE:{ ja: '不可能な選択', en: 'Impossible Choice', mana: '{2}{B}', cost: 3, mv: 3, r: 'U',
    modes: [{ ja: '破壊', desc: 'クリーチャー1体を破壊する。そのコントローラーは1/1の士官・クリーチャー・トークンを2体生成する' }, { ja: 'ライフ2点', desc: 'カードを2枚引き、各プレイヤーは2点のライフを失う' }] },
  ENCOUNTER: { ja: '未知との遭遇', en: 'Encounter the Unknown', mana: '{1}{R}{R}', cost: 3, mv: 3, r: 'R', desc: '各クリーチャーと各プレイヤーに2点ダメージ（「シュート・トゥ・キル」のモード）' },
  GENESIS:   { ja: 'ジェネシス効果', en: 'Genesis Effect', mana: '{4}{R}', cost: 5, mv: 5, r: 'C', desc: 'クリーチャー1体に6点ダメージ（自分の土地1つが新しい土地トークンに替わる。土地の数は変わらない）' },
  KHAN:      { ja: 'カーーーーーーン！', en: 'Khaaaaaaaaaaaannn!', mana: '{X}{R}', cost: 1, mv: 1, r: 'U', minCost: 2, xSpell: true, desc: 'クリーチャー1体に、Xの2倍のダメージ' },
  PERILS:    { ja: '過去の危機', en: 'Perils of the Past', mana: '{1}{R}', cost: 2, mv: 2, r: 'C',
    modes: [{ ja: '+3/+2', desc: 'クリーチャー1体を+3/+2（ターン終了時まで）' }, { ja: 'アーティファクト破壊', desc: 'アーティファクト1つを破壊する' }] },
  PLASMA:    { ja: 'プラズマ連鎖', en: 'Plasma Cascade', mana: '{2}{R}', cost: 3, mv: 3, r: 'C', desc: '任意の対象に3点ダメージ' },
  REDALERT:  { ja: '非常警報！', en: 'Red Alert!', mana: '{2}{R}', cost: 3, mv: 3, r: 'U', minCost: 1, desc: '自分のクリーチャーは+2/+0（ターン終了時まで）。クリーチャーが自分を攻撃しているなら{2}安くなる' },
  IDENTITY:  { ja: 'アイデンティティの試練', en: 'Test of Identity', mana: '{1}{R}', cost: 2, mv: 2, r: 'U', desc: 'クリンゴン1体を+1/+1し、二段攻撃を与える（ターン終了時まで）' },
  DATHON:    { ja: 'ダソンとピカード、エル・アドレルにて', en: 'Dathon and Picard at El-Adrel', mana: '{2}{G}', cost: 3, mv: 3, r: 'C',
    modes: [{ ja: '+3/+3', desc: 'クリーチャー1体を+3/+3し、トランプルを与える（ターン終了時まで）' }, { ja: '生け贄', desc: '対戦相手は、トークンでないアーティファクト1つを（相手が選んで）生け贄に捧げる' }] },
  DOCTOR:    { ja: 'いや、私は医者であって......', en: "I'm a Doctor, Not a . . .", mana: '{G}', cost: 1, mv: 1, r: 'C', desc: '自分のクリーチャー1体に+1/+1カウンターを1個置き、アンタップする。ターン終了時まで+1/+1' },
  COURAGE:   { ja: '度胸の試練', en: 'Test of Courage', mana: '{G}', cost: 1, mv: 1, r: 'U',
    modes: [{ ja: '2点回復', desc: '墓地のカード1枚を追放し、2点のライフを得る' }, { ja: 'アーティファクト破壊', desc: 'マナ総量3以下のアーティファクト1つを破壊する' }] },
};
for (const id of Object.keys(TRK_CARDS)) {
  const C = TRK_CARDS[id]; C.set = 'trk';
  if (C.modes) C.desc = C.modes.map(m => `「${m.ja}」${m.desc}`).join('／');
  CARDS[id] = C;
}
const TRK_IDS = Object.keys(TRK_CARDS);
// 唱えられる最小のマナ（生成で土地の枚数を決めるとき・画面の「唱えられるか」に使う）
function minCostOf(id) { const C = CARDS[id]; return id === 'REBUKE' ? 2 : C.minCost || C.cost; }
// クリーチャー：[日本語名, P, T, マナ総量, 能力（f飛行 r到達 s先制攻撃 d二段攻撃 x接死 tトランプル m威迫 v警戒 l絆魂 w防衛 h呪禁 i破壊不能 k護法N
//   Q瞬速 H速攻 Aアーティファクト Kクリンゴン N単独では攻撃できない）, レアリティ, 英語名]
const TRK_CR_RAW = [
  ["アンドロメダの自動機械", 3, 1, 3, "A", "C", "Andromedan Automatons"],
  ["敵勢力の組み込み屋", 2, 3, 2, "A", "R", "Antagonist Incorporator"],
  ["組み立ての専門家", 1, 1, 2, "A", "U", "Assembly Specialist"],
  ["熱意ある少尉、ブラッド・ボイムラー", 2, 2, 2, "l", "U", "Brad Boimler, Eager Ensign"],
  ["ベンジャミン・シスコ大佐", 2, 2, 2, "", "R", "Captain Benjamin Sisko"],
  ["ジャン＝リュック・ピカード艦長", 2, 3, 3, "", "M", "Captain Jean-Luc Picard"],
  ["司令官の副付属員", 2, 1, 1, "A", "U", "Command Subadjunct"],
  ["サイキックの相談役、ディアナ・トロイ", 2, 2, 2, "", "R", "Deanna Troi, Psychic Counsel"],
  ["修理部隊、DOT-7", 3, 3, 4, "fA", "C", "DOT-7 Repair Squad"],
  ["ビバリー・クラッシャー医師", 2, 2, 3, "", "M", "Dr. Beverly Crusher"],
  ["ぶっきらぼうな外科医、マッコイ医師", 2, 2, 4, "", "U", "Dr. McCoy, Surly Surgeon"],
  ["緊急用医療ホログラム", 0, 1, 1, "A", "C", "Emergency Medical Hologram"],
  ["エクスカルビアンのゲームマスター", 6, 6, 6, "", "M", "Excalbian Gamemaster"],
  ["連邦の衛生兵", 3, 2, 4, "v", "C", "Federation Field Medic"],
  ["ボーグ自由化の革命論者", 4, 5, 5, "A", "C", "Free Borg Revolutionaries"],
  ["イリリアの亡霊", 3, 3, 4, "f", "U", "Ghost of Illyria"],
  ["ホログラムのジェインウェイ", 3, 3, 3, "A", "U", "Hologram Janeway"],
  ["転送機の操作手、マイルズ・オブライエン", 3, 3, 3, "", "R", "Miles O'Brien, Transporter Ops"],
  ["セーラットのペット", 4, 3, 3, "N", "C", "Pet Sehlat"],
  ["牽引する模範、ピカード", 2, 2, 2, "", "U", "Picard, Leading by Example"],
  ["ユニマトリックス01の付属物", 2, 3, 4, "A", "R", "Primary Unimatrix Adjunct"],
  ["昇進した少尉、ラザフォード", 2, 2, 3, "", "U", "Rutherford, Upgraded Ensign"],
  ["厳粛な学徒、サーヴィック", 2, 2, 5, "Q", "U", "Saavik, Stoic Student"],
  ["シャトルのエース", 4, 4, 5, "", "C", "Shuttle Ace"],
  ["宇宙豪傑、スールー", 2, 2, 2, "s", "R", "Sulu, Space Swashbuckler"],
  ["戦術士官", 2, 1, 2, "", "C", "Tactical Officer"],
  ["トラブル続きのトリブル", 0, 1, 3, "", "R", "Troubling Tribbles"],
  ["副官、ウナ・チン＝ライリー", 4, 5, 5, "", "U", "Una Chin-Riley, Number One"],
  ["厄介なドローン", 2, 2, 2, "A", "C", "Vexing Drone"],
  ["管理者", 5, 6, 6, "vk2", "R", "The Caretaker"],
  ["セタシアンの手練れ", 3, 3, 4, "k1", "C", "Cetacean Ops"],
  ["隠遁するテレパス", 2, 1, 2, "Q", "C", "Cloistered Telepath"],
  ["新たなる生命体、データ", 0, 1, 2, "A", "U", "Data, New Life"],
  ["ドミニオンの破壊工作員", 3, 3, 5, "", "U", "Dominion Saboteur"],
  ["緊急ホログラフィッククルー", 3, 4, 4, "A", "C", "Emergency Holographic Crew"],
  ["パヴェル・チェコフ少尉", 1, 5, 4, "", "U", "Ensign Pavel Chekov"],
  ["連邦所属無人探査機", 1, 1, 1, "fA", "C", "Federation Probe"],
  ["後継者、グウィンダラ", 1, 1, 2, "", "R", "Gwyndala, the Progeny"],
  ["宇宙言語学者、ホシ・サトウ", 3, 3, 5, "", "U", "Hoshi Sato, Exolinguist"],
  ["ザトウクジラ", 5, 6, 6, "vk2", "C", "Humpback Whales"],
  ["星間の彫像", 4, 3, 5, "A", "C", "Interstellar Effigy"],
  ["問題解決者、ジェット・リノ", 1, 2, 2, "", "U", "Jett Reno, Problem Solver"],
  ["データ少佐", 2, 2, 3, "A", "M", "Lieutenant Commander Data"],
  ["ジョーディ・ラ＝フォージ少佐", 3, 2, 3, "", "R", "Lt. Cmdr. Geordi La Forge"],
  ["メルコトの審査官", 2, 1, 3, "fv", "C", "Melkotian Adjudicator"],
  ["科学技官、ミスター・スポック", 2, 4, 4, "", "M", "Mr. Spock, Science Officer"],
  ["通信士官、ニヨータ・ウフーラ", 2, 4, 3, "", "R", "Nyota Uhura, Communications"],
  ["奇跡を起こす男、スコッティ", 2, 3, 3, "", "M", "Scotty, Miracle Worker"],
  ["同化を免れし者、セブン・オブ・ナイン", 0, 4, 2, "A", "M", "Seven of Nine, Unassimilated"],
  ["宇宙艦隊のスパナジョッキー", 3, 3, 2, "w", "C", "Starfleet Spanner Jockey"],
  ["トゥポル副司令官", 3, 1, 3, "Q", "R", "Subcommander T'Pol"],
  ["スース・マナの実践者", 3, 2, 3, "", "C", "Suus Mahna Practitioner"],
  ["切り込み戦艦、ヴィジャー", 5, 7, 7, "fA", "U", "V'Ger, the Intruder"],
  ["宇宙艦隊の訓練生、ウェスリー・クラッシャー", 2, 2, 4, "Q", "R", "Wesley Crusher, Starfleet Cadet"],
  ["ワープの発明者、ゼフラム・コクレーン", 2, 3, 3, "", "U", "Zefram Cochrane, Warp Pioneer"],
  ["悪意の外皮、アルマス", 6, 6, 7, "m", "R", "Armus, Skin of Evil"],
  ["強襲ドローン", 2, 4, 4, "A", "C", "Assault Drone"],
  ["自動戦闘システム", 2, 2, 3, "fA", "C", "Automated Warfare System"],
  ["戦傷の生存主義者", 1, 1, 2, "mK", "C", "Battle-Scarred Survivalist"],
  ["ブラストニューロン", 2, 2, 4, "f", "U", "Blastoneuron"],
  ["チャディーシュの捜査官", 4, 4, 5, "K", "C", "Cha'DIch Investigator"],
  ["照合トライマトリックス", 1, 1, 1, "A", "R", "Collation Trimatrix"],
  ["ラフィ・ムジカー司令官", 3, 2, 3, "", "U", "Commander Raffi Musiker"],
  ["ドゥゴーの流血人", 2, 2, 3, "K", "U", "D'Ghor Bloodletter"],
  ["素朴な仕立て屋、エリム・ガラック", 3, 3, 3, "m", "R", "Elim Garak, Simple Tailor"],
  ["逃亡中の聴き手", 3, 1, 3, "", "C", "Fugitive Listener"],
  ["鏡の脅威、ガブリエル・ロルカ", 5, 4, 5, "m", "U", "Gabriel Lorca, Mirror Menace"],
  ["冷たい戦士、チャン将軍", 1, 2, 1, "K", "R", "General Chang, Cold Warrior"],
  ["テランの皇帝、ジョージャウ", 4, 6, 6, "", "M", "Georgiou, Terran Emperor"],
  ["グランド・ネーガス・ゼク", 1, 1, 3, "", "R", "Grand Nagus Zek"],
  ["植民地の総督、ガル・デュカット", 6, 6, 7, "m", "M", "Gul Dukat, Colonial Prefect"],
  ["集合意識のコプロセッサ", 4, 4, 5, "A", "U", "Hive Mind Coprocessor"],
  ["信念なき指導者、カイ・ウィン", 3, 1, 2, "", "R", "Kai Winn, Faithless Leader"],
  ["復讐心、カーン", 5, 3, 4, "", "M", "Khan, Vengeful Heart"],
  ["オブシディアン・オーダーの工作員", 2, 5, 4, "", "C", "Obsidian Order Operative"],
  ["有機的剥離ユニット", 2, 3, 3, "A", "U", "Organic Avulsion Unit"],
  ["溢れ出づるサブマトリックス", 3, 3, 3, "A", "R", "Overflow Submatrix"],
  ["無慈悲なドレッドノック", 1, 1, 1, "lA", "C", "Relentless Drednok"],
  ["逸れものの人工知能", 6, 5, 6, "A", "C", "Rogue Artificial Intelligence"],
  ["吸塩鬼", 2, 2, 2, "l", "R", "Salt Vampire"],
  ["タル・シアーのパラドックス、セラ", 3, 3, 4, "", "R", "Sela, Tal Shiar Paradox"],
  ["名高き古参兵", 2, 1, 1, "K", "U", "Storied Veteran"],
  ["タル・シアーの工作員", 2, 2, 2, "", "C", "Tal Shiar Operative"],
  ["執拗なドローン", 2, 1, 2, "A", "C", "Tenacious Drone"],
  ["アカデミーの指導員", 0, 3, 3, "", "U", "Academy Instructor"],
  ["性急な少尉、ベケット・マリナー", 2, 1, 2, "s", "U", "Beckett Mariner, Impetuous Ensign"],
  ["喧嘩腰の艦長", 2, 3, 3, "", "C", "Cantankerous Captain"],
  ["ジェイムズ・T・カーク船長", 2, 2, 3, "", "M", "Captain James T. Kirk"],
  ["マイケル・バーナム艦長", 3, 3, 3, "t", "U", "Captain Michael Burnham"],
  ["ダハール・マスター", 4, 3, 4, "K", "C", "Dahar Master"],
  ["豪胆な操縦士、エリカ・オルテガス", 3, 3, 4, "H", "U", "Erica Ortegas, Plucky Pilot"],
  ["ホルタ", 7, 6, 6, "t", "C", "Horta"],
  ["作り出された暴君、カーン", 5, 4, 5, "t", "U", "Khan, Despot by Design"],
  ["保安部員、ラアン・ヌニエン・シン", 4, 3, 4, "", "U", "La'An Noonien-Singh, Security"],
  ["魅惑の客人、ラクサナ・トロイ", 2, 2, 2, "", "R", "Lwaxana Troi, Charming Guest"],
  ["弾薬の熱狂者", 3, 2, 2, "tK", "U", "Munitions Enthusiast"],
  ["パー・レイス", 4, 4, 7, "sH", "R", "Pah-Wraith"],
  ["惑星パトロール", 2, 2, 2, "", "C", "Planetary Patrol"],
  ["札を仕込むQ", 4, 4, 4, "", "M", "Q, Stacking the Deck"],
  ["慎ましき経営者、クワーク", 1, 2, 3, "", "M", "Quark, Humble Proprietor"],
  ["飽くなき宇宙生物", 3, 3, 6, "fH", "U", "Ravenous Cosmozoan"],
  ["やり手のぼったくり", 2, 1, 2, "", "C", "Savvy Profiteer"],
  ["珪酸塩の偵察機", 4, 4, 5, "r", "C", "Silicate Surveyor"],
  ["宇宙艦隊の保安部員", 1, 1, 1, "H", "C", "Starfleet Security"],
  ["タル・シアーの分析官", 3, 2, 3, "", "C", "Tal Shiar Analyst"],
  ["ターグの世話係", 5, 3, 3, "mK", "U", "Targ Wrangler"],
  ["時間の外、ターシャ・ヤー", 2, 1, 2, "H", "R", "Tasha Yar, Out of Time"],
  ["一番乗り、ウィル・ライカー", 4, 3, 4, "", "R", "Will Riker, First in the Field"],
  ["聡明なる請負人、ウォーフ", 3, 2, 3, "K", "R", "Worf, Intelligence Contractor"],
  ["抜け目ないテラフォーマー", 2, 2, 2, "", "C", "Astute Terraformer"],
  ["ジョナサン・アーチャー船長", 3, 3, 3, "", "R", "Captain Jonathan Archer"],
  ["キャスリン・ジェインウェイ艦長", 2, 3, 4, "", "M", "Captain Kathryn Janeway"],
  ["冷血のクルー", 4, 4, 6, "", "C", "Cold-Blooded Crew"],
  ["不運な二人、カルバーとスタメッツ", 3, 4, 4, "", "U", "Culber and Stamets, Star-Crossed"],
  ["創造者、デビッドとキャロル・マーカス", 1, 3, 3, "", "U", "David and Carol Marcus, Creators"],
  ["ドミニオンの強襲部隊", 4, 4, 4, "v", "C", "Dominion Assault Force"],
  ["ドミニオンの監督者", 3, 1, 3, "", "C", "Dominion Supervisor"],
  ["ジョセフ・ムベンガ医師", 3, 3, 4, "", "M", "Dr. Joseph M'Benga"],
  ["レナード・ボーンズ・マッコイ医師", 3, 2, 3, "Q", "R", "Dr. Leonard \"Bones\" McCoy"],
  ["ホロ・エンジニア", 3, 3, 4, "", "R", "Holo-Engineer"],
  ["ホログラムの追跡者", 2, 2, 6, "", "U", "Hologram Stalker"],
  ["生ける遺産、ジャッジア・ダックス", 0, 1, 2, "", "M", "Jadzia Dax, Living Legacy"],
  ["従軍記者、ジェイク・シスコ", 2, 2, 2, "", "U", "Jake Sisko, War Correspondent"],
  ["MACO攻撃隊", 2, 1, 1, "", "R", "MACO Strike Team"],
  ["モプシー", 1, 1, 1, "x", "C", "Moopsy"],
  ["ムガート", 6, 6, 5, "rxv", "U", "Mugato"],
  ["精神的支柱、ニーリックス", 1, 1, 2, "", "U", "Neelix, Moral Support"],
  ["光合成する内科医", 5, 5, 5, "r", "C", "Photosynthetic Physician"],
  ["新進気鋭の科学者、ロク＝ターク", 5, 5, 6, "", "M", "Rok-Tahk, Budding Scientist"],
  ["恐れ知らずのサルー", 3, 2, 3, "Q", "U", "Saru, Unthreatened"],
  ["サウリアの探索者", 4, 3, 4, "", "C", "Saurian Explorer"],
  ["生命体8472", 7, 5, 6, "", "U", "Species 8472"],
  ["発見の喜び、シルヴィア・ティリー", 2, 2, 3, "", "U", "Sylvia Tilly, Joy of Discovery"],
  ["シンジケートの清算人", 4, 4, 5, "t", "U", "Syndicate Liquidators"],
  ["時間の征服者", 2, 3, 3, "", "C", "Temporal Conqueror"],
  ["異星植物学者", 1, 3, 2, "", "C", "Xenobotanist"],
  ["ズィンディ人の偵察者", 3, 2, 3, "", "C", "Xindi Surveyors"],
  ["エンパス、クリーブランド・ブッカー", 2, 2, 4, "", "U", "Cleveland Booker, Empath"],
  ["オドー保安主任", 4, 3, 5, "", "U", "Constable Odo"],
  ["優生人類の孤児、ダル・レル", 3, 3, 3, "", "U", "Dal R'El, Augment Orphan"],
  ["時間の諜報員、ダニエルス", 3, 1, 4, "", "U", "Daniels, Temporal Agent"],
  ["心を開きしダソン", 3, 3, 3, "", "R", "Dathon, His Heart Open"],
  ["緊急用医療ホログラム、ザ・ドクター", 3, 3, 5, "A", "U", "The Doctor, EMH"],
  ["デュラス姉妹", 3, 2, 2, "K", "U", "The Duras Sisters"],
  ["楽観的な少尉、ドヴァナ・テンディ", 2, 4, 3, "", "U", "D'Vana Tendi, Optimistic Ensign"],
  ["戦に飢えしガウロン", 3, 3, 4, "K", "R", "Gowron, Eager for Battle"],
  ["永遠に繋がりし二人、グレイとアディラ", 2, 3, 4, "", "U", "Gray and Adira, Forever Joined"],
  ["壊れたものを修理する、ヘンマー", 2, 3, 2, "", "U", "Hemmer, Fixing What Is Broken"],
  ["煽動家、キラ・ネリス", 4, 3, 3, "t", "R", "Kira Nerys, Firebrand"],
  ["司令官、カーク", 3, 3, 3, "", "U", "Kirk, Commanding Officer"],
  ["口を開く者、ロキュータス", 1, 1, 2, "A", "U", "Locutus, the One Who Speaks"],
  ["陽電子工作員、ローア", 2, 3, 3, "A", "U", "Lore, Positronic Provocateur"],
  ["凶暴な夢想家、ルレル", 1, 4, 3, "K", "U", "L'Rell, Fierce Visionary"],
  ["野心的な訓練生、ノーグ", 2, 2, 2, "m", "R", "Nog, Ambitious Cadet"],
  ["型破りな医師、フロックス", 3, 4, 4, "t", "U", "Phlox, Unorthodox Doctor"],
  ["連邦大使、サレク", 0, 5, 4, "", "R", "Sarek, Federation Ambassador"],
  ["セブン・オブ・ナイン", 2, 4, 4, "A", "U", "Seven of Nine"],
  ["永遠の友人、スポック", 2, 2, 2, "", "U", "Spock, Always Your Friend"],
  ["無所属の考古学者、ヴァッシュ", 2, 4, 3, "", "U", "Vash, Freelance Archaeologist"],
  ["名誉に縛られし戦士、ウォーフ", 1, 1, 2, "K", "U", "Worf, Honor-Bound Warrior"],
  ["実体なき念動主、ゼロ", 2, 2, 3, "lA", "U", "Zero, Incorporeal Sensate"],
  ["結晶構造の実存体", 7, 7, 8, "fA", "M", "Crystalline Entity"],
  ["サイバネティクスの専門家", 2, 1, 2, "A", "C", "Cybernetic Specialist"]
];
const TRK_KWC = { f: 'fly', r: 'reach', s: 'fs', d: 'ds', x: 'dt', t: 'tr', m: 'me', v: 'vg', l: 'll', w: 'df', h: 'hx', i: 'ind', Q: 'flash', H: 'haste', A: 'art', K: 'kl', N: 'alone' };
const TRK_CR = TRK_CR_RAW.map(([ja, p, t, mv, kw, r, en], cid) => {
  const c = { cid, ja, en, p, t, mv, r, fly: false, reach: false };
  for (let i = 0; i < kw.length; i++) { if (kw[i] === 'k') { c.wd = +kw[++i]; continue; } c[TRK_KWC[kw[i]]] = true; }
  return c;
});
// 手札に出るクリーチャー：瞬速か速攻で、5マナ以下
const TRK_HAND = TRK_CR.filter(c => (c.flash || c.haste) && c.mv <= 5);
let SET = 'fdn';               // いまのカードセット（'fdn'＝ファウンデーションズ、'trk'＝スター・トレック）
function useSet(set) { SET = set === 'trk' ? 'trk' : 'fdn'; }
const poolIds = () => SET === 'trk' ? TRK_IDS : CARD_IDS;

// ---------- vanilla solver (v1, used when both hands are empty) ----------
function vCanBlock(blk, att) {
  if (att.fly) return blk.fly || blk.reach;
  return true;
}

// ---------- 戦闘ダメージの共通処理（基本用・インスタント用の両エンジンで使う） ----------
// step: 0 = 先制なしの1回だけ, 1 = 先制ダメージ, 2 = 通常ダメージ（先制の後）
function ccDeals(c, step) { return step === 0 ? true : step === 1 ? (c.fs || c.ds) : (!c.fs || c.ds); }
function ccNeed(b, dmg, dt) { return dt ? 1 : Math.max(1, b.T - dmg); }   // 致死ダメージ（割り振り用。破壊不能・軽減は考慮しない）
// att[i]: {P,T,dmg,dt,tr,ll,ind,prev,fs,ds,alive,blocked}  blk[j]: {P,T,dmg,dt,ll,ind,prev,fs,ds,alive,target}
// 返り値: 攻撃側のダメージ割り振りの選び方ごとの結果
// noP：防御側のプレイヤーへのダメージを軽減する（多数の要求）。軽減したダメージでは絆魂のライフも得ない
function ccCombat(att, blk, noP) {
  let anyFS = false;
  for (const a of att) if (a.alive && (a.fs || a.ds)) anyFS = true;
  for (const b of blk) if (b.alive && (b.fs || b.ds)) anyFS = true;
  let states = [{ aDmg: att.map(a => a.dmg), bDmg: blk.map(b => b.dmg), aDT: att.map(() => false), bDT: blk.map(() => false),
    aAlive: att.map(a => a.alive), bAlive: blk.map(b => b.alive), toPlayer: 0, gain: [0, 0] }];
  for (const step of (anyFS ? [1, 2] : [0])) {
    const next = [];
    for (const st of states) for (const o of ccStep(att, blk, st, step, noP)) { if (step === 2) o.s1 = st; next.push(o); }
    states = next;
  }
  return states;
}
// 先制ダメージ・ステップの後にも状況起因処理がある：そこで防御側のライフが0以下なら、通常ダメージ（防御側の絆魂など）の前に決着。
// 結果 o の、ライフ defLife の防御側に対して実際に起きる戦闘の結果（o 自身か、先制ステップで止まった o.s1）
function ccEffective(o, defLife) {
  return o.s1 && defLife - o.s1.toPlayer + o.s1.gain[1] <= 0 ? o.s1 : o;
}
function ccStep(att, blk, st, step, noP) {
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
    if (!a.blocked) { if (!noP) { toP += a.P; if (a.ll) gainA += a.P; } continue; }
    const L = [];
    for (let j = 0; j < blk.length; j++) if (blk[j].target === i && st.bAlive[j]) L.push(j);
    if (!L.length) { if (a.tr && !noP) { toP += a.P; if (a.ll) gainA += a.P; } continue; }   // ブロッカーが全滅：トランプルなら全部通る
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
      if (o.player && !noP) { tp += o.player; if (a.ll) gA += o.player; }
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
  // どのブロッカーも倒しきれないときも、戦闘後の呪文で削りきれるかが分け方で変わる。どちらの場合も分け方をすべて候補にする
  if ((step === 1 && a.ds) || !feas.length) {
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

function makeVanilla(board, maxPly) {   // engine.js の makeSolver と同じ（打ち切りはモジュールの deadline）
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
  // まず数の差（1つ＝32）、同じならライフ（1点＝1、0〜31点）。大きさは見ない（相討ちは損にしない）。1/1024 単位の端数（engine.js と同じ）
  function endBonus1(st, iWin) {
    let v = 0;
    for (const side of [0, 1]) {
      const cs = sides[side], sg = side === 0 ? 1 : -1;
      for (let i = 0; i < cs.length; i++) if (st.a[side] >> i & 1) v += sg;
    }
    const cl = x => Math.max(0, Math.min(31, x));
    return Math.max(-400, Math.min(400, 32 * v + cl(st.life[0]) - cl(st.life[1]))) / 1024;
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
  function vCanBlockFlat(b, a) { return vCanBlock(b, a); }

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
      if (list.length === 1 && cs[list[0]].alone) continue;   // 単独では攻撃できない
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
    try { return attackSubsets(st).map(a => ({ attackers: a, value: attackValue(st, 0, a) })); }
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
  return { value, top, attackValue, rootOptions, line, setDepth, capped: () => capHit, stats: () => ({ nodes, memo: memo.size, memoX: memoX.size }) };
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

// ---------- creature helpers ----------
// c.k = 盤面上の固定キーワード {fs,ds,dt,tr,me,vg,ll,ind,df,hx,wd,hs}、c.fs/c.ind/c.hex/c.tfly/c.prev = 呪文による一時的な効果
function P(c) { return Math.max(0, c.p + c.ctr + c.tp); }
function T(c) { return c.t + c.ctr + c.tt; }
function flies(c) { return c.fly || c.tfly; }
function isInd(c) { return c.ind || c.k.ind; }
function isHex(c) { return c.hex || c.k.hx; }
function canBlock(b, a) { return flies(a) ? (flies(b) || b.reach) : true; }
// alone＝単独では攻撃できない、art＝アーティファクト、kl＝クリンゴン、mv＝マナ総量、tok＝トークン（スター・トレック用）
const KW_KEYS = ['fs', 'ds', 'dt', 'tr', 'me', 'vg', 'll', 'ind', 'df', 'hx', 'wd', 'hs', 'alone', 'art', 'kl', 'mv', 'tok'];
function kwOf(b) { const k = {}; for (const x of KW_KEYS) if (b[x]) k[x] = b[x]; return k; }
function newCreature(b) {
  return { p: b.p, t: b.t, fly: !!b.fly, reach: !!b.reach, k: kwOf(b), alive: true, inHand: false, sick: false, tap: false,
    ctr: 0, tp: 0, tt: 0, dmg: 0, dtHit: false, fs: false, ind: false, hex: false, prev: false, tfly: false,
    stun: 0, blink: false, tds: false, ttr: false, used: false };
}
let HC = {};   // 手札のクリーチャー: id('C0'...) → {side, slot, p, t, ..., flash, haste, cost}
function cardCost(id) { return HC[id] ? HC[id].cost : CARDS[id].cost; }
function isCreatureCard(id) { return !!HC[id]; }

// クリーチャーの複製（newCreature と同じ項目を直接書き写す。Object.assign より速く、ゴミも出にくい。k は共有して変更しない）
function cloneCr(c) {
  return { p: c.p, t: c.t, fly: c.fly, reach: c.reach, k: c.k, alive: c.alive, inHand: c.inHand, sick: c.sick, tap: c.tap,
    ctr: c.ctr, tp: c.tp, tt: c.tt, dmg: c.dmg, dtHit: c.dtHit, fs: c.fs, ind: c.ind, hex: c.hex, prev: c.prev, tfly: c.tfly,
    stun: c.stun, blink: c.blink, tds: c.tds, ttr: c.ttr, used: c.used };
}
function clone(s) {
  return {
    ply: s.ply, act: s.act, life: s.life.slice(), hand: [s.hand[0].slice(), s.hand[1].slice()], lands: s.lands, mana: s.mana.slice(), phase: s.phase,
    quiet: s.quiet, pp: s.pp, tkey: s.tkey, pl: s.pl, pend: s.pend ? Object.assign({}, s.pend) : null,
    cr: [s.cr[0].map(cloneCr), s.cr[1].map(cloneCr)],
    atk: s.atk, blk: s.blk ? s.blk.slice() : null,
    win: s.win ? { prio: s.win.prio, passes: s.win.passes, stack: s.win.stack.map(cloneSt) } : null,
  };
}

// スタックの呪文（m＝モード、x＝X の値、sac＝生け贄にしたクリーチャー、ctd＝打ち消された）
function cloneSt(x) {
  const y = { c: x.c, by: x.by, tg: x.tg.slice(), kick: x.kick };
  if (x.m !== undefined) y.m = x.m;
  if (x.x) y.x = x.x;
  if (x.sac !== undefined) y.sac = x.sac;
  if (x.ctd) y.ctd = x.ctd;
  return y;
}
// プレイヤーの状態（ターン終了時まで）：s.pl のビット。PL_PREV＝そのプレイヤーへのダメージを軽減、PL_HEX＝そのプレイヤーは呪禁
const PL_PREV = [1, 2], PL_HEX = [4, 8];

function inCombat(s, side, i) {
  if (s.phase !== 'w2' && s.phase !== 'w3' && s.phase !== 'w4') return false;
  if (!s.atk) return false;
  if (side === s.act) return !!(s.atk >> i & 1);
  return s.blk && s.blk[i] >= 0;
}

// ---------- state-based actions ----------
function sba(s, ev) {
  for (let side = 0; side < 2; side++) {
    s.cr[side].forEach((c, i) => {
      if (!c.alive) return;
      const t = T(c);
      if (t <= 0 || ((c.dmg >= t || c.dtHit) && !isInd(c))) { c.alive = false; ev.push({ t: 'die', side, i }); }
    });
  }
}

// ---------- 唱えられる呪文 ----------
// 返り値: [{card, tg, kick, cost}]  tg: [side, idx] または ['P', side]
function castOptions(s, by) {
  const hand = s.hand[by];
  if (!hand.length) return [];
  const res = [];
  const seen = new Set();
  for (const id of hand) {
    if (seen.has(id)) continue; seen.add(id);
    if (isCreatureCard(id)) creatureOptions(s, by, id, res);
    else instantOptions(s, by, id, res);
  }
  return res;
}

function creatureOptions(s, by, id, res) {
  const H = HC[id];
  const stackEmpty = !s.win || s.win.stack.length === 0;
  if (!stackEmpty || H.cost > s.mana[by]) return;
  const ph = s.phase;
  if (H.flash) {
    // 瞬速：相手の攻撃後（ブロックに使う）か、ターン終了時
    if ((ph === 'w2' && by !== s.act) || ph === 'w4') res.push({ card: id, tg: [], cost: H.cost });
  } else {
    // それ以外（速攻など）：自分のメインフェイズ（戦闘前 w1 か 戦闘後 w4）
    if (by === s.act && (ph === 'w1' || ph === 'w4')) res.push({ card: id, tg: [], cost: H.cost });
  }
}

function wardCost(s, by, tg) {
  let w = 0;
  for (const t of tg) if (t[0] !== 'P' && t[0] !== 'S' && t[0] !== by) w += s.cr[t[0]][t[1]].k.wd || 0;
  return w;
}

// 絆魂を持つ攻撃クリーチャーをブロックした自分のクリーチャーに撃てる呪文（取り除くとブロックされたまま戦闘ダメージを与えず、絆魂で回復させない）。
// 除去・バウンス・生け贄の呪文を足したら、ここにも加える
const OWN_KILL = new Set(['STAB', 'JOUST', 'ABRADE', 'BURST', 'DOWNFALL', 'WINGS', 'MOVE', 'REBUKE']);
// 自分のブロッカー c に撃ったとき、取り除けるか（突き通しはライフを得るので、倒せなくても候補にする）
function ownKill(id, c, kick) {
  const ind = isInd(c), t = T(c);
  switch (id) {
    case 'STAB': return t - 2 <= 0 || (!ind && c.dmg >= t - 2);
    case 'JOUST': return true;
    case 'ABRADE': return !ind && c.dmg + 3 >= t;
    case 'BURST': return !ind && c.dmg + (kick ? 4 : 2) >= t;
    case 'WINGS': return !ind && flies(c);
    case 'MOVE': return !ind && P(c) >= 4;
    default: return !ind;   // 破壊
  }
}
const PRE_SPELLS = new Set(['STAB', 'ABRADE', 'DOWNFALL', 'BURST', 'BITE', 'WINGS', 'MOVE', 'REBUKE', 'FLIGHT']);
function instantOptions(s, by, id, out) {
  if (CARDS[id].set === 'trk') { trkOptions(s, by, id, out); return; }
  const C = CARDS[id], M = s.mana[by], opp = 1 - by;
  const stackEmpty = !s.win || s.win.stack.length === 0;
  const ph = s.phase;
  // 戦闘前メインの窓：攻撃する側だけが、ブロッカー候補を減らす除去・ダメージ呪文と、攻撃するクリーチャーへの束の間の飛行を唱えられる
  // （アンタップしたばかりのマナで唱える。ほかの呪文は攻撃宣言の後の窓と同じ結果になるので省く）
  const pre = ph === 'w1' && stackEmpty;
  if (pre && (by !== s.act || !PRE_SPELLS.has(id))) return;
  // タイミングの枝刈り（結果が同じになる重複タイミングを除く）
  const trickTime = !stackEmpty || ph === 'w3' || (id === 'FLIGHT' && ph === 'w2');
  const own = [], foe = [];
  s.cr[by].forEach((c, i) => { if (c.alive) own.push(i); });
  s.cr[opp].forEach((c, i) => {
    if (!c.alive || isHex(c)) return;
    // 戦闘前は、タップ状態のクリーチャーも対象にできる
    if (stackEmpty && ph === 'w2') { if (!(opp === s.act ? (s.atk >> i & 1) : !c.tap)) return; }
    if (stackEmpty && ph === 'w3' && !inCombat(s, opp, i)) return;
    foe.push(i);
  });
  const res = [];
  const add = (tg, base, kick) => { const cost = base + wardCost(s, by, tg); if (cost <= M) res.push({ card: id, tg, kick: !!kick, cost }); };
  // 相手のクリーチャーを強めて、自分の除去の対象にする組み合わせ（巨大化・確実な一撃→次の一手、束の間の飛行→壊れた翼）。
  // 手札にその除去があり、両方を唱えるマナがあるときだけ候補にする
  const comboOn = (killer, ok) => {
    if (!s.hand[by].includes(killer)) return;
    for (const i of foe) {
      const c = s.cr[opp][i];
      if (ok(c) && C.cost + CARDS[killer].cost + 2 * (c.k.wd || 0) <= M) add([[opp, i]], C.cost);
    }
  };
  // 相手の呪文に対応して自分のクリーチャーを弱め、次の一手（パワー4以上が対象）を立ち消えにする
  const shrinkOwn = d => {
    if (stackEmpty) return;
    for (const x of s.win.stack) {
      if (x.by !== opp || x.c !== 'MOVE') continue;
      for (const t of x.tg) {
        if (t[0] !== by) continue;
        const c = s.cr[by][t[1]];
        if (c.alive && P(c) - d < 4 && !(id === 'STAB' && T(c) - 2 <= c.dmg)) add([[by, t[1]]], C.cost);
      }
    }
  };
  if (pre && id === 'FLIGHT') {   // 戦闘前：攻撃できる、飛行を持たない自分のクリーチャーに
    s.cr[by].forEach((c, i) => { if (c.alive && canAttack(c) && !flies(c)) add([[by, i]], C.cost); });
    for (const r of res) out.push(r);
    return;
  }
  if (pre && id === 'BURST') {   // 戦闘前：クリーチャーだけ（プレイヤーへは後の窓と同じ）
    for (const i of foe) { const w = s.cr[opp][i].k.wd || 0; const kick = M >= 5 + w; add([[opp, i]], kick ? 5 : 1, kick); }
    for (const r of res) out.push(r);
    return;
  }
  // ブロック後（ダメージの前）：絆魂を持つ攻撃クリーチャーをブロックした自分のクリーチャーを取り除く
  if (ph === 'w3' && by !== s.act && s.blk && OWN_KILL.has(id)) {
    s.cr[by].forEach((c, i) => {
      const j = s.blk[i];
      if (!c.alive || j === undefined || j < 0) return;
      const a = s.cr[s.act][j];
      if (!a.alive || !a.k.ll) return;
      const kick = id === 'BURST' && M >= 5;
      if (ownKill(id, c, kick)) add([[by, i]], id === 'REBUKE' ? (c.tap ? 2 : 5) : kick ? 5 : C.cost, kick);
    });
  }
  switch (id) {
    case 'GG': case 'SURE': case 'FLIGHT': case 'VEIL':
      if (trickTime) for (const i of own) add([[by, i]], C.cost);
      if (id === 'GG' || id === 'SURE') comboOn('MOVE', c => P(c) < 4 && P(c) + 3 >= 4);
      if (id === 'FLIGHT') comboOn('WINGS', c => !flies(c));
      break;
    case 'DIVINE':
      if (!trickTime) break;
      if (M >= 4 && own.length > 1) add(own.map(i => [by, i]), 4, true);
      else for (const i of own) add([[by, i]], C.cost);
      break;
    case 'DISTRACT':
      if (trickTime) for (const i of foe) add([[opp, i]], C.cost);
      shrinkOwn(1);
      break;
    case 'STAB': case 'ABRADE': case 'DOWNFALL':
      for (const i of foe) add([[opp, i]], C.cost);
      if (id === 'STAB') shrinkOwn(2);
      break;
    case 'JOUST':
      for (const i of foe) if (inCombat(s, opp, i)) add([[opp, i]], C.cost);
      break;
    case 'BURST': {
      for (const i of foe) { const w = s.cr[opp][i].k.wd || 0; const kick = M >= 5 + w; add([[opp, i]], kick ? 5 : 1, kick); }
      const kick = M >= 5, dmg = kick ? 4 : 2;
      if (s.life[opp] <= dmg) add([['P', opp]], kick ? 5 : 1, kick); // プレイヤーへは致死のときだけ
      break;
    }
    case 'BITE':
      for (const a of own) if (P(s.cr[by][a]) > 0) for (const i of foe) add([[by, a], [opp, i]], C.cost);
      break;
    case 'WINGS':
      for (const i of foe) if (flies(s.cr[opp][i])) add([[opp, i]], C.cost);
      break;
    case 'MOVE':
      for (const i of foe) if (P(s.cr[opp][i]) >= 4) add([[opp, i]], C.cost);
      break;
    case 'REBUKE':
      for (const i of foe) add([[opp, i]], s.cr[opp][i].tap ? 2 : 5);
      break;
  }
  for (const r of res) out.push(r);
}

// ---------- スター・トレックのインスタント ----------
// 戦闘前メインの窓（攻撃する側だけ）に唱えられるもの：ブロッカー候補を減らす除去・タップ（スタン）
function trkPreOK(id, m) {
  switch (id) {
    case 'JIM': case 'EJECT': case 'GENESIS': case 'KHAN': case 'GUIDANCE': case 'PLASMA': case 'ENCOUNTER': return true;
    case 'IMPOSSIBLE': case 'PHASERS': return m === 0;
    case 'PERILS': case 'COURAGE': case 'DATHON': case 'CONSIDER': return m === 1;
  }
  return false;
}
const isArt = c => !!c.k.art;
const artMV3 = c => !!c.k.art && !c.k.tok && (c.k.mv || 0) <= 3;
// 打ち消し・そのほかで使う呪文のマナ総量
function spellMV(x) { if (HC[x.c]) return HC[x.c].cost; return x.c === 'KHAN' ? 1 + (x.x || 0) : CARDS[x.c].mv; }
// 攻撃クリーチャーがいる（＝クリーチャーが side を攻撃している）か
function attackedBy(s, side) { return side !== s.act && (s.phase === 'w2' || s.phase === 'w3') && s.cr[s.act].some((c, i) => (s.atk >> i & 1) && c.alive); }
// 2点ダメージ（未知との遭遇）で死ぬクリーチャーがいるか
function dies2(c) { return c.alive && !isInd(c) && (T(c) <= 2 || c.dmg + 2 >= T(c) || c.dtHit); }
function trkOptions(s, by, id, out) {
  const C = CARDS[id], M = s.mana[by], opp = 1 - by, ph = s.phase;
  const stackEmpty = !s.win || s.win.stack.length === 0;
  const pre = ph === 'w1' && stackEmpty;
  if (pre && by !== s.act) return;
  const trickTime = !stackEmpty || ph === 'w3';
  const own = [], foe = [];
  s.cr[by].forEach((c, i) => { if (c.alive) own.push(i); });
  s.cr[opp].forEach((c, i) => {
    if (!c.alive || isHex(c)) return;
    // 戦闘前はタップ状態のクリーチャーも対象にできる（スター・トレック）
    if (stackEmpty && ph === 'w2') { if (!(opp === s.act ? (s.atk >> i & 1) : !c.tap)) return; }
    if (stackEmpty && ph === 'w3' && !inCombat(s, opp, i)) return;
    foe.push(i);
  });
  const attacking = i => opp === s.act && inCombat(s, opp, i);
  const res = [];
  const add = (tg, base, ex) => {
    const cost = base + wardCost(s, by, tg);
    if (cost > M) return;
    const o = Object.assign({ card: id, tg, kick: false, cost }, ex || {});
    if (pre && !trkPreOK(id, o.m)) return;
    res.push(o);
  };
  const oppSpells = () => { const r = []; if (!stackEmpty) s.win.stack.forEach((x, k) => { if (x.by === opp && !x.ctd) r.push(k); }); return r; };
  const stunTargets = () => {   // スタン：戦闘前・攻撃宣言の後（攻撃側はブロッカー候補、防御側は攻撃クリーチャー）・ターン終了時
    if (!stackEmpty || ph === 'w3') return [];
    return foe;
  };
  // ターン終了時：自分のターンなら攻撃してタップしたクリーチャー、相手のターンならスタンで止まっているクリーチャー
  const ownLater = () => { const r = []; if (stackEmpty && ph === 'w4') s.cr[by].forEach((c, i) => { if (c.alive && c.tap && (by === s.act || c.stun)) r.push(i); }); return r; };
  switch (id) {
    case 'GOODDAY': case 'SHIELDS': case 'IDENTITY':
      if (trickTime) for (const i of own) if (id !== 'IDENTITY' || s.cr[by][i].k.kl) add([[by, i]], C.cost);
      break;
    case 'DOCTOR': case 'PRIORITY': {   // 戦闘中か対応で。ターン終了時は、タップ状態の自分のクリーチャーをアンタップ／明滅して次のブロックに使う
      const ts = trickTime ? own : ownLater();
      for (const i of ts) add([[by, i]], C.cost);
      break;
    }
    case 'NEEDS':
      if (trickTime) for (const i of own) add([], C.cost, { sac: i });
      break;
    case 'REDALERT':
      if (trickTime && own.length) add([], attackedBy(s, by) ? 1 : 3);
      break;
    case 'PHASERS':
      for (const i of stunTargets()) add([[opp, i]], C.cost, { m: 0 });
      if (!pre && (ph === 'w2' || ph === 'w3' || !stackEmpty)) for (const i of foe) if (attacking(i)) add([[opp, i]], C.cost, { m: 1 });
      break;
    case 'CONSIDER':
      for (const k of oppSpells()) add([['S', k]], C.cost, { m: 0 });
      for (const i of stunTargets()) add([[opp, i]], C.cost, { m: 1 });
      break;
    case 'BLUFF':   // 手札にほかのクリーチャーでない呪文があるときだけ意味がある
      if (s.hand[by].some(h => h !== 'BLUFF' && !isCreatureCard(h))) for (const k of oppSpells()) if (!isCreatureCard(s.win.stack[k].c)) add([['S', k]], C.cost);
      break;
    case 'ILLOGICAL':
      for (const k of oppSpells()) {
        if (spellMV(s.win.stack[k]) <= 2) add([['S', k]], C.cost);
        else add([['S', k]], C.cost + C.kickCost, { kick: true });
      }
      break;
    case 'GUIDANCE':
      for (const i of foe) add([[opp, i]], attacking(i) ? 3 : 4);
      break;
    case 'EJECT':
      for (const i of foe) {
        add([[opp, i]], C.cost);
        if (T(s.cr[opp][i]) > 2) for (const j of own) add([[opp, i]], C.cost, { kick: true, sac: j });
      }
      break;
    case 'JIM': case 'GENESIS':
      for (const i of foe) add([[opp, i]], C.cost);
      break;
    case 'KHAN':
      for (const i of foe) {
        const c = s.cr[opp][i], w = c.k.wd || 0, maxX = M - 1 - w;
        if (maxX < 1) continue;
        const need = isInd(c) ? Infinity : Math.max(1, Math.ceil((T(c) - c.dmg) / 2));   // 倒せる最小の X
        const xs = need > maxX ? [maxX] : [need, need + 1, need + 2].filter(x => x <= maxX);   // 対応の強化に備えて大きめの X も
        for (const x of xs) add([[opp, i]], 1 + x, { x });
      }
      break;
    case 'PLASMA':
      for (const i of foe) add([[opp, i]], C.cost);
      if (s.life[opp] <= 3 && !(s.pl & (PL_PREV[opp] | PL_HEX[opp]))) add([['P', opp]], C.cost);   // プレイヤーへは致死のときだけ
      break;
    case 'IMPOSSIBLE':
      for (const i of foe) add([[opp, i]], C.cost, { m: 0 });
      if (stackEmpty && s.life[opp] <= 2) add([], C.cost, { m: 1 });   // ライフを失わせるのは、それで勝てるときだけ
      break;
    case 'ENCOUNTER':
      if (stackEmpty && (s.cr[0].some(dies2) || s.cr[1].some(dies2) || s.life[opp] <= 2)) add([], C.cost);
      break;
    case 'PERILS':
      if (trickTime) for (const i of own) add([[by, i]], C.cost, { m: 0 });
      for (const i of foe) if (isArt(s.cr[opp][i])) add([[opp, i]], C.cost, { m: 1 });
      break;
    case 'DATHON':
      if (trickTime) for (const i of own) add([[by, i]], C.cost, { m: 0 });
      if (s.cr[opp].some(c => c.alive && isArt(c) && !c.k.tok)) add([], C.cost, { m: 1 });
      break;
    case 'COURAGE':
      if (trickTime) add([], C.cost, { m: 0 });
      for (const i of foe) if (artMV3(s.cr[opp][i])) add([[opp, i]], C.cost, { m: 1 });
      break;
  }
  for (const r of res) out.push(r);
}

function legalTarget(s, by, id, tg, x) {
  if (tg[0] === 'P') return !(s.pl & PL_HEX[tg[1]]) || tg[1] === by;
  if (tg[0] === 'S') {   // 呪文が対象（打ち消し）
    const y = s.win && s.win.stack[tg[1]];
    if (!y || y.ctd) return false;
    if (id === 'BLUFF') return !isCreatureCard(y.c) && y.by !== by;
    return id !== 'ILLOGICAL' || x.kick || spellMV(y) <= 2;
  }
  const [side, i] = tg, c = s.cr[side][i];
  if (!c.alive) return false;
  if (isHex(c) && side !== by) return false;
  if (id === 'JOUST' && !inCombat(s, side, i)) return false;
  if (id === 'WINGS' && !flies(c)) return false;
  if (id === 'MOVE' && P(c) < 4) return false;
  if (x && CARDS[id].set === 'trk') {
    if (id === 'PHASERS' && x.m === 1 && !(side === s.act && inCombat(s, side, i))) return false;   // 攻撃クリーチャーだけ
    if (id === 'IDENTITY' && !c.k.kl) return false;
    if (id === 'PERILS' && x.m === 1 && !isArt(c)) return false;
    if (id === 'COURAGE' && x.m === 1 && !artMV3(c)) return false;
  }
  return true;
}

function resolveSpell(s, x, ev) {
  const id = x.c, by = x.by;
  if (isCreatureCard(id)) {
    const H = HC[id], c = s.cr[H.side][H.slot];
    c.alive = true; c.inHand = false; c.sick = true; c.tap = false;
    ev.push({ t: 'resolve', by, c: id }); ev.push({ t: 'enter', side: H.side, i: H.slot });
    return;
  }
  const ok = x.tg.map(tg => legalTarget(s, by, id, tg, x));
  if ((x.tg.length && !ok.some(Boolean)) || (id === 'BITE' && !ok[1])) { ev.push({ t: 'fizzle', by, c: id }); return; }
  ev.push({ t: 'resolve', by, c: id });
  const cr = tg => s.cr[tg[0]][tg[1]];
  const tg0 = x.tg[0];
  if (CARDS[id].set === 'trk') { resolveTrk(s, x, ev, cr, tg0); sba(s, ev); return; }
  switch (id) {
    case 'GG': { const c = cr(tg0); c.tp += 3; c.tt += 3; break; }
    case 'STAB': { const c = cr(tg0); c.tp -= 2; c.tt -= 2; break; }
    case 'SURE': { const c = cr(tg0); c.tp += 3; c.fs = true; break; }
    case 'JOUST': { cr(tg0).dmg += 3; s.life[by] += 1; ev.push({ t: 'gain', side: by, n: 1 }); break; }
    case 'ABRADE': { cr(tg0).dmg += 3; break; }
    case 'BURST': {
      const d = x.kick ? 4 : 2;
      if (tg0[0] === 'P') { s.life[tg0[1]] -= d; ev.push({ t: 'face', side: tg0[1], n: d }); }
      else cr(tg0).dmg += d;
      break;
    }
    case 'DIVINE': x.tg.forEach((tg, k) => { if (ok[k]) cr(tg).ind = true; }); break;
    case 'FLIGHT': { const c = cr(tg0); c.ctr += 1; c.tfly = true; c.prev = true; break; }
    case 'DISTRACT': { cr(tg0).tp -= 1; break; }   // 引いたカードはこの問題の中では使えないので数えない
    case 'VEIL': { const c = cr(tg0); c.ctr += 1; c.hex = true; break; }
    case 'BITE': {
      if (!ok[0]) break;
      const src = cr(tg0), tgt = cr(x.tg[1]), n = P(src);
      if (n > 0) {
        tgt.dmg += n;
        if (src.k.dt) tgt.dtHit = true;                                    // 接死
        if (src.k.ll) { s.life[by] += n; ev.push({ t: 'gain', side: by, n }); }   // 絆魂
      }
      break;
    }
    case 'DOWNFALL': case 'WINGS': case 'MOVE': case 'REBUKE': {
      const c = cr(tg0);
      if (!isInd(c)) { c.alive = false; ev.push({ t: 'die', side: tg0[0], i: tg0[1] }); }
      break;
    }
  }
  sba(s, ev);
}

// ダメージ（プレイヤーへは軽減を考える）
function dealTo(s, tg, n, ev) {
  if (tg[0] === 'P') {
    if (s.pl & PL_PREV[tg[1]]) { ev.push({ t: 'prevent', side: tg[1], n }); return; }
    s.life[tg[1]] -= n; ev.push({ t: 'face', side: tg[1], n });
  } else s.cr[tg[0]][tg[1]].dmg += n;
}
function destroy(s, side, i, ev) {
  const c = s.cr[side][i];
  if (c.alive && !isInd(c)) { c.alive = false; ev.push({ t: 'die', side, i }); }
}
// タップしてスタン・カウンターを置く／アンタップする（スタン・カウンターがあれば代わりに1個取り除く）
function stunC(s, side, i, ev) { const c = s.cr[side][i]; c.tap = true; c.stun++; ev.push({ t: 'stun', side, i }); }
function untapC(c) { if (!c.tap) return; if (c.stun > 0) c.stun--; else c.tap = false; }
function resolveTrk(s, x, ev, cr, tg0) {
  const id = x.c, by = x.by, opp = 1 - by;
  switch (id) {
    case 'GOODDAY': { cr(tg0).tp += 2; break; }
    case 'DOCTOR': { const c = cr(tg0); c.ctr += 1; untapC(c); c.tp += 1; c.tt += 1; ev.push({ t: 'ctr', side: tg0[0], i: tg0[1] }); break; }
    case 'SHIELDS': { const c = cr(tg0); c.hex = true; c.ind = true; c.ctr += 1; ev.push({ t: 'ctr', side: tg0[0], i: tg0[1] }); break; }
    case 'NEEDS':
      for (const c of s.cr[by]) if (c.alive) { c.hex = true; c.ind = true; }
      s.pl |= PL_PREV[by] | PL_HEX[by];
      break;
    case 'PHASERS':
      if (x.m === 0) stunC(s, tg0[0], tg0[1], ev); else cr(tg0).dmg += 3;
      break;
    case 'CONSIDER':
      if (x.m === 0) {
        const y = s.win.stack[tg0[1]];
        if (s.mana[y.by] >= 3) s.pend = { t: 'pay', side: y.by, k: tg0[1] };   // 払うかどうかはコントローラーが選ぶ
        else { y.ctd = true; ev.push({ t: 'countered', c: y.c, by: y.by }); }
      } else if (tg0) stunC(s, tg0[0], tg0[1], ev);
      break;
    case 'ILLOGICAL': { const y = s.win.stack[tg0[1]]; y.ctd = true; ev.push({ t: 'countered', c: y.c, by: y.by }); break; }
    case 'BLUFF': { const y = s.win.stack[tg0[1]]; s.pend = { t: 'exile', side: y.by, k: tg0[1], by }; break; }
    case 'GUIDANCE': { const c = cr(tg0); c.alive = false; ev.push({ t: 'die', side: tg0[0], i: tg0[1], lib: true }); break; }
    case 'PRIORITY': { const c = cr(tg0); c.alive = false; c.blink = true; ev.push({ t: 'blink', side: tg0[0], i: tg0[1] }); break; }
    case 'EJECT': { const c = cr(tg0), d = x.kick ? 6 : 2; c.tp -= d; c.tt -= d; break; }
    case 'JIM': destroy(s, tg0[0], tg0[1], ev); break;
    case 'IMPOSSIBLE':
      if (x.m === 0) {
        destroy(s, tg0[0], tg0[1], ev);
        let n = 0;   // そのコントローラーが 1/1 の士官トークンを2体（あらかじめ用意した枠を使う）
        s.cr[tg0[0]].forEach((c, i) => { if (n < 2 && c.k.tok && !c.used) { c.used = true; c.alive = true; c.sick = true; n++; ev.push({ t: 'enter', side: tg0[0], i, tok: true }); } });
      } else {
        for (const sd of [by, opp]) { s.life[sd] -= 2; ev.push({ t: 'lose', side: sd, n: 2 }); }
      }
      break;
    case 'ENCOUNTER':
      for (const side of [0, 1]) for (const c of s.cr[side]) if (c.alive) c.dmg += 2;
      for (const sd of [by, opp]) dealTo(s, ['P', sd], 2, ev);
      break;
    case 'GENESIS': cr(tg0).dmg += 6; break;
    case 'KHAN': cr(tg0).dmg += 2 * (x.x || 0); break;
    case 'PERILS':
      if (x.m === 0) { const c = cr(tg0); c.tp += 3; c.tt += 2; } else destroy(s, tg0[0], tg0[1], ev);
      break;
    case 'PLASMA': dealTo(s, tg0, 3, ev); break;
    case 'REDALERT': for (const c of s.cr[by]) if (c.alive) c.tp += 2; break;
    case 'IDENTITY': { const c = cr(tg0); c.tp += 1; c.tt += 1; c.tds = true; break; }
    case 'DATHON':
      if (x.m === 0) { const c = cr(tg0); c.tp += 3; c.tt += 3; c.ttr = true; }
      else {
        const arts = []; s.cr[opp].forEach((c, i) => { if (c.alive && isArt(c) && !c.k.tok) arts.push(i); });
        if (arts.length === 1) { s.cr[opp][arts[0]].alive = false; ev.push({ t: 'die', side: opp, i: arts[0], sac: true }); }
        else if (arts.length > 1) s.pend = { t: 'sac', side: opp };   // どれを生け贄にするかは相手が選ぶ（次の決定）
      }
      break;
    case 'COURAGE':
      if (x.m === 0) { s.life[by] += 2; ev.push({ t: 'gain', side: by, n: 2 }); }
      else destroy(s, tg0[0], tg0[1], ev);
      break;
  }
}

// ---------- 戦闘ダメージ（共通処理 ccCombat を使う） ----------
function combatDamage(s0) {
  const act = s0.act, def = 1 - act;
  const A = s0.cr[act], D = s0.cr[def];
  const aIdx = [], bIdx = [];
  A.forEach((c, i) => { if (s0.atk >> i & 1) aIdx.push(i); });
  const att = aIdx.map(i => {
    const c = A[i];
    return { P: P(c), T: T(c), dmg: c.dmg, dt: !!c.k.dt, tr: !!c.k.tr || c.ttr, ll: !!c.k.ll, ind: isInd(c), prev: c.prev, fs: c.fs || !!c.k.fs, ds: !!c.k.ds || c.tds,
      alive: c.alive, blocked: s0.blk.some(x => x === i) };
  });
  const blk = [];
  D.forEach((c, j) => {
    if (s0.blk[j] < 0) return;
    bIdx.push(j);
    blk.push({ P: P(c), T: T(c), dmg: c.dmg, dt: !!c.k.dt, ll: !!c.k.ll, ind: isInd(c), prev: c.prev, fs: c.fs || !!c.k.fs, ds: !!c.k.ds || c.tds,
      alive: c.alive, target: aIdx.indexOf(s0.blk[j]) });
  });
  const outs = ccCombat(att, blk, !!(s0.pl & PL_PREV[def]));
  const seen = new Set(), res = [];
  for (const o0 of outs) {
    const o = ccEffective(o0, s0.life[def]);   // 先制ダメージで決着したら通常ダメージは起きない
    const ns = clone(s0), ev = [];
    aIdx.forEach((i, k) => { const c = ns.cr[act][i]; c.dmg = o.aDmg[k]; if (o.aDT[k]) c.dtHit = true; if (c.alive && !o.aAlive[k]) { c.alive = false; ev.push({ t: 'die', side: act, i }); } });
    bIdx.forEach((j, k) => { const c = ns.cr[def][j]; c.dmg = o.bDmg[k]; if (o.bDT[k]) c.dtHit = true; if (c.alive && !o.bAlive[k]) { c.alive = false; ev.push({ t: 'die', side: def, i: j }); } });
    if (o.toPlayer) { ns.life[def] -= o.toPlayer; ev.push({ t: 'face', side: def, n: o.toPlayer, combat: true }); }
    if (o.gain[0]) { ns.life[act] += o.gain[0]; ev.push({ t: 'gain', side: act, n: o.gain[0], ll: true }); }
    if (o.gain[1]) { ns.life[def] += o.gain[1]; ev.push({ t: 'gain', side: def, n: o.gain[1], ll: true }); }
    sba(ns, ev);
    const k = keyOf(ns);
    if (seen.has(k)) continue; seen.add(k);
    res.push({ s: ns, ev });
  }
  return res;
}

// ---------- flow ----------
function endTurn(s, ev) {
  // お互いに2ターン続けて何もしなかった（攻撃も呪文もなし）→ 同じ局面のくり返し（にらみ合い）で決着つかず
  // ただし、自分のクリーチャーがタップ状態のまま（麻痺カウンター・タップの効果で攻撃できなかった）の手番は「何もしなかった」に数えない。
  // 次のアンタップで攻撃できるようになり、局面が変わるので、にらみ合いではない
  if (s.quiet && s.cr[s.act].some(c => c.alive && c.tap)) s.quiet = false;
  if (s.quiet && s.pp) s.loopDraw = true;
  s.pp = s.quiet; s.quiet = true;
  // 終了ステップの開始時：追放していたクリーチャー（プライオリティの試練）が戻る。新しいオブジェクトなので、カウンターもタップもなし
  for (const side of [0, 1]) s.cr[side].forEach((c, i) => {
    if (!c.blink) return;
    c.blink = false;
    if (c.k.tok) return;   // トークンは戻らない
    c.alive = true; c.tap = false; c.sick = true; c.ctr = 0; c.stun = 0;
    ev.push({ t: 'return', side, i });
  });
  for (const side of [0, 1]) for (const c of s.cr[side]) { c.tp = c.tt = c.dmg = 0; c.dtHit = c.fs = c.ind = c.hex = c.prev = c.tfly = c.tds = c.ttr = false; }
  s.pl = 0;
  s.act = 1 - s.act; s.ply++;
  for (const c of s.cr[s.act]) { untapC(c); c.sick = false; }     // アンタップ（スタン・カウンターがあれば代わりに取り除く）・召喚酔いが解ける
  s.mana[s.act] = s.lands[s.act];                                      // 土地もアンタップ
  s.atk = 0; s.blk = null; s.win = null;
  s.phase = 'w1'; // 戦闘前メイン（速攻クリーチャー用）。戦闘前のインスタントは「前のターンの終了時(w4)」に統合
  s.tkey = turnKey(s);
  ev.push({ t: 'turn', act: s.act });
}
// 同じ局面のくり返し：読んでいる手順の中の、各手番の開始局面（キー → その手数）。同じ局面がまた出たら、攻撃や呪文の有無に関係なく
// 決着つかず（同じ局面では同じ判断をする前提なので、ずっとくり返す）。くり返しの間は生死・ライフ・手札も変わらないので、
// 決着つかずの値（盤面の評価）は、くり返さずに読み進めた場合と同じ。読んだ結果はふつうに記録して使い回す。
// repV は手札のない局面だけを基本用エンジンのキーで持つ（基本用エンジンに切り替えた先でのくり返しの判定用）
function turnKey(s) {
  let k = s.act + '|' + s.life[0] + ',' + s.life[1] + '|' + s.hand[0].join('.') + ',' + s.hand[1].join('.') + '|' + s.mana[0] + ',' + s.mana[1] + '|';
  for (const side of [0, 1]) for (const c of s.cr[side]) k += c.alive ? (c.tap ? 'T' : 'U') + (c.sick ? 's' : '') + c.ctr + (c.stun ? 'z' + c.stun : '') + ';' : c.used ? 'X;' : 'x;';
  return k;
}
const repPath = new Map(), repV = new Map();
function vKey(s) { const v = vanillaState(s); return v.a[0] + ',' + v.a[1] + ',' + v.life[0] + ',' + v.life[1] + ',' + v.turn + ',' + v.tapped; }
function repPush(s) {
  if (s.tkey === undefined || repPath.has(s.tkey)) return false;
  repPath.set(s.tkey, s.ply);
  if (handCount(s) === 0) repV.set(vKey(s), s.ply);
  return true;
}
function repPop(s) { repPath.delete(s.tkey); if (handCount(s) === 0) repV.delete(vKey(s)); }
function repClear() { repPath.clear(); repV.clear(); }

function openWindow(s, phase) { s.phase = phase; s.win = { prio: s.act, passes: 0, stack: [] }; }

function nextPhase(s, ev) {
  switch (s.phase) {
    case 'w1': s.win = null; s.phase = 'atk'; break;
    case 'w2': s.win = null; s.phase = 'blk'; break;
    case 'w3': s.win = null; s.phase = 'dmg'; break;
    case 'w4': endTurn(s, ev); break;
  }
}

// 決着した時点の盤面の良さ（同じターンの勝ち・負けを比べる用）：（自分のクリーチャー数 − 相手のクリーチャー数）＋（自分の手札 − 相手の手札）。
// 決着した時点の良さ：まず「クリーチャー＋手札の数の差」、それが同じならライフ（勝ちなら自分の残りライフ、負けなら相手の残りライフの少なさ）。
// クリーチャーの大きさは見ない（相討ちは損にしない）。数の差1つ＝32、ライフ1点＝1（0〜31点）の 1/1024 単位の端数にして評価値に足す
// （|端数| < 0.4 なので、何ターン目の決着かは変わらない。2進の端数なので計算の誤差も出ない）
function endBonus(s, iWin) {
  let v = 0;
  for (const side of [0, 1]) {
    const sg = side === 0 ? 1 : -1;
    for (const c of s.cr[side]) if (c.alive) v += sg;
    v += sg * s.hand[side].length;
  }
  const cl = x => Math.max(0, Math.min(31, x));
  return Math.max(-400, Math.min(400, 32 * v + cl(s.life[0]) - cl(s.life[1]))) / 1024;
}
function terminal(s) {
  if (s.life[0] <= 0 && s.life[1] <= 0) return 0;   // 両方のライフが同時に0以下：引き分け（決着つかず）
  if (s.life[1] <= 0) return WIN - s.ply + endBonus(s, true);
  if (s.life[0] <= 0) return -WIN + s.ply + endBonus(s, false);
  return null;
}

function anyStun(s) { for (const side of [0, 1]) for (const c of s.cr[side]) if (c.alive && c.stun) return true; return false; }
// 単独では攻撃できないクリーチャーが1体だけで攻撃する組み合わせか
function aloneOnly(cs, list) { return list.length === 1 && !!(cs[list[0]].k ? cs[list[0]].k.alone : cs[list[0]].alone); }
function canAttack(c) { return c.alive && !c.tap && !c.k.df && (!c.sick || c.k.hs); }
function handCount(s) { return s.hand[0].length + s.hand[1].length; }

// 決定が必要な局面まで自動で進める
function advance(s, ev, maxPly) {
  for (let guard = 0; guard < 100; guard++) {
    const tv = terminal(s);
    if (tv !== null) { s.val = tv; return s; }
    if (s.loopDraw) { s.val = heuristic(s); s.stalemate = true; return s; }
    if (s.phase === 'w1' && !s.win && s.tkey !== undefined) {   // 手番の開始：同じ局面のくり返しなら決着つかず
      const rp = repPath.get(s.tkey);
      if (rp !== undefined && rp < s.ply) { s.val = heuristic(s); s.stalemate = true; s.rep = true; return s; }
    }
    if (s.ply >= maxPly) { s.val = heuristic(s); s.leaf = true; return s; }
    switch (s.phase) {
      case 'w1': case 'w2': case 'w3': case 'w4': {
        if (!s.win) {
          if (s.phase === 'w1' && vanillaHook && !disableVanilla && s.ply > 0 && (handCount(s) === 0 || s.ply >= trickPly) && !anyStun(s)) {
            let v = vanillaHook(s);
            const hd = s.hand[0].length - s.hand[1].length;
            v += Math.abs(v) < 900 ? 12 * hd : 32 * hd / 1024;   // 決着する場合は、決着時の比べ方（数の差1つ＝32/1024）にそろえる
            s.val = v; s.vanilla = true; s.approx = handCount(s) > 0; return s;
          }
          openWindow(s, s.phase);
        }
        const w = s.win;
        if (s.pend) { s.dec = s.pend.side; return s; }   // 呪文の解決中の選択（生け贄・{3}を払うか・追放するか・ただで唱えるか）
        if (w.passes >= 2) {
          if (w.stack.length === 0) { nextPhase(s, ev); continue; }
          const x = w.stack.pop();
          if (x.ctd) { ev.push({ t: 'gone', by: x.by, c: x.c, ex: x.ctd === 'x' }); w.passes = 0; w.prio = s.act; continue; }   // 打ち消された（追放された）呪文
          resolveSpell(s, x, ev);
          w.passes = 0; w.prio = s.act;
          continue;
        }
        if (castOptions(s, w.prio).length === 0) { w.passes++; w.prio = 1 - w.prio; continue; }
        s.dec = w.prio; return s;
      }
      case 'atk': {
        if (!s.cr[s.act].some(canAttack)) { s.atk = 0; s.phase = 'w4'; s.win = null; continue; }
        s.dec = s.act; return s;
      }
      case 'blk': {
        const def = 1 - s.act;
        const attackersAlive = s.cr[s.act].some((c, i) => (s.atk >> i & 1) && c.alive);
        const blockers = s.cr[def].some(c => c.alive && !c.tap);
        if (!attackersAlive || !blockers) { s.blk = s.cr[def].map(() => -1); s.phase = 'w3'; s.win = null; ev.push({ t: 'blk', pairs: [] }); continue; }
        s.dec = def; return s;
      }
      case 'dmg': {
        s.dec = s.act; return s;
      }
    }
  }
  throw new Error('advance loop');
}

let vanillaHook = null;
let disableVanilla = false;   // テスト用：基本用エンジンへの切り替えを止める
let deadline = 0; const ABORT = { abort: true };
let trickPly = 10; // このターン数以降は手札を無視したバニラ探索で近似（各難易度で maxPly と同じにして、常にインスタントを考慮）
const vanillaCache = new Map();
function vanillaSides(s) {
  return [0, 1].map(side => s.cr[side].map(c => Object.assign({}, c.k, { p: Math.max(0, c.p + c.ctr), t: c.t + c.ctr, fly: c.fly, reach: c.reach })));
}
function vanillaState(s) {
  const mask = side => s.cr[side].reduce((m, c, i) => c.alive ? m | 1 << i : m, 0);
  const def = 1 - s.act;
  const tapped = s.cr[def].reduce((m, c, i) => c.alive && c.tap ? m | 1 << i : m, 0);
  return { a: [mask(0), mask(1)], life: s.life.slice(), turn: s.act, tapped, pp: s.pp };
}
function vanillaValue(s, maxPly) {
  const sides = vanillaSides(s);
  const bk = JSON.stringify(sides) + maxPly;
  let solver = vanillaCache.get(bk);
  if (!solver) { solver = makeVanilla({ me: sides[0], op: sides[1] }, maxPly); vanillaCache.set(bk, solver); if (vanillaCache.size > 2000) vanillaCache.clear(); }
  const r = solver.top(vanillaState(s), s.ply, [...repV]);
  s.vcap = r.capped;
  const v = r.v;
  if (v >= 900) return v + 1;
  if (v <= -900) return v - 1;
  return v;
}

// 決定局面の子：[{ev, s}]
// 次の手の一覧。局面は必要になったときに作る（枝刈りで読まない手のコピー・先送りを省くため）。手の順番は変えない
function childThunks(s, maxPly) {
  const out = [];
  const mk = build => out.push(() => { const [ns, ev] = build(); delete ns.dec; return { ev, s: advance(ns, ev, maxPly) }; });
  if (s.pend) { pendOptions(s, mk); return out; }
  switch (s.phase) {
    case 'w1': case 'w2': case 'w3': case 'w4': {
      const p = s.win.prio;
      mk(() => { const ns = clone(s); ns.win.passes++; ns.win.prio = 1 - p; return [ns, []]; });
      for (const o of castOptions(s, p)) {
        mk(() => {
          const ns = clone(s), ev = [];
          payCast(ns, p, o, ev);
          ns.win.prio = 1 - p; ns.win.passes = 1;
          ev.unshift(castEv(p, o, s.win.stack.length > 0));
          return [ns, ev];
        });
      }
      break;
    }
    case 'atk': {
      const A = s.cr[s.act];
      const avail = []; A.forEach((c, i) => { if (canAttack(c)) avail.push(i); });
      for (let m = 0; m < (1 << avail.length); m++) {
        if (aloneOnly(A, avail.filter((_, j) => m >> j & 1))) continue;   // 単独では攻撃できない
        mk(() => {
          const ns = clone(s); let mask = 0;
          avail.forEach((i, j) => { if (m >> j & 1) { mask |= 1 << i; if (!ns.cr[s.act][i].k.vg) ns.cr[s.act][i].tap = true; } });
          ns.atk = mask; if (mask) ns.quiet = false;
          ns.phase = mask ? 'w2' : 'w4'; ns.win = null;
          return [ns, [{ t: 'atk', side: s.act, mask }]];
        });
      }
      break;
    }
    case 'blk': {
      const def = 1 - s.act, D = s.cr[def], A = s.cr[s.act];
      const bl = []; D.forEach((c, i) => { if (c.alive && !c.tap) bl.push(i); });
      const at = []; A.forEach((c, i) => { if ((s.atk >> i & 1) && c.alive) at.push(i); });
      const asg = D.map(() => -1);
      const menaceOK = () => at.every(a => !A[a].k.me || asg.filter(x => x === a).length !== 1);
      const rec = k => {
        if (k === bl.length) {
          if (!menaceOK()) return;   // 威迫：1体だけではブロックできない
          const blk = asg.slice();
          mk(() => {
            const ns = clone(s); ns.blk = blk; ns.phase = 'w3'; ns.win = null;
            const pairs = []; blk.forEach((a, b) => { if (a >= 0) pairs.push([b, a]); });
            return [ns, [{ t: 'blk', pairs }]];
          });
          return;
        }
        asg[bl[k]] = -1; rec(k + 1);
        for (const a of at) if (canBlock(D[bl[k]], A[a])) { asg[bl[k]] = a; rec(k + 1); }
        asg[bl[k]] = -1;
      };
      rec(0);
      break;
    }
    case 'dmg': {
      for (const o of combatDamage(s)) mk(() => { const ns = o.s; ns.phase = 'w4'; ns.win = null; return [ns, o.ev]; });
      break;
    }
  }
  return out;
}
// 呪文を唱える：手札から出し、マナと追加コスト（生け贄）を払ってスタックに置く
function payCast(ns, p, o, ev) {
  ns.hand[p].splice(ns.hand[p].indexOf(o.card), 1);
  ns.mana[p] -= o.cost;
  const x = { c: o.card, by: p, tg: o.tg, kick: !!o.kick };
  if (o.m !== undefined) x.m = o.m;
  if (o.x) x.x = o.x;
  if (o.sac !== undefined) {
    x.sac = o.sac;
    const c = ns.cr[p][o.sac]; c.alive = false; ev.push({ t: 'die', side: p, i: o.sac, sac: true });
  }
  if (!ns.win) ns.win = { prio: p, passes: 0, stack: [] };
  ns.win.stack.push(x); ns.quiet = false;
}
function castEv(p, o, resp) {
  const e = { t: 'cast', by: p, c: o.card, tg: o.tg, kick: !!o.kick, resp };
  if (o.m !== undefined) e.m = o.m;
  if (o.x) e.x = o.x;
  if (o.sac !== undefined) e.sac = o.sac;
  return e;
}
// 呪文の解決中の選択（s.pend）。t: sac＝生け贄にするアーティファクト（シャカ）、pay＝{3}を払うか（最優先指令だ）、
// exile＝対象の呪文を追放するか（何食わぬはったり）、free＝手札の呪文をただで唱えるか（何食わぬはったり）
function pendOptions(s, mk) {
  const q = s.pend, sd = q.side;
  const done = ns => { ns.pend = null; return ns; };
  switch (q.t) {
    case 'sac':
      s.cr[sd].forEach((c, i) => {
        if (!c.alive || !isArt(c) || c.k.tok) return;
        mk(() => { const ns = done(clone(s)); ns.cr[sd][i].alive = false; return [ns, [{ t: 'die', side: sd, i, sac: true }]]; });
      });
      break;
    case 'pay': {
      const y = s.win.stack[q.k];
      mk(() => { const ns = done(clone(s)); ns.mana[sd] -= 3; return [ns, [{ t: 'pay', side: sd, n: 3, c: y.c }]]; });
      mk(() => { const ns = done(clone(s)); ns.win.stack[q.k].ctd = true; return [ns, [{ t: 'nopay', side: sd, c: y.c }]]; });
      break;
    }
    case 'exile': {
      const y = s.win.stack[q.k];
      mk(() => { const ns = done(clone(s)); ns.win.stack[q.k].ctd = 'x'; return [ns, [{ t: 'exiled', side: sd, c: y.c }]]; });
      mk(() => {
        const ns = done(clone(s));
        if (freeOptions(ns, q.by).length) ns.pend = { t: 'free', side: q.by };
        return [ns, [{ t: 'keep', side: sd, c: y.c }]];
      });
      break;
    }
    case 'free':
      mk(() => [done(clone(s)), []]);   // 唱えない
      for (const o of freeOptions(s, sd)) mk(() => { const ns = done(clone(s)), ev = []; payCast(ns, sd, o, ev); ev.unshift(Object.assign(castEv(sd, o, true), { free: true })); return [ns, ev]; });
      break;
  }
}
// 手札のクリーチャーでない呪文を、マナ・コストを支払わずに唱える候補（護法の追加コストは払う。X は 0 になるので X 呪文は除く）
function freeOptions(s, by) {
  const M = s.mana[by], res = [];
  for (const id of new Set(s.hand[by])) {
    if (isCreatureCard(id) || id === 'KHAN' || id === 'BLUFF') continue;
    const os = []; s.mana[by] = 99; instantOptions(s, by, id, os); s.mana[by] = M;
    for (const o of os) { const w = wardCost(s, by, o.tg); if (w <= M) res.push(Object.assign({}, o, { cost: w })); }
  }
  return res;
}
function children(s, maxPly) { return childThunks(s, maxPly).map(f => f()); }

function heuristic(s) {
  let v = 0;
  for (const side of [0, 1]) {
    const sg = side === 0 ? 1 : -1;
    for (const c of s.cr[side]) if (c.alive) v += sg * ccValue(Object.assign({ fly: c.fly }, c.k), c.p + c.ctr, c.t + c.ctr);
    v += sg * 12 * s.hand[side].length;
  }
  v += 3 * (s.life[0] - s.life[1]);
  return Math.max(-400, Math.min(400, v));
}

function keyOf(s, noPly) { return s.phase + (noPly ? '' : s.ply) + keyRest(s); }
// 局面の記録用の文字列（手数より後ろの部分）
function keyRest(s) {
  let k = (s.quiet ? 'q' : '') + (s.pp ? 'p' : '') + '|' + s.act + '|' + s.life[0] + ',' + s.life[1] + '|' + s.hand[0].join('.') + ',' + s.hand[1].join('.') + '|' + s.mana[0] + ',' + s.mana[1] + '|' + s.atk + '|' + (s.blk ? s.blk.join('.') : '') + '|';
  for (const side of [0, 1]) for (const c of s.cr[side]) {
    k += c.alive ? (c.tap ? 'T' : 'U') + (c.sick ? 's' : '') + c.ctr + ',' + c.tp + ',' + c.tt + ',' + c.dmg + (c.dtHit ? 'd' : '') + (c.fs ? 'f' : '') + (c.ind ? 'i' : '') + (c.hex ? 'h' : '') + (c.prev ? 'p' : '') + (c.tfly ? 'y' : '')
      + (c.stun ? 'z' + c.stun : '') + (c.tds ? 'D' : '') + (c.ttr ? 'R' : '') + ';' : c.blink ? 'b;' : c.used ? 'X;' : 'x;';
  }
  if (s.pl) k += '|P' + s.pl;
  if (s.pend) k += '|Q' + s.pend.t + s.pend.side + (s.pend.k !== undefined ? ',' + s.pend.k : '');
  if (s.win) k += '|' + s.win.prio + s.win.passes + s.win.stack.map(x => x.c + x.by + JSON.stringify(x.tg) + (x.m !== undefined ? 'm' + x.m : '') + (x.x ? 'x' + x.x : '') + (x.kick ? 'k' : '') + (x.ctd ? 'c' + x.ctd : '')).join('/');
  return k;
}

// 記録する値（評価値・上限下限の印・最善手の番号）を数値1つにまとめる（オブジェクトを作らずメモリ掃除を減らす）
const PK_B = 4096, PK_V = 4194304;   // 評価値は 1024 倍した整数で持つ（1/1024 単位の端数があるため）
function packE(v, f, b) {
  const vi = v * 1024;
  return Number.isInteger(vi) && vi > -PK_V && vi < PK_V && b < PK_B ? ((vi + PK_V) * 4 + f) * PK_B + b : { v, f, b };
}
function unpackB(r) { return typeof r === 'number' ? r % PK_B : r.b; }
function unpackF(r) { return typeof r === 'number' ? ((r - r % PK_B) / PK_B) % 4 : r.f; }
function unpackV(r) { if (typeof r !== 'number') return r.v; const t = (r - r % PK_B) / PK_B; return ((t - t % 4) / 4 - PK_V) / 1024; }
function makeSolver(maxPly, tp) {
  trickPly = tp !== undefined ? tp : maxPly;
  vanillaHook = s => vanillaValue(s, maxPly);
  const memos = new Map();
  let memo = new Map();      // 深さの限界（や近似）に依存する値：手数つきのキー
  memos.set(maxPly, memo);
  const memoX = new Map();   // 深さの限界に依存しない値：手数なしのキー、勝敗は相対手数で保存
  let capHit = false;
  let nodes = 0;
  const toRel = (v, p) => v >= 900 ? v + p : v <= -900 ? v - p : v;
  const fromRel = (v, p) => v >= 900 ? v - p : v <= -900 ? v + p : v;
  function search(s, alpha = -Infinity, beta = Infinity) {
    if (s.val !== undefined) {
      if (s.leaf || s.approx || s.vcap) capHit = true;
      return s.val;
    }
    const rest = keyRest(s), kx = s.phase + rest;   // 記録用の文字列は1回だけ作る
    let k, has = false, ev, ef = 0, eb = 0, ecap = false;
    const rx = memoX.get(kx);
    if (rx !== undefined) { has = true; ev = fromRel(unpackV(rx), s.ply); ef = unpackF(rx); eb = unpackB(rx); }
    else {
      k = s.phase + s.ply + rest;
      const rm = memo.get(k);
      if (rm !== undefined) { has = true; ev = unpackV(rm); ef = unpackF(rm); eb = unpackB(rm); ecap = true; }
    }
    if (has) {
      if (ef === 0 || (ef === 1 && ev >= beta) || (ef === 2 && ev <= alpha)) {
        if (ecap) capHit = true;
        return ev;
      }
    }
    nodes++;
    if ((nodes & 2047) === 0 && deadline && Date.now() > deadline) throw ABORT;
    const sCap = capHit;
    capHit = false;
    const maxer = s.dec === 0;
    const reg = repPush(s);   // この手番の開始局面を読み筋に加える（同じ手番の続きの局面ではもう入っている）
    let a = alpha, b = beta, best = maxer ? -Infinity : Infinity, bi = 0, ch;
    try {
      ch = childThunks(s, maxPly);   // 局面は読む直前に作る
      if (has && eb < ch.length) { const t = ch[eb]; ch[eb] = ch[0]; ch[0] = t; }
      for (let j = 0; j < ch.length; j++) {
        const v = search(ch[j]().s, a, b);
        if (maxer ? v > best : v < best) { best = v; bi = j; }
        if (maxer) { if (best > a) a = best; } else { if (best < b) b = best; }
        if (a >= b) break;
      }
    } finally { if (reg) repPop(s); }
    const myCap = capHit;
    capHit = sCap || myCap;
    const f = best <= alpha ? 2 : best >= beta ? 1 : 0;
    let orig = bi;
    if (has && eb < ch.length) { if (bi === 0) orig = eb; else if (bi === eb) orig = 0; }
    if (!myCap) memoX.set(kx, packE(toRel(best, s.ply), f, orig));
    else memo.set(k === undefined ? s.phase + s.ply + rest : k, packE(best, f, orig));
    return best;
  }
  // 読みの深さを変える（深さに依存しない memoX はそのまま使い回す）
  function setDepth(d) {
    maxPly = d; memo = memos.get(d) || new Map(); memos.set(d, memo);
    capHit = false;
    if (tp === undefined) trickPly = d;
    vanillaHook = s => vanillaValue(s, maxPly);
  }
  // 読み筋（解説用）。時間がかかりすぎたら打ち切って 'cut' を付ける
  function line(s, limit = 400, budgetMs = 2000) {
    const saved = deadline;
    deadline = Date.now() + budgetMs;
    const evs = [];
    try { lineInner(s, limit, evs); }
    catch (e) { if (e !== ABORT) throw e; evs.push({ t: 'cut' }); capHit = false; }
    finally { deadline = saved; }
    return evs;
  }
  // 最善手（同点なら最初に見つけたもの）でそのターンの終わりまで進めたときの盤面の点数（読み筋の同点の選び分け用）
  function settle(st) {
    let cur = st;
    for (let n = 0; n < 80 && cur.val === undefined && !cur.vanilla && cur.ply === st.ply; n++) {
      const ch = children(cur, maxPly), maxer = cur.dec === 0;
      let b = maxer ? -Infinity : Infinity, pk = ch[0];
      for (const c of ch) { const v = search(c.s); if (maxer ? v > b : v < b) { b = v; pk = c; } }
      cur = pk.s;
    }
    return cur.val !== undefined && Math.abs(cur.val) >= 900 ? cur.val : heuristic(cur);
  }
  // 読み筋で、手番の人が選ぶ手（最善。同じ結果なら、そのターンの終わりの盤面の点数が手番の人にとって良いほう）
  function choose(cur) {
    const ch = children(cur, maxPly);
    const maxer = cur.dec === 0;
    const vals = ch.map(c => search(c.s));
    const best = maxer ? Math.max(...vals) : Math.min(...vals);
    const ties = ch.filter((c, j) => vals[j] === best);
    let pick = ties[0];
    if (ties.length > 1) {
      let bs = maxer ? -Infinity : Infinity;
      for (const c of ties) { const v = settle(c.s); if (maxer ? v > bs : v < bs) { bs = v; pick = c; } }
    }
    return pick;
  }
  function lineInner(s, limit, evs) {
    let cur = s;
    for (let n = 0; n < limit; n++) {
      if (cur.vanilla) { if (cur.approx) evs.push({ t: 'approx' }); evs.push(...vanillaLine(cur, maxPly)); break; }
      if (cur.val !== undefined) { evs.push(cur.rep ? { t: 'loop', rep: true, val: cur.val } : { t: cur.leaf ? 'horizon' : cur.stalemate ? 'loop' : 'end', val: cur.val }); break; }
      repPush(cur);   // 読み筋の手番の開始局面（くり返しの判定用）
      const pick = choose(cur);
      evs.push(...pick.ev);
      cur = pick.s;
    }
    return evs;
  }
  return { search, line, choose, setDepth, capped: () => capHit, resetCap: () => { capHit = false; }, markCap: () => { capHit = true; }, depth: () => maxPly, children: s => children(s, maxPly), stats: () => ({ nodes, memo: memo.size, memoX: memoX.size }) };
}

// 基本用エンジンで続きの展開を作り、イベント形式に変換
function vanillaLine(s, maxPly) {
  const sides = vanillaSides(s);
  const solver = makeVanilla({ me: sides[0], op: sides[1] }, maxPly);
  const steps = solver.line(vanillaState(s), s.ply, null, 40, 2000, [...repV]);
  return v1StepsToEvents(steps, true);
}
function v1StepsToEvents(steps, firstHasNoTurn) {
  const evs = [];
  let first = true;
  for (const x of steps) {
    if (!first || !firstHasNoTurn) { if (!first) evs.push({ t: 'turn', act: x.side }); }
    first = false;
    if (x.rep) { evs.push({ t: 'loop', rep: true }); return evs; }   // 同じ局面のくり返し
    const mask = x.attackers.reduce((m, i) => m | 1 << i, 0);
    evs.push({ t: 'atk', side: x.side, mask });
    if (mask) {
      evs.push({ t: 'blk', pairs: x.blocks.map(([b, a]) => [b, a]) });
      for (let i = 0; i < 8; i++) if (x.deadAtt >> i & 1) evs.push({ t: 'die', side: x.side, i });
      for (let i = 0; i < 8; i++) if (x.deadDef >> i & 1) evs.push({ t: 'die', side: 1 - x.side, i });
      if (x.dmg) evs.push({ t: 'face', side: 1 - x.side, n: x.dmg, combat: true });
      if (x.gainAbs) for (const sd of [0, 1]) if (x.gainAbs[sd]) evs.push({ t: 'gain', side: sd, n: x.gainAbs[sd], ll: true });
    }
    if (x.life[0] <= 0 || x.life[1] <= 0) { evs.push({ t: 'end' }); return evs; }
    if (x.loop) { evs.push({ t: 'loop' }); return evs; }
    if (x.cut) { evs.push({ t: 'cut' }); return evs; }
  }
  evs.push({ t: 'horizon' });
  return evs;
}

// hc: 手札クリーチャーの定義 [{side, p, t, (キーワード), flash, haste, cost}] → id 'C0','C1'...
function setHandCreatures(board, hc) {
  HC = {};
  const n = [board.me.length, board.op.length];
  (hc || []).forEach((d, i) => { HC['C' + i] = Object.assign({}, d, { slot: n[d.side]++ }); });
}
function initialState(board, life, hand, lands, tappedOp) {
  const s = {
    ply: 0, act: 0, life: life.slice(), hand: [hand[0].slice(), hand[1].slice()], lands: lands.slice(), mana: lands.slice(), phase: 'atk',
    quiet: true, pp: false,   // quiet: このターンまだ誰も攻撃も呪文もしていない / pp: 前のターンがそうだった
    cr: [board.me.map(newCreature), board.op.map(newCreature)], atk: 0, blk: null, win: null, pl: 0, pend: null,
  };
  for (const id of Object.keys(HC)) {
    const H = HC[id], c = newCreature(Object.assign({}, H, { hs: H.haste }));
    c.alive = false; c.inHand = true;
    s.cr[H.side][H.slot] = c;
  }
  // 不可能な選択のトークン（1/1）の枠：相手の手札にあれば2体ぶん（手札のクリーチャーの後ろ）
  for (const side of [0, 1]) {
    const n = hand[1 - side].filter(id => id === 'IMPOSSIBLE').length * 2;
    for (let k = 0; k < n; k++) { const c = newCreature({ p: 1, t: 1, tok: true }); c.alive = false; s.cr[side].push(c); }
  }
  s.cr[1].forEach((c, i) => { if (tappedOp >> i & 1) c.tap = true; });
  return s;
}

// ルート：自分のターンの攻撃宣言（速攻クリーチャーを戦闘前に唱えるかどうかも含む）
// budgetMs を指定すると、maxPly まで時間の許すかぎり深く読み直す（最初の深さ BASE_PLY は必ず読み切る）
const BASE_PLY = 10, DEPTHS2 = [10, 20, 30, 40, 60];
// 問題の最初の局面（戦闘開始時）で唱えられる呪文ごとに、唱えた直後（相手が対応できる）の局面を作る
function preCastStates(s0) {
  const sw = clone(s0); sw.phase = 'w1'; sw.win = { prio: 0, passes: 0, stack: [] };
  const po = []; for (const id of new Set(sw.hand[0])) if (!isCreatureCard(id)) instantOptions(sw, 0, id, po);
  return po.map(o => {
    const s2 = clone(sw), ev = [];
    payCast(s2, 0, o, ev); s2.win.prio = 1; s2.win.passes = 1;
    const pre = { card: o.card, tg: o.tg, kick: !!o.kick };
    if (o.m !== undefined) pre.m = o.m;
    if (o.x) pre.x = o.x;
    if (o.sac !== undefined) pre.sac = o.sac;
    ev.unshift(castEv(0, o, false));
    return { pre, s: s2, ev };
  });
}
const samePre = (a, b) => a && b && a.card === b.card && JSON.stringify(a.tg) === JSON.stringify(b.tg) && !!a.kick === !!b.kick
  && a.m === b.m && (a.x || 0) === (b.x || 0) && a.sac === b.sac;
// 2段階の2段目：戦闘開始時に pre を唱えた後、相手の最善の対応を追って、自分の攻撃宣言の直前まで進める。
// その局面での攻撃の候補と評価を返す（自分の追加の対応はしない＝パスして進める）
function afterPre(board, life, hand, lands, tappedOp, hc, pre, maxPly) {
  setHandCreatures(board, hc);
  const solver = makeSolver(maxPly); solver.setDepth(maxPly);
  const s0 = initialState(board, life, hand, lands, tappedOp);
  s0.tkey = turnKey(s0);   // 1段目（rootOptions）と同じく、最初の局面に戻るのもくり返し
  const pv = preCastStates(s0).find(x => samePre(x.pre, pre));
  if (!pv) return null;
  repClear(); repPush(s0);
  try { return afterPreIn(board, hc, solver, pv, maxPly, s0); } finally { repClear(); }
}
function afterPreIn(board, hc, solver, pv, maxPly, s0) {
  const ev = pv.ev.slice();
  let cur = advance(clone(pv.s), ev, maxPly);
  for (let n = 0; n < 60 && cur.val === undefined && !(cur.phase === 'atk' && cur.ply === 0); n++) {
    const ch = solver.choose(cur);   // お互い最善の対応（1段目の値と同じ読み）
    ev.push(...ch.ev); cur = ch.s;
  }
  const snap = {
    life: cur.life.slice(), mana: cur.mana.slice(), hand: [cur.hand[0].slice(), cur.hand[1].slice()],
    cr: cur.cr.map(side => side.map(c => ({ alive: c.alive, fs: c.fs, hex: c.hex, tp: c.tp, tt: c.tt, ctr: c.ctr, tap: c.tap, tfly: c.tfly, ind: c.ind, prev: c.prev, dmg: c.dmg,
      stun: c.stun, tds: c.tds, ttr: c.ttr, tok: !!c.k.tok, blink: c.blink }))),
  };
  let opts;
  const sv = st => { solver.resetCap(); const v = solver.search(st); return [v, solver.capped()]; };
  const kids = cur.val === undefined && cur.phase === 'atk' ? solver.children(cur) : [];
  if (!kids.length) { const [v, c] = sv(cur); opts = [{ attackers: [], value: v, capped: c, _ch: { ev: [], s: cur } }]; }
  else opts = kids.map(ch => {
    const attackers = []; for (let i = 0; i < 8; i++) if (ch.ev[0].mask >> i & 1) attackers.push(i);
    const [v, c] = sv(ch.s);
    return { attackers, value: v, capped: c, _ch: ch };
  });
  const lineOf = key => {
    const o = opts.find(x => x.attackers.join() === key); if (!o) return null;
    setHandCreatures(board, hc); solver.setDepth(maxPly);
    repClear(); repPush(s0);
    try { return ev.concat(o._ch.ev, solver.line(o._ch.s)); } finally { repClear(); }
  };
  const out = opts.map(o => ({ attackers: o.attackers, value: o.value, c: classify(o.value), capped: o.capped }));
  return { ev, snap, opts: out, lineOf };
}
function rootOptions(board, life, hand, lands, tappedOp, maxPly, tp, hc, budgetMs = 0, lazy = false) {
  setHandCreatures(board, hc);
  const depths = budgetMs ? DEPTHS2.filter(d => d < maxPly).concat([maxPly]) : [maxPly];
  const solver = makeSolver(depths[0], tp);
  const s0 = initialState(board, life, hand, lands, tappedOp);
  s0.tkey = turnKey(s0);   // 最初の局面に戻るのもくり返し（最初の「攻撃しない」も同じ判断として数える）
  const variants = [{ cast: null, s: s0, pre: [] }];
  for (const id of new Set(s0.hand[0])) {
    const H = HC[id];
    if (!H || H.flash || H.cost > s0.mana[0]) continue;
    const s1 = clone(s0);
    s1.hand[0].splice(s1.hand[0].indexOf(id), 1);
    s1.mana[0] -= H.cost; s1.quiet = false;
    const c = s1.cr[0][H.slot]; c.alive = true; c.inHand = false; c.sick = true;
    variants.push({ cast: id, s: s1, pre: [{ t: 'cast', by: 0, c: id, tg: [] }, { t: 'resolve', by: 0, c: id }, { t: 'enter', side: 0, i: H.slot }] });
  }
  // 戦闘開始時（攻撃宣言の前）に唱える呪文：唱えた後、相手の対応を見てから攻撃を選ぶ（2段階）。値は、その後の攻撃をAIが最善に選んだ
  const preVariants = preCastStates(s0);
  // 1つの手の値と、それが読みの深さの限界に当たったか（全体の印 capped() は今までどおり残す）
  const sv = st => { const sc = solver.capped(); solver.resetCap(); const v = solver.search(st), c = solver.capped(); if (sc || c) solver.markCap(); return [v, c]; };
  const evalAll = d => { repClear(); repPush(s0); try { return evalAllIn(d); } finally { repClear(); } };
  const evalAllIn = d => {
    const opts = [];
    for (const pv of preVariants) {
      const pre = pv.ev.slice(); const st = advance(clone(pv.s), pre, d);
      const [v, c] = sv(st);
      opts.push({ cast: null, pre: pv.pre, attackers: null, value: v, capped: c, _ch: { ev: pre, s: st }, _pre: [] });
    }
    for (const vt of variants) {
      const pre = [];
      const st = advance(clone(vt.s), pre, d);
      if (st.val !== undefined || st.phase !== 'atk' || st.act !== 0 || st.ply !== 0) {
        // 攻撃できるクリーチャーがいない：選択肢は「攻撃しない」だけ
        const [v, c] = sv(st);
        opts.push({ cast: vt.cast, attackers: [], value: v, capped: c, _ch: { ev: [{ t: 'atk', side: 0, mask: 0 }].concat(pre), s: st }, _pre: vt.pre });
        continue;
      }
      for (const ch of solver.children(st)) {
        const mask = ch.ev[0].mask;
        const attackers = []; for (let i = 0; i < 8; i++) if (mask >> i & 1) attackers.push(i);
        const [v, c] = sv(ch.s);
        opts.push({ cast: vt.cast, attackers, value: v, capped: c, _ch: ch, _pre: vt.pre });
      }
    }
    return opts;
  };
  const outer = deadline;
  let res = null, t0 = 0;
  for (const d of depths) {
    solver.setDepth(d); solver.resetCap();
    // 持ち時間は、最初の深さを読み切った後から数える（最初の深さに時間がかかる盤面でも、深く読み直す時間を残す）
    if (res) deadline = outer ? Math.min(outer, t0 + budgetMs) : t0 + budgetMs;
    try { res = { opts: evalAll(d), depth: d }; if (!t0) t0 = Date.now(); }
    catch (e) { if (e !== ABORT || !res) throw e; break; }
    finally { deadline = outer; }
    if (!solver.capped()) break;   // 深さの限界に一度も当たらずに読み切れた
  }
  solver.setDepth(res.depth);
  const opts = res.opts;
  // 読み筋（解説）。lazy のときは後から lineOf(optKey) で作る（生成を速くするため）
  const src = new Map(opts.map(o => [optKey(o), { pre: o._pre, ch: o._ch }]));
  for (const o of opts) { delete o._ch; delete o._pre; }
  const lineOf = key => {
    const x = src.get(key);
    setHandCreatures(board, hc); solver.setDepth(res.depth);   // 別の問題を解いた後でも、この問題の設定に戻す
    repClear(); repPush(s0);
    try { return x.pre.concat(x.ch.ev, solver.line(x.ch.s)); } finally { repClear(); }
  };
  if (!lazy) for (const o of opts) o.line = lineOf(optKey(o));
  return { opts, solver, maxPly: res.depth, lineOf };
}


// ---------- classification & generation ----------
function classify(v) {
  v = Math.round(v);   // 端数（決着した時点の盤面の良さ）を除く
  if (v >= 900) { const p = WIN - v; return p % 2 === 0 ? { cls: 'win', n: p / 2 + 1, mine: true } : { cls: 'win', n: (p + 1) / 2, mine: false }; }
  if (v <= -900) { const p = v + WIN; return p % 2 === 1 ? { cls: 'loss', n: (p + 1) / 2, mine: false } : { cls: 'loss', n: p / 2 + 1, mine: true }; }
  return { cls: 'open', n: 0 };
}
// このターン（自分の1ターン目）に勝つ
const winNow = c => !!c && c.cls === 'win' && c.n === 1 && c.mine !== false;
function gradeOptions(opts) {
  const best = Math.max(...opts.map(o => o.value));
  const bc = classify(best);
  const lethal = winNow(bc);   // このターンに勝てるのに、勝ちを先に延ばす手は ×（相手に手番を渡す理由がない）
  for (const o of opts) {
    const c = classify(o.value); o.c = c;
    if (bc.cls === 'win') o.grade = o.value === best ? 'best' : c.cls === 'win' && (!lethal || winNow(c)) ? 'slow' : c.cls === 'open' && !lethal ? 'open' : 'loss';
    else if (bc.cls === 'open') o.grade = c.cls === 'open' ? (best - o.value <= 30 ? 'best' : 'open') : 'loss';
    else o.grade = o.value === best ? 'best' : 'loss';
  }
  return bc;
}

const LEVELS = {
  easy:   { me: [1, 2], op: [1, 2], life: [2, 7],  flyP: 0.2, tapP: 0.15, handP: [0.5, 0.8], creatureP: [0.2, 0.25], kwP: 0.25, kwMax: 1, maxPly: 60, trickPly: 60 },
  normal: { me: [2, 3], op: [1, 2], life: [2, 9],  flyP: 0.2, tapP: 0.2,  handP: [0.7, 0.8], creatureP: [0.3, 0.3],  kwP: 0.4,  kwMax: 2, maxPly: 60, trickPly: 60, swap: true },
  hard:   { me: [2, 3], op: [2, 3], life: [3, 10], flyP: 0.2, tapP: 0.25, handP: [0.8, 0.8], creatureP: [0.35, 0.3], kwP: 0.5,  kwMax: 2, maxPly: 60, trickPly: 60, maxTotal: 5 },
};
function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function randCreature(flyP, kwP = 0, kwMax = 0) {
  const p = rint(1, 5);
  const t = Math.max(1, Math.min(6, p + rint(-2, 2)));
  const fly = Math.random() < flyP;
  return addKeywords({ p, t, fly, reach: !fly && Math.random() < 0.1 }, kwP, kwMax, KW_POOL_SPELL);
}
// 手札のクリーチャー（速攻か瞬速）。コストはP/Tとキーワードから決める
const HAND_KW = [['fly', 3], ['fs', 2], ['dt', 2], ['tr', 2], ['me', 1], ['vg', 1], ['ll', 2], ['hx', 1]];
function randHandCreature(side) {
  const p = rint(1, 4), t = rint(1, 4);
  const c = { side, p, t, flash: Math.random() < 0.5 };
  c.haste = !c.flash;
  let nk = 0;
  if (Math.random() < 0.4) { const k = pickWeighted(HAND_KW); c[k] = true; nk = 1; }
  c.cost = Math.max(1, Math.min(5, Math.ceil((p + t) / 2) + nk));
  return c;
}
// 先打ちのモード・X・生け贄・キッカー（スター・トレック）も区別する（ファウンデーションズの問題では付かない）
const preSuf = pr => (pr.m !== undefined ? 'm' + pr.m : '') + (pr.x ? 'x' + pr.x : '') + (pr.sac !== undefined ? 's' + pr.sac : '') + (pr.kick && CARDS[pr.card] && CARDS[pr.card].set === 'trk' ? 'k' : '');
// ---------- スター・トレックの盤面・手札 ----------
// 出やすさ：1パックに入る1枚あたりの期待枚数の比（Forge のブースター構成から）。
// コモン 約7.8枚/81種、アンコモン 約3.9枚/110種、レア 約1.1枚/80種、神話レア 約0.16枚/25種 → 1種あたり 15 : 5.5 : 2.2 : 1
const TRK_W = { C: 15, U: 5.5, R: 2.2, M: 1 };
function pickTrk(list, w = c => TRK_W[c.r]) {
  const tot = list.reduce((t, c) => t + w(c), 0);
  let r = Math.random() * tot;
  for (const c of list) if ((r -= w(c)) < 0) return c;
  return list[list.length - 1];
}
// インスタントもレアリティの比で選ぶ
const pickId = ids => SET === 'trk' ? pickTrk(ids, id => TRK_W[CARDS[id].r]) : ids[rint(0, ids.length - 1)];
// 盤面のクリーチャー（エンジンが使う能力値とキーワード＋表示用の cid）
function trkBoardCr(c) {
  const o = { cid: c.cid, p: c.p, t: c.t, fly: !!c.fly, reach: !!c.reach };
  for (const k of ['fs', 'ds', 'dt', 'tr', 'me', 'vg', 'll', 'ind', 'df', 'hx', 'wd', 'alone', 'art', 'kl', 'mv']) if (c[k]) o[k] = c[k];
  return o;
}
function trkHandCr(side) {
  const c = pickTrk(TRK_HAND);
  return Object.assign(trkBoardCr(c), { side, flash: !!c.flash, haste: !c.flash, cost: c.mv });
}
const optKey = o => (o.cast || '') + ':' + (o.pre ? 'pre:' + o.pre.card + JSON.stringify(o.pre.tg) + preSuf(o.pre) : o.attackers.join());
function instCost(id) { return CARDS[id].cost; }

// ---------- 解く（フィルタなし。問題IDからの復元にも使う） ----------
// spec: { level, board, life, tapped, hand:[[ids],[ids]], lands, hc:[手札クリーチャー定義], scen? }
const SOLVE_BUDGET = 8000;
// 手札なしの基本エンジンで、時間の許すかぎり深く読む
function vanillaDeep(board, st, maxPly, budgetMs) {
  const depths = DEPTHS2.filter(d => d < maxPly).concat([maxPly]);
  const vs = makeVanilla(board, depths[0]);
  const outer = deadline, t0 = Date.now();
  let opts = null;
  for (const d of depths) {
    vs.setDepth(d);
    if (opts) deadline = outer ? Math.min(outer, t0 + budgetMs) : t0 + budgetMs;
    try { opts = vs.rootOptions(st); }
    catch (e) { if (e !== ABORT || !opts) throw e; break; }
    finally { deadline = outer; }
    if (!vs.capped()) break;
  }
  return opts;
}
function solveFdn(spec, tp, lazy = false) {
  useSet(spec.set);
  vanillaCache.clear();
  const L = LEVELS[spec.level];
  const { board, life, hand, lands, tapped } = spec;
  const hc = spec.hc || [];
  const nm = board.me.length, no = board.op.length;
  const st = { a: [(1 << nm) - 1, (1 << no) - 1], life: life.slice(), turn: 0, tapped };
  const naive = vanillaDeep(board, st, tp ? BASE_PLY : L.maxPly, 3000);   // 手札がなかったときの答え（比較用）
  const nbest = Math.max(...naive.map(o => o.value));
  const naiveBest = naive.filter(o => o.value === nbest).map(o => o.attackers);
  // tp あり：手札を tp ターンだけ考える速い近似（生成時のふるい）。なし：最大 L.maxPly まで時間の許すかぎり深く
  const r = tp ? rootOptions(board, life, hand, lands, tapped, BASE_PLY, tp, hc, 0, true)
               : rootOptions(board, life, hand, lands, tapped, L.maxPly, undefined, hc, SOLVE_BUDGET, lazy);
  const opts = r.opts;
  const bc = gradeOptions(opts);
  const p = {
    mode: SET === 'trk' ? 'trk' : 'fdn', set: SET, level: spec.level, board, life, hand, lands, tapped, hc, maxPly: r.maxPly, best: bc, naiveBest,
    opts: opts.map(o => ({ cast: o.cast, pre: o.pre, attackers: o.attackers, value: o.value, grade: o.grade, c: o.c, line: o.line, capped: o.capped })),
  };
  if (lazy) p.lineFn = r.lineOf;   // 読み筋を後から作る関数（ワーカー内だけで使う）
  return p;
}

// 先打ちの後、候補ごとの攻撃（キー）を決める：相手の対応が同じ候補どうしは区別できないので、その中で勝率が最大の攻撃
function pickAfterPre(rs) {
  const sig = rs.map(r => JSON.stringify(r.ev));
  const pick = rs.map((r, si) => {
    const grp = rs.map((_, j) => j).filter(j => sig[j] === sig[si]);
    let best = null, bs = -Infinity, bv = -Infinity;
    for (const o of rs[grp[0]].opts) {
      const k = o.attackers.join();
      const os = grp.map(j => rs[j].opts.find(x => x.attackers.join() === k));
      const sc = os.reduce((t, x) => t + scoreOf(x.c), 0), v = os.reduce((t, x) => t + x.value, 0);
      if (sc > bs || (sc === bs && v > bv)) { best = k; bs = sc; bv = v; }
    }
    return best;
  });
  // 相手の対応によって最善の攻撃が変わるか：どの対応でも勝率が最大になる攻撃が1つもなければ「変わる」
  const groups = [...new Set(sig)].map(g => sig.map((x, j) => x === g ? j : -1).filter(j => j >= 0));
  const bestKeys = groups.map(grp => {
    const sc = rs[grp[0]].opts.map(o => { const k = o.attackers.join(); return [k, grp.reduce((t, j) => t + scoreOf(rs[j].opts.find(x => x.attackers.join() === k).c), 0)]; });
    const m = Math.max(...sc.map(x => x[1]));
    return new Set(sc.filter(x => x[1] === m).map(x => x[0]));
  });
  const varies = !bestKeys[0] ? false : [...bestKeys[0]].every(k => bestKeys.some(b => !b.has(k)));
  return { pick, varies };
}
function solveRead(spec, tp, lazy = false) {
  useSet(spec.set);
  vanillaCache.clear();
  const L = READ_LEVELS[spec.level];
  const { board, life, hand, lands, tapped, scen } = spec;
  const hc = spec.hc || [];
  const probs = scen.map(() => 100 / scen.length); // 候補は均等確率
  let depth = Infinity;
  const lineOfs = [];
  const per = scen.map(h => {
    const r = tp ? rootOptions(board, life, [hand[0], h ? [h] : []], lands, tapped, BASE_PLY, tp, hc, 0, true)
                 : rootOptions(board, life, [hand[0], h ? [h] : []], lands, tapped, L.maxPly, undefined, hc, Math.round(SOLVE_BUDGET / scen.length), lazy);
    depth = Math.min(depth, r.maxPly); lineOfs.push(r.lineOf);
    gradeOptions(r.opts);
    return r.opts;
  });
  const keys = per[0].map(optKey);
  const options = keys.map(k => {
    const cells = per.map(opts => { const o = opts.find(x => optKey(x) === k); return { c: o.c, score: scoreOf(o.c), line: o.line, capped: o.capped }; });
    const ev = cells.reduce((s, c, i) => s + c.score * probs[i] / 100, 0);
    const o0 = per[0].find(o => optKey(o) === k);
    return { cast: o0.cast, pre: o0.pre, attackers: o0.attackers, cells, ev: Math.round(ev * 1000) / 1000 };
  });
  // 先打ち：相手の対応を見た後の攻撃は、同じ対応になる候補の中で勝率が最大の手を選ぶ（相手の手札そのものは分からない）
  const preRs = new Map();
  if (!tp) for (const o of options) if (o.pre) {
    const rs = scen.map(h => afterPre(board, life, [hand[0], h ? [h] : []], lands, tapped, hc, o.pre, depth));
    const { pick, varies } = pickAfterPre(rs);
    o.varies = varies;
    o.cells = rs.map((r, si) => { const a = r.opts.find(x => x.attackers.join() === pick[si]); return { c: a.c, score: scoreOf(a.c), capped: a.capped }; });
    o.ev = Math.round(o.cells.reduce((t, c, i) => t + c.score * probs[i] / 100, 0) * 1000) / 1000;
    preRs.set(optKey(o), { rs, pick });
  }
  const maxEv = gradeRead(options);
  const p = { mode: SET === 'trk' ? 'trkr' : 'read', set: SET, level: spec.level, board, life, tapped, hand: [hand[0], []], lands, hc, scen, probs, maxPly: depth, maxEv, opts: options };
  if (lazy) p.lineFn = (key, si) => preRs.has(key) ? preRs.get(key).rs[si].lineOf(preRs.get(key).pick[si]) : lineOfs[si](key);
  else for (const o of options) if (o.pre) { const x = preRs.get(optKey(o)); if (x) o.cells.forEach((c, si) => { c.line = x.rs[si].lineOf(x.pick[si]); }); }
  return p;
}

function randBoard(L) {
  let nm = rint(L.me[0], L.me[1]), no = rint(L.op[0], L.op[1]);
  if (L.swap && Math.random() < 0.5) [nm, no] = [no, nm];
  if (L.maxTotal && nm + no > L.maxTotal) { if (Math.random() < 0.5) nm--; else no--; }
  const board = { me: [], op: [] };
  const mk = SET === 'trk' ? () => trkBoardCr(pickTrk(TRK_CR)) : () => randCreature(L.flyP, L.kwP, L.kwMax);
  for (let i = 0; i < nm; i++) board.me.push(mk());
  for (let i = 0; i < no; i++) board.op.push(mk());
  board.me.sort((a, b) => b.p - a.p || b.t - a.t);
  board.op.sort((a, b) => b.p - a.p || b.t - a.t);
  let tapped = 0;
  if (Math.random() < L.tapP) for (let i = 0; i < no; i++) if (Math.random() < 0.5 && !board.op[i].df) tapped |= 1 << i;
  if (tapped === (1 << no) - 1) tapped = 0;
  return { board, tapped };
}

// 自分の手札（インスタント＋クリーチャーなら、土地はどちらか片方しか唱えられない枚数）
function randMyHand(L, hc) {
  const hand = [];
  let inst = null, cre = null;
  const ids = poolIds();
  if (Math.random() < L.handP[0]) inst = pickId(ids);
  if (inst === 'BLUFF') {   // 何食わぬはったり：ただで唱える呪文がもう1枚ある手札にする
    const other = pickId(ids.filter(x => x !== 'BLUFF' && x !== 'KHAN'));
    return { hand: ['BLUFF', other], lands: rint(Math.max(2, minCostOf(other)), 5) };
  }
  if (Math.random() < L.creatureP[0]) cre = SET === 'trk' ? trkHandCr(0) : randHandCreature(0);
  if (inst && cre && (inst === 'REBUKE' || CARDS[inst].minCost)) inst = null;   // コストが変わる呪文はクリーチャーと組み合わせない
  let lands;
  if (inst && cre) {
    const a = instCost(inst), b = cre.cost;
    const lo = Math.max(a, b), hi = Math.min(5, a + b - 1);
    if (lo > hi) return null;
    lands = rint(lo, hi);
  } else if (inst || cre) {
    const c = inst ? minCostOf(inst) : cre.cost;
    lands = rint(Math.min(5, c), 5);   // 手札は必ず唱えられる土地の枚数にする（光明の叱責はタップ状態が対象なら2マナ）
  } else lands = rint(1, 5);
  if (inst) hand.push(inst);
  if (cre) { hand.push('C' + hc.length); hc.push(cre); }
  return { hand, lands };
}

// ---------- 生成（ランダム盤面 → 解く → フィルタ） ----------
// 手札のインスタントが、どの時点でも対象を取れないか（取れないカードが手札にある盤面は使わない）。
// 対象の向きはエンジンに合わせる：弱める・破壊する呪文は相手のクリーチャー、強める呪文は自分のクリーチャー。
// hands[side] は唱える側の手札、hands[1-side] は相手の手札（読みでは候補すべて）。手札のクリーチャー（hc）も出てくる可能性があるので数える
function noTarget(id, side, board, hc, hands) {
  const opp = 1 - side;
  const foes = (side === 0 ? board.op : board.me).concat(hc.filter(c => c.side === opp)).filter(c => !c.hx);   // 呪禁は対象にできない
  const mine = hands[side] || [], theirs = hands[opp] || [];
  if (CARDS[id] && CARDS[id].set === 'trk') {
    const ownCr = (side === 0 ? board.me : board.op).concat(hc.filter(c => c.side === side));
    switch (id) {
      case 'ILLOGICAL': return !theirs.some(x => x);                       // 打ち消す呪文が相手の手札にない
      case 'BLUFF': return !theirs.some(x => x && !/^C\d+$/.test(x)) || !mine.some(x => x && x !== 'BLUFF' && !/^C\d+$/.test(x));   // 相手のクリーチャーでない呪文と、自分のもう1枚の呪文が要る
      case 'IDENTITY': return !ownCr.some(c => c.kl);                      // 自分のクリンゴンがいない
      case 'PHASERS': case 'GUIDANCE': case 'EJECT': case 'JIM': case 'GENESIS': case 'KHAN': return foes.length === 0;
      case 'CONSIDER': return foes.length === 0 && !theirs.some(x => x);
      default: return false;   // 自分のクリーチャー・プレイヤー・モードのどれかでいつも使える
    }
  }
  switch (id) {
    case 'BURST': return false;                                              // プレイヤーも対象にできる
    case 'GG': case 'SURE': case 'FLIGHT': case 'VEIL': case 'DIVINE': return false;   // 自分のクリーチャーはいつもいる
    case 'WINGS': return !foes.some(c => c.fly) && !mine.includes('FLIGHT');           // 飛行が1体もいない（束の間の飛行で与える組み合わせは除く）
    case 'MOVE': {                                                           // パワー4以上にできるものが1体もいない
      const up = Math.max(mine.some(x => x === 'GG' || x === 'SURE') ? 3 : 0,
        theirs.some(x => x === 'GG' || x === 'SURE') ? 3 : theirs.some(x => x === 'FLIGHT' || x === 'VEIL') ? 1 : 0);
      return !foes.some(c => c.p + up >= 4);
    }
    default: return foes.length === 0;                                       // クリーチャーを対象にする呪文：対象にできる相手のクリーチャーがいない
  }
}
const hasDeadCard = (side, board, hc, hands) => (hands[side] || []).some(id => id && !/^C\d+$/.test(id) && noTarget(id, side, board, hc, hands));   // C0 などは手札のクリーチャー
function tryPuzzle(levelName, lazy = false) {
  const L = LEVELS[levelName];
  const { board, tapped } = randBoard(L);
  const hc = [];
  const mine = randMyHand(L, hc);
  if (!mine) return null;
  const opHand = [];
  let opLands = rint(1, 5);
  if (Math.random() < L.handP[1]) {
    // 相手の手札も必ず唱えられる土地の枚数にする
    if (Math.random() < L.creatureP[1]) { const c = SET === 'trk' ? trkHandCr(1) : randHandCreature(1); opHand.push('C' + hc.length); hc.push(c); opLands = rint(c.cost, 5); }
    else {
      const ids = poolIds(), id = pickId(ids); opHand.push(id); let c = minCostOf(id);
      if (id === 'BLUFF') { const o = pickId(ids.filter(x => x !== 'BLUFF' && x !== 'KHAN')); opHand.push(o); c = Math.max(c, minCostOf(o)); }
      opLands = rint(Math.min(5, c), 5);
    }
  }
  if (!mine.hand.length && !opHand.length) return null;
  const life = [rint(L.life[0], L.life[1]), rint(L.life[0], L.life[1])];
  const spec = { level: levelName, set: SET, board, life, hand: [mine.hand, opHand], lands: [mine.lands, opLands], tapped, hc };
  if (hasDeadCard(0, board, hc, spec.hand) || hasDeadCard(1, board, hc, spec.hand)) return null;   // 対象をまったく取れないカードが手札にある
  // まず手札を4ターンだけ考える速い探索でふるいにかけ、通ったものだけ10ターン全部インスタントを考えて解き直す
  for (const tp of [PRE_TRICK, 0]) {
    let p;
    deadline = Date.now() + (tp ? 15000 : 30000);
    try { p = solveFdn(spec, tp, lazy); }
    catch (e) { if (e === ABORT) return null; throw e; } finally { deadline = 0; }
    if (!fdnOK(p)) return null;
    if (!tp) return unsureCell(p.opts) ? null : p;   // 読み切れずに「決着つかず」になった手がある問題は出さない
  }
}
const PRE_TRICK = 4;
// 読みの深さの限界で打ち切った「決着つかず」（勝ち・負けは限界に当たっても確か。決着つかずだけ、もっと読むと変わりうる）
const unsureCell = xs => xs.some(x => x && x.capped && x.c.cls === 'open');
function fdnOK(p) {
  const opts = p.opts;
  if (opts.length < 2 || p.best.cls !== 'win') return false;   // 勝てる手がない問題は出さない
  if (opts.filter(o => o.grade === 'best').length / opts.length > 0.5) return false;
  // 手札を無視した答えが間違いになる問題だけ
  const nb = p.naiveBest.map(a => a.join());
  if (!opts.some(o => o.grade === 'open' || o.grade === 'loss')) return false;   // 不正解（△・×）になる手が1つもない
  return opts.some(o => !o.cast && o.attackers && nb.includes(o.attackers.join()) && o.grade !== 'best');
}

function generate(levelName, budgetMs = 20000, lazy = false, set = 'fdn') {
  useSet(set);
  const t0 = Date.now(); let tries = 0;
  while (Date.now() - t0 < budgetMs) { tries++; const p = tryPuzzle(levelName, lazy); if (p) { p.tries = tries; p.ms = Date.now() - t0; return p; } }
  return null;
}

// ---------- 読みモード（相手の手札1枚が候補のどれか・均等） ----------
const READ_LEVELS = {
  easy:   { me: [2, 2], op: [1, 2], life: [2, 8],  flyP: 0.2, tapP: 0.15, handP: [0.35, 0], creatureP: [0.2, 0.25], kwP: 0.25, kwMax: 1, nCards: 1, maxPly: 60, trickPly: 60 },
  normal: { me: [2, 3], op: [1, 2], life: [2, 9],  flyP: 0.2, tapP: 0.2,  handP: [0.5, 0],  creatureP: [0.25, 0.3], kwP: 0.4,  kwMax: 2, nCards: 2, maxPly: 60, trickPly: 60, swap: true },
  hard:   { me: [2, 3], op: [2, 3], life: [3, 10], flyP: 0.2, tapP: 0.25, handP: [0.5, 0],  creatureP: [0.3, 0.3],  kwP: 0.5,  kwMax: 2, nCards: 3, maxPly: 60, trickPly: 60, maxTotal: 5 },
};
function scoreOf(c) { return c.cls === 'win' ? 1 : c.cls === 'loss' ? 0 : 0.5; }
// どの候補でも一度も勝てない手（決着つかず・負けだけ）は、期待値が高くても正解にしない
const canWin = o => o.cells.some(c => c && c.c.cls === 'win');
// どの候補でもこのターンに勝つ手（読むまでもなく勝てる）
const sureNow = o => o.cells.every(c => !c || winNow(c.c)) && o.cells.some(c => c);
function gradeRead(options) {
  const elig = options.filter(canWin);
  const pool = elig.length ? elig : options;   // どの手も勝てない（古い問題IDの復元だけで起こる）ときは期待値だけで比べる
  const maxEv = Math.max(...pool.map(o => o.ev));
  const lethal = options.some(sureNow);   // 確実にこのターンに勝てるなら、そうでない手は ×
  for (const o of options) {
    if (lethal) { o.grade = sureNow(o) ? 'best' : 'loss'; continue; }
    const ok = !elig.length || canWin(o);
    // 一度も勝てない手は◎にしないが、勝率が最善と同じ（差5%以内、またはそれ以上）なら ○惜しい（正解扱い）
    o.grade = ok ? (o.ev >= maxEv - 0.05 ? 'best' : o.ev >= maxEv - 0.15 ? 'slow' : 'loss') : (o.ev >= maxEv - 0.05 ? 'slow' : 'loss');
  }
  return maxEv;
}

function tryRead(levelName, lazy = false) {
  const L = READ_LEVELS[levelName];
  const { board, tapped } = randBoard(L);
  const life = [rint(L.life[0], L.life[1]), rint(L.life[0], L.life[1])];
  const hc = [];
  const mine = randMyHand(L, hc);
  if (!mine) return null;
  const opLands = rint(1, 5);
  // 相手の候補は、唱えられて、対象を取れるものだけ（自分の手札にある強化は相手を対象にしない前提）
  const pool = poolIds().filter(id => minCostOf(id) <= opLands
    && !noTarget(id, 1, board, hc, [mine.hand, [id]]));
  const cards = [];
  for (let guard = 0; cards.length < L.nCards && guard < 50; guard++) {
    if (Math.random() < L.creatureP[1]) {
      const c = SET === 'trk' ? trkHandCr(1) : randHandCreature(1);
      if (SET === 'trk' && hc.some(d => d.side === 1 && d.cid === c.cid)) continue;   // 同じカードを候補に2回出さない
      if (c.cost > opLands) continue;
      cards.push('C' + hc.length); hc.push(c);
    } else {
      if (!pool.length) continue;
      const id = pickId(pool);
      if (!cards.includes(id)) cards.push(id);
    }
  }
  if (cards.length < L.nCards) return null;
  const scen = cards.concat([null]);
  if (hasDeadCard(0, board, hc, [mine.hand, cards])) return null;   // 自分の手札に、対象をまったく取れないカードがある
  const spec = { level: levelName, set: SET, board, life, tapped, hand: [mine.hand, []], lands: [mine.lands, opLands], scen, hc };
  for (const tp of [PRE_TRICK, 0]) {
    let p;
    deadline = Date.now() + (tp ? 25000 : 60000);
    try { p = solveRead(spec, tp, lazy); }
    catch (e) { if (e === ABORT) return null; throw e; } finally { deadline = 0; }
    if (!readOK(p, scen)) return null;
    if (!tp) return p.opts.some(o => unsureCell(o.cells)) ? null : p;   // 候補のどれかで読み切れずに「決着つかず」になった手がある問題は出さない
  }
}
function readOK(p, scen) {
  const options = p.opts;
  if (options.length < 2) return false;
  if (!options.some(canWin)) return false;               // どの手でも勝てない
  const maxEv = gradeRead(options), minEv = Math.min(...options.map(o => o.ev));
  if (maxEv < 0.3 || maxEv - minEv < 0.25) return false;
  // 候補ごとに「結果が最善の手」が割れていること（全候補で最善になる手がない）
  const bestSets = scen.map((_, i) => { const m = Math.max(...options.map(o => o.cells[i].score)); return new Set(options.filter(o => o.cells[i].score === m).map(optKey)); });
  // 先打ちは、相手の対応を見た後の攻撃（2段目）で読みが要るので、どの候補でも最善でもよい
  // ただし、どの候補でも最善の先打ちは、相手の対応によって2段目の最善の攻撃が変わるときだけ（変わらなければ読みが要らない）
  if (options.some(o => bestSets.every(s => s.has(optKey(o))) && (!o.pre || o.varies === false))) return false;
  if (!options.some(o => o.grade === 'loss')) return false;   // 不正解（×）になる手が1つもない
  return options.filter(o => o.grade === 'best').length / options.length <= 0.5;
}
function generateRead(levelName, budgetMs = 30000, lazy = false, set = 'fdn') {
  useSet(set);
  const t0 = Date.now(); let tries = 0;
  while (Date.now() - t0 < budgetMs) { tries++; const p = tryRead(levelName, lazy); if (p) { p.tries = tries; p.ms = Date.now() - t0; return p; } }
  return null;
}

// 2段目（インスタント）：攻撃の候補を採点して返す
function afterFdn(spec, pre, maxPly) {
  useSet(spec.set);
  vanillaCache.clear();
  const r = afterPre(spec.board, spec.life, spec.hand, spec.lands, spec.tapped, spec.hc || [], pre, maxPly);
  if (!r) return null;
  gradeOptions(r.opts);
  return r;
}
// 2段目（読み）：相手の手札の候補ごとに、相手の対応と攻撃の候補を求める（採点は、実際の対応から候補を絞って画面側で行う）
function afterRead(spec, pre, maxPly) {
  useSet(spec.set);
  vanillaCache.clear();
  return spec.scen.map(h => afterPre(spec.board, spec.life, [spec.hand[0], h ? [h] : []], spec.lands, spec.tapped, spec.hc || [], pre, maxPly));
}
// 2段目（読み）の採点：実際の相手の対応と同じ対応になる候補だけで期待値を出す（候補を外すかどうかはプレイヤーが考える）
function gradeAfterRead(rs, si) {
  const sig = JSON.stringify(rs[si].ev);
  const post = rs.map((r, i) => r && JSON.stringify(r.ev) === sig ? i : -1).filter(i => i >= 0);
  const options = rs[si].opts.map(o0 => {
    const k = o0.attackers.join();
    const cells = rs.map((r, i) => {
      if (!post.includes(i)) return null;
      gradeOptions(r.opts);
      const o = r.opts.find(x => x.attackers.join() === k);
      return { c: o.c, score: scoreOf(o.c) };
    });
    const ev = post.reduce((sum, i) => sum + cells[i].score, 0) / post.length;
    return { attackers: o0.attackers, cells, ev: Math.round(ev * 1000) / 1000 };
  });
  const maxEv = gradeRead(options);
  return { post, opts: options, maxEv };
}
if (typeof module !== 'undefined') module.exports = { winNow, CARDS, CARD_IDS, TRK_IDS, TRK_CR, TRK_HAND, useSet, makeSolver, initialState, advance, rootOptions, afterFdn, afterRead, gradeAfterRead, samePre, WIN, P, T, classify, gradeOptions, generate, generateRead, solveFdn, solveRead, LEVELS, READ_LEVELS, _t: { gradeRead, canWin, resolveSpell, castOptions, combatDamage, sba, clone, newCreature, setHandCreatures, makeVanilla, ccCombat, setNoVanilla: v => { disableVanilla = v; }, readOK, fdnOK,
  useSet, endTurn, payCast, terminal, children } };
