# 3D PDF / PRC ビューア

```bash
npm install
npm run dev      # 開発サーバー
npm run build    # dist/ に静的ファイルを出力
npm run preview  # ビルド結果を確認
```

- 対応: `.prc`、PRC を埋め込んだ `.pdf`（U3D 形式の 3D PDF は対象外）
- 必要環境: WebGL2 対応ブラウザ。`file://` で直接開くと動かないため HTTP で配信する
- ファイルはブラウザ内で処理し、サーバーへは送らない
- ライセンス: nanoprc は AGPL-3.0-or-later。非公開の製品・サービスに組み込む場合は商用ライセンスが必要
