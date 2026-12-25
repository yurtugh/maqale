import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matches, plan, audit, translate, terjiman } from '../desktop/translate.mjs'
const bank = [
  { source: 'energy', uyghur: 'ئېنېرگىيە', binding: false, lang: '', priority: 1 },
  { source: 'energy', uyghur: 'قۇۋۋەت', binding: true, lang: 'en', priority: 1 },
  { source: 'set', uyghur: 'توپ', binding: false, lang: '', priority: 1 },
  { source: 'الكتاب', uyghur: 'كىتاب', binding: true, lang: 'ar', priority: 1 },
]
test('only matching terms, specific choices and word boundaries', () => {
  assert.equal(matches(bank, 'the sunset and ENERGY', 'en')[0].uyghur, 'قۇۋۋەت')
  assert.equal(matches(bank, 'the sunset and ENERGY', 'en').length, 1)
  assert.equal(matches(bank, 'والْكِتاب', 'ar')[0].uyghur, 'كىتاب')
  assert.equal(matches(bank, 'the sunset', 'en').length, 0)
})
test('read a Terjiman profile without exposing its terms', async () => {
  const profile = await terjiman()
  assert(profile.rules.includes('Uyghur'))
  assert.equal(profile.info.count, profile.terms.length)
})
test('guard against lost numbers, truncated passages and mismatched row IDs', () => {
  const rows = [
    { id: 1, text: 'A year in 2022' },
    { id: 2, text: 'Most of the passage. '.repeat(30) },
  ]
  assert(
    audit(rows, {
      rows: [
        { id: 1, text: 'يىل' },
        { id: 2, text: 'ئاۋاز' },
      ],
    }).length >= 2,
  )
  assert(audit(rows, { rows: rows.slice().reverse() }).length)
  assert(audit(rows, { rows: [] }).length)
})
test('long articles retain structural markers, numbers, and continuity across requests', async () => {
  const input = {
    title: 'Energy',
    body: '## A day\n\nA trip to the park in 2024.\n\n> A short quote\n\n• A list item',
    lang: 'en',
  }
  const profile = { rules: 'UEY', terms: bank, info: { model: 'fixture', hasRules: true, hasBank: true } }
  const pairs = ['قۇۋۋەت', 'بىر كۈن', '2024-يىلى باغچىغا باردۇق.', 'قىسقا نەقىل', 'بىر تۈر']
  let calls = 0,
    repairs = 0
  const result = await translate(input, {
    profile,
    limit: 34,
    call: async (prompt) => {
      calls++
      const data = JSON.parse(prompt.split('PAYLOAD\n').at(-1))
      if (data.part > 1) assert.equal(data.established[0].source, 'energy')
      if (data.checks?.length) repairs++
      return {
        rows: data.rows.map((r) => ({
          id: r.id,
          text: r.id === 2 && data.draft && !data.checks.length ? 'باغچىغا باردۇق.' : pairs[r.id],
        })),
        terms: [{ source: 'energy', uyghur: 'قۇۋۋەت' }],
      }
    },
  })
  assert.equal(calls, 2 * plan(input, 34).groups.length + 1)
  assert.equal(repairs, 1)
  assert.equal(result.body, '## بىر كۈن\n\n2024-يىلى باغچىغا باردۇق.\n\n> قىسقا نەقىل\n\n• بىر تۈر')
})
test('a clean Mac receives language rules without the local glossary', async () => {
  const result = await terjiman([], '/missing-terjiman-user-bank.json')
  assert.equal(result.info.count, 0)
  assert.equal(result.info.hasBank, false)
  const { existsSync } = await import('node:fs')
  if (existsSync('out/language.txt')) {
    assert(result.info.bundled)
    assert(result.rules.length > 1000)
  }
})
test('a compact publication headline is independent of the full title and article rows', async () => {
  const full = 'ئۆسۈملۈكلەر دۇنياسى ۋە ئۇلارنىڭ مۇھىتقا بولغان تەسىرى ھەققىدە بىر تەتقىقات'
  const short = 'ئۆسۈملۈكلەر دۇنياسى'
  const body = 'تەتقىقات 2026 يىلى نەشر قىلىندى.'
  const result = await translate(
    {
      title: 'The plant kingdom and the influence of plants on the environment',
      body: 'The research appeared in 2026.',
    },
    {
      profile: { rules: 'Uyghur', terms: [], info: { model: 'test' } },
      call: async () => ({
        headline: short,
        rows: [
          { id: 0, text: full },
          { id: 1, text: body },
        ],
        terms: [],
      }),
    },
  )
  assert.equal(result.title, full)
  assert.equal(result.body, body)
  assert.equal(result.translation.headline, short)
})
