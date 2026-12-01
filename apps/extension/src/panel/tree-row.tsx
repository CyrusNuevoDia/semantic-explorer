import type { TreeInstance } from "@headless-tree/core"
import { cn } from "cn"
import { SquareIcon } from "lucide-react"
import { createContext, use } from "react"
import type { ReactNode, RefCallback } from "react"
import { useStore } from "zustand"
import type { StoreApi } from "zustand/vanilla"

import { Button } from "@/components/ui/button"
import { CollapsibleTrigger } from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"

/**
 * The outline's headless-tree instance, as the rows reach it. The tree knows only ids and which
 * of them are open; every row reads its own text from the panel's store.
 */
export type OutlineTree = {
  readonly tree: TreeInstance<string>
  /**
   * Counts the list's renders, each of which follows a change to the tree's state (focus,
   * opening, structure). Rows subscribe to it and select their own part of the tree.
   */
  readonly changes: StoreApi<{ readonly revision: number }>
}

/** Provided by the outline list. */
export const TreeContext = createContext<OutlineTree | null>(null)

// What the tree says about one row, as one value, so that a row renders again only when its own
// part of the tree's state changes and not whenever focus moves elsewhere. Empty while the row is
// not among the tree's visible items: before the tree has been built, or while it folds away.
//
// It leaves out the row's position and the size of its set, which change for every sibling when
// one is added, and would render every point of a section as each new one arrives. Chrome counts
// both from the treeitems' levels.
const placeOf = (tree: TreeInstance<string>, id: string): string => {
  const item = tree.getItemInstance(id)
  const { index, level } = item.getItemMeta()
  return index === -1 ? "" : `${level} ${item.isFocused()}`
}

/** The attributes that make a row's focus stop a treeitem. */
export type TreeItemProps = {
  readonly role: "treeitem"
  readonly "aria-level": number
  readonly "aria-expanded"?: boolean
  readonly tabIndex: 0 | -1
  readonly ref: RefCallback<HTMLElement>
  readonly onFocus: () => void
}

/** A row's place in the tree. */
export type TreeItem = {
  /** The props for the row's focus stop; null while it is not one of the tree's visible items. */
  readonly props: TreeItemProps | null
  /** Makes it the tree's focused row for the arrow keys, for a click on its caret. */
  readonly focus: () => void
}

/** The row `id`'s place in the tree, kept current as focus moves and rows open and close. */
export const useTreeItem = (id: string): TreeItem => {
  const outline = use(TreeContext)
  if (outline === null) {
    throw new Error("TreeContext is not provided")
  }
  const { changes, tree } = outline
  const place = useStore(changes, () => placeOf(tree, id))
  const item = tree.getItemInstance(id)
  const focus = (): void => item.setFocused()
  if (place === "") {
    return { focus, props: null }
  }
  const meta = item.getItemMeta()

  return {
    focus,
    props: {
      "aria-level": meta.level + 1,
      onFocus: focus,
      ref: item.registerElement,
      role: "treeitem",
      tabIndex: item.isFocused() ? 0 : -1,
    },
  }
}

/**
 * A row's children: indented under the row's dot, with the guide line running down from it. The
 * dot sits in a 24 px slot, so the line is 12 px in; the right padding leaves room for a focus
 * ring, which the fold around the group would otherwise clip.
 */
export const GROUP = "ml-3 border-l pr-1 pl-2"

/**
 * The part of a row that opens and closes. Base UI measures the content into
 * `--collapsible-panel-height` and marks the frames an opening starts and a closing ends on.
 */
export const FOLD =
  "h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"

/** A row's first line: the dot's slot, then the text. */
export const LINE = "flex items-start py-0.5"

/** The slot a row's dot sits in: 24 px wide, one text line tall, so the text column never moves. */
export const DOT_SLOT = "flex h-[1.4em] w-6 shrink-0 items-center justify-center"

/** The look of a row's focus stop. */
export const FOCUS_STOP = "rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

// The dot's hit area: a 24 px circle, tinted under the pointer, ringed only in keyboard focus.
const DOT_BUTTON =
  "flex size-6 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"

// The dot itself. `here` marks the row for what the page shows: a larger, darker dot and nothing
// else, so it never reads as a selection.
const dotClass = (here: boolean): string =>
  cn("block rounded-full", here ? "bg-foreground size-2" : "bg-foreground/60 size-1.5")

/**
 * A row's dot, which opens and closes it, as in Roam. A closed row's dot sits in a soft halo; an
 * open row's is plain. Under the pointer and in keyboard focus it is a circle of 24 px. It is not
 * a focus stop: the keyboard opens and closes rows with the arrow keys on the row's text.
 */
export const Dot = ({
  action,
  focus,
  here = false,
  label,
  open,
}: {
  readonly action: string
  readonly label: string
  readonly open: boolean
  readonly focus: () => void
  readonly here?: boolean
}) => (
  <span className={DOT_SLOT}>
    <CollapsibleTrigger
      aria-label={label}
      className={DOT_BUTTON}
      data-osz-action={action}
      onClick={focus}
      tabIndex={-1}
    >
      <span
        className={cn("flex size-3.5 items-center justify-center rounded-full", {
          "bg-muted-foreground/25": !open,
        })}
      >
        <span className={dotClass(here)} />
      </span>
    </CollapsibleTrigger>
  </span>
)

/**
 * The dot of a row that opens elsewhere rather than in place (a page of the trail): a closed
 * row's dot, as a button of its own.
 */
export const ClosedDot = ({
  action,
  label,
  onClick,
}: {
  readonly action: string
  readonly label: string
  readonly onClick: () => void
}) => (
  <span className={DOT_SLOT}>
    <button
      aria-label={label}
      className={DOT_BUTTON}
      data-osz-action={action}
      onClick={onClick}
      tabIndex={-1}
      type="button"
    >
      <span className="bg-muted-foreground/25 flex size-3.5 items-center justify-center rounded-full">
        <span className={dotClass(false)} />
      </span>
    </button>
  </span>
)

/**
 * A row standing for something under way, such as a web search: a spinner where the dot would
 * be and the words where the text would be, with an optional control at the end.
 */
export const PendingRow = ({
  action,
  children,
}: {
  readonly children: ReactNode
  readonly action?: ReactNode
}) => (
  <li className={cn(LINE, "text-muted-foreground")} role="none">
    <span className={DOT_SLOT}>
      <Spinner aria-hidden="true" className="size-3.5" />
    </span>
    <span className="min-w-0 flex-1">{children}</span>
    {action}
  </li>
)

/** Stops a search, as an icon; the outline's own Stop in the bar looks the same. */
export const StopButton = ({
  action,
  onClick,
}: {
  readonly action: string
  readonly onClick: () => void
}) => (
  <Button
    aria-label="Stop"
    data-osz-action={action}
    onClick={onClick}
    size="icon-xs"
    variant="ghost"
  >
    <SquareIcon className="fill-current" />
  </Button>
)

/**
 * Where rows will be before their words arrive: lines of text's height, starting exactly where
 * the text will, so nothing moves sideways when it comes.
 */
export const SkeletonRow = ({ widths }: { readonly widths: readonly string[] }) => (
  <li aria-hidden="true" className={LINE}>
    <span className={DOT_SLOT} />
    <span className="min-w-0 flex-1">
      {widths.map((width) => (
        <span className="flex h-[1.4em] items-center" key={width}>
          <Skeleton className={cn("h-[0.75em]", width)} />
        </span>
      ))}
    </span>
  </li>
)
