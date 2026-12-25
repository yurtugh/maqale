// Package only the selected language guidance. Never package an account or personal terms.
import { terjiman } from './translate.mjs'
import { writeFile, rm } from 'node:fs/promises'
const file = 'out/language.txt'
await rm(file, { force: true })
if (!process.env.MAQALE_PORTABLE) {
  const profile = await terjiman()
  if (profile.info.hasRules && !profile.info.bundled) await writeFile(file, profile.rules)
}
