import type { ChangeEvent, ReactNode } from "react"
import { useShallow } from "zustand/react/shallow"

import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

import { DEFAULT_FONT_SIZE, FONT_SIZE_RANGE, fontSizeOf } from "../settings/appearance"
import { resolveSettings } from "../settings/settings"
import { useActions, usePanel } from "./panel-context"

// The server names efforts in lower case. They are shown like every other option; the value sent
// is the server's own.
const sentenceCase = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)

// The value of the option that stands for "send nothing": the default speed, or a model that
// lists no efforts. An empty string cannot collide with a name the server gives.
const UNSET = ""

// A picker and its name. Native selects, so that scripts and assistive technology get a real
// `<select>`; shadcn's NativeSelect gives them the look of the rest of the panel.
const Setting = ({ children, name }: { readonly name: string; readonly children: ReactNode }) => (
  <label className="grid gap-1.5">
    <span className="text-sm font-medium">{name}</span>
    {children}
  </label>
)

// What the panel is set in when the reader names no typeface.
const DEFAULT_FAMILY = "Geist, system-ui, sans-serif"

/**
 * The panel's typeface and size. Each change is saved as it is typed and shows at once; an empty
 * field is the default, and a size out of range is not saved. The fields keep what the reader
 * types rather than following the store, so a save arriving mid-word never moves the cursor.
 */
export const TypeSettings = () => {
  const family = usePanel((state) => state.saved.fontFamily ?? "")
  const size = usePanel((state) => state.saved.fontSize ?? "")
  const { saveSetting } = useActions()
  const saveFamily = (event: ChangeEvent<HTMLInputElement>): void => {
    const { value } = event.target
    saveSetting("fontFamily", value.trim() === "" ? null : value)
  }
  const saveSize = (event: ChangeEvent<HTMLInputElement>): void => {
    const { value } = event.target
    if (value === "") {
      saveSetting("fontSize", null)
    } else if (fontSizeOf(value) === Number(value)) {
      saveSetting("fontSize", value)
    }
  }

  return (
    <div className="grid gap-3">
      <Setting name="Font family">
        <Input
          autoComplete="off"
          className="text-sm"
          data-osz-setting="font-family"
          defaultValue={family}
          onChange={saveFamily}
          placeholder={DEFAULT_FAMILY}
          spellCheck={false}
        />
      </Setting>
      <Setting name="Font size">
        <Input
          className="text-sm"
          data-osz-setting="font-size"
          defaultValue={size}
          inputMode="numeric"
          max={FONT_SIZE_RANGE.max}
          min={FONT_SIZE_RANGE.min}
          onChange={saveSize}
          placeholder={String(DEFAULT_FONT_SIZE)}
          step={1}
          type="number"
        />
      </Setting>
    </div>
  )
}

/**
 * The model, reasoning effort and speed pickers. Every option comes from the account's model
 * list, and the effort and speed options are the selected model's own.
 */
export const SettingsBar = () => {
  const resolved = usePanel(useShallow((state) => resolveSettings(state.models, state.saved)))
  const models = usePanel((state) => state.models)
  const settingsSaveFailed = usePanel((state) => state.settingsSaveFailed)
  const { saveSetting } = useActions()
  if (resolved === null) {
    return null
  }
  const { effort, model, tier } = resolved
  const save =
    (name: "model" | "effort" | "tier") =>
    (event: ChangeEvent<HTMLSelectElement>): void => {
      saveSetting(name, event.target.value === UNSET ? null : event.target.value)
    }

  return (
    <div className="grid gap-3">
      <Setting name="Model">
        <NativeSelect
          className="w-full"
          data-osz-setting="model"
          onChange={save("model")}
          value={model.slug}
        >
          {models.map((option) => (
            <NativeSelectOption key={option.slug} value={option.slug}>
              {option.displayName}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Setting>
      <Setting name="Effort">
        <NativeSelect
          className="w-full"
          data-osz-setting="effort"
          disabled={model.reasoningEfforts.length === 0}
          onChange={save("effort")}
          value={effort ?? UNSET}
        >
          {model.reasoningEfforts.length === 0 ? (
            <NativeSelectOption value={UNSET}>Default</NativeSelectOption>
          ) : null}
          {model.reasoningEfforts.map((option) => (
            <NativeSelectOption key={option.effort} value={option.effort}>
              {sentenceCase(option.effort)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Setting>
      <Setting name="Speed">
        <NativeSelect
          className="w-full"
          data-osz-setting="tier"
          onChange={save("tier")}
          value={tier ?? UNSET}
        >
          <NativeSelectOption value={UNSET}>Default</NativeSelectOption>
          {model.serviceTiers.map((option) => (
            <NativeSelectOption key={option.id} value={option.id}>
              {option.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Setting>
      {settingsSaveFailed ? <p role="alert">Your settings could not be saved.</p> : null}
    </div>
  )
}
