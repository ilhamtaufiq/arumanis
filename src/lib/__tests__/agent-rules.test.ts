import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { isTrustedExternalOrigin } from '../post-login-redirect'

// Aturan agent yang ditegakkan mesin (pengganti prose AGENTS/.agent).
// Jalankan lokal: bunx vitest run src/lib/__tests__/agent-rules.test.ts
// (tanpa CI atas keputusan pemilik repo)

const root = process.cwd()

function walk(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        if (name === 'node_modules' || name === '__tests__') continue
        const full = join(dir, name)
        if (statSync(full).isDirectory()) walk(full, out)
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(full)
    }
    return out
}

const srcFiles = walk(join(root, 'src'))
const read = (f: string) => readFileSync(f, 'utf8')

describe('agent-rules', () => {
    it('allowlist handoff hanya origin persis, wildcard pages/workers.dev ditolak', () => {
        expect(isTrustedExternalOrigin('https://ami.cianjur.space')).toBe(true)
        expect(isTrustedExternalOrigin('https://esurvey.cianjur.space')).toBe(true)
        expect(isTrustedExternalOrigin('http://localhost:4321')).toBe(true)
        expect(isTrustedExternalOrigin('https://evil.pages.dev')).toBe(false)
        expect(isTrustedExternalOrigin('https://ami-asisten.pages.dev')).toBe(false)
        expect(isTrustedExternalOrigin('https://esurvey.workers.dev')).toBe(false)
        expect(isTrustedExternalOrigin('https://ami.cianjur.space.evil.com')).toBe(false)
    })

    it('token tidak disimpan di localStorage/sessionStorage', () => {
        for (const f of srcFiles) {
            expect(read(f), f).not.toMatch(/(local|session)Storage\.setItem\([^)]*(token|auth)/i)
        }
    })

    it('tidak ada secret berprefix VITE_ selain kunci publik eksplisit', () => {
        const allowed = new Set(['VITE_GIPHY_API_KEY', 'VITE_REVERB_APP_KEY'])
        const files = [...srcFiles, join(root, '.env.example'), join(root, 'Dockerfile'), join(root, 'docker-compose.yml')]
        for (const f of files) {
            for (const m of read(f).matchAll(/VITE_[A-Z_]*(KEY|SECRET|TOKEN)[A-Z_]*/g)) {
                expect(allowed.has(m[0]), `${m[0]} di ${f}`).toBe(true)
            }
        }
    })

    it('base URL APIAMIS dari env, bukan hardcode di src', () => {
        expect(read(join(root, 'src/lib/api-base.ts'))).toContain('VITE_API_BASE_URL')
        for (const f of srcFiles) {
            // teks publik/landing boleh menyebut domain; yang dilarang URL API hardcode
            expect(read(f), f).not.toMatch(/https:\/\/apiamis\.cianjur\.space\/api/)
        }
    })
})
