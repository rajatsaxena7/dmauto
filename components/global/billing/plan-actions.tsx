"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

async function goToUrl(endpoint: string, body?: object) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  window.location.href = data.url;
}

export function UpgradeButton({ plan }: { plan: "CREATOR" | "BUSINESS" }) {
  const [loading, setLoading] = useState(false);

  return (
    <Button
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await goToUrl("/api/payment/checkout", { plan });
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Failed to start checkout");
          setLoading(false);
        }
      }}
    >
      {loading ? "Redirecting..." : `Upgrade to ${plan === "CREATOR" ? "Creator" : "Business"}`}
    </Button>
  );
}

export function ManageBillingButton() {
  const [loading, setLoading] = useState(false);

  return (
    <Button
      variant="outline"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await goToUrl("/api/payment/portal");
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Failed to open billing portal");
          setLoading(false);
        }
      }}
    >
      {loading ? "Redirecting..." : "Manage billing"}
    </Button>
  );
}
