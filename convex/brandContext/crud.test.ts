import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Id, Doc } from "../_generated/dataModel";

// Type for mock-wrapped Convex functions that expose _handler
type MockConvexFn = { _handler: (...args: unknown[]) => unknown };

// Mock Convex server functions before importing crud
vi.mock("../_generated/server", () => {
  const wrap = (x: { handler: (...args: unknown[]) => unknown }) => {
    return { ...x, _handler: x.handler };
  };
  return {
    query: wrap,
    mutation: wrap,
  };
});

import { get, create, updateSection } from "./crud";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";

// Mock the auth module functions
vi.mock("../lib/auth", () => ({
  authorizeWorkspace: vi.fn(),
  authorizeWorkspaceView: vi.fn(),
}));

// Validation helper mimicking schema.ts constraints for unit testing mock database updates
const validateBrandContextField = (section: string, value: unknown) => {
  // String validation
  const stringFields = ["productName", "productOneLiner", "positioningStatement", "brandVoice", "language"];
  if (stringFields.includes(section)) {
    if (typeof value !== "string") {
      throw new Error(`Field ${section} must be a string`);
    }
  }

  // Array of strings validation
  const arrayOfStringsFields = ["valueProps", "differentiators", "voiceDoNots", "activeChannels", "activePromoCodes", "productDocsLinks", "customerLanguage"];
  if (arrayOfStringsFields.includes(section)) {
    if (!Array.isArray(value) || value.some(x => typeof x !== "string")) {
      throw new Error(`Field ${section} must be an array of strings`);
    }
  }

  // primaryICP validation
  if (section === "primaryICP") {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new Error("primaryICP must be an object");
    }
    const allowedKeys = ["title", "industry", "companySize", "painPoints", "goals", "demographics", "psychographics"];
    for (const key of Object.keys(value)) {
      if (!allowedKeys.includes(key)) {
        throw new Error(`Invalid key in primaryICP: ${key}`);
      }
      const val = (value as Record<string, unknown>)[key];
      if (key === "painPoints" || key === "goals") {
        if (val !== undefined && (!Array.isArray(val) || val.some(x => typeof x !== "string"))) {
          throw new Error(`${key} in primaryICP must be an array of strings`);
        }
      } else {
        if (val !== undefined && typeof val !== "string") {
          throw new Error(`${key} in primaryICP must be a string`);
        }
      }
    }
  }

  // complianceRules validation
  if (section === "complianceRules") {
    if (!Array.isArray(value)) {
      throw new Error("complianceRules must be an array");
    }
    for (const rule of value) {
      if (typeof rule !== "object" || rule === null || Array.isArray(rule)) {
        throw new Error("Each compliance rule must be an object");
      }
      if (typeof rule.type !== "string" || typeof rule.description !== "string") {
        throw new Error("Compliance rule must have string type and description");
      }
      if (rule.severity !== undefined && typeof rule.severity !== "string") {
        throw new Error("Compliance rule severity must be a string");
      }
      if (rule.pattern !== undefined && typeof rule.pattern !== "string") {
        throw new Error("Compliance rule pattern must be a string");
      }
    }
  }
};

