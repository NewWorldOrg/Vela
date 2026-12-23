import assert from 'node:assert/strict'
import { test } from 'node:test'

import { phrasesOf, sentencesOf } from '@/lib/sentences'

const NO_BREAK_SPACE = '\u00a0'
const WORD_JOINER = '\u2060'

test('a sentence ends after its full stop, and never at a comma', () => {
  assert.deepEqual(
    sentencesOf([
      '長さで見つけた所を正解とする。その番組を使わずに学習した結果が、同じ所を答えたかを数える。',
    ]),
    [
      ['長さで見つけた所を正解とする。'],
      ['その番組を使わずに学習した結果が、同じ所を答えたかを数える。'],
    ],
  )
})

test('text with no full stop at its end is still a sentence of its own', () => {
  assert.deepEqual(sentencesOf(['ボタンを出す。既定は中、範囲は小から大']), [
    ['ボタンを出す。'],
    ['既定は中、範囲は小から大'],
  ])
})

test('a full stop inside quotation marks does not end the sentence', () => {
  assert.deepEqual(sentencesOf(['「終わりました。」と出る。次へ進む。']), [
    ['「終わりました。」と出る。'],
    ['次へ進む。'],
  ])
})

test('a closing parenthesis stays with the sentence it closes', () => {
  assert.deepEqual(sentencesOf(['一覧に戻る(消えません。)次へ進む。']), [
    ['一覧に戻る(消えません。)'],
    ['次へ進む。'],
  ])
})

test('strings that stand next to each other are read as one text', () => {
  assert.deepEqual(
    sentencesOf(['3', ' 件を削除しました。', '元に戻せません。']),
    [[`3${NO_BREAK_SPACE}件を削除しました。`], ['元に戻せません。']],
  )
})

test('something that is not text stays in the sentence it was written in', () => {
  const link = { to: 'somewhere' }

  assert.deepEqual(
    sentencesOf<typeof link>(['設定の', link, ' を開き、', link, '。', link]),
    [['設定の', link, `${NO_BREAK_SPACE}を開き、`, link, '。'], [link]],
  )
})

test('a figure or a Latin word keeps the word that follows it', () => {
  assert.deepEqual(sentencesOf(['90 秒の所が 4 か所、CM は Carina と同じ']), [
    [
      `90${NO_BREAK_SPACE}秒の所が 4${NO_BREAK_SPACE}か所、` +
        `CM${NO_BREAK_SPACE}は Carina${NO_BREAK_SPACE}と同じ`,
    ],
  ])
})

test('a noun keeps the figure that follows it, and a particle does not', () => {
  assert.deepEqual(sentencesOf(['候補の第 4 版と録画 12 本が 2 件']), [
    [
      `候補の第${NO_BREAK_SPACE}4${NO_BREAK_SPACE}版と` +
        `録画${NO_BREAK_SPACE}12${NO_BREAK_SPACE}本が 2${NO_BREAK_SPACE}件`,
    ],
  ])
  assert.deepEqual(sentencesOf(['サーバー 3 台']), [
    [`サーバー${NO_BREAK_SPACE}3${NO_BREAK_SPACE}台`],
  ])
})

test('a figure keeps its unit, written in Latin letters too', () => {
  const figure = { value: 7.7 }

  assert.deepEqual(sentencesOf(['閾値は 17.1 dB、空きは 4 GB']), [
    [`閾値は 17.1${NO_BREAK_SPACE}dB、空きは 4${NO_BREAK_SPACE}GB`],
  ])
  assert.deepEqual(sentencesOf<typeof figure>(['観測は ', figure, ' dB']), [
    ['観測は ', figure, `${NO_BREAK_SPACE}dB`],
  ])
  assert.deepEqual(sentencesOf(['Windows 11 Chrome で開く']), [
    [`Windows 11 Chrome${NO_BREAK_SPACE}で開く`],
  ])
})

