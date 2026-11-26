import { execFileSync } from 'node:child_process'

// Repository-local Git helper: use the personal account without switching gh globally.
if (process.argv[2] === 'get') {
  let request = ''
  for await (const chunk of process.stdin) request += chunk
  const fields = Object.fromEntries(request.trim().split('\n').map(line => {
    const split = line.indexOf('=')
    return [line.slice(0, split), line.slice(split + 1)]
  }))
  if (fields.host === 'github.com') {
    const token = execFileSync('gh', ['auth', 'token', '--hostname', 'github.com', '--user', 'sclauguico'], { encoding: 'utf8' }).trim()
    process.stdout.write(`username=sclauguico\npassword=${token}\n\n`)
  }
}
