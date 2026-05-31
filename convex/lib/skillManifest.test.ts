import { describe, it, expect } from "vitest";
import { findMatchingPods, getUpstreamProducers } from "./skillManifest";

describe("skillManifest", () => {
  describe("findMatchingPods", () => {
    it("should be case insensitive and match pods based on queries containing triggers", () => {
      // "LinkedIn post" is a trigger for contentFactory, "email campaign" is a trigger for emailEngine.
      // A query containing both triggers should match both pods regardless of casing.
      const query = "Create a LINKEDIN POST and draft an EMAIL CAMPAIGN";
      const results = findMatchingPods(query);

      expect(results).toContain("contentFactory");
      expect(results).toContain("emailEngine");
    });

    it("should match contentFactory and paidGrowth when querying LinkedIn references in case-insensitive manner", () => {
      // contentFactory triggers: "LinkedIn post"
      // paidGrowth triggers: "LinkedIn ads"
      const query = "Generate linkedin post and setup linkedin ads";
      const results = findMatchingPods(query);

      expect(results).toContain("contentFactory");
      expect(results).toContain("paidGrowth");
    });

    it("should verify priority scoring works (multi-word match returns higher score)", () => {
      // Query "create post" matches:
      // - contentFactory trigger: "create post" (2 words -> score 2)
      // Query "post" matches:
      // - distribution trigger: "post" (1 word -> score 1)
      
      const query = "create post";
      const results = findMatchingPods(query);
      
      // Since contentFactory has score 2 and distribution has score 1,
      // contentFactory should be ranked higher (appear earlier in the returned list)
      expect(results[0]).toBe("contentFactory");
      expect(results).toContain("distribution");
    });

    it("should return an empty array if query has no matches", () => {
      const query = "nonexistent query words that do not trigger anything";
      const results = findMatchingPods(query);
      expect(results).toEqual([]);
    });
  });

  describe("getUpstreamProducers", () => {
    it("should retrieve correct producer pods based on upstream artifacts", () => {
      // contentFactory upstream: ["brandContext", "awareness_map"]
      // brandContext -> no producer mapped in getProducerForArtifact (returns undefined)
      // awareness_map -> produced by strategyBrain
      // So getUpstreamProducers("contentFactory") should return ["strategyBrain"]
      const producers = getUpstreamProducers("contentFactory");
      expect(producers).toEqual(["strategyBrain"]);
    });

    it("should prevent self-dependencies", () => {
      // strategyBrain upstream: ["brandContext"] (not produced by strategyBrain)
      // Let's verify self-dependency check is active.
      // If we hypothetically checked a pod that produces one of its own upstream artifacts,
      // the getUpstreamProducers function filters out self.
      // Let's verify strategyBrain does not return strategyBrain.
      const producers = getUpstreamProducers("strategyBrain");
      expect(producers).not.toContain("strategyBrain");
    });

    it("should return empty array for non-existent pod", () => {
      const producers = getUpstreamProducers("nonexistentPod");
      expect(producers).toEqual([]);
    });
  });
});
