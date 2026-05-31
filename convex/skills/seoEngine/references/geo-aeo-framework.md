# GEO/AEO Reference — AI Search Optimization

## Why GEO Matters in 2025-2026

AI search engines (ChatGPT, Perplexity, Google AI Overviews) now answer user queries directly, citing sources. If your content isn't optimized for AI extraction, you're invisible to the fastest-growing discovery channel.

## AI Crawler Categories

| Category | Purpose | Examples | Recommendation |
|----------|---------|---------|---------------|
| **Training Crawlers** | Build training data | GPTBot (OpenAI), CCBot (Common Crawl) | Selective allow. Block low-value pages. Allow high-value content. |
| **Index Crawlers** | Index and serve in results | PerplexityBot, BingBot | Full allow. These bring traffic. |
| **Real-time Crawlers** | Fetch live content for answers | Google-Extended, Applebot-Extended | Full allow with rate limits. |

## Content Formatting for AI Extraction

### TL;DR Pattern
```
## TL;DR
[1-2 sentence answer to the core question]

## Key Points
- Point 1
- Point 2
- Point 3
```

### QAE (Question-Answer-Evidence) Pattern
```
## [Question as H2]
[Direct answer in 1-2 sentences]

**Evidence**: [Data point, study, or source]

[Detailed explanation with specifics]
```

### Answer-First Structure
- First sentence of any section = direct answer
- Supporting details come after
- Use specific numbers, not "significant" or "various"
- Include comparison tables (AI models parse these well)

## llms.txt and pricing.md

### llms.txt (at /llms.txt)
Machine-readable summary of your product for AI agents:
```
# [Product Name]

> [One-line description]

## What is [Product]?
[2-3 sentences explaining what it does, for whom, and why it's different]

## Key Features
- Feature 1: [description]
- Feature 2: [description]
- Feature 3: [description]

## Pricing
See /pricing.md for detailed pricing information.

## Documentation
- /docs/getting-started
- /docs/api-reference
- /docs/examples

## Contact
- Email: support@example.com
- Twitter: @example
```

### pricing.md (at /pricing.md)
Machine-readable pricing for AI agents:
```
# [Product] Pricing

## Free Tier
- Feature 1
- Feature 2 (limited)
- X requests/month

## Pro — $X/month
- Feature 1 (unlimited)
- Feature 2
- Feature 3
- Priority support

## Enterprise — Custom
- All Pro features
- SSO/SAML
- Dedicated support
- Custom integrations
- SLA guarantees

## Notes
- Annual billing: 20% discount
- Startups: 50% off first year
- Non-profits: Contact us
```

## Platform-Specific Strategies

### ChatGPT / GPT-4 Citation
- Use structured summaries at the top of pages
- Include citations with links
- Use "According to [source]" phrasing
- Maintain authoritative author bios with E-E-A-T signals

### Perplexity Citation
- Use QAE format for all informational pages
- Include multiple authoritative sources
- Use specific data points and statistics
- Maintain a clear site hierarchy

### Google AI Overviews
- Ensure strong entity clarity (consistent naming, structured data)
- Implement comprehensive schema.org markup (Organization, Product, FAQ, HowTo)
- Build E-E-A-T signals (author bios, citations, expert quotes)
- Use answer-first paragraph structure