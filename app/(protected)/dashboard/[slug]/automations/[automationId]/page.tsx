import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import SubmitButton from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PageHeader } from "@/components/dashboard/page-header";
import { ArrowLeft, Plus, X, Pause, Play, Trash2, Sparkles, MessageSquareText, Hash, Target, BrainCircuit } from "lucide-react";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { fetchRecentPosts, refreshLongLivedTokenIfNeeded } from "@/lib/instagram";
import { PostTargetToggle } from "../post-target-toggle";
import {
  addKeyword,
  deleteKeyword,
  deleteAutomation,
  setAutomationActive,
  upsertListener,
} from "../actions";

type Props = { params: Promise<{ slug: string; automationId: string }> };

const Page = async ({ params }: Props) => {
  const { slug, automationId } = await params;
  const user = await getCurrentUser();
  if (!user) return null;

  const automation = await db.automation.findUnique({
    where: { id: automationId, userId: user.id },
    include: { keywords: true, listener: true, posts: true },
  });
  if (!automation) notFound();

  const integration = await db.integration.findUnique({ where: { userId_name: { userId: user.id, name: "INSTAGRAM" } } });
  let posts: Awaited<ReturnType<typeof fetchRecentPosts>> = [];
  if (integration?.instagramId && integration.token) {
    try {
      const refreshed = await refreshLongLivedTokenIfNeeded(integration);
      const token = refreshed?.accessToken ?? integration.token;
      posts = await fetchRecentPosts(integration.instagramId, token);
      if (refreshed) {
        await db.integration.update({
          where: { id: integration.id },
          data: { token: refreshed.accessToken, expiresAt: refreshed.expiresAt },
        });
      }
    } catch (error) {
      console.error("Failed to fetch Instagram posts", error);
    }
  }
  const selectedPostIds = new Set(automation.posts.map((post) => post.postid));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={
          <>
            <span className="flex items-center gap-2">
              <Link
                href={`/dashboard/${slug}/automations`}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Back to automations"
              >
                <ArrowLeft className="size-4" />
              </Link>
              <span className="gradient-text">{automation.name}</span>
            </span>
          </>
        }
        description={
          automation.listener
            ? `${automation.listener.dmCount} DMs handled · ${automation.listener.commentCount} comments handled`
            : "No replies sent yet"
        }
      />

      <Card className="overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-20 size-52 rounded-full bg-primary/10 blur-3xl" aria-hidden />
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
              {automation.listener?.listener === "SMARTAI" ? <Sparkles className="size-5" /> : <MessageSquareText className="size-5" />}
            </span>
            <div>
              <p className="font-heading text-lg font-semibold tracking-tight">{automation.name}</p>
              <p className="text-sm text-muted-foreground">
                {automation.listener?.listener === "SMARTAI" ? "Smart AI reply" : "Static message reply"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={automation.active ? "gap-1.5 bg-primary/12 py-0.5 text-primary" : "gap-1.5 py-0.5"}>
              <span className={`size-1.5 rounded-full ${automation.active ? "bg-primary" : "bg-muted-foreground/60"}`} aria-hidden />
              {automation.active ? "Active" : "Paused"}
            </Badge>
            <form action={setAutomationActive.bind(null, slug, automation.id, !automation.active)}>
              <SubmitButton type="submit" variant="outline" className="gap-1.5" loadingLabel="Updating…">
                {automation.active ? <Pause className="size-4" /> : <Play className="size-4" />}
                {automation.active ? "Pause" : "Activate"}
              </SubmitButton>
            </form>
            <form action={deleteAutomation.bind(null, slug, automation.id)}>
              <SubmitButton type="submit" variant="destructive" className="gap-1.5" loadingLabel="Deleting…">
                <Trash2 className="size-4" />
                Delete
              </SubmitButton>
            </form>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Hash className="size-4 text-primary" />
            Trigger keywords
          </CardTitle>
          <CardDescription>When a DM or comment contains any of these words, this automation fires.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {automation.keywords.length === 0 && (
              <p className="text-sm text-muted-foreground">No keywords yet — add one below to start matching.</p>
            )}
            {automation.keywords.map((keyword) => (
              <form key={keyword.id} action={deleteKeyword.bind(null, slug, automation.id, keyword.id)}>
                <Badge className="gap-1.5 bg-secondary px-2.5 py-1 text-sm font-medium text-secondary-foreground">
                  {keyword.word}
                  <button
                    type="submit"
                    aria-label={`Remove ${keyword.word}`}
                    className="text-muted-foreground transition-colors hover:text-destructive"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              </form>
            ))}
          </div>
          <form action={addKeyword.bind(null, slug, automation.id)} className="flex gap-2">
            <Input name="word" placeholder="Add a keyword" required className="flex-1" />
            <SubmitButton type="submit" variant="outline" className="gap-1.5" loadingLabel="Adding…">
              <Plus className="size-4" />
              Add
            </SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="size-4 text-primary" />
            Target posts
          </CardTitle>
          <CardDescription>
            When the list is empty, comments on any post trigger this automation. Once you select posts, only comments
            on those posts trigger it. New Instagram posts appear here automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {!integration?.instagramId ? (
            <p className="text-sm text-muted-foreground">
              Connect Instagram to choose which posts trigger this automation.
            </p>
          ) : posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No posts found on your Instagram account.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {posts.map((post) => {
                const selected = selectedPostIds.has(post.id);
                return (
                  <li
                    key={post.id}
                    className={`relative flex flex-col gap-2 overflow-hidden rounded-xl border p-2 transition-colors ${
                      selected ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/50"
                    }`}
                  >
                    {post.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={post.image} alt="" className="h-28 w-full rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-28 items-center justify-center rounded-lg bg-muted">
                        <MessageSquareText className="size-6 text-muted-foreground/60" />
                      </div>
                    )}
                    <div className="flex items-center gap-2 px-1 pb-1">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{post.caption || "Untitled post"}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">{post.id}</p>
                      </div>
                      <PostTargetToggle
                        slug={slug}
                        automationId={automation.id}
                        post={{ id: post.id, caption: post.caption, image: post.image, mediaType: post.mediaType }}
                        selected={selected}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            {automation.posts.length === 0
              ? "Currently targeting every post."
              : `Currently targeting ${automation.posts.length} post${automation.posts.length === 1 ? "" : "s"}.`}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BrainCircuit className="size-4 text-primary" />
            Reply behavior
          </CardTitle>
          <CardDescription>
            Static message sends the same text every time. Smart AI uses your product catalog and order history to answer
            naturally.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={upsertListener.bind(null, slug, automation.id)} className="flex flex-col gap-3">
            <NativeSelect
              name="listener"
              key={automation.listener?.listener ?? "MESSAGE"}
              defaultValue={automation.listener?.listener ?? "MESSAGE"}
            >
              <NativeSelectOption value="MESSAGE">Static message</NativeSelectOption>
              <NativeSelectOption value="SMARTAI">Smart AI</NativeSelectOption>
            </NativeSelect>
            <Textarea
              name="prompt"
              required
              placeholder="For a static message: the exact reply to send. For Smart AI: instructions for how the bot should behave (tone, what it can/can't say)."
              defaultValue={automation.listener?.prompt ?? ""}
              rows={5}
            />
            <Input
              name="commentReply"
              placeholder="Public comment reply (optional) — sent as a DM to anyone who comments with a matching keyword"
              defaultValue={automation.listener?.commentReply ?? ""}
            />
            <SubmitButton type="submit" className="w-fit" loadingLabel="Saving…">
              Save reply behavior
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
