import { Children, Fragment, isValidElement, type ReactNode } from 'react'

import { phrasesOf, sentencesOf } from '@/lib/sentences'

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return `${node}`
  }

  if (Array.isArray(node)) {
    return node.map(textOf).join('')
  }

  if (
    !isValidElement<{ children?: ReactNode }>(node) ||
    'data-as-written' in node.props
  ) {
    return ''
  }

  return textOf(node.props.children)
}

function withBreaks(piece: ReactNode): ReactNode {
  if (typeof piece !== 'string') {
    return piece
  }

  return phrasesOf(piece).map((phrase, at) => (
    <Fragment key={at}>
      {at > 0 && <wbr />}
      {phrase}
    </Fragment>
  ))
}

export function Phrases({ children }: { children: string }) {
  return (
    <span className="breaks-at-phrases">
      {sentencesOf([children])
        .flat()
        .map((piece, at) => (
          <Fragment key={at}>{withBreaks(piece)}</Fragment>
        ))}
    </span>
  )
}

export function Sentences({ children }: { children: ReactNode }) {
  const pieces = Children.toArray(children).map((one) =>
    typeof one === 'number' ? `${one}` : one,
  )

  if (!pieces.some((one) => typeof one === 'string')) {
    return children
  }

  return (
    <span data-slot="sentences" className="block breaks-at-phrases">
      {sentencesOf(pieces, textOf).map((sentence, at) => (
        <span key={at} className="block">
          {sentence.map((piece, place) => (
            <Fragment key={place}>{withBreaks(piece)}</Fragment>
          ))}
        </span>
      ))}
    </span>
  )
}
