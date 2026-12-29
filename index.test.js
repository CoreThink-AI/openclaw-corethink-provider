import assert from "node:assert/strict";
import test from "node:test";
import plugin, { projectModels } from "./index.js";
import manifest from "./openclaw.plugin.json" with { type: "json" };

const row = (overrides = {}) => ({
  id: "anthropic/example",
  name: "Example",
  context_length: 1_000_000,
  architecture: { input_modalities: ["file", "image", "text"], output_modalities: ["text"] },
  pricing: { prompt: "0.000002", completion: "0.00001" },
  top_provider: { max_completion_tokens: 128_000 },
  supported_parameters: ["max_tokens", "reasoning_effort", "tools"],
  reasoning: "always",
  retired: false,
  ...overrides,
});

test("maps a CoreThink row to an OpenClaw model", () => {
  assert.deepEqual(projectModels([row()]), [
    {
      id: "anthropic/example",
      name: "Example",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 2, output: 10, cacheRead: 2, cacheWrite: 2 },
      contextWindow: 1_000_000,
      maxTokens: 32_000,
      compat: {
        supportsUsageInStreaming: true,
        supportsReasoningEffort: true,
        thinkingRequired: true,
        cacheControlFormat: "anthropic",
      },
    },
  ]);
});

test("keeps a smaller output limit and leaves Claude cache marks off other vendors", () => {
  const [model] = projectModels([
    row({ id: "lab/small", reasoning: "none", top_provider: { max_completion_tokens: 4096 }, supported_parameters: ["tools"] }),
  ]);
  assert.equal(model.maxTokens, 4096);
  assert.equal(model.reasoning, false);
  assert.deepEqual(model.compat, { supportsUsageInStreaming: true, supportsReasoningEffort: false });
});

test("drops rows an agent cannot use and malformed rows", () => {
  const rows = [
    row({ supported_parameters: ["max_tokens"] }),
    row({ architecture: { input_modalities: ["text"], output_modalities: ["image", "text"] } }),
    row({ architecture: { input_modalities: ["text"], output_modalities: ["embeddings"] } }),
    row({ retired: true }),
    row({ context_length: null }),
    { id: "lab/no-metadata" },
    null,
  ];
  assert.deepEqual(projectModels(rows), []);
});

test("registers one provider whose default model is in the offline list", async () => {
  const providers = [];
  const api = new Proxy({}, {
    get: (_, key) => (key === "registerProvider" ? (provider) => providers.push(provider) : () => {}),
  });
  await plugin.register(api);
  assert.deepEqual(providers.map(({ id, envVars }) => ({ id, envVars })), [
    { id: "corethink", envVars: ["CORETHINK_API_KEY"] },
  ]);
  const { defaultModel, models } = manifest.modelCatalog.providers.corethink;
  assert.ok(models.some((model) => model.id === defaultModel));
});
