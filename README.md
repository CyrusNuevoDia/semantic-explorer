# Open Semantic Zoom

Open Semantic Zoom is a Chrome extension that outlines the page you're reading in the browser's side panel. The outline is a tree of bullets in the style of an outliner such as Roam or Workflowy: the page is the top node, its sections sit under it, and each section opens into short points. A point opens into sourced bullets from the web, and the page node opens out into related pages. The panel never shows the page's own text, but clicking a section or a point scrolls the page to the text behind it.

An OpenAI model writes the outline, called with your own ChatGPT plan through Sign in with ChatGPT. You don't configure an API key, and the project runs no server.

Open Semantic Zoom is an independent open-source project. It isn't affiliated with or endorsed by OpenAI.

## Install

The extension isn't on the Chrome Web Store. You build it from source and load it unpacked. You need Chrome 120 or later and [mise](https://mise.jdx.dev), which installs the pinned versions of `bun`, `just`, and `node`.

If mise isn't activated in your shell, `bun` and `just` aren't on your path. In that case, prefix each command with `mise exec --`, as in `mise exec -- just build`.

To build the extension, follow these steps:

1. Clone this repository.
2. In the repository root, install the pinned tools:

   ```sh
   mise trust && mise install
   ```

3. Install the dependencies:

   ```sh
   bun install
   ```

4. Build the extension into the `apps/extension/dist` directory:

   ```sh
   just build
   ```

To load the extension, follow these steps:

1. In Chrome, go to `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**, and then select the `apps/extension/dist` directory.

After you rebuild the extension, reload it on the `chrome://extensions` page.

## Sign in

To sign in and outline your first page, follow these steps:

1. Open the page that you want to outline.
2. On the browser toolbar, click **Open Semantic Zoom**. If the button isn't on the toolbar, pin it from the browser's **Extensions** menu.
3. In the side panel that opens, click **Sign in with ChatGPT**.
4. In the tab that opens, approve the request on OpenAI's sign-in page. The tab closes, the browser returns to the page that you were on, and the panel outlines it.

