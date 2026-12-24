const JAPANESE = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}]'

const PUNCTUATED = /(?<=。[)）]*)(?![)）」』])|(?<=[、\n])/u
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
  ends?: 'clause' | 'sentence'
}

function partsOf<T>(
  piece: string | T,
  textOf: (piece: T) => string,
): Part<T>[] {
  if (typeof piece !== 'string') {
    return [
      {
        part: piece,
        ends: ENDS_A_SENTENCE.test(textOf(piece)) ? 'sentence' : undefined,
      },
    ]
  }

  return piece.split(PUNCTUATED).map((part) => ({
    part: part.replace(LINE_FEED, ''),
    ends: ENDS_A_SENTENCE.test(part)
      ? 'sentence'
      : part.endsWith('、')
        ? 'clause'
        : undefined,
  }))
}

function saysSomething<T>(clause: readonly (string | T)[]): boolean {
  return clause.some((one) => typeof one !== 'string' || one.trim() !== '')
}

export function sentencesOf<T>(
  pieces: readonly (string | T)[],
  textOf: (piece: T) => string = () => '',
): (string | T)[][][] {
  const sentences: (string | T)[][][] = [[[]]]

  for (const { part, ends } of joined(pieces).flatMap((piece) =>
    partsOf(piece, textOf),
  )) {
    const clause = sentences.at(-1)?.at(-1)
    const drawn =
      typeof part === 'string' && clause?.length === 0 ? part.trimStart() : part

    if (drawn !== '') {
      clause?.push(drawn)
    }

    if (ends === 'clause') {
      sentences.at(-1)?.push([])
    }

    if (ends === 'sentence') {
      sentences.push([[]])
    }
  }

  return sentences
    .map((clauses) => clauses.filter(saysSomething))
    .filter((clauses) => clauses.length > 0)
}

export function phrasesOf(clause: string): string[] {
  return clause.split(PHRASE_ENDS)
}
