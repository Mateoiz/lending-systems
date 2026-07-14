// src/lib/webauthn.ts
import { headers } from 'next/headers'

// rpID must be the bare domain (no scheme, no port) the browser is served from.
// In local dev this is "localhost"; in prod it must match your real domain exactly.
export async function getRpConfig() {
  const h = await headers()
  const host = h.get('host') ?? 'localhost:3000'
  const hostname = host.split(':')[0]
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `http://${host}`

  return {
    rpName: 'Lend IT Be',
    rpID: hostname,
    origin,
  }
}