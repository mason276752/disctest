import { describe, expect, it } from 'vitest'
import { ANIMALS, classify, tally } from './score.js'
import { questions } from './data/questions.js'

const s = (tiger, peacock, koala, owl) => ({ tiger, peacock, koala, owl })

// 舊版（2021 年的 React 版）的判定照原樣搬過來，拿來比對（ans 依序是老虎、孔雀、無尾熊、貓頭鷹的分數）。
function legacy(ans) {
  let count = 0
  let isChameleon = false
  let max = null
  let maxIndex = null
  let five = 0
  let four = 0
  let pass = false
  ans.forEach((a, i) => {
    if (max == a) count += 1
    if (max < a) {
      max = a
      maxIndex = i
      count = 1
    }
    if (count == 2 && !pass) {
      maxIndex = i
      pass = true
    }
    if (a == 5) five++
    if (a == 4) four++
  })
  if (five >= 2) isChameleon = true
  if (four == 2 && max == 6) isChameleon = true
  return { animal: max != 5 ? ANIMALS[maxIndex] : null, isChameleon }
}

describe('題目', () => {
  it('20 組，每組兩句', () => {
    expect(questions).toHaveLength(20)
    for (const pair of questions) {
      expect(pair).toHaveLength(2)
      for (const o of pair) expect(ANIMALS).toContain(o.animal)
    }
  })

  it('和舊版的計分表一樣', () => {
    const table = [[0, 1], [2, 1], [2, 3], [2, 0], [1, 3], [3, 2], [0, 3], [2, 1], [2, 3], [3, 0],
      [1, 3], [2, 0], [1, 2], [1, 0], [1, 3], [2, 0], [1, 3], [3, 0], [0, 2], [1, 0]]
    expect(questions.map((pair) => pair.map((o) => ANIMALS.indexOf(o.animal)))).toEqual(table)
  })

  it('計分：每組選一句，總共 20 分', () => {
    const scores = tally(questions, questions.map(() => 0))
    expect(ANIMALS.reduce((sum, a) => sum + scores[a], 0)).toBe(20)
    expect(scores.tiger).toBe(questions.filter((p) => p[0].animal === 'tiger').length)
  })
})

describe('判定', () => {
  it('分數最高的是代表動物', () => {
    expect(classify(s(9, 5, 4, 2))).toEqual({ main: ['tiger'], chameleon: false, reason: null })
    expect(classify(s(3, 4, 10, 3))).toEqual({ main: ['koala'], chameleon: false, reason: null })
  })

  it('同分的都列出來', () => {
    expect(classify(s(7, 7, 3, 3)).main).toEqual(['tiger', 'peacock'])
  })

  it('四種都 5 分：只有變色龍', () => {
    expect(classify(s(5, 5, 5, 5))).toEqual({ main: [], chameleon: true, reason: 'flat' })
  })

  it('最高和最低只差 2 分以內：也有變色龍的特質', () => {
    expect(classify(s(6, 5, 5, 4))).toEqual({ main: ['tiger'], chameleon: true, reason: 'close' })
    expect(classify(s(4, 6, 6, 4))).toEqual({ main: ['peacock', 'koala'], chameleon: true, reason: 'close' })
  })

  it('差 3 分以上：沒有變色龍，就算有兩種剛好 5 分', () => {
    expect(classify(s(6, 6, 5, 3)).chameleon).toBe(false)
    expect(classify(s(7, 5, 4, 4)).chameleon).toBe(false)
    expect(classify(s(7, 5, 5, 3)).chameleon).toBe(false)
    expect(classify(s(10, 5, 5, 0)).chameleon).toBe(false)
  })
})

describe('和舊版比對：20 分所有可能的分法', () => {
  const all = []
  for (let t = 0; t <= 20; t++)
    for (let p = 0; t + p <= 20; p++)
      for (let k = 0; t + p + k <= 20; k++) all.push(s(t, p, k, 20 - t - p - k))

  it('變色龍：舊版算的只拿掉差 3 分以上的；代表動物在沒同分時一樣，同分時舊版挑的那一種也在裡面', () => {
    for (const scores of all) {
      const old = legacy(ANIMALS.map((a) => scores[a]))
      const now = classify(scores)
      const values = ANIMALS.map((a) => scores[a])
      const spread = Math.max(...values) - Math.min(...values)
      expect(now.chameleon).toBe(old.isChameleon && spread <= 2)
      if (now.chameleon) expect(old.isChameleon).toBe(true)
      if (old.animal === null) expect(now.main).toEqual([])
      else if (now.main.length === 1) expect(now.main).toEqual([old.animal])
      else expect(now.main).toContain(old.animal)
    }
  })
})
