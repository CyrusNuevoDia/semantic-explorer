import { failure } from "@open-semantic-zoom/chatgpt/errors"
import type { ChatGPTError } from "@open-semantic-zoom/chatgpt/errors"
import { createGistParser } from "@open-semantic-zoom/outline/gist-parser"
import {
  DEFAULT_GIST_BLOCK_CHARS,
  GIST_INSTRUCTIONS,
  renderGistInput,
} from "@open-semantic-zoom/outline/gist-prompt"
import type { Movement } from "@open-semantic-zoom/outline/movement"

import { requestWithImages } from "./input-images"
import type { TokenUsage } from "./model-stream"
import { parsedCall } from "./parsed-call"
import type { CallDeps, CallObserver } from "./parsed-call"

/** How one movement's gist call ended. */
export type GistOutcome =
  | { readonly ok: true; readonly gist: string; readonly usage: TokenUsage }
  | { readonly ok: false; readonly error: ChatGPTError }

const textEvents = (text: string): string[] => (text === "" ? [] : [text])

/**
 * Runs one movement's gist call and reports each piece of gist text to append as it comes.
 * `movement` must be closed, because the prompt is built from its final range.
 */
export const gistMovement = async (
  deps: CallDeps,
  movement: Movement,
  observer: CallObserver<string>
): Promise<GistOutcome> => {
  const parser = createGistParser()
  const request = await requestWithImages(
    deps.loadImages,
    deps.signal,
    GIST_INSTRUCTIONS,
    (maxImages) => renderGistInput(deps.blocks, movement, DEFAULT_GIST_BLOCK_CHARS, maxImages)
  )
  const end = await parsedCall(
    deps,
    request,
    {
      end: () => textEvents(parser.end()),
      push: (delta) => textEvents(parser.push(delta)),
    },
    observer
  )
  if (!end.ok) {
    // Half a sentence is not a gist, so nothing of a cut-off response is kept: the row shows
    // that its summary was not written, and the call can be made again.
    parser.abort()
    return end
  }
  const gist = parser.gist()
  return gist === ""
    ? { error: failure("invalid-response"), ok: false }
    : { gist, ok: true, usage: end.usage }
}
