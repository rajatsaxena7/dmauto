import { Spinner } from '@/components/ui/spinner';

const Loading = () => {
    return (
        <div className="flex min-h-[60vh] items-center justify-center">
            <div className="glass flex items-center gap-3 rounded-xl border px-4 py-3 text-sm text-muted-foreground">
                <Spinner className="size-4 text-primary" />
                Loading dashboard…
            </div>
        </div>
    );
}

export default Loading;
