import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const CONVERSATION_STYLES: Record<string, { dot: string; className: string; label: string }> = {
  NEEDS_HUMAN: {
    dot: "bg-destructive",
    className: "border-destructive/30 bg-destructive/10 text-destructive dark:bg-destructive/20",
    label: "Needs attention",
  },
  OPEN: {
    dot: "bg-primary",
    className: "border-primary/30 bg-primary/10 text-primary",
    label: "Open",
  },
  AI_HANDLED: {
    dot: "bg-pop",
    className: "border-pop/30 bg-pop/10 text-pop-foreground",
    label: "AI handled",
  },
  CLOSED: {
    dot: "bg-muted-foreground/60",
    className: "border-border text-muted-foreground",
    label: "Closed",
  },
};

const ORDER_STYLES: Record<string, { dot: string; className: string }> = {
  PENDING: { dot: "bg-pop", className: "border-pop/30 bg-pop/10 text-pop-foreground" },
  CONFIRMED: { dot: "bg-primary", className: "border-primary/30 bg-primary/10 text-primary" },
  PROCESSING: { dot: "bg-chart-4", className: "border-chart-4/30 bg-chart-4/10 text-foreground" },
  SHIPPED: { dot: "bg-accent", className: "border-accent/30 bg-accent/20 text-accent-foreground" },
  DELIVERED: { dot: "bg-chart-2", className: "border-chart-2/30 bg-chart-2/10 text-foreground" },
  CANCELLED: { dot: "bg-destructive", className: "border-destructive/30 bg-destructive/10 text-destructive dark:bg-destructive/20" },
};

type ConversationStatusBadgeProps = {
  status: string;
  className?: string;
};

export function ConversationStatusBadge({ status, className }: ConversationStatusBadgeProps) {
  const style = CONVERSATION_STYLES[status] ?? { dot: "bg-muted-foreground/60", className: "border-border text-muted-foreground", label: status };
  return (
    <Badge variant="outline" className={cn("gap-1.5 py-0.5", style.className, className)}>
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
      {style.label}
    </Badge>
  );
}

export function OrderStatusBadge({ status, className }: { status: string; className?: string }) {
  const style = ORDER_STYLES[status] ?? { dot: "bg-muted-foreground/60", className: "border-border text-muted-foreground" };
  return (
    <Badge variant="outline" className={cn("gap-1.5 py-0.5", style.className, className)}>
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
      {status}
    </Badge>
  );
}
