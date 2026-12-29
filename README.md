# CoreThink Inference for OpenClaw

Use [CoreThink Inference](https://inference.corethink.ai) models in OpenClaw with one API key.

## Set up

1. Add credits and create a key on the [Keys page](https://inference.corethink.ai/keys).
2. Install the plugin and sign in:

   ```bash
   openclaw plugins install @corethink/openclaw-provider
   openclaw onboard --auth-choice corethink-api-key
   ```

You can also set `CORETHINK_API_KEY` where the OpenClaw Gateway runs.

**Not on ClawHub or npm yet.** Until it is, install from a copy of this repository instead:

```bash
npm pack
openclaw plugins install npm-pack:./corethink-openclaw-provider-0.1.0.tgz --force --accept-capabilities
```

## Models

The default is `corethink/anthropic/claude-sonnet-5.6`. To list the rest or change it:

```bash
openclaw models list --provider corethink --all --refresh
openclaw models set corethink/z-ai/glm-5.4
```

The list is read live from CoreThink and shows the text models that can use tools.

## Output limit

Each call asks for at most 32,000 output tokens. CoreThink holds credit for the most a call could cost until it ends, so a higher limit needs a higher balance. To change it for one model:

```bash
openclaw config set 'agents.defaults.models["corethink/anthropic/claude-sonnet-5.6"].params.maxTokens' 64000
```

## Develop

Needs Node 24.16 or newer.

```bash
npm install
npm test
```
