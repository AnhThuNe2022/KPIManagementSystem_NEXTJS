"use client";

import React, { type ReactNode } from "react";
import { Button, type ButtonProps } from "@astryxdesign/core/Button";
import { IconButton, type IconButtonProps } from "@astryxdesign/core/IconButton";
import { ToggleButton, type ToggleButtonProps } from "@astryxdesign/core/ToggleButton";
import { DropdownMenu, type DropdownMenuOption } from "@astryxdesign/core/DropdownMenu";
import { ChevronDown, MoreHorizontal } from "lucide-react";

export type AppButtonProps = ButtonProps;

export function AppButton({ size = "md", ...props }: AppButtonProps) {
  return <Button size={size} {...props} />;
}

export type AppIconButtonProps = IconButtonProps;

export function AppIconButton({ size = "sm", variant = "ghost", ...props }: AppIconButtonProps) {
  return <IconButton size={size} variant={variant} {...props} />;
}

export type AppToggleButtonProps = ToggleButtonProps;

export function AppToggleButton({ size = "sm", ...props }: AppToggleButtonProps) {
  return <ToggleButton size={size} {...props} />;
}

export interface RowActionItem {
  id: string;
  label: string;
  icon?: ReactNode;
  variant?: "default" | "destructive";
  isDisabled?: boolean;
  onClick?: () => void;
  href?: string;
}

export function RowActionMenu({
  items,
  label = "Thao tác",
  triggerLabel,
  triggerVariant = "secondary",
  triggerWidth,
}: {
  items: RowActionItem[];
  label?: string;
  triggerLabel?: string;
  triggerVariant?: AppButtonProps["variant"];
  triggerWidth?: AppButtonProps["width"];
}) {
  const menuItems: DropdownMenuOption[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    variant: item.variant === "destructive" ? "destructive" : undefined,
    isDisabled: item.isDisabled,
    onClick: item.onClick,
    href: item.href,
  }));

  return (
    <DropdownMenu
      items={menuItems}
      alignment="end"
      placement="below"
      hasChevron={false}
      renderTrigger={(triggerProps) =>
        triggerLabel ? (
          <Button
            ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
            id={triggerProps.id}
            label={triggerLabel}
            variant={triggerVariant}
            size="sm"
            width={triggerWidth}
            icon={<MoreHorizontal className="h-3.5 w-3.5" />}
            onClick={triggerProps.onClick as unknown as (e: React.MouseEvent) => void}
            aria-expanded={triggerProps["aria-expanded"]}
            aria-haspopup={triggerProps["aria-haspopup"]}
            aria-controls={triggerProps["aria-controls"]}
          />
        ) : (
          <IconButton
            ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
            id={triggerProps.id}
            label={label}
            variant="ghost"
            size="sm"
            icon={<MoreHorizontal className="h-4 w-4" />}
            onClick={triggerProps.onClick as unknown as (e: React.MouseEvent) => void}
            aria-expanded={triggerProps["aria-expanded"]}
            aria-haspopup={triggerProps["aria-haspopup"]}
            aria-controls={triggerProps["aria-controls"]}
          />
        )
      }
    />
  );
}

export interface AppDropdownButtonProps {
  label: string;
  icon?: ReactNode;
  items: RowActionItem[];
  tone?: "green" | "secondary";
  isDisabled?: boolean;
  alignment?: "start" | "end";
}

export function AppDropdownButton({
  label,
  icon,
  items,
  tone = "green",
  isDisabled = false,
  alignment = "end",
}: AppDropdownButtonProps) {
  const menuItems: DropdownMenuOption[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    variant: item.variant === "destructive" ? "destructive" : undefined,
    isDisabled: item.isDisabled,
    onClick: item.onClick,
    href: item.href,
  }));

  const toneClass =
    tone === "green"
      ? "border border-transparent bg-[image:linear-gradient(135deg,var(--excel-green-deep)_0%,var(--excel-green-mid)_62%,var(--excel-green-light)_100%)] text-[var(--shell-on-wedge)] shadow-[0_6px_16px_-6px_color-mix(in_srgb,var(--excel-green-mid)_52%,transparent)] hover:brightness-[1.06] hover:shadow-[0_10px_22px_-6px_color-mix(in_srgb,var(--excel-green-mid)_60%,transparent)] focus-visible:outline-[var(--excel-green-light)]"
      : "border border-border bg-surface text-primary shadow-[0_1px_2px_var(--shell-shadow-soft)] hover:border-accent/40 hover:bg-muted/60 focus-visible:outline-accent";

  return (
    <DropdownMenu
      items={menuItems}
      alignment={alignment}
      placement="below"
      hasChevron={false}
      renderTrigger={(triggerProps) => (
        <button
          ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
          id={triggerProps.id}
          type="button"
          disabled={isDisabled}
          onClick={(e) => {
            if (isDisabled) return;
            (triggerProps.onClick as unknown as (ev: React.MouseEvent) => void)(e);
          }}
          aria-expanded={triggerProps["aria-expanded"]}
          aria-haspopup={triggerProps["aria-haspopup"]}
          aria-controls={triggerProps["aria-controls"]}
          className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[length:var(--font-size-sm)] font-semibold transition-[transform,box-shadow,filter,border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-45 aria-expanded:[&_[data-chevron]]:rotate-180 motion-reduce:transition-none ${toneClass}`}
        >
          {icon ? <span className="inline-flex shrink-0 items-center" aria-hidden="true">{icon}</span> : null}
          <span>{label}</span>
          <ChevronDown
            data-chevron=""
            className="h-3.5 w-3.5 shrink-0 opacity-90 transition-transform duration-150 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </button>
      )}
    />
  );
}
