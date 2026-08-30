import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import SubmitButton from "@/components/ui/submit-button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PageHeader } from "@/components/dashboard/page-header";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { ArrowLeft, Save, Trash2, ReceiptText } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { ORDER_STATUS } from "@/lib/generated/prisma/enums";
import { updateOrderStatus, deleteOrder } from "../actions";

type Props = { params: Promise<{ slug: string; orderId: string }> };

const Page = async ({ params }: Props) => {
  const { slug, orderId } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const order = await db.order.findUnique({
    where: { id: orderId, userId: user.id },
    include: { items: true },
  });
  if (!order) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <Link
              href={`/dashboard/${slug}/orders`}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Back to orders"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <span className="gradient-text">{order.customerName || order.customerInstagramId || "Unknown customer"}</span>
          </>
        }
        description={`Placed ${order.createdAt.toLocaleDateString(undefined, { dateStyle: "medium" })} at ${order.createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
        actions={<OrderStatusBadge status={order.status} />}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-4 text-primary" />
            Order summary
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/40 p-4">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{item.productTitle} × {item.quantity}</span>
                <span className="font-medium tabular-nums">
                  {((item.unitPriceCents * item.quantity) / 100).toFixed(2)} {order.currency}
                </span>
              </div>
            ))}
            <div className="mt-1 flex justify-between border-t border-border pt-2 text-sm font-semibold">
              <span>Total</span>
              <span className="font-heading tabular-nums">{(order.totalCents / 100).toFixed(2)} {order.currency}</span>
            </div>
          </div>

          {order.notes && (
            <div className="rounded-xl border border-border/60 bg-muted/40 p-4">
              <p className="text-xs text-muted-foreground">Notes</p>
              <p className="mt-1 text-sm">{order.notes}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
            <form action={updateOrderStatus.bind(null, slug, order.id)} className="flex items-center gap-2">
              <NativeSelect name="status" defaultValue={order.status}>
                {Object.values(ORDER_STATUS).map((status) => (
                  <NativeSelectOption key={status} value={status}>{status}</NativeSelectOption>
                ))}
              </NativeSelect>
              <SubmitButton type="submit" variant="outline" className="gap-1.5" loadingLabel="Updating…">
                <Save className="size-4" />
                Update status
              </SubmitButton>
            </form>
            <form action={deleteOrder.bind(null, slug, order.id)} className="ml-auto">
              <SubmitButton type="submit" variant="destructive" className="gap-1.5" loadingLabel="Deleting…">
                <Trash2 className="size-4" />
                Delete order
              </SubmitButton>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
