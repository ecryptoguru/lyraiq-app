"use client";

export default function AuthError({
  error: _error, // eslint-disable-line @typescript-eslint/no-unused-vars
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-destructive mb-4">Authentication Error</h1>
        <p className="text-muted-foreground mb-6 max-w-md">
          Something went wrong with authentication. Please try signing in again.
        </p>
        <button
          onClick={reset}
          className="px-4 py-2 bg-primary hover:bg-primary/90 rounded-lg text-primary-foreground font-medium transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  );
}