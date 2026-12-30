import React, { type ReactNode, type ComponentProps, useContext } from "react"
import { createPortal } from "react-dom"
import { CircleAlert, Info, LoaderCircle, X } from "lucide-react"
import { Button, PortalContainer } from "./components"

type Content = { children: ReactNode }
export function Portal({ children }: Content) {
  const root = useContext(PortalContainer)
  return root ? createPortal(children, root) : null
}
export function Stack({ children }: Content) {
  return <div className="v-stack">{children}</div>
}
export function Cluster({ children }: Content) {
  return <div className="v-cluster">{children}</div>
}
export function Divider() {
  return <hr className="v-divider" />
}
export function Card({ children, ...props }: ComponentProps<"article">) {
  return (
    <article {...props} className={["v-card v-stack", props.className].join(" ")}>
      {children}
    </article>
  )
}
export function CardHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="v-card-head">
      <div>
        <h2>{title}</h2>
        {description && <small>{description}</small>}
      </div>
      {action}
    </header>
  )
}
export function CardFooter({ children }: Content) {
  return <footer className="v-cluster">{children}</footer>
}
export function Image({
  alt,
  width,
  height,
  ...props
}: ComponentProps<"img"> & { alt: string; width: number; height: number }) {
  return (
    <img
      {...props}
      className={["v-image", props.className].join(" ")}
      alt={alt}
      width={width}
      height={height}
    />
  )
}
export function Label(props: ComponentProps<"label">) {
  return <label {...props} />
}
export function Link(props: ComponentProps<"a">) {
  return <a {...props} className={["v-anchor", props.className].join(" ")} />
}
export function Text({
  tone = "default",
  children,
}: Content & { tone?: "default" | "muted" | "strong" }) {
  return (
    <span className="v-text" data-tone={tone}>
      {children}
    </span>
  )
}
export function Breadcrumb({
  items,
  label = "Breadcrumb",
}: {
  items: { label: string; href: string }[]
  label?: string
}) {
  return (
    <nav aria-label={label}>
      <ol className="v-crumbs">
        {items.map((item, index) => (
          <li key={item.href}>
            {index === items.length - 1 ? (
              <span aria-current="page">{item.label}</span>
            ) : (
              <Link href={item.href}>{item.label}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
type Person = { name: string; src?: string }
export function Avatar({ name, src }: Person) {
  return (
    <span className="v-avatar" role="img" aria-label={name} title={name}>
      {src ? (
        <img src={src} alt="" width="32" height="32" />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  )
}
export function Persona({ name, src, description }: Person & { description?: string }) {
  return (
    <div className="v-cluster">
      <span aria-hidden>
        <Avatar name={name} src={src} />
      </span>
      <div>
        {name}
        {description && <small className="v-sub">{description}</small>}
      </div>
    </div>
  )
}
export function AvatarGroup({ people, limit = 4 }: { people: Person[]; limit?: number }) {
  return (
    <div className="v-avatars">
      {people.slice(0, limit).map((p) => (
        <Avatar key={p.name} {...p} />
      ))}
      {people.length > limit && (
        <span
          title={people
            .slice(limit)
            .map((p) => p.name)
            .join(", ")}
        >
          +{people.length - limit}
        </span>
      )}
    </div>
  )
}
export function Badge({ children }: Content) {
  return <strong className="v-badge">{children}</strong>
}
export function CounterBadge({ count, label }: { count: number; label: string }) {
  return count > 0 ? (
    <Badge>
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="v-sr">
        {count} {label}
      </span>
    </Badge>
  ) : null
}
export function Tag({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span className="v-tag">
      {label}
      {onRemove && (
        <Button type="button" aria-label={"Remove " + label} variant="ghost" onClick={onRemove}>
          <X />
        </Button>
      )}
    </span>
  )
}
export function TagGroup({ label, children }: Content & { label: string }) {
  return (
    <div role="group" aria-label={label} className="v-cluster">
      {children}
    </div>
  )
}
export function MessageBar({
  children,
  urgent = false,
  onDismiss,
}: Content & { urgent?: boolean; onDismiss?: () => void }) {
  const Icon = urgent ? CircleAlert : Info
  return (
    <div className="v-messagebar" role={urgent ? "alert" : "status"}>
      <Icon aria-hidden />
      <div>{children}</div>
      {onDismiss && (
        <Button type="button" aria-label="Dismiss" variant="ghost" onClick={onDismiss}>
          <X />
        </Button>
      )}
    </div>
  )
}
export function ProgressBar({
  label,
  value,
  max = 100,
}: {
  label: string
  value?: number
  max?: number
}) {
  return (
    <label>
      {label}
      <progress max={max} value={value} />
    </label>
  )
}
export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="v-cluster">
      <LoaderCircle aria-hidden className="v-spin" />
      {label}
    </span>
  )
}
export function Skeleton({ lines = 3, label = "Loading" }: { lines?: number; label?: string }) {
  return (
    <div role="status" className="v-stack">
      <span className="v-sr">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <span className="v-placeholder" key={i} />
      ))}
    </div>
  )
}
export function EmptyState({
  title,
  children,
  action,
}: Content & { title: string; action?: ReactNode }) {
  return (
    <section className="v-blank">
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </section>
  )
}
export function List({ children }: Content) {
  return (
    <ul className="v-items">
      {React.Children.map(children, (item) => item != null && <li>{item}</li>)}
    </ul>
  )
}
export function Table({
  label,
  columns,
  rows,
}: {
  label: string
  columns: string[]
  rows: ReactNode[][]
}) {
  return (
    <div className="v-scroll" tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export type TreeNode = { label: string; children?: TreeNode[]; href?: string }
export function Tree({ items }: { items: TreeNode[] }) {
  return (
    <ul className="v-tree">
      {items.map((i) => (
        <li key={i.label}>
          {i.children ? (
            <details>
              <summary>{i.label}</summary>
              <Tree items={i.children} />
            </details>
          ) : i.href ? (
            <Link href={i.href}>{i.label}</Link>
          ) : (
            i.label
          )}
        </li>
      ))}
    </ul>
  )
}
