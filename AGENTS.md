# Marketing AI Platform — agent handoff

Owner: Filippo Quadrelli. Private commercial project. Keep required infrastructure subscriptions at EUR 0; never activate paid tiers or paid advertising without explicit authorization. Use a single shared codebase for businesses across industries, including Spiaggia 55 Bellaria. Read README, docs and migrations before changes. Verify live resources, do not duplicate them. Commit tests and changes and distinguish verified work from planned work.

## Architecture
Cloudflare Workers hosts app, API, MCP and scheduled jobs. Supabase PostgreSQL/Auth/Storage primary in Frankfurt, project aaqawcgyallmpecwavpw. Cloudflare account already has unrelated athletedata-free Worker; do not modify it. Appwrite passive fallback phase two; no simultaneous independent writes. Implement versioned idempotent outbox, deletions, lag monitoring, controlled failover and failback; auth passwords/sessions not automatically portable. No Appwrite access yet.

## Product
Multi-tenant owner/admin/editor/viewer roles; catalog and PDF/CSV/JSON tariffs (verify prices), campaign drafts/approval/publication, prompts, roadmap, CRM with consent and opt-out, analytics, graphics, responsive PWA and public active campaigns per workspace. AI providers Workers AI, OpenRouter, Groq, Gemini, OpenAI-compatible endpoints and Ollama with explicit free-model allowlist, limits and manual template fallback. MCP scoped to tenant and authenticated; do not send customer PII to AI by default. No fake discounts or urgency. Publishing external campaigns requires confirmation and permissions. Coach Monday mornings, existing separate ChatGPT automation. Backup source/data, support agent changes from PC and iPhone.

## Engineering
Use least privilege and RLS, never expose service credentials. Test isolation, escalation, consent, publication and quota behavior. No secret/customer data in Git. Small commits, no force push, update status and roadmap. Original private PWA remains separate: https://spiaggia55-marketing-studio-2027.area-di-lavo-3477.chatgpt.site/ . Source import still pending.
