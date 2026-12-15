import { CSSProperties, ReactNode } from "react";
import { tagColor } from "../utils/tags";

interface TagChipProps {
  tag: string;
  children?: ReactNode;
  style?: CSSProperties;
}

export default function TagChip({ tag, children, style }: TagChipProps) {
  const color = tagColor(tag);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "1px 7px",
        borderRadius: 10,
        border: `1px solid color-mix(in srgb, ${color} 45%, transparent)`,
        background: `color-mix(in srgb, ${color} 14%, transparent)`,
        // Blend with the text color so tags stay readable in both themes.
        color: `color-mix(in srgb, ${color} 65%, var(--text))`,
        fontFamily: "'DM Mono', monospace",
        fontSize: 10,
        ...style,
      }}
    >
      {tag}
      {children}
    </span>
  );
}
