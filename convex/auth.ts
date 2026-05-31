import { convexAuth } from "@convex-dev/auth/server";
import Google from "@auth/core/providers/google";

// ═══ BREVO EMAIL PROVIDER ═══
// Brevo (formerly Sendinblue) uses an HTTP API - compatible with Convex edge runtime.
// Unlike Nodemailer (which requires Node.js built-ins), this uses fetch() only.

function Brevo(config: { apiKey: string; from: string }) {
  return {
    id: "brevo",
    type: "email" as const,
    name: "Brevo",
    from: config.from,
    // LOW FIX: Reduce magic link expiry from 24h to 15 minutes (900 seconds)
    // for improved security against link interception/replay
    maxAge: 15 * 60,
    async sendVerificationRequest({
      identifier,
      url,
      provider,
    }: {
      identifier: string;
      url: string;
      provider: { from?: string };
    }) {
      const from = provider.from ?? config.from;
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": config.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { email: from, name: "LyraIQ" },
          to: [{ email: identifier }],
          subject: "Sign in to LyraIQ",
          htmlContent: `<p>Click <a href="${url}">here</a> to sign in to LyraIQ.</p>`,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Brevo email error (${res.status}): ${body}`);
      }
    },
    options: config,
  };
}

const googleClientId = process.env.GOOGLE_CLIENT_ID ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
const brevoApiKey = process.env.BREVO_API_KEY ?? "";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Google({ clientId: googleClientId, clientSecret: googleClientSecret }),
    Brevo({
      apiKey: brevoApiKey,
      from: process.env.BREVO_FROM_EMAIL ?? "noreply@lyraiq.com",
    }),
  ],
  callbacks: {
    async afterUserCreatedOrUpdated(ctx, { userId }) {
      // Create a workspace for the new user
      const existing = await ctx.db
        .query("workspaces")
        // @ts-expect-error by_owner index exists in schema.ts; regenerate types after push
        .withIndex("by_owner", (q) => q.eq("ownerId", userId))
        .first();

      if (!existing) {
        const slug = `workspace-${userId.slice(0, 8)}-${Date.now()}`;
        const workspaceId = await ctx.db.insert("workspaces", {
          ownerId: userId,
          name: "My Workspace",
          slug,
          autonomyLevel: "supervised",
          dailyBudgetUsd: 10,
          budgetUsedToday: 0,
          activeHoursStart: 8,
          activeHoursEnd: 22,
          timezone: "America/New_York",
          platforms: [],
          telegramChatId: undefined,
          plan: "free",
          createdAt: Date.now(),
        });

        // Also create owner membership record for data integrity
        await ctx.db.insert("workspaceMembers", {
          workspaceId,
          userId,
          role: "owner",
          invitedAt: Date.now(),
          acceptedAt: Date.now(),
        });
      }
    },
  },
});
