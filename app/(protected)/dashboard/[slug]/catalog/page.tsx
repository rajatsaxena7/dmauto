/* eslint-disable @next/next/no-img-element */
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import SubmitButton from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import ShopifyConnectForm from "@/components/global/shopify-connect";
import {
  FileSpreadsheet,
  Store,
  Plus,
  RefreshCw,
  Package,
  PackageCheck,
  Download,
  Unplug,
  TriangleAlert,
  CircleCheck,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import {
  createProduct,
  deleteProduct,
  importCatalogCsv,
  connectShopify,
  syncShopify,
  disconnectShopify,
} from "./actions";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    sync?: string;
    count?: string;
    reason?: string;
    import?: string;
    skipped?: string;
    rowErrors?: string;
    shopify?: string;
    webhooks?: string;
  }>;
};

const SOURCE_STYLES: Record<string, string> = {
  MANUAL: "bg-secondary text-secondary-foreground",
  META: "bg-accent/15 text-accent-foreground",
  CSV: "bg-chart-3/20 text-foreground",
  SHOPIFY: "bg-chart-2/20 text-foreground",
};

const Page = async ({ params, searchParams }: Props) => {
  const { slug } = await params;
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) return null;

  const [products, shopify] = await Promise.all([
    db.product.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    db.integration.findUnique({ where: { userId_name: { userId: user.id, name: "SHOPIFY" } } }),
  ]);

  const inStockCount = products.filter((p) => p.inStock && p.active).length;

  const banners: { tone: "ok" | "error"; text: string }[] = [];
  if (sp.import === "success") {
    let text = `Imported ${sp.count} product${sp.count === "1" ? "" : "s"} from CSV.`;
    if (sp.skipped) text += ` ${sp.skipped} skipped — catalog limit reached for your plan.`;
    if (sp.rowErrors) text += ` ${sp.rowErrors} row${sp.rowErrors === "1" ? "" : "s"} had errors and were skipped.`;
    banners.push({ tone: "ok", text });
  }
  if (sp.import === "error") banners.push({ tone: "error", text: sp.reason ?? "CSV import failed." });
  if (sp.shopify === "connected") {
    banners.push({
      tone: "ok",
      text:
        sp.webhooks === "on"
          ? "Shopify connected — product changes will now sync automatically. Hit “Sync from Shopify” to pull everything in the first time."
          : "Shopify connected. Hit “Sync from Shopify” to pull in your products. (Real-time webhooks couldn't be registered — this happens on localhost; they'll register when you reconnect from a public URL.)",
    });
  }
  if (sp.shopify === "synced") banners.push({ tone: "ok", text: `Synced ${sp.count} product${sp.count === "1" ? "" : "s"} from Shopify.` });
  if (sp.shopify === "error") banners.push({ tone: "error", text: sp.reason ?? "Shopify sync failed." });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <PageHeader
        title={
          <>
            Your <span className="gradient-text">catalog</span>
          </>
        }
        description="The products your DM chatbot can talk about, quote, and sell."
        actions={
          <>
            <Dialog>
              <DialogTrigger render={<Button className="gap-2" />}>
                <Plus className="size-4" />
                Add product
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Add a product</DialogTitle>
                  <DialogDescription>Manually add an item to your catalog.</DialogDescription>
                </DialogHeader>
                <form action={createProduct.bind(null, slug)} className="grid grid-cols-2 gap-3">
                  <Input name="title" placeholder="Product title" required className="col-span-2" />
                  <Input name="description" placeholder="Description (optional)" className="col-span-2" />
                  <Input name="priceDollars" type="number" step="0.01" min="0" placeholder="Price (e.g. 19.99)" required />
                  <Input name="currency" placeholder="USD" defaultValue="USD" maxLength={3} />
                  <Input name="imageUrl" placeholder="Image URL (optional)" className="col-span-2" />
                  <Input name="sku" placeholder="SKU (optional)" />
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <Switch name="inStock" defaultChecked /> In stock
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Switch name="active" defaultChecked /> Active
                    </label>
                  </div>
                  <div className="col-span-2">
                    <SubmitButton type="submit" className="w-full" loadingLabel="Adding…">Add product</SubmitButton>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog>
              <DialogTrigger render={<Button variant="outline" className="gap-2" />}>
                <FileSpreadsheet className="size-4" />
                Import CSV
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Import products from CSV</DialogTitle>
                  <DialogDescription>
                    Needs at least a <code>title</code> and <code>price</code> column. Optional:{" "}
                    <code>description</code>, <code>currency</code>, <code>image_url</code>, <code>sku</code>,{" "}
                    <code>in_stock</code> (yes/no or a quantity). Rows with a SKU update existing products on re-import.
                  </DialogDescription>
                </DialogHeader>
                <form action={importCatalogCsv.bind(null, slug)} className="flex flex-col gap-4">
                  <Input name="file" type="file" accept=".csv,text/csv" required />
                  <div className="flex items-center justify-between gap-3">
                    <a
                      href="/catalog-template.csv"
                      download
                      className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                    >
                      <Download className="size-3.5" />
                      Download template
                    </a>
                    <SubmitButton type="submit" loadingLabel="Importing…">Import</SubmitButton>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            {shopify ? (
              <form action={syncShopify.bind(null, slug)}>
                <SubmitButton type="submit" variant="outline" className="gap-2" loadingLabel="Syncing…">
                  <RefreshCw className="size-4" />
                  Sync from Shopify
                </SubmitButton>
              </form>
            ) : (
              <Dialog>
                <DialogTrigger render={<Button variant="outline" className="gap-2" />}>
                  <Store className="size-4" />
                  Connect Shopify
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Connect your Shopify store</DialogTitle>
                    <DialogDescription>
                      Connect in one click — you&apos;ll approve access on Shopify and land right back here.
                    </DialogDescription>
                  </DialogHeader>
                  <ShopifyConnectForm connectShopifyAction={connectShopify.bind(null, slug)} />
                </DialogContent>
              </Dialog>
            )}
          </>
        }
      />

      {banners.map((banner, i) => (
        <div
          key={i}
          className={
            banner.tone === "ok"
              ? "flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/10 p-4 text-sm text-primary"
              : "flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive"
          }
        >
          {banner.tone === "ok" ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          )}
          {banner.text}
        </div>
      ))}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Products" value={products.length} icon={<Package />} tone="primary" hint="In your catalog" />
        <StatCard label="In stock & active" value={inStockCount} icon={<PackageCheck />} tone="accent" hint="Available to sell" />
        {shopify ? (
          <Card className="hover-lift relative overflow-hidden">
            <div className="pointer-events-none absolute -top-12 -right-12 size-32 rounded-full bg-chart-2/15 blur-2xl" aria-hidden />
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-sm text-muted-foreground">Shopify</span>
                <span className="truncate font-heading text-sm font-semibold tracking-tight">{shopify.shopDomain}</span>
                <Badge className="w-fit gap-1.5 bg-chart-2/15 py-0.5 text-foreground">
                  <span className="size-1.5 rounded-full bg-chart-2" aria-hidden />
                  Connected
                </Badge>
              </div>
              <form action={disconnectShopify.bind(null, slug)}>
                <SubmitButton type="submit" variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" loadingLabel="Disconnecting…">
                  <Unplug className="size-3.5" />
                  Disconnect
                </SubmitButton>
              </form>
            </CardContent>
          </Card>
        ) : (
          <StatCard label="Shopify" value={<span className="text-lg text-muted-foreground">Not connected</span>} icon={<Store />} tone="pop" />
        )}
      </div>

      {products.length === 0 ? (
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyTitle>No products yet</EmptyTitle>
            <EmptyDescription>
              Add a product, import a CSV, or connect Shopify to fill your catalog.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id} className="group relative overflow-hidden hover-lift">
              <Link href={`/dashboard/${slug}/catalog/${product.id}`} className="block">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt=""
                    className="h-40 w-full border-b border-border object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-40 items-center justify-center border-b border-border bg-muted/40">
                    <Package className="size-8 text-muted-foreground/50" />
                  </div>
                )}
                <CardContent className="flex flex-col gap-2.5 p-4">
                  <div>
                    <p className="line-clamp-1 font-heading text-sm font-semibold tracking-tight transition-colors group-hover:text-primary">
                      {product.title}
                    </p>
                    {product.sku && <p className="mt-0.5 font-mono text-xs text-muted-foreground">{product.sku}</p>}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-semibold tracking-tight tabular-nums">
                      {(product.priceCents / 100).toFixed(2)} {product.currency}
                    </span>
                    <Badge className={`border-0 ${SOURCE_STYLES[product.source] ?? ""}`}>{product.source}</Badge>
                  </div>
                  <Badge
                    variant={product.active && product.inStock ? "secondary" : "outline"}
                    className={
                      product.active && product.inStock
                        ? "w-fit gap-1.5 bg-primary/12 py-0.5 text-primary"
                        : "w-fit gap-1.5 py-0.5 text-muted-foreground"
                    }
                  >
                    <span
                      className={`size-1.5 rounded-full ${product.active && product.inStock ? "bg-primary" : "bg-muted-foreground/50"}`}
                      aria-hidden
                    />
                    {!product.active ? "Inactive" : product.inStock ? "In stock" : "Out of stock"}
                  </Badge>
                </CardContent>
              </Link>
              <form action={deleteProduct.bind(null, slug, product.id)} className="absolute right-2 top-2">
                <SubmitButton
                  type="submit"
                  variant="ghost"
                  size="sm"
                  aria-label="Delete product"
                  className="rounded-full bg-background/80 text-destructive backdrop-blur-sm hover:bg-background hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </SubmitButton>
              </form>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Page;
