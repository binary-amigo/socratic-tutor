import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { HttpError } from './errors.js'

const ID = /^[0-9a-f-]{36}$/

/** One JSON file per course. */
export function createStore(dir) {
  const file = (id) => {
    if (!ID.test(id)) throw new HttpError(404, 'That course doesn’t exist.')
    return join(dir, `${id}.json`)
  }
  return {
    async list() {
      await mkdir(dir, { recursive: true })
      const names = (await readdir(dir)).filter((n) => n.endsWith('.json'))
      const read = await Promise.allSettled(names.map(async (n) => JSON.parse(await readFile(join(dir, n), 'utf8'))))
      read.forEach((r, i) => r.status === 'rejected' && console.error('Skipped unreadable course file', names[i]))
      return read.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])).sort((a, b) => b.updatedAt - a.updatedAt)
    },
    async get(id) {
      const path = file(id)
      try {
        return JSON.parse(await readFile(path, 'utf8'))
      } catch (e) {
        if (e.code === 'ENOENT') throw new HttpError(404, 'That course doesn’t exist.')
        throw e
      }
    },
    async save(course) {
      const path = file(course.id)
      course.updatedAt = Date.now()
      await mkdir(dir, { recursive: true })
      await writeFile(`${path}.tmp`, JSON.stringify(course, null, 2))
      await rename(`${path}.tmp`, path) // a crash mid-write can't damage the saved course
      return course
    },
    remove: (id) => rm(file(id), { force: true }),
  }
}
