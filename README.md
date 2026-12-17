# Vela

日本のテレビ放送の録画システムの画面です。
番組表からの予約、ライブと録画の視聴、ライブラリの管理をブラウザで行います。
データは [Carina](https://github.com/NewWorldOrg/Carina) の API から取ります。

録画システムとして立てるなら、[Pyxis](https://github.com/NewWorldOrg/Pyxis) を使ってください。

## 動かす

```bash
docker run -d -p 3000:3000 -e CARINA_API_BASE_URL=http://carina:8080 ghcr.io/newworldorg/vela:v1.10.0
```

ブラウザには、同じオリジンで `/api/*` を Carina に、それ以外を Vela に送るリバースプロキシを挟みます。

## 設定

| 変数                  | 内容                                                                           |
| --------------------- | ------------------------------------------------------------------------------ |
| `CARINA_API_BASE_URL` | Carina の API のアドレス。必須                                                 |
| `DEV_ALLOWED_ORIGINS` | 開発サーバーが受け付けるホスト名。カンマ区切りで、既定は `localhost,127.0.0.1` |

## 開発

```bash
task up         # 開発コンテナ
task yarn       # 依存を入れる
task dev        # http://localhost:8080
task storybook  # http://localhost:6006
```

Carina が無くても画面は起動します。
ビルド、テスト、lint のコマンドは `CLAUDE.md` にあります。

生成したものもコミットしてあります。

| 変えたもの                    | 作り直すコマンド                            |
| ----------------------------- | ------------------------------------------- |
| Carina の API                 | `yarn codegen:fetch`(Carina を起こしておく) |
| `lib/bml/`・`lib/hybridcast/` | `yarn bml-runtime`                          |

## ライセンス

AGPL-3.0-only です。
同梱したソフトウェアのライセンスは `THIRD-PARTY-NOTICES.md` にあります。
