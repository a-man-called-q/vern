import React, { useState, useEffect, createContext, useContext, type ReactNode } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { Slot } from "@radix-ui/react-slot"
import {
  X,
  Moon,
  Sun,
  Menu,
  Bell,
  Puzzle,
  ChartColumn,
  ClipboardList,
  Warehouse,
  Settings,
  Receipt,
  Landmark,
  Boxes,
  BookOpen,
  Users,
  ShieldCheck,
  Building2,
  History,
  CreditCard,
  ShoppingCart,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react"
export { ClipboardList, LogOut, Plus, Eye, EyeOff, Palette, PanelsTopLeft, Table2 } from "lucide-react"

type Children = { children: ReactNode }
const Theme = createContext({ dark: false, toggle: () => {} })
export const PortalContainer = createContext<HTMLDivElement | null>(null)
export function VernUI({
  children,
  style,
}: Children & { style?: React.CSSProperties & Partial<Record<`--${string}`, string>> }) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const [dark, set] = useState(false)
  useEffect(() => {
    let saved
    try {
      saved = localStorage.getItem("vern-theme")
    } catch {}
    set(saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches)
  }, [])
  function toggle() {
    set(!dark)
    try {
      localStorage.setItem("vern-theme", dark ? "light" : "dark")
    } catch {}
  }
  return (
    <PortalContainer.Provider value={root}>
      <Theme.Provider value={{ dark, toggle }}>
        <div ref={setRoot} className="vern" data-theme={dark ? "dark" : "light"} style={style}>
          {children}
        </div>
      </Theme.Provider>
    </PortalContainer.Provider>
  )
}
export function Button({
  variant = "default",
  asChild,
  className = "",
  ...props
}: React.ComponentProps<"button"> & {
  variant?: "default" | "outline" | "ghost" | "destructive"
  asChild?: boolean
}) {
  const Tag = asChild ? Slot : "button"
  return (
    <Tag
      data-slot="button"
      className={`v-btn v-${variant} inline-flex items-center justify-center gap-2 ${className}`}
      {...props}
    />
  )
}
export function Input(props: React.ComponentProps<"input">) {
  return <input data-slot="input" {...props} />
}
export function ThemeToggle() {
  const { dark, toggle } = useContext(Theme)
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  )
}
export function Page({ children }: Children) {
  return <section className="v-page">{children}</section>
}
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="v-heading">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
export function Sheet({ title, children, onClose }: { title: string; onClose: () => void } & Children) {
  const container = useContext(PortalContainer)
  const [previous] = useState(() => (typeof document === "undefined" ? null : document.activeElement))
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="v-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className="v-sheet"
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            if (previous instanceof HTMLElement) previous.focus()
          }}
        >
          <div className="v-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button aria-label="Close panel" variant="ghost">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
