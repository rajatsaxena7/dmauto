import Link from "next/link";
import { ModeToggle } from "@/components/mode-toggle";
import ClerkAuthState from "@/components/global/clerk-auth-state";
import Logo from "@/components/global/logo";

const SECTIONS = [
  {
    title: "1. Data we collect",
    body: "When you create an account, we receive your name and email address through Clerk, the authentication provider we use. When you connect an Instagram account, we receive an access token plus access to the Instagram DMs, comments, and profile information required to operate the automation on your behalf. If you connect a Shopify store, we sync your product catalog (titles, descriptions, prices, images, and stock levels).",
  },
  {
    title: "2. How we use your data",
    body: "We use the data you provide solely to run the service: to deliver and automate replies to Instagram messages and comments, to power the AI assistant (which processes conversation text to generate responses and place orders), to display your catalog and orders in your dashboard, to sync Shopify products, and to process subscription payments. We do not sell your personal data.",
  },
  {
    title: "3. AI processing",
    body: "Conversation content is sent to our AI provider (Google Gemini) for the sole purpose of generating a reply. Business instructions and conversation history may be processed by that provider as part of generating responses. You should not enter sensitive personal information into DM automation content beyond what is needed for customer service.",
  },
  {
    title: "4. Payments",
    body: "Subscription payments are processed by Stripe, our payment provider. We do not store your card details. Stripe processes your payment information under its own privacy policy and provides us with your subscription status and, where relevant, invoice details.",
  },
  {
    title: "5. Data sharing",
    body: "We share data only with the service providers necessary to operate the app (hosting, authentication, AI, payments, and the platforms you connect, such as Meta/Instagram and Shopify) and where required by law. We never sell your data to third parties.",
  },
  {
    title: "6. Cookies",
    body: "We use essential cookies for authentication (via Clerk) and to keep you signed in. We do not use third-party advertising cookies on this site.",
  },
  {
    title: "7. Data retention",
    body: "We retain your data for as long as your account is active, or as long as needed to provide the service and comply with legal obligations. You can delete your account at any time, which removes your data from the service.",
  },
  {
    title: "8. Your rights",
    body: "Depending on where you live, you may have rights to access, correct, or delete your personal data, and to object to or restrict certain processing. To exercise any of these rights, contact us using the details below.",
  },
  {
    title: "9. Contact",
    body: "For any privacy questions or requests, contact us at the email address listed on the app's dashboard settings page, or by reaching out through the service.",
  },
];

export const metadata = {
  title: "Privacy Policy — mochise",
  description: "How mochise collects, uses, and protects your data.",
};

export default function PrivacyPage() {
  return (
    <div className="flex flex-col flex-1 overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-3">
          <Link href="/" className="flex items-center">
            <Logo height={48} />
          </Link>
          <nav className="hidden sm:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <Link href="/#features" className="hover:text-foreground transition-colors">Features</Link>
            <Link href="/#pricing" className="hover:text-foreground transition-colors">Pricing</Link>
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
          </nav>
          <div className="flex items-center gap-2">
            <ModeToggle />
            <ClerkAuthState showDashboardLink />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto px-6 py-16 w-full">
        <h1 className="text-4xl sm:text-5xl font-heading font-bold tracking-tighter mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground mb-12">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <p className="text-muted-foreground leading-relaxed mb-10">
          This policy explains what data mochise collects when you use the service, how it is used, and the choices
          you have. By using the service, you agree to the practices described here.
        </p>

        <div className="flex flex-col gap-8">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="font-heading text-xl font-semibold mb-2">{section.title}</h2>
              <p className="text-muted-foreground leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-border/50 py-8">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <Logo height={30} />© {new Date().getFullYear()} mochise
          </span>
          <div className="flex gap-5">
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
            <Link href="/#pricing" className="hover:text-foreground transition-colors">Pricing</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
