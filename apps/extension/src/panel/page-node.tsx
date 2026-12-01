import { memo, useMemo } from "react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"

import { COPY_LINE, CopyButton, CopySpace } from "./copy"
import { withInlineCode } from "./inline-text"
import { ErrorNotice } from "./notice"
import { pageTitle } from "./page-title"
import { useActions, usePanel } from "./panel-context"
import { panelStatus } from "./status"
import { currentNode } from "./store"
import type { PanelState } from "./store"
import { PAGE, trailId } from "./tree-ids"
import {
  ClosedDot,
  Dot,
  FOCUS_WITHIN,
  FOLD,
  GIST,
  GROUP,
  LINE,
  PendingRow,
  SkeletonRow,
  StopButton,
  useTreeItem,
} from "./tree-row"
import type { TreeItemProps } from "./tree-row"

/**
 * Whether the current page can be read but has no outline yet. Its node is then closed, like any
 * page of the trail, and going into it outlines it.
 */
export const isUnoutlined = (state: PanelState): boolean => panelStatus(state).status === "idle"

// A URL's host, without "www.", as a page's note ends with it where a section's shows its range.
const hostOf = (url: string): string =>
  URL.canParse(url) ? new URL(url).hostname.replace(/^www\./u, "") : ""

/**
 * A page's line: its title as the row's text, and under it, as a section has its gist, what the
 * page is about when zooming out found that, ending with the page's host.
 */
const PageLine = ({
  dot,
  gist,
  id,
  item,
  onClick,
  title,
  url,
}: {
  /** The page's tree id, which is what its copy button copies. */
  readonly id: string
  readonly dot: ReactNode
  readonly title: string
  readonly gist: string | null
  readonly url: string
  readonly item: TreeItemProps | null
  readonly onClick?: () => void
}) => {
  const note = useMemo(() => withInlineCode(gist ?? ""), [gist])
  const host = hostOf(url)

  return (
    <div className={`${LINE} ${COPY_LINE}`}>
      {dot}
      {/* The title is the focus stop; its hit area and focus ring take in the note under it. */}
      <div className={`relative min-w-0 flex-1 ${FOCUS_WITHIN}`}>
        <button
          {...item}
          className="block w-full text-left font-medium outline-none after:absolute after:inset-0"
          data-osz-part="title"
          onClick={onClick}
          type="button"
        >
          <CopySpace />
          {pageTitle(title)}
        </button>
        {host === "" && gist === null ? null : (
          <p className={GIST} data-meta={host} data-osz-part="gist">
            {note}
          </p>
        )}
      </div>
      <CopyButton id={id} />
    </div>
  )
}

/**
 * The tab's current page as a node of the trail, like any other: a dot and its title, with the
 * sections indented under it. Closing it zooms out: the pages beside this one are looked for on the
 * web and join the trail after it (`RelatedStatus` says how that stands). Before it is outlined it
 * is a closed node, and going into it, by its dot, its title or the keyboard, outlines it.
 */
