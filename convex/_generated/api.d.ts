/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agents_analytics from "../agents/analytics.js";
import type * as agents_cmo from "../agents/cmo.js";
import type * as agents_complianceGuard from "../agents/complianceGuard.js";
import type * as agents_contentFactory from "../agents/contentFactory.js";
import type * as agents_croLab from "../agents/croLab.js";
import type * as agents_distribution from "../agents/distribution.js";
import type * as agents_emailEngine from "../agents/emailEngine.js";
import type * as agents_engagementHub from "../agents/engagementHub.js";
import type * as agents_growthRetention from "../agents/growthRetention.js";
import type * as agents_imageStudio from "../agents/imageStudio.js";
import type * as agents_paidGrowth from "../agents/paidGrowth.js";
import type * as agents_salesMachine from "../agents/salesMachine.js";
import type * as agents_seoEngine from "../agents/seoEngine.js";
import type * as agents_strategyBrain from "../agents/strategyBrain.js";
import type * as agents_tools_analytics from "../agents/tools/analytics.js";
import type * as agents_tools_cmo from "../agents/tools/cmo.js";
import type * as agents_tools_complianceGuard from "../agents/tools/complianceGuard.js";
import type * as agents_tools_contentFactory from "../agents/tools/contentFactory.js";
import type * as agents_tools_croLab from "../agents/tools/croLab.js";
import type * as agents_tools_distribution from "../agents/tools/distribution.js";
import type * as agents_tools_emailEngine from "../agents/tools/emailEngine.js";
import type * as agents_tools_engagementHub from "../agents/tools/engagementHub.js";
import type * as agents_tools_growthRetention from "../agents/tools/growthRetention.js";
import type * as agents_tools_imageStudio from "../agents/tools/imageStudio.js";
import type * as agents_tools_paidGrowth from "../agents/tools/paidGrowth.js";
import type * as agents_tools_salesMachine from "../agents/tools/salesMachine.js";
import type * as agents_tools_seoEngine from "../agents/tools/seoEngine.js";
import type * as agents_tools_shared from "../agents/tools/shared.js";
import type * as agents_tools_strategyBrain from "../agents/tools/strategyBrain.js";
import type * as agents_tools_types from "../agents/tools/types.js";
import type * as approval_queries from "../approval/queries.js";
import type * as auth from "../auth.js";
import type * as autonomy_queries from "../autonomy/queries.js";
import type * as brandContext_crud from "../brandContext/crud.js";
import type * as calendar_actions from "../calendar/actions.js";
import type * as calendar_queries from "../calendar/queries.js";
import type * as campaignArtifacts_create from "../campaignArtifacts/create.js";
import type * as chat_actions from "../chat/actions.js";
import type * as compliance_queries from "../compliance/queries.js";
import type * as content_queries from "../content/queries.js";
import type * as crons from "../crons.js";
import type * as cronsHandlers from "../cronsHandlers.js";
import type * as distribution_queries from "../distribution/queries.js";
import type * as http from "../http.js";
import type * as humanization_engine from "../humanization/engine.js";
import type * as humanization_queries from "../humanization/queries.js";
import type * as humanization_types from "../humanization/types.js";
import type * as imageGen_actions from "../imageGen/actions.js";
import type * as knowledgebase_actions from "../knowledgebase/actions.js";
import type * as knowledgebase_processDocument from "../knowledgebase/processDocument.js";
import type * as knowledgebase_queries from "../knowledgebase/queries.js";
import type * as lib_agentRunner from "../lib/agentRunner.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_avoidLists from "../lib/avoidLists.js";
import type * as lib_budgetGate from "../lib/budgetGate.js";
import type * as lib_caching from "../lib/caching.js";
import type * as lib_contextAssembly_assembleContext from "../lib/contextAssembly/assembleContext.js";
import type * as lib_contextAssembly_assemblePrompt from "../lib/contextAssembly/assemblePrompt.js";
import type * as lib_crypto from "../lib/crypto.js";
import type * as lib_dependencyGraph from "../lib/dependencyGraph.js";
import type * as lib_embedding from "../lib/embedding.js";
import type * as lib_inputSanitization from "../lib/inputSanitization.js";
import type * as lib_inputValidation from "../lib/inputValidation.js";
import type * as lib_models from "../lib/models.js";
import type * as lib_outputContracts from "../lib/outputContracts.js";
import type * as lib_outputValidation from "../lib/outputValidation.js";
import type * as lib_piiScrubbing from "../lib/piiScrubbing.js";
import type * as lib_prompts_buildPrompt from "../lib/prompts/buildPrompt.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_scheduling from "../lib/scheduling.js";
import type * as lib_skillManifest from "../lib/skillManifest.js";
import type * as memory_embeddings from "../memory/embeddings.js";
import type * as memory_helpers from "../memory/helpers.js";
import type * as memory_queries from "../memory/queries.js";
import type * as observability_queries from "../observability/queries.js";
import type * as plugins_mock_base from "../plugins/mock/base.js";
import type * as plugins_mock_index from "../plugins/mock/index.js";
import type * as plugins_mock_instagram from "../plugins/mock/instagram.js";
import type * as plugins_mock_linkedin from "../plugins/mock/linkedin.js";
import type * as plugins_mock_medium from "../plugins/mock/medium.js";
import type * as plugins_mock_productHunt from "../plugins/mock/productHunt.js";
import type * as plugins_mock_quora from "../plugins/mock/quora.js";
import type * as plugins_mock_reddit from "../plugins/mock/reddit.js";
import type * as plugins_mock_substack from "../plugins/mock/substack.js";
import type * as plugins_mock_tiktok from "../plugins/mock/tiktok.js";
import type * as plugins_mock_x from "../plugins/mock/x.js";
import type * as plugins_mock_youtube from "../plugins/mock/youtube.js";
import type * as plugins_real_telegram from "../plugins/real/telegram.js";
import type * as plugins_registry from "../plugins/registry.js";
import type * as plugins_types from "../plugins/types.js";
import type * as quality_selfCheckCriteria from "../quality/selfCheckCriteria.js";
import type * as quality_stack from "../quality/stack.js";
import type * as rateLimit_queries from "../rateLimit/queries.js";
import type * as telegram_approvalKeyboard from "../telegram/approvalKeyboard.js";
import type * as telegram_keyboards from "../telegram/keyboards.js";
import type * as telegram_notify from "../telegram/notify.js";
import type * as telegram_webhook from "../telegram/webhook.js";
import type * as users_getCurrentUser from "../users/getCurrentUser.js";
import type * as workflows_coldOutreach from "../workflows/coldOutreach.js";
import type * as workflows_contentRepurposing from "../workflows/contentRepurposing.js";
import type * as workflows_dailyContentProduction from "../workflows/dailyContentProduction.js";
import type * as workflows_newMentionResponse from "../workflows/newMentionResponse.js";
import type * as workflows_strategyToCreative from "../workflows/strategyToCreative.js";
import type * as workspaces_queries from "../workspaces/queries.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "agents/analytics": typeof agents_analytics;
  "agents/cmo": typeof agents_cmo;
  "agents/complianceGuard": typeof agents_complianceGuard;
  "agents/contentFactory": typeof agents_contentFactory;
  "agents/croLab": typeof agents_croLab;
  "agents/distribution": typeof agents_distribution;
  "agents/emailEngine": typeof agents_emailEngine;
  "agents/engagementHub": typeof agents_engagementHub;
  "agents/growthRetention": typeof agents_growthRetention;
  "agents/imageStudio": typeof agents_imageStudio;
  "agents/paidGrowth": typeof agents_paidGrowth;
  "agents/salesMachine": typeof agents_salesMachine;
  "agents/seoEngine": typeof agents_seoEngine;
  "agents/strategyBrain": typeof agents_strategyBrain;
  "agents/tools/analytics": typeof agents_tools_analytics;
  "agents/tools/cmo": typeof agents_tools_cmo;
  "agents/tools/complianceGuard": typeof agents_tools_complianceGuard;
  "agents/tools/contentFactory": typeof agents_tools_contentFactory;
  "agents/tools/croLab": typeof agents_tools_croLab;
  "agents/tools/distribution": typeof agents_tools_distribution;
  "agents/tools/emailEngine": typeof agents_tools_emailEngine;
  "agents/tools/engagementHub": typeof agents_tools_engagementHub;
  "agents/tools/growthRetention": typeof agents_tools_growthRetention;
  "agents/tools/imageStudio": typeof agents_tools_imageStudio;
  "agents/tools/paidGrowth": typeof agents_tools_paidGrowth;
  "agents/tools/salesMachine": typeof agents_tools_salesMachine;
  "agents/tools/seoEngine": typeof agents_tools_seoEngine;
  "agents/tools/shared": typeof agents_tools_shared;
  "agents/tools/strategyBrain": typeof agents_tools_strategyBrain;
  "agents/tools/types": typeof agents_tools_types;
  "approval/queries": typeof approval_queries;
  auth: typeof auth;
  "autonomy/queries": typeof autonomy_queries;
  "brandContext/crud": typeof brandContext_crud;
  "calendar/actions": typeof calendar_actions;
  "calendar/queries": typeof calendar_queries;
  "campaignArtifacts/create": typeof campaignArtifacts_create;
  "chat/actions": typeof chat_actions;
  "compliance/queries": typeof compliance_queries;
  "content/queries": typeof content_queries;
  crons: typeof crons;
  cronsHandlers: typeof cronsHandlers;
  "distribution/queries": typeof distribution_queries;
  http: typeof http;
  "humanization/engine": typeof humanization_engine;
  "humanization/queries": typeof humanization_queries;
  "humanization/types": typeof humanization_types;
  "imageGen/actions": typeof imageGen_actions;
  "knowledgebase/actions": typeof knowledgebase_actions;
  "knowledgebase/processDocument": typeof knowledgebase_processDocument;
  "knowledgebase/queries": typeof knowledgebase_queries;
  "lib/agentRunner": typeof lib_agentRunner;
  "lib/auth": typeof lib_auth;
  "lib/avoidLists": typeof lib_avoidLists;
  "lib/budgetGate": typeof lib_budgetGate;
  "lib/caching": typeof lib_caching;
  "lib/contextAssembly/assembleContext": typeof lib_contextAssembly_assembleContext;
  "lib/contextAssembly/assemblePrompt": typeof lib_contextAssembly_assemblePrompt;
  "lib/crypto": typeof lib_crypto;
  "lib/dependencyGraph": typeof lib_dependencyGraph;
  "lib/embedding": typeof lib_embedding;
  "lib/inputSanitization": typeof lib_inputSanitization;
  "lib/inputValidation": typeof lib_inputValidation;
  "lib/models": typeof lib_models;
  "lib/outputContracts": typeof lib_outputContracts;
  "lib/outputValidation": typeof lib_outputValidation;
  "lib/piiScrubbing": typeof lib_piiScrubbing;
  "lib/prompts/buildPrompt": typeof lib_prompts_buildPrompt;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/scheduling": typeof lib_scheduling;
  "lib/skillManifest": typeof lib_skillManifest;
  "memory/embeddings": typeof memory_embeddings;
  "memory/helpers": typeof memory_helpers;
  "memory/queries": typeof memory_queries;
  "observability/queries": typeof observability_queries;
  "plugins/mock/base": typeof plugins_mock_base;
  "plugins/mock/index": typeof plugins_mock_index;
  "plugins/mock/instagram": typeof plugins_mock_instagram;
  "plugins/mock/linkedin": typeof plugins_mock_linkedin;
  "plugins/mock/medium": typeof plugins_mock_medium;
  "plugins/mock/productHunt": typeof plugins_mock_productHunt;
  "plugins/mock/quora": typeof plugins_mock_quora;
  "plugins/mock/reddit": typeof plugins_mock_reddit;
  "plugins/mock/substack": typeof plugins_mock_substack;
  "plugins/mock/tiktok": typeof plugins_mock_tiktok;
  "plugins/mock/x": typeof plugins_mock_x;
  "plugins/mock/youtube": typeof plugins_mock_youtube;
  "plugins/real/telegram": typeof plugins_real_telegram;
  "plugins/registry": typeof plugins_registry;
  "plugins/types": typeof plugins_types;
  "quality/selfCheckCriteria": typeof quality_selfCheckCriteria;
  "quality/stack": typeof quality_stack;
  "rateLimit/queries": typeof rateLimit_queries;
  "telegram/approvalKeyboard": typeof telegram_approvalKeyboard;
  "telegram/keyboards": typeof telegram_keyboards;
  "telegram/notify": typeof telegram_notify;
  "telegram/webhook": typeof telegram_webhook;
  "users/getCurrentUser": typeof users_getCurrentUser;
  "workflows/coldOutreach": typeof workflows_coldOutreach;
  "workflows/contentRepurposing": typeof workflows_contentRepurposing;
  "workflows/dailyContentProduction": typeof workflows_dailyContentProduction;
  "workflows/newMentionResponse": typeof workflows_newMentionResponse;
  "workflows/strategyToCreative": typeof workflows_strategyToCreative;
  "workspaces/queries": typeof workspaces_queries;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
};
