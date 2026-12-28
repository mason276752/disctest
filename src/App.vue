<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { questions } from './data/questions.js'
import { ANIMAL } from './data/animals.js'
import { ANIMALS, classify, tally } from './score.js'
import { buildResult, isUnlocked, loadSent, enabled as reportEnabled } from './report.js'
import ReportForm from './components/ReportForm.vue'

const N = questions.length
const STORE = 'disctest:answers'

// 結果的網址：?a= 後面是 20 個 1 或 2，依序是每組選第一句還是第二句。可以存起來或分享給別人。
const fromCode = (code) => (/^[12]{20}$/.test(code ?? '') ? [...code].map((c) => Number(c) - 1) : null)
const toCode = (list) => list.map((c) => c + 1).join('')

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE))
    if (Array.isArray(saved) && saved.length === N && saved.every((c) => c === null || c === 0 || c === 1)) return saved
  } catch {
    // 沒存過，或存的東西壞了
  }
  return Array(N).fill(null)
}

const saved = loadSaved()
const fromUrl = fromCode(new URLSearchParams(location.search).get('a'))
// 打開別人分享的結果：只看，不蓋掉自己作答的進度。
const viewingShared = ref(!!fromUrl && toCode(fromUrl) !== toCode(saved))
const answers = ref(fromUrl ?? saved)
const view = ref(fromUrl ? 'result' : 'intro')

const answered = computed(() => answers.value.filter((c) => c !== null).length)
const complete = computed(() => answered.value === N)

watch(
  answers,
  (list) => {
    if (!viewingShared.value) localStorage.setItem(STORE, JSON.stringify(list))
  },
  { deep: true },
)

function setUrl(code) {
  const url = new URL(location.href)
  if (code) url.searchParams.set('a', code)
  else url.searchParams.delete('a')
  history.replaceState(null, '', url)
}

// ---------- 作答 ----------
const current = ref(0)
const pair = computed(() => questions[current.value])
let advance = 0

function firstUnanswered(from = 0) {
  const after = answers.value.findIndex((c, i) => i >= from && c === null)
  return after >= 0 ? after : answers.value.indexOf(null)
}

// 離開別人分享的結果，回到自己的答案。
function leaveShared() {
  if (!viewingShared.value) return
  viewingShared.value = false
  answers.value = loadSaved()
}

function home() {
  clearTimeout(advance)
  leaveShared()
  setUrl(null)
  view.value = 'intro'
}

function start({ fresh = false } = {}) {
  clearTimeout(advance)
  leaveShared()
  if (fresh) answers.value = Array(N).fill(null)
  confirmRetake.value = false
  setUrl(null)
  current.value = Math.max(0, firstUnanswered())
  view.value = 'quiz'
  window.scrollTo({ top: 0 })
}

function choose(i) {
  answers.value[current.value] = i
  clearTimeout(advance)
  // 讓選到的那一句亮一下再換題。
  advance = setTimeout(() => {
    const next = firstUnanswered(current.value + 1)
    if (next < 0) finish()
    else current.value = next
  }, 220)
}

function go(step) {
  clearTimeout(advance)
  const to = current.value + step
  if (to >= 0 && to < N) current.value = to
}

function finish() {
  if (!complete.value) return
  setUrl(toCode(answers.value))
  view.value = 'result'
  window.scrollTo({ top: 0 })
}

function onKey(e) {
  if (view.value !== 'quiz' || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === '1' || e.key === '2') choose(Number(e.key) - 1)
  else if (e.key === 'ArrowLeft') go(-1)
  else if (e.key === 'ArrowRight' && answers.value[current.value] !== null) go(1)
  else return
  e.preventDefault()
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))

// ---------- 結果 ----------
const scores = computed(() => tally(questions, answers.value))
const verdict = computed(() => classify(scores.value))
// 結果頁的主角：代表動物；四種都 5 分時是變色龍。
const heroes = computed(() => (verdict.value.main.length ? verdict.value.main : ['chameleon']))
// 下面一個一個說明：代表動物，再加上變色龍（如果有）。
const details = computed(() => {
  const list = [...verdict.value.main]
  if (verdict.value.chameleon) list.push('chameleon')
  return list
})
const top = computed(() => Math.max(...ANIMALS.map((a) => scores.value[a])))

