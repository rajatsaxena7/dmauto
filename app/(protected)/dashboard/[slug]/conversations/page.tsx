import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PageHeader } from "@/components/dashboard/page-header";
import { ConversationStatusBadge } from "@/components/dashboard/status-badge";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { MessageCircle, ArrowUpRight } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";

type Props = { params: Promise<{ slug: string }> };

const Page = async ({ params }: Props) => {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const conversations = await db.conversation.findMany({
    where: { userId: user.id },
    orderBy: { lastMessageAt: "desc" },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <span className="gradient-text">Inbox</span>
          </>
        }
        description="Conversations from your Instagram DMs — reply, resolve, or let the AI handle them."
      />

      {conversations.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyTitle>No conversations yet</EmptyTitle>
            <EmptyDescription>
              Incoming Instagram DMs will show up here once your automations start replying.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {conversations.map((conversation) => (
            <Link
              key={conversation.id}
              href={`/dashboard/${slug}/conversations/${conversation.id}`}
              className="group hover-lift relative block overflow-hidden rounded-xl border border-border bg-card p-4"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px gradient-brand-bg opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              <div className="flex items-center gap-3">
                <Avatar className="size-11">
                  <AvatarFallback className="bg-accent/25 text-sm font-semibold text-accent-foreground">
                    {conversation.instagramScopedId.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 truncate font-medium group-hover:text-primary">
                      {conversation.instagramScopedId}
                      <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {conversation.lastMessageAt
                        ? formatDistanceToNow(conversation.lastMessageAt, { addSuffix: true })
                        : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                    {conversation.messages[0]?.sender === "CUSTOMER" && (
                      <MessageCircle className="size-3 shrink-0 text-muted-foreground/70" />
                    )}
                    {conversation.messages[0]?.content ?? "—"}
                  </p>
                </div>
                <ConversationStatusBadge status={conversation.status ?? "OPEN"} className="shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default Page;
