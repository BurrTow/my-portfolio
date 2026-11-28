import type { ComponentPropsWithoutRef } from "react";
import { buttonClassNames, type ButtonVariant } from "@/components/ui/buttonStyles";

interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: ButtonVariant;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button className={`${buttonClassNames(variant)} ${className}`} {...props} />
  );
}
