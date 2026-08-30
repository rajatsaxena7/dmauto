import { Store } from "lucide-react";
import { Input } from "@/components/ui/input";
import SubmitButton from "@/components/ui/submit-button";

type Props = {
  connectShopifyAction: (formData: FormData) => Promise<void>;
};

/**
 * Two ways to link a Shopify store: the one-click OAuth flow (default, no
 * technical setup — just the store address) and, tucked behind a disclosure
 * for anyone who prefers it, the manual custom-app/token method.
 */
const ShopifyConnectForm = ({ connectShopifyAction }: Props) => {
  return (
    <div className="flex flex-col gap-4">
      <form action="/api/shopify/connect" className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input name="shop" placeholder="your-store.myshopify.com" required className="flex-1" />
          <SubmitButton type="submit" className="gap-2 shrink-0 glow" loadingLabel="Connecting…">
            <Store className="size-4" />
            Connect with Shopify
          </SubmitButton>
        </div>
        <p className="text-xs text-muted-foreground">
          You&apos;ll be sent to Shopify to approve access, then brought straight back here — nothing to copy or paste.
        </p>
      </form>

      <details className="group text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground list-none marker:content-none">
          Advanced: connect with an API token instead
        </summary>
        <form action={connectShopifyAction} className="flex flex-col gap-3 mt-3 pt-3 border-t border-border">
          <Input name="shopDomain" placeholder="your-store.myshopify.com" required />
          <Input name="accessToken" type="password" placeholder="Admin API access token (shpat_…)" required />
          <Input name="apiSecret" type="password" placeholder="API secret key (optional, secures webhooks)" />
          <p className="text-xs text-muted-foreground">
            Shopify admin → Settings → Apps and sales channels → Develop apps → create a custom app with the{" "}
            <code>read_products</code> scope, install it, and paste its Admin API access token.
          </p>
          <div>
            <SubmitButton type="submit" variant="outline" loadingLabel="Connecting…">Connect & verify</SubmitButton>
          </div>
        </form>
      </details>
    </div>
  );
};

export default ShopifyConnectForm;
