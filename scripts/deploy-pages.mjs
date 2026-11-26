import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const repository = 'https://github.com/sclauguico/revenueos-field-notes.git'
// Read the personal credential into process memory. Never write or log it.
const token = execFileSync('gh', ['auth', 'token', '--hostname', 'github.com', '--user', 'sclauguico'], { encoding: 'utf8' }).trim()
const environment = { ...process.env, GH_TOKEN: token, VITE_BASE_PATH: '/revenueos-field-notes/' }
function run(command, args, cwd = project, capture = false) {
  return execFileSync(command, args, { cwd, env: environment, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' })
}
function git(args, cwd = project, capture = false) {
  return run('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...args], cwd, capture)
}

run('npm', ['test'])
run('npm', ['run', 'lint'])
run('npm', ['run', 'build'])

const temporary = await mkdtemp(join(tmpdir(), 'revenueos-pages-'))
try {
  const exists = git(['ls-remote', '--heads', repository, 'gh-pages'], project, true).trim() !== ''
  if (exists) {
    git(['clone', '--depth', '1', '--single-branch', '--branch', 'gh-pages', repository, temporary])
    // Remove only the disposable checkout's old website files; keep its Git history.
    for (const name of await readdir(temporary)) {
      if (name !== '.git') await rm(join(temporary, name), { recursive: true, force: true })
    }
  } else {
    git(['init', '-b', 'gh-pages', temporary])
    git(['remote', 'add', 'origin', repository], temporary)
  }
  await cp(join(project, 'dist'), temporary, { recursive: true })
  await writeFile(join(temporary, '.nojekyll'), '')
  git(['config', '--local', 'user.name', 'Sandy Lauguico'], temporary)
  git(['config', '--local', 'user.email', '67311751+sclauguico@users.noreply.github.com'], temporary)
  git(['add', '--all'], temporary)
  if (git(['status', '--porcelain'], temporary, true).trim() === '') {
    console.log('The published branch already has this build.')
  } else {
    const source = git(['rev-parse', '--short', 'HEAD'], project, true).trim()
    git(['commit', '-m', `Publish website from ${source}`], temporary)
    git(['push', 'origin', 'gh-pages'], temporary)
  }
} finally {
  await rm(temporary, { recursive: true, force: true })
}
console.log('Published branch updated: https://sclauguico.github.io/revenueos-field-notes/')
