# miniskynet.github.io

Personal portfolio of Desira Wijesundara, technical writer. Live at <https://miniskynet.github.io>.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Technical portfolio, styled like an API reference |
| `photography/index.html` | Photo gallery, fed by a Cloudflare Worker that proxies Instagram |
| `site.css` | The one shared stylesheet: design tokens, light/dark themes, all components |
| `site.js` | Shared behaviour: theme toggle, section highlighting, scroll reveal, stat count-up |
| `og-image.png` | 1200x630 social preview image |

## Local preview

Open `index.html` directly in a browser. Everything works except the photography feed, which only answers requests from `https://miniskynet.github.io`.

## Notes

- Colours are set as CSS variables at the top of `site.css`. Every text/background pair meets WCAG AA contrast in both themes.
- The gallery endpoint returns `{ "items": [{ "id", "parentId", "caption", "mediaType", "mediaUrl", "permalink", "timestamp" }] }`. No Instagram token is stored in this repo.
- `404.html` is shown by GitHub Pages for any missing page. `sitemap.xml` and `robots.txt` help search engines find the pages.

## Photo backup (if Instagram stops working)

The photo page loads photos live from Instagram through the Cloudflare Worker. If that fails, for example because the Instagram access token has expired, the page automatically shows saved copies of the 46 selected photos from `photography/fallback/` instead, so the gallery is never empty. Visitors can't tell the difference, except that new Instagram posts won't appear until Instagram works again.

- **Changed which photos are selected** (`SELECTED` / `SELECTED_MOBILE` in `photography/index.html`)? Run `python tools/snapshot_gallery.py` from this folder and commit the changes in `photography/fallback/`, so the backup matches. Needs Instagram to be working at the time.
- **To check which source the page is using:** open the photo page, press F12, and look at the Console. "Instagram unavailable, using saved copies" means the backup is in use.

## Instagram access token

The Worker has no cron trigger, so its Instagram token is probably **not renewed automatically**. Long-lived Instagram tokens last 60 days. To renew it before it expires (the token must be at least 24 hours old and not yet expired):

1. In Cloudflare, open the Worker > **Settings** > **Variables and secrets** and note the name of the token secret. Secrets can't be viewed, so you need the current token from where you saved it, or generate a new one in the Meta developer dashboard (your app > Instagram > API setup > Generate token).
2. To extend the current token, open this in a browser with your token pasted in:
   `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=YOUR_TOKEN`
   It returns a new `access_token` valid for another 60 days.
3. Back in **Variables and secrets**, edit the token secret, paste the new token, and deploy.
4. Open the photo page and check the newest Instagram posts appear.

If the token does expire, nothing breaks: the backup above takes over, and you can generate a fresh token in the Meta developer dashboard whenever you like.
