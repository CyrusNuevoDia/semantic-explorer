import { createRoot } from "react-dom/client"

import { App } from "./app"
import { startPanel } from "./controller"
import { mountInlineBridge } from "./inline-bridge"
import { PanelContext } from "./panel-context"

import "./panel.css"
import { createPanelStore } from "./store"
import { parseSwitches } from "./switches"

const store = createPanelStore()
// Started before React renders: reading the page and the stored state does not wait for a paint.
const actions = startPanel(store, parseSwitches(location.search))
// Shows the outline inside the page while the reader has inline view on.
mountInlineBridge(store, actions)
const root = document.querySelector("#root")

if (root !== null) {
  createRoot(root).render(
    <PanelContext value={{ actions, store }}>
      <App />
    </PanelContext>
  )
}
