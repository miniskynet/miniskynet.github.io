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
