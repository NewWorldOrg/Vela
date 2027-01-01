import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const [out, theme, ...names] = process.argv.slice(2)
const index = JSON.parse(readFileSync('storybook-static/index.json', 'utf8')).entries
const browser = await chromium.launch()
for (const asked of names) {
  const [title, name, size = '1440x900'] = asked.split('|')
  const one = Object.values(index).find((e) => e.title.endsWith(title) && e.name.replace(/\s/g, '') === name.replace(/[\s_]/g, ''))
  if (!one) { console.log('none', asked, Object.values(index).filter((e)=>e.title.endsWith(title)).map(e=>e.name).join(' / ').slice(0,3000)); continue }
  const [width, height] = size.split('x').map(Number)
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600, isMobile: width < 600 })
  await page.goto(`http://127.0.0.1:6217/iframe.html?id=${one.id}&viewMode=story&theme=${theme}`)
  await page.waitForTimeout(3500)
  await page.screenshot({ path: `${out}/${name}-${theme}-${width}.png` })
  await page.close()
  console.log(name)
}
await browser.close()