test('a range of figures is kept in one piece', () => {
  assert.deepEqual(sentencesOf(['確からしさ(0〜1)']), [
    [`確からしさ(0${WORD_JOINER}〜${WORD_JOINER}1)`],
  ])
  assert.deepEqual(sentencesOf(['値は 1 〜 9 です。']), [
    [`値は 1${NO_BREAK_SPACE}〜${NO_BREAK_SPACE}9${NO_BREAK_SPACE}です。`],
  ])
})

test('names in Latin letters joined by a middle dot are kept in one piece', () => {
  assert.deepEqual(sentencesOf(['CM・OP・ED の検出と OP・ED の学習']), [
    [
      `CM・${WORD_JOINER}OP・${WORD_JOINER}ED${NO_BREAK_SPACE}の検出と ` +
        `OP・${WORD_JOINER}ED${NO_BREAK_SPACE}の学習`,
    ],
  ])
  assert.deepEqual(sentencesOf(['予約・録画・視聴']), [['予約・録画・視聴']])
})

test('a quotation that goes on after a full stop is not cut in two', () => {
  assert.deepEqual(
    sentencesOf([
      '通知ルール「冬の海。灯台守」「留守の週」も削除します。元に戻せません。',
    ]),
    [
      ['通知ルール「冬の海。灯台守」「留守の週」も削除します。'],
      ['元に戻せません。'],
    ],
  )
  assert.deepEqual(sentencesOf(['保存しました。「冬の海」を開く。']), [
    ['保存しました。'],
    ['「冬の海」を開く。'],
  ])
})

test('a quotation that holds another after its full stop is not cut in two', () => {
  assert.deepEqual(
    sentencesOf([
      'ルール「冬の海。連続ドラマ「灯台守」『第 3 夜』」も削除します。元に戻せません。',
    ]),
    [
      [
        'ルール「冬の海。連続ドラマ「灯台守」『第\u00a03\u00a0夜』」も削除します。',
      ],
      ['元に戻せません。'],
    ],
  )
})

test('something that is not text ends the sentence when its own text does', () => {
  const bold = { says: '保存しました。' }

  assert.deepEqual(
    sentencesOf<typeof bold>([bold, '反映は次の回から。'], (one) => one.says),
    [[bold], ['反映は次の回から。']],
  )
})

test('a line feed starts a new line, and is not drawn itself', () => {
  assert.deepEqual(sentencesOf(['中断。\n見られる部分あり\n残り 3 分']), [
    ['中断。'],
    ['見られる部分あり'],
    [`残り 3${NO_BREAK_SPACE}分`],
  ])
})

test('a space between two sentences is not drawn', () => {
  assert.deepEqual(sentencesOf(['一つ目。 二つ目。']), [
    ['一つ目。'],
    ['二つ目。'],
  ])
})

test('nothing but space makes no sentence', () => {
  assert.deepEqual(sentencesOf(['元に戻せません。', ' ']), [
    ['元に戻せません。'],
  ])
  assert.deepEqual(sentencesOf([]), [])
})

test('a sentence may break where a new word follows the end of a phrase', () => {
  assert.deepEqual(phrasesOf('この端末は次のリクエストから 401 になります。'), [
    'この',
    '端末は',
    '次の',
    'リクエストから 401 になります。',
  ])
  assert.deepEqual(
    phrasesOf('このスキャンの差分はもう保持されていないため、'),
    ['この', 'スキャンの', '差分はもう', '保持されていないため、'],
  )
})

test('a word written in kanji and kana stays whole', () => {
  assert.deepEqual(phrasesOf('何も書き換えられていません。'), [
    '何も',
    '書き換えられていません。',
  ])
  assert.deepEqual(phrasesOf('取り消してください。'), ['取り消してください。'])
  assert.deepEqual(phrasesOf('お試しください。'), ['お試しください。'])
})

test('a sentence may break after a closing bracket', () => {
  assert.deepEqual(
    phrasesOf('設定の種別(地上波)と検出結果(衛星)が一致しません。'),
    ['設定の', '種別(地上波)と', '検出結果(衛星)が', '一致しません。'],
  )
})

test('a counter written with か stays with what it counts', () => {
  assert.deepEqual(phrasesOf('シリーズは 4\u00a0か所まで数える。'), [
    'シリーズは 4\u00a0か所まで',
    '数える。',
  ])
})
