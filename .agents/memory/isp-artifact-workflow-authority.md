---
name: ISP Inventory artifact workflow authority
description: Which config file actually controls port/run-command for artifact-managed services in this repo, since .replit and artifact.toml can disagree.
---

For artifact-registered services (isp-inventory, api-server, mockup-sandbox), the actual
run command and port come from `artifacts/<name>/.replit-artifact/artifact.toml`
(`[services.env]` / `localPort`), NOT from the `.replit` workflow task args, even though
`.replit` also has a `[[workflows.workflow]]` block with its own `args`/port for the same
workflow name. Editing `.replit`'s task args for an artifact-managed workflow has no
effect on the running process — always check `artifact.toml` first when a workflow's
actual port/env doesn't match what `.replit` says.

**Why:** Spent time debugging `ERR_CONNECTION_REFUSED` on port 5000 after editing `.replit`
to set `PORT=5000` for `artifacts/isp-inventory: web`; the process kept binding port 3000
because `artifact.toml` (`localPort = 3000`, `[services.env] PORT = "3000"`) is authoritative.

**How to apply:** Before changing an artifact-managed workflow's port or run command, read
its `.replit-artifact/artifact.toml` instead of (or in addition to) `.replit`.
