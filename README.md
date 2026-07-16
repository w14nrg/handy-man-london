# Handy-Man London v2

Complete static website plus Cloudflare Pages Functions for AI classification, live availability and booking storage.

## Public contact controls
Phone, email and WhatsApp are intentionally blank in `assets/js/config.js`. Their buttons are hidden automatically. Add only the dedicated Handy-Man London details when available.

## Recommended deployment
Connect this GitHub repository to Cloudflare Pages so the `/functions` endpoints run. GitHub Pages can preview the static site but cannot store bookings or protect an OpenAI API key.

## Cloudflare bindings and secrets
1. Create a D1 database and bind it as `DB`.
2. Run `migrations/0001_bookings.sql`.
3. Set secret `ADMIN_TOKEN`.
4. Optional AI: set secret `OPENAI_API_KEY`.
5. Optional AI model variable: `OPENAI_MODEL` (default `gpt-5-mini`).

The OpenAI key is read only by the server-side function and must never be added to browser JavaScript or committed to GitHub.

## Admin
Open `/admin.html` and enter the `ADMIN_TOKEN` to view booking records. This page is not linked from the public navigation.

## Domain
`CNAME` is set to `handy-man.london`. If Cloudflare Pages is used, add the custom domain in Cloudflare and keep the repository as the source.

