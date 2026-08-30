import Link from "next/link";
import {
  MessageSquare,
  Bot,
  ShoppingBag,
  Inbox,
  Zap,
  Link2,
  Settings2,
  FileSpreadsheet,
  Store,
  ArrowRight,
  Check,
  PlugZap,
  RefreshCw,
} from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import ClerkAuthState from "@/components/global/clerk-auth-state";
import Logo from "@/components/global/logo";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PLANS } from "@/lib/plans";
import { cn } from "@/lib/utils";

// Rotates through the three brand accent colors so a grid of feature icons
// doesn't read as one flat repeated block — each tile tints on its own
// color and fills solid on hover.
const ICON_TONES = [
  "bg-primary/10 text-primary ring-primary/15 group-hover:bg-primary group-hover:text-primary-foreground group-hover:ring-primary/0",
  "bg-accent/25 text-accent-foreground ring-accent/25 group-hover:bg-accent group-hover:text-accent-foreground group-hover:ring-accent/0",
  "bg-pop/15 text-pop ring-pop/25 group-hover:bg-pop group-hover:text-pop-foreground group-hover:ring-pop/0",
];

const FEATURES = [
  {
    icon: MessageSquare,
    title: "Instagram DM automation",
    description: "Reply to DMs and comments the moment a keyword you choose is mentioned — no manual typing.",
  },
  {
    icon: Bot,
    title: "AI chatbot that takes orders",
    description: "A Gemini-powered assistant answers product questions, checks order status, and places orders right in the DM.",
  },
  {
    icon: FileSpreadsheet,
    title: "CSV catalog import",
    description: "Drop in a spreadsheet and your whole product list is live — prices, images, stock and all.",
  },
  {
    icon: Store,
    title: "Shopify inventory sync",
    description: "Connect your Shopify store and keep products, prices, and stock levels in sync automatically.",
  },
  {
    icon: Inbox,
    title: "Unified conversation inbox",
    description: "See every DM in one place, with a clear signal for the ones that need a human.",
  },
  {
    icon: ShoppingBag,
    title: "Order management",
    description: "Every order the bot takes lands in your dashboard — confirm, ship, and track from one screen.",
  },
];

const STEPS = [
  { icon: Link2, title: "Connect Instagram", description: "Link your professional Instagram account in a couple of clicks." },
  { icon: Settings2, title: "Load your catalog", description: "Import a CSV, sync Shopify, or add products by hand — then set your keywords." },
  { icon: Zap, title: "Let it sell", description: "Customers get instant answers and can order in the DM, day or night." },
];

