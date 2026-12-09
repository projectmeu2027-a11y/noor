import type { ReactNode } from "react";
import { Info, Star } from "lucide-react";

import { toArabicDigits } from "@/lib/arabic";
import { cn } from "@/lib/utils";

/** Marks sample content so nobody mistakes it for the official textbook. */
export function PlaceholderBadge({
  children = "محتوى تجريبي",
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground",
        className,
      )}
    >
      <Info className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </span>
  );
}

export function NoticeBanner({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-3xl border-2 border-gold/60 bg-accent p-4 text-accent-foreground sm:p-5"
    >
      <Info className="mt-1 size-6 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-display font-bold">{title}</p>
        <p className="text-base">{children}</p>
      </div>
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6", className)}>
      {children}
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-sm font-bold">
        <span className="min-w-0 truncate text-foreground">{label}</span>
        <span className="shrink-0 text-primary">{toArabicDigits(clamped)}٪</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-4 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full bg-gradient-gold" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

export function Stars({ count, max = 3 }: { count: number; max?: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`${toArabicDigits(count)} من ${toArabicDigits(max)} نجوم`}
    >
      {Array.from({ length: max }, (_, i) => (
        <Star
          key={i}
          className={cn("size-5", i < count ? "fill-gold text-gold" : "text-border")}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  badge = true,
  aside,
}: {
  title: string;
  subtitle: string;
  badge?: boolean;
  aside?: ReactNode;
}) {
  return (
    <header className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
      <div className="min-w-0">
        {badge && <PlaceholderBadge className="mb-3" />}
        <h1 className="text-3xl font-extrabold text-foreground sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-lg text-muted-foreground">{subtitle}</p>
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}

export function StatCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card className="flex items-center gap-4">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary [&_svg]:size-7">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-muted-foreground">{label}</p>
        <p className="font-display text-2xl font-extrabold text-foreground">{value}</p>
      </div>
    </Card>
  );
}
