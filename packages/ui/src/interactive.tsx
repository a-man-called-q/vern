import React, { useContext, useState, type ReactNode } from "react"
import {
  Accordion as A,
  Tabs as T,
  DropdownMenu as M,
  Popover as P,
  Tooltip as Tip,
  Dialog as D,
  Toolbar as Bar,
  Toggle,
  Toast as Notice,
} from "radix-ui"
import { ChevronDown, ChevronLeft, ChevronRight, Info, X } from "lucide-react"
import { Button, PortalContainer } from "./components"

type Content = { children: ReactNode }
type Panel = { value: string; label: string; content: ReactNode; disabled?: boolean }

export function Accordion({ items, defaultValue }: { items: Panel[]; defaultValue?: string }) {
  return (
    <A.Root className="v-accordion" type="single" collapsible defaultValue={defaultValue}>
      {items.map((item) => (
        <A.Item key={item.value} value={item.value} disabled={item.disabled}>
          <A.Header>
            <A.Trigger>
              {item.label}
              <ChevronDown />
            </A.Trigger>
          </A.Header>
          <A.Content>{item.content}</A.Content>
        </A.Item>
      ))}
    </A.Root>
  )
}
export function TabList({
  items,
  label,
  ...props
}: { items: Panel[]; label: string } & Omit<
  React.ComponentProps<typeof T.Root>,
  "children" | "orientation"
>) {
  return (
    <T.Root defaultValue={items[0]?.value} {...props}>
      <T.List aria-label={label} className="v-tabs">
        {items.map((item) => (
          <T.Trigger key={item.value} value={item.value} disabled={item.disabled}>
            {item.label}
          </T.Trigger>
        ))}
      </T.List>
      {items.map((item) => (
        <T.Content className="v-tab" key={item.value} value={item.value}>
          {item.content}
        </T.Content>
      ))}
    </T.Root>
  )
}
export function ToggleButton(props: React.ComponentProps<typeof Toggle.Root>) {
  return (
    <Toggle.Root {...props} asChild>
      <Button variant="outline" type="button">
        {props.children}
      </Button>
    </Toggle.Root>
  )
}
export function CompoundButton({
  description,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { description: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      {...props}
      className={["v-compound", props.className].join(" ")}
    >
      <span>{children}</span>
      <small>{description}</small>
    </Button>
  )
}
export function Toolbar({ label, children }: Content & { label: string }) {
  return (
    <Bar.Root aria-label={label} className="v-cluster">
      {React.Children.map(children, (child) => child && <Bar.Button asChild>{child}</Bar.Button>)}
    </Bar.Root>
  )
}
type Actions = { items: { label: string; disabled?: boolean; onSelect: () => void }[] }
export function Menu({ items, trigger }: Actions & { trigger: React.ReactElement }) {
  const container = useContext(PortalContainer)
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal container={container}>
        <M.Content className="v-flyout v-menu" sideOffset={5} collisionPadding={8}>
          {items.map((i) => (
            <M.Item disabled={i.disabled} key={i.label} onSelect={i.onSelect}>
              {i.label}
            </M.Item>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}
export function MenuButton({ label, items }: Actions & { label: string }) {
  return (
    <Menu
      items={items}
      trigger={
        <Button type="button" variant="outline">
          {label}
          <ChevronDown />
        </Button>
      }
    />
  )
}
export function SplitButton({
  label,
  items,
  onClick,
}: Actions & { label: string; onClick: () => void }) {
  return (
    <div className="v-split">
      <Button type="button" onClick={onClick}>
        {label}
      </Button>
      <Menu
        items={items}
        trigger={
          <Button type="button" aria-label={label + " options"}>
            <ChevronDown />
          </Button>
        }
      />
    </div>
  )
}
type Floating = Content & { label: string; trigger: React.ReactElement }
export function Popover({ label, trigger, children }: Floating) {
  const container = useContext(PortalContainer)
  return (
    <P.Root>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal container={container}>
        <P.Content className="v-flyout" aria-label={label} sideOffset={6} collisionPadding={8}>
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}
export function InfoLabel({ label, children }: Content & { label: string }) {
  return (
    <span className="v-cluster">
      {label}
      <Popover
        label={label}
        trigger={
          <Button type="button" variant="ghost" aria-label={"About " + label}>
            <Info />
          </Button>
        }
      >
        {children}
      </Popover>
    </span>
  )
}
export function Tooltip({ label, children }: { label: string; children: React.ReactElement }) {
  const container = useContext(PortalContainer)
  return (
    <Tip.Provider delayDuration={300}>
      <Tip.Root>
        <Tip.Trigger asChild>{children}</Tip.Trigger>
        <Tip.Portal container={container}>
          <Tip.Content sideOffset={5} collisionPadding={8} className="v-tip">
            {label}
          </Tip.Content>
        </Tip.Portal>
      </Tip.Root>
    </Tip.Provider>
  )
}
export function Dialog({
  title,
  trigger,
  children,
}: { title: string; trigger: React.ReactElement } & Content) {
  const container = useContext(PortalContainer)
  return (
    <D.Root>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal container={container}>
        <D.Overlay className="v-overlay" />
        <D.Content aria-describedby={undefined} className="v-dialog v-flyout">
          <div className="v-heading">
            <D.Title>{title}</D.Title>
            <D.Close asChild>
              <Button type="button" variant="ghost" aria-label="Close dialog">
                <X />
              </Button>
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
export function Toast({
  open,
  onOpenChange,
  children,
  duration = 5000,
}: Content & { open: boolean; onOpenChange: (open: boolean) => void; duration?: number }) {
  return (
    <Notice.Provider>
      <Notice.Root
        className="v-flyout v-cluster"
        open={open}
        onOpenChange={onOpenChange}
        duration={duration}
      >
        <Notice.Description>{children}</Notice.Description>
        <Notice.Close asChild>
          <Button type="button" variant="ghost" aria-label="Dismiss notification">
            <X />
          </Button>
        </Notice.Close>
      </Notice.Root>
      <Notice.Viewport className="v-notices" />
    </Notice.Provider>
  )
}
export function Pagination({
  page,
  total,
  onChange,
  label = "Pages",
}: {
  page: number
  total: number
  onChange: (page: number) => void
  label?: string
}) {
  return (
    <nav className="v-cluster" aria-label={label}>
      <Button
        type="button"
        variant="outline"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft />
      </Button>
      <span aria-live="polite">
        {page} / {total}
      </span>
      <Button
        type="button"
        variant="outline"
        aria-label="Next page"
        disabled={page >= total}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight />
      </Button>
    </nav>
  )
}
export function Carousel({ label, slides }: { label: string; slides: ReactNode[] }) {
  const [page, set] = useState(1)
  const current = Math.min(page, slides.length)
  if (!current) return null
  return (
    <section aria-roledescription="carousel" aria-label={label} className="v-stack">
      <div aria-live="polite">{slides[current - 1]}</div>
      <Pagination label={label + " slides"} page={current} total={slides.length} onChange={set} />
    </section>
  )
}
