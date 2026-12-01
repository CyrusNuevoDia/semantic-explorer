import * as arxivURL from "@open-semantic-zoom/outline/arxiv-url?raw"
import * as blockLine from "@open-semantic-zoom/outline/block-line?raw"
import * as compactParser from "@open-semantic-zoom/outline/compact-parser?raw"
import * as compactParts from "@open-semantic-zoom/outline/compact-parts?raw"
import * as compactPrompt from "@open-semantic-zoom/outline/compact-prompt?raw"
import * as exploreParser from "@open-semantic-zoom/outline/explore-parser?raw"
import * as explorePrompt from "@open-semantic-zoom/outline/explore-prompt?raw"
import * as gistLine from "@open-semantic-zoom/outline/gist-line?raw"
import * as gistParser from "@open-semantic-zoom/outline/gist-parser?raw"
import * as gistPrompt from "@open-semantic-zoom/outline/gist-prompt?raw"
import * as limits from "@open-semantic-zoom/outline/limits?raw"
import * as lineFeed from "@open-semantic-zoom/outline/line-feed?raw"
import * as movement from "@open-semantic-zoom/outline/movement?raw"
import * as outlineParser from "@open-semantic-zoom/outline/outline-parser?raw"
import * as outlinePrompt from "@open-semantic-zoom/outline/outline-prompt?raw"
import * as promptContext from "@open-semantic-zoom/outline/prompt-context?raw"
import * as relatedParser from "@open-semantic-zoom/outline/related-parser?raw"
import * as relatedPrompt from "@open-semantic-zoom/outline/related-prompt?raw"
import * as sectionSplit from "@open-semantic-zoom/outline/section-split?raw"
import * as textFlow from "@open-semantic-zoom/outline/text-flow?raw"
import * as windows from "@open-semantic-zoom/outline/windows?raw"
import * as words from "@open-semantic-zoom/outline/words?raw"

/**
 * Identifies the fixed instructions, the code that plans and renders each prompt's input, and the
 * parsers and limits, because what is cached is what the parsers made of the responses. A change
 * to any of them makes every cached page a miss; the package is settled, so that is rare.
 */
export const versionOfPrompts = async (sources: readonly string[]): Promise<string> => {
  const bytes = new TextEncoder().encode(JSON.stringify(sources))
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** Computed once as the panel opens, in parallel with reading settings and extracting the page. */
export const PROMPT_VERSION = versionOfPrompts(
  [
    arxivURL,
    blockLine,
    compactParser,
    compactParts,
    compactPrompt,
    exploreParser,
    explorePrompt,
    gistLine,
    gistParser,
    gistPrompt,
    limits,
    lineFeed,
    movement,
    outlineParser,
    outlinePrompt,
    promptContext,
    relatedParser,
    relatedPrompt,
    sectionSplit,
    textFlow,
    windows,
    words,
  ].map((source) => source.default)
)
