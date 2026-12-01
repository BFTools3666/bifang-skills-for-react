import { useTranslation } from "react-i18next"
import { PaginationControls } from "./PaginationControls"
import type { PageRequest } from "./useSessionPagination"
import "../i18n/lists"

/** 所有列表页脚共用范围摘要、条数选择和页码，领域保留状态适配。 */
export function ListFooter({
  state,
  total,
  disabled = false,
  showRange = true,
  change
}: {
  state: PageRequest
  total: number
  disabled?: boolean
  showRange?: boolean
  change(patch: Partial<PageRequest>): void
}) {
  const { t } = useTranslation()
  return (
    <PaginationControls
      request={state}
      total={total}
      disabled={disabled}
      showRange={showRange}
      onPageChange={(page) => change({ page })}
      onPageSizeChange={(pageSize) => change({ page: 1, pageSize })}
      labels={{
        navigation: t("listPagination"),
        page: (page) => t("listPage", { page }),
        summary: (page, totalPages) => t("listPageSummary", { page, totalPages }),
        previous: t("listPrevious"),
        next: t("listNext"),
        pageSize: t("listPageSize"),
        pageSizePlaceholder: t("listChoosePageSize"),
        range: (from, to, total) => t(total ? "listRange" : "listTotal", { from, to, total })
      }}
    />
  )
}
