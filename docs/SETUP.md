# Setup guide

Copy `.env.example` to `.env` and fill in each section below. Nothing in the app works until Clerk is configured — do that first.

## 1. Clerk (authentication) — required to run the app at all

1. Create a free account and application at Clerk's dashboard.
2. In your Clerk application, go to **API Keys**.
3. Copy the **Publishable key** into `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and the **Secret key** into `CLERK_SECRET_KEY`.

The app will not boot without these — Clerk's `<ClerkProvider>` wraps the entire app in `app/layout.tsx`.

## 2. App URL

Set `NEXT_PUBLIC_APP_URL` to the public URL this app is served from (`http://localhost:3000` locally). This is used to build the Instagram OAuth redirect URL and Stripe checkout/portal return URLs.

## 3. Meta / Instagram (DM automation)

This app uses **Instagram Graph API via Facebook Login for Business** — you connect a Facebook Page that has an Instagram professional account linked to it.

There is no separate "sandbox" account from Meta — every new app starts in **Development Mode**, which *is* the sandbox: only accounts with a Role on the app (Admin/Developer/Tester) can use it, and you don't need Meta's App Review to fully test the OAuth + webhook + DM flow. App Review is only required before *other people's* customers can use it in production.

### 3a. If you're developing locally (no public URL yet)

Meta must reach your webhook over public HTTPS — it cannot call `localhost`. Run a tunnel alongside `npm run dev`:

```
npx ngrok http 3000
```

(or Cloudflare Tunnel: `cloudflared tunnel --url http://localhost:3000`). Use the `https://...` URL it gives you as `NEXT_PUBLIC_APP_URL` for the steps below — swap it back to your real domain once you deploy. Note free ngrok URLs change every time you restart it, so you'll need to re-paste the redirect/webhook URLs into the Meta app each time unless you pay for a fixed subdomain.

### 3b. App setup (Instagram-only login)

No Facebook Page is needed — merchants connect an Instagram **professional** account directly through Business Login for Instagram.

1. Go to Meta's developer portal and create a new app (type: **Business**) — free, no business verification needed to stay in Development Mode.
2. Add the **Instagram** product to the app.
3. Under **Instagram → API setup with Instagram login → Business login settings**, copy the **Instagram App ID** into `INSTAGRAM_APP_ID` and the **Instagram App Secret** into `INSTAGRAM_APP_SECRET`.
4. Under **App Settings → Basic → Add Platform**, add **Website** with your site URL, then under the Instagram business login settings add the OAuth redirect URI:
   `{NEXT_PUBLIC_APP_URL}/callback/instagram`
   (This flow authorizes on `www.instagram.com/oauth/authorize` and exchanges the code on `api.instagram.com/oauth/access_token`.)
5. Set up the webhook subscription (under **Instagram → API setup with Instagram login → Webhooks**, or the Webhooks product):
   - Callback URL: `{NEXT_PUBLIC_APP_URL}/api/webhooks/instagram`
   - Verify token: any string you choose — put the same value in `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`.
   - Subscribe to the `messages` and `comments` fields.
6. No manual permission request needed — the login requests these scopes automatically: `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`.
7. Under **App Roles → Roles**, add your Instagram account as an **Instagram Tester**, then accept the invite from the Instagram account's own settings (Settings → Apps and websites → Tester invites). The Instagram account must be a **Professional (Business or Creator)** account, not personal — convert it first if needed, it's free and instant. No Facebook Page link is required.
8. That's it for testing — connect that tester Instagram account through your app's Integrations page and it'll work end-to-end. Submitting for **App Review** is only needed once you want real customers (non-testers) to use it.
9. Meta Commerce Catalog sync isn't available with the Instagram-only connection — use **CSV import** or **Shopify sync** (section 6) to fill the catalog instead.

## 4. Gemini (AI customer-service bot)

1. Get a free API key from Google AI Studio.
2. Put it in `GEMINI_API_KEY`.
3. `GEMINI_MODEL` is optional and defaults to `gemini-3.6-flash` (`gemini-2.5-flash` is deprecated and shuts down October 2026).

## 5. Stripe (billing)

Stripe Checkout + the Billing Portal are used — both are free to integrate (Stripe only takes its normal per-transaction fee), and both are fully hosted, so there's no card form or PCI handling to build.

1. Create a free Stripe account.
2. In **Developers → API keys**, copy the **Secret key** into `STRIPE_SECRET_KEY` (use the test-mode key while developing).
3. Create two recurring **Products & Prices** — one for the Creator plan, one for the Business plan (see prices in `lib/plans.ts`). Copy each Price ID into `STRIPE_PRICE_CREATOR` / `STRIPE_PRICE_BUSINESS`.
4. For local development, install the Stripe CLI and run:
   ```
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
   This prints a webhook signing secret — put it in `STRIPE_WEBHOOK_SECRET`.
5. For production, add a webhook endpoint in the Stripe dashboard pointing at `{NEXT_PUBLIC_APP_URL}/api/webhooks/stripe`, subscribed to: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`. Use the signing secret shown there for `STRIPE_WEBHOOK_SECRET`.

The Free plan needs no Stripe setup — it's the default for every new account.

## 6. Catalog sources (CSV & Shopify)

The catalog can be filled three ways, all from **Dashboard → Catalog** (or Integrations for Shopify):

### CSV import

