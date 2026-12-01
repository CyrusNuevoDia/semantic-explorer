import type { TreeInstance } from "@headless-tree/core"
import { cn } from "cn"
import { CheckIcon, CopyIcon } from "lucide-react"
import { useEffect } from "react"
import { useStore } from "zustand"
import { createStore } from "zustand/vanilla"

import { markdownOf } from "./markdown"
import { usePanelStore } from "./panel-context"

// How long a copied row shows its check.
const CONFIRM_MS = 1500

// The row that copied last, while it shows its check, with the timer that clears it. One row at a
// time across the tree; each row selects only whether it is that row.
const copied = createStore<{
  readonly id: string | null
  readonly timer: ReturnType<typeof setTimeout> | undefined
}>(() => ({ id: null, timer: undefined }))

const confirmCopied = (id: string): void => {
  clearTimeout(copied.getState().timer)
  copied.setState({
    id,
    timer: setTimeout(() => copied.setState({ id: null, timer: undefined }), CONFIRM_MS),
  })
}

/**
 * Says "Copied" to a screen reader when a row has been copied. One for the whole tree, outside
 * it, so no row's text includes it.
 */
export const CopyStatus = () => {
  const done = useStore(copied, (state) => state.id !== null)
  return (
    <output aria-live="polite" className="sr-only">
      {done ? "Copied" : ""}
    </output>
  )
}

/**
 * Cmd+C or Ctrl+C on the tree's focused row copies that row and everything loaded under it, as
 * Markdown. It is the `copy` event, so it needs no clipboard permission and also answers the Edit
 * menu. A selection anywhere is the reader's own copy and is left alone.
 */
export const useCopyFocusedRow = (tree: TreeInstance<string>): void => {
  const store = usePanelStore()
  useEffect(() => {
    const handleCopy = (event: ClipboardEvent): void => {
      const focused = document.activeElement
      const inTree =
        focused?.getAttribute("role") === "treeitem" &&
        (tree.getElement()?.contains(focused) ?? false)
      if (!inTree || document.getSelection()?.isCollapsed === false) {
        return
      }
      const id = tree.getFocusedItem().getId()
      const text = markdownOf(store.getState(), id)
      if (text === "" || event.clipboardData === null) {
        return
      }
      event.clipboardData.setData("text/plain", text)
      event.preventDefault()
      confirmCopied(id)
    }
    document.addEventListener("copy", handleCopy)
    return () => document.removeEventListener("copy", handleCopy)
  }, [store, tree])
}

/**
 * The line a copy button sits in, which places it. The button shows under the pointer and while
 * the row has keyboard focus, and always on a touch screen, which has no hover.
 */
export const COPY_LINE = "group/line relative"

/**
 * The room the copy button takes, floated into the top right of the row's text so only the
 * text's first line wraps short of it; the lines after it, and the note under it, run the full
 * width. It goes inside the text element, because a button's content can't flow round a float
 * outside it, and the button itself sits over it from the line (`CopyButton`), since a button
 * can't hold another.
 */
export const CopySpace = () => <span aria-hidden="true" className="float-right h-[1.4em] w-6" />

// Both icons stay in the DOM and cross-fade, the one leaving shrinking and blurring away.
const ICON =
  "size-3.5 transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
const SHOWN = "scale-100 opacity-100 blur-[0px]"
const HIDDEN = "scale-[0.25] opacity-0 blur-[4px]"

/**
 * Copies the row `id` and everything loaded under it as Markdown. It sits over the row's
 * `CopySpace`, at the end of the text's first line, so showing it moves nothing, and above the
 * heading's stretched hit area. Like the dots it is not a focus
 * stop: from the keyboard, Cmd+C or Ctrl+C on the row does the same (`useCopyFocusedRow`). A
 * clipboard that refuses leaves everything as it was.
 */
export const CopyButton = ({ id }: { readonly id: string }) => {
  const store = usePanelStore()
  const done = useStore(copied, (state) => state.id === id)
  const handleClick = async (): Promise<void> => {
    const text = markdownOf(store.getState(), id)
    if (text === "") {
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      confirmCopied(id)
    } catch {
      // The clipboard refused (the panel lost focus, or a policy blocks it): no check, no change.
    }
  }

  return (
    <span className="absolute top-0.5 right-0 z-10 flex h-[1.4em] w-6 items-center justify-center">
      <button
        aria-label="Copy as Markdown"
        className="text-muted-foreground hover:bg-foreground/8 hover:text-foreground focus-visible:ring-ring/50 flex size-6 items-center justify-center rounded-full opacity-0 transition-[opacity,color,background-color,scale] duration-150 ease-out outline-none group-hover/line:opacity-100 group-has-focus-visible/line:opacity-100 focus-visible:opacity-100 focus-visible:ring-3 data-copied:opacity-100 motion-safe:active:scale-[0.96] [@media(hover:none)]:opacity-100"
        data-copied={done ? "" : undefined}
        data-osz-action="copy"
        onClick={handleClick}
        tabIndex={-1}
        type="button"
      >
        <span className="relative flex">
          <CheckIcon
            aria-hidden="true"
            className={cn(ICON, "absolute inset-0", done ? SHOWN : HIDDEN)}
          />
          <CopyIcon aria-hidden="true" className={cn(ICON, done ? HIDDEN : SHOWN)} />
        </span>
      </button>
    </span>
  )
}
