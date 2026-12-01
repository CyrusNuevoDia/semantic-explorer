import { ChevronsUpDownIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"

/**
 * A titled group of settings rows, in the manner of a native settings pane: a small muted heading
 * over a rounded container whose rows are split by inset hairlines.
 */
export const SettingsGroup = ({
  children,
  footer,
  title,
}: {
  readonly title: string
  readonly children: ReactNode
  /** Shown under the container, for what concerns the group as a whole. */
  readonly footer?: ReactNode
}) => (
  <section aria-label={title} className="grid grid-cols-1 gap-1.5">
    <h2 className="text-muted-foreground px-3 text-[0.8125rem] font-medium">{title}</h2>
    {/* Concentric with the rows' controls: their radius plus the rows' vertical padding. */}
    <div className="bg-card rounded-[calc(var(--radius-lg)+0.375rem)] shadow-[0_0_0_1px_oklch(0_0_0/0.06)] dark:shadow-[0_0_0_1px_oklch(1_0_0/0.06)]">
      {children}
    </div>
    {footer}
  </section>
)

/**
 * One row: what it sets on the left, the control on the right. Rows wrap rather than squeeze, so
 * at a large type size in a narrow panel the control drops under its label.
 */
export const SettingsRow = ({
  children,
  description,
  label,
  labelFor,
}: {
  readonly label: ReactNode
  /** The id of the control the label names. */
  readonly labelFor?: string
  /** One muted line under the label, only where it helps the choice. */
  readonly description?: ReactNode
  readonly children?: ReactNode
}) => (
  // An inset hairline between rows, starting where the text does.
  <div className="not-first:before:bg-border relative flex min-h-[2.75rem] flex-wrap items-start gap-x-3 gap-y-1.5 px-3 py-1.5 not-first:before:absolute not-first:before:inset-x-3 not-first:before:top-0 not-first:before:h-px">
    {/* Its first line centred on the 2rem control, which stays beside it however many lines the
        description runs to. */}
    <div className="grid min-w-min flex-1 basis-0 py-1.5">
      <label className="text-sm" htmlFor={labelFor}>
        {label}
      </label>
      {description ? (
        <span className="text-muted-foreground text-xs leading-snug text-pretty">
          {description}
        </span>
      ) : null}
    </div>
    {children}
  </div>
)

/**
 * A row's picker: a native `<select>`, so scripts and assistive technology get the real thing,
 * drawn as the row's trailing value with up-and-down chevrons rather than as a bordered field
 * inside the bordered group. Sized to its longest option.
 */
export const RowSelect = (props: ComponentProps<"select">) => (
  <span className="relative -mr-1 flex max-w-full min-w-0 items-center">
    <select
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 h-8 max-w-full min-w-0 appearance-none truncate rounded-lg bg-transparent py-1 pr-6 pl-2 text-right text-sm transition-[color,box-shadow] duration-150 ease-out outline-none [text-align-last:right] focus-visible:ring-3 disabled:opacity-50 [&>option]:bg-[Canvas] [&>option]:text-[CanvasText]"
      {...props}
    />
    <ChevronsUpDownIcon
      aria-hidden="true"
      className="text-muted-foreground pointer-events-none absolute right-1 size-3.5"
    />
  </span>
)