Upload any CSV with at least a `title` and `price` column (optional: `description`, `currency`, `image_url`, `sku`, `in_stock` — accepts yes/no or a quantity). A ready-made template is downloadable from the Import dialog (`public/catalog-template.csv`). Rows with a SKU update the existing product with that SKU on re-import, so you can re-upload the same file to update prices/stock.

### Shopify sync — "Connect with Shopify" (one-click, recommended)

This is what merchants see by default: they type their store domain, get redirected to a Shopify consent screen for *their own store*, click **Install**, and land back in DMAuto connected — no tokens, no Shopify admin settings to hunt through. This needs a Shopify app registered once, by you, up front:

1. **Create a free Shopify Partner account** at partners.shopify.com, if you don't have one.
2. In the **Dev Dashboard**, click **Create app → Start from Dev Dashboard**, name it (e.g. "DMAuto"), and create it.
3. Choose **Public** distribution — this is what lets *any* merchant install via the link, not just stores on your own Partner org. **This choice cannot be changed later**, so don't pick Custom (that's restricted to a single Plus organization's stores, not independent small businesses).
4. Under the app's **Settings**, set:
   - **App URL**: `{NEXT_PUBLIC_APP_URL}` (your real domain in production; an ngrok URL is fine for local testing)
   - **Allowed redirection URL(s)**: `{NEXT_PUBLIC_APP_URL}/callback/shopify`
   - **API access scopes**: `read_products`
5. Copy the **Client ID** into `SHOPIFY_API_KEY` and the **Client secret** into `SHOPIFY_API_SECRET`.
6. **Configure the 3 mandatory compliance webhooks.** Shopify requires every app to expose `customers/data_request`, `customers/redact`, and `shop/redact` before it can go live — this app already has the endpoint for it (`/api/webhooks/shopify/compliance`), but as of the current Dev Dashboard, pointing the three topics at it has to be done via the Shopify CLI, not a dashboard field. With the [Shopify CLI](https://shopify.dev/docs/api/shopify-cli) installed:
   ```
   shopify app config link
   ```
   then add this to the generated `shopify.app.toml`:
   ```toml
   [[webhooks.subscriptions]]
   compliance_topics = ["customers/data_request", "customers/redact", "shop/redact"]
   uri = "https://your-domain.com/api/webhooks/shopify/compliance"
   ```
   and push it:
   ```
   shopify app config push
   ```
   (exact subcommand names shift between CLI versions — run `shopify app config --help` if these don't match what you have installed).
7. While the app is in **Draft**, you can install and test it on your own development stores (create one free at partners.shopify.com if needed) — click **Install app** from the Dev Dashboard.
8. **Before real, unrelated clients can install it**, submit the app for [Shopify App Review](https://shopify.dev/docs/apps/launch/app-store-review/pass-app-review). This needs a support contact and privacy policy URL, among other requirements — budget real time for this; it's a compliance process on Shopify's side, not something in this codebase. Until it's approved, "Connect with Shopify" only works for stores you have developer/staff access to.

> **Heads up:** as of January 2026, Shopify no longer lets merchants create *new* custom apps from their store admin — so the old manual token method below can't be set up fresh by a client anymore (existing custom apps keep working). This is exactly why the one-click flow above exists; treat the manual method purely as a fallback for your own testing.

### Shopify sync — manual token (fallback / advanced, legacy custom apps only)

Still available behind "Advanced: connect with an API token instead" on the connect form, for stores that already have a custom app from before the 2026 cutoff, or for your own quick local testing without setting up the Partner app above:

1. In that store's Shopify admin: **Settings → Apps and sales channels → Develop apps** → **Create an app** → **Configuration → Admin API integration** → grant `read_products` → **Install app**.
2. Copy the **Admin API access token** (`shpat_…`) and, optionally, the **API secret key**.
3. Paste both into the manual form.

**Inventory stays fresh automatically two ways, regardless of connection method:**

- **Real-time webhooks** — on connect, the app subscribes the store to `products/create`, `products/update`, `products/delete`, and `app/uninstalled` pointing at `{NEXT_PUBLIC_APP_URL}/api/webhooks/shopify`. Requires a public HTTPS `NEXT_PUBLIC_APP_URL` (registration is skipped silently on localhost — use an ngrok tunnel to test it locally, and reconnect the store after the URL changes). The handler never trusts the payload as product data — it re-fetches from the Admin API — and verifies the request's HMAC against `SHOPIFY_API_SECRET` (OAuth-connected stores) or the store's own secret (manual method), rejecting anything that doesn't match when a secret is configured.
- **Daily cron re-sync** — `GET /api/cron/shopify-sync` re-syncs every connected store as a safety net. Set `CRON_SECRET` in the env; `vercel.json` already schedules it daily at 03:00 UTC on Vercel (Vercel sends the Bearer token automatically). On other hosts, point any scheduler at the route with `Authorization: Bearer <CRON_SECRET>`.

Uninstalling from the Shopify side (or the `shop/redact` compliance webhook, sent 48h after uninstall) automatically deactivates that store's synced products and removes the connection here — no manual cleanup needed.

### Meta Commerce Catalog

See step 3b.9 above — needs the Instagram connection plus a catalog in Commerce Manager.

## Plan limits

Defaults live in `lib/plans.ts` — edit `PLANS` there to change pricing or limits (automations count, AI replies/month, catalog items). The marketing page and billing UI both read from this file, so they stay in sync automatically.
