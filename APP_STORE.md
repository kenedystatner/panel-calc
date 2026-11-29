# Publishing Raven's Calculator to the App Store

The plan: wrap the existing app in a native iPad shell with **Capacitor**, so the same code runs on the website and in the App Store app. Everything is bundled inside the app, so it works fully offline and never loads the website.

## What you need

- A Mac with **Xcode 26 or later** (Apple requires it for all uploads).
- An **Apple Developer Program** membership as an individual ($99 per year). Your legal name appears as the seller.
- **Node.js 22+** on the Mac.
- An iPad for testing (TestFlight).

## 1. Build the web bundle

```bash
git clone https://github.com/kenedystatner/panel-calc
cd panel-calc
python3 build.py          # writes dist/calc (one offline page + icons + privacy/support pages)
```

## 2. The iPad app project (already set up)

The Capacitor project is in the repo under `ios/`, already configured (bundle ID `com.kenedystatner.ravenscalculator`, iPad only, multitasking on, all four orientations, home-screen name "Raven's Calc", version 1.0 build 1, RC icon, dark launch screen, `ITSAppUsesNonExemptEncryption` = NO, light status bar). Plugins: Filesystem and Share for worksheet export.

On the Mac:

```bash
git clone https://github.com/kenedystatner/panel-calc
cd panel-calc
npm ci                      # Capacitor + plugins
npm run ios                 # builds dist/calc, copies it into ios/, opens Xcode
```

Every time the code changes: `npm run ios` again.

## 3. In Xcode (one time)

1. Xcode → Settings → Accounts → **+** → sign in with your Apple ID (the developer account).
2. Click **App** in the left sidebar → target **App** → **Signing & Capabilities** → tick *Automatically manage signing* → **Team**: your name.
3. Plug in an iPad (or pick "Any iOS Device (arm64)") and press ▶ to test it on the iPad.
4. To upload: top bar device → **Any iOS Device (arm64)** → **Product → Archive** → in the Organizer window **Distribute App → App Store Connect → Upload**. Each new upload needs a higher build number (target App → General → Build).

| Setting (already done) | Value | Why |
| --- | --- | --- |
| Supported destinations | **iPad only** (`TARGETED_DEVICE_FAMILY` = 2) | Built for iPad; skips the iPhone screenshot requirement |
| Requires Full Screen | **Off** (`UIRequiresFullScreen` = NO) | Allows Split View, Slide Over and Stage Manager, which is the whole point |
| iPad orientations | All four | Rotating must work in every panel size |
| `ITSAppUsesNonExemptEncryption` | NO | No custom encryption, skips the export questions |
| Status bar | Light content | Matches the dark UI |
| Display name | Raven's Calc | The full name gets cut off under the icon; the store listing uses the full name |
| App icon | `ravens-calculator-icon-1024.png`, no transparency | |

## 4. Native features (helps with App Review guideline 4.2)

Apple rejects apps that feel like a website in a box. Raven's Calculator is a full offline tool, which is the strongest defense, and the native shell adds:

- **Share sheet export**: Worksheets → Export as a file uses the iOS share sheet (AirDrop, Files, Messages). The code is already in `calc.js` and switches to Capacitor's Filesystem + Share plugins inside the app. *Test this on a device first.*
- **Files import**: Worksheets → Import a file opens the iOS Files picker.
- **Apple Pencil Scribble** in every input, iPad keyboard shortcuts, full multitasking support.
- Worth adding later: a native **Home Screen widget** (last result or a quick-calc), which is the clearest "this isn't a website" feature.

## 5. App Store Connect listing

- **Name:** Raven's Calculator (fallback if taken: "Raven's Calculator for iPad")
- **Subtitle:** Engineering, Stats & Units
- **Category:** Education (secondary: Utilities)
- **Age rating:** 4+
- **Price:** your call (free is easiest for a first release)
- **Privacy:** "Data Not Collected"
- **Privacy policy URL:** https://kenedystatner.com/calc/privacy.html
- **Support URL:** https://kenedystatner.com/calc/support.html
- **Screenshots:** iPad 13-inch, 2752×2064 landscape. Ten are ready in `docs/appstore/v1/` (upload in order 01–10), plus three App Previews.

**Description (draft):**

> Raven's Calculator is an iPad calculator built for the people who use one every day in class: engineers, statisticians, economists and chemists.
>
> Every subject gets its own keyboard. Engineers get units, complex numbers and SI prefixes. Statisticians get distributions, t-tests and regression. Economists get PV, NPV, IRR and elasticity. Chemists get element keys, molar mass and a reaction balancer that finds the limiting reagent. You can also build your own keyboard from any keys you want.
>
> Units carry through the math: 5 kN × 2 m gives 10 kN·m, and 25 °C converts to 77 °F.
>
> Graph in 2D with sliders and point finding, or in 3D with contour lines and cross-section slices.
>
> And it works in any panel. Put it in half the screen next to your notes, shrink it to a quarter, rotate the iPad: the layout adapts, and each size remembers how you set it up.
>
> No account, no ads, no tracking. Everything stays on your iPad.
>
> Created by Kenedy Statner, with co-creator Raven Perez, whose idea inspired the app.

**Keywords:** calculator,scientific,engineering,statistics,units,graphing,3D,chemistry,finance,matrix

**Notes for the reviewer (paste into App Review Information):**

> Raven's Calculator runs entirely offline from files bundled in the app; it does not load a website. To see the main features: tap the keyboard tabs (Sci, Eng, Units, ∫ Mat, Stats, Fin, Chem), try 5[kN]*2[m] or mm(H2O), open the Graph panel's 3D tab, and open Tools → Chem to balance a reaction. Use Split View or Stage Manager to see the layout adapt to each window size.

## 6. Release checklist

- [x] Enroll in the Apple Developer Program
- [ ] Create the app record in App Store Connect (bundle ID `com.kenedystatner.ravenscalculator`)
- [ ] Build in Xcode 26+, Product → Archive → upload
- [ ] TestFlight on both iPads: every keyboard, 3D, export/import, Split View sizes, offline
- [ ] Fill in listing, screenshots, privacy answers, URLs
- [ ] Submit for review
