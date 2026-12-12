import * as React from "react";
import { cn } from "@/lib/utils";
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: "default" | "outline" | "ghost"; size?: "default" | "sm" | "lg"; }
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant="default", size="default", ...props }, ref) => {
  const v = variant==="outline" ? "border bg-transparent hover:bg-accent" : variant==="ghost" ? "hover:bg-accent" : "bg-[#FF810F] text-white hover:bg-[#e6740e]";
  const s = size==="sm" ? "h-9 px-3 text-sm" : size==="lg" ? "h-11 px-8" : "h-10 px-4";
  return <button ref={ref} className={cn("inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50", v, s, className)} {...props} />;
});
Button.displayName = "Button";
export { Button };
