import React, { useState, type ReactNode } from "react"
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react"
import { SelectField } from "./fields"
import { Button, Input, Sheet } from "./components"
export type { ColumnDef }

export function DataTable<T>({
  columns,
  data,
  detail,
  empty = "No records yet",
  label = "Records",
  getRowId,
  onClose,
  actions,
  facet,
}: {
  columns: ColumnDef<T>[]
  data: T[]
  detail?: (item: T) => ReactNode
  empty?: ReactNode
  label?: string
  getRowId?: (item: T) => string
  onClose?: () => void
  actions?: ReactNode
  facet?: string
}) {
  const [selected, select] = useState<string>()
  const [query, filter] = useState("")
  const table = useReactTable({
    columns,
    data,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    state: { globalFilter: query },
    globalFilterFn: "includesString",
    autoResetPageIndex: false,
  })
  const facetColumn = facet
    ? table.getAllLeafColumns().find((c) => c.columnDef.header === facet)
    : undefined
  const choices = facetColumn
    ? Array.from(
        new Set(table.getCoreRowModel().rows.map((r) => String(r.getValue(facetColumn.id)))),
      ).sort()
    : []
  const selectedFacet = String(facetColumn?.getFilterValue() ?? "")
  const count = table.getFilteredRowModel().rows.length
  const pages = Math.max(1, table.getPageCount())
  const page = table.getState().pagination.pageIndex
  React.useEffect(() => {
    if (page >= pages) table.setPageIndex(pages - 1)
  }, [pages, page])
  const sort = table.getState().sorting[0]
  const current = selected === undefined ? undefined : table.getCoreRowModel().rowsById[selected]
  return (
    <div className="v-table" role="region" aria-label={label}>
      <div className="v-toolbar">
        <div className="v-search">
          <Search />
          <Input
            type="search"
            aria-label={"Filter " + label}
            placeholder={"Search " + label.toLowerCase()}
            value={query}
            onChange={(e) => {
              filter(e.target.value)
              table.setPageIndex(0)
            }}
          />
        </div>
        {facetColumn && (choices.length > 1 || selectedFacet) && (
          <SelectField
            hideLabel
            label={facet!}
            value={selectedFacet || "__all"}
            options={[
              { value: "__all", label: "All statuses" },
              ...new Set([...choices, ...(selectedFacet ? [selectedFacet] : [])]),
            ]}
            onChange={(value) => {
              facetColumn.setFilterValue(value === "__all" ? undefined : value)
              table.setPageIndex(0)
            }}
          />
        )}
        {query && (
          <span>
            {count} {count === 1 ? "result" : "results"}
          </span>
        )}
        {actions}
      </div>
      <SelectField
        hideLabel
        className="v-mobile-sort"
        label={"Sort " + label}
        value={sort ? JSON.stringify([sort.id, sort.desc]) : "default"}
        options={[
          { label: "Default order", value: "default" },
          ...table
            .getFlatHeaders()
            .filter((h) => h.column.getCanSort())
            .flatMap((h) =>
              [false, true].map((desc) => ({
                label:
                  (typeof h.column.columnDef.header === "string"
                    ? h.column.columnDef.header
                    : h.column.id) +
                  " · " +
                  (desc ? "Descending" : "Ascending"),
                value: JSON.stringify([h.column.id, desc]),
              })),
            ),
        ]}
        onChange={(value) => {
          if (value === "default") table.setSorting([])
          else {
            const [id, desc] = JSON.parse(value)
            table.setSorting([{ id, desc }])
          }
          table.setPageIndex(0)
        }}
      />
      <div
        className="v-grid"
        style={{ gridTemplateColumns: "repeat(" + columns.length + ",minmax(112px,1fr)) 28px" }}
      >
        {table.getFlatHeaders().map((h) => {
          const sorted = h.column.getIsSorted(),
            Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown
          return (
            <button
              type="button"
              className="v-sort"
              key={h.id}
              disabled={!h.column.getCanSort()}
              onClick={(event) => {
                h.column.getToggleSortingHandler()?.(event)
                table.setPageIndex(0)
              }}
            >
              {flexRender(h.column.columnDef.header, h.getContext())}
              {h.column.getCanSort() && <Icon aria-label={sorted || "Sort"} />}
            </button>
          )
        })}
        <span />
        {!count && (
          <div className="v-empty" role="status">
            {query || selectedFacet ? "No matching records" : empty}
          </div>
        )}
        {table.getRowModel().rows.map((row) => {
          const cells = row.getVisibleCells().map((c) => (
            <span
              key={c.id}
              data-label={
                typeof c.column.columnDef.header === "string" ? c.column.columnDef.header : c.column.id
              }
            >
              {flexRender(c.column.columnDef.cell, c.getContext())}
            </span>
          ))
          return detail ? (
            <button
              type="button"
              key={row.id}
              className="v-row"
              aria-haspopup="dialog"
              onClick={() => select(row.id)}
            >
              {cells}
              <ChevronRight />
            </button>
          ) : (
            <div key={row.id} className="v-row">
              {cells}
            </div>
          )
        })}
      </div>
      {pages > 1 && (
        <div className="v-pagination">
          <Button
            aria-label="Previous page"
            variant="outline"
            disabled={!page}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft />
          </Button>
          Page {page + 1} of {pages}
          <Button
            aria-label="Next page"
            variant="outline"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
      {detail && current && (
        <Sheet
          title={label}
          onClose={() => {
            select(undefined)
            onClose?.()
          }}
        >
          <dl>
            {current.getVisibleCells().map((c) => (
              <div key={c.id}>
                <dt>
                  {typeof c.column.columnDef.header === "string"
                    ? c.column.columnDef.header
                    : c.column.id}
                </dt>
                <dd>{flexRender(c.column.columnDef.cell, c.getContext())}</dd>
              </div>
            ))}
          </dl>
          {detail(current.original)}
        </Sheet>
      )}
    </div>
  )
}
