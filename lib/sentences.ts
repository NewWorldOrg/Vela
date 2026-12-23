const JAPANESE = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}]'

const UNQUOTED = '[^「」『』]'
const STILL_QUOTED = `(?:${UNQUOTED}|[「『]${UNQUOTED}*[」』])*[」』]`
const AFTER_A_SENTENCE = new RegExp(
  `(?<=。[)）]*)(?![)）]|${STILL_QUOTED})|(?<=\\n)`,
  'u',
)
const ENDS_A_SENTENCE = /。[)）]*\s*$|\n$/u
const LINE_FEED = /\n$/u

const NOUN_ENDS = '[\\p{Script=Han}\\p{Script=Katakana}ー]'
const UNIT = '[A-Za-z%]{1,4}(?![A-Za-z])'
const HELD_SPACE = new RegExp(
  `(?<=[\\p{Script=Latin}\\p{Nd}%)]) (?=${JAPANESE})` +
    `|(?<=${NOUN_ENDS}) (?=\\p{Nd})` +
    `|(?<=\\p{Nd}) (?=${UNIT})`,
  'gu',
)
const AT_THE_START = new RegExp(`^ (?=${JAPANESE}|${UNIT})`, 'u')
const RANGE = /(?<=\d)( ?)〜\1(?=\d)/gu
const BETWEEN_LATIN_NAMES =
  /(?<=[\p{Script=Latin}\p{Nd}]・)(?=[\p{Script=Latin}\p{Nd}])/gu

const STARTS_A_WORD =
  '[\\p{Script=Han}\\p{Script=Katakana}\\p{Script=Latin}\\p{Nd}「『(]'
const STAYS_INSIDE_A_WORD = 'りきしいちみびぎけれえべせめげねおごっ'
const PHRASE_ENDS = new RegExp(
  `(?<=\\p{Script=Hiragana})(?<![${STAYS_INSIDE_A_WORD}]|\\d\\sか)(?=${STARTS_A_WORD})` +
    `|(?<=[)」』])(?=${STARTS_A_WORD})`,
  'u',
)

const NO_BREAK_SPACE = '\u00a0'
const WORD_JOINER = '\u2060'

function held(text: string, followsAThing: boolean): string {
  const kept = text
    .replace(HELD_SPACE, NO_BREAK_SPACE)
    .replace(RANGE, (_, space: string) => {
      const glue = space ? NO_BREAK_SPACE : WORD_JOINER

      return `${glue}〜${glue}`
    })
    .replace(BETWEEN_LATIN_NAMES, WORD_JOINER)

  return followsAThing ? kept.replace(AT_THE_START, NO_BREAK_SPACE) : kept
}

function joined<T>(pieces: readonly (string | T)[]): (string | T)[] {
  const whole: (string | T)[] = []

  for (const piece of pieces) {
    const last = whole.at(-1)

    if (typeof piece === 'string' && typeof last === 'string') {
      whole[whole.length - 1] = last + piece
    } else {
      whole.push(piece)
    }
  }

  return whole.map((piece, at) =>
    typeof piece === 'string' ? held(piece, at > 0) : piece,
  )
}

interface Part<T> {
  part: string | T
  endsASentence: boolean
}

function partsOf<T>(
  piece: string | T,
  textOf: (piece: T) => string,
): Part<T>[] {
  if (typeof piece !== 'string') {
    return [{ part: piece, endsASentence: ENDS_A_SENTENCE.test(textOf(piece)) }]
  }

  return piece.split(AFTER_A_SENTENCE).map((part) => ({
    part: part.replace(LINE_FEED, ''),
    endsASentence: ENDS_A_SENTENCE.test(part),
  }))
}

function saysSomething<T>(sentence: readonly (string | T)[]): boolean {
  return sentence.some((one) => typeof one !== 'string' || one.trim() !== '')
}

export function sentencesOf<T>(
  pieces: readonly (string | T)[],
  textOf: (piece: T) => string = () => '',
): (string | T)[][] {
  const sentences: (string | T)[][] = [[]]

  for (const { part, endsASentence } of joined(pieces).flatMap((piece) =>
    partsOf(piece, textOf),
  )) {
    const sentence = sentences.at(-1)
    const drawn =
      typeof part === 'string' && sentence?.length === 0
        ? part.trimStart()
        : part

    if (drawn !== '') {
      sentence?.push(drawn)
    }

    if (endsASentence) {
      sentences.push([])
    }
  }

  return sentences.filter(saysSomething)
}

export function phrasesOf(sentence: string): string[] {
  return sentence.split(PHRASE_ENDS)
}
