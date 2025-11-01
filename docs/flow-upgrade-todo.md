# Forte Hacks Flow Upgrade Checklist

This document tracks the required upgrades that turn the platform into a Flow-native web3 product and position it for every Forte Hacks bounty and perk.

## 1. Wallet & Identity Foundation
- [x] Add Flow dependencies (FCL, types, Cadence tooling) to `package.json` *(installed @onflow/fcl stack on 2025-10-25)*
- [x] Create `src/flow/config.ts` to configure FCL for testnet and mainnet with Forte endpoints *(bootstrapped + wired via `src/main.tsx`)*
- [x] Build Flow auth hook/context that coexists with email login and stores Flow accounts in MongoDB *(FlowWalletProvider with automatic `/api/profile` sync)*
- [x] Extend `netlify/functions/me.ts` and `profile.ts` to return and update Flow wallet data *(Flow metadata now included in API responses)*
- [x] Update onboarding UI (login/register/navbar/profile) to surface Flow connection state + CTA *(Flow prompts added across navbar, login, register, profile)*

## 2. Forte Actions & Automation
- [x] Scaffold Cadence contracts for quiz streak badges, simulator rewards, and learning NFTs *(`cadence/contracts/ChainverseBadges.cdc` with mint/setup scripts added on 2025-10-25)*
- [x] Implement scheduled Forte Actions for portfolio rebalances and badge distribution *(scheduler queues intents + portfolio signals via `flow-actions-scheduler` on 2025-10-26)*
- [x] Add Netlify function (`netlify/functions/flow-actions.ts`) exposing secure server-side calls *(queues user automation intents with service-account readiness checks)*
- [x] Sync on-chain badges with front-end contexts (learning, simulator, profile) *(learning context now hydrates on-chain badges + simulator summary card added on 2025-10-26)*
- [x] Tag queued automations with structured metadata for analytics (`source` / `category`) *(server + client wired on 2025-10-25)*

## 3. Analytics & Data Fabric
- [ ] Stand up Dune dashboard queries using new Flow Cadence table schemas
- [ ] Integrate Find Labs Simple API for blocks/events/activity feeds
- [x] Surface analytics in-app via new `/analytics` route and widgets in Market Snapshot / News Insights *(home page + news sidebar wired to analytics preview on 2025-10-30)*
- [x] Automate nightly snapshots via Netlify scheduled function dumping metrics to MongoDB *(scheduled cron `analytics-snapshot-cron` forces snapshot refresh nightly as of 2025-10-30)*

## 4. Collector Intelligence (Beezie + ALT)
- [ ] Ingest Beezie marketplace listings via provided API/feeds and map to user collectibles
- [ ] Fetch ALT fair-market values per serial and persist in MongoDB
- [ ] Build Flex Gallery UI and social-share mode inside `Profile` page
- [ ] Ship Twitter alert bot (Beezie Claw Pull) via Netlify background function + X API

## 5. Sports & Fantasy Suite (aiSports, Dapper, MFL)
- [ ] Integrate aiSports `$JUICE` token, NFT minter, and escrow contract interactions
- [ ] Build Dapper data dashboard using Top Shot/NFL All Day/Disney Pinnacle APIs
- [ ] Create FastBreak companion game experience leveraging Flow account linking
- [ ] Implement MFL automation agent (delegation + 1v1 challenges) with Cadence scripts and UI hooks

## 6. KittyPunch & Token Economy
- [ ] Embed `$FROTH` quests and staking workflows into learning roadmap and simulator
- [ ] Support QuickNode RPC + Moonpay on/off ramp modals for funding actions
- [ ] Document token usage, contract addresses, and Forte Action templates in README and in-app help

