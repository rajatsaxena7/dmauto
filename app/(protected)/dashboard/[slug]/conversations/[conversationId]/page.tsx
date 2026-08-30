import { notFound } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import SubmitButton from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/dashboard/page-header";
import { ConversationStatusBadge } from "@/components/dashboard/status-badge";
import { ArrowLeft, CheckCircle2, RotateCcw, SendHorizonal } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { sendManualReply, setConversationStatus } from "../actions";

type Props = { params: Promise<{ slug: string; conversationId: string }> };

const Page = async ({ params }: Props) => {
  const { slug, conversationId } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const conversation = await db.conversation.findUnique({
    where: { id: conversationId, userId: user.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader
        title={
          <>
            <Link
              href={`/dashboard/${slug}/conversations`}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Back to inbox"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <span className="font-mono text-lg">{conversation.instagramScopedId}</span>
          </>
        }
        description={`${conversation.messages.length} message${conversation.messages.length === 1 ? "" : "s"} in this thread`}
        actions={
          <>
            <ConversationStatusBadge status={conversation.status ?? "OPEN"} />
            <form action={setConversationStatus.bind(null, slug, conversation.id, conversation.status === "CLOSED" ? "OPEN" : "CLOSED")}>
              <SubmitButton type="submit" variant="outline" size="sm" className="gap-1.5" loadingLabel="Updating…">
                {conversation.status === "CLOSED" ? <RotateCcw className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
                {conversation.status === "CLOSED" ? "Reopen" : "Mark resolved"}
              </SubmitButton>
            </form>
          </>
        }
      />

      <Card className="p-0">
        <CardContent className="flex max-h-[58vh] min-h-[320px] flex-col gap-3 overflow-y-auto rounded-xl bg-muted/30 p-4">
          {conversation.messages.length === 0 && (
            <p className="m-auto text-sm text-muted-foreground">No messages in this conversation yet.</p>
          )}
          {conversation.messages.map((message) => (
            <div key={message.id} className="flex flex-col gap-0.5">
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm",
                  message.sender === "CUSTOMER"
                    ? "self-start rounded-bl-md bg-card text-foreground"
                    : "self-end rounded-br-md gradient-brand-bg text-white"
                )}
              >
                {message.content}
              </div>
              <span className={cn("text-[0.7rem] text-muted-foreground", message.sender === "CUSTOMER" ? "self-start" : "self-end")}>
                {message.sender === "CUSTOMER" ? "Customer" : message.sender === "BOT" ? "AI bot" : "You"} ·{" "}
                {message.createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <form action={sendManualReply.bind(null, slug, conversation.id)} className="flex gap-2">
        <Input name="content" placeholder="Reply as yourself..." required className="flex-1" />
        <SubmitButton type="submit" className="gap-1.5" loadingLabel="Sending…">
          Send
          <SendHorizonal className="size-4" />
        </SubmitButton>
      </form>
    </div>
  );
};

export default Page;
