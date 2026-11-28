import type { ComponentPropsWithoutRef } from "react";
import { buttonClassNames, type ButtonVariant } from "@/components/ui/buttonStyles";

interface LinkButtonProps extends ComponentPropsWithoutRef<"a"> {
  variant?: ButtonVariant;
}

export function LinkButton({
  variant = "primary",
  className = "",
  ...props
}: LinkButtonProps) {
  return <a className={`${buttonClassNames(variant)} ${className}`} {...props} />;
}
