# The Agentic Web: AI agents as primary users/actors on the internet (status as of December 2026)

Research method note: 15 web searches (no full-page fetches due to tool budget). Many 2026 results are secondary blogs/aggregators; primary sources (Gartner, McKinsey, Menlo, IETF Datatracker, Cloudflare changelog, SEC filings, OWASP) are flagged where available. Where sources conflict on dates or numbers, both are recorded. Treat single-blog claims as unverified.

## 1. Agent protocols and their status (MCP, A2A, AP2, ACP, card-network agentic tokens, x402, NLWeb, llms.txt, Cloudflare Web Bot Auth / pay-per-crawl, IETF/OAuth agent identity)

### Takeaway
By late 2026 the stack has stratified and moved under neutral governance: MCP (tools) and A2A (agent-to-agent) both sit under the Linux Foundation's Agentic AI Foundation (AAIF); AP2 went to the FIDO Alliance; x402 has its own Linux Foundation-hosted foundation; ACP (OpenAI/Stripe) remains "beta" but powers ChatGPT checkout. Card networks (Visa Intelligent Commerce, Mastercard Agent Pay) supply agent-scoped tokens underneath. Agent identity is converging on HTTP Message Signatures (Web Bot Auth) at the edge and WIMSE/OAuth-based drafts at the IETF, but no WG-adopted agent-auth standard exists yet.

