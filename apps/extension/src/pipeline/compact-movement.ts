import { failure } from "@open-semantic-zoom/chatgpt/errors"
import type { ChatGPTError } from "@open-semantic-zoom/chatgpt/errors"
import { createCompactParser } from "@open-semantic-zoom/outline/compact-parser"
import type { CompactEvent } from "@open-semantic-zoom/outline/compact-parser"
import { renderCompactInput } from "@open-semantic-zoom/outline/compact-prompt"
import type { BlockRange, CompactParagraph, Movement } from "@open-semantic-zoom/outline/movement"
import { SHARED_CONTEXT } from "@open-semantic-zoom/outline/prompt-context"

import { requestWithImages } from "./input-images"
import type { TokenUsage } from "./model-stream"
import { parsedCall } from "./parsed-call"
import type { CallDeps, CallObserver } from "./parsed-call"

/** How one compact call ended. */
export type CompactOutcome =
  | {
      readonly ok: true
      readonly paragraphs: readonly CompactParagraph[]
      readonly usage: TokenUsage
    }
  | { readonly ok: false; readonly error: ChatGPTError }

/**
 * Runs one compact call, which retells `part` of a movement (a range from `planCompactParts`, the
 * whole movement when it is short), and reports the compact parser's events as they come.
 * `movement` must be final, because the prompt and the parts are both built from its range.
 */
export const compactMovement = async (
  deps: CallDeps,
  movement: Movement,
  part: BlockRange,
  observer: CallObserver<CompactEvent>
): Promise<CompactOutcome> => {
  const parser = createCompactParser(part)
  const request = await requestWithImages(
    deps.loadImages,
    deps.signal,
    SHARED_CONTEXT,
    (maxImages) => renderCompactInput(deps.blocks, movement, part, { maxImages, page: deps.page })
  )
  const end = await parsedCall(deps, request, parser, observer)
  if (!end.ok) {
    // The stream was cut off. Aborting keeps what was typed of the last paragraph and drops a
    // line that had not got past its range, so what stays on screen is whole paragraphs. A
    // cancelled call's parser is aborted too, but nobody is shown its last words.
    const closing = parser.abort()
    if (end.error.kind !== "cancelled" && closing.length > 0) {
      observer.events(closing, deps.now())
    }
    return end
  }
  const paragraphs = parser.paragraphs()
  // A part may skip boilerplate and the section's opening heading, but code, tables and
  // subsequent headings each require a retelling even if another part has already returned text.
  if (
    !paragraphs.some((paragraph) => paragraph.text.trim() !== "") &&
    deps.blocks.some(
      (block) =>
        block.index >= part.start &&
        block.index <= part.end &&
        (block.kind === "code" ||
          block.kind === "table" ||
          (block.kind === "heading" && block.index !== movement.range.start))
    )
  ) {
    return { error: failure("invalid-response"), ok: false }
  }
  return { ok: true, paragraphs, usage: end.usage }
}