## 7. Documentation & Storytelling
- [ ] Update `README.md` with Flow architecture diagrams, deployment instructions, and bounty mapping
- [ ] Add in-app explainer modals/videos for Forte Actions, badges, and partner integrations
- [ ] Prepare demo script, video storyboard, and social media posts (#ForteHacks + @flow_blockchain)

## 8. Ops, Perks, and Compliance
- [ ] Capture and securely store all partner API keys/secrets in `.env` + Netlify env vars
- [ ] Apply for QuickNode Startup credits and log intake status
- [ ] Request Moonpay Shipyard perks via Flow Discord/Telegram
- [ ] Schedule daily build-in-public updates and link Beezie/Find Labs/Dapper contributions

## 9. Live Trading & Market Experience
- [ ] Phase 0 · Foundations
	- [ ] Select real-money trading partner stack (Flow-friendly DEX/CEX, custody, on/off ramp) and draft compliance checklist
	- [ ] Finalize security review + data classification for trading flows (PII, payment, custody)
- [ ] Phase 1 · Identity & Access
	- [ ] Ship Flow-linked KYC verification flow (Forte ID + partner KYC API) gating live trading access
	- [ ] Extend session/profile schema to persist KYC + trading eligibility flags
	- [ ] Update front-end routing guards + CTAs to block/allow trading features based on eligibility state
- [ ] Phase 2 · Trading APIs & Functions
	- [ ] Stand up mainnet trading Netlify functions (order routing, account funding, withdrawal queues) with role-based safeguards
	- [ ] Introduce rate limiting, signature validation, and audit logging middleware shared across trading endpoints
	- [ ] Aggregate market data feeds (tickers, order books, trades, reference metadata) with WebSocket fan-out + historical storage
- [ ] Phase 3 · On-chain Settlement
	- [ ] Implement on-chain order settlement Cadence scripts (place/cancel/settle) and integrate with live trading UI
	- [ ] Wire Flow service account + signer utilities for settlement and custody operations
- [ ] Phase 4 · Product Experience
	- [ ] Build live order book + trade history UI with optimistic updates
	- [ ] Hook portfolio PnL, balances, and badge rewards to new trading events
	- [ ] Add compliance logging + monitoring dashboards for trading actions (audit trail, anomaly detection, alerting)
- [x] Replace simulator entry with Live Trading gate (skill quiz + skip option) and build new live trading page (orders, portfolio, Flow badges) *(landing + UI wiring shipped 2025-10-29)*
- [x] Remove legacy demo simulator routes/components post-migration *(simulator route retired + CTAs updated on 2025-10-29)*

## 10. Market Analytics Hub
- [x] Add intermediate journey card linking to Trading & Market Analytics dashboard *(new `/analytics` hub + roadmap CTA wired on 2025-10-29)*
- [x] Implement analytics dashboard (advanced charts, heatmaps, screener, on-chain stats, alerting) backed by new data services *(Flow network telemetry + scatter screener shipped via `analytics-dashboard` refactor on 2025-10-29)*
- [x] Persist insights and Flow automation metadata for analytics badges *(Mongo snapshot persistence + automation metadata in `analytics-dashboard` on 2025-10-29)*
- [x] Surface automation snapshot history in profile badges panel *(Netlify `analytics-history` endpoint + profile pulse card on 2025-10-29)*
- [x] Queue analytics badge awards via Flow automation intents *(auto-award pipeline wired through `analytics-dashboard` on 2025-10-29)*
- [x] Surface Flow badge awards in analytics + profile UI *(timeline + pulse card updated on 2025-10-29)*
- [x] Track minted badge recipients + cooldown state in Mongo *(queued/minted sets + telemetry wired on 2025-10-29)*

## 11. Developer Workspace & Automation
- [x] Add advanced journey card for in-browser coding workspace (Monaco/StackBlitz) with Flow Cadence templates and repo integration *(`/workspace` hub + roadmap CTA shipped 2025-10-29)*
- [ ] Enable VS Code connect flow (OAuth + remote tunnel) and repository scaffolding from the app
- [ ] Extend Flow scheduler/actions for developer badges (e.g., deploy_contract, automation scripts)

## 12. Expert Blockchain Lab
- [x] Add expert journey card for blockchain lab (contract deployment, Flow emulator controls, multi-chain integrations) *(`/lab` orchestration hub live 2025-10-29)*
- [ ] Build contract library + deployment wizard with Flow emulator and QuickNode/Moonpay integrations
- [ ] Define Flow actions/badges for blockchain deployments and partner tech contributions

> Keep this checklist updated after each milestone. When a task is completed, mark it with `[x]` and briefly note the PR or commit for reference.
