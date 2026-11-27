# Publishing Panel Calc to the App Store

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

## 2. Create the iPad app with Capacitor

```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/filesystem @capacitor/share
npx cap init "Panel Calc" com.kenedystatner.panelcalc --web-dir dist/calc
npx cap add ios
npx cap sync ios
npx cap open ios
```

Every time the code changes: `python3 build.py && npx cap sync ios`.

## 3. Xcode settings (App target)

| Setting | Value | Why |
| --- | --- | --- |
| Supported destinations | **iPad only** | Built for iPad; skips the iPhone screenshot requirement |
| Requires Full Screen | **Off** (`UIRequiresFullScreen` = NO) | Allows Split View, Slide Over and Stage Manager, which is the whole point |
| iPad orientations | All four | Rotating must work in every panel size |
| `ITSAppUsesNonExemptEncryption` | NO | No custom encryption, skips the export questions |
| Status bar | Light content | Matches the dark UI |
| Display name | Panel Calc | |
| App icon | 1024×1024 PNG, no transparency | Make from `icon-512.png` artwork at 1024 |

## 4. Native features (helps with App Review guideline 4.2)

Apple rejects apps that feel like a website in a box. Panel Calc is a full offline tool, which is the strongest defense, and the native shell adds:

- **Share sheet export**: Worksheets → Export as a file uses the iOS share sheet (AirDrop, Files, Messages). The code is already in `calc.js` and switches to Capacitor's Filesystem + Share plugins inside the app. *Test this on a device first.*
- **Files import**: Worksheets → Import a file opens the iOS Files picker.
- **Apple Pencil Scribble** in every input, iPad keyboard shortcuts, full multitasking support.
- Worth adding later: a native **Home Screen widget** (last result or a quick-calc), which is the clearest "this isn't a website" feature.

## 5. App Store Connect listing

- **Name:** Panel Calc (check availability; fallback "Panel Calc: Subject Calculator")
- **Subtitle:** Engineering, stats, econ, chem
- **Category:** Education (secondary: Utilities)
- **Age rating:** 4+
- **Price:** your call (free is easiest for a first release)
- **Privacy:** "Data Not Collected"
- **Privacy policy URL:** https://kenedystatner.com/calc/privacy.html
- **Support URL:** https://kenedystatner.com/calc/support.html
- **Screenshots:** iPad 13-inch, 2752×2064 landscape. Five are ready in `docs/appstore/`.

**Description (draft):**

> Panel Calc is an iPad calculator built for the people who use one every day in class: engineers, statisticians, economists and chemists.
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

**Keywords:** calculator,scientific,engineering,statistics,units,graphing,3D,chemistry,finance,matrix

**Notes for the reviewer (paste into App Review Information):**

> Panel Calc runs entirely offline from files bundled in the app; it does not load a website. To see the main features: tap the keyboard tabs (Sci, Eng, Units, ∫ Mat, Stats, Fin, Chem), try 5[kN]*2[m] or mm(H2O), open the Graph panel's 3D tab, and open Tools → Chem to balance a reaction. Use Split View or Stage Manager to see the layout adapt to each window size.

## 6. Release checklist

- [ ] Enroll in the Apple Developer Program
- [ ] Create the app record in App Store Connect (bundle ID `com.kenedystatner.panelcalc`)
- [ ] Build in Xcode 26+, Product → Archive → upload
- [ ] TestFlight on both iPads: every keyboard, 3D, export/import, Split View sizes, offline
- [ ] Fill in listing, screenshots, privacy answers, URLs
- [ ] Submit for review
