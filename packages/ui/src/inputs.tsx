import React, { useId, type ComponentProps } from "react"
import { Search, Star, Check } from "lucide-react"
import { Input } from "./components"
import { Radio } from "./fields"

type Props = ComponentProps<"input">
export function SearchBox(props: Props) {
  return (
    <div className="v-search">
      <Search aria-hidden />
      <Input {...props} type="search" />
    </div>
  )
}
export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea rows={4} {...props} />
}
export function Slider(props: Props) {
  return <Input {...props} type="range" />
}
export function ColorPicker(props: Props) {
  return <Input {...props} type="color" />
}
export function TimePicker(props: Props) {
  return <Input {...props} type="time" />
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} />
}
type Group = {
  label: string
  name?: string
  defaultValue?: string
  disabled?: boolean
  onChange?: (value: string) => void
}
export function RadioGroup({
  label,
  name,
  options,
  defaultValue,
  disabled,
  onChange,
}: Group & { options: string[] }) {
  const id = useId()
  return (
    <fieldset disabled={disabled}>
      <legend>{label}</legend>
      {options.map((value) => (
        <label key={value}>
          <Radio
            name={name ?? id}
            value={value}
            defaultChecked={defaultValue === value}
            onChange={() => onChange?.(value)}
          />
          {value}
        </label>
      ))}
    </fieldset>
  )
}
export function SwatchPicker({
  label,
  name,
  colors,
  defaultValue,
  disabled,
  onChange,
}: Group & { colors: Record<string, string> }) {
  const id = useId()
  return (
    <fieldset className="v-choices" disabled={disabled}>
      <legend>{label}</legend>
      {Object.entries(colors).map(([title, color]) => (
        <label key={title} title={title} style={{ backgroundColor: color }}>
          <Radio
            aria-label={title}
            name={name ?? id}
            value={color}
            defaultChecked={defaultValue === color}
            onChange={() => onChange?.(color)}
          />
          <Check aria-hidden />
        </label>
      ))}
    </fieldset>
  )
}
export function Rating({
  label,
  name,
  defaultValue,
  disabled,
  onChange,
}: Omit<Group, "defaultValue" | "onChange"> & {
  defaultValue?: number
  onChange?: (value: number) => void
}) {
  const id = useId()
  return (
    <fieldset className="v-choices v-stars" disabled={disabled}>
      <legend>{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n}>
          <Radio
            name={name ?? id}
            aria-label={n + " out of 5"}
            value={n}
            defaultChecked={defaultValue === n}
            onChange={() => onChange?.(n)}
          />
          <Star aria-hidden />
        </label>
      ))}
    </fieldset>
  )
}
export function RatingDisplay({ value }: { value: number }) {
  return (
    <span className="v-cluster">
      <Star fill="currentColor" aria-hidden />
      {value} / 5
    </span>
  )
}
