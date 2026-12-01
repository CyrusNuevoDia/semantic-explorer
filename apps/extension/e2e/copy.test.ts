/**
 * Copying a node of the outline as Markdown, offline: every model request is answered here with a
 * small canned answer, so the test spends nothing.
 *
 * 1. A section's copy button copies the section, its points and the explore bullets under a
 *    point, all loaded but folded away, and shows its check and says "Copied".
 * 2. Cmd/Ctrl+C on the focused page title copies the whole page as a document.
 * 3. Copying asks the model for nothing.
 *
 * The panel is opened as a tab page, as in every suite here, not in a real side panel.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"

import { COMPACT_INSTRUCTIONS } from "@open-semantic-zoom/outline/compact-prompt"
import { EXPLORE_INSTRUCTIONS } from "@open-semantic-zoom/outline/explore-prompt"
import { GIST_INSTRUCTIONS } from "@open-semantic-zoom/outline/gist-prompt"
import type { Page } from "playwright"

import type { ExtensionBrowser } from "./browser"
import { launchExtension } from "./browser"
import type { FixtureServer } from "./fixture-server"
import { startFixtureServer } from "./fixture-server"
import {
  API_ORIGIN,
  clickToolbar,
  closeSection,
  modelRequestCount,
  openExplore,
  openPanel,
  openSection,
  openTab,
  RESPONSES_URL,
  sectionAt,
  signInFake,
  waitForOutline,
} from "./panel"

let server: FixtureServer
let browser: ExtensionBrowser

const sse = (text: string): string =>
  [
    { delta: text, type: "response.output_text.delta" },
    { response: { usage: { input_tokens: 1, output_tokens: 1 } }, type: "response.completed" },
  ]
    .map((event) => `data: ${JSON.stringify(event)}\n\n`)
    .join("")

const EXPLORED = [
  "- Hume argued that taste can be right or wrong. [Of the Standard of Taste](https://en.wikipedia.org/wiki/Of_the_Standard_of_Taste)",
  "- Rams listed what makes design good. [Ten Principles](https://www.vitsoe.com/us/about/good-design)",
]

type RequestBody = {
  readonly instructions?: string
  // The essay has no images, so every request's input is text alone.
  readonly input?: readonly { readonly content?: string }[]
}

const inputOf = (body: RequestBody): string => body.input?.[0]?.content ?? ""

// One section per outline window with its gist inline, one point per block, two web bullets.
const cannedAnswer = (body: RequestBody): string => {
  const input = inputOf(body)
  const asked = /Outline blocks (?<start>\d+)\.\.(?<end>\d+)/u.exec(input)?.groups
  if (asked !== undefined) {
    const pageLine = JSON.stringify(body).includes("Begin with the page line.")
      ? "page: An essay on taste.\n"
      : ""
    const gist = (body.instructions ?? "").includes("gist:") ? "gist: Taste can be learned.\n" : ""
    return `${pageLine}## ${asked.start}..${asked.end} · On taste\n${gist}`
  }
  if (body.instructions === GIST_INSTRUCTIONS) {
    return "Taste can be learned.\n"
  }
  if (body.instructions === EXPLORE_INSTRUCTIONS) {
    return `${EXPLORED.join("\n")}\n`
  }
  if (body.instructions === COMPACT_INSTRUCTIONS) {
    const blocks = [...input.matchAll(/^\[(?<index>\d+)\] /gmu)].map((match) => match.groups?.index)
    return `${blocks
      .slice(0, 3)
      .map((index) => `[${index}] The point drawn from block ${index}.`)
      .join("\n")}\n`
  }
  return "\n"
}

beforeAll(async () => {
  server = startFixtureServer()
  browser = await launchExtension({ allowedOrigins: [new URL(server.baseURL).origin] })
  // Registered after the launch's catch-all, so these win over its abort.
  await browser.context.route(`${API_ORIGIN}/v1/models`, (route) =>
    route.fulfill({
      body: JSON.stringify({
        models: [{ display_name: "Model One", slug: "model-one", visibility: "list" }],
      }),
      contentType: "application/json",
    })
  )
  await browser.context.route(RESPONSES_URL, (route) =>
    route.fulfill({
      body: sse(cannedAnswer(route.request().postDataJSON())),
      contentType: "text/event-stream",
    })
  )
  await signInFake(browser)
}, 60_000)

afterAll(async () => {
  await browser.close()
  await server.stop()
})

// Chromium grants no clipboard-read permission to an extension's origin, so the test can't read
// the clipboard back. It records instead what reached it: the text `writeText` accepted (the real
// call still runs, and a rejection records nothing), and the text a `copy` event carried away.
const recordCopies = (panel: Page): Promise<void> =>
  panel.evaluate(() => {
    const write = navigator.clipboard.writeText.bind(navigator.clipboard)
    navigator.clipboard.writeText = async (text) => {
      await write(text)
      document.documentElement.dataset.copied = text
    }
    // After the panel's own listener, on the way out of the document.
    window.addEventListener("copy", (event) => {
      if (event.defaultPrevented) {
        document.documentElement.dataset.copied = event.clipboardData?.getData("text/plain") ?? ""
      }
    })
  })

const lastCopied = (panel: Page): Promise<string> =>
  panel.evaluate(() => document.documentElement.dataset.copied ?? "")

describe("copy as Markdown", () => {
  let panel: Page
  let start = 0

  beforeAll(async () => {
    const { tabId } = await openTab(browser, new URL("essay.html", server.baseURL).href)
    await clickToolbar(browser.worker, tabId)
    panel = await openPanel(browser, tabId, "&cache=0&windows=1")
    await waitForOutline(panel, 30_000)
    start = Number(
      await panel.locator('[data-osz-row="movement"]').first().getAttribute("data-osz-start")
    )
    const points = await openSection(panel, start, 30_000)
    await openExplore(panel, points[0]?.path ?? "", 30_000)
    // Folded away, but loaded: still copied.
    await closeSection(panel, start)
    await recordCopies(panel)
  }, 90_000)

  test("a section's button copies it with its points and their explore bullets", async () => {
    const requests = modelRequestCount(browser)
    const line = sectionAt(panel, start).locator(":scope > div").first()
    const button = line.locator('[data-osz-action="copy"]')
    await line.hover()
    await button.click()
    await panel.waitForFunction(() => document.documentElement.dataset.copied !== undefined)
    // A long section's points come in parts, each with points of its own.
    const copied = await lastCopied(panel)
    const [heading, point, ...rest] = copied.split("\n")
    expect(heading).toBe("- **On taste**: Taste can be learned.")
    expect(point).toMatch(/^ {2}- The point drawn from block \d+\.$/u)
    expect(rest.slice(0, 2)).toEqual(EXPLORED.map((bullet) => `    ${bullet}`))
    expect(rest.length).toBeGreaterThan(2)
    for (const other of rest.slice(2)) {
      expect(other).toMatch(/^ {2}- The point drawn from block \d+\.$/u)
    }
    expect(await button.getAttribute("data-copied")).toBe("")
    expect(await panel.locator("output").textContent()).toBe("Copied")
    // The check goes after a moment.
    await panel.waitForFunction(
      () => document.querySelector('[data-osz-action="copy"][data-copied]') === null,
      undefined,
      { timeout: 3000 }
    )
    expect(modelRequestCount(browser)).toBe(requests)
  })

  test("Cmd or Ctrl+C on the focused page title copies the whole page", async () => {
    const requests = modelRequestCount(browser)
    await panel.locator('[data-osz-current="true"] [data-osz-part="title"]').focus()
    await panel.keyboard.press("ControlOrMeta+KeyC")
    const text = await lastCopied(panel)
    expect(text).toStartWith("# [")
    expect(
      await panel
        .locator('[data-osz-current="true"] [data-osz-action="copy"]')
        .first()
        .getAttribute("data-copied")
    ).toBe("")
    expect(text).toContain("\n\nAn essay on taste.\n\n- **On taste**: Taste can be learned.\n")
    expect(text).toContain("    - Rams listed what makes design good.")
    expect(modelRequestCount(browser)).toBe(requests)
  })
})
