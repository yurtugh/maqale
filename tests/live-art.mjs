import { generate } from '../desktop/imagegen.mjs'
import { sample } from '../sample.mjs'
import promptKit from '../prompts.cjs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
const x = sample.en
const prompts = promptKit.prompts({
  scene:
    x.title +
    ' — ' +
    x.subtitle +
    ' · Airborne photo essay, a training parachute jump over fields at sunset.',
  context: promptKit.excerpt(x),
  mode: 'masked',
  zone: 'right',
  style: 'Muted olive and warm sand. Soft late afternoon light, analog grain.',
})
const art = path.resolve('../Artwork/Airborne'),
  work = path.join(os.tmpdir(), 'Maqale-ImageGen')
await mkdir(art, { recursive: true })
for (const [i, prompt] of prompts.entries()) {
  try {
    const a = await generate(prompt, new AbortController().signal, art, work)
    console.log(i, a.name)
    await writeFile('assets/airborne-' + i + '.jpg', Buffer.from(a.pic.split(',')[1], 'base64'))
  } catch (e) {
    console.log('Error', i, e.message)
  }
}
