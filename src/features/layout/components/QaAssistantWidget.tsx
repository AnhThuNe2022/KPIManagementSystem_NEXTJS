"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Info,
  KeyRound,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCog,
  X,
} from "lucide-react";
import {
  AppButton,
  AppIconButton,
  AppSearchInput,
} from "@/components/ds";
import { normalizeVietnamese } from "@/lib/format/formatters";
import {
  QA_GREETING,
  QA_ITEMS,
  QA_ROBOT_LOTTIE_URL,
  type QaAnswerBlock,
  type QaCalloutTone,
  type QaIconName,
  type QaItem,
} from "../data/qaAssistantData";

const QA_MINIMIZED_STORAGE_KEY = "dcg-qa-assistant-minimized";

interface ChatEntry {
  uid: string;
  item: QaItem;
}

const ITEM_ICON_MAP: Record<QaIconName, React.ComponentType<{ className?: string }>> = {
  shield: ShieldCheck,
  key: KeyRound,
  phone: PhoneCall,
  search: Search,
  userCog: UserCog,
};

const CALLOUT_STYLE_MAP: Record<
  QaCalloutTone,
  { box: string; title: string; icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    box: "border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] text-primary",
    title: "text-[var(--ribbon-blue-ink)]",
    icon: Info,
  },
  success: {
    box: "border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] text-primary",
    title: "text-[var(--ribbon-green-ink)]",
    icon: CheckCircle2,
  },
  warning: {
    box: "border-[var(--ribbon-orange-border)] bg-[var(--ribbon-orange-bg)] text-primary",
    title: "text-[var(--ribbon-orange-ink)]",
    icon: AlertTriangle,
  },
  danger: {
    box: "border-[var(--ribbon-red-border)] bg-[var(--ribbon-red-bg)] text-primary",
    title: "text-[var(--ribbon-red-ink)]",
    icon: AlertTriangle,
  },
};

