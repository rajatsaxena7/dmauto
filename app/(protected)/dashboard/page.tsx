import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/user';

const Page = async () => {
    const user = await getCurrentUser();
    if (!user) redirect('/sign-in');
    redirect(`/dashboard/${user.clerkId}`);
}

export default Page;