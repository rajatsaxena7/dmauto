"use client";

import { useTransition } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { togglePost } from "./actions";

export interface TogglePost {
  id: string;
  caption: string | null;
  image: string | null;
  mediaType: "IMAGE" | "VIDEO" | "CAROSEL_ALBUM";
}

export function PostTargetToggle({
  slug,
  automationId,
  post,
  selected,
}: {
  slug: string;
  automationId: string;
  post: TogglePost;
  selected: boolean;
}) {
  const [pending, startTransition] = useTransition();

  const handleChange = () => {
    const formData = new FormData();
    formData.set("postid", post.id);
    formData.set("caption", post.caption ?? "");
    formData.set("media", post.image ?? "");
    formData.set("mediaType", post.mediaType);
    startTransition(() => togglePost(slug, automationId, formData));
  };

  return <Checkbox checked={selected} disabled={pending} onCheckedChange={handleChange} />;
}
