import type { Metadata } from 'next'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { ScreenPlaceholder } from '@/app/_components/screen-placeholder'
import { Sentences } from '@/components/vela/sentences'

export const metadata: Metadata = { title: 'ページが見つかりません' }

export default function NotFound() {
  return (
    <div className="dot-grid flex min-h-dvh flex-col bg-bg">
      <ScreenPlaceholder usher="troubled">
        <b className="mb-1 block text-ui text-ink">ページが見つかりません</b>
        <Sentences>
          URL が間違っているか、すでに存在しないページです。
        </Sentences>
        <span className="mt-3 flex justify-center">
          <Button variant="tone" size="sm" asChild>
            <Link href="/library">ライブラリへ</Link>
          </Button>
        </span>
      </ScreenPlaceholder>
    </div>
  )
}
