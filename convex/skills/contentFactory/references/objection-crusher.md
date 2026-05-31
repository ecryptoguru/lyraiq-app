# Objection Crusher — Reference

## The 5 Objection Categories

Every prospective customer has objections that fall into exactly 5 categories. Each objection must be addressed with a triple rebuttal: Logic, Proof, Emotion.

### 1. PRICE
- "It's too expensive"
- "I can't afford it right now"
- "The ROI isn't clear"

**Logic Rebuttal**: Cost of inaction calculation. Show total cost of NOT solving the problem.
**Proof Rebuttal**: ROI data, customer timesaved statistics, "customers save $X/year".
**Emotion Rebuttal**: Relief from wasting money on failed alternatives. Freedom from financial anxiety about the problem.

### 2. TIME
- "I don't have time to implement this"
- "It takes too long to see results"
- "I'm too busy right now"

**Logic Rebuttal**: Time savings calculation. "5 minutes/day vs 3 hours/week on the old way."
**Proof Rebuttal**: Customer time-to-value quotes. "Most customers see results in 48 hours."
**Emotion Rebuttal**: Freedom, time back, reclaiming hours. The feeling of progress without effort.

### 3. TRUST
- "How do I know this works?"
- "I've been burned before"
- "This sounds too good to be true"

**Logic Rebuttal**: Guarantee terms, trial period, no-risk entry. "Cancel anytime."
**Proof Rebuttal**: Social proof count (10,000+ users), specific testimonials, case studies with numbers.
**Emotion Rebuttal**: Safety of trying. "The only risk is staying where you are." Validation that skepticism is normal.

### 4. COMPLEXITY
- "This looks too complicated"
- "I'm not technical enough"
- "Will I need help to use this?"

**Logic Rebuttal**: Simplicity claim backed by facts. "3-step setup. Average time: 5 minutes."
**Proof Rebuttal**: Setup time testimonials. Screenshots of the simple UI. "Zero technical skills required."
**Emotion Rebuttal**: Confidence feeling. "You've handled harder things than this." The relief of simplicity.

### 5. PAST FAILURES
- "I've tried something like this before and it didn't work"
- "The last tool promised this too"
- "Nothing has worked for me"

**Logic Rebuttal**: Mechanism difference. "What you tried worked differently. Here's why ours is different."
**Proof Rebuttal**: Switch success stories. "Here's someone who tried 3 alternatives before finding us." Specific comparison.
**Emotion Rebuttal**: Hope renewal. "This time can be different because the mechanism is different." Acknowledging that past failure makes sense.

## Application in LyraIQ

When `objectionCrusher` runs, it:
1. Identifies which of the 5 categories each objection falls into
2. Generates a Logic + Proof + Emotion rebuttal triple for each
3. Outputs structured `ObjectionMapOutput` to `campaignArtifacts`
4. The objection map is consumed by contentFactory and paidGrowth pods

## Awareness Level Mapping

- **UNAWARE**: Objections don't apply — they don't know the solution exists
- **PROBLEM AWARE**: Focus on Price and Trust objections
- **SOLUTION AWARE**: Focus on Complexity and Past Failures
- **PRODUCT AWARE**: Focus on Price and Time (they're evaluating)
- **MOST AWARE**: Focus on Price only (they want to buy, just need the final push)