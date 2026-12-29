import { buildManifestModelProviderConfig } from "openclaw/plugin-sdk/provider-catalog-shared";
import { defineSingleProviderPluginEntry } from "openclaw/plugin-sdk/provider-entry";
import { buildProviderReplayFamilyHooks } from "openclaw/plugin-sdk/provider-model-shared";
import { createProviderConnectionPresetAppliers } from "openclaw/plugin-sdk/provider-onboard";
import manifest from "./openclaw.plugin.json" with { type: "json" };

const PROVIDER_ID = "corethink";
const CATALOG = manifest.modelCatalog.providers[PROVIDER_ID];
const DEFAULT_MODEL_REF = `${PROVIDER_ID}/${CATALOG.defaultModel}`;

// OpenClaw requests maxTokens on every call and CoreThink holds credit for that worst case until the call ends.
const MAX_OUTPUT_TOKENS = 32_000;

const buildStaticProvider = () =>
  buildManifestModelProviderConfig({ providerId: PROVIDER_ID, catalog: CATALOG });

const perMillion = (usdPerToken) => Number((Number(usdPerToken) * 1_000_000).toFixed(6)) || 0;

function toModel(row) {
  const params = row.supported_parameters;
  const input = perMillion(row.pricing?.prompt);
  return {
    id: row.id,
    name: row.name || row.id,
    reasoning: row.reasoning !== "none",
    input: row.architecture.input_modalities.includes("image") ? ["text", "image"] : ["text"],
    // The list has no cache prices, so estimates use the input price. The billed cost in each reply wins.
    cost: { input, output: perMillion(row.pricing?.completion), cacheRead: input, cacheWrite: input },
    contextWindow: row.context_length,
    maxTokens: Math.min(row.top_provider?.max_completion_tokens || MAX_OUTPUT_TOKENS, MAX_OUTPUT_TOKENS),
    compat: {
      supportsUsageInStreaming: true,
      supportsReasoningEffort: params.includes("reasoning_effort"),
      ...(row.reasoning === "always" ? { thinkingRequired: true } : {}),
      ...(row.id.startsWith("anthropic/") ? { cacheControlFormat: "anthropic" } : {}),
    },
  };
}

function isAgentModel(row) {
  const output = row?.architecture?.output_modalities;
  return (
    typeof row?.id === "string" &&
    row.context_length > 0 &&
    !row.retired &&
    Array.isArray(row.architecture?.input_modalities) &&
    Array.isArray(output) &&
    output.every((kind) => kind === "text") &&
    Array.isArray(row.supported_parameters) &&
    row.supported_parameters.includes("tools")
  );
}

export const projectModels = (rows) => rows.filter(isAgentModel).map(toModel);

const { applyConfig } = createProviderConnectionPresetAppliers({
  primaryModelRef: DEFAULT_MODEL_REF,
  resolveParams: () => ({
    providerId: PROVIDER_ID,
    api: CATALOG.api,
    baseUrl: CATALOG.baseUrl,
    catalogModels: () => buildStaticProvider().models,
  }),
});

export default defineSingleProviderPluginEntry({
  id: PROVIDER_ID,
  name: "CoreThink Inference",
  description: manifest.description,
  manifest,
  provider: {
    label: "CoreThink Inference",
    docsPath: "/providers/corethink",
    manifestAuth: {
      applyConfig,
      noteTitle: "CoreThink Inference",
      noteMessage: "Create an API key at https://inference.corethink.ai/keys and add credits first.",
    },
    catalog: {
      buildProvider: buildStaticProvider,
      buildStaticProvider,
      allowExplicitBaseUrl: true,
      liveModelDiscovery: { projectRows: projectModels },
    },
    ...buildProviderReplayFamilyHooks({ family: "openai-compatible" }),
  },
});
