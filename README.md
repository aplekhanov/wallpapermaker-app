# Wallpaper Maker website

The website of the app [Wallpaper Maker](https://apps.apple.com/app/id1561718371): https://wallpapermaker.aplekhanov.com

| Path | Job |
| --- | --- |
| `public/` | The site: landing page, `/privacy/`, `/support/`. Plain HTML, CSS and JavaScript, no build step. |
| `public/assets/scenes.js` | Draws the wallpapers Dunes and Milk Waves with WebGL. The shapes and the color rules are the ones of the app. |
| `public/assets/site.js` | The editor on the first screen, the gallery, the words and the blur. |
| `index.html`, `privacypolicy/` | Only for the old address on GitHub Pages. They lead to the new one. App versions up to 2026.1 link to `privacypolicy/`, so keep it. |

## Publish

```sh
npx wrangler deploy
```

This puts `public/` on Cloudflare. A merge into `master` changes only the old address on GitHub Pages.

The font files are Latin subsets of SN Pro, Source Serif 4 and Roboto Mono (SIL Open Font License 1.1).
