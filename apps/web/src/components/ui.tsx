// Shared primitives (cva + clsx). One definition per pattern; pages compose
// these instead of copying card/button/alert class strings.

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, Ref } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";

const buttonVariants = cva(
  "pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md px-5 py-3 text-base font-bold disabled:cursor-not-allowed disabled:border-control disabled:bg-surface disabled:text-muted",
  {
    variants: {
      variant: {
        primary: "border-2 border-primary bg-primary text-white hover:border-primary-hover hover:bg-primary-hover",
        secondary: "border-2 border-primary bg-white text-primary hover:bg-primary-soft",
        subtle: "border-2 border-control bg-white text-ink hover:bg-surface",
        // A source of the pliego: the yellow page tab (styles.css, «cite»).
        chip: "cite",
      },
    },
    defaultVariants: { variant: "primary" },
  }
);

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant, className, type = "button", ref, ...rest }: ButtonProps) {
  return <button ref={ref} type={type} className={clsx(buttonVariants({ variant }), className)} {...rest} />;
}

const cardVariants = cva("rounded-md border border-line bg-white", {
  variants: {
    pad: {
      md: "p-5 sm:p-6",
      sm: "p-5",
      none: "",
    },
  },
  defaultVariants: { pad: "md" },
});

interface CardProps extends HTMLAttributes<HTMLElement>, VariantProps<typeof cardVariants> {
  as?: "section" | "div";
  children: ReactNode;
}

export function Card({ as = "section", pad, className, children, ...rest }: CardProps) {
  const Tag = as;
  return (
    <Tag className={clsx(cardVariants({ pad }), className)} {...rest}>
      {children}
    </Tag>
  );
}

const alertVariants = cva("rounded-r-md border-l-4 px-4 py-3 text-base text-ink", {
  variants: {
    tone: {
      error: "border-error bg-redbg",
      warn: "border-alert bg-warn-bg",
      info: "border-primary bg-primary-soft",
    },
  },
  defaultVariants: { tone: "error" },
});

interface AlertProps extends HTMLAttributes<HTMLParagraphElement>, VariantProps<typeof alertVariants> {
  children: ReactNode;
}

export function Alert({ tone, className, children, role = "alert", ...rest }: AlertProps) {
  return (
    <p role={role} className={clsx(alertVariants({ tone }), className)} {...rest}>
      {children}
    </p>
  );
}

const badgeVariants = cva("inline-block rounded px-2.5 py-0.5 text-sm font-bold", {
  variants: {
    tone: {
      demo: "bg-warn-bg text-warn-ink",
      live: "bg-primary-soft text-primary-ink",
      neutral: "bg-primary-soft text-primary",
    },
  },
  defaultVariants: { tone: "neutral" },
});

interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  children: ReactNode;
}

export function Badge({ tone, className, children, ...rest }: BadgeProps) {
  return (
    <span className={clsx(badgeVariants({ tone }), className)} {...rest}>
      {children}
    </span>
  );
}

/**
 * Value wrapper with a 150ms crossfade on change (O3; still under reduced
 * motion). Callers pass `key={value}` so a new value remounts the span.
 */
export function Crossfade({ children }: { children: ReactNode }) {
  return <span className="kpi-crossfade">{children}</span>;
}

interface CiteButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  page: number;
  /** What the quote backs, in plain words («Puntos por precio»). */
  name: string;
}

/**
 * The one way to open a quote of the pliego: a yellow page tab that reads
 * «Página N». The accessible name starts with the visible text (voice
 * control, axe label-content-name-mismatch) and adds what the quote backs.
 */
export function CiteButton({ page, name, className, type = "button", ...rest }: CiteButtonProps) {
  return (
    <button
      type={type}
      className={clsx("cite pressable", className)}
      aria-label={`Página ${page}: ver cita de ${name}`}
      {...rest}
    >
      <span className="cite-folio" aria-hidden="true" />
      Página {page}
    </button>
  );
}