const SHOPIFY_STEPS = [
  {
    icon: PlugZap,
    title: "Connect your store",
    description: "One-click OAuth — enter your store address, approve access in Shopify, and you're linked.",
  },
  {
    icon: RefreshCw,
    title: "Inventory stays in sync",
    description: "Products, prices, and stock pull in automatically through Shopify webhooks — no CSV juggling.",
  },
  {
    icon: ShoppingBag,
    title: "Sell it in the DM",
    description: "Customers browse the synced catalog and order with the AI chatbot, right inside Instagram.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-col flex-1 overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-3">
          <Link href="/" className="flex items-center">
            <Logo height={48} />
          </Link>
          <nav className="hidden sm:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#how" className="hover:text-foreground transition-colors">How it works</a>
            <a href="#shopify" className="hover:text-foreground transition-colors">Shopify</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <ModeToggle />
            <ClerkAuthState showDashboardLink />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative">
          <div className="absolute inset-0 bg-grid" aria-hidden />
          <div className="blob -top-24 -left-24 size-96 bg-primary/30" aria-hidden />
          <div className="blob top-32 -right-32 size-[28rem] bg-accent/25" aria-hidden />

          <div className="relative max-w-4xl mx-auto flex flex-col items-center text-center gap-8 px-6 pt-28 pb-32">
            <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 text-sm">
              <Zap className="size-3.5 text-primary" />
              Instagram DMs on autopilot
            </Badge>
            <h1 className="text-5xl sm:text-7xl font-heading font-bold leading-[1.05] tracking-tighter text-balance">
              Your DMs are a <span className="gradient-text">24/7 storefront</span>. Treat them like one.
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl text-balance">
              Automate replies, let an AI chatbot answer questions and take orders in the DM, and keep your
              catalog in sync from CSV or Shopify — all from one dashboard.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" className="glow h-12 px-7 text-base gap-2" render={<Link href="/sign-up" />}>
                Get started free
                <ArrowRight className="size-4" />
              </Button>
              <Button size="lg" variant="outline" className="h-12 px-7 text-base glass" render={<a href="#pricing" />}>
                See pricing
              </Button>
            </div>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Free plan, no card needed", "2-minute setup", "AI + keyword automations"].map((point) => (
                <span key={point} className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  {point}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-6xl mx-auto px-6 py-20 scroll-mt-20">
          <div className="mb-12 max-w-2xl">
            <h2 className="text-3xl sm:text-5xl font-heading font-bold tracking-tighter">
              Everything between <span className="gradient-text">&ldquo;hi, is this available?&rdquo;</span> and a paid order
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((feature, i) => (
              <Card key={feature.title} className="group relative overflow-hidden rounded-3xl glass hover-lift">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-25 gradient-brand-bg"
                />
                <CardHeader className="gap-3">
                  <div
                    className={cn(
                      "flex size-12 shrink-0 items-center justify-center justify-self-start rounded-2xl ring-1 transition-all duration-300",
                      ICON_TONES[i % ICON_TONES.length]
                    )}
                  >
                    <feature.icon className="size-5" strokeWidth={2.25} />
                  </div>
                  <CardTitle className="text-lg font-semibold">{feature.title}</CardTitle>
                  <CardDescription className="text-base leading-relaxed">{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="max-w-5xl mx-auto px-6 py-20 scroll-mt-20">
          <h2 className="text-3xl sm:text-4xl font-heading font-bold tracking-tighter text-center mb-14">
            Live in three steps
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-10">
            {STEPS.map((step, i) => (
              <div key={step.title} className="relative flex flex-col items-center text-center gap-3">
                <div className="flex items-center justify-center size-14 rounded-2xl gradient-brand-bg text-white font-heading text-xl font-bold glow">
                  {i + 1}
                </div>
                <step.icon className="size-5 text-primary" />
                <p className="font-heading text-lg font-semibold">{step.title}</p>
                <p className="text-muted-foreground text-balance">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Shopify flow */}
        <section id="shopify" className="relative max-w-5xl mx-auto px-6 py-20 scroll-mt-20">
          <div className="blob top-0 -left-32 size-80 bg-pop/15" aria-hidden />
          <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
            <div>
              <Badge variant="secondary" className="gap-1.5 mb-4 px-3 py-1.5 text-sm">
                <Store className="size-3.5 text-pop" />
                Shopify flow
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-heading font-bold tracking-tighter mb-4">
                Already on Shopify? <span className="gradient-text">Plug straight in.</span>
              </h2>
              <p className="text-muted-foreground text-balance">
                No spreadsheets or manual stock updates. Link your store and mochise keeps your catalog and
                inventory in lockstep — then lets customers shop it right in the DM.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              {SHOPIFY_STEPS.map((step, i) => (
                <div key={step.title} className="flex gap-4 rounded-2xl glass p-5 hover-lift">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl gradient-brand-bg text-white font-heading text-lg font-bold glow">
                    {i + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-heading font-semibold">
                      <step.icon className="size-4 text-primary shrink-0" />
                      {step.title}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="max-w-6xl mx-auto px-6 py-20 scroll-mt-20">
          <h2 className="text-3xl sm:text-4xl font-heading font-bold tracking-tighter text-center mb-3">
            Simple, transparent pricing
          </h2>
          <p className="text-center text-muted-foreground mb-12">Start free. Upgrade when the DMs get busy.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-start">
            {Object.values(PLANS).map((plan) => (
              <Card
                key={plan.id}
                className={
                  plan.id === "CREATOR" ? "gradient-border glow sm:-mt-4 sm:scale-[1.03]" : "glass hover-lift"
                }
              >
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    {plan.id === "CREATOR" && <Badge className="gradient-brand-bg border-0 text-white">Popular</Badge>}
                  </div>
                  <CardDescription>
                    <span className="text-4xl font-heading font-bold text-foreground">
                      {plan.priceMonthlyUsd === 0 ? "Free" : `$${plan.priceMonthlyUsd}`}
                    </span>
                    {plan.priceMonthlyUsd > 0 && <span className="text-base">/month</span>}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                  <ul className="text-sm text-muted-foreground flex flex-col gap-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <Check className="size-4 text-primary shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="lg"
                    variant={plan.id === "CREATOR" ? "default" : "outline"}
                    className={plan.id === "CREATOR" ? "glow" : ""}
                    render={<Link href="/sign-up" />}
                  >
                    Get started
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-5xl mx-auto px-6 py-24">
          <div className="relative overflow-hidden rounded-4xl gradient-brand-bg p-12 sm:p-16 text-center text-white">
            <div className="blob -top-20 -right-20 size-72 bg-white/20" aria-hidden />
            <h2 className="text-3xl sm:text-5xl font-heading font-bold tracking-tighter mb-4 text-balance">
              Stop leaving sales on read.
            </h2>
            <p className="text-white/85 text-lg mb-8 max-w-xl mx-auto text-balance">
              Set up your first automation tonight — your customers get answers while you sleep.
            </p>
            <Button
              size="lg"
              variant="secondary"
              className="h-12 px-8 text-base bg-white text-black hover:bg-white/90 gap-2"
              render={<Link href="/sign-up" />}
            >
              Start for free
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/50 py-8">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <Logo height={30} />© {new Date().getFullYear()} mochise
          </span>
          <div className="flex gap-5">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="/privacy" className="hover:text-foreground transition-colors">Privacy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
