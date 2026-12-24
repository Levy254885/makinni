# Makinni Furniture Kenya: handover (24 December 2026)

## Status
The source code is written. **It is not yet installed, production-built, connected or deployed.**
Package downloads were blocked in the build session, and no Firebase, Cloudinary, Paystack, Resend or Vercel access was available.

| Checked | Result |
|---|---|
| Order pricing, discounts, stock limits, phone format | 5 unit tests pass |
| Frontend and API code | Bundles with stand-ins for the missing libraries (syntax and local imports only) |
| 19 public routes at 360 to 1440 px | No page errors or horizontal overflow, using a stand-in router and test data |
| Real `npm install`, `npm run build`, `npm run typecheck` | **Not run** |
| Admin screens, API endpoints, Firestore rules, sign-in, uploads, payments, email | **Not tested** |

## Set up, in order
1. Unzip, then run `npm install`, `npm test`, `npm run build`, `npm run typecheck`. Fix anything reported. Commit `package-lock.json` and push to GitHub.
2. **Firebase:** create a project; enable Email/Password sign-in; create Firestore. Deploy rules: `npx firebase-tools deploy --only firestore --project YOUR_ID`.
3. In Firebase Authentication > Templates > Password reset, set the action URL to `https://YOUR-DOMAIN/reset-password`. Add your domain under Authorised domains.
4. **Vercel:** import the GitHub repository and add every variable in `.env.example`. Use a **Pro** plan: the free Hobby plan does not allow commercial sites. Redeploy after changing variables.
5. **First admin:** register at `/register`, then run `FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" npm run make-admin -- you@example.com`. Admin is at `/admin/login`.
6. **Cloudinary:** add cloud name, API key and secret. Uploads are signed, so no upload preset is needed.
7. **Paystack:** add the secret key and `SITE_URL`; set the webhook to `https://YOUR-DOMAIN/api/payments/webhook`; then enable it in Admin > Settings > Payments. Test with test keys first. M-Pesa must be active on the Paystack account. There is no separate webhook secret.
8. **Resend:** verify a sending domain, then set `RESEND_API_KEY`, `RESEND_FROM`, `ADMIN_NOTIFICATION_EMAIL`.
9. In `public/robots.txt`, make the Sitemap line a full URL.

## Acceptance test on the live site
Create a category and a product with photos, publish both, search and filter, add to cart, place a guest order, track it, pay with a Paystack test key, change the order status, send a custom inquiry with a photo, edit the homepage, and confirm a normal customer cannot open `/admin`.

## Needed from the client
Product names, prices, photos, sizes and materials; hero and category photography; logo; delivery zones and fees; delivery, returns, privacy and terms wording; About text; business hours; social links; approved testimonials.

## Known limitations
- The catalogue loads up to 500 published products and filters in the browser.
- Product page titles and tags are set in the browser, so WhatsApp link previews show only the generic site text. No social sharing image yet.
- Stock is deducted when payment is verified or staff confirm the order, not when it is placed.
- Refunds are handled in Paystack; the site does not issue them.
- Inquiry and order spam protection is basic rate limiting. Add Firebase App Check or a CAPTCHA if abused.
- Deleting a media image checks product use only, not homepage use.
- Images are reordered on the product form, not in the media library.

## Recommended next
Server-rendered product previews, App Check, and Firestore rules tests with the emulator.
