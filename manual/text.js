// 取扱説明書の文章とWordの組み立て。文の中の **太字**、[[ボタン]]、!!赤い字!! は、run() が書式に変える
const D = require('docx');
const FONT = 'BIZ UDPGothic', INK = '14303F', KEY = '0A6C9F', LINE = 'B9D6E5', WIDE = 9866; // WIDE は本文の幅（1/20ポイント）
const run = (s, o = {}) => s.split(/(\*\*.+?\*\*|\[\[.+?\]\]|!!.+?!!)/).filter(Boolean).map(t =>
  t.startsWith('**') ? new D.TextRun({ ...o, text: t.slice(2, -2), bold: true }) :
  t.startsWith('[[') ? new D.TextRun({ ...o, text: `\u00A0${t.slice(2, -2)}\u00A0`, bold: true, shading: { type: D.ShadingType.CLEAR, fill: 'DBF0FC', color: 'auto' } }) :
  t.startsWith('!!') ? new D.TextRun({ ...o, text: t.slice(2, -2), bold: true, color: 'C8371F' }) : new D.TextRun({ ...o, text: t }));
const P = (s, o = {}) => new D.Paragraph({ ...o, children: run(s, o.run) });
const H1 = (s, brk = true) => new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, pageBreakBefore: brk, children: [new D.TextRun(s)] });
const H2 = s => new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, children: [new D.TextRun(s)] });
const none = { style: D.BorderStyle.NONE, size: 0, color: 'auto' }, thin = { style: D.BorderStyle.SINGLE, size: 4, color: LINE };
const NO = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
const cell = (w, children, o = {}) => new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, verticalAlign: D.VerticalAlign.CENTER, margins: { top: 60, bottom: 60, left: 110, right: 110 }, ...o, children });
const small = { spacing: { before: 0, after: 0, line: 290, lineRule: D.LineRuleType.AUTO }, run: { size: 20 } };
const table = (ws, rows, borders, cellO) => new D.Table({ width: { size: ws.reduce((a, b) => a + b), type: D.WidthType.DXA }, columnWidths: ws, layout: D.TableLayoutType.FIXED, borders, rows: rows.map(r => new D.TableRow({ cantSplit: true, tableHeader: !!r.head, children: r.map((c, i) => cell(ws[i], c, { ...cellO, ...(r.head ? { shading: { type: D.ShadingType.CLEAR, fill: 'DBF0FC', color: 'auto' } } : {}) })) })) });
// 左の列が見出しの表
const T = (ws, rows, head) => { const a = rows.map(r => r.map((c, i) => [P(i ? c : `**${c}**`, small)])); if (head) a[0].head = true, a[0].forEach((c, i) => a[0][i] = [P(`**${rows[0][i]}**`, small)]); return table(ws, a, { ...NO, bottom: thin, insideHorizontal: thin }); };
const gap = (n = 120) => new D.Paragraph({ spacing: { before: 0, after: 0, line: n, lineRule: D.LineRuleType.EXACT }, children: [] });

