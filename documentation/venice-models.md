# Venice through the AI Gateway

## Enable a Venice model

Edit `ai-gateway/config/venice-models.toml` in the **ai-services** checkout on the Gateway host. Add a table using the upstream Venice ID without the `venice/` prefix. Use the model's `availableContextTokens` from the [Venice text catalog](https://api.venice.ai/api/v1/models?type=text) for the context window. For example, the entry for DeepSeek 1214 is

```toml
[models.deepseek-v4-1-flash-1214]
display_name = "Venice · DeepSeek V4.1 Flash 1214"
context_window = 1000000
```

The Gateway reads this allowlist on each request. Check `GET /llm/models` for `venice/deepseek-v4-1-flash-1214`, then allow up to 30 seconds and reload Chat5 or the Codex dashboard. Removing a table disables that model for all Gateway clients. No restart, App Settings edit or database migration is needed.

## Using Venice

The Codex dashboard offers Venice when the site's Gateway advertises Venice models at `GET /llm/models`. The picker refreshes its catalog on page load, with a 30-second server cache. Venice sessions use the selected full model ID and the `gateway` Codex profile with low reasoning effort. They use no worker GPU reservation. Configure Venice rates in the dashboard's token pricing section for separate cost estimates.

Install `gateway.config.toml` in the Codex home of each execution account, register the profile's `ai_gateway` provider in its base Codex config, and configure its Gateway URL and client credential path. On SSH and container targets these paths and the URL must work from that target. Install the local Gateway skills there to enable local inference or image generation during remote reasoning.

Chat5 lists the same models automatically. A manually stored Local or Venice card cannot add a model to the Gateway catalog. To send a message, configure the **web server process** with `VENICE_GATEWAY_CLIENT_TOKEN_FILE` (path to a one-line Gateway client credential) or `VENICE_GATEWAY_CLIENT_TOKEN`. If the worker runs on another machine, the web server needs its own access to the Gateway client credential. The file path must be readable on the web server host. Restart the web process after changing its environment. The upstream Venice key belongs on the Gateway. Chat5 sends selected text and images to the configured Gateway using `OLLAMA_BASE_URL` or `AI_GATEWAY_BASE_URL`, and saves the foreground reply. Deselect Chat5 tools when using this mode.
