const JOINS_WORDS = /\u2060/gu
const AFTER_PUNCTUATION = /(?<=[。、]) /gu

export function plain(text: string): string {
  return text
    .replace(JOINS_WORDS, '')
    .replace(/\s+/gu, ' ')
    .replace(AFTER_PUNCTUATION, '')
    .trim()
}

function saidBy(element: Element): string {
  return plain(element.textContent)
}

export function saying(
  text: string,
): (content: string, element: Element | null) => boolean {
  const wanted = plain(text)

  return (_, element) =>
    element !== null &&
    saidBy(element) === wanted &&
    ![...element.children].some((child) => saidBy(child) === wanted)
}

const SPACES = /[\s\u2060]/gu

export function called(text: string): (name: string) => boolean {
  const wanted = text.replace(SPACES, '')

  return (name) => name.replace(SPACES, '') === wanted
}

export function linesTaken(sentences: Element | null): number[] {
  return [...(sentences?.children ?? [])].map((sentence) =>
    Math.round(
      sentence.getBoundingClientRect().height /
        parseFloat(getComputedStyle(sentence).lineHeight),
    ),
  )
}

const HALF_A_LINE = 6

interface Line {
  said: string
  middle: number
}

function charactersOf(node: Text): Line[] {
  const range = document.createRange()

  return Array.from({ length: node.length }, (_, at) => {
    range.setStart(node, at)
    range.setEnd(node, at + 1)

    const box = range.getClientRects().item(0)

    return box
      ? { said: node.data[at], middle: (box.top + box.bottom) / 2 }
      : undefined
  }).filter((one) => one !== undefined)
}

export function linesOf(element: Element): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const lines: Line[] = []

  while (walker.nextNode()) {
    for (const one of charactersOf(walker.currentNode as Text)) {
      const last = lines.at(-1)

      if (last && Math.abs(last.middle - one.middle) < HALF_A_LINE) {
        last.said += one.said
      } else {
        lines.push(one)
      }
    }
  }

  return lines.map(({ said }) => plain(said))
}
