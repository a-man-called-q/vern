# Vern UI

## Inspect and test the UI

Run `bun run storybook` and open the [component catalog](http://127.0.0.1:6007/?path=/story/overview-component-catalog--browse). Restart the dev server after changing Storybook addons. Filter by name or category, open a component and use **Show code** to copy an example. Import the components from `@vernjs/ui`. Use **Foundations** to compare colors and typography across themes.

| Category | Examples |
| --- | --- |
| Actions | Button, SplitButton, Toolbar, Menu |
| Content | Text, Link, Image, Brand |
| Data | DataTable, Table, List, Persona, TagGroup |
| Feedback | MessageBar, Toast, Spinner, Skeleton, ProgressBar |
| Forms | FormField, FormSection, FormActions |
| Inputs | Combobox, TagPicker, Rating, SwatchPicker, Slider |
| Layout | Card, Stack, Cluster, DashboardGrid, DashboardPanel |
| Navigation | AppShell, TabList, Accordion, Tree, Breadcrumb |
| Overlays | Sheet, Dialog, Popover, Tooltip |

To add a component page, create a file in `stories/components` with the title `Components/Category/Name`, a component reference and the `autodocs` tag. The catalog reads the Storybook index automatically. See [Button](../stories/components/Button.stories.tsx) for controls and [Menu](../stories/components/Menu.stories.tsx) for stateful examples.

Workspace stories cover sign-in, invitations, errors, an owner overview, stock, and empty and loading states. Form stories cover subscription changes, permissions, purchases and validation. These are interactive fixtures. No account or running API is needed.

Use Node 24 and set `VERN_CHROMIUM` to a local Chromium executable if Playwright has no browser installed. The browser checks use widths of 320, 390 and 1280 px in light and dark mode. They also test catalog filtering, keyboard selection, disabled commands, tag removal, FormData, reset and focus after closing a dialog or drawer. For visual regression checks, capture a reference, review it and use a different output directory for the next run. Exact PNG comparisons require the same operating system, fonts and Chromium build.

```sh
VERN_SCREENSHOTS=.scratch/reference bun run storybook:test
VERN_BASELINE=.scratch/reference VERN_SCREENSHOTS=.scratch/candidate bun run storybook:test
```

## Configure a generated project

Add a `presentation` section to the project's vern.json or to starter.json before generation. All fields are optional except the name when branding is configured. These settings are public. Keep secrets and private tenant data out of them.

```json
{
  "presentation": {
    "branding": { "name": "Northwind" },
    "home": { "tenant-admin": { "owner": "orders" } },
    "resources": {
      "orders": {
        "label": "Purchase orders",
        "singular": "order",
        "group": "Purchasing",
        "icon": "orders",
        "fields": {
          "title": { "label": "Item", "order": 1 },
          "quantity": { "unit": "pcs", "order": 2, "control": "number" }
        }
      }
    }
  }
}
```

Run `bun run vern sync` to preview the change, then `bun run vern sync --apply` and `bun run build`. Each app receives a generated src/presentation.json. Edit vern.json for future changes. Place an optional logo under apps/tenant-admin/public/logo.svg and set `branding.logo` to `/apps/tenant-admin/logo.svg` for a project with that app. Use the same path format for `darkLogo` and `background`. Omit these paths to use the built-in sunrise illustration.

The standard workspace honors explicit service links first, then the first matching role in home whose service is available to the user, then the first accessible link. Permissions stay on the server. Custom application screens control their own starting view. A number field can use `"control": "currency"` and a currency code such as IDR. A string field can use `"control": "date"`. Booleans use a switch. Presentation settings do not change stored values or database types.

Use `SelectField` for a finite list, `Combobox` for searchable labels, and `MultiSelect` for checkboxes. A SelectField option can be a string or a pair of label and nonempty value with an optional disabled flag. Use `FormSection` and `FormActions` for short settings pages. The file control previews local images and leaves persistence to the app.

For existing projects upgrade the platform packages together and review the generated changes. Upgrading retains developer-owned source. To adopt the ERP overview or subscription flow in an existing ERP, review and merge the changes in both [the starter screen](../packages/create-vern/starters/erp/files/src/purchasing/screen.tsx) and [the purchasing API](../packages/create-vern/starters/erp/files/src/purchasing/index.ts). Keep your own migrations, role checks and customizations.

## Theme playground

Run `bun run playground` in the repository root. Open the local URL printed by Vite. Change the brand color, use Customize to adjust the name and corner radius, and switch between light and dark themes. Only the theme preference persists between sessions. With the server running, run `bun run ui:browser` in another terminal to check the playground with Chromium. Set VERN_PLAYGROUND_URL if the port differs from 5173.

## Workspace layout

Use the shared header for the current section. Put list actions next to search with the DataTable actions prop. When an empty list has one clear starting action, show it directly and omit the unused filters. Open short create forms and row details in a right-hand Sheet so the list retains its search, sort and scroll position. The sheet fills the screen below 640 px.

The default Zinc theme uses white surfaces and charcoal actions in light mode. Dark mode uses a `#09090B` canvas with `#18181B` panels and near-white actions. Focus, selection, the default logo and the login illustration use the same monochrome palette. The workspace uses Inter, a 212 px sidebar and a 44 px desktop header. Content insets are 16 px and increase to 24 px at 1024 px. Interactive controls use 36 px on touch devices and 28 px on desktop with a precise pointer.

## Use in a generated app

The generated route loads `@vernjs/ui/styles.css`. Workspace provides VernUI, the navigation shell and theme switcher. Import components in the app's own index.tsx. Keep app-specific code out of the managed routes.

```tsx
import { Button, DataTable, Page } from "@vernjs/ui"

type Item = { id: string; sku: string; quantity: number }

export function Inventory({ items, add }: { items: Item[]; add: () => void }) {
  return (
    <Page>
      <DataTable<Item>
        actions={<Button onClick={add}>Add item</Button>}
        label="Inventory"
        data={items}
        getRowId={item => item.id}
        columns={[
          { header: "SKU", accessorKey: "sku" },
          { header: "Quantity", accessorKey: "quantity" },
        ]}
        detail={item => <code>{item.id}</code>}
      />
    </Page>
  )
}
```

DataTable uses TanStack Table to filter, sort and paginate the supplied rows, ten per page. Server permissions and query limits still apply. Pass stable row IDs for changing data. Supply plain cells when using detail because each row becomes a button. Put secondary actions inside the Radix sheet. Keep complex creation flows on their own page.

## Customize a theme

Import a stylesheet from the app's index.tsx. Set semantic variables in pairs and check contrast in both modes.

```css
.vern[data-theme="light"] {
  --primary: #16498a;
  --primary-hover: #062b79;
  --primary-foreground: white;
  --radius: 6px;
}
.vern[data-theme="dark"] {
  --primary: #fafbbd;
  --primary-hover: #fde050;
  --primary-foreground: #062b79;
  --radius: 6px;
}
```

The [shared stylesheet](../packages/ui/src/styles.css) defines the remaining tokens. Inter is served locally. Components use shadcn-style variants, Radix primitives, Lucide and Tailwind CSS v4. For a standalone Vite app, register the Tailwind Vite plugin, import the shared stylesheet once and wrap the app in VernUI. The shared Tailwind source list covers the package components. Add your own Tailwind entry for custom utility classes.
