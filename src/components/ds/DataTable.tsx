"use client";

import React, { type ReactNode } from "react";
import { Pagination } from "@astryxdesign/core/Pagination";
import {
  Table,
  pixel,
  proportional,
  useTableSelection,
  useTableSelectionState,
  useTableStickyColumns,
  type TableColumn as AstryxTableColumn,
  type TableDensity,
  type TablePlugin,
} from "@astryxdesign/core/Table";
import { X } from "lucide-react";
import { resolveTableHeaderIcon } from "@/design-system/registries";
import { AppEmptyState, InlineErrorBanner, TableSkeleton } from "./Feedback";
import { AppCheckbox, AppSelect } from "./FormControls";
import { useDragScrollX } from "./useDragScrollX";

export { pixel, proportional };

export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export type TableColumn<T extends object> = Omit<
  AstryxTableColumn<Record<string, unknown>>,
  "renderCell"
> & {
  renderCell?: (item: T, index: number) => ReactNode;
  /** Optional custom icon for the column header; pass `false` to hide the automatic icon. */
  headerIcon?: ReactNode | false;
};

export interface DataTablePaginationConfig {
  page: number;
  pageSize: number;
  totalItems: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  itemLabel?: string;
}

export interface DataTableSelectionConfig<T extends object> {
  selectedKeys: Set<string>;
  onSelectedKeysChange: React.Dispatch<React.SetStateAction<Set<string>>>;
  getIsItemSelectable?: (item: T) => boolean;
  getIsItemEnabled?: (item: T) => boolean;
  actions: ReactNode;
  selectionLabel?: (count: number) => ReactNode;
}

/**
 * SINGLE SOURCE OF TRUTH DataTable wrapping Astryx Table, Pagination, Selection Toolbar,
 * Skeleton loading, Error banner, Empty state, and optional Card Grid view.
 */
