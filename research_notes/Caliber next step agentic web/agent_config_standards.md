# Coding-Agent Configuration and Context-Engineering Standards (as of December 2026)

Research notes for the Caliber "next step" report. Research date: 2026-12-13.

Method note: several primary hosts were unreachable from this session (aaif.io, arxiv.org, iclr.cc, vercel.com, api.npmjs.org; GitHub REST `repos/*` API not enabled, but `gh search repos` worked). Where a primary page could not be fetched, findings come from web-search summaries of that page and are marked "(search summary)". Treat those as lower confidence than fetched pages.

## 1. Standards stewardship and convergence: AGENTS.md, Agent Skills, Agent Plugins, hooks, subagents, MCP config

### Takeaway
2026 was the year agent configuration consolidated under neutral governance: AGENTS.md (instructions), Agent Skills / SKILL.md (procedural knowledge), and MCP (tools) all sit in the Linux Foundation's Agentic AI Foundation (AAIF), and an Agent Plugins 1.0 packaging standard (skills + MCP) shipped in August 2026. Hooks, subagents/custom agents and slash commands are still NOT standardized; each vendor has its own format, with de-facto convergence on Claude Code's hook event model.

### Cited Findings

**AAIF / AGENTS.md (founded Dec 2025 - older but foundational)**
- The Linux Foundation announced the Agentic AI Foundation (AAIF) on December 9, 2025, with three founding projects: Anthropic's MCP, Block's goose, and OpenAI's AGENTS.md. It is a directed fund under the LF. — [Linux Foundation press release](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation) (search summary); [OpenAI](https://openai.com/index/agentic-ai-foundation/); [InfoQ](https://www.infoq.com/news/2025/12/agentic-ai-foundation)
- Platinum members at launch (reported $350k each): AWS, Anthropic, Block, Bloomberg, Cloudflare, Google, Microsoft, OpenAI. — [It's FOSS](https://itsfoss.com/news/agentic-ai-foundation-launch/) (search summary; sources "differ slightly on membership details")
- At AAIF launch, AGENTS.md (released by OpenAI Aug 2025) was claimed to be adopted by 60,000+ open-source projects and frameworks including Amp, Codex, Cursor, Devin, Factory, Gemini CLI, GitHub Copilot, Jules, VS Code. — [Linux Foundation press release](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation) (search summary)
- The `agentsmd/agents.md` repo has ~25,986 GitHub stars, last pushed 2026-09-10. — [GitHub agentsmd/agents.md](https://github.com/agentsmd/agents.md) (via `gh search repos`, 2026-12-13)
- GitHub Copilot coding agent: AGENTS.md support first in Aug 2025; a June 23, 2026 changelog entry again covers AGENTS.md custom instructions, and the agent still reads `.github/copilot-instructions.md`, `.github/instructions/**.instructions.md`, plus `CLAUDE.md` and `GEMINI.md`. — [GitHub changelog 2026-06-23](https://github.blog/changelog/2026-06-23-copilot-coding-agent-now-supports-agents-md-custom-instructions/) (search summary); [GitHub changelog 2025-08-28](https://github.blog/changelog/2025-08-28-copilot-coding-agent-now-supports-agents-md-custom-instructions)
- Codex: remote environments now preserve AGENTS.md discovery across operating systems; no dedicated 2026 AGENTS.md spec-change announcement was found. — [Codex changelog](https://developers.openai.com/codex/changelog) (search summary)

**Agent Skills (SKILL.md)**
- Anthropic donated the Agent Skills open standard to AAIF on Oct 22, 2026, including the name, logo, GitHub org and agentskills.io domain. Maintainers are individuals from Anthropic, Google, OpenAI and others; Lead Maintainers David Soria Parra and Mahesh Murag. — [Anthropic: Donating Agent Skills to AAIF](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation) (fetched)
- Anthropic-reported adoption: "more than 70 agent platforms" since the standard was published in December 2025; "1 million skills" published; "nearly 280 million" installs. Named platforms: ChatGPT, Cursor, GitHub Copilot, VS Code; community loaders for Codex and OpenCode. These are vendor numbers with no independent verification found. — [Anthropic](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation); [Claude changelog](https://claude.com/changelog/agent-skills-agentic-ai-foundation)
- Proposed Skills roadmap: versioned releases, formal proposal process, security guidance for skill authors/installers. No registry or signing mentioned. — [Anthropic](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation)
- Format: a folder with required `SKILL.md` (name + description frontmatter + instructions) and optional scripts/references/assets; progressive disclosure (only name/description loaded at startup). — [agentskills/agentskills](https://github.com/agentskills/agentskills)
- `agentskills/agentskills` spec repo: ~28,101 stars, last pushed 2026-11-04. Top skill repos dwarf it (e.g., obsidianmd/obsidian-skills ~58,452 stars; mukul975/Anthropic-Cybersecurity-Skills ~37,487). — GitHub via `gh search repos` (2026-12-13)
- GitHub Copilot added Agent Skills on Dec 18, 2025 across coding agent, CLI and VS Code agent mode, and reads existing `.claude/skills` directories. Agent skills and MCP for Copilot code review went GA July 2026. — [GitHub changelog 2025-12-18](https://github.blog/changelog/2025-12-18-github-copilot-now-supports-agent-skills/); [GitHub changelog 2026-07-31](https://github.blog/changelog/2026-07-31-copilot-code-review-agent-skills-and-mcp-now-generally-available/)

**Agent Plugins 1.0 (new in 2026)**
- Agent Plugins 1.0, published ~August 6, 2026, is a vendor-neutral format for bundling Agent Skills and MCP servers: root `plugin.json` (required `$schema` and `name`; schema at agent-plugins.org), `skills/` directory, root `mcp.json`. It explicitly does NOT standardize custom agents, slash commands or hooks, nor install/management. — [Visual Studio Magazine](https://visualstudiomagazine.com/articles/2026/08/06/vs-code-agent-plugins-go-cross-client-with-new-open-standard.aspx); [AAIF blog](https://aaif.io/blog/from-skills-and-tools-to-portable-agent-plugins); [Vercel changelog](https://vercel.com/changelog/introducing-agent-plugins-1-0-0) (all search summary; hosts blocked)
- Maintainer list conflicts across sources: VS Magazine/AAIF name Amazon, Cursor, Microsoft, OpenAI, Vercel, with Google joining as core maintainer; Composio names GitHub, Cursor, AWS, Vercel; Hackernoon says Anthropic was not part of developing it. One analysis calls it a "Working Draft." — [Visual Studio Magazine](https://visualstudiomagazine.com/articles/2026/08/06/vs-code-agent-plugins-go-cross-client-with-new-open-standard.aspx); [Composio](https://composio.dev/content/what-are-agent-plugins); [Hackernoon](https://hackernoon.com/what-the-first-ai-plugin-standard-reveals-about-ais-future); [Digital Applied](https://www.digitalapplied.com/blog/agent-plugins-1-0-open-standard-portable-skills) (search summaries)
- GitHub shipped Agent Plugins 1.0 in VS Code, Copilot CLI and the Copilot app (Aug 12, 2026). Google published "Agent Plugins package your skills, tools, and more." — [GitHub changelog 2026-08-12](https://github.blog/changelog/2026-08-12-agent-plugins-1-0-in-vs-code-copilot-cli-and-the-copilot-app); [Google Developers Blog](https://developers.googleblog.com/agent-plugins-package-your-skills-tools-and-more/) (search summary)
- Codex CLI 0.146.0 (late July 2026) reportedly supports a root plugin manifest based on Agent Plugins 1.0 with legacy `.codex-plugin` fallback, workspace plugin publishing, and a /plugins page grouped into OpenAI Curated / Workspace / Shared with me. — [dev.to guide](https://dev.to/ahab_indieseek/codex-cli-0146-agent-plugins-rollout-guide-40dp) (third-party); [Codex changelog](https://developers.openai.com/codex/changelog) (search summary)

**Vendor plugin systems / hooks / subagents**
- Cursor 2.5 introduced Marketplace plugins bundling skills, subagents, MCP servers, hooks and rules (launch partners Amplitude, AWS, Figma, Linear, Stripe), installable via `/add-plugin`; also async subagents. Cursor 2.6 added team marketplaces for Teams/Enterprise. — [Cursor 2.5 changelog](https://cursor.com/changelog/2-5); [Cursor forum](https://forum.cursor.com/t/cursor-2-5-plugins-sandbox-access-controls-and-async-subagents/152123); [Cursor 2.6](https://cursor.com/changelog/2-6) (search summary)
- Cursor hooks expanded: stop, beforeSubmitPrompt, PreToolUse, PostToolUse (40x faster startup); Cursor CLI added compatibility with Claude Code hooks; later fixes for imported Claude Code hooks and Session Start team hooks. — [Cursor 2.5](https://cursor.com/changelog/2-5); [Cursor IDE release notes](https://cursor.com/docs/release-notes/ide.md) (search summary)
- Cursor 3.9 "Customize" page centralizes plugins, skills, MCPs, subagents, rules, commands and hooks at user/team/workspace scope, plus a team leaderboard of popular plugins/skills/MCPs. Team marketplaces can be restricted to org groups and import plugin repos from GitLab/Bitbucket/Azure DevOps (June-July 2026). — [Cursor 3.9 changelog](https://cursor.com/changelog/customize) (search summary)
- Copilot custom agents live in `.github/agents/` (Nov 2025). Copilot agent hooks (public preview in JetBrains, March 2026) live in `.github/hooks/` with events userPromptSubmitted, preToolUse, postToolUse, errorOccurred. — [GitHub changelog 2025-11-27](https://github.blog/changelog/2025-11-27-custom-agents-for-github-copilot/); [GitHub changelog 2026-03-11](https://github.blog/changelog/2026-03-11-major-agentic-capabilities-improvements-in-github-copilot-for-jetbrains-ides/) (search summary)
- Codex: subagents GA in v0.115.0 (March 16, 2026), up to 6 concurrent; hook events include userpromptsubmit (v0.116.0) and post-tool-use; later releases refresh skills/hooks after plugin upgrades. — [Daniel Vaughan's Codex overview](https://codex.danielvaughan.com/2026/03/27/codex-cli-in-2026-whats-new/) (third-party); [Codex changelog](https://developers.openai.com/codex/changelog)
- Claude Code: managed settings gained a `managed-settings.d/` drop-in directory (2.1.83), `requiredMinimumVersion`/`requiredMaximumVersion`, MDM-respected `forceRemoteSettingsRefresh`, and managed `extraKnownMarketplaces` handling (Nov 6, 2026). Plugins can declare background monitors via a manifest key; org-force-disabled plugins hidden. — [Claude Code changelog](https://code.claude.com/docs/en/changelog) (search summary)
- New adjacent file formats are emerging: Google Labs' DESIGN.md ("a format specification for describing a visual identity to coding agents", ~29,950 stars) and VoltAgent/awesome-design-md (~139,827 stars). — [google-labs-code/design.md](https://github.com/google-labs-code/design.md) (via `gh search repos`)

### Inferences
- The stack is now layered: AGENTS.md (always-on instructions) -> SKILL.md (on-demand procedures) -> MCP (tools) -> Agent Plugins (distribution bundle). Caliber's existing targets (CLAUDE.md, .cursor/rules, copilot-instructions) are increasingly "legacy/vendor overlays" on top of AGENTS.md.
- The un-standardized parts (hooks, subagents/custom agents, slash commands, permissions, managed policy) are exactly where cross-agent translation tooling still adds the most value in 2027; Cursor importing Claude Code hooks suggests Claude Code's hook schema is the de-facto reference.
- Plugin marketplaces (Claude Code, Cursor team marketplaces, Codex workspace plugins, Copilot) make "team-scoped distribution with governance" a key battleground; a sync tool should be able to emit an Agent Plugins 1.0 bundle plus vendor-specific extras.
- Likely 2027 direction (inference, not sourced): Skills versioning/proposal process lands; Agent Plugins possibly moves under AAIF or extends to hooks/agents; DESIGN.md-style domain-specific context files proliferate.

### Gaps
- Could not fetch aaif.io or agent-plugins.org to confirm whether Agent Plugins is formally an AAIF project and its exact governance; sources conflict.
- No authoritative per-agent support matrix for AGENTS.md nesting/precedence rules in 2026; Windsurf, Amp, Kiro, Jules, Devin, Gemini CLI 2026 specifics were not researched in depth due to tool-call budget.
- Whether AGENTS.md has a versioned spec or frontmatter extension in 2026 was not found.

## 2. MCP specification evolution 2025-2026 and the official MCP Registry

### Takeaway
MCP's 2026-07-28 spec is the largest revision since launch: stateless core (no handshake/sessions), a formal extensions framework with MCP Apps and Tasks as official extensions, hardened OAuth, and deprecation of roots/sampling/logging. Next spec is targeted for March 30, 2027 on a six-month cadence. The official MCP Registry exists (server.json, namespace verification) but GA could not be confirmed.

### Cited Findings
- Older context (2025): the official MCP Registry launched in preview Sept 8, 2025; the 2025-11-25 spec introduced experimental core Tasks. — [MCP blog: Registry preview](https://blog.modelcontextprotocol.io/posts/2025-09-08-mcp-registry-preview/); [MCP 2026-07-28 RC post](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
- 2026-07-28 spec timeline: RC locked May 21, 2026; final July 28, 2026; ~10-week validation window for Tier 1 SDKs; contains breaking changes. — [MCP blog: 2026-07-28 release candidate](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/) (fetched)
- Stateless core: handshake removed (SEP-2575; version/client info/capabilities travel in `_meta` on every request; new `server/discover`); sessions and `Mcp-Session-Id` removed (SEP-2567); server-initiated requests only during a client request (SEP-2260); elicitation via multi-round-trip `InputRequiredResult`/`requestState` (SEP-2322); required `Mcp-Method`/`Mcp-Name` routing headers (SEP-2243); `ttlMs`/`cacheScope` caching (SEP-2549); W3C trace context in `_meta` (SEP-414). — [MCP blog RC](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
- Extensions framework (SEP-2133): reverse-DNS IDs, `extensions` capability map, `ext-*` repos, independent versioning, an Extensions Track in the SEP process. — [MCP blog RC](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
- Official extensions: MCP Apps (SEP-1865; interactive HTML in sandboxed iframes, UI templates declared up-front for prefetch/review) and Tasks (SEP-2663; task handle from `tools/call`, `tasks/get|update|cancel`, `tasks/list` removed; 2025-11-25 experimental users must migrate). — [MCP blog RC](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
- Auth hardening: RFC 9207 issuer validation (SEP-2468), DCR `application_type` (SEP-837), credential binding to issuer (SEP-2352), plus refresh-token, step-up scope and `.well-known` clarifications. — [MCP blog RC](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
- Deprecations (SEP-2577): Roots, Sampling, Logging (annotation-only; kept at least a year; 12-month minimum deprecation-to-removal policy). JSON Schema 2020-12 for tool schemas (SEP-2106). Standards Track SEPs require conformance-suite scenarios (SEP-2484); SDK tier system. — [MCP blog RC](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
- Roadmap (updated Aug 22, 2026): "On the Horizon" includes triggers/event-driven updates, streamed and reference-based results, deeper security/authorization, maturing extensions; Tasks intended to move into core once mature. Next spec targeted March 30, 2027 (replacing an earlier Dec 2026 target), first on a six-month cycle. — [MCP 2026 roadmap](https://blog.modelcontextprotocol.io/posts/2026-mcp-roadmap/); [MCP development page](https://modelcontextprotocol.io/development) (search summary)
- Registry: metadata in `server.json` against a published schema; `io.github.<user>` namespaces verified via GitHub OAuth, custom domains via DNS TXT. Registry charter (dated 2026-04-08) lists "Registry API v1 GA" as still being ideated; one aggregator says the REST API froze Oct 24, 2025 ahead of GA; another reports ~23,700 servers at latest version as of Aug 20, 2026. — [MCP Registry charter](https://modelcontextprotocol.io/community/registry/charter.md); [Atlan](https://atlan.com/know/ai-agent/what-is-an-mcp-registry/) (search summaries; conflicting)

### Inferences
- For a config-sync tool, the 2026-07-28 changes matter mainly via remote/HTTP server config (OAuth, headers) rather than stdio; stateless servers make remote MCP the default, so MCP config files will increasingly hold URLs + auth metadata instead of local commands.
- MCP Apps and Tasks shift some UX into servers; config tooling may need to surface extension capabilities per server and per agent (capability matrix).
- Registry `server.json` is a natural canonical source for MCP entries Caliber writes into `.mcp.json`, `.cursor/mcp.json`, Codex `config.toml`, etc.

### Gaps
- Registry GA status as of Dec 2026 unconfirmed; sources conflict.
- Which agents (Claude Code, Cursor, Codex, Copilot) already implement 2026-07-28 / MCP Apps was not verified.

## 3. New agent capabilities in 2026 and implications for config files

### Takeaway
2026 agents added background/cloud agents, nested subagents, async multi-agent orchestration, auto-memory and centrally governed (managed) settings and marketplaces. Configuration is moving from a single static instruction file to a multi-scope, multi-artifact system (user/team/workspace; instructions, skills, hooks, agents, plugins, policy) that must work for unattended agents.

### Cited Findings
- Claude Code: auto memory with an `autoMemoryDirectory` setting (2.1.74); background agents improvements (2.1.195, June 2026); sub-agents can spawn sub-agents, with background chains capped at five levels. — [Claude Code changelog](https://code.claude.com/docs/en/changelog) (search summary)
- Claude Code enterprise: `managed-settings.d/` policy fragments merged alphabetically; version floor/ceiling settings; managed marketplace allowlisting. — [Claude Code changelog](https://code.claude.com/docs/en/changelog) (search summary)
- Codex: subagents GA with up to 6 concurrent (March 2026); remote environments preserve AGENTS.md discovery and sandbox behavior. — [Codex 2026 overview](https://codex.danielvaughan.com/2026/03/27/codex-cli-in-2026-whats-new/); [Codex changelog](https://developers.openai.com/codex/changelog)
- Cursor: async subagents (2.5); user/team/workspace scoped customization (3.9). — [Cursor forum 2.5](https://forum.cursor.com/t/cursor-2-5-plugins-sandbox-access-controls-and-async-subagents/152123); [Cursor 3.9](https://cursor.com/changelog/customize)
- Copilot: VS Code agents can draft custom agents, skills and instructions from natural language (spring 2026). — [GitHub changelog VS Code April releases](https://github.blog/changelog/2026-05-06-github-copilot-in-visual-studio-code-april-releases/) (search summary)
- Microsoft research artifact SkillOpt ("text-space optimizer that trains reusable natural-language skills for frozen LLM agents", ~19,882 stars) indicates automated skill learning/optimization is mainstream research. — [microsoft/SkillOpt](https://github.com/microsoft/SkillOpt) (via `gh search repos`)

### Inferences
- Agents now generate their own instructions/skills (Copilot drafting, Claude auto memory), which competes with and complements Caliber's `learn`/`refresh`. Differentiation likely shifts to curation, deduplication, drift detection and cross-agent portability of learned memory.
- Background/cloud agents read config from the repo without a human in the loop, increasing the value of committed, validated, minimal configs and of CI drift checks.
- Managed settings and team marketplaces mean org-level config is a separate layer from repo config; a sync tool may need an org/policy mode.

### Gaps
- Did not research Devin, Jules, Kiro, Amp, Windsurf, Gemini CLI 2026 memory/background-agent features in detail.
- No source found describing a cross-agent standard for memory files or compaction.

## 4. Competitors and adjacent tools to Caliber

### Takeaway
rulesync is the clear open-source leader in cross-agent config generation (~1,725 stars, active daily, ~100 targets, covers rules/MCP/commands/subagents/skills/hooks/permissions, import + convert). Microsoft's agentrc ("Get your repo ready for AI") and Factory's Agent Readiness (scoring + auto-fix) are the most notable "AI readiness" entrants. Most other sync tools are small or stale. Vendor-native features (Cursor team marketplaces, Claude Code managed settings, Copilot reading CLAUDE.md/.claude/skills) reduce the need for sync at the low end.

### Cited Findings
- dyoshikawa/rulesync: ~1,725 stars, pushed 2026-12-13, "A Utility CLI for AI Coding Agents." — GitHub via `gh search repos`
- rulesync features: ~100 targets (Claude Code, Cursor, Copilot, Codex CLI, Kiro, Gemini tools, JetBrains, Zed...), AGENTS.md and Agent Skills as open-standard targets, 11 plugin-packaging targets; feature types rules, ignore (deprecated for permissions), MCP, models, commands, subagents, skills, hooks, permissions, checks, workflows; `rulesync import` and `rulesync convert --from --to`; `rulesync fetch` for skills; global (user-level) mode; MIT; no pricing. Firebender removed in v44.0.0. — [rulesync README](https://raw.githubusercontent.com/dyoshikawa/rulesync/main/README.md) (fetched)
- intellectronica/ruler: `.ruler/` single source of truth distributed to Copilot, Cursor, Claude Code etc., with a CI drift check. Star count not retrieved. — [Ruler docs (Algolia DocSearch)](https://docsearch.algolia.com/mcp/docs/repo/intellectronica/ruler) (search summary)
- A June 2026 comparison lists rulesync, Ruler and AgentsMesh; only rulesync and AgentsMesh can import existing tool config back into the source. sampleXbro/agentsmesh: ~31 stars, pushed 2026-12-03. — [socket.dev agentsmesh](https://socket.dev/npm/package/agentsmesh) (search summary); GitHub via `gh search repos`
- Stale/smaller players: FutureExcited/vibe-rules ~528 stars, last push 2025-08-21; botingw/rulebook-ai ~614 stars, last push 2025-10-03; iannuttall/dotagents ~712 stars (one location for hooks, commands, skills, AGENT/CLAUDE.md), last push 2026-02-04; getsentry/dotagents ~273 stars, pushed 2026-12-06; hugocarreira/agentrc (~5 stars, shares AGENTS.md/skills/plugins across OpenCode, Codex etc.). Others: PanisHandsome/ai-rules-sync, agent-rules-sync (PyPI), Rulix (validation + token budgets). — GitHub via `gh search repos`; [Cursor forum Rulix](https://forum.cursor.com/t/rulix-ai-rules-manager-with-validation-token-budgets-cursor-claude-code-agents-md/151254); [PyPI agent-rules-sync](https://pypi.org/project/agent-rules-sync/)
- microsoft/agentrc: "Get your repo ready for AI," ~1,136 stars, pushed 2026-12-09. Direct overlap with Caliber's init/score positioning (features not fetched). — [microsoft/agentrc](https://github.com/microsoft/agentrc) (via `gh search repos`)
- Factory Agent Readiness (launched Jan 20, 2026): scores repos on 8 technical pillars and 5 maturity levels; `/readiness-report` in Droid CLI, dashboard, API; `/readiness-fix` remediates (adds pre-commit hooks, AGENTS.md, CI); org-wide comparisons; CI gating on readiness regressions. Public examples: CockroachDB Level 4 / 74% pass rate. — [Factory: Agent Readiness](https://factory.ai/news/agent-readiness); [Factory docs](https://docs.factory.ai/agent-readiness/overview) (search summary)
- Open-source readiness alternatives: kodustech/agent-readiness ("open-source alternative to Factory.ai's Agent Readiness", ~145 stars); modiqo/cliare (CLI agent-readiness measurement + CI scorecards, ~408 stars). — GitHub via `gh search repos`
- Skills distribution: vercel-labs/skills (`npx skills`) powers skills.sh; derivative tools describe `find-skills` as the top-installed skill on skills.sh. — GitHub via `gh search repos` (repo descriptions of steveoleary/skillcabinet and SeaWork-Labs/find-skills-wb)
- Plugin marketplaces as community distribution: obra/superpowers-marketplace (~1,354 stars), trailofbits/skills-curated (~554), Piebald-AI/claude-code-lsps (~518). — GitHub via `gh search repos`
- Vendor-native overlap: Cursor team marketplaces with group restrictions; Claude Code managed settings/marketplace allowlists; Copilot reads CLAUDE.md, GEMINI.md and `.claude/skills`; Cursor CLI imports Claude Code hooks. — see sources in section 1

### Inferences
- rulesync is Caliber's closest functional competitor; Caliber's differentiators are LLM-driven generation/refresh, deterministic scoring, learning from sessions, and pre-commit automation, not breadth of targets.
- The "AI readiness score" category (Factory, Microsoft agentrc, Kodus) validates Caliber's `score` command but raises the bar to org dashboards, CI gating and auto-fix.
- As agents read each other's formats natively, pure file-copy sync becomes commoditized; value moves to quality, freshness, governance, and measurable effectiveness.

### Gaps
- Ruler star count, Caliber's own GitHub/npm traction, and npm download numbers could not be retrieved (api.npmjs.org blocked; ruler search returned nothing).
- Pricing for Factory Agent Readiness and any commercial sync tool not found.
- Smithery and other MCP/skill registries not researched in depth.

## 5. Evidence on whether context files improve agent performance

### Takeaway
The evidence is mixed and leans skeptical: the most-cited 2026 study (Gloaguen et al., ICLR 2026) found LLM-generated context files tend to reduce task success and raise cost by over 20%, while developer-written files only slightly help. An efficiency study reports AGENTS.md effects on runtime/tokens, and a July 2026 ablation found no measurable correctness effect. Minimal, human-curated content is the consistent recommendation.

### Cited Findings
- Gloaguen et al., "Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?" (arXiv 2602.11988, Feb 2026; ICLR 2026): across multiple coding agents and LLMs, context files tend to reduce task success versus no repository context and increase inference cost by over 20%; developer-written files tend to slightly improve success; authors recommend human-written files describe only minimal requirements. — [arXiv 2602.11988](https://arxiv.org/html/2602.11988); [ICLR 2026](https://iclr.cc/virtual/2026/10018749) (search summary; both hosts blocked for fetch)
- "On the Impact of AGENTS.md Files on the Efficiency of AI Coding Agents" (arXiv 2601.20404, Jan 2026): 10 repositories, 124 PRs, agents run with vs without AGENTS.md, measuring wall-clock time and tokens. Headline numbers not retrieved. — [arXiv 2601.20404](https://arxiv.org/html/2601.20404v2) (search summary)
- Khatri, "Do Context Files Help Coding Agents? A Two-Agent Ablation Study on Real Repositories" (arXiv 2607.27250, July 2026; single independent author): 17 tasks, 3 repos, 288 runs across Claude Code and Codex; context strategy did not measurably change correctness for either agent; suggests prior contradictory results arise because single-agent studies sample tasks from different agents' "informative bands." — [arXiv 2607.27250](https://arxiv.org/pdf/2607.27250) (search summary)

### Inferences
- This research directly challenges "generate a big CLAUDE.md with an LLM" approaches. Caliber should emphasize minimal, verified, grounded content, measure cost/success impact, and possibly prune rather than add.
- Scoring tools that reward length/coverage may be misaligned with outcomes; an effectiveness-based score (A/B runs, token cost) would be a differentiator.
- Efficiency (tokens/time) may be a stronger, more defensible benefit claim than correctness.

### Gaps
- Exact Gloaguen et al. numbers (benchmark name/size, percentage deltas) could not be verified because arxiv.org and iclr.cc were blocked. From memory (unverified, not for citation): a new benchmark of ~138 instances, roughly -3% success for LLM-generated files and roughly +4% for developer-written ones.
- Headline results of arXiv 2601.20404 not retrieved (from memory, unverified: reported lower median runtime and output tokens with AGENTS.md, on the order of ~28% and ~16%). Must be checked before use.
- No studies found on effectiveness of Skills vs. always-on instruction files, or on hooks/subagents.