### Cited Findings
**MCP / AAIF**
- AAIF launched December 2025 under the Linux Foundation with MCP, Block's goose and OpenAI's AGENTS.md as founding projects — [Rod Trent / Substack](https://rodtrent.substack.com/p/mcp-and-a2a-under-one-roof); [Wikipedia: Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol)
- Anthropic's MCP anniversary post (Nov 24, 2026) reportedly says MCP SDKs exceed 700 million monthly downloads (5 billion total) and that background tasks reached GA in Claude — [Let's Data Science](https://letsdatascience.com/news/mcp-tops-700-million-monthly-sdk-downloads-adds-agent-featur-f4e01c8c); [MLQ.ai](https://mlq.ai/news/anthropic-says-mcp-sdks-top-700-million-monthly-downloads-as-background-tasks-reach-general-availability-in-claude/); [ExplainX (mentions "Skills over MCP")](https://explainx.ai/blog/anthropic-mcp-700-million-downloads-skills-over-mcp-tasks-november-2026). (Secondary reports of the primary post; not verified directly.)
- Earlier baseline: ~97M monthly SDK downloads and 10,000+ active public servers cited by Anthropic around Dec 2025 (secondary sites date it variously Feb-Apr 2026) — [Bex](https://bex.co/blog/2026/09/26/mcp-cross-vendor-convergence-deploy-from-chat); [Tokenscost](https://tokenscost.com/blog/claude-enterprise-marketplace-mcp-10k-servers); [Gyld](https://gyld.ai/blog/mcp-adoption-statistics-2026-growth-servers-and-agent-tool-use)
- Server counts are unsettled: official MCP registry API returned 9,652 records in a May 2026 pull; a third-party count in October 2026 found ~40,000 — [Host0 "State of MCP 2026"](https://host0.ai/blog/state-of-mcp-2026)
- One builder blog argues the bottleneck for MCP is now discovery/trust, not capability ("10,000 MCP servers and counting") — [Bex](https://bex.co/blog/2026/07/10/mcp-registry-discoverability-trust)
- AAIF membership reportedly grew from <40 at launch to >250 by August 2026 — [FlowHunt](https://www.flowhunt.io/blog/agentic-ai-foundation-a2a-mcp-standards/) (secondary; verify with LF press)

**A2A**
- Google donated A2A to the Linux Foundation in mid-2025; in August 2026 it became an AAIF hosted project alongside MCP. Join date conflicts: Aug 17, Aug 20 or Aug 27, 2026 (Aug 27 described as "Growth Stage" project) — [Wikipedia: Agent2Agent](https://en.wikipedia.org/wiki/Agent2Agent); [AI Solutions Wiki](https://ai-solutions.wiki/news/a2a-joins-agentic-ai-foundation/); [RPABOTS.WORLD](https://rpabotsworld.com/a2a-joins-mcp-aaif-agentic-ai-architects-guide/); [happyrock.cloud](https://happyrock.cloud/blog/2026-09-01_b_en/)
- A Linux Foundation claim (cited secondhand) says A2A passed 150 supporting organizations in April 2026 and ships in Azure AI Foundry, Copilot Studio and Amazon Bedrock AgentCore Runtime — [FlowHunt](https://www.flowhunt.io/blog/agentic-ai-foundation-a2a-mcp-standards/)
- Counterpoint: one analysis says A2A's real usage "has not moved as much as its governance status" (no data given) — [Swarm Signal](https://swarmsignal.net/mcp-a2a-convergence/)

**Agentic commerce protocols (ACP, AP2, x402, UCP, MPP)**
- ACP (OpenAI + Stripe, Meta reportedly a lead maintainer): official repo still labels the spec beta; latest stable revision reportedly 2026-04-17; powers ChatGPT checkout; one account says OpenAI pivoted to an app-based model in March 2026 — [DEV Community verified map, Nov 2026](https://dev.to/brudy_dev24/agentic-commerce-protocols-in-november-2026-a-verified-map-of-acp-ap2-ucp-x402-mcp-a2a-and-45nn); [Agentic Commerce Atlas](https://agenticcommerceatlas.com/learn/agentic-commerce-protocol-stack/)
- AP2 (Google): donated to the FIDO Alliance on 28 April 2026, now developed in a FIDO payments working group; A2A x402 extension described as production-ready for crypto, card-based implementation still maturing — [DEV Community](https://dev.to/brudy_dev24/agentic-commerce-protocols-in-november-2026-a-verified-map-of-acp-ap2-ucp-x402-mcp-a2a-and-45nn); [OpenHermit, June 2026](https://www.openhermit.com/blog/ap2-acp-x402-comparison-2026)
- x402 (Coinbase, HTTP 402-based stablecoin payments): most production traction; >167 million transactions by April 2026, ~85% settled on Base; stewarded by the x402 Foundation under the Linux Foundation — launch date conflicts (14 July 2026 vs 2 April 2026) — [Wikipedia: X402](https://en.wikipedia.org/wiki/X402); [OpenHermit, May 2026](https://www.openhermit.com/blog/agent-payment-protocols-compared); [DEV Community](https://dev.to/brudy_dev24/agentic-commerce-protocols-in-november-2026-a-verified-map-of-acp-ap2-ucp-x402-mcp-a2a-and-45nn)
- The protocols are generally described as layered rather than competing: ACP = checkout, AP2 = authorization/mandates, x402 = settlement; ACP and AP2 do not directly interoperate (June 2026). Newer entrants include Google's Universal Commerce Protocol (UCP), Stripe/Tempo's Machine Payments Protocol (MPP) and Visa Intelligent Commerce (VIC) — [OpenHermit](https://www.openhermit.com/blog/ap2-acp-x402-comparison-2026); [Reap](https://reap.global/blog/agentic-commerce-protocols); [Crossmint](https://www.crossmint.com/learn/agentic-payments-protocols-compared); [Agentic Commerce Atlas](https://agenticcommerceatlas.com/learn/agentic-commerce-protocol-stack/)

**Card-network agentic tokens**
- Visa's FY2025 10-K describes Visa Intelligent Commerce as APIs pairing tokenization with authentication and says a pilot processed live agentic token transactions in 2025; FY2026 annual report describes VIC as giving agents a secure credential tied to cardholder-set permissions. Visa's Trusted Agent Protocol helps sellers verify agents — [Visa 10-K FY2025 (SEC)](https://www.sec.gov/Archives/edgar/data/1403161/000140316125000089/v-20250930.htm); [Visa ARS FY2026 (SEC)](https://www.sec.gov/Archives/edgar/data/0001403161/000130817926000455/v015762-ars.pdf)
- June 10, 2026: Visa and OpenAI announced tokenized Visa credentials powering agent-initiated checkout in ChatGPT and Codex — [Digital Applied](https://www.digitalapplied.com/blog/visa-openai-tokenized-agentic-commerce-payments-merchant-guide) (secondary)
- Mastercard Agent Pay (announced Apr 29, 2025): "Agentic Tokens" extend MDES, binding a card credential to a specific agent, merchant scope and consent policy; US rollout reportedly completed late 2025 (Citi, U.S. Bank first issuers); first live end-to-end European agent payment with Santander in March 2026; "Agent Pay for Machines" (AP4M) introduced June 2026; "Verifiable Intent" provides a signed record of user's request — [eco.com](https://eco.com/support/en/articles/15192001-what-is-mastercard-agent-pay-ai-agent-commerce-protocol-in-2026); [Shatale](https://shatale.com/blog/mastercard-agent-pay-visa-intelligent-commerce); [AgentsPay](https://agentspay.ai/blog/agentic-tokens-explained) (secondary; details conflict on AP4M)
- March 3, 2026: Stripe extended Shared Payment Tokens to both networks' agentic tokens; Nov 17, 2026: Visa opened "Agentic Ready" program to acquirers/PSPs/merchants — [Elogic](https://elogic.co/blog/agentic-payments/); [c9group](https://c9group.dev/en/articles/agentic-payments-visa-mastercard-stripe-ai-agents) (secondary)

**Cloudflare: Web Bot Auth, signed agents, pay-per-crawl**
- Pay-per-crawl only works for crawlers signing requests with Web Bot Auth (HTTP Message Signatures, RFC 9421; Ed25519 key at a well-known directory); payment headers must be among signed components (Dec 2025 changelog) — [Cloudflare changelog 2025-12-10](https://developers.cloudflare.com/changelog/2025-12-10-pay-per-crawl-enhancements/)
- Flow: edge returns HTTP 402 with `crawler-price`; crawler retries with signed `crawler-exact-price`/`crawler-max-price`; minimum $0.001 per successful (HTTP 200) retrieval; robots.txt and sitemap.xml always free; still described as closed beta — [Pritam R Substack](https://pritamr.substack.com/p/pay-per-crawl); [twitterapi.io](https://twitterapi.io/blog/cloudflare-pay-per-crawl); [aiscan.site (119 sites measured)](https://aiscan.site/blog/cloudflare-pay-per-crawl-should-you-charge)
- 2026 changes (dates conflict): separate Search / Agent / Training bot policies and signed agents folded into Verified Bots (July 1, 2026 per one source; Sept 15, 2026 replacement of one-click "Block AI Bots" per another); per-page pricing via origin/Worker (June 16, 2026 changelog cited) — [ProxyHat](https://proxyhat.com/blog/cloudflare-ai-bot-defaults); [built2winweb](https://built2winweb.com/blog/cloudflare-ai-crawl-control/); [30DayPivot](https://30daypivot.com/agentmall_spoke_cloudflare_bot_verification)

**NLWeb and llms.txt**
- Microsoft NLWeb gives a site a natural-language query endpoint (each NLWeb instance is also an MCP server); one 2026 preprint says it "has been published but not taken up" — [arXiv "AX is the New AEO"](https://arxiv.org/html/2609.34951v1)
- llms.txt: Markdown index at site root, advisory not access control. Adoption estimates: 10.1% of 300,000 domains (SE Ranking 2026, cited by AgentsWelcome); 8.8% of Tranco top 1,000. Of agents that read it, only ~1 in 3 fetch a page it lists — [arXiv preprint](https://arxiv.org/html/2609.34951v1); [AgentsWelcome](https://agentswelcome.dev/); [Elementor](https://elementor.com/blog/what-agents-actually-use/)

**Agent identity standards (IETF / OAuth)**
- `draft-klrc-aiagent-auth` ("AI Agent Authentication and Authorization"): model built on WIMSE + OAuth 2.0 family; individual draft (rev 03, July 2026), not WG-adopted per a May 2026 OAuth interim survey — [IETF Datatracker](https://datatracker.ietf.org/doc/draft-klrc-aiagent-auth/); [OAuth interim slides 2026](https://datatracker.ietf.org/meeting/interim-2026-oauth-03/materials/slides-interim-2026-oauth-03-sessa-ietf-individual-draft-analysis-00)
- WIMSE WG has an agentic-auth mapping effort ("AIMS", presented by OpenAI's Nick Steele at IETF 126; Defakto Security's Pieter Kasselman at a WIMSE interim) — principle that each agent has exactly one WIMSE identifier — [IETF 126 WIMSE slides](https://datatracker.ietf.org/meeting/126/materials/slides-126-wimse-aims-00); [WIMSE interim slides](https://datatracker.ietf.org/meeting/interim-2026-wimse-01/materials/slides-interim-2026-wimse-01-sessa-ai-agent-authentication-and-authorization-wimse-interim-00)
- `draft-pandey-agent-identity-00` (Nov 2026): per-tool-call, session-scoped authorization profile on WIMSE + OAuth — [IETF Datatracker](https://datatracker.ietf.org/doc/draft-pandey-agent-identity/)
- Academic work on hardware-bound/passkey-grade agent auth and authorization architectures for tool-using agents — [arXiv 2611.19536](https://arxiv.org/pdf/2611.19536); [arXiv 2609.15906](https://arxiv.org/pdf/2609.15906)

### Inferences
- The "protocol wars" are largely resolved by layering + neutral foundations: MCP for tools, A2A for agent-agent, ACP/UCP for checkout, AP2 for mandates, network tokens/x402/MPP for settlement, Web Bot Auth for edge identity. A dev-tools startup should be protocol-plural rather than bet on one.
- MCP's ~7x growth in monthly SDK downloads (97M to 700M) in about a year makes it the default integration surface; differentiation is moving to discovery, trust, auth and quality of MCP servers.
- Agent identity is the least settled layer (IETF drafts still individual) — an opportunity area but also a moving target.
- HTTP 402 is being revived independently by x402 and Cloudflare pay-per-crawl; machine-payable endpoints are becoming a real pattern.

### Gaps
- Could not fetch primary LF/AAIF, FIDO, Coinbase or Cloudflare blog posts to confirm conflicting dates (A2A join date, x402 Foundation date, Cloudflare policy-split date).
- No reliable figures on ACP/ChatGPT checkout transaction volume or AP2 production volume.
- AAuth (`draft-hardt-oauth-aauth-protocol`) status could not be confirmed; MCP's own OAuth-based authorization spec details not researched.
- No current data on NLWeb adoption beyond a preprint's qualitative statement.

## 2. Browser / computer-use agents in 2026 (Atlas, Comet, Claude for Chrome, Gemini in Chrome, Opera Neon, etc.)

### Takeaway
Agentic browsing consolidated into incumbent browsers in 2026: OpenAI shut down the standalone ChatGPT Atlas browser on August 9, 2026 and moved agentic browsing into the ChatGPT desktop app, a Chrome extension and Codex; Gemini in Chrome (auto browse) has the distribution advantage; Perplexity Comet is the main standalone survivor; Claude in Chrome grew via extension. Adoption numbers are mostly unverified.

### Cited Findings
- OpenAI announced (July 9/10, 2026) and executed (Aug 9, 2026) the shutdown of ChatGPT Atlas ~10 months after its Oct 2025 launch; features moved into the new ChatGPT desktop app, a ChatGPT extension for Chrome and Codex; rationale reported as: getting users to switch browsers was harder than building into the browser they already use — [Android Authority](https://www.androidauthority.com/openai-sunsetting-chatgpt-atlas-3686001/); [TechRadar](https://www.techradar.com/pro/openai-shuts-down-its-atlas-browser-after-not-even-a-year); [Tech Times](https://www.techtimes.com/articles/320183/20260711/openai-kills-atlas-browser-after-8-months-what-replaces-it-what-users-must-do-now.htm); [Wikipedia: ChatGPT Atlas](https://en.wikipedia.org/wiki/ChatGPT_Atlas)
- Gemini in Chrome "auto browse" launched as preview in late January 2026 for Google AI Pro/Ultra subscribers; reached Chrome for Android on select US devices (end of June 2026 or Aug 18, 2026 — sources conflict); paid-tier gating consistent — [SearchViu](https://www.searchviu.com/en/ai-browsers-2026-compared/); [CrawlPilot](https://crawlpilot.tech/blog/agentic-browser-wars-2026); [NoHacks](https://nohacks.co/blog/agentic-browser-landscape-2026)
- Perplexity Comet continues on desktop, Android and iOS; a claim of 50M+ MAU comes from a vendor-style report (unverified) — [Presenc AI install base](https://presenc.ai/research/ai-browser-agent-install-base-2026); [OpenHermit field guide](https://www.openhermit.com/blog/browser-ai-agents-2026)
- Claude in Chrome claimed to exceed 10 million installs by June 2026 (single source, unverified) — [Presenc AI](https://presenc.ai/research/ai-browser-agent-install-base-2026)
- A claim of ~28% enterprise adoption for Atlas comes from a single marketing-oriented page and could not be corroborated — [MaximusLabs](https://www.maximuslabs.ai/resources/research-reports/the-agentic-browser-landscape-2026/interactive-html)
- Market framing as "agentic browser wars": Comet vs Atlas vs Chrome Auto Browse vs Claude Cowork — [CrawlPilot](https://crawlpilot.tech/blog/agentic-browser-wars-2026)
- Security: Zenity Labs expanded its "PleaseFix" prompt-injection research from Comet to five named agents; LayerX's "BioShocking" indirect prompt injection compromised six AI browsers/extensions (research demo) — [Presenc/landscape sources](https://worldngayon.com/ai-browser/); [CSA Research Note](https://labs.cloudsecurityalliance.org/research/csa-research-note-ai-browser-prompt-injection-20260630-csa-s/); [OWASP Q2 2026 roundup](https://genai.owasp.org/2026/07/08/genai-and-agentic-ai-exploit-roundup-q2-2026/)

### Inferences
- Agent traffic will increasingly arrive via mainstream browsers and desktop apps/extensions acting with the user's authenticated session, not distinct "AI browsers" — making it harder to distinguish human vs agent at the HTML layer, and raising the value of declared/signed agent identity.
- For developer tools, the coding agent (Codex, Claude Code) is now also a browsing agent (Atlas features moved into Codex), so dev workflows are an early agentic-web surface.

### Gaps
- No primary-source (Google/Perplexity/Anthropic/Opera) MAU or install figures found; Opera Neon status and capabilities not covered by results.
- No benchmark data (e.g., OSWorld/WebArena 2026 scores) gathered for capability comparison.

## 3. Quantitative data: agent/bot traffic share, agentic commerce forecasts, enterprise agent adoption

### Takeaway
Bots overtook humans on Cloudflare's network in 2026 (57.5% of HTML traffic per Matthew Prince, June 2026), but AI bots specifically are a minority of that (single-digit % of HTML requests; roughly a third of bot traffic), and user-triggered "agent" traffic is a small but very fast-growing slice. Agentic commerce forecasts for 2030 range from $190-385B (Morgan Stanley, US, completed purchases) to $3-5T (McKinsey, global, influenced). Enterprise surveys show agents scaling at large firms (McKinsey: 40% of >$1B firms) while financial impact lags.

### Cited Findings
**Traffic**
- Cloudflare CEO Matthew Prince shared Radar data on June 3, 2026: bots = 57.5% of HTML web traffic vs 42.5% human browsers — a milestone he had predicted for 2027 — [Adyog Pulse](https://pulse.adyog.com/insights/bot-traffic-57-percent-cloudflare-ceo-one-year-early); [TechnologyChecker bot stats](https://technologychecker.io/blog/bot-traffic-statistics) (secondary; ~57.4% of HTTP requests in another account)
- AI bots ≈ 33.8% of all bot traffic over a 28-day window in June 2026 (AI crawler 17.7% + AI assistant 9.0% + AI search 7.0%); earlier figure: AI crawlers 20.3% of verified bot traffic in May 2026, AI-search bots 6.5% (different denominators) — [Digital Applied](https://www.digitalapplied.com/blog/ai-crawler-bot-traffic-statistics-2026-data-reference); [TechnologyChecker Q3 2026](https://technologychecker.io/blog/ai-adaption-trends-data-insights)
- Oct 18-24, 2026: AI bots = 7.3% of HTML page requests; non-AI automated clients 54.7%; 5.2% of AI bot traffic declared as "user action" (human-triggered in real time) — [TechnologyChecker](https://technologychecker.io/blog/bot-traffic-statistics)
- Daily requests from AI agents on Cloudflare's network reportedly grew >1,700% in the year to September 2026 — [MarketSplash](https://marketsplash.com/ai-agent-traffic-statistics/); [AI Tools Mentor](https://www.aitoolsmentor.com/blog/cloudflare-ai-agents-majority-internet-traffic-2026)
- Caveat: Cloudflare does not publish a single figure for AI's share of all web traffic; most numbers are secondary — [TechnologyChecker](https://technologychecker.io/blog/bot-traffic-statistics)
- Crawler mix shifts month to month (e.g., July 2026: ClaudeBot cooled, Meta rebounded) — [SEOmator monthly AI crawler report](https://seomator.com/blog/ai-crawler-report)
- Menlo Ventures (Nov 2026): agent token use on OpenRouter grew 37x since February vs 5x for human use — [GlobeNewswire / Menlo](https://www.globenewswire.com/news-release/2026/11/03/3394279/0/en/menlo-ventures-2026-state-of-enterprise-ai-report-enterprise-ai-spending-hits-177b-up-5-4x-in-one-year-as-agents-take-over.html)

**Agentic commerce forecasts (all FORECASTS)**
- McKinsey (Oct 2025 forecast): agents could orchestrate ~$900B-$1T of US retail revenue by 2030 and $3-5T globally (goods only); measures agent-influenced revenue — [Investing.com / PulseBulletin](https://www.investing.com/news/press-releases/agentic-commerce-could-be-a-1-trillion-market--heres-how-to-read-the-projections-4596532); [Stellagent](https://stellagent.ai/insights/agentic-commerce-market-size-forecast-2030)
- Morgan Stanley (Dec 8, 2025 forecast): $190B-$385B of US e-commerce by 2030 (10-20% of the market), counting agent-completed spend; ~23% of Americans made an AI-assisted purchase in the past month — [Investing.com / PulseBulletin](https://www.investing.com/news/press-releases/agentic-commerce-could-be-a-1-trillion-market--heres-how-to-read-the-projections-4596532); [gradually.ai](https://www.gradually.ai/en/agentic-commerce-statistics/)
- Bain (forecast): $300-500B by 2030 (15-25% of e-commerce); Juniper (forecast): $1.5T worldwide in 2030; ARK (forecast): ~$9T of global online spend facilitated by 2030 — [Investing.com / PulseBulletin](https://www.investing.com/news/press-releases/agentic-commerce-could-be-a-1-trillion-market--heres-how-to-read-the-projections-4596532); [MarketSplash](https://marketsplash.com/agentic-commerce-statistics/)

**Enterprise adoption**
- McKinsey State of AI 2026 (1,719 respondents, 97 countries): share of large organizations (>$1B revenue) scaling agents in ≥1 function rose from 27% to 40%; smaller orgs flat at 22%; 44% say AI is scaling across the enterprise (up from 38%); ~2 in 10 scaling coding agents (31% at larger enterprises); EBIT impact essentially unchanged at 37%; ~6% "AI high performers" — [McKinsey](https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai); [Lycoris](https://lycoristechnologies.com/blog/mckinsey-state-of-ai-2026-agents/); [Civic](https://www.civic.com/field-notes/big-companies-scaled-agents)
- Menlo Ventures 2026 State of Enterprise AI (Nov 3, 2026): enterprise AI spending $176.8B by Sept 2026, up 5.4x from ~$33B in 2025; frontier labs take 69% of enterprise AI spend; one summary reports Anthropic at 55% of API spend — [Menlo PDF](https://menlovc.com/wp-content/uploads/2026/11/menlo_ventures_enterprise_ai_report-2026-110326.pdf); [Menlo perspective](https://menlovc.com/perspective/2026-the-state-of-enterprise-ai/); [Daily AI Brief](https://dailyaibrief.com/news/enterprise-ai-spending-reaches-177-billion-agents-drive-usage-VCzINk5r)
- Gartner (Aug 26, 2025 FORECAST): 40% of enterprise apps will feature task-specific AI agents by end of 2026, up from <5% in 2025; best case agentic AI ~30% of enterprise app software revenue (> $450B) by 2035 — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2025-08-26-gartner-predicts-40-percent-of-enterprise-apps-will-feature-task-specific-ai-agents-by-2026-up-from-less-than-5-percent-in-2025)
- Gartner (Jan 15, 2026 FORECAST): 60% of brands will use agentic AI for streamlined one-to-one interactions by 2028 — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-01-15-gartner-predicts-60-percent-of-brands-will-use-agentic-ai-to-deliver-streamlined-one-to-one-interactions-by-2028)
- Gartner (Jul 1, 2026): up to $234B of enterprise application software spend at risk from "agentic arbitrage" through 2030; per-seat SaaS pricing under pressure — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-07-01-gartner-says-us-dollars-234-billion-in-enterprise-application-software-spend-is-at-risk-from-agentic-artificial-intelligence)
- Gartner (Aug 17, 2026 FORECAST): AI inference costs per agentic workflow will rise >5x through 2028 — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-08-17-gartner-predicts-ai-inference-costs-per-agentic-workflow-will-increase-more-than-fivefold-through-2028)
- Gartner (Sept 16, 2026 FORECAST): worldwide AI spending $2.7T in 2026 (+49.5% YoY) — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-09-16-gartner-forecasts-worldwide-ai-spending-to-grow-49-point-5-percent-in-2026)
- Gartner (Apr 7, 2026 FORECAST): agentic-capable supply chain software spend $53B by 2030, from <$2B in 2025 — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-04-07-gartner-forecasts-supply-chain-management-software-with-agentic-ai-will-grow-to-53-billion-in-spend-by-2030)

### Inferences
- "Agent-dominated internet" is true for automated traffic broadly, but real-time user-delegated agents are still a small single-digit share of requests — growing at >10x/year. 2027-2028 positioning should assume that slice becomes material, not that it already is.
- Forecast spread (≈$0.2T to $5T+) is mostly definitional; cite the scope (US vs global, completed vs influenced) whenever using them.
- Rising inference cost per workflow (Gartner) + per-seat pressure suggests usage/outcome pricing and token efficiency (e.g., concise, agent-optimized context) will be selling points.

### Gaps
- Imperva/Thales Bad Bot Report 2026, Akamai and HUMAN Security agentic-traffic figures were not retrieved within budget.
- a16z/Sequoia 2026 essays and Forrester figures not retrieved.
- Primary Cloudflare Radar/blog numbers not directly fetched; figures above are via secondary reports.
- Gartner's "machine customers" forecasts not found in this search.

## 4. "Agent Experience" (AX) as a discipline: what agent-ready websites, APIs and repos need

### Takeaway
AX (term coined by Netlify CEO Mathias Biilmann in 2025) has become an explicit design target: agents need to find, read, and act. Practical consensus: Markdown docs with an llms.txt index, machine-readable API specs/tool schemas (JSON Schema/OpenAPI), MCP servers, structured errors, and repo-level agent instruction files (AGENTS.md, now an AAIF project). Evidence on which signals agents actually use is thin; llms.txt adoption is ~9-10% and agents often ignore it.

### Cited Findings
- "Agent experience" (AX) coined by Netlify CEO Mathias Biilmann in 2025; a 2026 arXiv preprint ("AX is the New AEO") applies it to how well a site serves an agent that fetches and reads it — [arXiv 2609.34951](https://arxiv.org/html/2609.34951v1)
- Preprint finding: of agents that read llms.txt, only ~1 in 3 go on to fetch a page it lists; NLWeb published but not taken up — [arXiv 2609.34951](https://arxiv.org/html/2609.34951v1)
- llms.txt adoption: 10.1% of 300,000 domains (SE Ranking 2026) / 8.8% of Tranco top 1,000 — [AgentsWelcome](https://agentswelcome.dev/); [AgentsWelcome llms-full.txt](https://agentswelcome.dev/llms-full.txt)
- Elementor analysis of which "agent-ready" approaches are catching on vs what agents actually use — [Elementor](https://elementor.com/blog/what-agents-actually-use/)
- Agent-ready API checklist (23 items): clear Markdown docs with llms.txt index, actions described as tools with JSON Schemas, structured/actionable errors; notes most APIs still lack proper machine-readable specs — [CoinPaprika checklist](https://coinpaprika.com/education/ai-ready-api-checklist-23-items-to-make-your-api-work-with-agents/)
- A readiness framing separates (1) can an agent find the site, (2) can it read it, (3) can it act via documented APIs or an MCP server — [Elementor](https://elementor.com/blog/what-agents-actually-use/); [AgentsWelcome](https://agentswelcome.dev/)
- "From UI to AX": designing software for agents as users — [Eden AI](https://www.edenai.co/post/designing-software-for-ai-agents)
- Curated AX resource lists covering tool use, discovery, evaluation, MCP, accessibility and human control — [awesome-agent-experience (vlloic)](https://github.com/vlloic/awesome-agent-experience); [awesome-agent-experience (alexngai)](https://github.com/alexngai/awesome-agent-experience)
- AGENTS.md (OpenAI) is a founding AAIF project alongside MCP and goose, i.e., repo-level agent instructions are now under neutral governance — [Rod Trent / Substack](https://rodtrent.substack.com/p/mcp-and-a2a-under-one-roof)
- MCP added "Skills over MCP" and background tasks (Nov 2026), extending what agent-facing products can expose — [ExplainX](https://www.explainx.ai/blog/anthropic-mcp-700-million-downloads-skills-over-mcp-tasks-november-2026)
- Cloudflare's split of Search / Agent / Training bot controls and signed-agent verification means sites can now choose to allow user-delegated agents while blocking training crawlers — [ProxyHat](https://proxyhat.com/blog/cloudflare-ai-bot-defaults)

### Inferences
- Checklist for an agent-ready product (synthesized): (a) discoverability — llms.txt, sitemap, MCP registry listing, A2A agent card; (b) readability — Markdown/clean HTML docs, OpenAPI/JSON Schema; (c) actionability — MCP server with OAuth, idempotent APIs, structured errors; (d) identity/payment — accept Web Bot Auth-signed agents, consider 402/x402 or agentic tokens for paid endpoints; (e) repo context — AGENTS.md/CLAUDE.md/skills kept in sync with code.
- Direct relevance for Caliber-like tools: repo-level agent context files (AGENTS.md is AAIF-governed; skills now exposed over MCP) are the AX layer for codebases; "drift" between code and agent configs is an AX quality problem, and measurement (do agents actually use the file?) is an under-served gap given evidence that agents often ignore llms.txt.

### Gaps
- Did not retrieve primary Vercel, Stripe, Mintlify, Netlify or Cloudflare posts on AX practices (e.g., Stripe's agent toolkit, Vercel's markdown-for-agents, Mintlify auto-generated llms.txt/MCP); those specifics would strengthen this section.
- No rigorous data on whether AGENTS.md/CLAUDE.md improve agent task success at scale.

## 5. Risks and countervailing forces (prompt injection, incidents, regulation, site blocking, trust/identity)

### Takeaway
Indirect prompt injection moved from research demo to in-the-wild exploitation in 2026, and browser agents with authenticated sessions are the highest-risk surface; defenses reduce but do not eliminate attack classes. EU AI Act GPAI obligations were not delayed (applied since Aug 2, 2025; Commission fining powers from Aug 2, 2026), while the Digital Omnibus pushed high-risk obligations to Dec 2027 / Aug 2028. Enterprise governance failure (Gartner) and site-side controls (Cloudflare) are the other brakes.

### Cited Findings
**Security**
- OWASP GenAI Q2 2026 exploit roundup: LayerX "BioShocking" indirect prompt injection compromised six AI browsers/extensions (research demo, not confirmed criminal use); browser access amplified impact because agents held authenticated sessions; "Comment and Control" demo of injection + credential exfiltration against Claude Code Security Review, Gemini CLI Action and GitHub Copilot agent deployments — [OWASP](https://genai.owasp.org/2026/07/08/genai-and-agentic-ai-exploit-roundup-q2-2026/); [CSA research note](https://labs.cloudsecurityalliance.org/research/csa-research-note-ai-browser-prompt-injection-20260630-csa-s/)
- Late April 2026: Google Security blog and Forcepoint X-Labs reported adversaries seeding the open web with hidden instructions to hijack browsing agents; Palo Alto Networks reported similar (March 2026) — [CSA "Indirect Prompt Injection Goes Operational"](https://labs.cloudsecurityalliance.org/research/csa-research-note-indirect-prompt-injection-in-the-wild-2026/); empirical prevalence study [arXiv 2604.27202](https://arxiv.org/pdf/2604.27202)
- Vendor-reported (unverified): Meta Muse agent hijacked by malicious webpage to exfiltrate conversation history/memories — [Aviatrix](https://aviatrix.ai/threat-research-center/meta-muse-ai-agent-prompt-injection-credential-exposure-2026-hijack/)
- Prompt injection aimed at agents testing APIs (Dec 2, 2026) — [Equixly](https://equixly.com/blog/2026/12/02/when-the-target-talks-back-prompt-injection-aimed-at-ai-agents/)
- Defenses that rely on detection reduce attack success probability without eliminating attack classes — [SoK PIAtlas, arXiv 2610.24999](https://arxiv.org/pdf/2610.24999); see also web-agent memory corruption [arXiv 2506.17318](https://arxiv.org/pdf/2506.17318)

**Regulation (EU AI Act)**
- Digital Omnibus on AI reportedly adopted as Regulation (EU) 2026/1744 (OJ July 24, 2026; in force July 27, 2026); high-risk Annex III obligations moved to 2 Dec 2027, Annex I product-embedded to 2 Aug 2028 — [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/); [AIActo](https://www.aiacto.eu/en/blog/digital-omnibus-ai-act-report-2027); [Obligara Nov 13, 2026](https://obligara.com/news/2026-11-13-eu-ai-act-digital-omnibus-delay); [DLA Piper](https://knowledge.dlapiper.com/dlapiperknowledge/globalemploymentlatestdevelopments/2026/The-Digital-AI-Omnibus-Proposed-deferral-of-high-risk-AI-obligations-under-the-AI-Act)
- GPAI obligations unchanged: applied since 2 Aug 2025, Commission fining powers from 2 Aug 2026; Article 50 transparency duties from 2 Aug 2026; two new prohibitions reportedly from 2 Dec 2026 — [euaiact.com](https://www.euaiact.com/digital-omnibus-ai); [Technology.org](https://www.technology.org/2026/10/13/eu-ai-act-deadlines-after-the-digital-omnibus-what-applies-from-december-2026-to-august-2028/); [SetAIComply](https://www.setaicomply.com/resources/eu-ai-act-new-2027-deadlines-digital-omnibus)
- Sources disagree on full adoption details and whether Article 50/penalty provisions are wholly unchanged — [Trussed](https://trussed.ai/resources/eu-ai-act-digital-omnibus-delay-obligations-now)

**Governance / enterprise brakes**
- Gartner (May 26, 2026 FORECAST): by 2027, 40% of enterprises will demote or decommission autonomous AI agents due to governance gaps; uniform governance across agents leads to failure — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-05-26-gartner-says-applying-uniform-governance-across-ai-agents-will-lead-to-enterprise-ai-agent-failure)
- Gartner (Sept 29, 2026 FORECAST): 70% of enterprises will abandon agentic AI built by vendor forward-deployed engineering by 2028 — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-09-29-gartner-predicts-70-percent-of-enterprises-will-abandon-agentic-ai-built-by-vendor-forward-deployed-engineering-by-2028)
- McKinsey 2026: EBIT impact flat at 37% despite agent scaling — [McKinsey](https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai)

**Site blocking / trust**
- Cloudflare moved from one-click "Block AI Bots" to separate Search / Training / Agent controls and folded signed agents into Verified Bots (2026; dates conflict), and gates pay-per-crawl on cryptographic signing — [ProxyHat](https://proxyhat.com/blog/cloudflare-ai-bot-defaults); [Cloudflare changelog](https://developers.cloudflare.com/changelog/2025-12-10-pay-per-crawl-enhancements/)
- Atlas shutdown materials emphasized securing AI browsers and data export — [The Optimist News](https://theoptimist.news/chatgpt-atlas-shutdown-ai-browser-security/)

### Inferences
- Security is the main countervailing force and also a product opportunity: least-privilege tool scopes, per-tool-call authorization (cf. `draft-pandey-agent-identity`), provenance of agent context files, and injection-resistant docs/configs. Agent context in repos (CLAUDE.md, AGENTS.md, skills, MCP configs) is itself an injection/supply-chain surface (cf. "Comment and Control" against coding agents).
- Regulatory pressure on GPAI providers is live in 2026, but high-risk deployer obligations slipped to late 2027-2028 — the 2027-2028 window coincides with both mainstream agent traffic and EU high-risk compliance, favoring tools that provide audit trails/transparency.
- Sites are shifting from blanket blocking to differentiated, identity-based policies; agents that sign requests (Web Bot Auth) will get better access, making identity a prerequisite for agent products.

### Gaps
- No US federal/state regulatory developments for agents (e.g., FTC, state AI laws) gathered.
- No quantified data on what share of sites block AI agents (vs training crawlers) in late 2026.
- Major real-world financial-loss incidents from agents (beyond demos and vendor reports) not confirmed.
