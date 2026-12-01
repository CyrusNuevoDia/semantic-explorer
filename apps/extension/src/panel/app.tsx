import { Settings2Icon } from "lucide-react"
import { useEffect, useRef } from "react"
import { useShallow } from "zustand/react/shallow"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { Toggle } from "@/components/ui/toggle"

import { AccountBar } from "./account-bar"
import { Fold } from "./fold"
import { Notice, PageTitle, SignInStatusNotice } from "./notice"
import { OutlineList } from "./outline-list"
import { useActions, usePanel } from "./panel-context"
import { usePlaceKeeper } from "./place-keeper"
import { SettingsBar, TypeSettings } from "./settings-bar"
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
  // page (outline it, an error, no text) goes under its node.
  const hasTrail = usePanel((state) => state.trail.length > 1)
  // A page that can be read is a node of the tree from the start, with what to do about it (outline
  // it) under it.
  const readable = usePanel((state) => state.page.state === "extracted")
  const signedIn = usePanel((state) => state.account.state === "signed-in")
  const extracted = usePanel((state) => state.page.state === "extracted")
  const { stop, toggleSettings } = useActions()
  const settings = useRef<HTMLElement>(null)
  const content = useRef<HTMLElement>(null)
  usePlaceKeeper(content)
  useAppearance()

  // Tabbing into the settings while they are folded away opens them, so focus is never on a
  // control that cannot be seen.
  useEffect(() => {
    const region = settings.current
    if (region === null || settingsOpen) {
      return
    }
    region.addEventListener("focusin", toggleSettings)
    return () => region.removeEventListener("focusin", toggleSettings)
  }, [settingsOpen, toggleSettings])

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
      {/* The outline is what the panel is for, so everything else is one sticky line: the run
          while there is one, or else the controls for the whole tree, and a single control that
          discloses the account and the settings. The side panel's own title bar names the
          extension, so the panel does not, and a signed-out panel has no header at all. The
          settings open in one place, directly under that line, whatever else is showing, and
          stay with it, so they can be reached from anywhere in a long outline. */}
      {signedIn ? (
        <div className="bar bg-background sticky top-0 z-10 border-b">
          {/* One gutter, 12 px, for the bar and the settings under it: it puts the run's spinner
              on the tree's dot column. The controls are one cluster at the right, the same
              whether a run is going or not. */}
          <header className="flex min-h-12 items-center gap-1 px-3 py-1">
            {status === "outlining" ? <RunStatus /> : null}
            {/* Regenerate sits right before Inline, as the user placed it. */}
            <span className="ml-auto flex items-center gap-1">
              {status === "outlining" ? (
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
          <Fold open={settingsOpen}>
            <section
              aria-label="Settings"
              className="grid gap-4 pt-1 pb-4"
              id="settings"
              ref={settings}
            >
              <div className="px-3">
                <AccountBar />
              </div>
              <Separator />
              <div className="grid gap-4 px-3">
                <SettingsBar />
                <TypeSettings />
              </div>
            </section>
          </Fold>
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
    </main>
  )
}
