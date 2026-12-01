import { Paper, Table, type TableProps } from "@mantine/core"
import type { ReactNode } from "react"
import { useGridLayout } from "./gridInteractions"
import classes from "./listSurface.module.css"

/** 列表表面统一边框、滚动区和页脚，保留调用方的数据与状态归属。 */
export function ListSurface({
  children,
  label,
  footer,
  scroll = true
}: {
  children: ReactNode
  label: string
  footer?: ReactNode
  minWidth?: number
  scroll?: boolean
}) {
  return (
    <Paper
      component="div"
      withBorder
      radius="lg"
      className={classes.surface}
      role={scroll ? undefined : "region"}
      aria-label={scroll ? undefined : label}
    >
      {scroll ? (
        <div role="region" aria-label={label} tabIndex={0} className={classes.scroll}>
          {children}
        </div>
      ) : (
        children
      )}
      {footer}
    </Paper>
  )
}

/** 同一表格组合固定密度和表头样式，领域仅声明列与行。 */
export function ListTable({
  className,
  responsiveColumns = [],
  ...props
}: TableProps & { responsiveColumns?: readonly { label: string; width: number }[] }) {
  const layout = useGridLayout(
    responsiveColumns.length || 1,
    responsiveColumns.map((column) => column.width)
  )
  return (
    <div
      ref={(element) => {
        layout.ref.current = element
      }}
      className={classes.layout}
      data-stacked={layout.stacked || undefined}
    >
      <span data-grid-probe aria-hidden="true" className={classes.probe} />
      <Table
        {...props}
        layout="fixed"
        stickyHeader
        stickyHeaderOffset={0}
        horizontalSpacing="sm"
        verticalSpacing="sm"
        striped
        highlightOnHover
        role="table"
        className={[classes.table, className].filter(Boolean).join(" ")}
      />
    </div>
  )
}

/** 旧领域表格显式提供字段标签，在窄容器保留内容及动作的完整访问。 */
export function ListCell({
  label,
  children,
  rowHeader = false,
  className
}: {
  label: string
  children: ReactNode
  rowHeader?: boolean
  className?: string
}) {
  const content = (
    <>
      <span aria-hidden="true" className={classes.cellLabel}>
        {label}
      </span>
      <div className={classes.content}>{children}</div>
    </>
  )
  return rowHeader ? (
    <Table.Th role="rowheader" scope="row" className={className}>
      {content}
    </Table.Th>
  ) : (
    <Table.Td role="cell" className={className}>
      {content}
    </Table.Td>
  )
}
