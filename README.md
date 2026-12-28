# 動物性格測驗

20 組句子、約 3 分鐘：每組兩句選比較像你的那一句，看你最像老虎、孔雀、無尾熊、貓頭鷹裡的哪一種；四種很平均的話，就是變色龍。

https://mason276752.github.io/disctest/

- 一組一頁，選完自動換下一組；可以回上一組改答案，鍵盤按 1、2 也能作答
- 作答進度存在瀏覽器裡，關掉再打開可以接著答
- 結果有四種動物的分數、代表動物的強項、要注意的地方，以及怎麼和這種人相處
- 結果的網址可以分享：別人打開看到的是你的結果，不會蓋掉他自己的作答
- 答案在瀏覽器裡計算，不用填任何個人資料就能看結果，也不會上傳；有設定收結果的後端時，結果頁會多一個選填的表單，自己按「送出」才會把暱稱、Email 和結果送給作者（見下面的「送出結果（選填）」）

分類是常見的 PDP 動物性格，四種動物大致對應 DISC 的 D、I、S、C；這是簡易版，不是官方測驗。

| 動物 | 類型 | DISC |
| --- | --- | --- |
| 🐯 老虎 | 支配型 | D |
| 🦚 孔雀 | 表達型 | I |
| 🐨 無尾熊 | 耐心型 | S |
| 🦉 貓頭鷹 | 精確型 | C |
| 🦎 變色龍 | 整合型 | 四種平均 |

## 計分

每組兩句各對應一種動物（[`src/data/questions.js`](src/data/questions.js)），選的那一句加 1 分，四種動物共 20 分。判定在 [`src/score.js`](src/score.js)：

- 分數最高的是代表動物；同分的都算。
- 最高和最低只差 2 分以內（例如 6、5、5、4 或 6、6、4、4）：四種很平均，也有變色龍的特質。
- 四種都是 5 分：只有變色龍。

## 和舊版的差別

舊版是 2021 年用 Create React App 做的，要先填姓名、email、年齡、性別，答案連同個人資料送到伺服器計分、存檔。這一版：

- 改成 Vue + Vite，全部在瀏覽器裡計算，不用填資料就能看結果；結果頁的送出表單是選填的，不按「送出」就什麼都不會傳出去
- 每組的兩種動物和計分表照舊版，句子改寫成好懂的白話
- 舊版算給無尾熊的 10 句裡有 8 句是「有創意、想新點子、想像可能性」，和無尾熊（耐心型：溫和、穩定、不喜歡變動）對不上，改成耐心、穩定、支持別人的句子；老虎的「體力勞動」、貓頭鷹的「做感覺正確的事」、孔雀的「為理念犧牲利益」也換成符合那種動物的句子
- 最高分同分時，舊版只挑其中一種，這一版同分的都列出來
- 舊版只要兩種剛好 5 分就算變色龍，連 10、5、5、0 也算；這一版改成最高和最低只差 2 分以內才算
- 動物照片換成 emoji，加上每種動物的說明

[`src/score.test.js`](src/score.test.js) 把舊版的判定原樣搬過來，和這一版比對 20 分的所有分法。

## 送出結果（選填）

建置時有設定 `VITE_REPORT_API`，結果頁（自己的結果，不是別人分享的）才會在按鈕上方多一個表單（[`src/components/ReportForm.vue`](src/components/ReportForm.vue)）：填暱稱、Email，勾選同意後按「送出」，暱稱、Email 和這次的結果會送給作者保存，不會公開。沒設定的話沒有表單，也不連到任何地方，和純前端的版本一樣。

| 環境變數 | 說明 |
| --- | --- |
| `VITE_REPORT_API` | 收結果的後端網址，例如 `https://report.example.workers.dev`（結尾的 `/` 會去掉）。沒設定或是空字串就不顯示表單 |
| `VITE_TURNSTILE_SITE_KEY` | 選填。Cloudflare Turnstile 的 site key，有設定才載入 Turnstile、在表單裡放驗證 |

GitHub Actions 建置時讀 repo 的 Variables `REPORT_API`、`TURNSTILE_SITE_KEY`（Settings → Secrets and variables → Actions → Variables）；沒設定就是空字串，表單不會出現。

送出的格式是 `POST {VITE_REPORT_API}/v1/reports/disctest`，`Content-Type: application/json`：

```json
{
  "nickname": "小明",
  "email": "me@example.com",
  "consent": true,
  "answers": "12222111121122111111",
  "result": {
    "scores": { "tiger": 6, "peacock": 5, "koala": 5, "owl": 4 },
    "main": ["tiger"],
    "chameleon": true
  },
  "website": "",
  "turnstile": "有設定 Turnstile 才有"
}
```

- `nickname`、`email` 去掉前後空白；送出前瀏覽器會先檢查暱稱 1–30 個字、Email 的格式、有沒有勾同意
- `answers` 和分享網址的 `?a=` 一樣；`result` 來自 `tally()` 和 `classify()`，四種都 5 分時 `main` 是空的
- `website` 是給機器人填的陷阱欄位，畫面上看不到，一律送出
- 成功回 202 `{"ok":true}`；失敗回 `{"ok":false,"error":"…"}`，每個錯誤代碼對應的中文訊息在 [`src/report.js`](src/report.js)。429 可以帶 `Retry-After`（秒），跨網域要讀得到這個 header，後端要加 `Access-Control-Expose-Headers: Retry-After`
- 送出成功後，暱稱和 Email 存在 localStorage 的 `quiz:contact`（和[天賦測驗](https://mason276752.github.io/genetest/)共用，另一個測驗會自動帶入），送出的答案存在 `disctest:sent`；同一份答案再看結果時顯示「已送出」，重測後答案不一樣，表單就會再出現

## 開發

```sh
npm install
npm run dev      # http://localhost:5173/disctest/
npm test         # 計分和送出內容的測試
npm run build    # 輸出到 dist/
```

建置或開發時要出現送出表單，設定環境變數（或寫在 `.env.local`，不會進 git）：

```sh
VITE_REPORT_API=http://localhost:8787 npm run dev
```

推到 `main` 後，GitHub Actions（`.github/workflows/deploy.yml`）會跑測試、建置並發布到 GitHub Pages（Settings → Pages → Source：GitHub Actions）。repo 是私人的時候只跑測試和建置，不發布。
