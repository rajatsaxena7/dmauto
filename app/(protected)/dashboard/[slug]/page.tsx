import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { ConversationStatusBadge } from "@/components/dashboard/status-badge";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Zap, MessageSquareWarning, Sparkles, ArrowUpRight, MessageCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { PLANS } from "@/lib/plans";

type Props = { params: Promise<{ slug: string }> };

const Page = async ({ params }: Props) => {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user || !user.Subscription) return null;

  const plan = PLANS[user.Subscription.plan];

  const [automationsActive, conversationsNeedingAttention, recentConversations, hasInstagram] = await Promise.all([
    db.automation.count({ where: { userId: user.id, active: true } }),
    db.conversation.count({ where: { userId: user.id, status: "NEEDS_HUMAN" } }),
    db.conversation.findMany({
      where: { userId: user.id },
      orderBy: { lastMessageAt: "desc" },
      take: 5,
      include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    db.integration.findUnique({ where: { userId_name: { userId: user.id, name: "INSTAGRAM" } } }),
  ]);

  const aiRepliesLimit = plan.aiRepliesPerMonth;
  const aiRepliesUsed = user.Subscription.aiReplyCount;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <PageHeader
        title={
          <>
            Welcome back{user.firstname ? <> <span className="gradient-text">{user.firstname}</span></> : null}
          </>
        }
        description={
          hasInstagram ? (
            "Your automations are live — here's what's happening."
          ) : (
            <>
              Instagram isn&apos;t connected yet —{" "}
              <Link href={`/dashboard/${slug}/integrations`} className="font-medium text-primary hover:underline">
                connect it
              </Link>{" "}
              to start automating DMs.
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Active automations"
          value={automationsActive}
          icon={<Zap />}
          tone="primary"
          hint="Automations listening right now"
        />
        <StatCard
          label="Need your attention"
          value={conversationsNeedingAttention}
          icon={<MessageSquareWarning />}
          tone="accent"
          hint="Conversations waiting for a human"
          highlight={conversationsNeedingAttention > 0}
        />
        <StatCard
          label="AI replies this cycle"
          value={
            <>
              {aiRepliesUsed}
              {aiRepliesLimit !== -1 && <span className="text-lg text-muted-foreground"> / {aiRepliesLimit}</span>}
            </>
          }
          icon={<Sparkles />}
          tone="pop"
          hint={aiRepliesLimit === -1 ? "Unlimited on your plan" : `Included in ${plan.name}`}
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/50">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageCircle className="size-4 text-primary" />
            Recent conversations
          </CardTitle>
          {recentConversations.length > 0 && (
            <Link
              href={`/dashboard/${slug}/conversations`}
              className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              View all
              <ArrowUpRight className="size-3.5" />
            </Link>
          )}
        </CardHeader>
        <CardContent className="p-2">
          {recentConversations.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyTitle>No conversations yet</EmptyTitle>
                <EmptyDescription>
                  Incoming Instagram DMs will show up here once your automations start replying.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col">
              {recentConversations.map((conversation) => (
                <li key={conversation.id}>
                  <Link
                    href={`/dashboard/${slug}/conversations/${conversation.id}`}
                    className="group flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted/60"
                  >
                    <Avatar>
                      <AvatarFallback className="bg-accent/25 font-semibold text-accent-foreground">
                        {conversation.instagramScopedId.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium group-hover:text-primary">
                          {conversation.instagramScopedId}
                        </p>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {conversation.lastMessageAt ? formatDistanceToNow(conversation.lastMessageAt, { addSuffix: true }) : ""}
                        </span>
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {conversation.messages[0]?.content ?? "—"}
                      </p>
                    </div>
                    <ConversationStatusBadge status={conversation.status ?? "OPEN"} className="shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
