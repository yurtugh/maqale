import https from 'node:https'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
const max = 5_000_000
function publicV4(address) {
  if (isIP(address) !== 4) return false
  const [a, b, c] = address.split('.').map(Number)
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b < 32) ||
    (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  )
}
export async function readPublic(url, signal, depth = 0, photo = false) {
  if (
    depth > 4 ||
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    url.hostname.includes(':') ||
    url.href.length > 4000
  )
    throw Error('Use a direct public HTTPS article URL.')
  const { address } = await lookup(url.hostname, { family: 4 })
  if (!publicV4(address)) throw Error('Only public pages can be imported.')
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        agent: false,
        family: 4,
        lookup: (_, opts, cb) => cb(null, address, 4),
        signal,
        headers: {
          Accept: photo ? 'image/jpeg,image/png,image/webp' : 'text/html, text/plain;q=0.8',
          'User-Agent': 'Maqale/0.4 (local article reader)',
          'Accept-Encoding': 'identity',
        },
      },
      (res) => {
        const stop = (t) => {
          reject(Error(t))
          res.destroy()
        }
        res.on('error', reject)
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.destroy()
          try {
            resolve(readPublic(new URL(res.headers.location, url), signal, depth + 1, photo))
          } catch (e) {
            reject(e)
          }
          return
        }
        if (res.statusCode !== 200)
          return stop('The site returned HTTP ' + res.statusCode + '. Try pasting the article instead.')
        if (photo && !/^image\/(jpeg|png|webp)(?:;|$)/i.test(res.headers['content-type'] || ''))
          return stop('Unsupported image.')
        if (
          !photo &&
          !/^(text\/(html|plain)|application\/xhtml\+xml)/i.test(res.headers['content-type'] || '')
        )
          return stop('Choose a webpage with an article.')
        let data = [],
          n = 0
        res.on('data', (chunk) => {
          n += chunk.length
          if (n > (photo ? 12000000 : max)) return stop('This page exceeds 5 MB. Paste the article instead.')
          data.push(chunk)
        })
        res.on('end', () => {
          if (photo) return resolve(Buffer.concat(data))
          const charset = res.headers['content-type'].match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8'
          let text
          try {
            text = new TextDecoder(charset).decode(Buffer.concat(data))
          } catch {
            text = Buffer.concat(data).toString()
          }
          if (res.headers['content-type'].includes('text/plain'))
            text =
              '<article>' +
              text
                .split(/\n+/)
                .map((p) => '<p>' + p.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</p>')
                .join('') +
              '</article>'
          resolve(text)
        })
      },
    )
    req.on('error', reject)
  })
}
