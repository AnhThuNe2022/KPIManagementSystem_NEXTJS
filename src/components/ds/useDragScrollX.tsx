"use client";

import React, { useEffect, useRef } from "react";

const INTERACTIVE_SKIP_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="option"], [contenteditable="true"], [data-no-drag-scroll]';

const DRAG_THRESHOLD_PX = 5;

function canStartDrag(target: EventTarget | null, container: HTMLElement): boolean {
  if (!(target instanceof Element)) return true;
  const interactive = target.closest(INTERACTIVE_SKIP_SELECTOR);
  return !interactive || !container.contains(interactive);
}

function attachDragScrollX(el: HTMLElement): () => void {
  const updateScrollableAttr = () => {
    const overflowing = el.scrollWidth > el.clientWidth + 2;
    if (overflowing) {
      el.setAttribute("data-drag-scrollable", "true");
    } else {
      el.removeAttribute("data-drag-scrollable");
      el.removeAttribute("data-dragging-scroll");
    }
  };

  updateScrollableAttr();

  const resizeObserver =
    typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateScrollableAttr) : null;
  resizeObserver?.observe(el);
  if (el.firstElementChild) {
    resizeObserver?.observe(el.firstElementChild);
  }
  window.addEventListener("resize", updateScrollableAttr);

  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let startScrollLeft = 0;
  let isDragging = false;
  let cleanupWindowListeners: (() => void) | null = null;

  const stopTracking = (suppressNextClick: boolean) => {
    cleanupWindowListeners?.();
    cleanupWindowListeners = null;
    activePointerId = null;
    startX = 0;
    startY = 0;
    isDragging = false;
    el.removeAttribute("data-dragging-scroll");

    if (suppressNextClick) {
      const cancelClick = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
      };
      window.addEventListener("click", cancelClick, { capture: true, once: true });
      window.setTimeout(() => {
        window.removeEventListener("click", cancelClick, { capture: true });
      }, 60);
    }
  };

  const handlePointerDown = (e: PointerEvent) => {
    // Only primary mouse button on desktop/laptop; leave touch scrolling native.
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (el.scrollWidth <= el.clientWidth + 2) return;
    if (!canStartDrag(e.target, el)) return;

    stopTracking(false);
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startScrollLeft = el.scrollLeft;
    isDragging = false;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== activePointerId) return;
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!isDragging) {
        if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          stopTracking(false);
          return;
        }
        isDragging = true;
        el.setAttribute("data-dragging-scroll", "true");
        window.getSelection()?.removeAllRanges();
      }

      moveEvent.preventDefault();
      el.scrollLeft = startScrollLeft - dx;
    };

    const handlePointerEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== activePointerId) return;
      stopTracking(isDragging);
    };

    const handleBlur = () => stopTracking(false);

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);
    window.addEventListener("blur", handleBlur);

    cleanupWindowListeners = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
      window.removeEventListener("blur", handleBlur);
    };
  };

  el.addEventListener("pointerdown", handlePointerDown);

  return () => {
    stopTracking(false);
    el.removeEventListener("pointerdown", handlePointerDown);
    el.removeAttribute("data-drag-scrollable");
    el.removeAttribute("data-dragging-scroll");
    resizeObserver?.disconnect();
    window.removeEventListener("resize", updateScrollableAttr);
  };
}

/**
 * Enables left-click horizontal drag-to-scroll on mouse devices without affecting
 * native touch scrolling, button/link clicks, or text inputs.
 */
export function useDragScrollX<T extends HTMLElement>(
  ref: React.RefObject<T | null>,
  options?: { selector?: string; rebindKey?: unknown },
): void {
  const selector = options?.selector;
  const rebindKey = options?.rebindKey;

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const target = selector ? root.querySelector<HTMLElement>(selector) : root;
    if (!target) return;
    return attachDragScrollX(target);
  }, [ref, selector, rebindKey]);
}

/** Lightweight horizontal scroll container with desktop left-click drag-to-scroll. */
export function DragScrollArea({
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  useDragScrollX(containerRef);

  return (
    <div ref={containerRef} className={className} {...rest}>
      {children}
    </div>
  );
}
