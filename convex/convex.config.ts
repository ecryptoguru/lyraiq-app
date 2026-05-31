import { defineApp } from "convex/server";
import { v } from "convex/values";
import agentComponent from "@convex-dev/agent/convex.config";
import workflowComponent from "@convex-dev/workflow/convex.config";

const app = defineApp({
  env: {
    AZURE_OPENAI_API_KEY: v.string(),
    AZURE_OPENAI_ENDPOINT: v.string(),
    AZURE_OPENAI_DEPLOYMENT_GPT54: v.string(),
    AZURE_OPENAI_DEPLOYMENT_GPT54_MINI: v.string(),
    AZURE_OPENAI_DEPLOYMENT_GPT54_NANO: v.string(),
    AZURE_OPENAI_DEPLOYMENT_GPT_IMAGE_2: v.string(),
    TOKEN_ENCRYPTION_KEY: v.string(),
  },
});

app.use(agentComponent);
app.use(workflowComponent);

export default app;