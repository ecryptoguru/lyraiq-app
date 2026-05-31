import { query } from "../_generated/server";

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await ctx.auth.getUserIdentity();
    if (!userId) {
      return null;
    }
    return {
      id: userId.subject,
      email: userId.email,
      name: userId.name,
      pictureUrl: userId.pictureUrl,
    };
  },
});

export const getOrCreateWorkspace = query({
  args: {},
  handler: async (ctx) => {
    const userId = await ctx.auth.getUserIdentity();
    if (!userId) return null;

    const member = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_user", (q) => q.eq("userId", userId.subject))
      .first();

    if (!member) return null;

    const workspace = await ctx.db.get(member.workspaceId);
    return workspace;
  },
});