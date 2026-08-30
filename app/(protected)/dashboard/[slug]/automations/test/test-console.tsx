"use client";

import { useRef, useState, useTransition, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, SendHorizonal } from "lucide-react";
import { runTestMessage } from "./actions";
import type { MESSAGE_SENDER } from "@/lib/generated/prisma/enums";

interface ChatEntry {
  sender: MESSAGE_SENDER;
  content: string;
}

export function TestConsole() {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isPending]);

  const send = () => {
    const text = input.trim();
    if (!text) return;

    const history = messages;
    setMessages((prev) => [...prev, { sender: "CUSTOMER", content: text }]);
    setInput("");
    setNote(null);

    startTransition(async () => {
      const result = await runTestMessage(text, history);

      if (!result.reply) {
        setNote("No active automation matched that message — it wouldn't get a reply right now.");
        return;
      }

      setMessages((prev) => [...prev, { sender: "BOT", content: result.reply as string }]);
      setNote(
        `Matched automation: ${result.matchedAutomationName}${result.usedAi ? " (Smart AI)" : " (static message)"}${
          result.needsHuman ? " — AI reply limit reached, sent fallback instead" : ""
        }`
      );
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={scrollRef}
        className="flex min-h-[320px] max-h-[55vh] flex-col gap-3 overflow-y-auto rounded-xl border border-border/60 bg-muted/30 p-4"
      >
        {messages.length === 0 && (
          <div className="m-auto flex max-w-xs flex-col items-center gap-2 text-center">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Sparkles className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">
              Type a message below as if you were a customer DMing your Instagram account.
            </p>
          </div>
        )}
        {messages.map((message, i) => (
          <div
            key={i}
            className={cn(
              "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm",
              message.sender === "CUSTOMER"
                ? "self-start rounded-bl-md bg-card text-foreground"
                : "self-end rounded-br-md gradient-brand-bg text-white"
            )}
          >
            {message.content}
          </div>
        ))}
        {isPending && (
          <div className="self-end rounded-2xl rounded-br-md bg-muted px-3.5 py-2 text-sm text-muted-foreground">
            Thinking…
          </div>
        )}
      </div>

      {note && (
        <Badge variant="outline" className="w-fit gap-1.5 py-1 text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden />
          {note}
        </Badge>
      )}

      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Type a customer message..."
          disabled={isPending}
          className="flex-1"
        />
        <Button onClick={send} disabled={isPending} className="gap-1.5">
          {isPending ? "Thinking…" : "Send"}
          <SendHorizonal className="size-4" />
        </Button>
      </div>
    </div>
  );
}
