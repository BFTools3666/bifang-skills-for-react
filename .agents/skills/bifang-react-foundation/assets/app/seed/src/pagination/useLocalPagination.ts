import { useState } from "react"
import { type PageRequest, isPageSize } from "./useSessionPagination"

/** 弹窗分页独立于底层路由；主体变化立即使用默认页，不请求上一主体的页码。 */
export function useLocalPagination(owner: string) {
  const [snapshot, setSnapshot] = useState<{ owner: string; request: PageRequest }>({
    owner,
    request: { page: 1, pageSize: 20 }
  })
  const request = snapshot.owner === owner ? snapshot.request : { page: 1, pageSize: 20 as const }
  /** 每页数量修改与回到第一页原子发生。 */
  function change(patch: Partial<PageRequest>) {
    setSnapshot((previous) => {
      const current =
        previous.owner === owner ? previous.request : { page: 1, pageSize: 20 as const }
      const pageSize = isPageSize(patch.pageSize) ? patch.pageSize : current.pageSize
      return {
        owner,
        request: {
          pageSize,
          page: pageSize !== current.pageSize ? 1 : (patch.page ?? current.page)
        }
      }
    })
  }
  /** 成功读取后才纠正越界页，不从失败推断总数。 */
  function correct(total: number) {
    if (!Number.isSafeInteger(total) || total < 0) return
    const page = Math.max(1, Math.ceil(total / request.pageSize))
    if (request.page > page) change({ page })
  }
  return { request, change, correct }
}