Plan usage through Sign in with ChatGPT is for eligible ChatGPT plans. For more information about eligibility, see [OpenAI's article about Sign in with ChatGPT](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt). Every model request counts toward your plan's usage. If your account can't use the plan this way, or if you reach your usage limit, the panel shows a message that explains why and links to your usage settings on `chatgpt.com`.

## Use

After you sign in, each click of **Open Semantic Zoom** outlines the page in the active tab. While the panel is open, it follows the active tab. A page that has a saved outline shows that outline immediately. Any other page appears as a collapsed page node, with the page's own description under its title if it has one, and expanding that node outlines the page.

If the page is still loading its content when you click, for example behind a site's bot check or captcha, the panel waits for the content and outlines it once it appears. The panel waits up to 90 seconds for a check and up to 10 seconds for a page that is slow to render, and **Stop** ends the wait.

Every node in the tree has a dot. To expand or collapse a node, click its dot. A collapsed node's dot has a halo around it. You can also move through the tree with the arrow keys: Up and Down move between rows, Right expands a node, and Left collapses it.

### The outline

The tree has the following levels:

- **Page.** The top node is the page's title, with a one-sentence summary of the whole page that the outline request writes. Clicking the title scrolls the page to its top.
- **Sections.** Each section has a heading and a one-sentence gist. Sections arrive as the model writes them, and clicking a heading scrolls the page to that section and briefly highlights it.
- **Points.** Expanding a section asks the model for that section's points: up to 10 short statements, each tied to the blocks of text that it comes from. Clicking a point scrolls the page to those blocks. Sections open one at a time, because each one is its own request.
- **Explore.** Expanding a point, or any bullet under a point, runs a web search and adds 4 to 6 short bullets under it. Each bullet ends with a link to its source, titled with the source's own title, and the link opens in a new tab. While the search runs, the row shows **Searching the web…** and a **Stop** button. If you stop a search, click **Search again** to ask again.

Content images on the page, such as charts and screenshots, go to the model with the text, so a gist or a point can state what an image shows.

### Copy as Markdown

To copy a node and everything under it as Markdown, hover over its row and click the copy button at the end of the row, or select the row with the arrow keys and press Command+C (Ctrl+C on Windows and Linux). The copy includes every child that the panel has loaded, whether it is expanded or not, and sends no request. A page node starts with its title as a heading that links to the page, and its sections, points, and explore bullets follow as nested bullets.

### Zoom out to related pages

To find pages related to the one you're reading, collapse the page node. The panel runs one web search and adds the related pages as sibling page nodes after the current page, each with a title, a one-sentence gist, and its host. Related pages include what the page responds to, related writing by the same author, other views, primary sources, and later developments.

To open a related page, click its dot. The tab navigates to that page, and the panel outlines it. The page that you left stays in the trail of pages, collapsed, and its outline stays in the cache. If you go back with the browser's **Back** button, the panel restores that page's outline from the cache without a request. A page that you reach by following an ordinary link joins the trail, but the panel doesn't outline it until you expand its node.

### Settings

To open the settings, click the **Settings** button at the top of the panel. The settings replace the outline until you click the back arrow or press Escape, and contain the following controls:

| Control | What it does |
| --- | --- |
| **Model** | Selects one of the models that your account lists. Outlines are saved for each model, so after you change the model, the panel shows that model's saved outline or the collapsed page node. |
| **Effort** | Selects one of the reasoning efforts that the selected model offers. |
| **Speed** | Selects one of the service tiers that the selected model offers. **Default** is the standard tier, and a faster tier uses more of your plan's allowance. |
| **Font** and **Font size** | Set the panel's typeface, from a preset or any CSS font family that you enter under **Custom**, and its text size, from 14 to 28 pixels. |
| **Sign out** | Removes the tokens from the browser, sends OpenAI a request to revoke the refresh token, and clears the saved outlines and the trail. |

Changes to the model, effort, and speed apply to requests that start after the change. To write the current page's outline again with new settings, click **Regenerate** at the top of the panel.

## What the extension sends and stores

The extension can read any `http` or `https` page that you open, so the following sections state what leaves your browser and what stays in it.

### How the extension reads pages

A content script extracts the page's main text and its content images inside the page. The manifest doesn't declare the script. The panel injects it on demand, and only while the panel is open. The panel reads the page in the active tab each time you switch tabs, the tab loads another page, or the page changes its own URL. Reading a page sends nothing: the panel uses the extracted text to look up a saved outline.

### Requests to OpenAI

Model requests go to `api.openai.com` under your ChatGPT sign-in, and every request sets `store: false`. OpenAI's terms for your account govern what OpenAI does with a request. The following table lists each kind of model request, what starts it, and what it contains:

| Request | Starts when you | Contains |
| --- | --- | --- |
| Outline and gists | Click **Open Semantic Zoom**, expand a page node that has no outline, click **Regenerate**, or **Try again**, or open a page from the trail | The page's extracted text, cut to 300 characters for each block (600 when a long page without headings gets each gist from its own request), and up to 6 content images for each part of the page |
| Points | Expand a section | That section's text in full, with each code or table block cut to 400 characters, and up to 4 of its images |
| Explore | Expand a point or a bullet under it | The page's title and URL, the section heading, the bullets above the one you expanded, the text behind it, and up to 12 links from that text; it uses OpenAI's web search tool and attaches no images |
| Related pages | Collapse the page node | The page's title and URL, its section headings and gists (or its opening text if there's no outline yet), and links from the page; it uses OpenAI's web search tool and attaches no images |

The only model requests that contain the page's URL or title are explore and related-pages requests. Opening the panel, hovering, scrolling, and restoring an outline from the cache send no model request. An outline that you asked for can start again without a further click in two cases: if the tab redirects or reloads while the outline is in progress, the panel outlines the page that loads, and if you click **Open Semantic Zoom** before you sign in, the panel outlines the page after the sign-in completes.

While you're signed in, the extension also makes the following requests, which contain no page content:

- The panel fetches your account's model list from `api.openai.com` when the panel opens, and again when you open a page that has no saved outline and the list is more than a minute old.
- The service worker refreshes the access token on `auth.openai.com` when a request needs a token and the saved token is within a minute of expiry.

To send an image to the model, the panel downloads it from the image's own address without cookies and encodes it as a JPEG data URL of at most 1,024 pixels on its longest side. If that download fails, the content script reads the image from the page instead. So the browser contacts the hosts of the page's images, in addition to `auth.openai.com` and `api.openai.com`.

### What is stored

The extension stores the following data in its own storage in your browser profile:

