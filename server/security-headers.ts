// Security header untuk semua respons BFF (temuan pentest 19 Des 2026:
// header keamanan kosong di semua domain). CSP masih report-only supaya
// pelanggaran terlihat dulu tanpa mematahkan OnlyOffice, peta, foto, OAuth.
export const SECURITY_HEADERS: Record<string, string> = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'SAMEORIGIN',
  'referrer-policy': 'strict-origin-when-cross-origin',
  // Kamera dipakai scan dokumen /m/scan (getUserMedia), jadi camera=(self);
  // camera=() memblokirnya total dengan NotAllowedError walau izin Android
  // diberikan. Mikrofon tidak dipakai; geolocation untuk fitur lokasi.
  'permissions-policy': 'camera=(self), microphone=(), geolocation=(self)',
  'content-security-policy-report-only': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "connect-src 'self' https://apiamis.cianjur.space https: wss:",
    "frame-src 'self' https://office.cianjur.space",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; '),
}

export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value)
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
