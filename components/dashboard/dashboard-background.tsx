export function DashboardBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-grid opacity-70" />
      <div className="blob -top-32 -left-24 size-96 bg-primary/15" />
      <div className="blob top-1/3 -right-40 size-[30rem] bg-accent/10" />
      <div className="blob bottom-0 left-1/3 size-80 bg-pop/10" />
    </div>
  );
}
