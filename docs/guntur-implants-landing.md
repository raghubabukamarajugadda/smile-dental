# Guntur implant campaign landing page

Preview route: `/lp/guntur-dental-implants.html`

- English: `?lang=en`
- Telugu: `?lang=te`
- Uses the website's existing logo, doctor and treatment images.
- Clinic phone: +91 81497 81447 (existing Guntur branch listing).
- Direct call and map buttons work without any external form service.
- The callback form is disabled when the private receiving webhook is not configured. It never claims success until the server confirms that the receiver accepted the same submission ID.
- The page is marked noindex during review. No production route, site-wide layout, or current ad is changed.

## Preview / deployment

Deploy this feature branch to the existing Vercel project as a preview. Review both language versions and mobile display. Don't use a Vercel-authenticated preview URL as a paid ad destination; use the clinic's public HTTPS production URL after approval and merging.

## Enable secure callback submissions

Set private server environment variables in Vercel for the desired environment:

- `IMPLANT_LEADS_WEBHOOK_URL`: a clinic-controlled HTTPS receiving endpoint (for example, a dedicated n8n workflow that writes to a private Website Leads sheet).
- `IMPLANT_LEADS_WEBHOOK_SECRET`: unique random token, at least 32 characters (do not place in source control).

Configure the receiving workflow to check the Bearer header, deduplicate by `id` (text), store only needed contact details and attribution in private storage, and return JSON `{"accepted":true,"id":"<same-id>"}` **after** durable storage. The server sends a UUID, UTC submission time, form/source, language, name, phone, consent and UTM/ad attribution. Keep the manual follow-up fields separate from imported source fields. Never expose the webhook URL/secret or store contact data in a public repository. Add receiver-side throttling/form-abuse protection, and complete a real end-to-end test with synthetic contact details before enabling paid traffic.

## Website advertising and tracking

No Pixel/dataset was returned by the associated Meta ad-account lookup. Configure a permitted data source and obtain appropriate privacy/consent review before adding tracking. This page does not send names, numbers, clinical details or healthcare-related form activity to Meta. No conversion event is fired on clicks or unconfirmed submissions. A separate ad set should be created paused only after the public URL, lead capture and allowed tracking are verified. Keep the existing Instant Form ad set and budget unchanged. Suggested URL parameters: `utm_source=meta&utm_medium=paid_social&utm_campaign=guntur_implants_website&utm_content={{ad.name}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}`. Use different `lang` parameters for Telugu and English creative variants.
