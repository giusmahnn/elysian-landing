# Elysian Farms & Resort – Landing Page
Plain HTML + CSS + vanilla JS. The Elysian Journal and Gallery read content directly from Sanity's public Content API in the browser.

## Update prices / payment details
Edit **`js/data.js`** only. `null` shows "₦ Price to be announced". Numbers are auto-formatted as ₦ everywhere. Payment fields (`deposit`, `instalmentFrequency`, `duration`, `finalPaymentDeadline`) show the "Contact our team…" fallback until filled. WhatsApp messages are in the same file.

## Replace images
Same-named files in `assets/images/<section>/` (extracted from the brochure and optimised). Logo: `assets/logo/elysian-logo.png`. Update width/height attributes in `index.html` if the ratio changes. `assets/images/hero/design-wireframe-reference.jpeg` is a reference only.

## Test locally
`python3 -m http.server 8000` then open http://localhost:8000

Valid enquiries redirect to `thank-you.html`. That page contains the Meta Pixel Lead event and a WhatsApp link; the form details are carried in session storage for the link and are not submitted to a server. Verify the Lead event in Meta Pixel Helper after deployment.

## Deploy
Upload the folder to Netlify, Vercel (static), GitHub Pages or cPanel. Keep the canonical URL and absolute `og:image` URL in `index.html` aligned with the live domain. After deployment, verify the site in Google Search Console and submit `/sitemap.xml`.

### Publish a Journal post
Create and publish a **Journal Post** in Sanity Studio. The Journal at `/blog/` lists all published posts, detail links open `/blog/post.html?slug=<slug>`, and the homepage shows the five latest. Content is loaded directly from the public Sanity dataset; no API token or rebuild webhook is required. Add each site origin (for example `https://elysianfarmsandresort.agrolocale.com` and the current dev-tunnel origin) under **Sanity Manage > API > CORS origins**, with credentials disabled. Article pages are client-rendered, so search engines that do not execute JavaScript may not index the full article content.

### Publish a Gallery event
Create and publish a **Gallery Event** in Sanity Studio, choose its category, and add its cover image and gallery images. The `/gallery/` page groups events by category; selecting a category opens all of its event photos in a modal. The homepage shows up to five most recently updated categories. No API token or rebuild webhook is required; the gallery uses the same Sanity CORS origins as the Journal.

## Outstanding placeholders
All land, building, cottage prices; payment plan details; Privacy Policy and Terms pages; social media URLs; separate wireframe-style hero (the brochure entrance photo is used); landmark/amenity photos are brochure imagery (illustrative).
