import { copyFile, mkdir } from 'node:fs/promises'

// Keep one source for the standalone lesson; include it in the published website.
const output = new URL('../dist/docs/', import.meta.url)
await mkdir(output, { recursive: true })
await copyFile(new URL('../docs/codebase-guide.html', import.meta.url), new URL('codebase-guide.html', output))
