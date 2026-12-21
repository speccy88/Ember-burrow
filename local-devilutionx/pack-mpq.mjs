// Read the validated staging directory prepared by package.py.
import { Archive, Creator } from 'mopaq'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const files = JSON.parse(readFileSync(0, 'utf8'))
const writer = new Creator()
for (const name of files) writer.addFile(name, readFileSync(name), {compress: true})
const bytes = writer.write()
const archive = Archive.open(bytes)
assert.equal(archive.files().length, files.length)
for (const name of files) {
  assert.ok(readFileSync(name).equals(archive.readFile(name.replaceAll('/', '\\'))), name)
}
writeFileSync('emberburrow.mpq', bytes, { flag: 'wx' })
console.log('Verified', files.length, 'MPQ entries')
