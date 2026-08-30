import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

const toneStyles = {
  primary: "bg-primary/12 text-primary",
  accent: "bg-accent/20 text-accent-foreground",
  pop: "bg-pop/15 text-pop-foreground",
} as const;

type Props = {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  tone?: keyof typeof toneStyles;
  hint?: string;
  highlight?: boolean;
};

export function StatCard({ label, value, icon, tone = "primary", hint, highlight = false }: Props) {
  return (
    <Card className={cn("hover-lift relative overflow-hidden", highlight && "gradient-border glow")}>
      <div className="pointer-events-none absolute -top-12 -right-12 size-32 rounded-full bg-primary/10 blur-2xl" aria-hidden />
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-sm text-muted-foreground">{label}</span>
          <span className="font-heading text-3xl font-bold tracking-tight">{value}</span>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5", toneStyles[tone])}>
          {icon}
        </span>
      </CardContent>
    </Card>
  );
}
