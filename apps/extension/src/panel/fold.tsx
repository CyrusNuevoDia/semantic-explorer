import type { ReactNode } from "react"

/**
 * The settings' disclosure: a region that grows open and shrinks closed by animating its one grid
 * row between `0fr` and `1fr`, which costs no measuring.
 *
 * Its content is always in the document. Closed, it is hidden from assistive technology but not
 * `inert` and not `hidden`, so its controls can still be operated by whoever knows they are
 * there: scripts choose a model through the pickers without opening anything first, which
 * Base UI's Collapsible, whose closed panel is `hidden`, would not allow. The caller opens the
 * fold when focus moves into it.
 */
export const Fold = ({
  children,
  open,
}: {
  readonly open: boolean
  readonly children: ReactNode
}) => (
  <div
    aria-hidden={!open}
    className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-150 ease-out data-[open=true]:grid-rows-[1fr] data-[open=true]:duration-200 motion-reduce:transition-none"
    data-open={open}
  >
    <div className="min-h-0 overflow-hidden">{children}</div>
  </div>
)
