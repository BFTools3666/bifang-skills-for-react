// @vitest-environment jsdom
import "../i18n"
import { render, screen } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"
import { AppErrorBoundary } from "./AppErrorBoundary"

afterEach(() => vi.restoreAllMocks())

/** 验证当前场景的核心成功或风险边界。 */
test("contains render failures without rethrowing into the host surface", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  /** 说明 Broken 的稳定结构与职责边界。 */
  function Broken(): never {
    throw new Error("render failed")
  }

  expect(() =>
    /** 说明当前方法的稳定职责与行为边界。 */
    render(
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>
    )
  ).not.toThrow()
  expect(screen.getByRole("alert")).toBeInTheDocument()
})
