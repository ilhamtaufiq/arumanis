#!/usr/bin/env node
/**
 * Generate judul + isi pull request otomatis dari branch, commit, dan diff,
 * lalu membuka PR dengan GitHub CLI. Tanpa CI dan tanpa layanan eksternal.
 *
 * Placeholder template (.github/PULL_REQUEST_TEMPLATE*.md):
 *   {{title}} {{summary}} {{type}} {{branch}} {{base}}
 *   {{commits}} {{files}} {{stats}}
 *
 * Contoh:
 *   node scripts/git-pr.mjs --dry-run          # lihat hasil generate saja
 *   node scripts/git-pr.mjs                    # push branch + buka PR ke main
 *   node scripts/git-pr.mjs --template fix --draft
 *   node scripts/git-pr.mjs --base main --title "fix: perbaiki sesi login"
 *
 * Syarat mode non-dry-run: gh terpasang dan sudah `gh auth login`.
 */
import { execSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sh = (cmd) => execSync(cmd, { cwd: root, encoding: 'utf8' }).trim()
const trySh = (cmd) => { try { return sh(cmd) } catch { return '' } }

function parseArgs(argv) {
  const out = { base: 'main', template: 'auto', title: null, draft: false, dryRun: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--base' && argv[i + 1]) out.base = argv[++i]
    else if ((a === '--template' || a === '-t') && argv[i + 1]) out.template = argv[++i]
    else if (a === '--title' && argv[i + 1]) out.title = argv[++i]
    else if (a === '--draft') out.draft = true
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--help' || a === '-h') { console.log('Pakai: node scripts/git-pr.mjs [--base main] [--template auto|default|fix|feature|chore] [--title "..."] [--draft] [--dry-run]'); process.exit(0) }
    else { console.error(`Argumen tidak dikenal: ${a}`); process.exit(1) }
  }
  return out
}

const flags = parseArgs(process.argv.slice(2))
const branch = trySh('git rev-parse --abbrev-ref HEAD')
if (!branch || branch === 'HEAD') { console.error('Tidak berada di branch. Checkout branch fitur dulu.'); process.exit(1) }
if (branch === flags.base) { console.error(`Sudah di branch target "${flags.base}". Buat branch fitur dari ${flags.base} dulu.`); process.exit(1) }

const range = `${flags.base}...HEAD`
const commitLines = trySh(`git log ${range} --reverse --pretty=format:"%h%x09%s"`).split('\n').filter(Boolean)
const commits = commitLines.map((l) => { const [hash, ...rest] = l.split('\t'); return { hash, subject: rest.join('\t') } })
const fileLines = trySh(`git diff --name-status ${range}`).split('\n').filter(Boolean)
const files = fileLines.map((l) => { const [status, ...rest] = l.split('\t'); return { status, path: rest[rest.length - 1] } })
const stats = trySh(`git diff --shortstat ${range}`) || 'tidak ada perubahan terhadap base'

function detectType() {
  const fromBranch = branch.split('/')[0].toLowerCase()
  if (['feat', 'fix', 'docs', 'refactor', 'perf', 'chore', 'build', 'ci'].includes(fromBranch)) return fromBranch
  for (const c of commits) {
    const m = c.subject.match(/^(feat|fix|docs|refactor|perf|chore|build|ci)(\([^)]*\))?!?:/)
    if (m) return m[1]
  }
  return 'chore'
}
const type = detectType()
const title = flags.title || (commits.length ? commits[commits.length - 1].subject : branch.replace(/[-_]/g, ' '))
const summary = commits.length
  ? commits.map((c) => `- ${c.subject.replace(/^(feat|fix|docs|refactor|perf|chore|build|ci)(\([^)]*\))?!?:\s*/, '')}`).join('\n')
  : '- (belum ada commit terhadap base; lengkapi ringkasan manual)'

function templatePath() {
  let name = flags.template
  if (name === 'auto') name = type === 'fix' ? 'fix' : type === 'feat' ? 'feature' : ['docs', 'refactor', 'perf', 'chore', 'build', 'ci'].includes(type) ? 'chore' : 'default'
  if (name === 'default') return resolve(root, '.github/PULL_REQUEST_TEMPLATE.md')
  const file = { fix: 'fix.md', feature: 'feature.md', feat: 'feature.md', chore: 'chore.md' }[name]
  if (!file) { console.error(`Template tidak dikenal: ${name}. Pakai auto|default|fix|feature|chore.`); process.exit(1) }
  return resolve(root, '.github/PULL_REQUEST_TEMPLATE', file)
}

const tplFile = templatePath()
let body = existsSync(tplFile) ? readFileSync(tplFile, 'utf8') : '## Ringkasan\n\n{{summary}}\n\n## Commit\n\n{{commits}}\n\n## File berubah\n\n{{files}}\n'
const ctx = {
  title, summary, type, branch, base: flags.base, stats,
  commits: commits.length ? commits.map((c) => `- ${c.subject} (${c.hash})`).join('\n') : '-',
  files: files.length ? files.map((f) => `- \`${f.path}\` (${f.status})`).join('\n') : '-',
}
for (const [key, value] of Object.entries(ctx)) body = body.split(`{{${key}}}`).join(value)
if (!body.includes('## File berubah') && !body.includes('File yang berubah')) {
  body += `\n\n<details>\n<summary>File berubah (${branch} → ${flags.base}, ${stats})</summary>\n\n${ctx.files}\n\n</details>\n`
}

if (flags.dryRun) {
  console.log(`Judul PR: ${title}\n\n${body}`)
  process.exit(0)
}
if (!trySh('gh --version')) { console.error('GitHub CLI (gh) tidak ditemukan. Install https://cli.github.com lalu jalankan: gh auth login'); process.exit(1) }
const push = spawnSync('git', ['push', '-u', 'origin', 'HEAD'], { cwd: root, stdio: 'inherit' })
if (push.status !== 0) process.exit(push.status ?? 1)
const bodyFile = join(tmpdir(), `pr-body-${Date.now()}.md`)
writeFileSync(bodyFile, body)
const args = ['pr', 'create', '--base', flags.base, '--head', branch, '--title', title, '--body-file', bodyFile]
if (flags.draft) args.push('--draft')
const pr = spawnSync('gh', args, { cwd: root, stdio: 'inherit' })
process.exit(pr.status ?? 1)
