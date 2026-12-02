# 殴り算（BeatMath）

![殴り算 BeatMath](assets/logo.svg)

マジック：ザ・ギャザリングのコンバット（攻撃宣言）を鍛えるクイズアプリです。ランダムな盤面に対して攻撃する生物を選び、全パターン探索で求めた正解と根拠（お互い最善を尽くした展開）で答え合わせします。

- **基本**：盤面だけの殴り合い
- **インスタント**：『ファウンデーションズ』収録のインスタント15種が公開手札にある盤面
- **読み**：相手の手札1枚が候補のどれか（均等確率）で、勝率で評価
- 「むずかしい」の最高連続正解数でランキング（Firebase）
- 「むずかしい」の連続正解数に応じて山辺カフカの称号バナー（全12種）を獲得。1000問連続の称号には、到達した順のシリアルNo.（001/∞）が付く
- **良問集**：えりすぐりの問題を順番に解ける（成績・連続記録の対象外）。プレイヤーは答え合わせの画面から「良問に推薦」できる

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | アプリ本体（探索エンジン・問題集を含む1ファイル） |
| `config.js` | Firebase の設定値（公開して問題ない値） |
| `firestore.rules` | Firestore のセキュリティルール（Firebaseコンソールの「ルール」に貼る） |
| `src/` | 探索エンジン・画面・テストのソース。`python3 src/build.py` で `src/hosted/index.html` を作り、直下の `index.html` にコピーして公開 |
| `docs/forge-port.md` | Forge への移植の引き継ぎメモ |
| `assets/` | ロゴ・ファビコン・共有用カード画像（`src/logo/build_logo.py` で生成） |
| `assets/cards/` | 称号バナー画像（`<id>.webp`。一覧は同フォルダの README） |

## ランキングの管理

- ランキングの閲覧はログイン不要。登録するときだけGoogleでログインします（Googleの名前やメールアドレスは公開されず、表示されるのはプレイヤー名のみ）。
- 記録は Firestore の `ranking` コレクションに、プレイヤーごと（GoogleログインのID）に1件ずつ保存されます。
- 各プレイヤーは自分の記録しか書き換えられず、記録を下げることもできません（`firestore.rules`）。
- 記録の急な書き換えを防ぐため、初回登録は各モード30問まで、以降は1回に10問まで・伸ばした1問につき5秒あけないと登録できません（`firestore.rules` とアプリの `RK_LIMIT`）。届かない分はアプリが時間をおいて自動で送り直します。
- 不適切な名前や記録は、Firebaseコンソール →「Firestore Database」→ `ranking` から該当ドキュメントを削除してください。
- **姉妹作「殴り王」（https://beatking-app.github.io/）も同じ Firebase プロジェクトを使っています**（コレクション `naguri_ranking`）。ルールを貼り替えるときは `firestore.rules` 末尾の「殴り王」ブロックを消さないでください。

## 使用状況（Google Analytics）

- `config.js` の `measurementId`（`G-` で始まるID）を入れると、公開版で Google Analytics for Firebase が動きます（空なら読み込まない）。料金はかからず、Firestore の読み書きも増えません。
- 自動で取れるもの：訪問者数・ページビュー・初回訪問・利用時間・国や端末など。
- アプリが送るイベント：`answer`（最初に答えたとき1回）。パラメータは `mode`（basic/fdn/read）、`level`（easy/normal/hard）、`result`（best/slow/open/loss）、`correct`（1/0）、`kind`（new＝新しい問題／retry／review＝復習／ryomon＝良問集）。問題IDやプレイヤーの情報は送りません。
- 見る場所：Firebaseコンソール →「Analytics」（ダッシュボード・イベント）。パラメータごとの内訳を出すには、Google Analytics の「管理」→「カスタム定義」で `mode` などをカスタムディメンションに登録します（登録した日以降の分から集計）。
- Analytics が有効なときは、画面下に Google Analytics を使っている旨を表示します。

## シリアルNo.の管理

- 「殴り算の神」（1000問連続）には、到達した順の番号が付きます。番号は Firestore の `serials/t1000/holders/<ユーザーID>`（`no`）にあり、発行済みの数は `serials/t1000` の `n` です。
- 番号をもらえるのは、Googleでログインして、ランキングの記録（どれかのモード）が1000問に届いた人だけです（`firestore.rules`）。アプリは記録を登録できたあとと、称号の画面を開いたときに番号をもらいに行きます。
- 不正な記録の番号を取り消すときは、Firebaseコンソールで該当の `holders` の文書を消してください（ほかの人の番号は詰めずにそのまま。`n` も戻さない）。

## 良問集の管理

- 良問集の中身は Firestore の `ryomon/list`（`items`：`{ id, title, note }` の並び）にあり、**管理者がアプリ上で追加・編集**します。誰でも読めて、書き換えは管理者だけ（`firestore.rules`）。
  - 推薦タブの「追加」、または答え合わせの画面の「💎 良問集に追加」から、見出しとひとことを入れて追加
  - 良問集の一覧で ✏️ を押すと、見出し・ひとことの編集、並べ替え（前へ／後ろへ）、外すができる
  - プレイヤーの端末では、良問集を開いたときに読み直す（10分に1回まで）
- `src/ryomon.json` は、Firestore を使えないとき（claude.ai 版など）に出す予備です。
- 推薦は Firestore の `recos/<問題ID>/votes/<ユーザーID>` に1人1問1票で入ります（Googleログインが必要）。推薦タブは管理者だけに出ます（推薦の多い順・開く・追加）。
- **管理者の登録**（最初に1回）：Firebaseコンソール →「Authentication」→「ユーザー」で自分の「ユーザーUID」をコピー →「Firestore Database」でコレクション `admins` を作り、ドキュメントIDにそのUIDを入れて保存（フィールドは何でもよい。例：`name` = `kafka`）。そのあとアプリで一度「ランキング」を開いてから良問集を開くと、推薦タブと ✏️ が出ます（以後その端末では覚えている）。
- 推薦タブには良問集に入っていない問題だけが出ます（良問集から外すとまた出る）。「削除」（1問ずつ）か「ここにある推薦をすべて削除」で消せます（どちらも2回押し）。

---
殴り算™ (BeatMath™) is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
