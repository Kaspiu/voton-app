"use client";

import type { CSSProperties } from "react";
import EmojiPicker, { Theme } from "emoji-picker-react";
import { useTheme } from "next-themes";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const THEME_MAP: Record<string, Theme> = {
  light: Theme.LIGHT,
  dark: Theme.DARK,
};

const DEFAULT_THEME = "light";

const PICKER_STYLE: CSSProperties & Record<`--${string}`, string> = {
  borderWidth: 0,
  "--epr-bg-color": "var(--popover)",
  "--epr-category-label-bg-color":
    "color-mix(in oklch, var(--popover) 92%, transparent)",
  "--epr-picker-border-color": "var(--border)",
  "--epr-picker-border-radius": "0px",
  "--epr-text-color": "var(--muted-foreground)",
  "--epr-highlight-color": "var(--primary)",
  "--epr-hover-bg-color": "var(--accent)",
  "--epr-hover-bg-color-reduced-opacity":
    "color-mix(in oklch, var(--accent) 60%, transparent)",
  "--epr-focus-bg-color": "var(--accent)",
  "--epr-search-input-bg-color": "var(--secondary)",
  "--epr-search-input-bg-color-active": "var(--secondary)",
  "--epr-search-input-text-color": "var(--popover-foreground)",
  "--epr-search-border-color": "var(--border)",
  "--epr-search-border-color-active": "var(--ring)",
  "--epr-category-icon-active-color": "var(--primary)",
  "--epr-category-icon-inactive-color": "var(--muted-foreground)",
  "--epr-skin-tone-picker-menu-color": "var(--popover)",
  "--epr-skin-tone-outer-border-color": "var(--border)",
  "--epr-emoji-variation-picker-bg-color": "var(--popover)",
  "--epr-emoji-variation-indicator-color": "var(--border)",
  "--epr-font-family": "var(--font-sans)",
};

interface EmojiPickerProps {
  children: React.ReactNode;
  onEmojiClick: (emoji: string) => void;
  asChild?: boolean;
}

export const EmojiPickerPopover = ({
  onEmojiClick,
  children,
  asChild,
}: EmojiPickerProps) => {
  const { resolvedTheme } = useTheme();
  const theme = THEME_MAP[resolvedTheme ?? DEFAULT_THEME] ?? Theme.LIGHT;

  return (
    <Popover>
      <PopoverTrigger asChild={asChild}>{children}</PopoverTrigger>
      <PopoverContent className="w-fit overflow-hidden p-0">
        <EmojiPicker
          height={500}
          theme={theme}
          style={PICKER_STYLE}
          onEmojiClick={(data) => onEmojiClick(data.emoji)}
        />
      </PopoverContent>
    </Popover>
  );
};
