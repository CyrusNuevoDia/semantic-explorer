import { Settings2Icon } from "lucide-react"
import { useRef } from "react"
import { useShallow } from "zustand/react/shallow"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Toggle } from "@/components/ui/toggle"

import { Notice, PageTitle, SignInStatusNotice } from "./notice"
import { OutlineList } from "./outline-list"
import { useActions, usePanel } from "./panel-context"
import { usePlaceKeeper } from "./place-keeper"
import { SettingsScreen } from "./settings-screen"
import { panelStatus } from "./status"
import { StopButton } from "./tree-row"
import { useAppearance } from "./use-appearance"

// One line for the whole run, however many requests it is: what it is doing and how far it has
// got once that can be counted; its Stop sits with the bar's other controls. Read from the store
// once per frame at most. It says "writing" from the first word of the first gist, and counts
// gists only when the number of sections is known and one has finished, so it never says 0 beside
// a gist being typed.
const RunStatus = () => {
  const found = usePanel((state) => state.sectionsFound)
  const sections = usePanel((state) => state.outline.keys.length)
  const progress = usePanel((state) => {
    let done = 0
    let begun = false
    for (const row of state.outline.rows.values()) {
      done += row.gistStatus === "done" && row.gist !== "" ? 1 : 0
      begun ||= row.gist !== ""
    }
    // One number, so the component renders only when what it shows changes.
    return begun ? done + 1 : 0
  })
  const written = progress - 1
  const counted = found && written > 0 ? ` · ${written}/${sections}` : ""

  return (
    // The spinner sits on the tree's dot column, under which the page's dot is.
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <Spinner aria-hidden="true" />
      <output className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
        {progress === 0 ? "Finding sections" : `Writing summaries${counted}`}
      </output>
    </div>
  )
}

// Inline view is hidden until it is ready to ship: its toggle is shown only when the panel is
// opened with `?inline=1`, which the inline browser tests do. Nothing else can switch the view on.
const INLINE_VIEW = new URLSearchParams(globalThis.location?.search ?? "").get("inline") === "1"

// Shows the outline inside the page, in the page's own type, or only here. The panel's tree stays
// either way; `inline-bridge` does the rest.
const InlineToggle = () => {
  const inline = usePanel((state) => state.view === "inline")
  const { setView } = useActions()
  const handlePressedChange = (pressed: boolean): void => setView(pressed ? "inline" : "sidebar")

  return (
    <Toggle
      data-osz-action={inline ? "inline-off" : "inline-on"}
      onPressedChange={handlePressedChange}
      pressed={inline}
      size="lg"
      variant="outline"
    >
      Inline
    </Toggle>
  )
}

// For a reader who is not happy with the outline: it is written again, past the cache, and
// replaces this one when it is done.
const Regenerate = () => {
  const { regenerate } = useActions()
  return (
    <Button data-osz-action="regenerate" onClick={regenerate} size="lg" variant="outline">
      Regenerate
    </Button>
  )
}

/**
 * The panel. Its root element carries the status and the facts tests and the benchmark read:
 * which tab, which extraction, whether the cache was hit, and the most requests in flight.
 */
export const App = () => {
  const { error, status } = usePanel(useShallow(panelStatus))
  const tabId = usePanel((state) => state.tabId)
  const fingerprint = usePanel((state) =>
    state.page.state === "extracted" ? state.page.fingerprint : undefined
  )
  const cache = usePanel((state) => state.cache)
  const maxInFlight = usePanel((state) => state.maxInFlight)
  const settingsOpen = usePanel((state) => state.settingsOpen)
  const hasRows = usePanel((state) => state.outline.keys.length > 0)
  // With other pages beside this one, the tree stays, and what the panel has to say about this
  // page (an error, no text) goes under its node.
  const hasTrail = usePanel((state) => state.trail.length > 1)
  // A page that can be read is a node of the tree from the start, closed until it is outlined.
  const readable = usePanel((state) => state.page.state === "extracted")
  const signedIn = usePanel((state) => state.account.state === "signed-in")
  const extracted = usePanel((state) => state.page.state === "extracted")
  const { stop, toggleSettings } = useActions()
  const content = useRef<HTMLElement>(null)
  usePlaceKeeper(content)
  useAppearance()

  return (
    <main
      data-osz-cache={cache ?? undefined}
      data-osz-error-kind={error?.kind}
      data-osz-fingerprint={fingerprint}
      data-osz-max-in-flight={maxInFlight}
      data-osz-status={status}
      data-osz-tab-id={tabId ?? undefined}
      className="flex min-h-screen flex-col gap-4 pb-8"
      ref={content}
    >
      {/* The settings cover the outline without touching it: while they are shown, the outline
          keeps its place, its open nodes and its focus, and is inert. */}
      <div className="contents" inert={signedIn && settingsOpen}>
        {/* The outline is what the panel is for, so everything else is one sticky line: the run
            while there is one, or else the controls for the whole tree, and the control that opens
            the settings. The side panel's own title bar names the extension, so the panel does
            not, and a signed-out panel has no header at all. */}
        {signedIn ? (
          <div className="bar bg-background sticky top-0 z-10 border-b">
            {/* A 12 px gutter, which puts the run's spinner on the tree's dot column. The controls
                are one cluster at the right, the same whether a run is going or not. */}
            <header className="flex min-h-12 items-center gap-1 px-3 py-1">
              {status === "outlining" ? <RunStatus /> : null}
              {/* Regenerate sits right before Inline, as the user placed it. */}
              <span className="ml-auto flex items-center gap-1">
                {status === "outlining" || status === "waiting" ? (
                  <StopButton action="stop" onClick={stop} size="icon-lg" />
                ) : null}
                {status === "ready" ? <Regenerate /> : null}
                {INLINE_VIEW && extracted ? <InlineToggle /> : null}
              </span>
              <Button
                aria-controls="settings"
                aria-expanded={settingsOpen}
                aria-label="Settings"
                data-osz-action="settings"
                onClick={toggleSettings}
                size="icon-lg"
                variant="ghost"
              >
                <Settings2Icon />
              </Button>
            </header>
          </div>
        ) : null}
        {/* With an outline, the page's title is the tree's top node and anything the panel has to
            say about the run sits under it, above the sections. */}
        {signedIn && (hasRows || hasTrail || readable) ? (
          <OutlineList notice={<Notice error={error} status={status} />} />
        ) : (
          <>
            {signedIn ? <PageTitle /> : null}
            <Notice error={error} status={status} />
          </>
        )}
        <SignInStatusNotice />
      </div>
      {signedIn ? <SettingsScreen /> : null}
    </main>
  )
}
