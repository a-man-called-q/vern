import { mkdir, readFile, rename, writeFile, unlink } from "node:fs/promises"
import { resolve } from "node:path"
import { S3Client } from "bun"
import { id } from "@vernjs/sdk"

type Env = Record<string, string | undefined>
export function objectStorage(env: Env) {
  const driver = env.VERN_STORAGE ?? "database"
  if (driver === "database") return null
  if (!["local", "s3"].includes(driver)) throw Error("Invalid VERN_STORAGE")
  if (driver === "s3" && (!env.VERN_S3_BUCKET || !env.VERN_S3_ACCESS_KEY || !env.VERN_S3_SECRET_KEY))
    throw Error("Missing S3 settings")
  const s3 =
    driver === "s3"
      ? new S3Client({
          bucket: env.VERN_S3_BUCKET,
          endpoint: env.VERN_S3_ENDPOINT,
          region: env.VERN_S3_REGION,
          accessKeyId: env.VERN_S3_ACCESS_KEY,
          secretAccessKey: env.VERN_S3_SECRET_KEY,
        })
      : null
  const folder = resolve(env.VERN_STORAGE_DIR || "data/objects")
  return (tenant: string, owner: string, uid: string, key: string) => {
    const name = [
      id.parse(tenant),
      id.parse(owner),
      Buffer.from(uid).toString("base64url"),
      id.parse(key),
    ].join("/")
    const file = resolve(folder, name)
    return {
      async get() {
        if (s3) {
          const object = s3.file(name)
          return (await object.exists()) ? new Uint8Array(await object.arrayBuffer()) : null
        }
        try {
          return await readFile(file)
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === "ENOENT") return null
          throw e
        }
      },
      async put(data: Uint8Array) {
        if (s3) {
          await s3.write(name, data)
          return
        }
        await mkdir(resolve(file, ".."), { recursive: true, mode: 0o700 })
        const tmp = file + "." + crypto.randomUUID()
        await writeFile(tmp, data, { flag: "wx", mode: 0o600 })
        await rename(tmp, file)
      },
      async delete() {
        if (s3) {
          await s3.delete(name)
          return
        }
        try {
          await unlink(file)
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e
        }
      },
    }
  }
}
