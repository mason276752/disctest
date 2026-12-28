// 計分：20 組題目，每組選一句，那一句的動物加 1 分，四種動物共 20 分。
//
// 判定：
//   - 分數最高的是你的代表動物；同分的都列出來。
//   - 最高和最低只差 2 分以內（例如 6、5、5、4 或 6、6、4、4）：四種分數很平均，也有變色龍的特質。
//   - 四種都是 5 分：沒有特別突出的，只有變色龍。
// 和舊版（2021 年的 React 版）不一樣的地方：
//   - 最高分有兩種以上同分時，舊版只挑其中一種。
//   - 舊版只要兩種剛好 5 分就算變色龍，連 10、5、5、0 這種很不平均的也算；這裡改成看最高和最低差多少。
//     差 2 分以內的，舊版也都算變色龍，所以只是拿掉了那些很不平均的。

export const ANIMALS = ['tiger', 'peacock', 'koala', 'owl']

// answers：每組選第幾句（0 是甲、1 是乙），沒答的是 null。
export function tally(questions, answers) {
  const scores = Object.fromEntries(ANIMALS.map((a) => [a, 0]))
  answers.forEach((choice, i) => {
    if (choice != null) scores[questions[i][choice].animal] += 1
  })
  return scores
}

// 回傳 { main: 代表動物（同分的都列，四種都 5 分時是空的）, chameleon: 有沒有變色龍的特質, reason: 'flat' | 'close' | null }
export function classify(scores) {
  const values = ANIMALS.map((a) => scores[a])
  const max = Math.max(...values)
  const min = Math.min(...values)

  let reason = null
  if (max === min) reason = 'flat'
  else if (max - min <= 2) reason = 'close'

  return {
    main: reason === 'flat' ? [] : ANIMALS.filter((a) => scores[a] === max),
    chameleon: reason !== null,
    reason,
  }
}
