#!/usr/bin/env node
// Builds a live-update bundle from dist/ and writes the manifest the apps
// poll. Output:
//   site/updates/bundles/<bundleId>.zip   (immutable, cached forever)
//   site/updates/update.json              (no-store, points at the newest)
import { createWriteStream } from 'fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'fs/promises'
import { join, relative } from 'path'
import { ZipArchive } from 'archiver'

const DIST = './dist'
const BUNDLES_DIR = './site/updates/bundles'
const MANIFEST = './site/updates/update.json'
const PUBLIC_BASE = 'https://getstaie.web.app/updates'

async function getFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await getFiles(fullPath)))
    else files.push(fullPath)
  }
  return files
}

async function main() {
  const { version } = JSON.parse(await readFile('./package.json', 'utf8'))
  const bundleId = `${version}-${Date.now()}`

  await mkdir(BUNDLES_DIR, { recursive: true })
  const zipPath = join(BUNDLES_DIR, `${bundleId}.zip`)

  const files = await getFiles(DIST)
  const output = createWriteStream(zipPath)
  const archive = new ZipArchive({ zlib: { level: 9 } })
  archive.on('error', (err) => { throw err })
  archive.pipe(output)
  for (const file of files) {
    archive.file(file, { name: relative(DIST, file) })
  }
  await archive.finalize()

  const { size } = await stat(zipPath)
  const manifest = {
    version,
    bundleId,
    url: `${PUBLIC_BASE}/bundles/${bundleId}.zip`,
    channel: 'production',
    mandatory: false,
    message: '',
  }
  await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n')
  console.log(`Bundle ${bundleId} (${(size / 1024).toFixed(1)} KB) -> ${MANIFEST}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
