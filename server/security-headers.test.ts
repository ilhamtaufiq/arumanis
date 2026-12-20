import { describe, expect, test } from 'bun:test'
import { SECURITY_HEADERS, withSecurityHeaders } from './security-headers.ts'

describe('security headers', () => {
  test('menambah header keamanan tanpa menimpa yang sudah ada', () => {
    const res = withSecurityHeaders(
      new Response('ok', { headers: { 'x-frame-options': 'DENY' } }),
    )
    expect(res.headers.get('strict-transport-security')).toContain('max-age=31536000')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.headers.get('content-security-policy-report-only')).toContain(
      "frame-ancestors 'self'",
    )
    expect(Object.keys(SECURITY_HEADERS)).toHaveLength(6)
  })
})