module.exports = async (img, URL_) => {
  const pic = (n, px, alt, frame = true) => { const i = img[n]; return new D.ImageRun({ type: 'png', data: i.data, transformation: { width: Math.round(px), height: Math.round(px * i.h / i.w) }, altText: { title: alt, description: alt, name: n }, ...(frame ? { outline: { type: 'solidFill', solidFillType: 'rgb', value: '9FCBE3', width: 6350 } } : {}) }); };
  const Pic = (n, px, alt, o = {}) => new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 80, after: 120, line: 240, lineRule: D.LineRuleType.AUTO }, ...o, children: [pic(n, px, alt)] });
  let li = 0; const OL = a => { li++; return a.map(s => P(s, { numbering: { reference: 'ol', level: 0, instance: li }, spacing: { before: 0, after: 50 } })); };
  const UL = a => a.map(s => P(s, { numbering: { reference: 'ul', level: 0 }, spacing: { before: 0, after: 50 } }));
  const step = (n, alt, h, t) => [[new D.Paragraph({ spacing: { before: 0, after: 0, line: 240, lineRule: D.LineRuleType.AUTO }, children: [pic(n, 316, alt)] })], [H2(h), P(t)]];
  const sym = (n, a, b) => [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 60, after: 20, line: 240, lineRule: D.LineRuleType.AUTO }, keepNext: true, children: [pic(n, Math.min(86, 66 * img[n].w / img[n].h), a, false)] }), P(`**${a}**`, { ...small, alignment: D.AlignmentType.CENTER, run: { size: 18 } }), P(b, { ...small, alignment: D.AlignmentType.CENTER, run: { size: 18 } })];
  const legend = [['一覧', '例題が8つ、お題が5つあります。'], ['表示の切りかえ', '2つの図をならべるか、片方だけを大きく見ます。右の「横書き／縦書き」は、シーケンス図の向きです。'], ['色・新規・保存', '月か太陽のマークで、ダークとホワイトを切りかえます。'], ['部品タブ', '選んだマスに部品を置きます。'], ['運転', '戻る、進む、リセット、一時停止。リセットは動きだけを最初に戻し、回路は消しません。'], ['選んだ部品の設定', 'デバイス、名前、部品の種類、タイマの秒数など。'], ['説明', '例題の見どころや、お題の内容です。'], ['ラダー図', 'マスを選んで、ここで回路をつくります。'], ['シーケンス図', 'ラダー図に合わせて自動で描かれます。'], ['操作盤', 'ボタンを押して入力し、負荷の動きを見ます。'], ['タイムチャート', 'ONとOFFの移りかわりを、最近の12秒ぶん表示します。']];
  const lg = legend.map(([a, b], i) => [[P(`**${i + 1}**`, { ...small, alignment: D.AlignmentType.CENTER, run: { size: 20, color: KEY } })], [P(`**${a}**　${b}`, small)]]), lrows = [];
  for (let i = 0; i < 6; i++) lrows.push([...lg[i], ...(lg[i + 6] || [[P('')], [P('')]])]);

  const body = [
    new D.Paragraph({ heading: D.HeadingLevel.TITLE, children: [new D.TextRun('ラダー・シーケンス図_IDE'), new D.TextRun({ text: '取扱説明書', break: 1 })] }),
    P('ラダー図をつくると、同じ回路のシーケンス図がとなりに描かれ、電気の流れを目で見ながら学べる練習用のアプリです。', { spacing: { before: 0, after: 200 } }),
    H1('ひらき方', false),
    table([2300, WIDE - 2300], [[[new D.Paragraph({ spacing: { before: 0, after: 0, line: 240, lineRule: D.LineRuleType.AUTO }, children: [pic('qr', 125, 'アプリをひらくQRコード', false)] })], [H2('iPad・ネットにつながったパソコン'), P('左のQRコードをカメラで読むか、次のアドレスをひらきます。インストールも登録もいりません。'), new D.Paragraph({ children: [new D.ExternalHyperlink({ link: URL_, children: [new D.TextRun({ text: URL_, bold: true, color: KEY, underline: {} })] })] })]]], NO),
    H2('ホーム画面に置く（iPad）'), P('Safariでひらき、共有ボタンから「ホーム画面に追加」を選ぶと、次からはアイコンでひらけます。'),
    H2('パソコンのフォルダからひらく'), P('フォルダの中の **index.html** をダブルクリックします。ネットがなくても使えます。ただし、QRコードとリンクで回路を配る機能は、上のアドレスでひらいたときだけ使えます。'),
    H1('まず動かしてみましょう', false),
    ...OL(['左の「例題」から **自己保持** を選びます。一覧が見えないときは、左上の [[一覧]] を押します。', '下の操作盤で、青いボタン **始動** を押して、放します。', 'コイル、モーター、ランプが動きつづけ、図の中を黄色い粒が流れます。', '**停止** を押すと止まります。']),
    gap(200),
    table([WIDE], [[[P('!!使うときの注意!!', { spacing: { before: 40, after: 40 } }), P('このアプリは学習用です。実際の機械の配線や、安全にかかわる回路の設計・確認には使わないでください。図記号や動きは、学びやすいように簡単にしてあります。', { spacing: { before: 0, after: 40 } })]]], Object.fromEntries(Object.keys(NO).map(k => [k, { style: D.BorderStyle.SINGLE, size: 8, color: 'D3432A' }])), { shading: { type: D.ShadingType.CLEAR, fill: 'FDECE8', color: 'auto' }, margins: { top: 100, bottom: 100, left: 220, right: 220 } }),

    H1('画面の見かた'), Pic('all', 655, '画面全体。1から11の番号は、下の説明と対応しています'),
    table([480, 4453, 480, 4453], lrows, NO, { verticalAlign: D.VerticalAlign.TOP, margins: { top: 40, bottom: 40, left: 60, right: 60 } }),
    H2('iPadを縦にしたとき'), P('部品タブが2段になり、2つの図は上下にならびます。操作盤の上のさかい目を指で動かすと、高さを変えられます。'),

    H1('電気の流れを見る'), Pic('run', 655, '運転中のラダー図とシーケンス図。赤い線の上を黄色い粒が流れている'),
    ...UL(['!!赤い線!! は、電圧が来ているところです。', '**黄色い粒** は、実際に電流が流れているところです。赤くても粒がないところは、まだ負荷までつながっていません。', '粒は、操作盤の「電流の流れ」のチェックを外すと消えます。']),
    H2('ゆっくり見たいとき'),
    T([2500, WIDE - 2500], [['ゆっくり', '5分の1の速さで動きます。'], ['1スキャン', 'PLCの計算を1回分だけ進めて止まります。続けて動かすときは [[運転]] を押します。'], ['押したままにする', 'ボタンを一度押すと入り、もう一度押すと切れます。2つを同時に押したいときに便利です。']]),
    H2('大きさを変える'),
    T([2500, WIDE - 2500], [['iPad', '図の上で2本指を広げると大きく、つまむと小さくなります。'], ['パソコン', 'Ctrlキーを押しながら、マウスのホイールを回します。'], ['図の右上のボタン', '「−」「＋」で変え、「全体」で回路がまるごと入ります。「100%」のような数字を押すと、もとの大きさに戻ります。']]),

    H1('回路をつくる：自己保持'), P('右上の [[新規]] を押して、始動で入り、停止で切れる回路をつくってみましょう。まちがえても [[戻る]] でやり直せます。'),
    table([5120, WIDE - 5120], [
      step('b1', '左はしにX0のa接点を置いたところ', '1　始動の接点を置く', '左はしのマスを選び、[[a接点]] を押します。X0が入るので、名前に「始動」と書きます。'),
      step('b2', 'X0の下にY0のa接点が並列に入ったところ', '2　並列に接点を足す', 'そのまま [[並列追加]] を押します。増えた接点のデバイスを、XからYに変えてY0にします。'),
      step('b3', 'X0の右にX1のb接点を置いたところ', '3　停止の接点を置く', '1行目の、始動の右のマスを選んで [[b接点]] を押します。番号を1に変えてX1にし、名前を「停止」にします。'),
      step('b4', '右はしにY0のコイルを置いたところ', '4　コイルを置く', '[[コイル]] を押すと、右はしにY0が入ります。これで完成です。操作盤の始動と停止で動かしてみましょう。')], NO, { margins: { top: 130, bottom: 130, left: 60, right: 120 } }),

    H1('回路をつくる：タイマを足す'), P('つくった自己保持に、「始動から2秒後にランプが点く」動きを足します。'),
    ...OL(['[[回路＋]] を押し、新しい回路の左はしに [[a接点]] を置いて、デバイスをY0にします。', '[[タイマ]] を押します。T0が入るので、設定を2秒にします。', 'もう一度 [[回路＋]] を押し、[[a接点]] を置いてT0にします。', '[[ランプ]] を押すと、Y1が入ります。始動を押して、2秒待ってみましょう。']),
    Pic('timer', 600, 'タイマを足した回路。2秒たってランプが点いている', { spacing: { before: 120, after: 0, line: 240, lineRule: D.LineRuleType.AUTO } }), Pic('chart', 600, '操作盤とタイムチャート。Y1がY0より2秒おくれてONになる'),
    H2('そのほかの部品タブ'),
    T([1900, WIDE - 1900], [['直列追加', '選んだ接点のとなりに、接点を直列で足します。インターロックをつくるときに使います。直列は12個までです。'], ['横線・縦線', '横線は、選んだマスに引きます。縦線は、マスの右側から下の行へつなぎます。縦線は、もう一度押すと消えます。'], ['消す', '選んだ部品を消します。'], ['↑　↓　−', '選んでいる回路を上へ、下へ動かします。「−」は、その回路をまるごと消します。']]),

    H1('部品とデバイス'),
    T([1750, 4266, 1000, 2850], [['記号', 'はたらき', '番号', '部品・設定'], ['X　入力', '押したり切りかえたりするもの', '0〜7', '押しボタン、切換スイッチ、リミットスイッチ'], ['Y　出力', '動かすもの（負荷）', '0〜7', 'コイル（電磁接触器）、モーター、ランプ、ブザー、電磁弁'], ['M　補助リレー', '中だけで使う、覚えておくためのリレー', '0〜15', '設定はありません'], ['T　タイマ', '電気が来てから、設定した秒数がたつと接点が動く。電気が切れると戻る', '0〜7', '0.1〜999秒'], ['C　カウンタ', 'OFFからONになった回数を数え、設定した回数で接点が動く。RSTでゼロに戻る', '0〜7', '1〜9999回']], true),
    P('ブザーと電磁弁は、[[コイル]] を置いたあと、設定の「部品」で選びます。カウンタと補助リレーは、「デバイス」をCやMに変えます。', { spacing: { before: 120, after: 60 } }),
    H2('ラダー図の記号'),
    table([2466, 2466, 2467, 2467], [[sym('s_no', 'a接点', '押すと閉じる'), sym('s_nc', 'b接点', '押すと開く'), sym('s_out', '負荷', 'どれも同じ形'), sym('s_t', 'タイマ', '今の秒数／設定')]], NO),
    H2('シーケンス図の記号'),
    table([1409, 1409, 1409, 1409, 1410, 1410, 1410], [[sym('q_no', 'a接点', '押しボタン'), sym('q_nc', 'b接点', '押しボタン'), sym('q_tc', 'タイマの接点', 'a接点'), sym('q_mc', 'コイル', '電磁接触器'), sym('q_m', 'モーター', ''), sym('q_sl', 'ランプ', ''), sym('q_t', 'タイマ', 'コイル')]], NO, { margins: { top: 0, bottom: 0, left: 20, right: 20 }, verticalAlign: D.VerticalAlign.TOP }),
    H2('少し進んだ設定'),
    T([1900, WIDE - 1900], [['配線（X）', '実物のスイッチを、a接点とb接点のどちらで配線するかです。b接点にすると、押していないときにXがONになります。'], ['命令（コイル）', 'OUTはふつうのコイル、SETは一度入ると入ったまま、RSTは元に戻します。'], ['メモ', '回路ごとの見出しです。ラダー図の上に出ます。']]),

    H1('お題にちょうせんする'), P('一覧の「お題」を選ぶと、つくる回路の説明が出ます。できたら [[答え合わせ]] を押すと、動きをひとつずつ試して○と×で教えてくれます。'),
    Pic('task', 640, 'お題の画面。答え合わせの結果が○と×で出ている'),
    P('[[ヒント]] は考え方だけを、[[解答例を見る]] は完成した回路を出します。解答例を見たあとも、[[戻る]] で自分の回路に戻れます。'),
    H2('下の段のタブ'),
    T([1900, WIDE - 1900], [['気づき', 'コイルのつなぎ忘れや二重コイルなどを知らせます。押すと、その場所へ移ります。コイルを選んでおくと、ONになる条件を言葉で説明します。'], ['デバイス', '使っているデバイスの一覧です。名前や設定をまとめて直せて、いまのONとOFFも見られます。']]),
    H1('保存する・配る', false), P('つくりかけの回路は、使っているブラウザに自動で残ります。別の機器へ移したり、みんなに配ったりするときは、右上の [[保存・開く]] を使います。'),
    T([1900, WIDE - 1900], [['ファイルに保存', '回路をファイルにします。「ファイルを開く」で読みこめます。'], ['みんなに配る', 'いまの回路が入ったQRコードとリンクが出ます。生徒さんがiPadで読むと、同じ回路がひらきます。回路が大きすぎてQRコードにできないときは、リンクかファイルで配ります。'], ['文字のデータ', '回路を文字にしてコピーし、別の機器で「この文字から開く」を押します。']]),
    P('共用のiPadでは、次の人が前の回路を見ることがあります。残したい回路は、授業の終わりにファイルへ保存しておくと安心です。QRコードやリンクには回路の中身がそのまま入るので、名前などの個人情報は書かないでください。', { spacing: { before: 160, after: 60 } }),

    H1('キーボードで使う（パソコン）'),
    T([1700, 3233, 1900, 3033], [['矢印', 'マスを移動', '**W ／ V**', '横線 ／ 縦線'], ['A ／ B', 'a接点 ／ b接点', '**Delete**', '消す'], ['O ／ M', 'コイル ／ モーター', '**1〜9**', '入力ボタンを順に押す'], ['L ／ T', 'ランプ ／ タイマ', '**Ctrl + Z ／ Y**', '戻る ／ 進む'], ['S ／ P', '直列追加 ／ 並列追加', '**Ctrl + ホイール**', '図の拡大・縮小']]),
    H1('こまったときは', false),
    T([2900, WIDE - 2900], [['前の画面のまま', 'ページを読みこみ直します。更新が届くまで、少し時間がかかることがあります。'], ['押しても動かない', '右上のボタンが「運転」になっていたら、止まっています。押すと動きだします。それでも動かないときは「気づき」を見てみましょう。'], ['接点が置けない', '右はしはコイルの場所です。左のマスを選んでください。'], ['思った動きとちがう', '同じコイルが2か所にあると、あとの回路の結果になります（二重コイル）。「気づき」で場所がわかります。'], ['学校のiPadでひらけない', '学校のネットで「naoki0421.github.io」が止められていないかを、管理の方に確かめてください。'], ['ネットが切れた', '一度ひらいたことのあるiPadでは、ネットがなくてもひらけるようにつくってあります。授業で頼りにする前に、一度試してみてください。']]),
    gap(240),
    table([3400, WIDE - 3400], [[[new D.Paragraph({ spacing: { before: 0, after: 0, line: 240, lineRule: D.LineRuleType.AUTO }, children: [pic('dark', 190, 'ダークモードにしたiPadの縦の画面')] })], [H2('ダークモード'), P('右上の月のマークで暗い画面に、太陽のマークで明るい画面に変わります。選んだ色は次も残ります。'), H2('ラダー図とシーケンス図のちがい'), P('PLCは回路を上から順に計算し、電気は左から右にだけ流れます。本物のリレー回路では、すべてが同時に動き、電気が逆向きに回りこむこともあります。そのため、一瞬の動きがちがうことがあります。回りこみが起きる回路では、「気づき」で知らせます。')]]], NO, { verticalAlign: D.VerticalAlign.TOP })
  ];
  const lvl = (format, text) => [{ level: 0, format, text, alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 400 } } } }], ea = { ascii: FONT, hAnsi: FONT, eastAsia: FONT, cs: FONT };
  const doc = new D.Document({
    title: 'ラダー・シーケンス図_IDE 取扱説明書', creator: 'ラダー・シーケンス図_IDE', lastModifiedBy: 'ラダー・シーケンス図_IDE',
    styles: { default: {
      document: { run: { font: ea, size: 22, color: INK, language: { value: 'ja-JP', eastAsia: 'ja-JP' } }, paragraph: { spacing: { before: 0, after: 90, line: 320, lineRule: D.LineRuleType.AUTO } } },
      title: { run: { font: ea, size: 48, bold: true, color: '0F3246' }, paragraph: { spacing: { before: 0, after: 160, line: 300, lineRule: D.LineRuleType.AUTO }, keepNext: true, border: { left: { style: D.BorderStyle.SINGLE, size: 48, color: '4AA3D2', space: 12 } }, indent: { left: 300 } } },
      heading1: { run: { font: ea, size: 32, bold: true, color: '0F3246' }, paragraph: { spacing: { before: 320, after: 160 }, keepNext: true, border: { bottom: { style: D.BorderStyle.SINGLE, size: 12, color: KEY, space: 4 } } } },
      heading2: { run: { font: ea, size: 24, bold: true, color: KEY }, paragraph: { spacing: { before: 220, after: 70 }, keepNext: true } } } },
    numbering: { config: [{ reference: 'ol', levels: lvl(D.LevelFormat.DECIMAL, '%1.') }, { reference: 'ul', levels: lvl(D.LevelFormat.BULLET, '•') }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1020, bottom: 1020, left: 1020, right: 1020, footer: 500 } } },
      footers: { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.RIGHT, children: [new D.TextRun({ size: 17, color: '4A6675', children: ['ラダー・シーケンス図_IDE 取扱説明書　', D.PageNumber.CURRENT] })] })] }) }, children: body }]
  });
  return D.Packer.toBuffer(doc);
};
