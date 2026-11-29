# Raven's Calculator

**Try it:** [kenedystatner.com/calc](https://kenedystatner.com/calc/)

![Raven's Calculator with the 3D showcase surface](docs/screenshot.png)

My friend Raven Perez and I always talked about an iPad calculator built for the people who actually use one in class: engineers, statisticians, economists and chemists. Every calculator app we tried either had a tiny generic keypad or broke the moment you put it next to your notes in Split View. So I built one with Claude as my coding partner, and named it after him.

**Created by** Kenedy Statner. **Co-creator:** Raven Perez, who inspired the app.

The main idea: it should work in any panel. Put it in half the screen, shrink it to a quarter, flip it, rotate the iPad. The layout changes to fit, and each window size remembers how you set it up.

## What it does

- **Subject keyboards:** Sci, Eng (complex numbers, SI prefixes), Units, Calculus and matrices, Stats, Finance and Chemistry, each with the symbols that subject needs.
- **Units that carry through the math:** `5[kN] × 2[m]` gives `10 kN·m`, and `25[°C] → [°F]` gives `77 °F`. Physical constants (g, c, h, G, R, ε₀…) carry SI units too, and results keep the units you typed (L, M, mol…).
- **Solvers:** equations, derivatives, integrals (including to infinity; divergent ones are reported instead of returning a wrong number), sums, min and max, all roots of a polynomial (complex ones included), eigenvalues, and differential equations: single, systems and second order.
- **Stats:** t, χ² and F distributions, t-tests, z-tests, χ² tests of independence and goodness of fit, one-way ANOVA, confidence intervals and regression.
- **Finance and econ:** PV, FV, PMT, NPV, IRR, CAGR, elasticity and inflation adjustment. Answers show the formula they used.
- **Chemistry:** molar mass from element keys, a reaction balancer with limiting reagent and yields, ideal gas law and dilution.
- **Graphing:** 2D with sliders and point finding, 3D surfaces with contours and cross-section slices, parametric curves and data plots.
- **Panels:** Calculator, Graph and Tools panels you can show, hide, swap and flip.
- **Your own variables:** make, edit and delete them from Tools → Vars or the Vars keyboard.
- **Custom keyboards:** show, hide and reorder the subject keyboards, or build your own from any keys plus ones you make up.
- **Works offline** once added to the Home Screen, with named worksheets you can export and import as files.

## Install on an iPad

Open [kenedystatner.com/calc](https://kenedystatner.com/calc/) in Safari, tap Share, then **Add to Home Screen**. It opens full screen and works without internet.

## Code

Plain HTML, CSS and JavaScript with no frameworks or build step. Open `index.html` to run it.

| File | What's in it |
| --- | --- |
| `core.js` | Math engine: parser, units, complex numbers, matrices, solvers, statistics, finance, chemistry |
| `calc.js` | Calculator panel: keyboards, history, worksheets, settings |
| `graph.js` | 2D, 3D and data graphing, sliders, the showcase surface |
| `tools.js` | Tools panel: data, periodic table, reaction balancer, loan and cash flow |
| `layout.js` | Panel layouts for each window size |
| `build.py` | Bundles everything into one offline-ready page in `dist/calc` for the website and the iPad app |
| `privacy.html`, `support.html` | Privacy policy and support pages (needed for the App Store) |
| `APP_STORE.md` | Step-by-step plan for publishing to the App Store |

Built with Claude.