export function DataTable<T extends object>({
  data,
  columns,
  idKey,
  density = "balanced",
  isLoading = false,
  error,
  isUnauthorized = false,
  loginNextPath,
  onRetry,
  emptyTitle = "Chưa có dữ liệu",
  emptyDescription = "Thử điều chỉnh bộ lọc hoặc thêm bản ghi mới.",
  emptyActions,
  pagination,
  selection,
  viewMode = "table",
  renderCard,
  mobileCardMode = true,
  headerSlot,
  toolbar,
  hasTopScrollbar = false,
}: {
  data: T[];
  columns: TableColumn<T>[];
  idKey: (keyof T & string) | ((item: T) => string);
  density?: TableDensity;
  isLoading?: boolean;
  error?: string | null;
  isUnauthorized?: boolean;
  loginNextPath?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActions?: ReactNode;
  pagination?: DataTablePaginationConfig;
  selection?: DataTableSelectionConfig<T>;
  viewMode?: "table" | "grid";
  renderCard?: (item: T, index: number) => ReactNode;
  /** Tự động chuyển sang dạng thẻ trên màn hình nhỏ (< 768px) để đồng bộ mọi bảng. */
  mobileCardMode?: boolean;
  headerSlot?: ReactNode;
  /** Optional unified toolbar rendered inside the top of the table frame with a bottom divider. */
  toolbar?: ReactNode;
  /** Hiển thị thêm thanh cuộn ngang đồng bộ ở đỉnh bảng (hữu ích cho bảng nhiều cột). */
  hasTopScrollbar?: boolean;
}) {
  const [fallbackKeys, setFallbackKeys] = React.useState<Set<string>>(() => new Set());
  const [isDesktop, setIsDesktop] = React.useState(true);
  const tableScrollHostRef = React.useRef<HTMLDivElement | null>(null);
  const topScrollRef = React.useRef<HTMLDivElement | null>(null);
  const syncingScrollRef = React.useRef<"top" | "body" | null>(null);
  const [topScrollWidth, setTopScrollWidth] = React.useState(0);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const showCustomCards = Boolean(renderCard) && (viewMode === "grid" || (!isDesktop && mobileCardMode));
  const showAutoMobileCards = !renderCard && !isDesktop && mobileCardMode;
  const isCardPresentation = showCustomCards || showAutoMobileCards;

  useDragScrollX(tableScrollHostRef, {
    selector: ".astryx-table-scroll-wrapper",
    rebindKey: `${data.length}-${isLoading}-${isCardPresentation ? "cards" : "table"}-${Boolean(error)}`,
  });

  React.useEffect(() => {
    if (!hasTopScrollbar || error || isLoading || data.length === 0 || isCardPresentation) {
      setTopScrollWidth(0);
      return;
    }
    const bodyEl = tableScrollHostRef.current?.querySelector<HTMLElement>(
      ".astryx-table-scroll-wrapper",
    );
    if (!bodyEl) {
      setTopScrollWidth(0);
      return;
    }

    const measure = () => {
      const overflowing = bodyEl.scrollWidth > bodyEl.clientWidth + 2;
      setTopScrollWidth(overflowing ? bodyEl.scrollWidth : 0);
      if (topScrollRef.current) {
        topScrollRef.current.scrollLeft = bodyEl.scrollLeft;
      }
    };

    const handleBodyScroll = () => {
      if (syncingScrollRef.current === "top") return;
      const topEl = topScrollRef.current;
      if (!topEl) return;
      syncingScrollRef.current = "body";
      topEl.scrollLeft = bodyEl.scrollLeft;
      window.requestAnimationFrame(() => {
        if (syncingScrollRef.current === "body") syncingScrollRef.current = null;
      });
    };

    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(bodyEl);
    if (bodyEl.firstElementChild) {
      observer?.observe(bodyEl.firstElementChild);
    }
    bodyEl.addEventListener("scroll", handleBodyScroll, { passive: true });
    window.addEventListener("resize", measure);

    return () => {
      observer?.disconnect();
      bodyEl.removeEventListener("scroll", handleBodyScroll);
      window.removeEventListener("resize", measure);
    };
  }, [hasTopScrollbar, error, isLoading, data.length, columns.length, isCardPresentation]);

  React.useEffect(() => {
    if (topScrollWidth <= 0) return;
    const bodyEl = tableScrollHostRef.current?.querySelector<HTMLElement>(
      ".astryx-table-scroll-wrapper",
    );
    if (topScrollRef.current && bodyEl) {
      topScrollRef.current.scrollLeft = bodyEl.scrollLeft;
    }
  }, [topScrollWidth]);

  const handleTopScroll = React.useCallback(() => {
    if (syncingScrollRef.current === "body") return;
    const topEl = topScrollRef.current;
    const bodyEl = tableScrollHostRef.current?.querySelector<HTMLElement>(
      ".astryx-table-scroll-wrapper",
    );
    if (!topEl || !bodyEl) return;
    syncingScrollRef.current = "top";
    bodyEl.scrollLeft = topEl.scrollLeft;
    window.requestAnimationFrame(() => {
      if (syncingScrollRef.current === "top") syncingScrollRef.current = null;
    });
  }, []);

  const selectionEnabled = Boolean(selection);
  const tableData = data as unknown as Record<string, unknown>[];
  const tableColumns = React.useMemo<AstryxTableColumn<Record<string, unknown>>[]>(
    () =>
      columns.map((col) => {
        const { headerIcon, header, renderCell, ...rest } = col;
        const isActionsCol = col.key === "actions";
        const safeRenderCell = renderCell
          ? (item: Record<string, unknown>, index: number) => (
              <div
                className={
                  isActionsCol
                    ? "ds-table-cell-inner ds-table-actions-cell flex items-center justify-end whitespace-nowrap"
                    : "ds-table-cell-inner min-w-0 max-w-full"
                }
              >
                {renderCell(item as T, index)}
              </div>
            )
          : undefined;

        if (headerIcon === false || !header || (headerIcon === undefined && col.key === "actions")) {
          return {
            ...rest,
            header:
              typeof header === "string" ? (
                <span
                  className="inline-block min-w-0 max-w-full whitespace-normal text-balance break-normal leading-snug"
                  title={header}
                >
                  {header}
                </span>
              ) : (
                header
              ),
            renderCell: safeRenderCell,
          } as unknown as AstryxTableColumn<Record<string, unknown>>;
        }
        const IconComp =
          headerIcon === undefined
            ? resolveTableHeaderIcon(col.key, typeof header === "string" ? header : undefined)
            : null;
        const iconNode =
          headerIcon !== undefined
            ? headerIcon
            : IconComp
              ? <IconComp className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              : null;

        const alignClass =
          col.align === "end"
            ? "justify-end"
            : col.align === "center"
              ? "justify-center"
              : "justify-start";

        return {
          ...rest,
          renderCell: safeRenderCell,
          header: (
            <span
              className={`inline-flex min-w-0 max-w-full items-center gap-1.5 ${alignClass}`}
              title={typeof header === "string" ? header : undefined}
            >
              {iconNode}
              <span className="min-w-0 whitespace-normal text-balance break-normal leading-snug">
                {header}
              </span>
            </span>
          ),
        } as unknown as AstryxTableColumn<Record<string, unknown>>;
      }),
    [columns],
  );
  const tableIdKey = idKey as string | ((item: Record<string, unknown>) => string);

  const { selectionConfig, selectionState } = useTableSelectionState<Record<string, unknown>>({
    data: tableData,
    idKey: tableIdKey,
    selectedKeys: selection?.selectedKeys ?? fallbackKeys,
    setSelectedKeys: selection?.onSelectedKeysChange ?? setFallbackKeys,
    getIsItemSelectable: selection?.getIsItemSelectable as
      | ((item: Record<string, unknown>) => boolean)
      | undefined,
    getIsItemEnabled: selection?.getIsItemEnabled as
      | ((item: Record<string, unknown>) => boolean)
      | undefined,
  });

  const selectionPlugin = useTableSelection<Record<string, unknown>>(selectionConfig);
  const hasTrailingActions =
    columns.length > 0 && columns[columns.length - 1]?.key === "actions";
  const stickyColumnsPlugin = useTableStickyColumns<Record<string, unknown>>({
    endKeys: hasTrailingActions ? ["actions"] : undefined,
  });

  const plugins = React.useMemo<Record<string, TablePlugin<Record<string, unknown>>> | undefined>(() => {
    const map: Record<string, TablePlugin<Record<string, unknown>>> = {};
    if (selectionEnabled) map.selection = selectionPlugin;
    // Chỉ ghim cột thao tác từ tablet/desktop (>= 768px) để mobile không bị che nội dung giữa.
    if (hasTrailingActions && isDesktop) map.stickyColumns = stickyColumnsPlugin;
    return Object.keys(map).length > 0 ? map : undefined;
  }, [hasTrailingActions, isDesktop, selectionEnabled, selectionPlugin, stickyColumnsPlugin]);

  const rowIndexStart = pagination
    ? (pagination.page - 1) * pagination.pageSize + 1
    : 1;

  const selectedCount = selection?.selectedKeys.size ?? selectionState.selectedCount;
  const resolveRowKey = React.useCallback(
    (item: T) => (typeof idKey === "function" ? idKey(item) : String(item[idKey])),
    [idKey],
  );

  const renderColumnContent = React.useCallback(
    (col: TableColumn<T>, item: T, index: number): ReactNode => {
      if (col.renderCell) return col.renderCell(item, index);
      const rawValue = (item as Record<string, unknown>)[col.key];
      if (rawValue === null || rawValue === undefined || rawValue === "") {
        return <span className="text-xs text-secondary">—</span>;
      }
      return String(rawValue);
    },
    [],
  );

  const mobileCardStructure = React.useMemo(() => {
    const actionsCol = columns.find((col) => col.key === "actions") ?? null;
    const dataCols = columns.filter((col) => col.key !== "actions");
    const hasLeadingIndex =
      dataCols.length > 1 && /^(stt|index|rowNumber|row_number)$/i.test(dataCols[0].key);
    const indexCol = hasLeadingIndex ? dataCols[0] : null;
    const primaryCol = hasLeadingIndex ? dataCols[1] : (dataCols[0] ?? null);
    const detailCols = hasLeadingIndex ? dataCols.slice(2) : dataCols.slice(1);
    return { actionsCol, indexCol, primaryCol, detailCols };
  }, [columns]);

  const activeSelectedKeys = selection?.selectedKeys ?? fallbackKeys;
  const selectablePageKeys = React.useMemo(() => {
    if (!selectionEnabled || !showAutoMobileCards) return [];
    return data
      .filter((item) => {
        const selectable = selection?.getIsItemSelectable
          ? selection.getIsItemSelectable(item)
          : true;
        const enabled = selection?.getIsItemEnabled ? selection.getIsItemEnabled(item) : true;
        return selectable && enabled;
      })
      .map(resolveRowKey);
  }, [data, resolveRowKey, selection, selectionEnabled, showAutoMobileCards]);

  const selectedPageCount = React.useMemo(
    () => selectablePageKeys.filter((k) => activeSelectedKeys.has(k)).length,
    [activeSelectedKeys, selectablePageKeys],
  );

  const handleToggleMobileRow = React.useCallback(
    (key: string, checked: boolean) => {
      if (!selection) return;
      selection.onSelectedKeysChange((prev) => {
        const next = new Set(prev);
        if (checked) next.add(key);
        else next.delete(key);
        return next;
      });
    },
    [selection],
  );

  const handleToggleMobilePageAll = React.useCallback(
    (checked: boolean) => {
      if (!selection || selectablePageKeys.length === 0) return;
      selection.onSelectedKeysChange((prev) => {
        const next = new Set(prev);
        for (const key of selectablePageKeys) {
          if (checked) next.add(key);
          else next.delete(key);
        }
        return next;
      });
    },
    [selectablePageKeys, selection],
  );

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {headerSlot}

      <div className="ds-table-shell min-w-0 overflow-hidden rounded-xl border border-border bg-surface">
        {toolbar ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-surface px-4 py-3">
            {toolbar}
          </div>
        ) : null}
        {error ? (
          <div className="p-4">
            <InlineErrorBanner
              message={error}
              onRetry={onRetry}
              isUnauthorized={isUnauthorized}
              loginNextPath={loginNextPath}
            />
          </div>
        ) : isLoading ? (
          <TableSkeleton rows={Math.min(pagination?.pageSize ?? 6, 8)} columns={Math.min(columns.length, 6)} />
        ) : data.length === 0 ? (
          <AppEmptyState title={emptyTitle} description={emptyDescription} actions={emptyActions} />
        ) : showCustomCards && renderCard ? (
          <div className="grid grid-cols-1 gap-3 bg-muted/30 p-3 md:grid-cols-2 xl:grid-cols-3 ds-fade-in">
            {data.map((item, idx) => (
              <React.Fragment key={resolveRowKey(item)}>
                {renderCard(item, idx)}
              </React.Fragment>
            ))}
          </div>
        ) : showAutoMobileCards ? (
          <div className="flex flex-col gap-3 bg-muted/30 p-3 ds-fade-in">
            {selectionEnabled && selectablePageKeys.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                <AppCheckbox
                  label="Chọn tất cả trên trang này"
                  value={
                    selectedPageCount === selectablePageKeys.length
                      ? true
                      : selectedPageCount > 0
                        ? "indeterminate"
                        : false
                  }
                  onChange={handleToggleMobilePageAll}
                />
                <span className="font-medium tabular-nums text-secondary">
                  Đã chọn <strong className="font-semibold text-primary">{selectedPageCount}</strong>/{selectablePageKeys.length}
                </span>
              </div>
            ) : null}

            <div className="flex flex-col gap-3">
              {data.map((item, idx) => {
                const rowKey = resolveRowKey(item);
                const isSelected = selectionEnabled && activeSelectedKeys.has(rowKey);
                const isSelectable = selection?.getIsItemSelectable
                  ? selection.getIsItemSelectable(item)
                  : true;
                const isEnabled = selection?.getIsItemEnabled
                  ? selection.getIsItemEnabled(item)
                  : true;
                const { actionsCol, indexCol, primaryCol, detailCols } = mobileCardStructure;

                return (
                  <article
                    key={rowKey}
                    className={`flex min-w-0 flex-col gap-3 rounded-xl border p-3.5 shadow-[0_1px_2px_0_var(--shell-shadow-soft)] transition-colors duration-150 [overflow-wrap:anywhere] ${
                      isSelected
                        ? "border-accent/60 bg-accent-muted/20"
                        : "border-border bg-surface"
                    }`}
                  >
                    {primaryCol || selectionEnabled || indexCol ? (
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          {selectionEnabled ? (
                            <div className="shrink-0 pt-0.5">
                              <AppCheckbox
                                label="Chọn bản ghi"
                                isLabelHidden
                                value={isSelected}
                                isDisabled={!isSelectable || !isEnabled}
                                onChange={(checked) => handleToggleMobileRow(rowKey, checked)}
                              />
                            </div>
                          ) : null}
                          {primaryCol ? (
                            <div className="min-w-0 flex-1 [&_.truncate]:overflow-visible [&_.truncate]:text-clip [&_.truncate]:whitespace-normal [&_.truncate]:[overflow-wrap:anywhere] [&_.line-clamp-2]:line-clamp-none">
                              {renderColumnContent(primaryCol, item, idx)}
                            </div>
                          ) : null}
                        </div>
                        {indexCol ? (
                          <span className="ds-timeline-pill shrink-0 font-mono text-xs tabular-nums">
                            {renderColumnContent(indexCol, item, idx)}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {detailCols.length > 0 ? (
                      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2.5 border-t border-border pt-3 min-[520px]:grid-cols-2">
                        {detailCols.map((col, colIdx) => {
                          const headerText = typeof col.header === "string" ? col.header : "";
                          const IconComp =
                            col.headerIcon === undefined
                              ? resolveTableHeaderIcon(col.key, headerText || undefined)
                              : null;
                          const isOddLast =
                            detailCols.length % 2 === 1 && colIdx === detailCols.length - 1;
                          return (
                            <div
                              key={col.key}
                              className={`flex min-w-0 flex-col gap-1 ${
                                isOddLast ? "min-[520px]:col-span-2" : ""
                              }`}
                            >
                              {col.header ? (
                                <dt className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary">
                                  {IconComp ? (
                                    <IconComp
                                      className="h-3.5 w-3.5 shrink-0 text-accent/80"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span className="leading-snug">{col.header}</span>
                                </dt>
                              ) : null}
                              <dd className="m-0 min-w-0 max-w-full text-sm text-primary [&_.truncate]:overflow-visible [&_.truncate]:text-clip [&_.truncate]:whitespace-normal [&_.truncate]:[overflow-wrap:anywhere] [&_.line-clamp-2]:line-clamp-none">
                                {renderColumnContent(col, item, idx)}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    ) : null}

                    {actionsCol ? (
                      <div className="mt-auto flex flex-wrap items-center justify-end gap-1.5 border-t border-border pt-2.5">
                        {renderColumnContent(actionsCol, item, idx)}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="w-full ds-fade-in">
            {hasTopScrollbar ? (
              <div
                ref={topScrollRef}
                onScroll={handleTopScroll}
                hidden={topScrollWidth === 0}
                aria-label="Thanh cuộn ngang phía trên bảng"
                className="w-full overflow-x-auto overflow-y-hidden overscroll-x-contain border-b border-border bg-muted/40 [&[hidden]]:hidden"
              >
                <div style={{ width: `${topScrollWidth}px`, height: "1px" }} />
              </div>
            ) : null}
            <div ref={tableScrollHostRef} className="ds-table-shell-scroll w-full">
              <Table
                data={tableData}
                columns={tableColumns}
                idKey={tableIdKey}
                density={density}
                dividers="rows"
                hasHover
                verticalAlign="middle"
                rowIndexStart={rowIndexStart}
                rowCount={pagination?.totalItems ?? data.length}
                plugins={plugins}
              />
            </div>
          </div>
        )}
      </div>

      {pagination && pagination.totalItems > 0 ? (
        <AppPagination {...pagination} />
      ) : null}

      {selectionEnabled && selectedCount > 0 ? (
        <div
          className="ds-selection-dock"
          role="region"
          aria-label="Thao tác hàng loạt mục đã chọn"
        >
          <div className="ds-selection-pill">
            <div className="inline-flex shrink-0 items-center gap-2" role="status" aria-live="polite">
              <span className="ds-selection-badge">
                {selectedCount.toLocaleString("vi-VN")}
              </span>
              <span className="hidden whitespace-nowrap text-xs font-semibold text-primary sm:inline">
                {selection?.selectionLabel ? selection.selectionLabel(selectedCount) : "hồ sơ đã chọn"}
              </span>
            </div>

            <span className="hidden h-5 w-px shrink-0 bg-border sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {selection?.actions}
            </div>

            <button
              type="button"
              className="ds-selection-clearBtn"
              aria-label="Bỏ chọn tất cả"
              title="Bỏ chọn tất cả"
              onClick={() => selection?.onSelectedKeysChange(new Set())}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AppPagination({
  page,
  pageSize,
  totalItems,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
  itemLabel = "bản ghi",
}: DataTablePaginationConfig) {
  const lastPage = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const safePage = Math.min(Math.max(1, page), lastPage);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = totalItems === 0 ? 0 : Math.min(totalItems, safePage * pageSize);

  const normalizedOptions = React.useMemo(() => {
    const base = pageSizeOptions.length > 0 ? pageSizeOptions : DEFAULT_PAGE_SIZE_OPTIONS;
    const set = new Set<number>(base);
    if (Number.isFinite(pageSize) && pageSize > 0) set.add(pageSize);
    return Array.from(set)
      .sort((a, b) => a - b)
      .map((n) => ({ value: String(n), label: String(n) }));
  }, [pageSize, pageSizeOptions]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs">
      <span className="text-secondary">
        Hiển thị <strong className="font-semibold text-primary">{start}–{end}</strong> /{" "}
        <strong className="font-semibold text-primary">{totalItems}</strong> {itemLabel}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {onPageSizeChange && normalizedOptions.length > 0 ? (
          <span className="ds-pagination-size">
            <AppSelect
              label="Số bản ghi mỗi trang"
              isLabelHidden
              size="sm"
              width={82}
              hasClear={false}
              hasSearch={false}
              value={String(pageSize)}
              options={normalizedOptions}
              onChange={(val) => {
                const next = Number(val);
                if (Number.isFinite(next) && next > 0 && next !== pageSize) {
                  onPageSizeChange(next);
                }
              }}
            />
          </span>
        ) : null}
        <Pagination
          page={safePage}
          pageSize={pageSize}
          totalItems={totalItems}
          onChange={onPageChange}
          variant="pages"
          size="sm"
          label="Phân trang danh sách"
        />
      </div>
    </div>
  );
}
