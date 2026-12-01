import type { InputImage } from "@open-semantic-zoom/outline/block-line"

import type { ImageSource } from "./image-loader"
import type { ModelRequest } from "./model-stream"

/** What the outline, gist and points renderers return: the text, and the images it numbers. */
export type RenderedInput = { readonly text: string; readonly images: readonly InputImage[] }

/**
 * Builds a request whose input may carry images. `render` renders the input with the renderer's
 * own image cap when given `undefined`, and with none when given 0.
 *
 * If any image cannot be loaded, the input is rendered again without images and sent as text:
 * leaving out one image would make the `(image N)` numbers after it point at the wrong picture.
 * An input with no images is not delayed at all.
 */
export const requestWithImages = async (
  loadImages: ImageSource,
  signal: AbortSignal,
  instructions: string,
  render: (maxImages: number | undefined) => RenderedInput
): Promise<ModelRequest> => {
  const rendered = render(undefined)
  if (rendered.images.length === 0) {
    return { input: rendered.text, instructions }
  }
  const images = await loadImages(rendered.images, signal)
  return images === null
    ? { input: render(0).text, instructions }
    : { images, input: rendered.text, instructions }
}
