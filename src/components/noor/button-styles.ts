import { cva } from "class-variance-authority";

/** Shared look for big child-friendly buttons and button-like links. */
export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-display font-bold transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-gradient-primary text-primary-foreground shadow-pop",
        gold: "bg-gradient-gold text-gold-foreground shadow-pop-gold",
        outline: "border-2 border-primary/30 bg-card text-primary hover:bg-secondary",
        soft: "bg-secondary text-secondary-foreground hover:bg-secondary/70",
      },
      size: {
        lg: "min-h-14 px-8 text-lg",
        md: "min-h-12 px-6 text-base",
        sm: "min-h-10 px-4 text-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