// ---------- 完整版報告（VITE_REPORT_API 有設定才有這一關） ----------
// 基礎報告：代表動物、四種動物的分數、代表動物的說明。完整版再加上強項、要注意、怎麼相處，和下面五種動物的完整說明。
// 自己的結果要這一份答案送出成功過才解鎖；別人分享的只看得到基礎報告。沒開送出功能時一律是完整版。
const reportResult = computed(() => buildResult(scores.value, verdict.value))
const sentCode = ref(loadSent())
const unlocked = computed(() =>
  isUnlocked({ enabled: reportEnabled, shared: viewingShared.value, sent: sentCode.value, code: toCode(answers.value) }),
)
const fullItems = computed(() => [
  '你的強項',
  '要注意的地方',
  `和${details.value.map((a) => ANIMAL[a].name).join('、')}相處的方法`,
  '五種動物的完整說明',
])

// 送出成功：馬上解鎖，捲到剛出現的內容（第一個代表動物的說明）。
const gridEl = ref(null)
function onSent(code) {
  const was = unlocked.value
  sentCode.value = code
  if (was) return
  nextTick(() => {
    const el = gridEl.value?.querySelector('.detail')
    if (!el) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    // 鍵盤和螢幕閱讀器的焦點也跟過去（送出按鈕已經不見了）。
    el.setAttribute('tabindex', '-1')
    el.focus({ preventScroll: true })
  })
}
const ranked = computed(() => [...ANIMALS].sort((x, y) => scores.value[y] - scores.value[x]))

const names = (list) => list.map((a) => ANIMAL[a].name).join('和')
const reason = computed(() => {
  const { main, reason: why } = verdict.value
  if (why === 'flat') return '四種都是 5 分，沒有特別突出的一種，所以是變色龍。'
  const first = main.length > 1
    ? `${names(main)}同為 ${top.value} 分最高，兩種特質一樣明顯。`
    : `${ANIMAL[main[0]].name} ${top.value} 分最高。`
  if (why === 'close') {
    const low = Math.min(...ANIMALS.map((a) => scores.value[a]))
    return `${first}四種分數都在 ${low} 到 ${top.value} 分之間，很平均，所以也有變色龍的特質。`
  }
  return first
})

const toast = ref('')
let toastTimer = 0
function say(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2200)
}

async function share() {
  const url = location.href
  const text = `我的代表動物是${names(heroes.value)}`
  if (navigator.share) {
    try {
      await navigator.share({ title: '動物性格測驗', text, url })
    } catch {
      // 取消分享
    }
    return
  }
  try {
    await navigator.clipboard.writeText(url)
    say('已複製結果的連結')
  } catch {
    say('複製失敗，請直接複製網址列')
  }
}

// 自己的結果按「重新測驗」要再按一次確認，免得不小心清掉答案。
const confirmRetake = ref(false)
function retake() {
  if (viewingShared.value) return home()
  if (!confirmRetake.value) {
    confirmRetake.value = true
    return
  }
  start({ fresh: true })
}
</script>

