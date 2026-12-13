import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { AVATAR_SLOTS, type AvatarSlot, type Identity } from '../shared/identity.ts'

const MAX_BYTES = 2 * 1024 * 1024
const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

function format(bytes: Buffer): { mime: string; width: number; height: number } | undefined {
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(PNG) && bytes.toString('ascii', 12, 16) === 'IHDR')
    return { mime: 'image/png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  if (bytes.length >= 14 && /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6)))
    return { mime: 'image/gif', width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) }
}

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

export async function avatars(dataDir: string) {
  const dir = join(dataDir, 'avatars')
  const path = (slot: AvatarSlot) => join(dir, slot)
  const url = (slot: AvatarSlot, version: string) => `/pa-ui/avatar?slot=${slot}&v=${version}`
  const files: Identity['avatars'] = {}
  await Promise.all(AVATAR_SLOTS.map(async slot => {
    try { files[slot] = url(slot, String((await stat(path(slot))).mtimeMs)) }
    catch (error) { if (!missing(error)) throw error }
  }))

  async function read(slot: AvatarSlot) {
    const bytes = await readFile(path(slot)).catch((error: unknown) => { if (!missing(error)) throw error })
    const image = bytes && format(bytes)
    return bytes && image ? { bytes, mime: image.mime } : undefined
  }

  async function upload(slot: AvatarSlot, bytes: Buffer) {
    const image = format(bytes)
    if (bytes.length > MAX_BYTES || !image || !image.width || image.width !== image.height || image.width > 1024)
      throw new Error('请选择 2 MB 以内、边长不超过 1024 像素的正方形 PNG 或 GIF')
    await mkdir(dir, { recursive: true })
    const version = randomUUID()
    const pending = join(dir, `.${version}`)
    await writeFile(pending, bytes)
    try { await rename(pending, path(slot)) }
    catch (error) { await unlink(pending); throw error }
    files[slot] = url(slot, version)
  }

  async function handle(req: IncomingMessage, res: ServerResponse, changed: () => void): Promise<void> {
    const params = new URL(req.url ?? '/', 'http://pa-ui').searchParams
    const slot = AVATAR_SLOTS.find(value => value === params.get('slot'))
    if (!slot) throw new Error('形象位置无效')
    const target = path(slot)
    if (req.method === 'GET') {
      const image = await read(slot)
      if (!image) { res.statusCode = 404; res.end(); return }
      res.setHeader('content-type', image.mime)
      res.setHeader('cache-control', 'no-store')
      res.setHeader('x-content-type-options', 'nosniff')
      res.end(image.bytes)
      return
    }

    if (req.method === 'DELETE') {
      await unlink(target).catch((error: unknown) => { if (!missing(error)) throw error })
      delete files[slot]
    } else {
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req as AsyncIterable<Buffer>) {
        size += chunk.length
        if (size > MAX_BYTES) throw new Error('图片不能超过 2 MB')
        chunks.push(chunk)
      }
      await upload(slot, Buffer.concat(chunks))
    }
    changed()
    res.setHeader('content-type', 'application/json')
    res.end('{}')
  }
  return { files, handle, read, upload }
}
