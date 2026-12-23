# PaidUp

Turns scattered payment proof into one clear page a buyer can answer: confirm it, say what's missing, or promise a payment date. Claude reads the invoices and chats. PaidUp stores the case, hosts the buyer page and tracks promised dates. **There is no AI inside this app and no AI key.**

## How it fits together

```
Supplier + Claude ──MCP──> /api/mcp ─┐
Supplier in browser ───────────────> lib/service.ts ──> Postgres functions ──> tables + history
Buyer on a phone ──> /p/<token> ─────┘
```

- `supabase/migrations/` holds the tables, business rules and access control. Every write is one database transaction that also logs history.
- `lib/service.ts` is the only code that changes a case. The web app and MCP both use it.
- `lib/mcp.ts` defines the nine MCP tools.
- `app/(app)` is the supplier's app, `app/p/[token]` is the buyer's page.
- `proxy.ts` refreshes the sign-in session (Next.js 16's name for middleware).

## Set up (about 15 minutes)

Needs Node 20.9 or newer, a free Supabase project and a free Vercel account.

1. **Install:** `npm install`
2. **Supabase:** create a project at supabase.com. In **SQL Editor**, run `supabase/migrations/20261223000001_init.sql`, then `20261223000002_rules.sql`, then `20261223000003_reminder_interest.sql`. Each must finish without an error. (Or: `npx supabase link`, then `npx supabase db push`.)
3. **Sign-up emails:** in Supabase, under Authentication, turn off email confirmation for the demo. Otherwise add `https://YOUR-APP/auth/callback` to the allowed redirect URLs.
4. **Settings file:** copy `.env.example` to `.env.local` and fill it in from Supabase's API key page.
5. **Demo data:** `npm run seed`. Safe to repeat; it replaces only its own five fictional cases. `npm run seed -- --reset` also clears other cases in the demo account, which is useful between video takes.
6. **Run:** `npm run dev`, then open http://localhost:3000.

## Google sign-in (optional)

The **Continue with Google** button appears by itself, within a minute, once Google is switched on in Supabase. There is nothing to add to `.env.local`.

1. In Supabase, open **Authentication > Sign In / Providers > Google** and copy the callback URL it shows.
2. In [Google Cloud Console](https://console.cloud.google.com), create a project and set up the OAuth consent screen (Google Auth Platform): app name PaidUp, audience **External**.
3. Create an OAuth client of type **Web application** and add the callback URL from step 1 as an authorised redirect URI.
4. Paste the client ID and secret into the Supabase Google page, enable it and save.
5. In Supabase, open **Authentication > URL Configuration**. Set the Site URL to your live address, and add `http://localhost:3000/auth/callback` and `https://YOUR-APP/auth/callback` to the redirect URLs.
6. In Google, **publish** the app. While it is in testing, only the test users you list can sign in.

New Google users are asked for a business name once, at `/welcome`.

## Deploy

1. Push this folder to a GitHub repository and import it in Vercel, or run `npx vercel --prod`.
2. In Vercel, add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_APP_URL` (your live address) and `CRON_SECRET`.
3. **Redeploy after changing any of these.** The `NEXT_PUBLIC_` ones are fixed at build time.
4. Make sure Vercel's Deployment Protection is off for production, or judges and Claude will see a Vercel login page.
5. Sign in on the live app, create a connection link under Connect Claude, and check it: `npm run mcp:smoke -- "https://YOUR-APP/api/mcp/pu_..."`

## Connect Claude

1. In PaidUp, open **Connect Claude**, choose **Create link** and copy it. It is shown once.
2. In Claude, open **Settings > Connectors > Add custom connector**.
3. Name it PaidUp, paste the link and add it. Leave the OAuth fields empty.
4. In a new chat, check PaidUp is on, then describe an unpaid invoice.

Clients that send headers can use `/api/mcp` with `Authorization: Bearer pu_...`.

| Tool | What it does |
|---|---|
| `create_case` | Creates a private draft from what Claude extracted, with a drafted reminder |
| `list_cases` | Filters by status, buyer, overdue, invoice date or promised date |
| `get_case` | Everything about one case |
| `update_case` | Edits details; never the status |
| `add_evidence` | Adds one item, private by default |
| `generate_share_link` | Turns on and returns the buyer link |
| `record_promise` | Logs a date the buyer gave by phone or chat |
| `get_buyer_responses` | What the buyer answered |
| `get_payment_summary` | Totals, overdue, upcoming and missed promises |

## Rules worth knowing

- A chat added by Claude is always private until a person shares it in the app.
- Once the buyer confirms or promises, the invoice number, amount and currency are locked.
- A buyer confirming is not a payment. Only the supplier records money, in the app.
- Late interest is optional and simple: yearly rate / 365 on whatever was unpaid each day after the due date. It is an estimate for the supplier, and the buyer page never shows it.
- The reminder is a draft. The supplier copies it, or opens it in WhatsApp or email, and sends it.
- Missed promises are detected on every read and by a daily job at 00:05 India time.

## Known limitations

- The connection link contains its key, because Claude's simple connector form takes only a link. It can be revoked under Connect Claude, but it can appear in hosting logs. Move to OAuth before real customers.
- There is no "forgot password" yet. It needs an email provider (SMTP) connected in Supabase.
- With email confirmation off, nobody proves they own the address they sign up with. Connect SMTP and turn it back on before real customers.
- PaidUp sends no emails or messages. The supplier shares the link.
- "Today" is India time for everyone.
- Anyone holding a buyer link can answer it, and the name they type isn't verified.
- Files are limited to 4 MB (PDF, PNG, JPG, WebP) and are not virus-scanned.
- Lists load up to 1,000 cases per supplier.
- Totals in different currencies are kept separate, not converted.
