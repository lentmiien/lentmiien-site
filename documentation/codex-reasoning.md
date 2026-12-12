# Codex profile reasoning

The logged-in Codex tool uses the admin-managed `codex.reasoning_efforts` JSON array in [App Settings](/admin/app-settings). Setup seeds missing values only. Before seeding, the same built-in defaults apply. Changes apply on the next page load, profile save, turn submission or retry. Existing queued turns keep their snapshot.

Each entry needs a unique lowercase effort identifier, a label and an array of eligible model slugs. The description is optional. For example, the Persistent entry is

```json
{"value":"persistent","label":"Persistent","description":"Work toward a goal over multiple attempts.","eligibleModels":["gpt-6.3-astra"]}
```

Use exact model slugs. Only `["*"]` permits any model, including a blank target default. Existing levels retain that behavior for compatibility with custom profiles. Default always omits the effort. To restrict an existing level, replace its wildcard with the supported slugs. Update affected profiles before removing a level. To restore defaults, delete the setting and seed missing settings. No schema migration or new secrets are required.

Persistent requires a target whose Codex App Server advertises the effort for the selected model. The existing worker timeout still applies (one hour by default). Longer tasks can use more tokens.

## Security contract

This extends existing logged-in, admin-managed private presets and app settings. Existing admins manage both. Existing Codex principals use presets under unchanged session write and turn retry capabilities and owner scope, including existing admin access. No new principals, grants, endpoints, uploads, external hosts or cache changes. Profile POST and PATCH retain session CSRF protection. Existing settings administration remains a legacy dependency.

The setting is bounded to 10,000 characters and 32 entries. Only validated identifiers reach the existing Codex runner. Pug escapes labels and the existing page JSON encoder protects script data. Profile and turn retention, execution limits and private storage are unchanged. Log invalid configuration and unsupported target failures without prompts or settings. Test unknown levels, mismatched models, partial edits, stale profiles and unsupported execution targets.
