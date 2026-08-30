"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Props = React.ComponentProps<typeof Button> & {
  loadingLabel?: string;
};

const SubmitButton = ({ loadingLabel, children, className, ...props }: Props) => {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className={cn(className, pending && "cursor-wait")} {...props}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {loadingLabel ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  );
};

export default SubmitButton;
