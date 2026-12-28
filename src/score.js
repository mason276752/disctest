// 計分：20 組題目，每組選一句，那一句的動物加 1 分，四種動物共 20 分。
//
// 判定照舊版（2021 年的 React 版）：
//   - 分數最高的是你的代表動物。
//   - 兩種以上剛好 5 分，或兩種 4 分、最高 6 分：四種分數很平均，也有變色龍的特質。
//   - 四種都是 5 分：沒有特別突出的，只有變色龍。
// 和舊版不一樣的地方：最高分有兩種以上同分時，舊版只挑其中一種，這裡同分的都列出來。

export const ANIMALS = ['tiger', 'peacock', 'koala', 'owl']

// answers：每組選第幾句（0 是甲、1 是乙），沒答的是 null。
export function tally(questions, answers) {
  const scores = Object.fromEntries(ANIMALS.map((a) => [a, 0]))
  answers.forEach((choice, i) => {
    if (choice != null) scores[questions[i][choice].animal] += 1
  })
  return scores
}

// 回傳 { main: 代表動物（同分的都列，四種都 5 分時是空的）, chameleon: 有沒有變色龍的特質, reason: 'flat' | 'fives' | 'close' | null }
export function classify(scores) {
  const values = ANIMALS.map((a) => scores[a])
  const max = Math.max(...values)
  const count = (n) => values.filter((v) => v === n).length

  let reason = null
  if (values.every((v) => v === values[0])) reason = 'flat'
  else if (count(5) >= 2) reason = 'fives'
  else if (count(4) === 2 && max === 6) reason = 'close'

  return {
    main: reason === 'flat' ? [] : ANIMALS.filter((a) => scores[a] === max),
    chameleon: reason !== null,
    reason,
  }
}