- **Tokens.** The access and refresh tokens are in `chrome.storage.local`. The extension restricts that storage area to its own pages and service worker, so content scripts can't read the tokens.
- **Outline cache.** The cache holds up to 200 pages and removes the least recently used page first. Each entry is keyed by account, page URL without its fragment, a fingerprint of the extracted text, model, and prompt version. An entry holds the model's output for the page: headings, gists, points, explore bullets, related pages, and the block ranges that they point to.
- **Settings and model list.** The extension keeps your five settings and the last model list that it fetched for your account.
- **Sign-in records.** The extension keeps a random ID for this installation, the client ID that OpenAI issued to it, and the ID, email address, and name of the account that last signed in. The next sign-in sends that email address as a hint.
- **Session data.** A sign-in that is in progress, the latest toolbar click, and each tab's trail of up to 50 pages are in `chrome.storage.session`, which the browser holds in memory and clears when it closes.

Signing out removes the tokens, sends OpenAI a request to revoke the refresh token, and clears the outline cache, the model list, and the trails. The settings and the sign-in records remain until you remove the extension.

### Permissions

The following table lists the permissions that the manifest requests and the reason for each one:

| Permission | Why the extension requests it |
| --- | --- |
| `sidePanel` | Shows the panel. |
| `scripting` | Injects the content script into the tab that the panel follows, and checks whether that tab shows a PDF. |
| `storage` | Keeps the data that the preceding section lists. |
| `unlimitedStorage` | Lifts the 10 MB limit on `chrome.storage.local`, which 200 cached outlines of long pages can exceed. |
| `webNavigation` | Detects when the sign-in tab reaches its redirect address on `127.0.0.1`, which completes the sign-in. Also distinguishes a tab that loads another document from a page that changes its own URL. |
| Host access to `http://*/*` and `https://*/*` | Lets the content script run on any page that you ask about, lets the panel download the page's images, and lets the extension's pages call the two OpenAI hosts. |

## Speed

Most of the waiting is model latency, which varies between runs. The following numbers are measurements, labelled with what they measured:

- **Outline.** On an earlier build that outlined pages without images, points, or explore, at the default settings on the three fixture pages, the median time from the click to the first section was 1.5 to 2.0 seconds, and the median time to the complete outline was 4.2 to 6.9 seconds. A cached revisit painted in a median of 46&nbsp;ms. For the method and the options that the project adopted or rejected, see [Performance](docs/performance.md).
- **Explore.** In five calls on the fastest service tier, the first bullet arrived after 3.4 to 6.6 seconds, and the search finished after 5.0 to 8.1 seconds.
- **Related pages.** In five calls, the first page arrived after 8.9 to 15.1 seconds, and the last after 14.2 to 21.1 seconds.

## Repository layout

The repository is a monorepo that has the following three workspaces:

| Path | Contents |
| --- | --- |
| `apps/extension` | The extension: the background service worker (`src/background.ts`), the React side panel and its zustand store (`src/panel`), the content script and inline view (`src/content`), the request pipeline (`src/pipeline`), the cache, and the browser tests and benchmark (`e2e`). The panel's components come from shadcn/ui on Base UI primitives, and the tree is built on headless-tree. |
| `packages/outline` | Prompts, input renderers, window and part planners, incremental stream parsers, and verifiers. The package is pure TypeScript and has no dependencies. |
| `packages/chatgpt` | Sign in with ChatGPT: the OAuth flow, ID token verification, the session that refreshes and revokes tokens, the model list, and a factory that binds the official `openai` SDK to the session. |

The extension consumes both packages as TypeScript source, so the packages have no build step.

## Development

The following table lists the `just` recipes and whether each one spends your plan's usage:

| Command | What it does | Model usage |
| --- | --- | --- |
| `just dev` | Rebuilds the extension into `apps/extension/dist` on every change. To load a build, reload the extension in the browser. | None |
| `just build` | Builds the extension once. | None |
| `just package` | Builds the extension, and then writes `apps/extension/open-semantic-zoom.zip` for upload to the Chrome Web Store. | None |
| `just test` | Runs the unit tests. | None |
| `just typecheck` | Runs the type checker on every workspace. | None |
| `just fmt` | Rewrites files in place to fix formatting and lint findings. | None |
| `just check` | Runs `just fmt`, and then the linter, the type checker, and the unit tests. | None |
| `just sign-in` | Signs in with ChatGPT from the terminal and saves the session for `just e2e` and `just bench`. | None |
| `just e2e` | Builds the extension, and then runs the browser tests. | Yes, if a sign-in is saved |
| `just bench` | Builds the extension, and then runs the speed benchmark and prints the median and worst time for each metric. | Yes |

