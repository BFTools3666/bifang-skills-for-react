import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

test("CLI validates exports when its script directory is symlinked", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "bifang-api-export-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const scripts = path.join(root, "scripts")
  const source = fileURLToPath(new URL(".", import.meta.url))
  symlinkSync(source, scripts, "junction")

  const output = path.join(root, "export")
  mkdirSync(path.join(output, "api"), { recursive: true })
  writeFileSync(path.join(output, "README.md"),
    "# API 文档\n\n[结构](api/common.md) · [元数据](api/metadata.md)\n")
  const common = path.join(output, "api/common.md")
  writeFileSync(common, "# 共享结构\n\n无远端共享结构。\n")
  writeFileSync(path.join(output, "api/metadata.md"), "# 元数据\n\n无远端 API。\n")

  const run = () => spawnSync(process.execPath, [path.join(scripts, "check-export.mjs"), output],
    { encoding: "utf8" })
  const valid = run()
  assert.equal(valid.status, 0, valid.stderr)
  assert.match(valid.stdout, /导出文档机械检查通过/u)

  rmSync(common)
  const invalid = run()
  assert.equal(invalid.status, 1, invalid.stdout)
  assert.match(invalid.stderr, /缺少必需文档：api\/common\.md/u)
})
