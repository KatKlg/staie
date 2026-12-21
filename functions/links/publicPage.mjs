// A bounded, anonymous public web request. Pin DNS to the checked IPv4
// address on every hop, including thumbnails. Never send user credentials.
import http from 'node:http'
import https from 'node:https'
import { resolve4 } from 'node:dns/promises'
import ipaddr from 'ipaddr.js'

const MAX_REDIRECTS = 3
const MAX_PAGE = 192 * 1024
const MAX_IMAGE = 384 * 1024
const privateParameter = /(?:token|secret|signature|password|credential|^key$|^code$|^auth$|^sig$|^oobcode$)/i

export function publicDestination(url) {
  return ['https:', 'http:'].includes(url.protocol) && !url.port && !url.username && !url.password
    && url.href.length <= 4096 && url.hostname.includes('.')
    && !/(?:^|\.)(?:localhost|local|internal|home|lan|arpa|invalid|test|onion)\.?$/i.test(url.hostname)
    && !/\/(?:unsubscribe|signout|logout|reset-password|magic-link|verify-email)(?:\/|$)/i.test(url.pathname)
    && ![...url.searchParams.keys()].some(key => privateParameter.test(key))
}

export async function resolvePublic(url, resolve = resolve4) {
  if (!publicDestination(url)) throw new Error('Unsupported address')
  const host = url.hostname
  const addresses = ipaddr.isValid(host) ? [host] : await resolve(host)
  if (!addresses.length || !addresses.every(address => {
    const ip = ipaddr.parse(address)
    return ip.kind() === 'ipv4' && ip.range() === 'unicast'
  })) throw new Error('Non-public address')
  return addresses[0]
}

// MARK: - Transport
function request(url, address, signal) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http
    client.get(url, {
      signal, agent:false, family:4, lookup:(_host, _opts, done) => done(null, address, 4),
      headers:{ 'User-Agent':'Staie-LinkPreview/1.0', 'Accept-Encoding':'identity',
        Accept:'text/html, image/jpeg, image/png, image/webp, */*;q=0.1' },
    }, resolve).on('error', reject)
  })
}

export async function readPublic(href, signal, transport = request, resolve = resolve4) {
  let url = new URL(href)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    signal.throwIfAborted()
    const address = await resolvePublic(url, resolve)
    const response = await transport(url, address, signal)
    try {
      const { statusCode, headers } = response
      if ([301,302,303,307,308].includes(statusCode) && headers.location) {
        url = new URL(headers.location, url)
        continue
      }
      if (statusCode !== 200 || (headers['content-encoding'] && headers['content-encoding'] !== 'identity')) return null
      const type = (headers['content-type'] || '').split(';')[0].trim().toLowerCase()
      const document = ['text/html','application/xhtml+xml','application/json'].includes(type)
      const image = ['image/jpeg','image/webp','image/png'].includes(type)
      if (!document && !image) return null
      const limit = document ? MAX_PAGE : MAX_IMAGE
      if (image && Number(headers['content-length']) > limit) return null
      const parts = []
      let size = 0
      for await (const chunk of response) {
        if (image && size + chunk.length > limit) return null
        parts.push(chunk.subarray(0, limit - size))
        size += chunk.length
        if (size >= limit && document) break
      }
      return { href:url.href, type, body:Buffer.concat(parts) }
    } finally { response.destroy() }
  }
  return null
}
