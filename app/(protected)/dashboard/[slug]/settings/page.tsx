import { UserProfile } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress, ProgressTrack, ProgressIndicator, ProgressLabel } from "@/components/ui/progress";
import { UpgradeButton, ManageBillingButton } from "@/components/global/billing/plan-actions";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { PLANS } from "@/lib/plans";

const Page = async () => {
  const user = await getCurrentUser();
  if (!user || !user.Subscription) redirect("/sign-in");

  const { Subscription } = user;
  const currentPlan = PLANS[Subscription.plan];
  const [automationsCount, catalogCount] = await Promise.all([
    db.automation.count({ where: { userId: user.id } }),
    db.product.count({ where: { userId: user.id } }),
  ]);

  const usageRows = [
    {
      label: "AI replies this cycle",
      used: Subscription.aiReplyCount,
      limit: currentPlan.aiRepliesPerMonth,
    },
    {
      label: "Automations",
      used: automationsCount,
      limit: currentPlan.automationsLimit,
    },
    {
      label: "Catalog items",
      used: catalogCount,
      limit: currentPlan.catalogItemsLimit,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Tabs defaultValue="billing">
        <TabsList>
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
        </TabsList>

        <TabsContent value="account">
          <UserProfile routing="hash" />
        </TabsContent>

        <TabsContent value="billing" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {currentPlan.name} plan
                <Badge variant={Subscription.status === "PAST_DUE" ? "destructive" : "secondary"}>
                  {Subscription.status}
                </Badge>
              </CardTitle>
              <CardDescription>
                {currentPlan.priceMonthlyUsd === 0 ? "Free forever" : `$${currentPlan.priceMonthlyUsd}/month`}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {usageRows.map((row) => (
                <div key={row.label}>
                  <Progress
                    value={row.limit === -1 ? 0 : Math.min((row.used / row.limit) * 100, 100)}
                  >
                    <div className="flex justify-between">
                      <ProgressLabel>{row.label}</ProgressLabel>
                      <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                        {row.used} / {row.limit === -1 ? "Unlimited" : row.limit}
                      </span>
                    </div>
                    <ProgressTrack>
                      <ProgressIndicator />
                    </ProgressTrack>
                  </Progress>
                </div>
              ))}

              <div className="flex gap-2 pt-2">
                {Subscription.plan !== "BUSINESS" && (
                  <UpgradeButton plan={Subscription.plan === "FREE" ? "CREATOR" : "BUSINESS"} />
                )}
                {Subscription.customerId && <ManageBillingButton />}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Object.values(PLANS).map((plan) => (
              <Card key={plan.id} className={plan.id === Subscription.plan ? "ring-2 ring-primary" : ""}>
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>
                    {plan.priceMonthlyUsd === 0 ? "Free" : `$${plan.priceMonthlyUsd}/mo`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="text-sm text-muted-foreground flex flex-col gap-1">
                    {plan.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Page;
