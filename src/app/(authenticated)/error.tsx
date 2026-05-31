"use client";

export default function AuthenticatedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="flex min-h-[60vh] items-center justify-center text-foreground">
      <div className="text-center max-w-md">
        <div className="text-6xl mb-4">⚠️</div>
        <h1 className="text-2xl font-bold text-destructive mb-2">Something went wrong</h1>
        <p className="text-muted-foreground mb-2 text-sm">
          {isDev ? error.message : "An unexpected error occurred."}
        </p>
        {error.digest && (
          <p className="text-muted-foreground/60 text-xs mb-4">Error ID: {error.digest}</p>
        )}
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="px-4 py-2 bg-primary hover:bg-primary/90 rounded-lg text-primary-foreground font-medium transition-colors"
          >
            Try again
          </button>
          <button
            onClick={() => window.location.href = "/dashboard"}
            className="px-4 py-2 bg-secondary hover:bg-secondary/80 rounded-lg text-secondary-foreground font-medium transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}