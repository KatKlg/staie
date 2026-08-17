#!/usr/bin/env node
import { createWriteStream } from 'fs'
import { readdir, stat } from 'fs/promises'
import { join, relative } from 'path'
import { ZipArchive } from 'archiver'

const DIST = './dist'
const OUT = './dist/bundle.zip'

async function getFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await getFiles(fullPath)))
    } else {
      files.push(fullPath)
    }
  }
  return files
}

async function main() {
  const files = await getFiles(DIST)
  const output = createWriteStream(OUT)
  const archive = new ZipArchive({ zlib: { level: 9 } })

  archive.on('error', (err) => {
    throw err
  })

  archive.pipe(output)

  for (const file of files) {
    const rel = relative(DIST, file)
    if (rel === 'bundle.zip') continue
    archive.file(file, { name: rel })
  }

  await archive.finalize()

  const { size } = await stat(OUT)
  // eslint-disable-next-line no-console
  console.log(`Bundle written to ${OUT} (${(size / 1024).toFixed(1)} KB)`)
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})