export const PageNode = ({ children }: { readonly children: ReactNode }) => {
  const node = usePanel(currentNode)
  const url = usePanel((state) => state.currentURL ?? "")
  const fallback = usePanel((state) => (state.page.state === "extracted" ? state.page.title : ""))
  const collapsed = usePanel((state) => state.pageCollapsed)
  const first = usePanel((state) => state.outline.rows.get(state.outline.keys[0] ?? 0))
  const unoutlined = usePanel(isUnoutlined)
  const { outline, scrollTo, zoomIn, zoomOut } = useActions()
  const { focus, props } = useTreeItem(PAGE)
  const open = !(collapsed || unoutlined)
  const handleOpenChange = (): void => (collapsed ? zoomIn() : zoomOut())
  // The node opens with the outline, even when the reader zoomed out of it before.
  const handleOutline = (): void => {
    focus()
    zoomIn()
    outline()
  }
  // The title of the page the reader is on takes them to the top of it.
  const handleClick = (): void => {
    if (first !== undefined) {
      scrollTo(first.start, first.start)
    }
  }

  return (
    <Collapsible
      onOpenChange={handleOpenChange}
      open={open}
      render={<li data-osz-current="true" data-osz-row="page" data-osz-url={url} role="none" />}
    >
      <PageLine
        dot={
          unoutlined ? (
            <ClosedDot action="outline" label="Expand" onClick={handleOutline} />
          ) : (
            <Dot
              action={collapsed ? "zoom-in-page" : "zoom-out-page"}
              focus={focus}
              label={collapsed ? "Expand" : "Collapse"}
              open={open}
            />
          )
        }
        gist={node?.gist ?? null}
        id={PAGE}
        item={props === null ? null : { ...props, "aria-expanded": open }}
        onClick={unoutlined ? handleOutline : handleClick}
        title={node?.title ?? fallback}
        url={url}
      />
      <CollapsibleContent className={FOLD}>
        <div className={GROUP}>{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}

const TrailRowView = ({ url }: { readonly url: string }) => {
  const node = usePanel((state) => state.trail.find((candidate) => candidate.url === url))
  const { openPage } = useActions()
  const { focus, props } = useTreeItem(trailId(url))
  if (node === undefined) {
    return null
  }
  // Going into a page, by its dot, its title or the keyboard, is opening it: the tab goes there,
  // and its outline grows under its node.
  const handleOpen = (): void => {
    focus()
    openPage(url)
  }

  return (
    <li data-osz-current="false" data-osz-row="page" data-osz-url={url} role="none">
      <PageLine
        dot={<ClosedDot action="open-page" label="Expand" onClick={handleOpen} />}
        gist={node.gist}
        id={trailId(url)}
        item={props === null ? null : { ...props, "aria-expanded": false }}
        onClick={handleOpen}
        title={node.title}
        url={url}
      />
    </li>
  )
}

/** A page of the trail other than the current one: the reader's way back, or onward. */
export const TrailRow = memo(TrailRowView)

/**
 * How the search for the pages beside the current one stands, right after its node, where they
 * will appear: lines holding their place and what is happening, or why it failed. Finding them
 * takes ten seconds or more, so the search says so from the click, and can be stopped, until the
 * first page arrives; from then on the pages arriving are the news, and nothing else is shown.
 */
export const RelatedStatus = () => {
  const status = usePanel((state) => state.related.status)
  const error = usePanel((state) => state.related.error)
  const { stopRelated, zoomOut } = useActions()
  // Only a search that was started shows: a page with no session to run one stays idle.
  if (status === "idle") {
    return null
  }

  return (
    <li role="none">
      <ul className="flex flex-col gap-1.5" data-osz-related-status={status} role="none">
        {/* Until the first page arrives, lines hold the place the pages will take. */}
        {status === "searching" ? (
          <>
            <PendingRow action={<StopButton action="stop-related" onClick={stopRelated} />}>
              Finding related pages…
            </PendingRow>
            <SkeletonRow widths={["w-1/2", "w-4/5"]} />
            <SkeletonRow widths={["w-2/5", "w-3/4"]} />
          </>
        ) : null}
        {error?.kind === "cancelled" ? (
          <li className="text-muted-foreground flex items-center gap-2 py-0.5 pl-6" role="none">
            <span className="min-w-0 flex-1">Stopped</span>
            <Button data-osz-action="retry-related" onClick={zoomOut} size="sm" variant="ghost">
              Search again
            </Button>
          </li>
        ) : null}
        {status === "error" && error !== null && error.kind !== "cancelled" ? (
          <li className="py-1 pr-2 pl-6" role="none">
            <ErrorNotice error={error} retry={zoomOut} retryAction="retry-related" />
          </li>
        ) : null}
      </ul>
    </li>
  )
}
