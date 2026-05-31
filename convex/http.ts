import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { internal } from "./_generated/api";

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const http = httpRouter();

auth.addHttpRoutes(http);

// Google Calendar OAuth callback
http.route({
  path: "/api/auth/callback/google-calendar",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state"); // OAuth state nonce (NOT workspaceId)
    const error = url.searchParams.get("error");

    if (error) {
      return new Response(
        `<html><body><script>window.close();</script><p>Authorization failed: ${escapeHtml(error)}</p></body></html>`,
        { status: 400, headers: { "Content-Type": "text/html" } },
      );
    }

    if (!code || !state) {
      return new Response(
        `<html><body><script>window.close();</script><p>Missing code or state parameter.</p></body></html>`,
        { status: 400, headers: { "Content-Type": "text/html" } },
      );
    }

    // SECURITY FIX: Pass state nonce to internal action for validation
    // The action validates the state, extracts workspaceId, and exchanges the code
    const result = await ctx.runAction(internal.calendar.actions.exchangeAuthCode, {
      state,
      code,
    });

    // Result is { success: true } — the action already saved the tokens

    // Return a page that closes the popup
    return new Response(
      `<html><body><script>window.close();</script><p>Google Calendar connected! You can close this window.</p></body></html>`,
      {
        status: 200,
        headers: {
          "Content-Type": "text/html",
          "Content-Security-Policy": "script-src 'none';",
        },
      },
    );
  }),
});

export default http;