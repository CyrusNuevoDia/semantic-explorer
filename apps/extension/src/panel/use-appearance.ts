import { useLayoutEffect } from "react"

import { fontFamilyOf, fontSizeOf } from "../settings/appearance"
import { usePanel } from "./panel-context"

/**
 * Applies the reader's typeface and size to the whole panel, as they change. Both go on the root
 * element, which every rem-based size scales from and every element inherits its family from.
 * The family is the reader's own text, so it is set through the CSSOM, which drops a value that
 * is not a valid `font-family`; the panel then keeps its default.
 */
export const useAppearance = (): void => {
  const family = usePanel((state) => fontFamilyOf(state.saved.fontFamily))
  const size = usePanel((state) => fontSizeOf(state.saved.fontSize))

  useLayoutEffect(() => {
    const { style } = document.documentElement
    style.setProperty("font-size", `${size}px`)
    style.removeProperty("font-family")
    if (family !== null) {
      style.setProperty("font-family", family)
    }
  }, [family, size])
}
