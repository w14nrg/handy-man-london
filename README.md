# Handy-Man London — GitHub Pages prototype

A fast static local handyman website with:

- 30 crawlable HTML pages
- local service pages for Hammersmith, Fulham, Kensington and Chelsea
- rule-based natural-language job predictor
- job-specific estimator for time, labour, materials, travel and parking
- IKEA / furniture assembly calculator
- postcode validation using Postcodes.io
- central pricing and job data in `assets/js/data.js`
- sitemap, robots.txt, schema markup, privacy and estimate terms
- optional secure Cloudflare Worker example for OpenAI classification

## Before launch

1. Replace the placeholder telephone, WhatsApp and email values in `assets/js/data.js` and the repeated contact links in generated HTML.
2. Confirm the real pricing values in `assets/js/data.js`:
   - first hour
   - additional half hour
   - half-day
   - full-day
   - urgent/evening multipliers
   - materials handling policy
   - VAT status
3. Review every job time and material range against real working experience.
4. Replace prototype parking bands with a maintained policy. Parking is an estimate, not a live bay tariff lookup.
5. Add real business details, insurance wording, photographs, reviews and completed project case studies.
6. Add a `CNAME` file containing `handy-man.london` after the domain is connected to GitHub Pages.
7. Configure Search Console, Bing Webmaster Tools and analytics only after the privacy policy is updated.

## Local preview

Run from this folder:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## GitHub Pages

Upload the contents of this folder to the repository root. In GitHub, enable Pages from the main branch/root folder. Absolute URLs are designed for the final custom domain.

## AI connection

Do not put an OpenAI API key in the static site. `api/cloudflare-worker-example.js` shows a server-side endpoint that returns structured job classification only. The controlled JavaScript pricing engine remains responsible for all prices.