Linting and formatting use ultracite (`oxlint` and `oxfmt`) and its anti-slop rules. No model name, reasoning effort, or service tier is hardcoded. Everything that the extension shows or sends comes from the account's model list.

`just sign-in` saves the session, including its refresh token, to `~/.config/open-semantic-zoom/store.json` and restricts the file to its owner. To show who is signed in, or to revoke and remove the saved session, run the script's `status` or `sign-out` command from the `apps/extension` directory:

```sh
mise exec -- bun e2e/sign-in.ts status
mise exec -- bun e2e/sign-in.ts sign-out
```

## Testing

The browser tests and the benchmark drive the built extension in Playwright's Chromium. No command in the repository installs that browser, so install it once from the `apps/extension` directory:

```sh
mise exec -- bunx playwright install chromium
```

Without a saved sign-in, `just e2e` runs the offline suites and skips the rest. The offline suites cover extraction and scrolling on saved and edge-case pages (`extraction.test.ts` and `extraction-edge.test.ts`), inline view on the saved pages (`inline.test.ts`), the panel's signed-out and signed-in states (`states.test.ts` and `panel-smoke.test.ts`), and the terminal sign-in command against a fake service (`sign-in.test.ts`).

After you run `just sign-in`, each `just e2e` run also runs the suites that call the model, which spends your plan's usage: the outline (`outline.test.ts`), explore and images (`explore.test.ts`), the trail and zoom out (`trail.test.ts`), click-to-scroll (`scroll.test.ts`), inline view through the panel (`inline-live.test.ts`), and the signed-in panel (`panel-smoke.test.ts`).

The following environment variables change a test run:

- `OSZ_SPEED=default` runs the suites that call the model on the default service tier. Without it, they run on the fastest tier that the selected model offers.
- `OSZ_LIVE=1` adds the tests against live pages on `paulgraham.com`, which need the network. With a saved sign-in, it also adds the panel tests on those pages and the outline of a long page that has no headings.
- `OSZ_OUT_DIR=PATH` builds the extension into `PATH` instead of `apps/extension/dist`, and the tests load it from there, where `PATH` is relative to `apps/extension`. Use it to test a build without replacing the one that your browser loads.

For example, to run every suite on the default tier, including the live pages, run the following command:

```sh
OSZ_LIVE=1 OSZ_SPEED=default just e2e
```

## Limitations

- **The extension runs only in Chromium browsers.** It depends on the side panel API and requires Chrome 120 or later.
- **Some pages can't be read.** The extension can't read browser pages such as `chrome://` URLs, the Chrome Web Store, the PDF viewer, or local `file://` pages.
- **Some content isn't read.** The content script reads the top frame's regular DOM. It doesn't read text inside iframes, shadow DOM, or canvases, and it doesn't send images inside tables or headings, images smaller than 160 pixels in either dimension, or more than 40 images for a page. If an image can't be loaded, the request goes without images.
- **Extraction is heuristic.** On unusual markup, extraction can keep some navigation or drop some content.
- **The model writes the outline.** Quality depends on the model that you select, and gists, points, and explore bullets can be wrong. Links come from the model's web search and aren't checked, so a link can carry extra query parameters or lead to an unofficial copy of a document.
- **Explore and related pages take several seconds.** The model searches the web before it writes anything, so the first bullet or page arrives seconds after the click.
- **Inline view is hidden.** The code for an inline view, which shows the outline in place of the page's main content, is in `src/content`, and the panel shows its toggle only when the panel's URL has `?inline=1`. The inline browser tests use that switch.
- **Usage counts against your ChatGPT plan.** Each section that you expand, each explore, and each zoom out is a separate request, and an explore or related-pages request with its web search used about 10,000 to 20,000 input tokens in measured calls.
- **Sign in with ChatGPT has its own terms.** According to OpenAI's article, using a ChatGPT plan this way is offered to open-source tools and to personal projects that run locally, and a paid or remotely hosted app must request access first. If you build something else on this code, read those terms.
- **The cache is small and keyed on content.** The cache keeps 200 pages. If a page's text changes, the cache treats the page as a different page.

## License

The project is released under the [MIT License](LICENSE). The project implements the Sign in with ChatGPT flow from OpenAI's protocol documentation and calls the model through the official `openai` SDK.

The fixture pages in the `apps/extension/e2e/fixtures` directory are saved copies of third-party pages and keep their own licenses. For more information about those licenses, see [Test fixtures](apps/extension/e2e/fixtures/README.md).
