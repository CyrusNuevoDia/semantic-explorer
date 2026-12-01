import type { ChatGPTError } from "@open-semantic-zoom/chatgpt/errors"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"

import { pageTitle } from "./page-title"
import { useActions, usePanel } from "./panel-context"
import { errorActionsNow, errorCopy } from "./status"
import type { PanelStatus } from "./status"

/** The user's rule for the controls that move things on: 44 px tall, with 16 px labels. */
export const PRIMARY = "h-11 px-4 text-base"

const SignInNotice = () => {
  const { signIn } = useActions()

  return (
    <>
      <EmptyHeader>
        <EmptyTitle className="text-lg">See any page as an outline</EmptyTitle>
        <EmptyDescription className="space-y-2 text-base">
          <p>
            Each section opens into its main points. Click any line to jump to that part of the
            page.
          </p>
          <p>
            Sign in with ChatGPT to outline pages; each outline counts toward your plan’s usage.
          </p>
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button className={PRIMARY} data-osz-action="sign-in" onClick={() => signIn(false)}>
          Sign in with ChatGPT
        </Button>
      </EmptyContent>
    </>
  )
}

/** The page's own title, at the head of whatever the panel shows about the page. */
export const PageTitle = () => {
  const title = usePanel((state) => (state.page.state === "extracted" ? state.page.title : ""))
  const shown = pageTitle(title)
  return shown === "" ? null : (
    <h1 className="px-4 text-lg leading-7 font-semibold text-balance">{shown}</h1>
  )
}

const IdleNotice = () => {
  const { outline } = useActions()
  return (
    <EmptyContent>
      <Button className={PRIMARY} data-osz-action="outline" onClick={outline}>
        Outline this page
      </Button>
    </EmptyContent>
  )
}

/** Shows progress and failures even when an existing account is signing in again. */
export const SignInStatusNotice = () => {
  const attempt = usePanel((state) => state.signIn)
  if (attempt.phase === "pending") {
    return <p className="text-muted-foreground px-4">Finish signing in in the tab that opened.</p>
  }
  return attempt.phase === "failed" ? (
    <p className="text-destructive px-4" role="alert">
      {attempt.error.message}
    </p>
  ) : null
}

/**
 * An error and the way out of it: a few words for what happened, a line that adds to them, and
 * one or two controls named for where they lead. The retry control retries just the failed work.
 */
export const ErrorNotice = ({
  error,
  retry,
  retryAction = "retry",
}: {
  readonly error: ChatGPTError
  readonly retry: () => void
  readonly retryAction?: "retry" | "retry-compact" | "retry-explore" | "retry-related"
}) => {
  const { signIn } = useActions()
  const canCallModels = usePanel(
    (state) => state.account.state === "signed-in" && state.account.canCallModels
  )
  const offered = errorActionsNow(error, canCallModels)
  const copy = errorCopy(error)

  return (
    <div className="space-y-2">
      {/* A run the reader paused is not a failure, and is not marked as one. */}
      <Alert className="text-base" variant={error.kind === "cancelled" ? "default" : "destructive"}>
        <AlertTitle>{copy.headline}</AlertTitle>
        <AlertDescription className="text-base">
          <p>{copy.detail}</p>
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-2">
        {offered.usageURL === null ? null : (
          <a
            className={cn(buttonVariants(), PRIMARY)}
            href={offered.usageURL}
            rel="noreferrer"
            target="_blank"
          >
            Open ChatGPT usage
          </a>
        )}
        {offered.signIn ? (
          // When the API itself says plan usage is not permitted, the stored consent is not to be
          // believed, so this sign-in asks for it again.
          <Button
            className={PRIMARY}
            data-osz-action="sign-in"
            onClick={() => signIn(error.kind === "not-permitted")}
          >
            Sign in again
          </Button>
        ) : null}
        {offered.retry ? (
          <Button
            className={PRIMARY}
            data-osz-action={retryAction}
            onClick={retry}
            variant={offered.usageURL === null ? "default" : "outline"}
          >
            {copy.retryLabel}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

const RestrictedNotice = () => {
  const reason = usePanel((state) =>
    state.page.state === "restricted" ? state.page.reason : undefined
  )
  if (reason === "closed") {
    return <p>This tab was closed.</p>
  }
  if (reason === "discarded") {
    return <p>Activate this tab to read it again.</p>
  }
  return (
    <p>
      This page cannot be read. Browser pages, the Chrome Web Store and the PDF viewer are closed to
      extensions.
    </p>
  )
}

/**
 * What the panel has to say about its status: an explanation, and the control that moves things
 * on. `ready` needs no words; the outline is the message.
 */
export const Notice = ({
  error,
  status,
}: {
  readonly status: PanelStatus
  readonly error: ChatGPTError | null
}) => {
  const { retry } = useActions()
  // A finished outline is its own message, and a run under way is shown in the header.
  if (status === "ready" || status === "outlining") {
    return null
  }
  if (status === "error") {
    return error === null ? null : (
      <section className="notice px-4">
        <ErrorNotice error={error} retry={retry} />
      </section>
    )
  }

  return (
    <section className="notice">
      <Empty className="p-4 text-base">
        {status === "signed-out" ? <SignInNotice /> : null}
        {status === "extracting" ? (
          <p className="text-muted-foreground flex items-center gap-2">
            <Spinner aria-hidden="true" />
            Reading the page…
          </p>
        ) : null}
        {status === "idle" ? <IdleNotice /> : null}
        {status === "empty" ? (
          <>
            <p>This page has no text to outline.</p>
            <Button className={PRIMARY} data-osz-action="retry" onClick={retry}>
              Try again
            </Button>
          </>
        ) : null}
        {status === "restricted" ? <RestrictedNotice /> : null}
      </Empty>
    </section>
  )
}
