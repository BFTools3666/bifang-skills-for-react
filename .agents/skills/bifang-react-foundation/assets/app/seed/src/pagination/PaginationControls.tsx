import { Group, Pagination, Select, Text } from "@mantine/core"
import classes from "./listSurface.module.css"
import {
  PAGE_SIZES,
  isPageSize,
  /** 说明 PageRequest 的稳定结构与职责边界。 */
  type PageRequest,
  /** 说明 PageSize 的稳定结构与职责边界。 */
  type PageSize
} from "./useSessionPagination"

/** 说明 PaginationControlsLabels 的稳定结构与职责边界。 */
export interface PaginationControlsLabels {
  readonly navigation: string
  readonly page: (page: number) => string
  readonly previous: string
  readonly next: string
  readonly pageSize: string
  readonly pageSizePlaceholder?: string
  readonly range?: (from: number, to: number, total: number) => string
  readonly summary?: (page: number, totalPages: number) => string
}

/** 说明 PaginationControlsProps 的稳定结构与职责边界。 */
export interface PaginationControlsProps {
  readonly request: Readonly<PageRequest>
  readonly total: number
  readonly labels: PaginationControlsLabels
  readonly onPageChange: (page: number) => void
  readonly onPageSizeChange: (pageSize: PageSize) => void
  readonly disabled?: boolean
  readonly showRange?: boolean
}

/** 说明 normalizedTotal 的稳定结构与职责边界。 */
function normalizedTotal(total: number): number {
  return Number.isSafeInteger(total) && total >= 0 ? total : 0
}

/** 说明 PaginationControls 的稳定结构与职责边界。 */
export function PaginationControls({
  request,
  total,
  labels,
  onPageChange,
  onPageSizeChange,
  disabled = false,
  showRange = true
}: PaginationControlsProps) {
  const pageCount = Math.ceil(normalizedTotal(total) / request.pageSize)
  const validPage = request.page <= Math.max(1, pageCount)

  return (
    <nav aria-label={labels.navigation} className={classes.footer}>
      <Group align="center" justify="space-between" wrap="wrap" gap="md">
        {labels.range && validPage && showRange && (
          <Text size="sm" c="dimmed" role="status" data-numeric>
            {labels.range(
              normalizedTotal(total) ? (request.page - 1) * request.pageSize + 1 : 0,
              Math.min(request.page * request.pageSize, normalizedTotal(total)),
              normalizedTotal(total)
            )}
          </Text>
        )}
        <div className={classes.controls}>
          <div className={classes.pageSize}>
            <Text component="span" size="sm" c="dimmed">
              {labels.pageSize}
            </Text>
            <Select
              aria-label={labels.pageSize}
              placeholder={labels.pageSizePlaceholder ?? labels.pageSize}
              value={String(request.pageSize)}
              data={PAGE_SIZES.map((value) => ({ value: String(value), label: String(value) }))}
              allowDeselect={false}
              disabled={disabled}
              className={classes.capacity}
              size="sm"
              onChange={(value) => {
                const pageSize = Number(value)
                if (isPageSize(pageSize)) onPageSizeChange(pageSize)
              }}
            />
          </div>
          {pageCount > 0 && validPage ? (
            <Pagination
              className={classes.pagination}
              layout="responsive"
              formatLabel={({ page, totalPages }) =>
                labels.summary?.(page, totalPages) ?? labels.page(page)
              }
              total={pageCount}
              value={request.page}
              onChange={onPageChange}
              disabled={disabled}
              size="sm"
              getItemProps={(page) => ({ "aria-label": labels.page(page) })}
              getControlProps={(control) => {
                if (control === "previous") return { "aria-label": labels.previous }
                if (control === "next") return { "aria-label": labels.next }
                return {}
              }}
            />
          ) : null}
        </div>
      </Group>
    </nav>
  )
}
