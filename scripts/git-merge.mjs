#!/usr/bin/env node
/**
 * Generate keterangan merge (subjek + isi commit merge/squash) otomatis dari
 * pull request: judul, ringkasan, daftar commit, dan file yang berubah.
 *
 * Contoh:
 *   node scripts/git-merge.mjs 35              # dry-run: tampilkan keterangan
 *   node scripts/git-merge.mjs 35 --yes        # merge squash dengan keterangan itu
 *   node scripts/git-merge.mjs --yes           # PR dari branch saat ini
 *   node scripts/git-merge.mjs --pr-json pr.json   # generate dari JSON gh pr view
 *
 * Default tanpa --yes adalah dry-run dan tidak mengubah apa pun di GitHub.
 * Deploy tetap manual setelah merge; skrip ini tidak men-deploy.
 */
import { execSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
function parseArgs(argv) {
  const out = { pr: null, yes: false, method: '--squash', prJson: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (/^\d+$/.test(a)) out.pr = a
    else if (a === '--yes') out.yes = true
    else if (a === '--squash' || a === '--merge' || a === '--rebase') out.method = a
    else if (a === '--pr-json' && argv[i + 1]) out.prJson = argv[++i]
    else if (a === '--help' || a === '-h') { console.log('Pakai: node scripts/git-merge.mjs [nomor-pr] [--squash|--merge|--rebase] [--yes] [--pr-json file]'); process.exit(0) }
    else { console.error(`Argumen tidak dikenal: ${a}`); process.exit(1) }
  }
  return out
}
const flags = parseArgs(process.argv.slice(2))

let pr
if (flags.prJson) {
  pr = JSON.parse(readFileSync(resolve(flags.prJson), 'utf8'))
} else {
  const fields = 'number,title,body,url,state,headRefName,baseRefName,commits,files,additions,deletions'
  const cmd = `gh pr view ${flags.pr ?? ''} --json ${fields}`
  try { pr = JSON.parse(execSync(cmd, { cwd: root, encoding: 'utf8' })) }
  catch { console.error('Gagal membaca PR lewat gh. Pastikan gh terpasang, sudah gh auth login, dan nomor PR benar.'); process.exit(1) }
}
if (pr.state && pr.state !== 'OPEN') { console.error(`PR #${pr.number} berstatus ${pr.state}, tidak di-merge.`); process.exit(1) }

function ringkasan(body) {
  if (!body) return '-'
  const clean = body.replace(/<!--[\s\S]*?-->/g, '').trim()
  const m = clean.match(/## Ringkasan\s*\n([\s\S]*?)(\n## |\s*$)/)
  const text = (m ? m[1] : clean).trim()
  return text.length > 1500 ? text.slice(0, 1500).trimEnd() + '\n…' : text || '-'
}
const subject = pr.title.includes(`(#${pr.number})`) ? pr.title : `${pr.title} (#${pr.number})`
const commitList = (pr.commits ?? []).map((c) => `- ${c.messageHeadline} (${String(c.oid ?? '').slice(0, 7)})`).join('\n') || '-'
const fileList = (pr.files ?? []).map((f) => `- \`${f.path}\` (+${f.additions ?? 0}/-${f.deletions ?? 0})`).join('\n') || '-'
const body = [
  '## Keterangan merge', '',
  `PR: ${pr.url}`,
  `Branch: ${pr.headRefName} → ${pr.baseRefName}`, '',
  '### Ringkasan', '', ringkasan(pr.body), '',
  '### Commit', '', commitList, '',
  `### File berubah (${(pr.files ?? []).length} file, +${pr.additions ?? 0}/-${pr.deletions ?? 0})`, '', fileList, '',
].join('\n')

console.log(`Subjek merge: ${subject}\n\n${body}`)
if (!flags.yes) { console.log('\nDry-run. Tambahkan --yes untuk merge dengan keterangan di atas.'); process.exit(0) }
if (flags.prJson) { console.error('--yes tidak bisa dipakai bersama --pr-json.'); process.exit(1) }
const args = ['pr', 'merge', String(pr.number), flags.method, '--subject', subject, '--body', body]
const res = spawnSync('gh', args, { cwd: root, stdio: 'inherit' })
process.exit(res.status ?? 1)
