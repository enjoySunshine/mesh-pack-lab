'use strict'

// Real-browser verification of the workbench page with headless Chromium.
// Run while tools/serve.js is serving public/ on PORT (default 8080).

import { chromium } from 'playwright-core'

const base = process.env.BASE_URL || 'http://localhost:8080/'
const executablePath = process.env.CHROMIUM_PATH

const text = async (page, id) => page.locator(`#${id}`).textContent()
const assert = (condition, message) => {
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`)
}

const main = async () => {
  const browser = await chromium.launch(executablePath ? { executablePath } : {})
  const page = await browser.newPage()
  const consoleErrors = []
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => consoleErrors.push(String(err)))

  await page.goto(base, { waitUntil: 'networkidle' })

  // ---- line 1: volume + STL ----------------------------------------------
  assert(await text(page, 'line-volume') === '4121.941740785848', `volume row: ${await text(page, 'line-volume')}`)
  assert(await text(page, 'line-stl-faces') === '960', 'STL face count')
  assert(await text(page, 'line-stl') === '48084', 'STL byte count')

  // ---- line 2: OBJ 482/960, 3MF 2880 --------------------------------------
  assert(await text(page, 'line-obj-v') === '482', 'OBJ vertices')
  assert(await text(page, 'line-obj-f') === '960', 'OBJ faces')
  assert(await text(page, 'line-3mf-v') === '2880', '3MF vertices')

  // ---- footer: box --------------------------------------------------------
  assert(await text(page, 'footer-box-volume') === '800.0000000000001', 'box volume')
  assert(await text(page, 'footer-box-faces') === '12', 'box faces')
  assert(await text(page, 'footer-box-vertices') === '8', 'box vertices')
  console.log('data rows + footer OK')

  // ---- canvas is actually drawing the sphere ------------------------------
  const canvas = page.locator('#viewer')
  const box = await canvas.boundingBox()
  const before = await canvas.screenshot()
  const nonBlank = await page.evaluate(() => {
    const c = document.getElementById('viewer')
    const ctx = c.getContext('2d')
    const data = ctx.getImageData(0, 0, c.width, c.height).data
    let lit = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) lit++
    return lit
  })
  assert(nonBlank > 5000, `canvas should show the sphere, only ${nonBlank} opaque pixels`)
  assert(box.width > 200 && box.height > 200, 'canvas has real size')

  // drag rotation should not throw and should keep painting
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 40, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(120)
  const after = await canvas.screenshot()
  assert(after.equals(before) === false, 'sphere view changed after drag')
  console.log('viewer rendering + drag rotation OK')

  // ---- benchmark: seven runs, median of five, half threshold --------------
  await page.click('#run-benchmark')
  await page.waitForFunction(() => !document.getElementById('time-new').textContent.includes('未测'))
  const verdictClass = await page.locator('#time-verdict').getAttribute('class')
  const verdict = await text(page, 'time-verdict')
  assert(verdictClass === 'pass', `benchmark verdict: ${verdict}`)
  const newMs = Number(await text(page, 'time-new'))
  const oldMs = Number(await text(page, 'time-old'))
  assert(newMs < oldMs / 2, `new ${newMs} must be < half of old ${oldMs}`)
  const recheck = await text(page, 'recheck')
  assert(recheck.includes('960') && recheck.includes('12') && recheck.includes('48084'), `recheck line: ${recheck}`)
  console.log(`benchmark OK: old ${oldMs}ms -> new ${newMs}ms (${(newMs / oldMs).toFixed(3)} of old)`)

  // ---- real downloads: parse the three files the page hands out -----------
  const expectDownload = async (buttonId) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click(buttonId)
    ])
    return download
  }
  const stlDl = await expectDownload('#dl-stl')
  assert(stlDl.suggestedFilename().endsWith('.stl'), 'stl filename')
  const stlPath = await stlDl.path()
  const stlBytes = (await import('node:fs/promises')).readFile(stlPath)
  assert((await stlBytes).length === 48084, 'downloaded STL is 48084 bytes')

  const objDl = await expectDownload('#dl-obj')
  const objText = await (await (await import('node:fs/promises')).readFile(await objDl.path(), 'utf8'))
  const objV = (objText.match(/^v /gm) || []).length
  const objF = (objText.match(/^f /gm) || []).length
  assert(objV === 482 && objF === 960, `downloaded OBJ ${objV}v/${objF}f`)

  const mfDl = await expectDownload('#dl-3mf')
  const mfText = await (await (await import('node:fs/promises')).readFile(await mfDl.path(), 'utf8'))
  const mfV = (mfText.match(/<vertex /g) || []).length
  const mfT = (mfText.match(/<triangle /g) || []).length
  assert(mfV === 2880 && mfT === 960, `downloaded 3MF ${mfV}v/${mfT}t`)
  console.log('downloads OK: STL 48084B, OBJ 482v/960f, 3MF 2880v/960t')

  assert(consoleErrors.length === 0, `browser console errors: ${consoleErrors.join(' | ')}`)
  console.log('\nALL BROWSER CHECKS PASSED')
  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
