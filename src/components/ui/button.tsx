import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-blue-600 text-white shadow-tremor-input hover:bg-blue-700",
        outline: "border border-slate-200 bg-white text-slate-900 shadow-tremor-input hover:bg-slate-50",
        ghost: "text-slate-700 hover:bg-slate-100",
        destructive: "bg-red-600 text-white hover:bg-red-700",
      },
      size: {
        // Mobile-first: target sentuh >= 40-44px di HP, dipadatkan di layar lebar.
        default: "h-11 px-4 py-2 sm:h-10",
        sm: "h-10 px-3.5 text-sm sm:h-8 sm:px-3 sm:text-xs",
        lg: "h-12 px-6 sm:h-11",
        icon: "h-11 w-11 sm:h-9 sm:w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  pending?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, pending = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const lightSurface = variant === "outline" || variant === "ghost";
    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size }),
          // Saat memproses: kilau melintas di tombol (tanpa spinner), tombol tetap terbaca.
          pending && "btn-sheen disabled:opacity-90",
          pending && lightSurface && "btn-sheen-dark",
          className,
        )}
        ref={ref}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        {...props}
      >
        {children}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
