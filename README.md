# 單字牆

[![test](https://github.com/amberyehhh/word-wall/actions/workflows/test.yml/badge.svg)](https://github.com/amberyehhh/word-wall/actions/workflows/test.yml)

用照片和遺忘曲線背 1,250 個職場英文單字。打開就能用，不用註冊，手機和電腦都可以。

**[打開單字牆](https://word-wall-rho.vercel.app)**

![首頁、單字正面、單字背面、填空題、分數](docs/screens.jpg)

## 問題

我準備英文檢定時，單字背了隔天就忘。現成工具各有一個地方卡住我：Anki 的排程很準，但畫面讓我不想打開；單字書有內容，但不會提醒我哪天該複習哪個字。

我要的是：每天打開只有一個數字、一顆按鈕，背完馬上考。

## 每天怎麼用

1. 首頁顯示今天要背幾個字，按「開始」。
2. 看單字，想一下，按「看答案」。
3. 選「忘了、模糊、記得、很熟」，按鈕上寫著下次幾天後出現。
4. 背完直接考 10 題，分數頁列出錯的字。
5. 答錯的題目隔 1、3、7 天再考，連對三次才移出。

另有隨機練習、聽力 72 題、文法 120 題。

## 做過的取捨

| 決定 | 放棄的做法 | 原因 |
|---|---|---|
| 用真實照片 | AI 插圖、可愛角色 | 試了好幾種風格，看起來廉價 |
| 點按鈕作答，拖曳只是捷徑 | 長按、拉線等手勢 | 動作太多，每天重複幾十次就變成負擔 |
| 首頁只留一個數字和一顆按鈕 | 首頁列出讀書清單、困難單字 | 首頁太亂，看不懂怎麼操作 |
| 沒有照片的字不硬配圖 | 同主題共用一張照片 | 照片是用來幫助記憶的，幾十個字共用一張就沒有意義 |
| 紀錄存在瀏覽器 | 帳號和資料庫 | 第一次來的人不用登入就能試；代價是換裝置不會同步 |

## 架構

```mermaid
flowchart LR
  A[按「記得」] --> B[review.js<br>記錄這次評分]
  B --> C[memory.js<br>算幾天後再出現]
  B --> D[store.js<br>整份紀錄存檔]
  D --> E[(瀏覽器<br>localStorage)]
  B --> F[screens.js<br>畫下一張]
  E -. 另一個分頁改了紀錄 .-> D
```

沒有後端，也沒有帳號和金鑰。單字和題目是固定的檔案，紀錄只存在使用者自己的瀏覽器。

| 檔案 | 負責什麼 |
|---|---|
| `js/memory.js` | 遺忘曲線，用 [FSRS-6](https://github.com/open-spaced-repetition/py-fsrs) 的公式和預設參數 |
| `js/store.js` | 讀檔、存檔、多個分頁對齊 |
| `js/review.js` | 背字評分、復原 |
| `js/quiz.js` | 出題、對答案、錯題複習 |
| `js/screens.js` | 把狀態畫成畫面 |
| `js/gesture.js`、`speech.js`、`glass.js` | 拖卡翻面、朗讀、玻璃效果 |
| `data/` | 單字和題庫 |

沒有框架，也不用建置（`package.json` 只放測試和排版工具），所以檔案靠 `index.html` 裡的順序載入。畫面再變多的話，下一步是改成 ES modules，把共用的狀態收進同一個地方。

在自己的電腦執行：

```bash
python3 -m http.server 8000
```

然後打開 http://localhost:8000 。

## 踩過的坑

**開兩個分頁，紀錄互相蓋掉。** 在分頁甲背 3 個字，再到分頁乙新增一個字，甲的 3 筆紀錄全部消失。原因是每次存檔都寫入整份紀錄，而乙手上還是甲開始背之前的舊資料。現在分頁會監聽 `storage` 事件，別的分頁一存檔就先讀進來；手機切回網頁時也會再比對一次。如果兩個分頁在同一瞬間存檔，還是後存的贏，要完全避免得逐筆存或改用資料庫。

**刪掉的單字加回來，重新打開又不見。** 為了省空間，沒背過的內建單字不存檔。程式用「拼字」判斷是不是內建單字，所以把自己加回來的同名單字也略過了。改成用編號判斷。

**測試都過，問題還是在。** 上面兩個問題，第一版的測試都沒抓到，因為測試只走正常流程。後來故意亂按才發現，並寫成 `tests/edge.cjs`。拿它測第一版，12 項有 9 項不通過。

## 怎麼測

`node tests/run.cjs 393 738 light` 會走完背字、測驗、聽力、新增、刪除、重新打開，再把每個字的背面和題目各畫一次，檢查有沒有超出畫面。測過兩種手機大小、平板和電腦。

```bash
npm install
npx playwright install chromium
npm test
```

每次推上 GitHub 會自動跑排版檢查、`edge.cjs`，以及手機、平板（深色）、電腦三種尺寸。

`node tests/edge.cjs` 會故意製造麻煩：開兩個分頁輪流背、把存檔弄壞、刪掉單字再加回、不准網頁存檔、拿掉朗讀功能。這幾項是 v1.0 做完後實際亂按才發現的，v1.1 修好。

單字題另外做盲考：把句子和選項交給沒看過答案的 AI 作答，答錯或認為有兩個答案的題目就修改。

## AI 用在哪裡

程式、單字的中文、詞組、例句和題目由 Claude 產生。需求、方向選擇和定案由我決定。

## 還沒做

- 還沒有找其他使用者試用，所以沒有留存率或學習成效的數字。
- 1,250 個字裡只有 40 個有照片。
- 換裝置不會同步紀錄。

## 版本

每一版都在 [Releases](https://github.com/amberyehhh/word-wall/releases)，可以下載當時的完整檔案。

## 出處與授權

- 單字：[TOEIC Service List 1.2](https://www.newgeneralservicelist.com/toeic-service-list)，Browne, C. 與 Culligan, B.，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant)。
- `data/words.js` 是改作，用同一個授權分享。
- 照片：[Unsplash](https://unsplash.com/license)。
- 本專案與 ETS 無關。
