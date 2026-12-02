import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { test } from 'node:test'

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
)

test('in forced colors every focused control is drawn with an outline in the system colour, outside any layer', async () => {
  const sheet = await readFile(path.join(ROOT, 'app/globals.css'), 'utf8')

  assert.match(
    sheet,
    /^@media \(forced-colors: active\) \{\n {2}:focus-visible \{\n {4}outline: 2px solid Highlight;\n {4}outline-offset: -2px;\n {2}\}\n\}/m,
  )
})
