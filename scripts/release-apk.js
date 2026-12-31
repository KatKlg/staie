#!/usr/bin/env node
// Native release flow: bumps versionCode, syncs the current web bundle, builds
// the APK, publishes it to downloads and points the site's links at the new
// file. Pass --offer-in-app for an intentional native update announcement.
// Content updates use release-update.js.
//
// Output:
//   site/downloads/staie-android-v<code>.apk   (versioned — no stale caches)
//   site/updates/android.json                  (only with --offer-in-app)
import { copyFile, readFile, writeFile } from 'fs/promises'
import { execSync } from 'child_process'
import { existsSync } from 'fs'

const GRADLE_FILE = './android/app/build.gradle'
const APK_SOURCE = './android/app/build/outputs/apk/debug/app-debug.apk'
const PUBLIC_BASE = 'https://getstaie.web.app'

// Gradle needs a JDK 21 toolchain; Homebrew's openjdk@21 works when the
// system default is something else.
const JAVA_HOME = process.env.JAVA_HOME
  || '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home'

async function main() {
  const pkg = JSON.parse(await readFile('./package.json', 'utf8'))

  let gradle = await readFile(GRADLE_FILE, 'utf8')
  const codeMatch = gradle.match(/versionCode (\d+)/)
  if (!codeMatch) throw new Error('versionCode not found in ' + GRADLE_FILE)
  const versionCode = parseInt(codeMatch[1], 10) + 1
  const versionName = pkg.version

  gradle = gradle
    .replace(/versionCode \d+/, `versionCode ${versionCode}`)
    .replace(/versionName "[^"]*"/, `versionName "${versionName}"`)
  await writeFile(GRADLE_FILE, gradle)
  console.log(`versionCode ${versionCode} / versionName ${versionName}`)

  console.log('Syncing Android web assets…')
  execSync('npx cap sync android', { stdio: 'inherit' })

  console.log('Building APK…')
  execSync('./gradlew assembleDebug', {
    cwd: './android',
    stdio: 'inherit',
    env: { ...process.env, JAVA_HOME: existsSync(JAVA_HOME) ? JAVA_HOME : process.env.JAVA_HOME },
  })

  const filename = `staie-android-v${versionCode}.apk`
  await copyFile(APK_SOURCE, `./site/downloads/${filename}`)
  console.log(`APK -> site/downloads/${filename}`)

  if (process.argv.includes('--offer-in-app')) {
    const manifest = {
      versionCode,
      versionName,
      url: `${PUBLIC_BASE}/downloads/${filename}`,
      message: '',
    }
    await writeFile('./site/updates/android.json', JSON.stringify(manifest, null, 2) + '\n')
    console.log('manifest -> site/updates/android.json')
  }

  // Point the site's Android download links at the new versioned file.
  let index = await readFile('./site/index.html', 'utf8')
  index = index.replace(/\/downloads\/staie-android-v\d+\.apk/g, `/downloads/${filename}`)
  await writeFile('./site/index.html', index)
  console.log('site download links updated')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
