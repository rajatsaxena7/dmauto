import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { TestConsole } from "./test-console";

type Props = { params: Promise<{ slug: string }> };

const Page = async ({ params }: Props) => {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <Link
              href={`/dashboard/${slug}/automations`}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Back to automations"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <span className="gradient-text">Test your automations</span>
          </>
        }
        description="Runs your real keyword matching and Smart AI bot — no Instagram connection needed."
      />
      <Card>
        <CardHeader>
          <CardTitle>Live chat console</CardTitle>
          <CardDescription>
            Type as if you were a customer DMing your account. AI replies here count against your plan&apos;s monthly
            limit since they call the real model.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TestConsole />
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
