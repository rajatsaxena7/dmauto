import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import SubmitButton from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/dashboard/page-header";
import { ArrowLeft, Save, Trash2 } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { updateProduct, deleteProduct } from "../actions";

type Props = { params: Promise<{ slug: string; productId: string }> };

const Page = async ({ params }: Props) => {
  const { slug, productId } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const product = await db.product.findUnique({ where: { id: productId, userId: user.id } });
  if (!product) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <Link
              href={`/dashboard/${slug}/catalog`}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Back to catalog"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <span className="gradient-text">Edit product</span>
          </>
        }
        description={product.title}
        actions={
          <Badge
            variant={product.active && product.inStock ? "secondary" : "outline"}
            className={product.active && product.inStock ? "gap-1.5 bg-primary/12 py-0.5 text-primary" : "gap-1.5 py-0.5"}
          >
            <span className={`size-1.5 rounded-full ${product.active && product.inStock ? "bg-primary" : "bg-muted-foreground/50"}`} aria-hidden />
            {!product.active ? "Inactive" : product.inStock ? "In stock" : "Out of stock"}
          </Badge>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Product details</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateProduct.bind(null, slug, product.id)} className="grid grid-cols-2 gap-3">
            <Input name="title" defaultValue={product.title} required className="col-span-2" />
            <Input name="description" defaultValue={product.description ?? ""} className="col-span-2" />
            <Input
              name="priceDollars"
              type="number"
              step="0.01"
              min="0"
              defaultValue={(product.priceCents / 100).toFixed(2)}
              required
            />
            <Input name="currency" defaultValue={product.currency} maxLength={3} />
            <Input name="imageUrl" defaultValue={product.imageUrl ?? ""} className="col-span-2" />
            <Input name="sku" defaultValue={product.sku ?? ""} />
            <label className="flex items-center gap-2 text-sm">
              <Switch name="inStock" defaultChecked={product.inStock} /> In stock
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch name="active" defaultChecked={product.active} /> Active
            </label>
            <div className="col-span-2 flex gap-2">
              <SubmitButton type="submit" className="gap-1.5" loadingLabel="Saving…">
                <Save className="size-4" />
                Save changes
              </SubmitButton>
            </div>
          </form>
          <form action={deleteProduct.bind(null, slug, product.id)} className="mt-4 border-t border-border/60 pt-4">
            <SubmitButton type="submit" variant="destructive" className="gap-1.5" loadingLabel="Deleting…">
              <Trash2 className="size-4" />
              Delete product
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
