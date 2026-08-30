import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";

const withSubscription = { include: { Subscription: true } } satisfies Prisma.UserDefaultArgs;
export type UserWithSubscription = Prisma.UserGetPayload<typeof withSubscription>;

async function ensureSubscription(user: UserWithSubscription): Promise<UserWithSubscription> {
  if (user.Subscription) return user;
  const Subscription = await db.subscription.create({ data: { userId: user.id } });
  return { ...user, Subscription };
}

export async function getCurrentUser(): Promise<UserWithSubscription | null> {
  const { userId: clerkId } = await auth();
  if (!clerkId) return null;

  const existing = await db.user.findUnique({ where: { clerkId }, ...withSubscription });
  if (existing) return ensureSubscription(existing);

  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const email = clerkUser.primaryEmailAddress?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;
  if (!email) return null;

  // A row for this email can already exist under a different clerkId — e.g.
  // after moving off Clerk's keyless dev mode, or switching Clerk apps, while
  // the account's email stays the same. Re-point it instead of colliding
  // with the unique email constraint.
  const byEmail = await db.user.findUnique({ where: { email }, ...withSubscription });
  if (byEmail) {
    const reattached = await db.user.update({
      where: { id: byEmail.id },
      data: { clerkId, firstname: clerkUser.firstName, lastname: clerkUser.lastName },
      ...withSubscription,
    });
    return ensureSubscription(reattached);
  }

  return db.user.create({
    data: {
      clerkId,
      email,
      firstname: clerkUser.firstName,
      lastname: clerkUser.lastName,
      Subscription: { create: {} },
    },
    ...withSubscription,
  });
}
