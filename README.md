# Chainverse Flow Trading Prototype

Modern Flow trading enablement experience built with Vite, React, Tailwind CSS, and Netlify Functions. The app guides learners through readiness streaks, KYC onboarding, and Flow wallet connection before unlocking live trading integrations.

## Highlights

- Progressive trading gate that blends quiz streaks, wallet checks, and compliance state.
- Flow wallet integration with badge discovery via Cadence scripts and Flow Access API.
- Netlify Functions (TypeScript) for authentication, profiles, trading KYC, analytics, and simulator data.
- Internationalization (English and Indonesian) with a centralized translation context.
- Responsive UI kit based on shadcn, Framer Motion, and custom roadmap components.

## Project Structure

```
cadence/                # Cadence contracts, scripts, and transactions
netlify/functions/      # Serverless API handlers (TypeScript, bundled with esbuild)
src/                    # React SPA (pages, contexts, hooks, components)
docs/flow-upgrade-todo  # Implementation roadmap and phase tracking
public/                 # Static assets served by Vite
```

Key entry points:

- Frontend bootstrap: `src/main.tsx`
- Trading gate UI: `src/pages/Trading.tsx`
- KYC flow: `src/pages/TradingKyc.tsx`
- Flow badge hook: `src/hooks/use-flow-badges.ts`
- Flow helper utilities: `netlify/functions/_flow.ts`
- Cadence badge script: `cadence/scripts/get_wallet_badges.cdc`

## Requirements

- Node.js 18+
- npm (ships with Node.js)
- Netlify CLI (`npm install -g netlify-cli`) for local functions/dev server
- MongoDB Atlas (or compatible cluster)
- Flow testnet account for badge and wallet operations

## Getting Started

```bash
git clone <repo-url>
cd 1041111038_PNBWDC
npm install
```

### Environment Variables

Create a `.env` file (see `.env.example` for guidance):

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB` | Database name |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth credentials |
| `RESEND_API_KEY` / `EMAIL_FROM` | Transactional email sender configuration |
| `OAUTH_REDIRECT_BASE` | Base URL for OAuth callbacks (e.g., `http://localhost:8888`) |
| `FLOW_ACCESS_NODE` | Flow Access API endpoint (defaults to testnet REST) |
| `FLOW_BADGE_CONTRACT_ADDRESS` | Address hosting the Chainverse badges contract |
| `FLOW_SERVICE_ACCOUNT_ADDRESS`, `FLOW_SERVICE_ACCOUNT_KEY_ID`, `FLOW_SERVICE_ACCOUNT_PRIVATE_KEY` | Service account credentials for transactions |

For production, configure the same variables via `netlify env:set`.

### Local Development

```bash
# start Vite dev server + Netlify Functions
netlify dev

# or run Vite only (functions proxied to production)
npm run dev
```

The default dev server runs on `http://localhost:8888` with functions proxied through Netlify CLI.

## Flow Setup

1. Ensure the badge Cadence script has access to your contract address (`FLOW_BADGE_CONTRACT_ADDRESS`).
2. Deploy/update the `ChainverseBadges` contract to Flow testnet if needed.
3. Link a Flow wallet through the UI to populate badges and readiness status.
4. The Cadence script expects Cadence 1.0 syntax; any new scripts should follow the same pattern as `get_wallet_badges.cdc`.

## Trading Gate Workflow

1. Maintain a readiness streak (quiz completion) of at least 3 days.
2. Connect a Flow wallet successfully.
3. Submit KYC via `/onboarding/kyc`; status is stored in MongoDB through `netlify/functions/trading-kyc.ts`.
4. Once compliance approves the user (`trading.tradingEnabled` + `kycStatus = verified`), the live trading CTA unlocks.

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Vite dev server |
| `netlify dev` | Vite + Netlify Functions (recommended for full-stack) |
| `npm run build` | Production bundle (`dist/`) |
| `npm run preview` | Preview production build locally |

## Deployment

The site is configured for Netlify:

```bash
npx netlify deploy --build --prod
```

The `netlify.toml` config bundles Cadence assets with each function. Ensure functions build successfully before deploying.

## Testing

Automated tests are not yet implemented. Recommended next steps:

- Add component/unit tests via Vitest and React Testing Library.
- Add integration tests for Netlify Functions (e.g., using Supertest).

## Troubleshooting

- **Flow badge errors**: confirm `FLOW_BADGE_CONTRACT_ADDRESS` is set and `/cadence/scripts/get_wallet_badges.cdc` is deployed with Cadence 1.0 syntax.
- **Mongo connection issues**: verify IP allow list and credentials in `MONGODB_URI`.
- **OAuth callback mismatches**: ensure `OAUTH_REDIRECT_BASE` matches your Netlify site or local Netlify dev URL.

## Roadmap

- Phase 1: KYC gating (complete).
- Phase 2: Trading order routing functions.
- Phase 3: Cadence settlement workflows.
- Phase 4: Live terminal UI and automation triggers.

See `docs/flow-upgrade-todo.md` for detailed tasks and progress.

---

Built with ❤️ by the Chainverse team. Contributions and feedback are welcome—open an issue or submit a PR if you spot improvements.
