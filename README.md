# miniskynet.github.io

Personal portfolio of Desira Wijesundara, technical writer. Live at <https://miniskynet.github.io>.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Technical portfolio, styled like an API reference |
| `photography/index.html` | Photo gallery, fed by a Cloudflare Worker that proxies Instagram |
| `site.css` | The one shared stylesheet: design tokens, light/dark themes, all components |
| `site.js` | Shared behaviour: theme toggle, section highlighting, scroll reveal, stat count-up, tutorial video slots |
| `og-image.png` | 1200x630 social preview image |

## Tutorial videos

The "OPTIMO - product tutorial videos" card in `index.html` (search for `tutorial-videos`) has one slot per video:

```html
<li data-video="" data-title="Make a New Event Booking"></li>
```

- **Add a video:** paste its YouTube link between the quotes in `data-video=""`. Any YouTube link works (`https://youtu.be/...`, `https://www.youtube.com/watch?v=...`, or just the 11-character video ID). Unlisted videos work.
- **Empty slots are not shown.** If every slot is empty, the whole card stays hidden, so the card can be merged before the videos are ready.
- **Rename a video:** change the text in `data-title="..."`.
- **Add another video:** copy one `<li ...></li>` line and fill in both values. **Remove one:** delete its line.
- The card's "What it is" paragraph is the `<p>` just above the slots.

### Editing on GitHub in the browser

1. Open the repository and pick the right branch from the branch menu (top left of the file list).
2. Open `index.html` and click the pencil icon (Edit this file).
3. Press Ctrl+F in the editor and search for `data-video`.
4. Paste each link between the quotes, then click **Commit changes** and commit straight to that branch.
5. To publish: **Pull requests** > **New pull request**, base `main`, compare the branch > **Create pull request** > **Merge pull request**. The live site updates within a few minutes.

### Merge order for the pending branches

1. `past-tense-after-5dec` (merged automatically on 5 Dec by `.github/workflows/scheduled-merge.yml`)
2. `restore-original-guides`
3. `add-tutorial-videos` (add the links first, or merge it empty and add links on `main` later)

Each branch is built on the one before it, so merging a later one also brings in the earlier ones. This section can be deleted once all three are merged.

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

The Cloudflare Worker (`desira-instagram-gallery`) reads Instagram through the Facebook Graph API with a **System User token** from Meta Business settings (system user "GalleryAPI", app "Desira Photography Gallery"). The token is stored in the Worker as the secret `INSTAGRAM_ACCESS_TOKEN`, never in this repo.

Since 3 Dec 2026 the token is set to **never expire**, so nothing needs renewing.

- **Check it any time:** open <https://desira-instagram-gallery.desirasenal.workers.dev/api/token-status>. It should show `"valid":true` and `"expires":"never"`. The `"swap"` message ("No Facebook Page linked...") is expected and harmless: it only applies to other kinds of token.
- **If it ever shows `"valid":false`** (for example the token was revoked or the app's permissions changed):
  1. Go to business.facebook.com > Settings > Users > **System users** > GalleryAPI > **Generate token**. Don't click "Revoke tokens".
  2. App: Desira Photography Gallery. Token expiration: **Never**. Permissions: `instagram_basic`, `pages_show_list`, `pages_read_engagement`. Copy the token (it's only shown once).
  3. In Cloudflare: Worker > Settings > Variables and secrets > `INSTAGRAM_ACCESS_TOKEN` > Rotate, paste the token, deploy.
  4. Open the status page again.

While the token isn't working, the photo backup above keeps the gallery filled.

The Worker's code is copied in `tools/instagram-worker.js` for reference (deploy changes by pasting into Cloudflare's "Edit code"). It also has a daily cron trigger and a KV binding (`TOKEN_STORE`) that would swap an expiring user token for a non-expiring Page token. With the current System User token they do nothing and can be left as they are.
