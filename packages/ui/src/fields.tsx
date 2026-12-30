import React, { useId, useState, useEffect, useRef, type ReactNode } from "react"
import { Tag, TagGroup, Stack } from "./display"
import * as Select from "@radix-ui/react-select"
import { Check, ChevronDown, Eye, EyeOff, Search, Upload } from "lucide-react"
import { Button, Input, PortalContainer } from "./components"

type Choice = { value: string; label: string; disabled?: boolean }
type Choices = readonly (string | Choice)[]
const choices = (options: Choices) =>
  options.map((o) => (typeof o === "string" ? { value: o, label: o } : o))

type SelectProps = {
  label: string
  options: Choices
  name?: string
  placeholder?: string
  value?: string
  defaultValue?: string
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
  className?: string
  error?: string
  onChange?: (value: string) => void
}
export function SelectField({
  label,
  options,
  name,
  placeholder,
  value,
  defaultValue = "",
  required,
  disabled,
  hideLabel,
  className = "",
  error,
  onChange,
}: SelectProps) {
  const container = React.useContext(PortalContainer)
  const ref = useRef<HTMLButtonElement>(null)
  const [local, set] = useState(defaultValue)
  const id = useId()
  useEffect(() => {
    const form = ref.current?.closest("form")
    const reset = () => set(defaultValue)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [defaultValue])
  return (
    <div className={"v-choice " + className}>
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <Select.Root
        name={name}
        value={value ?? local}
        onValueChange={(v) => {
          set(v)
          onChange?.(v)
        }}
        required={required}
        disabled={disabled}
      >
        <Select.Trigger
          id={id}
          ref={ref}
          aria-label={label}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
          className="v-trigger"
        >
          <Select.Value placeholder={placeholder ?? "Choose " + label.toLowerCase()} />
          <Select.Icon asChild>
            <ChevronDown />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal container={container}>
          <Select.Content className="v-options" position="popper" sideOffset={4} collisionPadding={8}>
            <Select.Viewport>
              {choices(options).map((o) => (
                <Select.Item className="v-option" key={o.value} value={o.value} disabled={o.disabled}>
                  <Select.ItemText>{o.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {error && (
        <span role="alert" id={id + "-error"} className="v-error">
          {error}
        </span>
      )}
    </div>
  )
}
export function FormField({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label>
      {label}
      {children}
      {error ? (
        <span className="v-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <small>{hint}</small>
      ) : null}
    </label>
  )
}
export function FormSection({
  title,
  children,
  compact = false,
}: {
  title?: string
  children: ReactNode
  compact?: boolean
}) {
  return (
    <section className="v-form-section" data-compact={compact}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  )
}
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="v-actions v-form-actions">{children}</div>
}
type Props = React.ComponentProps<"input">
export function PasswordInput({ label = "Password", ...props }: Props & { label?: string }) {
  const [shown, toggle] = useState(false),
    id = useId()
  return (
    <div className="v-field">
      <label htmlFor={props.id ?? id}>{label}</label>
      <div className="v-password">
        <Input id={id} {...props} type={shown ? "text" : "password"} />
        <Button
          type="button"
          variant="ghost"
          aria-label={shown ? "Hide password" : "Show password"}
          onClick={() => toggle(!shown)}
        >
          {shown ? <EyeOff /> : <Eye />}
        </Button>
      </div>
    </div>
  )
}
export function NumberInput(props: Props) {
  return <Input inputMode="decimal" step="any" {...props} type="number" />
}
export function CurrencyInput({ currency = "IDR", ...props }: Props & { currency?: string }) {
  const digits =
    new Intl.NumberFormat(undefined, { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  return (
    <div className="v-money">
      <span>{currency}</span>
      <NumberInput step={10 ** -digits} {...props} />
    </div>
  )
}
export function DatePicker(props: Props) {
  return <Input {...props} type="date" />
}
export function Checkbox(props: Props) {
  return <Input {...props} type="checkbox" />
}
export function Radio(props: Props) {
  return <Input {...props} type="radio" />
}
export function Switch(props: Props) {
  return <Checkbox {...props} role="switch" />
}
export function MultiSelect({
  name,
  label,
  options,
  defaultValue = [],
}: {
  name: string
  label: string
  options: Choices
  defaultValue?: string[]
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {choices(options).map((o) => (
        <label key={o.value}>
          <Checkbox
            name={name}
            disabled={o.disabled}
            value={o.value}
            defaultChecked={defaultValue.includes(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}
export function FileUpload({ label, ...props }: Props & { label: string }) {
  const [file, set] = useState<File>(),
    ref = useRef<HTMLInputElement>(null)
  const [url, preview] = useState("")
  useEffect(() => {
    const form = ref.current?.form
    const reset = () => set(undefined)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [])
  useEffect(() => {
    const src = file?.type.startsWith("image/") ? URL.createObjectURL(file) : ""
    preview(src)
    return () => {
      if (src) URL.revokeObjectURL(src)
    }
  }, [file])
  return (
    <label className="v-upload">
      <span>
        <Upload /> {label}
      </span>
      <input
        ref={ref}
        {...props}
        type="file"
        onChange={(e) => {
          set(e.target.files?.[0])
          props.onChange?.(e)
        }}
      />
      {url && <img width="72" height="72" alt={file?.name} src={url} />}
    </label>
  )
}
// Search the displayed labels and submit only a selected ID.
export function Combobox({
  label,
  options,
  name,
  onChange,
  required,
  placeholder,
  defaultValue,
  disabled,
  clearOnSelect = false,
}: Omit<SelectProps, "value"> & { clearOnSelect?: boolean }) {
  const items = choices(options).filter((o) => !o.disabled)
  const initial = items.find((o) => o.value === defaultValue)
  const [query, search] = useState(initial?.label ?? ""),
    [open, show] = useState(false),
    [active, move] = useState(0)
  const id = useId(),
    ref = useRef<HTMLInputElement>(null)
  const results = items.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
  const current = items.find((o) => o.label === query)
  useEffect(() => {
    ref.current?.setCustomValidity(query && !current ? "Choose a listed option" : "")
  }, [query, current])
  useEffect(() => {
    const form = ref.current?.form
    const reset = () => {
      search(initial?.label ?? "")
      show(false)
    }
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [initial?.label])
  useEffect(() => {
    if (open) document.getElementById(id + active)?.scrollIntoView({ block: "nearest" })
  }, [active, open, id])
  function pick(item: Choice) {
    search(clearOnSelect ? "" : item.label)
    move(0)
    show(false)
    onChange?.(item.value)
  }
  return (
    <div className="v-combo">
      <label htmlFor={id}>{label}</label>
      <Search />
      <input
        ref={ref}
        id={id}
        autoComplete="off"
        role="combobox"
        aria-controls={id + "-list"}
        aria-expanded={open}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? id + active : undefined}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        value={query}
        onFocus={() => show(true)}
        onClick={() => show(true)}
        onBlur={() => show(false)}
        onChange={(e) => {
          search(e.target.value)
          move(0)
          show(true)
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation()
            e.preventDefault()
            show(false)
          }
          if (e.key === "Enter" && open && results[active]) {
            e.preventDefault()
            pick(results[active])
          }
          if (["ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault()
            show(true)
            move(Math.max(0, Math.min(results.length - 1, active + (e.key === "ArrowUp" ? -1 : 1))))
          }
        }}
      />
      <input type="hidden" name={name} disabled={disabled} value={current?.value ?? ""} />
      {open && (
        <div id={id + "-list"} className="v-options" role="listbox" aria-label={label}>
          {results.map((item, i) => (
            <div
              className="v-option"
              key={item.value}
              role="option"
              aria-selected={i === active}
              id={id + i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(item)}
            >
              {item.label}
            </div>
          ))}
          {results.length === 0 && <div role="status">No matches</div>}
        </div>
      )}
    </div>
  )
}

export function TagPicker({
  label,
  name,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string
  name?: string
  options: Choices
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
}) {
  const items = choices(options)
  return (
    <Stack>
      <Combobox
        label={label}
        options={items.filter((i) => !value.includes(i.value))}
        disabled={disabled}
        clearOnSelect
        onChange={(item) => onChange([...value, item])}
      />
      {value.length > 0 && (
        <TagGroup label={label}>
          {value.map((id) => (
            <React.Fragment key={id}>
              <input type="hidden" name={name} disabled={disabled} value={id} />
              <Tag
                label={items.find((i) => i.value === id)?.label ?? id}
                onRemove={disabled ? undefined : () => onChange(value.filter((v) => v !== id))}
              />
            </React.Fragment>
          ))}
        </TagGroup>
      )}
    </Stack>
  )
}
