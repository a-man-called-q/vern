import React, { useState } from "react"
import {
  Button,
  Checkbox,
  Combobox,
  CurrencyInput,
  DatePicker,
  FileUpload,
  FormActions,
  FormField,
  FormSection,
  Input,
  MultiSelect,
  NumberInput,
  Radio,
  SelectField,
  Switch,
  ThemeToggle,
} from "@vernjs/ui"
export default { title: "Forms" }
function Settings({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  const [saved, save] = useState("")
  return (
    <div style={{ padding: 16 }}>
      <ThemeToggle />
      <FormSection compact={compact}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            save(Array.from(new FormData(event.currentTarget).values(), String).join(", "))
          }}
          onReset={() => save("")}
        >
          {children}
          <FormActions>
            <Button type="reset" variant="outline">
              Reset
            </Button>
            <Button>Preview changes</Button>
          </FormActions>
          {saved && <output>{saved}</output>}
        </form>
      </FormSection>
    </div>
  )
}
export const Subscription = () => (
  <Settings>
    <Combobox label="Organization" name="organization" options={["Acme", "Beta"]} required />
    <SelectField
      label="Plan"
      name="plan"
      required
      options={["Operations", "Business", { value: "legacy", label: "Legacy", disabled: true }]}
    />
  </Settings>
)
export const Selection = () => (
  <Settings compact>
    <SelectField
      label="Warehouse"
      name="warehouse"
      defaultValue="central"
      options={[
        { label: "Central", value: "central" },
        { label: "West", value: "west" },
      ]}
    />
    <MultiSelect label="Roles" name="roles" options={["Buyer", "Manager", "Finance"]} />
    <FormField label="Notify members">
      <Switch name="notify" />
    </FormField>
    <FormField label="Include history">
      <Checkbox name="history" />
    </FormField>
    <fieldset>
      <legend>Access</legend>
      {["Read", "Edit"].map((value) => (
        <label key={value}>
          <Radio name="access" value={value} />
          {value}
        </label>
      ))}
    </fieldset>
  </Settings>
)
export const Purchase = () => (
  <Settings>
    <FormField label="Supplier">
      <Input name="supplier" required />
    </FormField>
    <FormField label="Delivery date">
      <DatePicker name="date" />
    </FormField>
    <FormField label="Quantity">
      <NumberInput name="quantity" min={1} step={1} />
    </FormField>
    <FormField label="Unit price">
      <CurrencyInput name="price" currency="IDR" min={1} />
    </FormField>
    <FileUpload label="Invoice" name="invoice" accept="image/*,.pdf" />
  </Settings>
)
export const Invalid = () => (
  <Settings>
    <SelectField label="Plan" options={["Operations", "Business"]} error="Select a plan." required />
    <SelectField label="Region" disabled options={["West"]} defaultValue="West" />
  </Settings>
)
