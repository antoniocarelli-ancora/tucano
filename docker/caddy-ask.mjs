// Authorizes Caddy's on-demand TLS. Caddy calls GET /ask?domain=<name> and issues a
// certificate only on a 2xx. Allowed: the app's own host, and the preview names
// Tucano gives pages agents serve (<port>-<host>, see src/server/preview.ts).
// Anything else is refused, so a name pointed at this IP cannot spend the
// certificate authority's quota.
import { createServer } from 'node:http'

const domain = (process.env.TUCANO_DOMAIN ?? '').trim().toLowerCase().replace(/\.$/, '')
if (!/^[a-z0-9.-]+$/.test(domain) || domain.includes('..') || domain.startsWith('.') || domain.endsWith('.')) {
  console.error('TUCANO_DOMAIN must be a hostname, like tucano.example.com')
  process.exit(1)
}

const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const preview = new RegExp(`^(\\d{2,5})-${escaped}$`)
const ownPort = 7337

function allowed(name) {
  if (name === domain) return true
  const port = Number(preview.exec(name)?.[1])
  return port > 0 && port < 65536 && port !== ownPort
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (req.method !== 'GET' || url.pathname !== '/ask') {
    res.writeHead(404).end()
    return
  }
  const name = (url.searchParams.get('domain') ?? '').trim().toLowerCase().replace(/\.$/, '')
  const ok = allowed(name)
  if (!ok) console.log('refused', name || '(empty)')
  res.writeHead(ok ? 200 : 403).end()
})

server.listen(8080, '0.0.0.0', () => console.log('allowing', domain, `and <port>-${domain}`))
