import { ChevronLeftIcon } from "lucide-react"
import { useEffect, useRef } from "react"

import { Button } from "@/components/ui/button"

import { ModelSettings } from "./model-settings"
import { useActions, usePanel } from "./panel-context"
import { SettingsGroup } from "./settings-group"
import { TypeSettings } from "./type-settings"

/** Who is signed in, with the control to sign out. */
const Account = () => {
  const account = usePanel((state) => state.account)
  const { signOut } = useActions()
  if (account.state !== "signed-in") {
    return null
  }

  return (
    <SettingsGroup title="Account">
      <div className="flex min-h-[2.75rem] flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5">
        <div className="flex min-w-0 flex-1 basis-32 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="bg-foreground/10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium uppercase"
          >
            {account.label.charAt(0)}
          </span>
          <span className="min-w-0 truncate text-sm" data-osz-part="account">
            {account.label}
          </span>
        </div>
        <Button
          // A quiet text button, its text flush with the row's edge like the pickers' chevrons.
          className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15 -mr-1.5 px-2"
          data-osz-action="sign-out"
          onClick={signOut}
          variant="ghost"
        >
          Sign out
        </Button>
      </div>
    </SettingsGroup>
  )
}

/**
 * The settings, as a screen of their own over the outline. Its top bar takes the place of the
 * panel's: Back and the title. Escape goes back too.
 *
 * Closed, it is transparent and lets clicks through, but stays in the document and laid out, so
 * scripts can still choose a model through the pickers without opening anything (a closed
 * `hidden` or `inert` screen would refuse them). It is hidden from assistive technology then, and
 * focus moving into it opens it, so focus is never on a control that cannot be seen.
 */
export const SettingsScreen = () => {
  const open = usePanel((state) => state.settingsOpen)
  const { toggleSettings } = useActions()
  const screen = useRef<HTMLElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(open)

  useEffect(() => {
    const region = screen.current
    if (region === null) {
      return
    }
    if (open) {
      const goBack = (event: KeyboardEvent): void => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault()
          toggleSettings()
        }
      }
      document.addEventListener("keydown", goBack)
      return () => document.removeEventListener("keydown", goBack)
    }
    region.addEventListener("focusin", toggleSettings)
    return () => region.removeEventListener("focusin", toggleSettings)
  }, [open, toggleSettings])

  // Opening puts focus on Back; going back returns it to the control that opened the screen,
  // which is focusable again once the outline under the screen is no longer inert.
  useEffect(() => {
    if (open === wasOpen.current) {
      return
    }
    wasOpen.current = open
    if (open) {
      if (!screen.current?.contains(document.activeElement)) {
        back.current?.focus({ preventScroll: true })
      }
    } else {
      // Without `preventScroll`, focusing a control in the sticky bar scrolls the panel clear of
      // its scroll padding, which is all the way to the top.
      document
        .querySelector<HTMLElement>('[data-osz-action="settings"]')
        ?.focus({ preventScroll: true })
    }
  }, [open])

  return (
    <section
      aria-hidden={!open}
      aria-labelledby="settings-title"
      className="bg-muted dark:bg-background fixed inset-0 z-20 overflow-y-auto overscroll-contain opacity-0 transition-[opacity,translate] duration-150 ease-out not-data-[open=true]:pointer-events-none not-data-[open=true]:translate-x-1 data-[open=true]:opacity-100 data-[open=true]:duration-200 motion-reduce:translate-x-0 motion-reduce:transition-none"
      data-open={open}
      id="settings"
      ref={screen}
    >
      <header className="bg-muted/90 dark:bg-background/90 sticky top-0 z-10 flex min-h-12 items-center gap-1 border-b px-3 py-1 backdrop-blur">
        <Button
          aria-label="Back"
          // The screen is the ghost button's hover colour, so the hover is a step darker.
          className="hover:bg-foreground/5 dark:hover:bg-muted/50 -ml-1.5"
          data-osz-action="settings-close"
          onClick={toggleSettings}
          ref={back}
          size="icon-lg"
          variant="ghost"
        >
          <ChevronLeftIcon className="size-5" />
        </Button>
        <h1 className="text-base font-semibold" id="settings-title">
          Settings
        </h1>
      </header>
      <div className="mx-auto grid max-w-xl grid-cols-1 gap-5 px-3 pt-4 pb-8">
        <Account />
        <ModelSettings />
        <TypeSettings />
      </div>
    </section>
  )
}
