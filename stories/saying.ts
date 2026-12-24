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
