"use client";

export default function RootError({
  error: _error, // eslint-disable-line @typescript-eslint/no-unused-vars
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center max-w-md">
        <h1 className="text-4xl font-bold text-destructive mb-4">Application Error</h1>
        <p className="text-muted-foreground mb-6">
          A critical error occurred. Please refresh the page.
        </p>
        <button
          onClick={reset}
          className="px-4 py-2 bg-primary hover:bg-primary/90 rounded-lg text-primary-foreground font-medium transition-colors"
        >
          Refresh
        </button>
      </div>
    </div>
  );
}