// Firebase の設定値（Firebaseコンソール →「プロジェクトの設定」→「マイアプリ」に表示される firebaseConfig）
// この値は公開して問題ありません。不正な書き込みは Firestore のルール（firestore.rules）で防いでいます。
export default {
  apiKey: "AIzaSyCvgin99kQcANAkdzEYDvXTInNUvwtkuho",
  authDomain: "combat-drill.firebaseapp.com",
  projectId: "combat-drill",
  storageBucket: "combat-drill.firebasestorage.app",
  messagingSenderId: "862725392906",
  appId: "1:862725392906:web:6338d3ed88d9ba91ed2df3",
  // 使用状況（Google Analytics）の測定ID。Firebaseコンソールで Analytics を有効にすると「マイアプリ」の firebaseConfig に出る "G-..." を入れる
  // 空のままなら Analytics は読み込まない
  measurementId: "G-9LJS6XPMY1",
};
