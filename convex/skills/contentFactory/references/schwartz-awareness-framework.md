# Schwartz Awareness Framework — Reference

## Overview

Eugene Schwartz's 5 awareness levels determine what you can say, how you can say it, and what CTA strength is appropriate. Matching messaging to awareness is the #1 factor in marketing effectiveness.

## The 5 Levels

### 1. UNAWARE
- **State**: Customer doesn't know they have a problem
- **What you CAN say**: Educational content, "Did you know..." hooks
- **What you MUST NOT say**: Product features, pricing, offers, CTAs
- **Messaging rule**: Educate first. Build the problem. Create awareness.
- **Hook type**: Curiosity, Identity
- **CTA strength**: Weak ("Learn more", "Discover")
- **Content format**: Blog posts, social education, video explainers

### 2. PROBLEM AWARE
- **State**: Customer knows they have a problem but doesn't know solutions exist
- **What you CAN say**: Problem agitation, pain amplification, "Tired of..."
- **What you MUST NOT say**: Product specifics, pricing, "buy now"
- **Messaging rule**: Agitate the pain. Show understanding. Don't sell yet.
- **Hook type**: Pain, Agitation
- **CTA strength**: Medium ("See how others solve this", "Find out why")
- **Content format**: Problem-focused articles, comparison guides, social pain posts

### 3. SOLUTION AWARE
- **State**: Customer knows solutions exist but doesn't know about yours
- **What you CAN say**: Comparison, "Unlike X, we...", mechanism, differentiation
- **What you MUST NOT say**: Hard sell, "buy now" without proof
- **Messaging rule**: Compare and differentiate. Show your mechanism. Prove it's different.
- **Hook type**: Comparison, Mechanism, Specificity
- **CTA strength**: Medium-Strong ("Try it free", "See the difference")
- **Content format**: Comparison pages, feature breakdowns, case studies, demo videos

### 4. PRODUCT AWARE
- **State**: Customer knows about your product but isn't convinced
- **What you CAN say**: Social proof, specific features, risk reversal, offers
- **What you MUST NOT say**: Over-explaining basics, re-educating
- **Messaging rule**: Lead with the offer. Show proof. Remove remaining objections.
- **Hook type**: Proof, Urgency, Offer
- **CTA strength**: Strong ("Start free trial", "Get started today")
- **Content format**: Landing pages, testimonials, limited-time offers, feature deep-dives

### 5. MOST AWARE
- **State**: Customer knows your product and is ready to buy
- **What you CAN say**: Direct offer, urgency, scarcity, close
- **What you MUST NOT say**: Education, problem-agitation (they know)
- **Messaging rule**: Close. Make it easy. Remove all friction.
- **Hook type**: Urgency, Direct offer, Scarcity
- **CTA strength**: Very Strong ("Buy now — 50% off", "Claim your spot")
- **Content format**: Checkout pages, flash sales, retargeting ads, abandoned cart emails

## Wrong Stage = Dead Content

- Selling to UNAWARE = Wasted money. They don't care yet.
- Educating MOST AWARE = Insulting. They want to buy, not learn.
- The awareness level determines EVERYTHING: hook, body, CTA, platform, format.

## Application in LyraIQ

Every content draft MUST include `awareness_level` in its metadata. The CMO enforces that contentFactory never produces content without an awareness classification. The complianceGuard checks that messaging matches the declared awareness level.

## Cross-Reference

- See `objection-crusher.md` for how objections map to awareness levels
- See `mechanism-builder.md` for how the mechanism changes per awareness level
- See `headline-matrix.md` for headline types that work at each level