const icons: Record<string, LucideIcon> = {
  notifications: Bell,
  modules: Puzzle,
  analytics: ChartColumn,
  audit: History,
  subscriptions: CreditCard,
  overview: LayoutGrid,
  orders: ShoppingCart,
  claims: Receipt,
  warehouse: Warehouse,
  settings: Settings,
  purchases: ShoppingCart,
  ledger: Landmark,
  records: ClipboardList,
  Purchases: ShoppingCart,
  Orders: ShoppingCart,
  Stock: Boxes,
  Journal: BookOpen,
  Access: ShieldCheck,
  Membership: Users,
  Organization: Building2,
  Audit: History,
  Subscriptions: CreditCard,
}
export function NavItem({
  label,
  active,
  href,
  onClick,
  iconKey = label,
  icon: Icon = Object.hasOwn(icons, iconKey) ? icons[iconKey] : LayoutGrid,
}: {
  label: string
  active: boolean
  href?: string
  onClick?: () => void
  iconKey?: string
  icon?: LucideIcon
}) {
  const content = (
    <>
      <Icon />
      <span>{label}</span>
    </>
  )
  const props = {
    "aria-current": active ? ("page" as const) : undefined,
    title: label,
    "aria-label": label,
  }
  return href ? (
    <a {...props} href={href}>
      {content}
    </a>
  ) : (
    <button type="button" {...props} onClick={onClick}>
      {content}
    </button>
  )
}
export function AppShell({
  brand,
  nav,
  section,
  tools,
  profile,
  children,
}: Children & {
  brand: ReactNode
  nav: ReactNode
  section: string
  tools?: ReactNode
  profile?: ReactNode
}) {
  const [compact, collapse] = useState(false)
  const menu = React.useRef<HTMLElement>(null)
  useEffect(() => {
    const active = menu.current?.querySelector<HTMLElement>("[aria-current=page]")
    if (active && matchMedia("(max-width:900px)").matches)
      active.scrollIntoView({ inline: "nearest", block: "nearest" })
  }, [section])
  return (
    <div className="v-shell" data-compact={compact}>
      <div className="v-logo">{brand}</div>
      <header className="v-bar">
        <Button
          variant="ghost"
          aria-label="Toggle sidebar"
          aria-expanded={!compact}
          onClick={() => collapse(!compact)}
        >
          <Menu />
        </Button>
        <h1>{section}</h1>
        <ThemeToggle />
      </header>
      {tools && <div className="v-tools">{tools}</div>}
      <aside>
        <nav ref={menu} aria-label="Modules">
          {nav}
        </nav>
      </aside>
      {profile && <div className="v-profile">{profile}</div>}
      <div className="v-content">{children}</div>
    </div>
  )
}

export type Branding = { name: string; logo?: string; darkLogo?: string; background?: string }
export function Brand({ name, logo, darkLogo }: Branding) {
  const { dark } = useContext(Theme)
  const image = dark && darkLogo ? darkLogo : logo
  return (
    <div className="v-brand">
      {image ? (
        <img src={image} alt="" />
      ) : (
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <path fill="currentColor" opacity=".7" d="M11 16a9 9 0 0118 0z" />
          <path fill="currentColor" d="M1 11l5-3 14 22L34 8l5 3-16 25h-6z" />
          <path fill="currentColor" opacity=".4" d="M14 19h12l-6 9z" />
        </svg>
      )}
      <span>{name}</span>
    </div>
  )
}
export function AuthLayout({ brand, children }: Children & { brand: Branding }) {
  return (
    <div className="v-auth">
      {brand.background ? (
        <img className="v-landscape" alt="" src={brand.background} />
      ) : (
        <svg
          className="v-landscape"
          viewBox="0 0 1440 850"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="1065" cy="346" r="85" fill="currentColor" opacity=".055" />
          {Array.from({ length: 38 }, (_, n) => (
            <path
              key={n}
              d={`M-60 ${350 + n * 8} C350 ${300 + n * 3},440 ${800 - n},840 ${520 + n * 6} S1280 ${396 + n * 9},1500 ${310 + n * 6}`}
              stroke="currentColor"
              opacity=".085"
              fill="none"
            />
          ))}
          {Array.from({ length: 32 }, (_, n) => (
            <path
              key={n}
              d={`M-20 ${575 + n * 6} Q340 ${320 + n * 6},700 ${550 + n * 5} T1470 ${442 + n * 10}`}
              stroke="currentColor"
              opacity=".06"
              fill="none"
            />
          ))}
        </svg>
      )}
      <ThemeToggle />
      <div className="v-box">
        <Brand {...brand} />
        {children}
      </div>
    </div>
  )
}
export function NavigationGroup({ label, children }: Children & { label: string }) {
  return (
    <div role="group" aria-label={label} className="v-nav-group">
      <span>{label}</span>
      {children}
    </div>
  )
}
export function DashboardGrid({ children }: Children) {
  return <div className="v-dashboard">{children}</div>
}
export function DashboardPanel({
  title,
  children,
  action,
}: Children & { title: string; action?: ReactNode }) {
  return (
    <section className="v-panel">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}