function AnswerBlockView({ block }: { block: QaAnswerBlock }) {
  if (block.type === "paragraph") {
    return <p className="text-[13px] leading-relaxed text-primary">{block.text}</p>;
  }

  if (block.type === "callout") {
    const toneStyle = CALLOUT_STYLE_MAP[block.tone];
    const ToneIcon = toneStyle.icon;
    return (
      <div className={`rounded-xl border px-3 py-2.5 ${toneStyle.box}`}>
        {block.title ? (
          <div className={`mb-1 flex items-center gap-1.5 text-xs font-bold ${toneStyle.title}`}>
            <ToneIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{block.title}</span>
          </div>
        ) : null}
        <p className="text-[13px] leading-relaxed">{block.text}</p>
      </div>
    );
  }

  if (block.type === "bullets") {
    return (
      <div className="flex flex-col gap-1.5">
        {block.title ? (
          <p className="text-[13px] font-semibold text-primary">{block.title}</p>
        ) : null}
        <ul className="flex flex-col gap-1.5 pl-0">
          {block.items.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-lg border border-border bg-[var(--shell-well)] px-2.5 py-2 text-[13px] leading-snug text-primary"
            >
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--deoca-blue)]"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (block.type === "cases") {
    return (
      <div className="flex flex-col gap-2">
        {block.intro ? (
          <p className="text-[13px] font-semibold text-primary">{block.intro}</p>
        ) : null}
        {block.items.map((item) => {
          const toneStyle = CALLOUT_STYLE_MAP[item.tone];
          const ToneIcon = toneStyle.icon;
          return (
            <div key={item.title} className={`rounded-xl border px-3 py-2.5 ${toneStyle.box}`}>
              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                <ToneIcon className={`h-3.5 w-3.5 shrink-0 ${toneStyle.title}`} aria-hidden="true" />
                <span className={`text-[11px] font-bold uppercase tracking-wide ${toneStyle.title}`}>
                  {item.badge}
                </span>
                <span className="text-[13px] font-bold text-primary">· {item.title}</span>
              </div>
              <p className="text-[13px] leading-relaxed text-primary">{item.body}</p>
            </div>
          );
        })}
      </div>
    );
  }

  if (block.type === "steps") {
    return (
      <ol className="flex flex-col gap-1.5 pl-0">
        {block.items.map((item) => (
          <li
            key={item.step}
            className="flex items-start gap-2.5 rounded-lg border border-border bg-[var(--shell-well)] px-2.5 py-2 text-[13px] leading-snug text-primary"
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--deoca-navy)] text-[11px] font-bold text-[var(--shell-on-wedge)] tabular-nums">
              {item.step}
            </span>
            <span className="pt-0.5">{item.text}</span>
          </li>
        ))}
      </ol>
    );
  }

  if (block.type === "hierarchy") {
    return (
      <div className="rounded-xl border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] p-3">
        <div className="text-xs font-bold text-[var(--ribbon-blue-ink)]">{block.title}</div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {block.levels.map((level, idx) => (
            <React.Fragment key={level}>
              <span className="inline-flex items-center rounded-lg border border-[var(--ribbon-blue-border)] bg-surface px-2.5 py-1 text-xs font-bold text-primary shadow-xs">
                {level}
              </span>
              {idx < block.levels.length - 1 ? (
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--ribbon-blue-ink)]"
                  aria-hidden="true"
                />
              ) : null}
            </React.Fragment>
          ))}
        </div>
        <div className="mt-2.5 border-t border-[var(--ribbon-blue-border)] pt-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--ribbon-blue-ink)]">
            {block.principlesTitle}
          </div>
          <ul className="mt-1 flex flex-col gap-1 pl-0">
            {block.principles.map((line) => (
              <li key={line} className="flex items-start gap-1.5 text-xs leading-snug text-primary">
                <span
                  className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--ribbon-blue-dot)]"
                  aria-hidden="true"
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-bold uppercase tracking-wide text-secondary">{block.title}</div>
      {block.items.map((rule) => {
        const toneBox =
          rule.tone === "warning"
            ? "border-[var(--ribbon-orange-border)] bg-[var(--ribbon-orange-bg)]"
            : rule.tone === "info"
              ? "border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)]"
              : "border-border bg-[var(--shell-well)]";

        return (
          <div key={rule.code} className={`rounded-xl border px-3 py-2.5 ${toneBox}`}>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-5 items-center rounded-md bg-surface px-1.5 text-[11px] font-extrabold tabular-nums text-accent border border-border">
                {rule.code}
              </span>
              <span className="text-[13px] font-bold leading-snug text-primary">
                {rule.condition}
              </span>
            </div>

            {rule.roles && rule.roles.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-secondary">Vai trò:</span>
                {rule.roles.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center rounded-full border border-[var(--ribbon-blue-border)] bg-surface px-2 py-0.5 text-[11px] font-bold text-[var(--ribbon-blue-ink)]"
                  >
                    {role}
                  </span>
                ))}
              </div>
            ) : null}

            <ul className="mt-1.5 flex flex-col gap-1 pl-0">
              {rule.details.map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-1.5 text-xs leading-relaxed text-primary"
                >
                  <ArrowRight
                    className="mt-1 h-3 w-3 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function QaAssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [pickerExpanded, setPickerExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const launcherBtnRef = useRef<HTMLButtonElement | null>(null);
  const miniPillRef = useRef<HTMLButtonElement | null>(null);
  const seqRef = useRef(0);
  const wasOpenRef = useRef(false);

  // Restore minimized state safely from localStorage
  useEffect(() => {
    try {
      if (window.localStorage.getItem(QA_MINIMIZED_STORAGE_KEY) === "true") {
        setIsMinimized(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Focus dialog on open, trap Tab inside, close on Escape, and restore focus
  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const target = isMinimized ? miniPillRef.current : launcherBtnRef.current;
        target?.focus();
      }
      return;
    }
    wasOpenRef.current = true;
    const panel = panelRef.current;
    if (panel) {
      const focusable = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      (panel.querySelector<HTMLElement>('input[type="search"]') ?? focusable[0])?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMinimized, isOpen]);

  // Smoothly scroll conversation to latest entry or expanded picker
  useEffect(() => {
    if (!isOpen || (history.length === 0 && !pickerExpanded)) return;
    const el = scrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
  }, [history, isOpen, pickerExpanded]);

  const setMinimizedPersisted = (next: boolean) => {
    setIsMinimized(next);
    if (next) setIsOpen(false);
    try {
      window.localStorage.setItem(QA_MINIMIZED_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const filteredItems = useMemo(() => {
    const q = normalizeVietnamese(searchQuery);
    if (!q) return QA_ITEMS;
    return QA_ITEMS.filter((item) => {
      const hay = normalizeVietnamese(
        `${item.question} ${item.shortLabel} ${item.keywords.join(" ")}`,
      );
      return hay.includes(q);
    });
  }, [searchQuery]);

  const generalItems = useMemo(
    () => filteredItems.filter((item) => item.category === "general"),
    [filteredItems],
  );
  const hrItems = useMemo(
    () => filteredItems.filter((item) => item.category === "hr"),
    [filteredItems],
  );

  const handleSelectQuestion = (item: QaItem) => {
    seqRef.current += 1;
    setHistory((prev) => [...prev, { uid: `${item.id}-${seqRef.current}`, item }]);
    setPickerExpanded(false);
    setSearchQuery("");
  };

  const handleReset = () => {
    setHistory([]);
    setPickerExpanded(false);
    setSearchQuery("");
  };

  const renderQuestionList = () => {
    if (filteredItems.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-6 text-center">
          <p className="text-sm font-semibold text-primary">Không tìm thấy câu hỏi phù hợp</p>
          <p className="mt-1 text-xs text-secondary">
            Thử từ khóa khác như “mã HT”, “biểu mẫu”, “HR” hoặc “vai trò”.
          </p>
        </div>
      );
    }

    const renderGroup = (label: string, items: QaItem[]) => {
      if (items.length === 0) return null;
      return (
        <div className="flex flex-col gap-1.5">
          <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-secondary">
            {label}
          </div>
          {items.map((item) => {
            const IconComp = ITEM_ICON_MAP[item.icon];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectQuestion(item)}
                className="ds-qa-qBtn group flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-left"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] text-[var(--ribbon-blue-ink)]">
                  <IconComp className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-primary">
                  {item.question}
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-secondary transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      );
    };

    return (
      <div className="flex flex-col gap-3">
        {renderGroup("Dành cho nhân sự", generalItems)}
        {renderGroup("Hướng dẫn HR", hrItems)}
      </div>
    );
  };

  return (
    <div
      className="ds-qa-root fixed right-[18px] bottom-[18px] z-[44] flex flex-col items-end gap-2.5 pointer-events-none data-[open=true]:z-[48] max-[640px]:right-3 max-[640px]:bottom-3"
      data-open={isOpen ? "true" : "false"}
    >
      {/* Panel Trợ lý Q&A — luôn mở PHÍA TRÊN con robot, không bao giờ bị che chữ */}
      {isOpen ? (
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Trợ lý Q&A"
          className="ds-qa-panel pointer-events-auto flex w-[min(410px,calc(100vw-24px))] max-h-[min(610px,calc(100dvh-150px))] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-border bg-surface max-[640px]:max-h-[min(560px,calc(100dvh-120px))]"
        >
          {/* Header thương hiệu Đèo Cả */}
          <header className="ds-qa-header relative flex shrink-0 items-center justify-between gap-2 px-4 py-3 text-[var(--shell-on-wedge)]">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="ds-qa-headerAvatar flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[15px] font-extrabold leading-tight tracking-tight text-[var(--shell-on-wedge)]">
                    Trợ lý Q&amp;A
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--shell-on-wedge)_16%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--shell-on-wedge)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--ribbon-green-dot)]" />
                    {QA_ITEMS.length} mục
                  </span>
                </div>
                <p className="truncate text-[11.5px] text-[color-mix(in_srgb,var(--shell-on-wedge)_80%,transparent)]">
                  Hướng dẫn sử dụng hệ thống KPI
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {history.length > 0 ? (
                <AppIconButton
                  label="Về danh sách câu hỏi"
                  tooltip="Về danh sách câu hỏi"
                  icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
                  onClick={handleReset}
                  className="ds-qa-hdrBtn h-8 w-8 rounded-lg"
                />
              ) : null}
              <AppIconButton
                label="Đóng Trợ lý Q&A"
                tooltip="Đóng Trợ lý Q&A"
                icon={<X className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setIsOpen(false)}
                className="ds-qa-hdrBtn h-8 w-8 rounded-lg"
              />
            </div>
          </header>

          {/* Thanh tìm nhanh khi đang ở danh sách câu hỏi */}
          {history.length === 0 || pickerExpanded ? (
            <div className="shrink-0 border-b border-border bg-surface px-3.5 py-2.5">
              <AppSearchInput
                label="Tìm nhanh câu hỏi Q&A"
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Tìm nhanh: mã HT, biểu mẫu, HR, vai trò..."
              />
            </div>
          ) : null}

          {/* Vùng nội dung chính */}
          <div
            ref={scrollRef}
            className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto bg-[var(--color-background-body)] px-3.5 py-3.5"
          >
            {history.length === 0 ? (
              <>
                <div className="flex items-start gap-2 rounded-2xl rounded-tl-md border border-border bg-surface px-3.5 py-2.5 shadow-xs">
                  <Sparkles
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <p className="text-[13px] font-medium leading-relaxed text-primary">
                    {QA_GREETING}
                  </p>
                </div>
                {renderQuestionList()}
              </>
            ) : (
              <>
                {history.map((entry) => (
                  <div key={entry.uid} className="ds-qa-msg flex flex-col gap-2.5">
                    {/* Bong bóng câu hỏi đã chọn */}
                    <div className="flex justify-end">
                      <div className="ds-qa-userBubble max-w-[88%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[13px] font-semibold leading-snug">
                        {entry.item.question}
                      </div>
                    </div>

                    {/* Thẻ câu trả lời có cấu trúc */}
                    <div className="flex flex-col gap-2.5 rounded-2xl rounded-tl-md border border-border bg-surface p-3.5 shadow-xs">
                      {entry.item.blocks.map((block, idx) => (
                        <AnswerBlockView key={`${entry.uid}-b-${idx}`} block={block} />
                      ))}

                      {entry.item.quickLink ? (
                        <div className="pt-1">
                          <Link
                            href={entry.item.quickLink.href}
                            onClick={() => setIsOpen(false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] px-3 py-1.5 text-xs font-bold text-[var(--ribbon-blue-ink)] no-underline transition-colors hover:brightness-95"
                          >
                            <span>{entry.item.quickLink.label}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}

                {pickerExpanded ? (
                  <div className="border-t border-border pt-3">{renderQuestionList()}</div>
                ) : null}
              </>
            )}
          </div>

          {/* Thanh chân hộp thoại khi đang xem câu trả lời */}
          {history.length > 0 ? (
            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3.5 py-2.5">
              <AppButton
                label="Tất cả câu hỏi"
                variant="ghost"
                size="sm"
                icon={<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={handleReset}
              />

              <AppButton
                label={pickerExpanded ? "Ẩn gợi ý" : "Hỏi thêm câu khác"}
                variant="secondary"
                size="sm"
                icon={<HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setPickerExpanded((v) => !v)}
              />
            </footer>
          ) : null}
        </section>
      ) : null}

      {isMinimized ? (
        <button
          ref={miniPillRef}
          type="button"
          onClick={() => {
            setMinimizedPersisted(false);
            setIsOpen(true);
          }}
          title="Mở Trợ lý Q&A"
          aria-label="Mở Trợ lý Q&A"
          className="ds-qa-miniPill pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-bold text-primary"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--deoca-navy)] text-[var(--shell-on-wedge)]">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span>Trợ lý Q&amp;A</span>
        </button>
      ) : (
        <div className="ds-qa-launcherWrap group pointer-events-auto relative inline-flex items-center justify-center">
          {!isOpen ? (
            <span
              className="ds-qa-tooltip pointer-events-none absolute right-[calc(100%+8px)] top-1/2 whitespace-nowrap rounded-[9px] border border-border bg-surface px-2.5 py-[5px] text-xs font-bold text-primary opacity-0"
              role="tooltip"
            >
              Trợ lý Q&amp;A
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setMinimizedPersisted(true)}
            title="Thu gọn trợ lý"
            aria-label="Thu gọn trợ lý Q&A"
            className="ds-qa-dismissBtn absolute -top-1.5 -right-1.5 z-[2] inline-flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-secondary opacity-0"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            ref={launcherBtnRef}
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            aria-expanded={isOpen}
            aria-label={isOpen ? "Đóng Trợ lý Q&A" : "Mở Trợ lý Q&A"}
            className="ds-qa-robotBtn relative grid h-[108px] w-[108px] cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 max-[640px]:h-[88px] max-[640px]:w-[88px]"
          >
            <span
              className="pointer-events-none flex h-12 w-12 items-center justify-center rounded-full bg-[var(--deoca-navy)] text-[var(--shell-on-wedge)] shadow-sm"
              aria-hidden="true"
            >
              <Bot className="h-6 w-6" />
            </span>
            <iframe
              src={QA_ROBOT_LOTTIE_URL}
              title="Trợ lý Q&A"
              tabIndex={-1}
              aria-hidden="true"
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="ds-qa-robotIframe pointer-events-none absolute inset-0 h-[108px] w-[108px] overflow-hidden border-0 bg-transparent max-[640px]:h-[88px] max-[640px]:w-[88px]"
            />
          </button>
        </div>
      )}
    </div>
  );
}
