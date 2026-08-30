import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import SubmitButton from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { PageHeader } from "@/components/dashboard/page-header";
import { Plus, Zap, MessageSquareText, Sparkles, TestTube, ArrowRight, TriangleAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { createAutomation } from "./actions";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> };

const Page = async ({ params, searchParams }: Props) => {
  const { slug } = await params;
  const { error } = await searchParams;
  const user = await getCurrentUser();
  if (!user) return null;

  const automations = await db.automation.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { keywords: true, listener: true },
  });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader
        title={
          <>
            Automations <span className="gradient-text">that reply for you</span>
          </>
        }
        description="Automations respond to DMs and comments when a keyword you set is mentioned."
        actions={
          <Button variant="outline" className="gap-2" render={<Link href={`/dashboard/${slug}/automations/test`} />}>
            <TestTube className="size-4" />
            Test the bot
          </Button>
        }
      />

      {error === "limit" && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>
            You&apos;ve reached the automation limit for your plan. Delete an automation or{" "}
            <Link href={`/dashboard/${slug}/settings`} className="underline underline-offset-2">
              upgrade your plan
            </Link>{" "}
            to create more.
          </p>
        </div>
      )}

      <Card className="gradient-border overflow-hidden">
        <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-primary/10 blur-3xl" aria-hidden />
        <CardContent className="p-5">
          <form action={createAutomation.bind(null, slug)} className="flex flex-col gap-3 sm:flex-row">
            <Input name="name" placeholder="e.g. Pricing questions" required className="flex-1" />
            <SubmitButton type="submit" className="gap-2" loadingLabel="Creating…">
              <Plus className="size-4" />
              Create automation
            </SubmitButton>
          </form>
        </CardContent>
      </Card>

      {automations.length === 0 ? (
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyTitle>No automations yet</EmptyTitle>
            <EmptyDescription>Create one above, then add keywords and a reply.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {automations.map((automation) => (
            <li key={automation.id}>
              <Link
                href={`/dashboard/${slug}/automations/${automation.id}`}
                className="group hover-lift relative block overflow-hidden rounded-xl border border-border bg-card p-5"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px gradient-brand-bg opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                        automation.active
                          ? "bg-primary/12 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {automation.listener?.listener === "SMARTAI" ? <Sparkles className="size-5" /> : <MessageSquareText className="size-5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight">
                        {automation.name}
                        <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {automation.createdAt ? `Created ${formatDistanceToNow(automation.createdAt, { addSuffix: true })}` : ""}
                        {automation.listener?.listener === "SMARTAI" ? " · Smart AI reply" : " · Static reply"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                    {automation.keywords.length > 0 ? (
                      <div className="hidden max-w-56 flex-wrap justify-end gap-1.5 md:flex">
                        {automation.keywords.slice(0, 2).map((keyword) => (
                          <Badge key={keyword.id} variant="secondary" className="font-normal">
                            {keyword.word}
                          </Badge>
                        ))}
                        {automation.keywords.length > 2 && (
                          <Badge variant="outline">+{automation.keywords.length - 2}</Badge>
                        )}
                      </div>
                    ) : (
                      <Badge variant="outline" className="font-normal text-muted-foreground">
                        No keywords
                      </Badge>
                    )}
                    {automation.active ? (
                      <Badge className="gap-1.5 bg-primary/12 py-0.5 text-primary">
                        <Zap className="size-3" />
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1.5 py-0.5">
                        <span className="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden />
                        Paused
                      </Badge>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Page;