describe("brandContext CRUD Operations", () => {
  let mockDb: {
    get: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    patch: ReturnType<typeof vi.fn>;
    query: ReturnType<typeof vi.fn>;
  };
  let mockCtx: {
    db: typeof mockDb;
    auth: { getUserIdentity: ReturnType<typeof vi.fn> };
  };
  const mockWorkspaceId = "workspace_123" as unknown as Id<"workspaces">;
  const mockBrandContextId = "brandContext_123" as unknown as Id<"brandContext">;

  const mockBrandContext = {
    _id: mockBrandContextId,
    workspaceId: mockWorkspaceId,
    productName: "Acme Platform",
    productOneLiner: "The best Acme",
    primaryICP: {
      title: "CTO",
      industry: "SaaS",
    },
    positioningStatement: "Acme is the leading SaaS",
    valueProps: ["Speed", "Reliability"],
    differentiators: ["Advanced AI"],
    brandVoice: "Friendly",
    voiceDoNots: ["Don't use jargon"],
    complianceRules: [
      {
        type: "tone_restriction",
        description: "No aggressive sales pitches",
        severity: "warning",
      }
    ],
    activeChannels: ["linkedin", "x"],
    pricingTiers: [],
    activePromoCodes: [],
    language: "en",
    updatedAt: 1622323200000,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockDb = {
      get: vi.fn((id) => {
        if (id === mockBrandContextId) {
          return Promise.resolve(mockBrandContext);
        }
        return Promise.resolve(null);
      }),
      insert: vi.fn(() => Promise.resolve(mockBrandContextId)),
      patch: vi.fn((id, updates) => {
        // Run validations representing database constraint checking
        for (const [key, val] of Object.entries(updates)) {
          if (key === "updatedAt") continue;
          validateBrandContextField(key, val);
        }
        return Promise.resolve();
      }),
      query: vi.fn(() => ({
        withIndex: vi.fn(() => ({
          first: vi.fn(() => Promise.resolve(mockBrandContext)),
        })),
      })),
    };

    mockCtx = {
      db: mockDb,
      auth: {
        getUserIdentity: vi.fn(),
      },
    };

    // Default auth to resolve successfully
    vi.mocked(authorizeWorkspace).mockResolvedValue({
      userId: "user_123",
      workspace: { ownerId: "user_123", name: "My Workspace" } as unknown as Doc<"workspaces">,
      role: "owner",
    });

    vi.mocked(authorizeWorkspaceView).mockResolvedValue({
      userId: "user_123",
      workspace: { ownerId: "user_123", name: "My Workspace" } as unknown as Doc<"workspaces">,
      role: "owner",
    });
  });

  describe("get", () => {
    it("should authorize the workspace view and return the brand context", async () => {
      const result = await (get as unknown as MockConvexFn)._handler(mockCtx, { workspaceId: mockWorkspaceId });

      expect(authorizeWorkspaceView).toHaveBeenCalledWith(mockCtx, mockWorkspaceId);
      expect(mockDb.query).toHaveBeenCalledWith("brandContext");
      expect(result).toEqual(mockBrandContext);
    });

    it("should throw if workspace view authorization fails", async () => {
      vi.mocked(authorizeWorkspaceView).mockRejectedValue(new Error("Access denied"));

      await expect(
        (get as unknown as MockConvexFn)._handler(mockCtx, { workspaceId: mockWorkspaceId })
      ).rejects.toThrow("Access denied");
    });
  });

  describe("create", () => {
    const createArgs = {
      workspaceId: mockWorkspaceId,
      productName: "New Product",
      productOneLiner: "Amazing tool",
      primaryICP: {
        title: "VP of Product",
      },
      valueProps: ["Fast"],
    };

    it("should authorize the workspace and insert brand context with correct defaults", async () => {
      const result = await (create as unknown as MockConvexFn)._handler(mockCtx, createArgs);

      expect(authorizeWorkspace).toHaveBeenCalledWith(mockCtx, mockWorkspaceId);
      expect(mockDb.insert).toHaveBeenCalledWith("brandContext", expect.objectContaining({
        workspaceId: mockWorkspaceId,
        productName: "New Product",
        productOneLiner: "Amazing tool",
        primaryICP: { title: "VP of Product" },
        positioningStatement: "",
        valueProps: ["Fast"],
        differentiators: [],
        brandVoice: "",
        voiceDoNots: [],
        complianceRules: [],
        activeChannels: [],
        pricingTiers: [],
        activePromoCodes: [],
        language: "en",
      }));
      expect(result).toBe(mockBrandContextId);
    });

    it("should throw if workspace authorization fails during creation", async () => {
      vi.mocked(authorizeWorkspace).mockRejectedValue(new Error("Unauthorized workspace access"));

      await expect(
        (create as unknown as MockConvexFn)._handler(mockCtx, createArgs)
      ).rejects.toThrow("Unauthorized workspace access");
    });
  });

  describe("updateSection", () => {
    it("should throw on unauthorized workspace access", async () => {
      vi.mocked(authorizeWorkspace).mockRejectedValue(new Error("Unauthorized workspace access"));

      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "productName",
          value: "Acme v2",
        })
      ).rejects.toThrow("Unauthorized workspace access");
    });

    it("should throw if the brandContext does not belong to the workspace", async () => {
      const mismatchedBrandContext = {
        ...mockBrandContext,
        workspaceId: "other_workspace_id" as unknown as Id<"workspaces">,
      };
      mockDb.get.mockResolvedValue(mismatchedBrandContext);

      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "productName",
          value: "Acme v2",
        })
      ).rejects.toThrow("Brand context does not belong to this workspace");
    });

    it("should successfully patch valid string fields", async () => {
      await (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
        workspaceId: mockWorkspaceId,
        brandContextId: mockBrandContextId,
        section: "productName",
        value: "Acme v2",
      });

      expect(mockDb.patch).toHaveBeenCalledWith(mockBrandContextId, expect.objectContaining({
        productName: "Acme v2",
      }));
    });

    it("should throw if string validations (e.g. productName, language) fail if value is not a string", async () => {
      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "productName",
          value: 12345, // invalid productName (number)
        })
      ).rejects.toThrow("Section productName must be a valid string");

      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "language",
          value: { code: "fr" }, // invalid language (object)
        })
      ).rejects.toThrow("Section language must be a valid string");
    });

    it("should throw if array-of-strings validations (e.g. valueProps, differentiators) fail if not array or if elements are not strings", async () => {
      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "valueProps",
          value: "123", // valid JSON but parses to number 123, which is not an array
        })
      ).rejects.toThrow("Section valueProps must be an array of strings");

      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "differentiators",
          value: "[1, 2, 3]", // valid JSON but parses to array of numbers
        })
      ).rejects.toThrow("Section differentiators must be an array of strings");
    });

    it("should throw if objects and complex lists validations (e.g. primaryICP, complianceRules) do not match schema.ts", async () => {
      // primaryICP expects an object with specific optional fields
      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "primaryICP",
          value: "123", // valid JSON but parses to number, which is not an object
        })
      ).rejects.toThrow("primaryICP must be an object");

      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "primaryICP",
          value: { title: 456 }, // title must be string
        })
      ).rejects.toThrow("primaryICP.title must be a string");

      // complianceRules expects an array of rule objects containing type and description
      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "complianceRules",
          value: "{}", // valid JSON but parses to object, not array
        })
      ).rejects.toThrow("complianceRules must be an array");

      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "complianceRules",
          value: [
            { type: "prohibited_claim" } // missing description
          ],
        })
      ).rejects.toThrow("complianceRule.description must be a string");
    });

    it("should verify dynamic JSON parsing for section value when passed as a string", async () => {
      // Test primaryICP passed as a JSON string
      await (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
        workspaceId: mockWorkspaceId,
        brandContextId: mockBrandContextId,
        section: "primaryICP",
        value: JSON.stringify({ title: "VP Finance", industry: "Fintech" }),
      });

      expect(mockDb.patch).toHaveBeenCalledWith(mockBrandContextId, expect.objectContaining({
        primaryICP: { title: "VP Finance", industry: "Fintech" },
      }));

      // Test complianceRules passed as a JSON string
      const complianceJson = JSON.stringify([
        { type: "tone_restriction", description: "Professional only", severity: "error" }
      ]);
      await (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
        workspaceId: mockWorkspaceId,
        brandContextId: mockBrandContextId,
        section: "complianceRules",
        value: complianceJson,
      });

      expect(mockDb.patch).toHaveBeenCalledWith(mockBrandContextId, expect.objectContaining({
        complianceRules: [
          { type: "tone_restriction", description: "Professional only", severity: "error" }
        ],
      }));
    });

    it("should throw if dynamic JSON parsing fails for invalid JSON string", async () => {
      await expect(
        (updateSection as unknown as MockConvexFn)._handler(mockCtx, {
          workspaceId: mockWorkspaceId,
          brandContextId: mockBrandContextId,
          section: "primaryICP",
          value: "{ invalid json string",
        })
      ).rejects.toThrow(/Invalid JSON format for section primaryICP/);
    });
  });
});
