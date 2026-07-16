# Handy-Man London — finished site

This repository contains the public website, the conversational estimate survey, the live booking form and Cloudflare Pages Functions.

## Contact details
Phone, email and WhatsApp remain blank in `assets/js/config.js`. Buttons stay hidden until dedicated Handy-Man London details are added.

## Static preview
GitHub Pages can display the website and the guided fallback survey, but it cannot run the protected AI or booking APIs.

## Live site
Connect the repository to Cloudflare Pages. Then add the `OPENAI_API_KEY` secret for live AI and a D1 database binding named `DB` for stored bookings. Full steps are in `CLOUDFLARE-SETUP.md`.

There is deliberately no `CNAME` file. Add the custom domain only after the domain and Cloudflare project are ready.
