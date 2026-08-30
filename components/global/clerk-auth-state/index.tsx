import React from "react";
import Link from "next/link";
import {
    ClerkLoading,
    Show,
    SignInButton,
    UserButton
} from "@clerk/nextjs";
import { Button } from "@/components/ui/button";

type Props = {
    /** Show a "Dashboard" button next to the avatar when signed in (used on the landing page). */
    showDashboardLink?: boolean;
};

const ClerkAuthState = ({ showDashboardLink = false }: Props) => {
    return <div className="flex items-center gap-2">
        <ClerkLoading>
            Loading...
        </ClerkLoading>
        <Show when="signed-in">
            {showDashboardLink && (
                <Button size="sm" render={<Link href="/dashboard" />}>
                    Dashboard
                </Button>
            )}
            <UserButton/>
        </Show>
        <Show when="signed-out">
            <SignInButton forceRedirectUrl="/dashboard" signUpForceRedirectUrl="/dashboard" />
        </Show>
    </div>
}


export default ClerkAuthState;
