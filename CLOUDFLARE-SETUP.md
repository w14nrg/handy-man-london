# Activate the live AI and booking system

## 1. Create the Cloudflare Pages project
1. Sign in to Cloudflare.
2. Open **Workers & Pages**.
3. Choose **Create application → Pages → Connect to Git**.
4. Select the GitHub repository containing this site.
5. Framework preset: **None**.
6. Build command: leave blank.
7. Build output directory: `/` (repository root).
8. Deploy.

The `/functions/api` files become same-origin API routes automatically.

## 2. Connect the OpenAI API securely
1. Create an OpenAI API key in the OpenAI platform.
2. In Cloudflare Pages open the project.
3. Go to **Settings → Variables and Secrets**.
4. Add a **secret** named `OPENAI_API_KEY`.
5. Paste the key and save.
6. Optional: add text variable `OPENAI_MODEL` with value `gpt-5-mini`.
7. Redeploy the latest deployment.

Never put the API key in `assets/js/config.js`, HTML, GitHub, or browser JavaScript.

## 3. Activate stored live bookings
1. In Cloudflare create a D1 database, for example `handyman-bookings`.
2. Run the SQL in `migrations/0001_bookings.sql` against the database.
3. In the Pages project go to **Settings → Bindings**.
4. Add a D1 binding with variable name `DB` and select the database.
5. Add a secret named `ADMIN_TOKEN` containing a long private password.
6. Redeploy.

The booking page will then use live availability and store submitted bookings. `/admin.html` accepts the private `ADMIN_TOKEN` to display booking records.

## 4. Add the domain later
When `handy-man.london` is ready, add it under the Cloudflare Pages project’s **Custom domains** section. Do not create a GitHub `CNAME` file while the domain is still parked.
