# ラダー・シーケンス図_IDE
ラダー図と電気のシーケンス図を、ブラウザで学ぶためのWebアプリ。iPadでも動きます。

- パソコンでは `index.html` をダブルクリックすると開く（QRコードとリンクで配る機能は、Webに置いたときだけ使える）
- 使い方は `取扱説明書.docx`（Word）と `取扱説明書.pdf`。画面を変えたら `node manual/make-manual.js` で写真ごと作り直せる
- `engine.js` 計算（画面には触らない）、`lessons.js` 例題とお題、`ui.js` 画面、`index.html` 見た目
- 直したあとは `sh make-site.sh` を動かすと、配信用の一式が `docs/` にできる。GitHub Pages は `main` の `docs/` を配信する
- 確認は `node tests/engine-test.js`。画面は `npm i --no-save playwright` のあと `node tests/browser-test.js`、`docs/` をローカルのサーバーで開いて `node tests/ipad-test.js http://localhost:8123/`
- `qrcode.js` は [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4（MIT License, Kazuhiko Arase）
