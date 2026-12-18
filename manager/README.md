# Shop Manager (Android)

Manage pendant sales on joshfry.art from your phone: list pieces, take orders, ship, refund, discount codes, sales numbers.

- **Stripe** holds products, prices, payments, orders. It is the source of truth.
- **This repo** holds `shop.json` and photos in `img/shop/`. The website's Shop section reads `shop.json`. The app rewrites it from Stripe after every change. Don't edit it by hand.
- Test-mode keys write `shop-test.json` instead, so test pieces never show to buyers.

## Install

1. On the phone, open the latest release: https://github.com/joshfryart/website/releases (tag `manager-...`).
2. Download `ShopManager.apk` and open it. Android asks once to allow installs from your browser. Allow it.
3. Updates: install the newer APK over the old one. Your keys stay.

## One-time setup

### 1. Stripe restricted key
Stripe dashboard → Developers → API keys → **Create restricted key**. Start in **Test mode**. Set:

| Resource | Access |
|---|---|
| Products, Prices, Payment Links, Shipping Rates | Write |
| Checkout Sessions | Read |
| PaymentIntents | Write (shipped/tracking notes live here) |
| Refunds | Write |
| Coupons, Promotion Codes | Write |
| Balance, Balance Transactions | Read |
| Everything else | None |

The key cannot change your bank account or send payouts. If the phone is lost, delete the key in Stripe; nothing else is exposed.

When test mode works, make the same key in Live mode and paste it in Settings.

### 2. GitHub token
GitHub → Settings → Developer settings → Fine-grained tokens → **Generate**.
- Repository access: only `joshfryart/website`
- Permissions: **Contents: Read and write**
- Expiry: up to 1 year (the app tells you when it stops working)

### 3. In the app
Settings → paste both → **Save and test**. Branch: the branch GitHub Pages publishes from (blank = repo default).
More → Shipping → set the Canada rate.

## How selling works

- Each pendant is its own listing (one of a kind, stock 1). Group them by **Design** (mould).
- Each listing gets a Stripe Payment Link capped at its stock, so a piece can't sell twice. When it sells, Stripe switches the link off and the app marks it Sold on the site next time you open Pieces.
- Changing price or stock makes a new link and retires the old one (Stripe prices can't be edited).
- Archive instead of delete: Stripe keeps products that have prices. Past orders stay readable.
- Refunded and got the piece back? Open the piece → **Relist**.

## Building

GitHub Actions (`.github/workflows/manager-apk.yml`) builds on every push that touches `manager/`, and publishes the APK as a pre-release.

The signing key `manager/signing/manager.jks` is committed so every build installs over the last one. It only proves "same app as before" for sideloading. To use a private key instead, add repo secrets and set `SIGNING_KEYSTORE`, `SIGNING_PASSWORD`, `SIGNING_ALIAS` in the workflow.

## Moulds

The **Moulds** tab opens the mould maker (moved here from the Mærie app; source in `manager/mould-src`, built page in `app/src/main/assets/mould/index.html`). Formula → Shape → Save:
- **Save to phone**: insert STL, optional bottom half and post STLs, and a notes file, in Downloads › Shop moulds.
- **Share**: send the files to your slicer or computer.
- **Draft a shop piece**: returns the design name, formula and a 3D preview to the app as a hidden draft piece. Replace the preview with real photos of the painted pendant, set the price, then switch on Show in shop.

The Moulds tab also lists every design in the shop with pieces, sold count and formula, and drafts another piece from any of them.

Rebuild the page after editing `mould-src`: `cd manager && python3 mould-src/build.py mould-src/fonts app/src/main/assets/mould/index.html`
