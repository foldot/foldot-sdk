# Foldot React SDK

For Foldot design, UI implementation or review, use `$foldot-design` when available. Read the relevant section of its design philosophy before editing and check the real route afterward. Keep the artwork and selection in view. Use one full-height column beside the canvas for sustained tasks such as Comments, Layers and Properties. Give icon actions accessible names and hover labels. Use the existing 4 px grid, concentric corners and Kubai Line icons. Keep sharing scope explicit. Preserve the website slogan and demonstrate one editable project across views.

Apply these rules throughout this repository. Start with `src/styles.css` and the owning React component. Keep editor defaults scoped to the instance so two embeds with different themes can coexist. Keep the existing CSS entry point, public API and document contract compatible. Verify changes in a consuming app as well as the SDK demo.

## Foldot design language 1.1

Keep the editor quiet so the work stands out. These rules cover the application shell, editor UI, embeds, previews, review and presentation controls. Apply them to new UI and to existing UI you touch. Prefer an existing shared component or semantic CSS variable. If a value is missing, define it once at the UI boundary. Avoid one-off colors, radii, gaps and host overrides. Preserve existing public theme hooks.

### Theme and ownership

- Theme the workspace and controls only. Never recolor or resize authored objects, document paper, text, images, prototypes or exported content. Do not write UI preferences to document data, collaboration history or undo. Scope styles to controls. Watch for inherited fonts, SVG rules, CSS filters and portals outside the theme root.
- Use role-based values (light / dark). Share the same mapping across the SDK and its hosts. Use the `--fd-ui-*` names below for new tokens. Keep existing aliases working.

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `stage` | `#F5F7F6` | `#0E1B29` | Workspace outside the artwork |
| `surface` | `#FFFFFF` | `#172B40` | Toolbars, panels, menus and dialogs |
| `ink`, `action` | `#102339` | `#EDF4F8` | Text and one primary action per task |
| `on-action` | `#FFFFFF` | `#102339` | Primary button text and icons |
| `muted` | `#526477` | `#B2C1CF` | Captions and secondary status |
| `active`, `keyboard` | `#007668` | `#76E0CC` | Current tool, links and focus |
| `on-active` | `#FFFFFF` | `#102339` | Foreground of the solid current tool |
| `tint` | `#DCF3EE` | `#153D43` | Selected row with active text and a check or weight change |
| `hover` | `#EEF2F4` | `#263D52` | Neutral hover |
| `divider` | `#DCE3E6` | `#32485C` | Decorative separators |
| `control-edge` | `#788796` | `#8296A8` | Necessary field and control boundaries |
| `caution` | `#905206` | `#FFCC80` | Offline or pending, with a label |
| `error` | `#B3362D` | `#FF9A8F` | Errors and destructive actions, with explicit text |

- Use solid active fill, contrasting icon and pressed state for the current tool. Keep focus visible alongside selection and hover. Give icon buttons accessible names, keyboard access and tooltips. Include shortcuts where available. Never rely on color alone. Minimum contrast is 4.5:1 for normal text and 3:1 for required UI edges, icons and focus.
- Reserve bright green `#00CEAC`, the orange dot `#FF592B` and folded corners for branding or template covers. Keep illustrations, decorative motion and display type out of editor controls.

### Geometry in CSS pixels

- Radii are 2 for resize handles, 4 for tags and keycaps, 8 for buttons and fields, 12 for floating bars, menus and panels, 16 for dialogs and 20 for showcase cards. Use circles for avatars and connection ports. Reserve the full pill for the website's main entry.
- Use a 4 px spacing grid. Toolbar padding and gap are 4, so the 8 radius control nests in a 12 radius bar. Use 8 between icon and label or adjacent fields, 12 for field insets and menu rows horizontally, 16 for panel padding and group gaps, 24 for dialog padding, 32 between major sections. Keep 48 and 64 for marketing sections.
- Use a 1 px divider for decoration and a 1 px control edge where a boundary identifies an input. Inset the bar outline or use a zero-offset shadow so it adds no size. Avoid stacked borders and double shadows. Keyboard focus appears immediately with a 2 px ring and 2 px gap. Invalid fields keep their error border, explanation and focus ring.
- Standard / compact / touch sizes are 40 / 32 / 44 for tool buttons, 20 / 16 / 20 for icons, 36 / 32 / 44 for text buttons and fields, 48 / 40 / 52 for the outer toolbar. Minimum hit area is 24 × 24 with a precise pointer and 44 × 44 on touch, even in compact mode. Prevent overlapping targets.
- Use DM Sans with system CJK and sans-serif fallbacks. Size/line-height/weight are 12/16/500 for labels, 14/20/500 for controls, 16/26/400 for reading, 18/26/600 for panel titles. Use tabular numerals for dimensions. Use [Kubai Icons](https://github.com/kubai087/kubai-icons) for all interface icons. Import named components from `kubai-icons-react/line`, inherit currentColor and use 1.75 stroke width. Prefer a semantic alias when names differ. Keep branding, document artwork, live geometry previews and keyboard notation intact. Verify accessible names, pressed states and reduced motion. Use the official kubai-icons skill (Line) for missing artwork. Animate from the control with trigger="auto", or trigger="parent" for state glyphs and sliders. Keep focus on the control. Preserve reduced motion and disabled states.

### Canvas behavior

- Use the actual background beneath the selection. Draw a 1.5 px outline offset 4 in `#007668` on light artwork or `#76E0CC` on dark. Add a contrasting halo on images. Keep square resize handles 8 × 8 (10 on touch) and circular ports 10 across at every zoom. Hide crowded side handles before corners and offer numeric editing.
- Use container width for layout and input capabilities for hit areas. Above 680 px keep creation tools on the left, document controls top left, sharing top right and zoom bottom right. At 680 px and below move tools to the bottom, put overflow under More and separate zoom. Allow 16 px from edges (12 on touch) plus safe areas. Flip or constrain popovers to keep the selection and focused field visible.
- Direct manipulation and focus are instant. Press, state changes, panels and dialogs take 100, 120, 180 and 240 ms respectively. Honor reduced motion and leave document playback settings intact.

### Evidence for UI changes

Run the repository build and affected tests following CONTRIBUTING.md. Check the real route with a synthetic board on desktop and phone, in light and dark, with keyboard navigation and 200% zoom. Exercise default, hover, pressed, selected, focused, disabled, loading, empty and error states where relevant. Check long labels, IME input, edge collisions, modal focus return and touch targets. Compare document data and exported artwork across themes on white, dark and photo backgrounds. Include regression coverage and screenshots. Report any untested paths.
