import { describe, expect, test } from "bun:test"

import { errorFromDetails, failure } from "@open-semantic-zoom/chatgpt/errors"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createStore } from "zustand/vanilla"

import { App } from "./app"
import { PanelContext } from "./panel-context"
import { Points } from "./points"
import { createPanelStore } from "./store"
import type { PanelState } from "./store"

const unused = (): never => {
  throw new Error("Rendering should not invoke a panel action")
}

const render = (state: Partial<PanelState>, compact = false): string => {
  const store = createStore<PanelState>()(() => ({
    ...createPanelStore().getInitialState(),
    ...state,
  }))
  const actions = {
    collapse: unused,
    explore: unused,
    openPage: unused,
    outline: unused,
    regenerate: unused,
    retry: unused,
    retryCompact: unused,
    saveSetting: unused,
    scrollTo: unused,
    signIn: unused,
    signOut: unused,
    stop: unused,
    setView: unused,
    stopExplore: unused,
    stopRelated: unused,
    toggleSettings: unused,
    toggle: unused,
    zoomIn: unused,
    zoomOut: unused,
  }
  return renderToStaticMarkup(
    createElement(
      PanelContext,
      { value: { actions, store } },
      compact ? createElement(Points, { start: 1 }) : createElement(App)
    )
  )
}

describe("panel notices", () => {
  test("a settings persistence failure is visible next to the pickers", () => {
    const account = {
      accountId: "a",
      canCallModels: true,
      label: "Account",
      state: "signed-in",
    } as const
    const models = [
      {
        defaultReasoningEffort: null,
        description: null,
        displayName: "Model",
        reasoningEfforts: [],
        serviceTiers: [],
        slug: "model",
      },
    ]
    const alert = /<p [^>]*role="alert">Your settings could not be saved.<\/p>/u
    expect(render({ account, models })).not.toMatch(alert)
    expect(render({ account, models, settingsSaveFailed: true })).toMatch(alert)
  })

  test("closed and discarded tabs keep the restricted status and explain what happened", () => {
    const account = {
      accountId: "a",
      canCallModels: true,
      label: "Account",
      state: "signed-in",
    } as const
    for (const [reason, message] of [
      ["closed", "This tab was closed."],
      ["discarded", "Activate this tab to read it again."],
    ] as const) {
      const html = render({ account, page: { reason, state: "restricted" } })
      expect(html).toContain('data-osz-status="restricted"')
      expect(html).toContain(message)
      expect(html).not.toContain("Chrome Web Store")
    }
  })

  test("an existing account sees pending and failed reconsent, once", () => {
    const account = {
      accountId: "account",
      canCallModels: false,
      label: "Account",
      state: "signed-in",
    } as const
    const pending = render({ account, signIn: { phase: "pending" } })
    expect(pending).toContain("Finish signing in")
    const error = failure("access-denied")
    for (const subject of [account, { state: "signed-out" }] as const) {
      const failed = render({ account: subject, signIn: { error, phase: "failed" } })
      expect(failed.split(error.message)).toHaveLength(2)
    }
  })

  test("a compact failure offers the action for its error", () => {
    const limit = errorFromDetails({
      code: "subscription_sharing_usage_limit_exceeded",
      param: null,
      requestId: null,
      serverMessage: null,
      status: 429,
    })
    const compactError = (error: typeof limit): string =>
      render({ compact: new Map([[1, { error, parts: [], status: "error" }]]) }, true)

    expect(compactError(limit)).toContain('href="https://chatgpt.com/settings/usage"')
    expect(compactError(limit)).toContain('data-osz-action="retry-compact"')
    expect(compactError(limit)).toContain("Usage limit reached")
    expect(compactError(failure("signed-out"))).toContain('data-osz-action="sign-in"')
    expect(compactError(failure("network"))).toContain('data-osz-action="retry-compact"')
  })
})

// A section of an outline that is being written.
const row = (start: number, gist: string, gistStatus: "streaming" | "done") => ({
  end: start,
  final: true,
  gist,
  gistStatus,
  heading: `Section ${start}`,
  start,
  window: 1,
})

describe("the run's status line", () => {
  const account = {
    accountId: "a",
    canCallModels: true,
    label: "Account",
    state: "signed-in",
  } as const
  const running = (rows: ReturnType<typeof row>[], sectionsFound: boolean): string =>
    render({
      account,
      cache: "miss",
      outline: {
        keys: rows.map((one) => one.start),
        open: new Map(),
        rows: new Map(rows.map((one) => [one.start, one])),
      },
      page: {
        blocks: [],
        fingerprint: "f",
        state: "extracted",
        title: "Features | Vite",
        url: "u",
      },
      run: { state: "outlining" },
      sectionsFound,
    })

  test("says what is visibly happening, and counts only what can be counted", () => {
    // Headings only: sections are still being found.
    expect(running([row(1, "", "streaming")], false)).toContain("Finding sections")
    // A gist is being typed: it is writing, and it does not say 0 of anything.
    const typing = running([row(1, "Half a", "streaming"), row(2, "", "streaming")], true)
    expect(typing).toContain("Writing summaries<")
    // The number of sections is known and one summary is finished.
    const counted = running([row(1, "Done.", "done"), row(2, "Half", "streaming")], true)
    expect(counted).toContain("Writing summaries · 1/2")
    // Summaries are arriving but the sections are not all found: no count yet.
    expect(running([row(1, "Done.", "done")], false)).toContain("Writing summaries<")
    expect(counted).toContain('data-osz-action="stop"')
  })
})
