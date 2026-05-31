import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Id } from "../_generated/dataModel";

// Type for mock workflow step
interface MockStep {
  runQuery: ReturnType<typeof vi.fn>;
  runAction: ReturnType<typeof vi.fn>;
  runMutation: ReturnType<typeof vi.fn>;
}

// Workflow output shape for assertions
interface WorkflowOutput {
  avatarId?: string;
  offerId?: string;
  awarenessMapId?: string;
  mechanismId?: string;
  objectionMapId?: string;
  draftIds: string[];
  errors?: Array<{ step: string; message: string }>;
}

// Type for workflow result with handler
type WorkflowResult = { handler: (step: unknown, args: Record<string, unknown>) => Promise<WorkflowOutput> };

// Mock @convex-dev/workflow before importing the workflow handler
vi.mock("@convex-dev/workflow", () => ({
  WorkflowManager: class {
    define(config: Record<string, unknown>) {
      return config;
    }
  }
}));

// Mock api and components
vi.mock("../_generated/api", () => {
  return {
    api: {
      brandContext: {
        crud: {
          getContextForPrompt: "brandContext.crud.getContextForPrompt",
        },
      },
      agents: {
        strategyBrain: {
          generate: "agents.strategyBrain.generate",
        },
        contentFactory: {
          generate: "agents.contentFactory.generate",
        },
        complianceGuard: {
          generate: "agents.complianceGuard.generate",
        },
      },
      campaignArtifacts: {
        create: {
          getByType: "campaignArtifacts.create.getByType",
        },
      },
      content: {
        queries: {
          getDraftByBriefAndPlatform: "content.queries.getDraftByBriefAndPlatform",
        },
      },
      approval: {
        queries: {
          enqueue: "approval.queries.enqueue",
        },
      },
      memory: {
        queries: {
          logEpisode: "memory.queries.logEpisode",
        },
      },
      observability: {
        queries: {
          createTrace: "observability.queries.createTrace",
        },
      },
    },
    components: {
      workflow: {},
    },
  };
});

import { strategyToCreative } from "./strategyToCreative";

