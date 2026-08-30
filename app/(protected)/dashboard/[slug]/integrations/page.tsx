import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import SubmitButton from "@/components/ui/submit-button";
import { PageHeader } from "@/components/dashboard/page-header";
import { Store, TriangleAlert, CircleCheck, Link2, Unplug, RefreshCw, PlugZap } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { disconnectInstagram } from "./actions";
import { connectShopify, syncShopify, disconnectShopify } from "../catalog/actions";
import ShopifyConnectForm from "@/components/global/shopify-connect";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string; reason?: string; shopify?: string; webhooks?: string; count?: string }>;
};

const REASON_MESSAGES: Record<string, string> = {
  invalid_state: "The connection request expired or was invalid. Please try again.",
  exchange_failed: "Something went wrong while connecting to Instagram. Please try again.",
};

const InstagramIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const Page = async ({ params, searchParams }: Props) => {
  const { slug } = await params;
  const { status, reason, shopify: shopifyStatus, webhooks, count } = await searchParams;

  const user = await getCurrentUser();
  if (!user) return null;

  const [integration, shopify] = await Promise.all([
    db.integration.findUnique({ where: { userId_name: { userId: user.id, name: "INSTAGRAM" } } }),
    db.integration.findUnique({ where: { userId_name: { userId: user.id, name: "SHOPIFY" } } }),
  ]);

  const banners: { tone: "ok" | "error"; text: string }[] = [];
  if (status === "connected") banners.push({ tone: "ok", text: "Instagram connected successfully." });
  if (status === "error") banners.push({ tone: "error", text: REASON_MESSAGES[reason ?? ""] ?? "Something went wrong connecting Instagram." });
  if (shopifyStatus === "connected") {
    banners.push({
      tone: "ok",
      text:
        webhooks === "on"
          ? "Shopify connected — product changes will now sync automatically. Hit “Sync products now” to pull everything in the first time."
          : "Shopify connected. Hit “Sync products now” to pull in your products. (Real-time webhooks couldn't be registered — this happens on localhost; they'll register when you reconnect from a public URL.)",
    });
  }
  if (shopifyStatus === "synced") banners.push({ tone: "ok", text: `Synced ${count} product${count === "1" ? "" : "s"} from Shopify.` });
  if (shopifyStatus === "error") banners.push({ tone: "error", text: reason ?? "Shopify connection failed." });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <span className="gradient-text">Integrations</span>
          </>
        }
        description="Connect the accounts that power your automations and catalog."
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

      <Card className="overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-20 size-52 rounded-full bg-accent/20 blur-3xl" aria-hidden />
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl gradient-brand-bg text-white">
              <InstagramIcon className="size-5" />
            </span>
            <div>
              <CardTitle className="text-base">Instagram</CardTitle>
              <CardDescription>DM and comment automations for your professional account.</CardDescription>
            </div>
            {integration ? (
              <Badge className="ml-auto gap-1.5 bg-primary/12 py-0.5 text-primary">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                Connected
              </Badge>
            ) : (
              <Badge variant="outline" className="ml-auto gap-1.5 py-0.5">
                <span className="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden />
                Not connected
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {integration ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">Business account ID</p>
                <p className="mt-0.5 font-mono text-sm">{integration.instagramId}</p>
              </div>
              <form action={disconnectInstagram.bind(null, slug)}>
                <SubmitButton type="submit" variant="destructive" className="gap-1.5" loadingLabel="Disconnecting…">
                  <Unplug className="size-4" />
                  Disconnect
                </SubmitButton>
              </form>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Connect your Instagram professional account to enable DM automations.
              </p>
              <div>
                <Button className="gap-1.5" render={<a href="/api/instagram/connect" />}>
                  <PlugZap className="size-4" />
                  Connect Instagram
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-20 size-52 rounded-full bg-chart-2/15 blur-3xl" aria-hidden />
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-chart-2/20 text-foreground">
              <Store className="size-5" />
            </span>
            <div>
              <CardTitle className="text-base">Shopify</CardTitle>
              <CardDescription>Sync products, prices, and stock into the catalog your bot sells from.</CardDescription>
            </div>
            {shopify ? (
              <Badge className="ml-auto gap-1.5 bg-chart-2/15 py-0.5 text-foreground">
                <span className="size-1.5 rounded-full bg-chart-2" aria-hidden />
                Connected
              </Badge>
            ) : (
              <Badge variant="outline" className="ml-auto gap-1.5 py-0.5">
                <span className="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden />
                Not connected
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {shopify ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">Store</p>
                <p className="mt-0.5 font-mono text-sm">{shopify.shopDomain}</p>
              </div>
              <div className="flex gap-2">
                <form action={syncShopify.bind(null, slug)}>
                  <SubmitButton type="submit" variant="outline" className="gap-1.5" loadingLabel="Syncing…">
                    <RefreshCw className="size-4" />
                    Sync products now
                  </SubmitButton>
                </form>
                <form action={disconnectShopify.bind(null, slug)}>
                  <SubmitButton type="submit" variant="destructive" className="gap-1.5" loadingLabel="Disconnecting…">
                    <Unplug className="size-4" />
                    Disconnect
                  </SubmitButton>
                </form>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Link2 className="size-3.5" />
                One-click OAuth — you&apos;ll approve access on Shopify and land right back here.
              </p>
              <ShopifyConnectForm connectShopifyAction={connectShopify.bind(null, slug)} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
