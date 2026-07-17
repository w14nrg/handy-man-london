# Handy-Man London — materials and fixed-quote build

This build adds an itemised materials workflow to the conversational AI estimate.

## Customer flow

- Describe one or several jobs in normal language.
- Answer the practical fitting questions one at a time.
- For each main product, choose whether it is already owned, customer-selected, supplied as an exact item, or selected with help.
- Enter a product name, model, product link, price, delivery charge, preferences and compatibility status where relevant.
- Review labour, consumables, supplied items, delivery, sourcing/handling, travel and parking separately.
- Continue to an itemised quote page and then into booking.

## Quote statuses

- `Guide estimate`: some product, access, parking or compatibility details are still uncertain.
- `Review required`: the job, location or product needs manual/specialist checking.
- `Fixed quote ready`: the selected products and practical details are complete and there are no review flags.

The fixed total uses the top of the consumables and parking allowance so it does not understate the amount that would be charged.

## Live AI

The website calls:

`https://handy-man-london.nicholas-griffith-uk.workers.dev/ai-survey`

Replace the Cloudflare Worker code with the separately supplied `worker-materials-v4.js` file.

## Payment readiness

The quote page contains a secure-payment action that stays hidden while `checkoutApi` is blank in `assets/js/config.js`. Payment should only be activated after a server-side quote store and Stripe Checkout endpoint are connected. Never put a Stripe secret key in the website or GitHub.
