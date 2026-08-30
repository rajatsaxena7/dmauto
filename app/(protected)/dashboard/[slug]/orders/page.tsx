import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import SubmitButton from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { PageHeader } from "@/components/dashboard/page-header";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { Plus, ReceiptText, ArrowUpRight, Trash2 } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { ORDER_STATUS } from "@/lib/generated/prisma/enums";
import { createOrder, updateOrderStatus, deleteOrder } from "./actions";

type Props = { params: Promise<{ slug: string }> };

const Page = async ({ params }: Props) => {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const [orders, products] = await Promise.all([
    db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { items: true } }),
    db.product.findMany({ where: { userId: user.id, active: true }, orderBy: { title: "asc" } }),
  ]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <span className="gradient-text">Orders</span>
          </>
        }
        description="Every order your DM bot takes, in one place."
      />

      <Card className="gradient-border overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" />
            Create an order
          </CardTitle>
          <CardDescription>Manually log an order placed by a customer over DM.</CardDescription>
        </CardHeader>
        <CardContent>
          {products.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add a product to your catalog first.</p>
          ) : (
            <form action={createOrder.bind(null, slug)} className="grid grid-cols-2 gap-3">
              <Input name="customerName" placeholder="Customer name (optional)" />
              <Input name="customerInstagramId" placeholder="Customer Instagram ID (optional)" />
              <NativeSelect name="productId" required defaultValue="">
                <NativeSelectOption value="" disabled>Select a product</NativeSelectOption>
                {products.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.title} — {(p.priceCents / 100).toFixed(2)} {p.currency}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Input name="quantity" type="number" min="1" defaultValue="1" required />
              <Input name="notes" placeholder="Notes (optional)" className="col-span-2" />
              <SubmitButton type="submit" className="col-span-2 w-fit" loadingLabel="Creating…">Create order</SubmitButton>
            </form>
          )}
        </CardContent>
      </Card>

      {orders.length === 0 ? (
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyTitle>No orders yet</EmptyTitle>
            <EmptyDescription>Orders you log manually or that come in through chat will show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} className="group">
                  <TableCell>
                    <Link href={`/dashboard/${slug}/orders/${order.id}`} className="group flex items-center gap-2">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <ReceiptText className="size-4" />
                      </span>
                      <span className="flex items-center gap-1.5 font-medium transition-colors group-hover:text-primary">
                        {order.customerName || order.customerInstagramId || "Unknown customer"}
                        <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </span>
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {order.createdAt ? formatDistanceToNow(order.createdAt, { addSuffix: true }) : ""}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-56">
                    <p className="truncate text-sm text-muted-foreground">
                      {order.items.map((i) => `${i.productTitle} x${i.quantity}`).join(", ")}
                    </p>
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">
                    {(order.totalCents / 100).toFixed(2)} {order.currency}
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <form action={updateOrderStatus.bind(null, slug, order.id)} className="flex items-center gap-1">
                        <NativeSelect name="status" defaultValue={order.status} size="sm">
                          {Object.values(ORDER_STATUS).map((status) => (
                            <NativeSelectOption key={status} value={status}>{status}</NativeSelectOption>
                          ))}
                        </NativeSelect>
                        <SubmitButton type="submit" size="sm" variant="outline" loadingLabel="Updating…">Update</SubmitButton>
                      </form>
                      <form action={deleteOrder.bind(null, slug, order.id)}>
                        <SubmitButton type="submit" variant="ghost" size="sm" className="text-destructive hover:text-destructive" aria-label="Delete order">
                          <Trash2 className="size-3.5" />
                        </SubmitButton>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
};

export default Page;