describe("strategyToCreative Workflow", () => {
  let mockStep: MockStep;
  const mockWorkspaceId = "workspace_123" as unknown as Id<"workspaces">;
  const mockBriefId = "brief_123" as unknown as Id<"briefs">;
  const mockPlatforms = ["linkedin", "x"];

  beforeEach(() => {
    vi.clearAllMocks();

    mockStep = {
      runQuery: vi.fn(),
      runAction: vi.fn(),
      runMutation: vi.fn(),
    };
  });

  it("should run successfully and create drafts for all platforms when strategy generates all artifacts", async () => {
    // 1. Brand context query succeeds
    mockStep.runQuery.mockImplementation(async (queryRef: string, args: Record<string, unknown>) => {
      if (queryRef === "brandContext.crud.getContextForPrompt") {
        return { productName: "Test Product" };
      }
      if (queryRef === "campaignArtifacts.create.getByType") {
        // Return a mock artifact for each of the 5 required types
        return { _id: `artifact_${args.artifactType}` };
      }
      if (queryRef === "content.queries.getDraftByBriefAndPlatform") {
        return { _id: `draft_${args.platform}`, content: `Content for ${args.platform}` };
      }
      return null;
    });

    mockStep.runAction.mockResolvedValue(undefined);
    mockStep.runMutation.mockResolvedValue(undefined);

    const result = await (strategyToCreative as unknown as WorkflowResult).handler(mockStep, {
      workspaceId: mockWorkspaceId,
      briefId: mockBriefId,
      platforms: mockPlatforms,
    });

    // Check actions called
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.strategyBrain.generate", expect.any(Object));
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.contentFactory.generate", expect.objectContaining({ prompt: expect.stringContaining("platform: linkedin") }));
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.contentFactory.generate", expect.objectContaining({ prompt: expect.stringContaining("platform: x") }));
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.complianceGuard.generate", expect.objectContaining({ prompt: expect.stringContaining("Platform: linkedin") }));
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.complianceGuard.generate", expect.objectContaining({ prompt: expect.stringContaining("Platform: x") }));

    // Check mutations called
    expect(mockStep.runMutation).toHaveBeenCalledWith("approval.queries.enqueue", expect.objectContaining({ platform: "linkedin", draftId: "draft_linkedin" }));
    expect(mockStep.runMutation).toHaveBeenCalledWith("approval.queries.enqueue", expect.objectContaining({ platform: "x", draftId: "draft_x" }));
    expect(mockStep.runMutation).toHaveBeenCalledWith("memory.queries.logEpisode", expect.objectContaining({ eventType: "workflow_complete" }));
    expect(mockStep.runMutation).toHaveBeenCalledWith("observability.queries.createTrace", expect.any(Object));

    // Verify final returned object
    expect(result).toEqual({
      avatarId: "artifact_avatar",
      offerId: "artifact_offer",
      awarenessMapId: "artifact_awareness_map",
      mechanismId: "artifact_mechanism",
      objectionMapId: "artifact_objection_map",
      draftIds: ["draft_linkedin", "draft_x"],
      errors: undefined,
    });
  });

  it("should fail-closed if strategy brain action fails", async () => {
    // Brand context query succeeds
    mockStep.runQuery.mockImplementation(async (queryRef: string) => {
      if (queryRef === "brandContext.crud.getContextForPrompt") {
        return { productName: "Test Product" };
      }
      return null;
    });

    // strategyBrain fails
    mockStep.runAction.mockImplementation(async (actionRef: string) => {
      if (actionRef === "agents.strategyBrain.generate") {
        throw new Error("Strategy Brain failed generation");
      }
      return undefined;
    });

    const result = await (strategyToCreative as unknown as WorkflowResult).handler(mockStep, {
      workspaceId: mockWorkspaceId,
      briefId: mockBriefId,
      platforms: mockPlatforms,
    });

    // Halts immediately: no other actions or mutations called except strategyBrain
    expect(mockStep.runAction).toHaveBeenCalledTimes(1);
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.strategyBrain.generate", expect.any(Object));
    expect(mockStep.runMutation).not.toHaveBeenCalled();

    // Verify returned object indicates failure and lists error
    expect(result).toEqual({
      avatarId: undefined,
      offerId: undefined,
      awarenessMapId: undefined,
      mechanismId: undefined,
      objectionMapId: undefined,
      draftIds: [],
      errors: [
        { step: "run_strategy_brain", message: "Strategy Brain failed generation" }
      ],
    });
  });

  it("should halt at the artifact gate if some strategy artifacts are missing", async () => {
    // Brand context query succeeds
    mockStep.runQuery.mockImplementation(async (queryRef: string, args: Record<string, unknown>) => {
      if (queryRef === "brandContext.crud.getContextForPrompt") {
        return { productName: "Test Product" };
      }
      if (queryRef === "campaignArtifacts.create.getByType") {
        // Mock that avatar and offer exist, but others are missing (return null)
        if (args.artifactType === "avatar" || args.artifactType === "offer") {
          return { _id: `artifact_${args.artifactType}` };
        }
        return null;
      }
      return null;
    });

    mockStep.runAction.mockResolvedValue(undefined);
    mockStep.runMutation.mockResolvedValue(undefined);

    const result = await (strategyToCreative as unknown as WorkflowResult).handler(mockStep, {
      workspaceId: mockWorkspaceId,
      briefId: mockBriefId,
      platforms: mockPlatforms,
    });

    // strategyBrain is run
    expect(mockStep.runAction).toHaveBeenCalledWith("agents.strategyBrain.generate", expect.any(Object));
    // contentFactory should NOT be run for any platform
    expect(mockStep.runAction).not.toHaveBeenCalledWith("agents.contentFactory.generate", expect.any(Object));

    // Verify returned object shows partial artifacts and error
    expect(result.avatarId).toBe("artifact_avatar");
    expect(result.offerId).toBe("artifact_offer");
    expect(result.awarenessMapId).toBeUndefined();
    expect(result.mechanismId).toBeUndefined();
    expect(result.objectionMapId).toBeUndefined();
    expect(result.draftIds).toEqual([]);
    expect(result.errors).toContainEqual(
      expect.objectContaining({ step: "artifact_gate" })
    );
  });
});
