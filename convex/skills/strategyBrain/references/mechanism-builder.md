# Mechanism Builder — Reference

## What Is a Mechanism?

A mechanism is the "why this works" story. It's the differentiation engine that transforms generic features into compelling narratives. Without a named mechanism, your marketing sounds like everyone else's.

## The 3 Components

### 1. Failed Method
What people tried before and why it didn't work.
- "Traditional CRMs require 6 months of setup and a dedicated admin."
- "Manual keyword research gives you data, not strategy."
- "Writing blog posts without a content cluster is like building a house without a blueprint."

The Failed Method creates tension. The reader thinks "Yes, that's exactly what happened to me."

### 2. New Mechanism
What's different about your approach and why it works NOW.
- "Our auto-config engine maps your existing tools in 5 minutes, not 6 months."
- "Our search intent engine clusters keywords by buyer journey stage, not volume."
- "Our content cluster engine reverse-engineers Google's entity graph to build authority."

The New Mechanism resolves the tension created by the Failed Method.

### 3. Mechanism Name
A simple, memorable, ownable phrase that encapsulates the mechanism.
- "Auto-Config Engine"
- "Intent Clustering"
- "Entity Authority Mapping"

The name makes the mechanism shareable. People can say "they use Auto-Config Engine" instead of "they have a system where your existing tools are automatically configured."

## Naming Principles

1. **Short**: 2-4 words maximum
2. **Memorable**: Easy to say and recall
3. **Ownable**: Not a generic industry term
4. **Descriptive**: Hints at what it does
5. **Believable**: Not hyperbolic ("Magic" or "Revolutionary" are banned)

## Bad Mechanism Names
- "Better CRM" (generic, not ownable)
- "AI-Powered Platform" (everyone says this)
- "Revolutionary Technology" (vague, not believable)

## Good Mechanism Names
- "Intent Clustering" (specific, ownable, descriptive)
- "Entity Authority Mapping" (technical yet understandable)
- "Auto-Config Engine" (benefit-driven, simple)

## Mechanism Per Awareness Level

- **UNAWARE**: Don't introduce the mechanism yet — you're still building the problem
- **PROBLEM AWARE**: Hint at the possibility of a different approach without naming it
- **SOLUTION AWARE**: Name and explain the mechanism fully — this is where it matters most
- **PRODUCT AWARE**: Reinforce the mechanism with proof — "Here's how Intent Clustering works in practice"
- **MOST AWARE**: The mechanism is assumed — focus on the offer and urgency

## Application in LyraIQ

When `mechanismBuilder` runs, it:
1. Reads the Failed Methods from brand context (objections, differentiators)
2. Constructs the New Mechanism narrative
3. Generates 3-5 candidate names
4. Selects the best name based on: simplicity, memorability, ownability, descriptiveness
5. Outputs `MechanismOutput` to `campaignArtifacts`
6. The mechanism is consumed by contentFactory and paidGrowth pods