"use client";

// Adapted from Beautiful UI's Button primitive. See docs/BEAUTIFUL-UI-LICENSE.txt.
import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "accent";
  size?: "sm" | "md";
};
export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={`bui-button bui-${variant} bui-${size} ${className}`}
      {...props}
    />
  );
}
