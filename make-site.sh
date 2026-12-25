#!/bin/sh
# どこかのサーバーに置くための一式を docs/ に作る。GitHub Pages は、この docs/ を配信する
cd "$(dirname "$0")" && mkdir -p docs && cp engine.js lessons.js ui.js qrcode.js site-src/*.png site-src/sw.js site-src/manifest.webmanifest docs/
# 中身が変わると ?v= も変わるので、古い部品と新しい部品がまざらない
V=$(cat engine.js lessons.js ui.js qrcode.js | cksum | cut -d' ' -f1)
sed -e "s|\.js\"></script>|.js?v=$V\"></script>|g" -e 's|<!--site-->|<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png"><meta name="theme-color" content="#bfe3f7"><meta name="apple-mobile-web-app-title" content="ラダー図IDE">|' index.html > docs/index.html
