import type { ComponentProps } from "react";

export type ButtonProps = ComponentProps<"button"> & {
  variant?: "default" | "primary" | "soft";
  size?: "default" | "small";
};

export type InputProps = ComponentProps<"input">;

export type SelectProps = ComponentProps<"select">;

export type StatusBadgeProps = ComponentProps<"span"> & {
  tone?: "neutral" | "amber" | "red" | "violet";
};

/** Native controls keep form submission, browser validation and caller handlers. */
export function Button({
  className = "",
  variant = "default",
  size = "default",
  ...props
}: ButtonProps) {
  const variantClass = variant === "default" ? "" : variant;
  const sizeClass = size === "small" ? "small" : "";
  return (
    <button
      className={`ui-button btn ${variantClass} ${sizeClass} ${className}`
        .replace(/\s+/g, " ")
        .trim()}
      {...props}
    />
  );
}

export function Input({ className = "", ...props }: InputProps) {
  return <input className={`ui-input field ${className}`.trim()} {...props} />;
}

export function Select({ className = "", ...props }: SelectProps) {
  return <select className={`ui-select field ${className}`.trim()} {...props} />;
}

export function StatusBadge({
  className = "",
  tone = "neutral",
  ...props
}: StatusBadgeProps) {
  const toneClass = tone === "neutral" ? "" : tone;
  return (
    <span
      className={`badge pill ${toneClass} ${className}`
        .replace(/\s+/g, " ")
        .trim()}
      {...props}
    />
  );
}
