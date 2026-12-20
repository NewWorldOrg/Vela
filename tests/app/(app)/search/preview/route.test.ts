import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'

import type { RuleDraft } from '@/repository/rules'

const NAVIGATION = 'next/navigation'

const STOOD_IN = 'vela-stand-in:next/navigation'

registerHooks({
  resolve(specifier, context, next) {
    return specifier === NAVIGATION
      ? { url: STOOD_IN, shortCircuit: true }
      : next(specifier, context)
  },
  load(url, context, next) {
    return url === STOOD_IN
      ? {
          format: 'module',
          source: `export class SentTo extends Error {
             constructor(where) { super('sent to ' + where); this.where = where }
           }
           export const unstable_rethrow = (error) => {
             if (error instanceof SentTo) { throw error }
           }`,
          shortCircuit: true,
        }
      : next(url, context)
  },
})

const { SentTo } = (await import(NAVIGATION)) as {
  SentTo: new (where: string) => Error & { where: string }
}

const RULE = {
  id: '0d000000-0000-4000-8000-000000000001',
  name: '港町',
  priority: 3,
  enabled: true,
  marginBeforeSeconds: 0,
  marginAfterSeconds: 0,
  encodeWhenRecorded: false,
  terms: {
    q: '港町',
    fields: 'title',
    genres: [],
    subgenres: [],
    channels: [],
    days: [],
    marks: ['new'],
    excludedMarks: [],
    beyond: [],
  },
}

const PREVIEW = { takes: [], matched: 4 }

const store: {
  rules: 'listed' | 'down' | 'signedOut'
  preview: 'ok' | 'unauthenticated' | 'rejected' | 'down'
  weighed: { draft: RuleDraft; id?: string }[]
  listed: number
} = { rules: 'listed', preview: 'ok', weighed: [], listed: 0 }

mock.module('@/repository/rules', {
  namedExports: {
    listRules: async () => {
      store.listed += 1

      if (store.rules === 'down') {
        throw new Error('the API is not there')
      }

      if (store.rules === 'signedOut') {
        throw new SentTo('/login')
      }

      return { items: [RULE], total: 1 }
    },
    previewRule: async (draft: RuleDraft, id?: string) => {
      store.weighed.push({ draft, id })

      if (store.preview === 'down') {
        throw new Error('the API is not there')
      }

      if (store.preview === 'ok') {
        return { state: 'ok', data: PREVIEW }
      }

      return store.preview === 'unauthenticated'
        ? { state: 'unauthenticated' }
        : { state: 'rejected', message: 'チューナーを数えられません' }
    },
  },
})

const { GET } = await import('@/app/(app)/search/preview/route')

async function asked(query: string): Promise<unknown> {
  const url = new URL(`http://vela.test/search/preview?${query}`)
  const answer = await GET({ nextUrl: url } as Parameters<typeof GET>[0])

  assert.equal(answer.headers.get('cache-control'), 'no-store')

  return answer.json()
}

beforeEach(() => {
  store.rules = 'listed'
  store.preview = 'ok'
  store.weighed.length = 0
  store.listed = 0
})

test('the terms in the address are weighed as a new rule, without reading the rules', async () => {
  assert.deepEqual(await asked('q=%E6%98%9F'), {
    state: 'ok',
    preview: PREVIEW,
  })
  assert.equal(store.listed, 0)
  assert.equal(store.weighed.length, 1)
  assert.equal(store.weighed[0].id, undefined)
  assert.equal(store.weighed[0].draft.terms.q, '星')
})

test('a rule being edited is weighed as itself, with the marks only it holds', async () => {
  await asked(`q=%E6%98%9F&rule=${RULE.id}`)

  assert.equal(store.weighed[0].id, RULE.id)
  assert.equal(store.weighed[0].draft.terms.q, '星')
  assert.deepEqual(store.weighed[0].draft.terms.marks, ['new'])
  assert.equal(store.weighed[0].draft.priority, 3)
})

test('a rule that could not be read is not weighed as a new one', async () => {
  store.rules = 'down'

  assert.deepEqual(await asked(`q=%E6%98%9F&rule=${RULE.id}`), {
    state: 'unread',
    message:
      'ルールを読めなかったため、このルールは保存できません。開き直してください。',
  })
  assert.equal(store.weighed.length, 0)
})

test('what the API refused is said as the API said it', async () => {
  store.preview = 'rejected'

  assert.deepEqual(await asked('q=%E6%98%9F'), {
    state: 'unread',
    message: 'チューナーを数えられません',
  })
})

test('a session that ended is said as such', async () => {
  store.preview = 'unauthenticated'

  assert.deepEqual(await asked('q=%E6%98%9F'), {
    state: 'unread',
    message: 'サインインが切れているため、操作できませんでした。',
  })
})

test('a preview that never reached the API says to try later', async () => {
  store.preview = 'down'

  assert.deepEqual(await asked('q=%E6%98%9F'), {
    state: 'unread',
    message:
      '一致を見られませんでした。時間をおいてからもう一度お試しください。',
  })
})

test('terms that narrow nothing are not asked of the API', async () => {
  assert.deepEqual(await asked(''), {
    state: 'unread',
    message:
      '条件が絞り込みになっていないため、一致を見られませんでした。条件を 1 つ以上指定してください。',
  })
  assert.equal(store.listed, 0)
  assert.equal(store.weighed.length, 0)
})

test('a rule whose own terms narrow is weighed even when the address holds none', async () => {
  assert.deepEqual(await asked(`rule=${RULE.id}`), {
    state: 'ok',
    preview: PREVIEW,
  })
  assert.equal(store.weighed[0].draft.terms.q, '港町')
})

test('a session that ended while the rules were read goes to the sign-in, not to the rule that could not be read', async () => {
  store.rules = 'signedOut'

  await assert.rejects(
    GET({
      nextUrl: new URL(
        `http://vela.test/search/preview?q=%E6%98%9F&rule=${RULE.id}`,
      ),
    } as Parameters<typeof GET>[0]),
    (error: unknown) => error instanceof SentTo && error.where === '/login',
  )
  assert.equal(store.weighed.length, 0)
})
