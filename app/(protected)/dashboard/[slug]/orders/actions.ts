"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { ORDER_STATUS, type ORDER_STATUS as OrderStatus } from "@/lib/generated/prisma/enums";

const createOrderSchema = z.object({
  customerName: z.string().max(200).optional().or(z.literal("")),
  customerInstagramId: z.string().max(200).optional().or(z.literal("")),
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

export async function createOrder(slug: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const data = createOrderSchema.parse({
    customerName: formData.get("customerName") ?? "",
    customerInstagramId: formData.get("customerInstagramId") ?? "",
    productId: formData.get("productId"),
    quantity: formData.get("quantity"),
    notes: formData.get("notes") ?? "",
  });

  const product = await db.product.findUnique({ where: { id: data.productId, userId: user.id } });
  if (!product) throw new Error("Product not found");

  await db.order.create({
    data: {
      userId: user.id,
      customerName: data.customerName || null,
      customerInstagramId: data.customerInstagramId || null,
      notes: data.notes || null,
      totalCents: product.priceCents * data.quantity,
      currency: product.currency,
      items: {
        create: {
          productId: product.id,
          productTitle: product.title,
          unitPriceCents: product.priceCents,
          quantity: data.quantity,
        },
      },
    },
  });

  revalidatePath(`/dashboard/${slug}/orders`);
}

export async function updateOrderStatus(slug: string, orderId: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const parsed = z
    .enum(Object.values(ORDER_STATUS) as [string, ...string[]])
    .parse(formData.get("status")) as OrderStatus;

  await db.order.update({
    where: { id: orderId, userId: user.id },
    data: { status: parsed },
  });

  revalidatePath(`/dashboard/${slug}/orders`);
}

export async function deleteOrder(slug: string, orderId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  await db.order.delete({ where: { id: orderId, userId: user.id } });
  revalidatePath(`/dashboard/${slug}/orders`);
}
