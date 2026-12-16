import type { Genre } from '@/repository/programs'

export const GENRES: Record<number, { slug: Genre; label: string }> = {
  0: { slug: 'news', label: 'ニュース/報道' },
  1: { slug: 'sports', label: 'スポーツ' },
  2: { slug: 'info', label: '情報/ワイドショー' },
  3: { slug: 'drama', label: 'ドラマ' },
  4: { slug: 'music', label: '音楽' },
  5: { slug: 'variety', label: 'バラエティ' },
  6: { slug: 'movie', label: '映画' },
  7: { slug: 'anime', label: 'アニメ/特撮' },
  8: { slug: 'doc', label: 'ドキュメンタリー/教養' },
  9: { slug: 'other', label: '劇場/公演' },
  10: { slug: 'other', label: '趣味/教育' },
  11: { slug: 'other', label: '福祉' },
}

export const GENRE_OTHER: { slug: Genre; label: string } = {
  slug: 'other',
  label: 'その他',
}

export function genreOfLabel(label: string): Genre | undefined {
  const slug = Object.values(GENRES).find((one) => one.label === label)?.slug

  return slug === 'other' ? undefined : slug
}
