import { memo, useMemo } from "react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"

import { withInlineCode } from "./inline-text"
import { ErrorNotice } from "./notice"
import { pageTitle } from "./page-title"
import { useActions, usePanel } from "./panel-context"
import { currentNode } from "./store"
import {
  ClosedDot,
  Dot,
  FOCUS_STOP,
  FOLD,
  GROUP,
  LINE,
  PendingRow,
  SkeletonRow,
  StopButton,
  useTreeItem,
} from "./tree-row"
import type { TreeItemProps } from "./tree-row"

/** The tree id of the current page's node, the root of everything drawn from the page. */
export const PAGE = "page"

const TRAIL = "trail:"

/** The tree id of the trail's page at `url`, other than the current one. */
export const trailId = (url: string): string => `${TRAIL}${url}`

/** Whether `id` is a page of the trail other than the current one. */
export const isTrail = (id: string): boolean => id.startsWith(TRAIL)

/** The URL of a trail page's id. */
export const trailURL = (id: string): string => id.slice(TRAIL.length)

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
  item,
  onClick,
  title,
  url,
}: {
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
    <div className={LINE}>
      {dot}
      <div className="min-w-0 flex-1">
        <button
          {...item}
          className={`${FOCUS_STOP} block w-full text-left font-medium`}
          data-osz-part="title"
          onClick={onClick}
          type="button"
        >
          {pageTitle(title)}
        </button>
        {host === "" && gist === null ? null : (
          <p
            className="text-muted-foreground after:text-muted-foreground/70 after:ml-2 after:text-[max(12px,0.75rem)] after:whitespace-nowrap after:content-[attr(data-host)] empty:after:ml-0"
            data-host={host}
            data-osz-part="gist"
          >
            {note}
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * The tab's current page as a node of the trail, like any other: a dot and its title, with the
 * sections indented under it. Closing it zooms out: the pages beside this one are looked for on the
 * web and join the trail after it (`RelatedStatus` says how that stands).
 */
export const PageNode = ({ children }: { readonly children: ReactNode }) => {
  const node = usePanel(currentNode)
  const url = usePanel((state) => state.currentURL ?? "")
  const fallback = usePanel((state) => (state.page.state === "extracted" ? state.page.title : ""))
  const collapsed = usePanel((state) => state.pageCollapsed)
  const first = usePanel((state) => state.outline.rows.get(state.outline.keys[0] ?? 0))
  const { scrollTo, zoomIn, zoomOut } = useActions()
  const { focus, props } = useTreeItem(PAGE)
  const handleOpenChange = (): void => (collapsed ? zoomIn() : zoomOut())
  // The title of the page the reader is on takes them to the top of it.
  const handleClick = (): void => {
    if (first !== undefined) {
      scrollTo(first.start, first.start)
    }
  }

  return (
    <Collapsible
      onOpenChange={handleOpenChange}
      open={!collapsed}
      render={<li data-osz-current="true" data-osz-row="page" data-osz-url={url} role="none" />}
    >
      <PageLine
        dot={
          <Dot
            action={collapsed ? "zoom-in-page" : "zoom-out-page"}
            focus={focus}
            label={collapsed ? "Expand" : "Collapse"}
            open={!collapsed}
          />
        }
        gist={node?.gist ?? null}
        item={props === null ? null : { ...props, "aria-expanded": !collapsed }}
        onClick={handleClick}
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
 * takes ten seconds or more, so the search says so from the click, and can be stopped until it ends.
 */
export const RelatedStatus = () => {
  const status = usePanel((state) => state.related.status)
  const error = usePanel((state) => state.related.error)
  const { stopRelated, zoomOut } = useActions()
  // Only a search that was started shows: a page with no session to run one stays idle.
  if (status === "idle") {
    return null
  }
  const running = status === "searching" || status === "streaming"

  return (
    <li role="none">
      <ul data-osz-related-status={status} role="none">
        {running ? (
          <PendingRow action={<StopButton action="stop-related" onClick={stopRelated} />}>
            Finding related pages…
          </PendingRow>
        ) : null}
        {/* Until the first page arrives, lines hold the place the pages will take. */}
        {status === "searching" ? (
          <>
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
