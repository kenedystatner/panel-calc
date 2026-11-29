# App Store assets (v1)

- `ravens-calculator-ipad13-01.png` … `-10.png`: iPad 13-inch screenshots, 2752 × 2064, upload in this order.
- `ravens-calculator-app-preview-ipad13-1.mp4`, `-2.mp4` and `-3.mp4`: three App Previews (Apple's maximum), 1600 × 1200, 26–29 s each, H.264, 30 fps, stereo AAC. 1: physics, engineering in Split View, statistics in Slide Over. 2: chemistry, graphing, finance. 3: data lists with a fitted line, a 3D saddle with contours and a slice.
- `ravens-calculator-icon-1024.png`: the RC logo as the 1024 × 1024 app icon (no transparency).

All listing text (name, subtitle, description, keywords, privacy answers, review notes) is in the listing kit doc.

- `rc-logo-make.py` + `rc-logo-paths.json` (icon) / `rc-logo-paths-small.json` (transparent small mark): source for the RC logo. `python3 rc-logo-make.py rc-logo-paths.json out.png` (add `none` as a third argument for a transparent background).
- `rc-mark-transparent-512.png`: transparent RC mark.