<template>
  <div class="app">
    <header class="top">
      <a class="brand" href="./" @click.prevent="home()">
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="#ea580c" />
          <ellipse cx="16" cy="20.5" rx="6.2" ry="5.2" fill="#fff" />
          <circle cx="8.6" cy="13.6" r="2.6" fill="#fff" />
          <circle cx="12.9" cy="9.2" r="2.7" fill="#fff" />
          <circle cx="19.1" cy="9.2" r="2.7" fill="#fff" />
          <circle cx="23.4" cy="13.6" r="2.6" fill="#fff" />
        </svg>
        <span>動物性格測驗</span>
      </a>
      <span v-if="view === 'quiz'" class="count">{{ current + 1 }} / {{ N }}</span>
    </header>

    <!-- ---------- 開始 ---------- -->
    <main v-if="view === 'intro'" class="intro">
      <h1>你是哪一種動物？</h1>
      <p class="lead">
        20 組句子、約 3 分鐘。每組兩句，選比較像你的那一句，看你最像老虎、孔雀、無尾熊、貓頭鷹裡的哪一種；四種都很平均的話，你就是變色龍。
      </p>

      <div class="animals">
        <div v-for="a in [...ANIMALS, 'chameleon']" :key="a" class="animal panel" :style="{ '--c': ANIMAL[a].color }">
          <span class="emoji" aria-hidden="true">{{ ANIMAL[a].emoji }}</span>
          <h3>{{ ANIMAL[a].name }} <small>{{ ANIMAL[a].kind }}</small></h3>
          <p>{{ ANIMAL[a].tagline }}</p>
        </div>
      </div>

      <div class="actions">
        <template v-if="answered === 0">
          <button class="btn primary big" @click="start()">開始測驗 →</button>
        </template>
        <template v-else-if="complete">
          <button class="btn primary big" @click="finish()">看上次的結果 →</button>
          <button class="btn big" @click="start({ fresh: true })">重新測驗</button>
        </template>
        <template v-else>
          <button class="btn primary big" @click="start()">繼續作答（已答 {{ answered }} 組）→</button>
          <button class="btn big" @click="start({ fresh: true })">從頭開始</button>
        </template>
      </div>
      <p class="note">憑第一直覺選就好，兩句都像或都不像時，選「比較」像的那一句。<template v-if="reportEnabled">答案在你的瀏覽器裡計算，不用填資料就能看基礎報告；想看完整版報告，再到結果頁填暱稱和 Email 送出。</template><template v-else>不用填任何個人資料，答案只在你的瀏覽器裡計算，不會上傳。</template></p>
    </main>

    <!-- ---------- 作答 ---------- -->
    <main v-else-if="view === 'quiz'" class="quiz">
      <div class="progress" role="progressbar" :aria-valuenow="answered" aria-valuemin="0" :aria-valuemax="N" aria-label="已作答">
        <span :style="{ width: `${(answered / N) * 100}%` }"></span>
      </div>

      <section class="card panel" :key="current">
        <p class="qnum">第 {{ current + 1 }} 組</p>
        <h2 class="qtext">哪一句比較像你？</h2>

        <div class="options" role="group" aria-label="哪一句比較像你？">
          <button
            v-for="(o, i) in pair"
            :key="i"
            class="option"
            :aria-pressed="answers[current] === i"
            @click="choose(i)"
          >
            <span class="key" aria-hidden="true">{{ i + 1 }}</span>
            <span>{{ o.text }}</span>
          </button>
        </div>
      </section>

      <nav class="steps">
        <button class="btn" :disabled="current === 0" @click="go(-1)">← 上一組</button>
        <button v-if="complete" class="btn primary" @click="finish()">看結果 →</button>
        <button v-else class="btn" :disabled="answers[current] === null || current === N - 1" @click="go(1)">下一組 →</button>
      </nav>
      <p class="note keys">鍵盤：按 1 或 2 選句子，← → 換題。</p>
    </main>

    <!-- ---------- 結果 ---------- -->
    <main v-else class="result">
      <p v-if="viewingShared" class="shared panel">
        這是別人分享的測驗結果。<button class="link" @click="home()">我也來測 →</button>
      </p>

      <section class="hero panel">
        <div class="faces" aria-hidden="true">
          <span v-for="a in heroes" :key="a" class="face" :style="{ '--c': ANIMAL[a].color }">{{ ANIMAL[a].emoji }}</span>
        </div>
        <div>
          <p class="kicker">{{ viewingShared ? '這位朋友' : '你' }}的代表動物</p>
          <h1>{{ heroes.map((a) => ANIMAL[a].name).join('＋') }}</h1>
          <p class="kinds">{{ heroes.map((a) => ANIMAL[a].kind).join('＋') }}</p>
          <p v-if="verdict.chameleon && verdict.main.length" class="also">
            🦎 分數很平均，也有<strong>變色龍</strong>的特質
          </p>
        </div>
      </section>

      <section ref="gridEl" class="grid">
        <div class="panel block">
          <h2>四種動物的分數</h2>
          <ul class="bars">
            <li v-for="a in ranked" :key="a" :style="{ '--c': ANIMAL[a].color }">
              <span class="label"><span aria-hidden="true">{{ ANIMAL[a].emoji }}</span> {{ ANIMAL[a].name }}</span>
              <span class="track"><span :style="{ width: `${(scores[a] / N) * 100}%` }"></span></span>
              <span class="value">{{ scores[a] }} 分</span>
            </li>
          </ul>
          <p class="why">{{ reason }}</p>
        </div>

        <div v-for="a in details" :key="a" class="panel block detail" :style="{ '--c': ANIMAL[a].color }">
          <h2 class="dname"><span aria-hidden="true">{{ ANIMAL[a].emoji }}</span> {{ ANIMAL[a].name }} <small>{{ ANIMAL[a].kind }}</small></h2>
          <p class="tagline">{{ ANIMAL[a].tagline }}</p>
          <p class="desc">{{ ANIMAL[a].text }}</p>
          <template v-if="unlocked">
            <h3>強項</h3>
            <ul class="list"><li v-for="t in ANIMAL[a].strengths" :key="t">{{ t }}</li></ul>
            <h3>要注意</h3>
            <ul class="list"><li v-for="t in ANIMAL[a].watch" :key="t">{{ t }}</li></ul>
            <h3>和{{ ANIMAL[a].name }}相處</h3>
            <ul class="list"><li v-for="t in ANIMAL[a].along" :key="t">{{ t }}</li></ul>
          </template>
        </div>
      </section>

      <ReportForm
        v-if="reportEnabled && !viewingShared"
        :code="toCode(answers)"
        :result="reportResult"
        :items="fullItems"
        :unlocked="unlocked"
        @sent="onSent"
      />
      <section v-else-if="reportEnabled" class="report panel compact">
        <p class="report-line">🔒 完整版報告只有做測驗的本人看得到。<button class="link" @click="home()">我也來測 →</button></p>
      </section>

      <div class="actions">
        <button v-if="!viewingShared" class="btn primary" @click="share()">分享結果</button>
        <button v-if="!viewingShared" class="btn" @click="start()">檢查我的答案</button>
        <button class="btn" @click="retake()">{{ viewingShared ? '我也來測' : confirmRetake ? '確定要清掉答案重測？' : '重新測驗' }}</button>
      </div>

      <section class="others">
        <h2>五種動物</h2>
        <p class="lead">每個人身上都有這幾種特質，只是比例不同。知道身邊的人是哪一種，也比較知道怎麼和他相處。</p>
        <div class="types">
          <template v-for="a in [...ANIMALS, 'chameleon']" :key="a">
            <details v-if="unlocked" class="type panel" :class="{ mine: heroes.includes(a) }">
              <summary>
                <span class="tname"><span aria-hidden="true">{{ ANIMAL[a].emoji }}</span> {{ ANIMAL[a].name }} <small>{{ ANIMAL[a].kind }}</small></span>
                <span class="ttag">{{ ANIMAL[a].tagline }}</span>
              </summary>
              <p>{{ ANIMAL[a].text }}</p>
              <p><strong>強項：</strong>{{ ANIMAL[a].strengths.join('、') }}</p>
              <p><strong>和他相處：</strong>{{ ANIMAL[a].along.join('；') }}</p>
            </details>
            <!-- 還沒解鎖：只有一行摘要，不能點開 -->
            <div v-else class="type panel" :class="{ mine: heroes.includes(a) }">
              <div class="tsum">
                <span class="tname"><span aria-hidden="true">{{ ANIMAL[a].emoji }}</span> {{ ANIMAL[a].name }} <small>{{ ANIMAL[a].kind }}</small></span>
                <span class="ttag">{{ ANIMAL[a].tagline }}</span>
              </div>
            </div>
          </template>
        </div>
      </section>
    </main>

    <footer>
      動物性格測驗 · 以常見的 PDP 動物性格分類為架構的簡易版，不是官方測驗，結果僅供參考 ·
      <a href="../">更多工具</a> ·
      <a href="https://github.com/mason276752/disctest">GitHub 原始碼</a>
    </footer>

    <div class="toast" :class="{ show: toast }" role="status" aria-live="polite">{{ toast }}</div>
  </div>
</template>
