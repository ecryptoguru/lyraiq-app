export function buildPrompt(blocks: {
  role: string;
  process: string[];
  rules: string[];
  avoid: string[];
  outputDescription: string;
}): string {
  const sections: string[] = [];

  sections.push(`# ROLE\n${blocks.role}`);

  sections.push(
    `# PROCESS\n${blocks.process.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
  );

  sections.push(
    `# RULES\n${blocks.rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}`,
  );

  sections.push(
    `# AVOID\n${blocks.avoid.map((a, i) => `${i + 1}. ${a}`).join("\n")}`,
  );

  sections.push(`# OUTPUT\n${blocks.outputDescription}`);

  return sections.join("\n\n");
}

export function buildPromptFromParts(parts: {
  role: string;
  process: string[];
  rules: string[];
  avoid: string[];
  outputDescription: string;
}): string {
  return buildPrompt(parts);
}