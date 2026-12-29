# <img src="https://raw.githubusercontent.com/foldot/foldot-sdk/main/examples/foldot.svg" width="40" height="40" alt=""> Foldot SDK

**Unfold your ideas.** The open-source canvas you can build on.

For an earlier clone, update the remote. `git remote set-url origin https://github.com/foldot/foldot-sdk.git`

[简体中文](https://github.com/foldot/foldot-sdk/blob/main/README.zh-CN.md) · [Canvas](https://github.com/foldot/foldot) · [Roadmap and licensing](https://github.com/foldot/foldot/blob/main/docs/roadmap.md) · MIT · Alpha

Embed an infinite canvas in a React application. Use local documents, bring your own persistence, or connect to a [Foldot server](https://github.com/foldot/foldot-server).

Download `foldot-react-0.1.0-alpha.80.tgz` from the [Foldot SDK prerelease](https://github.com/foldot/foldot-sdk/releases/tag/v0.1.0-alpha.80). Run `npm install ./foldot-react-0.1.0-alpha.80.tgz` in your React 18.3.1 or 19 app. Use a bundler that handles CSS imports.

[Typed widget example](https://github.com/foldot/foldot-sdk/blob/main/examples/extension.tsx) · [Host controls](#host-controls) · [Document model](#document-contract) · [Collaboration](#live-guest-cursors) · [Playback](#standalone-prototype-playback)

**Alpha.** The TypeScript source works with modern bundlers. To build a JavaScript package with declarations, run the following in a checkout with Node 22.18+.

~~~sh
npm ci
npm test
npm run build
npm pack ./dist
~~~

Install the resulting tarball in a React 18.3.1 or 19 app. No registry release is required.

**Migration.** The package name from alpha.80 onward is `@foldot/react`. Use the `Foldot` component, `FoldotProps` and `@foldot/react/styles.css`. Earlier release archives keep the package and export names they shipped with. Upgrade the editor and server together.

~~~tsx
import { Foldot } from '@foldot/react'
import '@foldot/react/styles.css'

export default function App() {
  return <div style={{height: '100dvh'}}><Foldot /></div>
}
~~~

## Standalone player styles

On this development branch, apps that only render `Player` can import `@foldot/react/player.css`. It includes interface tokens, fonts, artwork, the screen finder and playback controls. Apps with the full editor should keep importing `@foldot/react/styles.css` once. It includes the player styles. Presentation data still comes from `presentationDocument`.

## Try the release planner

Download the standalone HTML from [the SDK example release](https://github.com/foldot/foldot-sdk/releases/tag/v0.1.0-alpha.80) and open the HTML offline. Pick a task in the sidebar, click Done on the canvas and press Undo. Select Data to inspect the typed fields. The example uses a single board shared by the host UI, custom renderer, properties panel and command menu. Reloading resets the demo.

![Release planner built with the React SDK](https://raw.githubusercontent.com/foldot/foldot-sdk/main/docs/workspace.png)

Build it from this repository with `npm ci` and `npm run demo`. Open demo/index.html. See [workspace.tsx](https://github.com/foldot/foldot-sdk/blob/main/examples/workspace.tsx) and [workspace.css](https://github.com/foldot/foldot-sdk/blob/main/examples/workspace.css) for the complete host.

## Bring a document

Use `foldot.board/1` for serialized graphs. `readBoardFile(file)` can also import older v1 files that retain their original extension. `importBoard(data, sourceNamespace)` accepts a matching version-one namespace, then verifies all entities and references. `fromGraph` checks the current contract strictly. Save files and selections with the .foldot extension.

~~~tsx
import { Board, Foldot, shape, type Components } from '@foldot/react'

const board = new Board({
  version: 1, title: 'Launch',
  shapes: [shape('embed', 0, 0, { component: 'metric', text: '42 orders' })]
})
const components: Components = { metric: ({ shape }) => <strong>{shape.text}</strong> }
const editor = <Foldot board={board} components={components} />
~~~

The editor includes tools, selection, history, layout, presentation and export. Use the start and end slots for host actions. Only register trusted React components. In edit mode pointer gestures move objects. In presentation mode the component receives pointer events. Unknown components use their text fallback.

- Call board.get() for the current versioned JSON document. Treat it as immutable.
- Call board.edit(changedShapes, removedIds, optionalTitle) once per gesture. Use board.undo() and board.redo() for local history.
- Subscribe with board.subscribe(listener). The return value unsubscribes.
- Use new Board(board.snapshot()) to preserve collaboration state. Only use binary snapshots from trusted storage or peers. Use new Board(board.get()) for a clean copy without history.
- Use connect(board, websocketURL, room, onStatus) to join a room. It returns a disconnect function. Call board.destroy() after unmounting a host-owned board.
- Coordinates are in world pixels or relative to a parent frame. Angles are radians. Frames support nested content. Layout is projected during rendering. A shape's to field points to a destination. Sharing a style ID links palette changes.

## Bulk create

On this development branch, build the SDK and run `node examples/bulk-create.mjs --text` to get the four input lines. Use `--flow` to print the editable graph or `--screens` for the linked prototype. [Read the example](examples/bulk-create.mjs).

```ts
import { planBulkCreate, type Board, type BulkCreateOptions } from '@foldot/react'

function preview(board: Board, text: string) {
  const options: BulkCreateOptions = {
    layout: 'split-join',
    decision: true,
    labelBranches: true
  }
  const plan = planBulkCreate(board, text, options)
  if (!plan.ok) throw Error(plan.reason)
  return {
    svg: plan.previewSVG(),
    cards: plan.cards,
    wires: plan.wires,
    confirm: plan.apply
  }
}
```

Pass one card per line. In the branch rows, `Pickup | Choose a store` gives the connector the label Pickup and the card the remaining text when `labelBranches` is set. Check the result of `confirm()`. On success, `ids` follows input order. On failure, report the reason. Rebuild a stale preview from the latest board. Preview data is detached. The optional `rule` sees all other edges on the page, including the rest of the batch, at confirmation time. A veto prevents the whole edit.

Use `grid`, `row` or `column` for independent cards. Use `chain`, `branch`, `merge` or `split-join` for flows. Set `split` to `lines`, `paragraphs` or `cells`. The default is a grid of sticky notes on the first page. Supply `page` and `center` in canvas coordinates to place the batch. The planner shifts it right if needed and reports `moved`. Up to 500 cards can be committed in one undo step. The editor caps its image preview at 250.

### Extend an existing flow

Pass the ID of an unlocked, ungrouped note or diagram shape. Include only new steps in the text. This example extends the last step of an order flow.

```ts
import { planBulkCreate, type Board } from '@foldot/react'

function extend(board: Board, fromId: string) {
  return planBulkCreate(board, 'Pack\nSend', { fromId, direction: 'down', kind: 'rect' })
}
```

Check `plan.ok` on the result of `extend(board, fromId)`. The detached `plan.source` holds the projected starting card. The SVG shows that card and the proposed addition. Only new objects appear in `cards` and `wires`. After confirmation, check `plan.apply()` for success and read the new card IDs from `ids` in input order. A board change requires a fresh plan. A rejected connection prevents the entire edit.

The default is a `chain` to the right. Choose `right`, `down`, `left` or `up`. Set `columns` to wrap the chain after that many new steps. Use `branch` for two or more alternatives, or `split-join` with one extra line for a shared destination. The starting card supplies the page, dimensions and appearance. Override `kind` or `fill` for the new top-level cards. Placement follows the chosen direction and ignores `center`. Existing routes stay connected. Use `planFlowPrototype(board, fromId)` to follow them along with the new paths.

Use `incomingConnectorStyle(board.query(), fromId)` to follow the editor’s **Extend flow** behavior. It returns the common displayed style of visible incoming wires, or `undefined` when none exist or the styles differ. The planners use defaults when you omit style options. Spread the common values first, followed by explicit overrides.

```ts
import { incomingConnectorStyle, planBulkCreate, type Board, type FlowLineStyle } from '@foldot/react'

function previewExtension(board: Board, fromId: string) {
  const line: FlowLineStyle = {
    ...incomingConnectorStyle(board.query(), fromId),
    dash: 'dash-dot',
    endTip: 'arrow'
  }
  return planBulkCreate(board, 'Pack\nSend', { fromId, direction: 'down', ...line })
}
```

Both `planBulkCreate` and `planSequence` accept `routing`, `dash`, `stroke` (six-digit hex), `weight` (1–40 px), `startTip` and `endTip`. The preview, the confirmation rule and the saved wires use the same settings. Existing wires keep their style and geometry. Recompute the common style on refresh before reapplying manual overrides.

## Turn a sticky note into a decision

On this development branch, build the SDK and run `node examples/gallery-check.mjs --decision > gallery.foldot`. Omit `--decision` for the original notes. [See the example](examples/gallery-check.mjs).

```ts
import { changeShapes, type Board, type StepKind } from '@foldot/react'

function convert(board: Board, ids: string[], kind: StepKind) {
  const result = changeShapes(board, ids, kind)
  if (!result.ok) throw Error(result.reason)
  return result.changed
}
```

Call `convert(board, ['check'], 'diamond')` on the original notes and pass `'note'` to switch back. The same object keeps its pins, wires, text and prototype references. Note text fits the new outline automatically. Paper uses the object's fill and drops the diagram stroke, fit setting and polygon parameters. Undo restores a whole batch. Variable displays support notes, rectangles and ellipses. Use the matching server for concurrent editing.

## Layout grids

On this development branch build the SDK, then run `node examples/coast-grid.mjs --grids > coast.foldot`. Add `--aligned` to align the title, or omit both flags for the original artwork. [View the example](examples/coast-grid.mjs).

```ts
import { measureLayoutGrid, planLayoutGrids, type Board, type LayoutGrid } from '@foldot/react'

function columns(board: Board) {
  const grid: LayoutGrid = {
    kind: 'columns', alignment: 'stretch', count: 4, margin: 24, gutter: 16
  }
  const plan = planLayoutGrids(board, ['cover', 'route'], [grid])
  if (!plan.ok) throw Error(plan.reason)
  return {
    cover: measureLayoutGrid({ width: 624, height: 448 }, grid),
    changed: plan.changed, clipped: plan.clipped, confirm: plan.apply
  }
}
```

Pass the projected size to `measureLayoutGrid`. Columns and rows return a start, size, count and step. A square grid uses `{ kind: 'square', size: 8 }`. Fixed columns or rows accept `alignment` of `start`, `center` or `end`, with `size` and an outer offset in `margin`. Optional fields are a six-digit hex `color`, `opacity` from 0 to 1 and `hidden`. An empty list clears the grids. Check the result of `confirm()`. Rebuild the plan after a board revision.

The frame property `layoutGrids` accepts up to eight layers. Changing it leaves child geometry and auto layout alone. All layers on the same frame share one collaboration value. Changes to different frames are independent. Use a matching Canvas and Server before sharing these files.

## Rulers and guides

On this development branch, build the SDK and run `node examples/print-guides.mjs --guides --aligned > posters.foldot`. Omit both flags to start with the unaligned title and no guides. [Open the example](examples/print-guides.mjs).

```ts
import { editGuides, type Board, type GuideEdit } from '@foldot/react'

function addMargins(board: Board, page: string) {
  const edit: GuideEdit = {
    type: 'from-selection', x: [40, 392, 556, 908], y: [84, 313, 345, 474]
  }
  const result = editGuides(board, page, edit)
  if (!result.ok) throw Error(result.reason)
  return result.added
}
```

An X coordinate describes a vertical guide. A Y coordinate describes a horizontal one. The optional `Sheet.guides` array contains page-local `RulerGuide` records with `id`, `axis`, `position` and optional `locked`. Pass `add`, `move`, `lock`, `remove`, `clear-unlocked` or `from-selection` to `editGuides`. A batch takes one undo step and skips repeated coordinates. Each guide has a separate collaboration register. Guides are excluded from public review and presentation. Use matching SDK, Canvas and Server builds before sharing. Earlier clients can drop this optional page property.

## Rename layers

On this development branch, build the SDK and run `node examples/harbor-signals.mjs --named > harbor.foldot`. Omit `--named` to start with six unnamed dots. [See the complete example](examples/harbor-signals.mjs).

```ts
import { planLayerNames, type Board, type LayerNameOptions } from '@foldot/react'

function previewNames(board: Board, ids: string[]) {
  const options: LayerNameOptions = {
    pattern: 'Signal {nn}', order: 'rows', restartPerParent: true
  }
  const plan = planLayerNames(board, ids, options)
  if (!plan.ok) throw Error(plan.reason)
  return { rows: plan.rows, motion: plan.motion, duplicates: plan.duplicates, confirm: plan.apply }
}
```

Pass the six dot IDs to preview three matches between Morning and Evening. Show the proposed rows and check each pair’s `lost` and `gained` counts. Call `confirm()` after review. If it returns `ok: false`, show the reason and rebuild the preview from the current board. A successful batch updates only layer names and takes one undo.

Choose `rows`, `columns`, `layers` (front to back) or `selection` order. The optional `start` and `reverse` control numbering. For a literal, case-sensitive replacement, pass `{ find: 'Signal', replacement: 'Beacon' }` instead of a pattern. Use editable layers from one page. The existing board format and visible labels stay unchanged.

## Read and edit selected dimensions

On this development branch, `measureMatchSize(board, ids)` returns `{ ok: true, count, width, height }` for an editable selection. Each mixed axis is `undefined`. For example, cards and images can share a width even if their heights differ. A complete group counts once and uses its visible bounds. A single object uses its dimensions before rotation. The measurement is read-only.

```ts
import { measureMatchSize, planMatchSize, type Board } from '@foldot/react'

function setWidth(board: Board, ids: string[], width: number) {
  const size = measureMatchSize(board, ids)
  if (!size.ok) throw Error(size.reason)
  if (size.width === width) return
  const plan = planMatchSize(board, ids, {
    axis: 'width', reference: { width }, proportional: true
  })
  if (!plan.ok) throw Error(plan.reason)
  const change = plan.apply()
  if (!change.ok) throw Error(change.reason)
}
```

For a custom inspector, refresh measurements on board changes and discard stale input. The built-in inspector uses **Alt/Option + Q** to focus Width. Each field commits once on Enter or blur. Use **Alt/Option + Shift + Q** for a preview.

### Resize one layer

Pass a single layer ID to `measureMatchSize` and `planMatchSize`. For example, `planMatchSize(board, ['curve'], { axis: 'width', reference: { scale: 1.75 }, proportional: true })` returns a plan for the selected curve. Check `plan.ok` and `plan.apply().ok`. The operation preserves the layer’s local X and Y and scales its vertices and Bézier handles. Use the displayed size of a fill or hug axis as the starting value. A changed axis becomes fixed.

Set `origin` to hold a point in place on one freely positioned object. For example, `planMatchSize(board, ['step'], { axis: 'width', reference: { delta: 40 }, origin: 'right' })` widens a step by 40 while keeping its right midpoint fixed. Points follow the object's rotation. Check both `plan.ok` and `plan.apply().ok` before using the result.

The exported `resizeOrigins` array lists all nine `ResizeOrigin` values in row order, from `top-left` through `center` to `bottom-right`. The four edge midpoints are `top`, `left`, `right` and `bottom`. Omit `origin` for the original position rules. Multiple selections and children positioned by auto layout reject explicit origins. The point choice stays local to Properties and only the resulting geometry enters the document.

The single-layer plan accepts a visible, unlocked object including an auto-layout child. Its parent still controls placement. Keep `keepGaps` unset for one layer. A multiple selection still requires eligible siblings in a free layout. The built-in inspector defaults to proportional resizing for a single image. SDK callers choose `proportional` explicitly.

### Relative resizing

On this branch, pass `reference: { delta: 16 }` to add 16 board units to each selected dimension, or `reference: { scale: 1.25 }` to scale each object to 125%. A negative delta subtracts. Use `axis: 'width'` or `'height'` to target one dimension, optionally with `proportional: true`. The default of `'both'` adjusts both dimensions together.

```ts
const change = planMatchSize(board, ids, { axis: 'width', reference: { delta: 16 } })
if (!change.ok) throw Error(change.reason)
const result = change.apply()
if (!result.ok) throw Error(result.reason)
```

Use the same imports as above. A relative plan has no shared target width or height. Its `width` and `height` are undefined. Inspect `previewSVG()`, `overflow` and `overlap` before applying. A nonpositive result for any object rejects the whole plan. Rebuild after a peer edit. Geometry uses the existing board fields and a single undo step.

## Position a selection

On this development branch, use the same visual bounds as the editor’s **Move selection** command. Coordinates are local to the parent frame, or the page for top-level layers. Choose any of the nine `resizeOrigins` points. The default is `top-left`.

```ts
import { measureSelectionPosition, planSelectionMove, type Board } from '@foldot/react'

function placeRow(board: Board, ids: string[]) {
  const center = measureSelectionPosition(board, ids, 'center')
  if (!center.ok) throw Error(center.reason)
  const plan = planSelectionMove(board, ids, { origin: 'center', x: 400, y: 245.5 })
  if (!plan.ok) throw Error(plan.reason)
  return { center, destination: plan.after, overflow: plan.overflow, confirm: plan.apply }
}
```

For distances, pass `{ mode: 'offset', x: -12, y: 32 }`. Omit either axis to keep it unchanged. The plan reports `before`, `after`, `dx`, `dy`, affected root IDs in `changed` and whether the result extends beyond the parent. Check `confirm().ok`. Rebuild stale plans after a board change. One edit moves the selection. A frame carries its children once. Use complete, unlocked groups and free layouts on one page.

### Match positions across frames

When selected layers have different parents, the overall reference uses page coordinates. `measureSelectionPosition(board, ids, origin).frames` on a successful result gives the position of each frame’s selected bounds in local coordinates. A page-level entry has no parent ID.

```ts
import { planSelectionMove, type Board } from '@foldot/react'

function matchLeftMargins(board: Board, ids: string[]) {
  const plan = planSelectionMove(board, ids, { mode: 'each-frame', x: 40 })
  if (!plan.ok) throw Error(plan.reason)
  return { frames: plan.moves, changed: plan.changed, confirm: plan.apply }
}
```

In `each-frame` mode every selected root must have a parent frame. Each frame’s selection translates as one unit. Inspect `moves` for per-parent IDs, deltas, before and after positions and overflow. The top-level `dx` and `dy` describe the change to the combined reference point. Existing membership, paths and styles stay intact. Omit Y to preserve vertical positions. Use `offset` to move all layers by the same amount.

## Continue a flow in auto layout

On this branch, load [Order review](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/order-review.foldot) into `board`. Set `order` to `'before'`, `'after'` or `'end'` for a row, column or wrapping grid. Supply a new shape on the same page without a parent. Its page coordinates are the alternative placement if the user chooses **Place on page**.

```ts
import { planFramedStep, shape, type StepOrder } from '@foldot/react'

const order: StepOrder = 'after'
const plan = planFramedStep(
  board, 'check',
  shape('rect', 800, 172, { width: 160, height: 104, text: 'Inspect' }),
  { order, label: 'Yes' }
)
```

Check `plan.ok` first. When `plan.canGrow` is true, `plan.layout` reports the one-based position, total visible count and number of existing non-frame layers that move or resize. Here Inspect takes position 3 of 4 at page coordinates (560, 172). Dispatch moves right and the frame grows from 672 to 896 units. Read `plan.placed` for the projected bounds and `plan.frames` for changes from the inside out. A change marked `derived` follows layout without writing a new size for that frame. When placement is blocked, show `plan.reason` and offer another position or the page.

Show `plan.previewSVG()` and review `plan.overlaps` before committing. Recompute if `plan.current()` is false. On confirmation check the result of `plan.apply('frame', rule, allowOverlap)`. Pass the optional host connection rule and allow overlap only with explicit approval. One undo restores the layout and removes the added shape and wire. Use `plan.previewSVG(true)` and `plan.apply('page', rule)` for a separate page layer.

### Preview the projected page

After checking `plan.ok`, call `plan.previewScene()` for the in-frame draft or `plan.previewScene(true)` for the page alternative. The result is an isolated array of shapes from the source page in page coordinates. It includes the new step, connections and pinned comments. It can also contain hidden layers. Apply the same visibility rules as your editor before painting it. Keep the draft local and discard it on cancellation.

The method returns `undefined` if that placement is unavailable or the plan is stale. Recompute after a board change. Editing the returned array leaves the plan and board unchanged. Use `plan.apply` to commit after review. See [the picker workflow](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/docs/guide.md#preview-a-step-in-its-layout).

### Repeat without opening placement

Try [Shipping](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/shipping.foldot) on this branch. The editor uses **Ctrl/⌘ + Enter** for a repeat and **Ctrl/⌘ + Shift + Enter** for the full picker. In a host, request `order: 'after'` from the last step. When `plan.ok && plan.canAppend && plan.current()`, call `plan.apply('frame', rule)` and check the result. Connection rules can still reject the new line.

`canAppend` allows a free slot or a frame that hugs its contents. It is false for an explicit order change, an occupied slot, a fixed size change or movement of another layer. In those cases show the placement options when the plan is valid. For two independent sticky notes, pass `unconnected: true`.

## Continue a flow at a frame edge

On this development branch, load [Checkout flow](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/checkout-flow.foldot) and preview a new step beyond the right edge. Supply a fresh shape in **page coordinates**, with no parent, on the source page. For a plain sticky note following another note, set `unconnected: true` and omit the label.

```ts
import { planFramedStep, shape, type Board, type ConnectionRule } from '@foldot/react'

function reviewDispatch(board: Board, rule?: ConnectionRule) {
  const card = shape('rect', 1240, 486, { width: 156, height: 156, text: 'Dispatch' })
  const plan = planFramedStep(board, 'decision', card, {
    fromPort: 'right', routing: 'curve', label: 'Yes'
  })
  if (!plan.ok) return plan
  return {
    frames: plan.frames,
    overlaps: plan.overlaps,
    expand: plan.canGrow,
    reason: plan.reason,
    image: plan.previewSVG(),
    pageImage: plan.previewSVG(true),
    addInside: (allowOverlap = false) => plan.apply('frame', rule, allowOverlap),
    addOnPage: () => plan.apply('page', rule)
  }
}
```

Review `frames` from the innermost frame outward. The plan reserves 24 units on each crossed edge. Existing artwork keeps its page position, including constrained siblings. A new intersection with a visible sibling box requires explicit consent. Pass `true` to `addInside` only after showing the overlaps. A page placement leaves the original frame unchanged and excludes the new step from its presentation.

Without `order`, the source must be in an unlocked free frame. Linked, grouped, rotated or automatically arranged frames can prevent expansion. Use `plan.current()` before confirmation, check the result’s `ok` and recompute after a peer edit. The host rule runs on confirmation. A rejected wire leaves the frame untouched. Placement and the new wire share one undo. Typing a label afterwards is a separate edit.

## Move layers to a frame

On this development branch, **Alt/Option + M** opens the same destination list as `reviewFrameMove(board, ids)`. A successful review supplies `targets` with frame IDs, paths and projected sizes. Use `pageAvailable` to offer removal from the frame.

```ts
import { reviewFrameMove, type Board, type FramePlacement } from '@foldot/react'

function previewTransfer(board: Board, ids: string[], frameId: string) {
  const review = reviewFrameMove(board, ids)
  if (!review.ok) return review
  const placement: FramePlacement = 'space'
  const plan = review.plan(frameId, placement)
  if (!plan.ok) return { ...plan, current: review.destinationSVG(frameId) }
  return { ok: true, position: plan.position, svg: plan.previewSVG(), confirm: plan.apply }
}
```

Choose `'center'` (default), `'space'` for an unoccupied area, `'canvas'` to hold the page position, `'local'` to preserve coordinates from a single source frame, or `{x, y}` to place the top left of the combined visual bounds relative to the target. Use `review.plan(null)` to move back to the page in place. Check `overlap`, `overflow` and `matchingInk` before confirming. The last flag compares text ink to a solid frame fill. The editor omits thumbnails on pages with more than 1,000 objects.

The space search compares the selection bounds against visible sibling bounds, excluding comments and wires. It checks up to 256 rows with an eight-unit gap, then up to 256 without. A failed search leaves the board unchanged. Select complete groups on one page in free layouts. The planner protects locked and hidden layers, linked layouts, generated screens, prototype targets and the frame hierarchy. Preview is local. Call `confirm()` once and check its `ok` result. If the board changed, rebuild the review and ask the editor to confirm again. One undo restores the original parent and coordinates.

## Match size

On this development branch, build the SDK and run `node examples/match-size.mjs --matched > print.foldot`. Omit `--matched` to open the original cards. [View the example](examples/match-size.mjs).

```ts
import { planMatchSize, type Board } from '@foldot/react'

function matchProof(board: Board) {
  const plan = planMatchSize(board, ['draft', 'proof', 'press'], {
    reference: { keyId: 'proof' },
    axis: 'both',
    keepGaps: true
  })
  if (!plan.ok) throw Error(plan.reason)
  return {
    before: plan.previewSVG(true),
    after: plan.previewSVG(),
    changed: plan.changed,
    overlap: plan.overlap,
    overflow: plan.overflow,
    confirm: plan.apply
  }
}
```

Use a selected key, `'largest'`, `'smallest'` or an exact size such as `{ width: 240 }` with `axis: 'width'`. For a single axis, set `proportional: true` to keep aspect ratios. Matching both axes defaults to the largest width and height independently. Provide complete groups and visible unlocked layers sharing a free layout. A group with rotated members needs uniform scaling.

Omit `keepGaps` to detect rows, columns and regular grids. Set it to false to keep centers. Requesting it explicitly for a scattered selection returns a reason. Check `overlap` for new intersections with visible sibling bounds and `overflow` for frame edges. The preview is local. Check `confirm().ok` and regenerate a stale plan. The edit writes the existing geometry and sizing fields together and respects nested constraints.

## Align to a key object

On this development branch, build the SDK and run `node examples/align-key.mjs --aligned > handoff.foldot`. Omit `--aligned` for the original diagram. [See the example](examples/align-key.mjs).

```ts
import { planAlignment, type Board } from '@foldot/react'

function alignReview(board: Board) {
  const plan = planAlignment(board, ['a', 'b', 'c'], {
    reference: { keyId: 'b' },
    vertical: 'middle'
  })
  if (!plan.ok) throw Error(plan.reason)
  return { moves: plan.moves, confirm: plan.apply }
}
```

Use `horizontal` for `left`, `center` or `right` and `vertical` for `top`, `middle` or `bottom`. Pass both to align both axes in one undo step. The default reference is the selection bounds, or the parent for a single unit. A key object must be in the selection. Use `reference: 'parent'` to move all selected units by the same delta.

Pass complete groups in one free layout. The plan uses projected bounds and returns the local translations as `{ id, dx, dy }`. Review the moves, call `confirm()` and check the result. Recompute after any board revision. The existing `alignSelection` helper remains available for callers working with independent boxes.

## Arrange labels

On this development branch, build the SDK and run `node examples/museum-arrivals.mjs --arranged > museum.foldot`. Omit `--arranged` to see the original crossing. [See the example](examples/museum-arrivals.mjs).

```ts
import { planConnectorLabels, type Board } from '@foldot/react'

function inspectLabels(board: Board, ids: string[]) {
  const plan = planConnectorLabels(board, { ids, position: 'auto' })
  if (!plan.ok) throw Error(plan.reason)
  return {
    current: plan.previewSVG({ before: true, zoom: true }),
    proposed: plan.previewSVG({ zoom: true }),
    moves: plan.moves,
    unresolved: plan.unresolved,
    confirm: plan.apply
  }
}
```

Pass connector IDs on one page, or omit `ids` and use `page` for all visible labels on a page. Both omitted means the first page. The plan protects locked and positioned labels. Set `includePositioned: true` to reconsider previous positions. Choose `auto` to resolve overlaps or prefer `start`, `center` or `end`. Inspect individual proposals with `previewSVG({ focusId: wireId })`.

Call `apply()` on confirmation and check `ok`. If the board changed, create a fresh plan. The edit only writes existing `labelPercent` values in one undo step. Text measurement uses available fonts, so preview positions can vary by host. The committed percentages are shared. Search runs along sampled paths and does not guarantee a clear position for every label.

## Named branches

On this development branch, run `node examples/named-branches.mjs --linked > decision.foldot` after building. Omit `--linked` to start from the single diamond. [Open the example](examples/named-branches.mjs)

```ts
import { connectShapes, shape, type Board } from '@foldot/react'

function addPrintStep(board: Board, decisionId: string) {
  const step = shape('rect', 274, 0, { text: 'Print' })
  return connectShapes(board, decisionId, step, {
    label: 'Yes',
    fromPort: 'right',
    autoRoute: true,
    rule: ({ label }) => (label ? undefined : 'Name this branch.')
  })
}
```

The source must be on the same page as the target. For a new connector, `label` accepts up to 25 characters after trimming. Spaces are normalized. The connection rule can inspect the proposed label before the new shape and connector enter history together. Check `result.ok` and show `result.reason` on rejection. An existing connector keeps its previous label on reversal or retargeting. Do not pass `label` with `edgeId`.

Rules also receive the proposed caption when invoked for sequences, choice links, insertions, shape changes and copies. This hook checks connection proposals. It does not enforce a global text policy on imports or ordinary text edits.

## Choose next shape

On this development branch the React editor accepts **Ctrl/⌘ + Shift + Enter** while typing in a diagram shape or note. Pick a direction with **Shift + an arrow** and press **O** for an ellipse. **Ctrl/⌘ + Enter** keeps the direction while the latest card is active. **Esc** in the picker restores the previous view. Existing connection rules still check the new wire when the user confirms a shape. Direction and preview zoom are local to the editor. The document format and host props are unchanged.

## Repeat copies

On this development branch, build the SDK and run [the label sheet example](examples/label-sheet.mjs). Run `node examples/label-sheet.mjs --sheet > sheet.foldot` for six independent groups or omit `--sheet` for the original.

```ts
import { planCopies, type Board, type RepeatOptions } from '@foldot/react'

function previewSheet(board: Board, selectedIds: string[]) {
  const grid: RepeatOptions = {
    mode: 'grid', count: 5, columns: 3, columnGap: 24, rowGap: 24
  }
  return planCopies(board, selectedIds, grid)
}
```

Pass every selected layer ID, including all members of a group. On success, use `plan.previewSVG()`, `plan.extent` and `plan.overflow` for review. Call `plan.apply()` once on confirmation. Check `ok` and display `reason` on failure at either step. A changed board needs a fresh plan. An optional `rule` checks each new connection against the other wires before a single undoable edit.

`count` excludes the original. Use `{count: 3, dx: 150, dy: 0, degrees: 10}` for cumulative steps on a single rectangle. Roots must share one free layout. Each array in `plan.sets` maps to `plan.sources` in order. Children keep their local coordinates. The editor remembers the last local move for **Ctrl/⌘ + D** without storing it in the graph.

## Trace a prototype button

On this development branch, `planFlowPrototype` and `prototypeFromNotes` record which diagram wire generated an action. `button.sourceWire` contains its shape ID. The graph stores this as a relation from the button to a wire on the same page. Copies remap the relation when both sides travel together. Presentation and live review omit it.

~~~ts
import { reviewPrototype, type Board } from '@foldot/react'

export function inspectChoiceLinks(board: Board, frameId: string) {
  const plan = reviewPrototype(board, frameId)
  return {
    changes: plan.changes,
    linkable: plan.linkable,
    confirm: () => plan.apply({ linkChoices: true }),
  }
}
~~~

### Search a prototype review

On this development branch, `plan.screens` lists the IDs and titles of screens with changes. Pass the ID to distinguish duplicate titles. `findChanges` matches words across the visible screen title, field, old value, new value and reason for keeping a row. It normalizes Unicode width and case. The search stays local.

~~~ts
import { reviewPrototype, type Board } from '@foldot/react'

export function reviewTitles(board: Board, frameId: string, query: string) {
  const plan = reviewPrototype(board, frameId)
  const result = plan.findChanges({ frameId, field: 'Title', query })
  return {
    rows: result.indices.map(i => ({
      change: plan.changes[i],
      linked: !result.matches.includes(i),
    })),
    confirm: () => plan.apply({ groups: result.groups }),
  }
}
~~~

`matches` contains direct row indices. `indices` also includes dependent changes in document review order. Display those rows before applying. `groups` contains eligible group IDs only. To respect a narrower selection, intersect them with checked IDs before applying. An empty array applies nothing. Rebuild after a board change.

### Apply selected changes

On this branch, `reviewPrototype` exposes `groups`. Each group has an ID and zero-based `indices` into `changes`. Use one selection per group. Several rows can belong together, including additions with dependent navigation, button reflow and label swaps. Protected rows do not have a group. Rebuild the plan after a peer edit.

~~~ts
import { reviewPrototype, type Board } from '@foldot/react'

export function reviewSelected(board: Board, frameId: string) {
  const plan = reviewPrototype(board, frameId)
  return {
    choices: plan.groups.map(({ id, indices }) => ({
      id,
      rows: indices.map(index => plan.changes[index]),
    })),
    apply: (ids: readonly string[]) => plan.apply({ groups: ids }),
  }
}
~~~

Passing an empty array leaves changes pending. Omitting `groups` applies all eligible updates as before. Legacy connector linking remains a separate opt-in. `apply` returns the IDs of the resulting screens, excluding skipped additions. The selection does not enter the board graph or sync history. A later review rebuilds the outstanding differences from the source objects.

On the development branch, a redirect keeps the button linked to its original connector. For a linked button changing destinations, `reviewPrototype(...).changes` includes a `destination` with `wireId`, `buttonId`, `from` and `to` frame IDs, plus `oldLabel`, `newLabel`, `oldTitle` and `newTitle`. Check these fields before applying. A label change and a redirect on the same button count as one change.

A protected or annotated button is kept. If the target lacks a screen, the existing button stack stays in place. Rebuild the plan with the selected IDs from `plan.connected` as the third argument. A stale plan refuses to apply. [Try the two-desk example](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/docs/guide.md#redirect-linked-choices).

Show the change list and number of eligible buttons before confirmation. Calling `apply` with `linkChoices: true` also links unchanged legacy buttons. It includes the other displayed changes. A stale plan must be rebuilt. New choices use the wire ID before matching labels. Direct navigation, implicit steps and Restart have no wire ID. Keep SDK and server builds aligned. Older readers can use a native copy exported with **Save without choice links**.

## Edit choices

Build this development branch. Run `node examples/print-branches.mjs --connected | node examples/edit-choices.mjs > updated.foldot`. Use `--initial` on the second command to stop before the revision. The [example](examples/edit-choices.mjs) keeps source and screen changes in separate transactions.

~~~ts
import { planFlowChoices, reviewPrototype, type Board, type ConnectionRule } from '@foldot/react'

export function reverseChoices(board: Board, source: string, frame: string, rule?: ConnectionRule) {
  const current = planFlowChoices(board, source)
  if (!current.ok) throw Error(current.reason)
  const choices = [...current.choices].reverse()
  const update = planFlowChoices(board, source, { choices, rule })
  if (!update.ok) throw Error(update.reason)
  return {
    picture: update.previewSVG(),
    confirm() {
      const result = update.apply()
      if (!result.ok) throw Error(result.reason)
      return reviewPrototype(board, frame, [], undefined, result.renames)
    },
  }
}
~~~

The first call lists editable outgoing connectors and eligible target IDs. Send the full ordered `choices` array of `{ wireId?, target, label }`. Keep the wire ID to edit an existing link or omit it for a new curve. Inspect `removed` before confirming omitted wires with `apply({ allowRemoval: true })`. A change to the board invalidates the proposal. The supplied connection rule checks new and redirected wires against the proposed graph before commit. Existing links retain their style and source port. Retargeting releases the destination port.

The returned screen review has its own `changes` and `apply()`. Pass `result.renames` only to the immediate review to match renamed parallel buttons. These hints are local and do not travel with the document. Later reviews prefer saved wire IDs and fall back to existing captions and destinations. The UI skips the diagram picture above 300 choices.

## Branch and rejoin

Build this development branch and run `node examples/print-branches.mjs > print-branches.foldot`. Add `--connected` for the [result](examples/print-branches.mjs). Use the four IDs from this board to preview a decision with a common destination.

~~~ts
import { planSequence, type Board, type ConnectionRule } from '@foldot/react'

export function previewPrintChoices(board: Board, rule?: ConnectionRule) {
  const plan = planSequence(board, ['choice', 'standard', 'rush', 'delivery'], {
    order: 'selection',
    pattern: 'split-join',
    labels: new Map([['standard', 'This week'], ['rush', 'Today']]),
    rule,
  })
  if (!plan.ok) throw Error(plan.reason)
  return { svg: plan.previewSVG(), confirm: plan.apply }
}
~~~

Check `confirm().ok` and any failure reason. The default `chain` connects consecutive steps. Use `branch` for one start, `merge` for one destination or `split-join` for both. These patterns use the ordered first and last cards. Supply `labels` by the destination card ID for branch choices, or the source card ID for a merge. Split-and-join labels apply to the outgoing choice only. Up to 25 Unicode code points fit a short choice. `labelIds` lists editable IDs. Existing pairs are reused with their original labels and ordering.

Call `planFlowPrototype` with the start ID after connecting. Only reachable steps enter the preview. A merge alone has multiple starting points. Use separate previews for independent entries.

## Connect in order

On this development branch, run `npm run build` then `node examples/connect-in-order.mjs > sequence.foldot`. Add `--connected` to generate the [linked example](examples/connect-in-order.mjs). Both files use the existing board format.

~~~ts
import { planSequence, type Board, type ConnectionRule } from '@foldot/react'

export function previewSequence(board: Board, rule?: ConnectionRule) {
  const ids = ['draft', 'review', 'proof', 'publish', 'bind', 'print']
  const plan = planSequence(board, ids, { order: 'snake', routing: 'curve', rule })
  if (!plan.ok) throw Error(plan.reason)
  return { order: plan.ids, picture: plan.previewSVG(), connect: plan.apply }
}
~~~

Show the order or the SVG in an image, then call `connect()` on confirmation and check `ok` and any failure `reason`. Use `planFlowPrototype(board, order[0])` on the updated board to preview screens. Other outgoing links can extend the prototype. The plan leaves every existing object in place.

Choose `rows` (default), `columns`, `snake` or `selection` for the supplied ID order. Visual order uses projected, rotated bounds. Choose `curve` (default), `straight` or `elbow` for new connectors. The result reports `added` wire drafts, `reused` consecutive pairs and `other` outgoing links. A visible link in the requested direction counts once even with parallel wires. Hidden links never silently become duplicates.

The connection rule sees all other proposed and existing page wires at apply time. A rejection or a stale plan prevents the batch. Rebuild the plan after any board edit. Rule callbacks should be pure. The editor uses a list for selections over 300 steps to limit preview rendering.

## Workspace color

On this development branch, the editor chooses a light or dark workspace from visible top-level labels and strokes on the active page. Empty pages and ties follow the interface. The board’s own paper takes precedence. The control is in **Zoom and navigation**, with **Alt/Option + Shift + W** for keyboard access.

~~~tsx
import { useState } from 'react'
import { Foldot, type WorkspaceColor } from '@foldot/react'
import '@foldot/react/styles.css'

export function Diagram() {
  const [color, setColor] = useState<WorkspaceColor>('auto')
  return <Foldot theme="dark" workspaceColor={color} onWorkspaceColorChange={setColor} />
}
~~~

Omit both props for local per-instance state. Use `'auto'`, `'theme'`, `'light'` or `'dark'` to control the view. A fixed prop without a callback disables the picker. Auto compares against the default stage colors. For custom palettes, choose a fixed view or follow the theme. The SDK never stores this choice in board data, undo history, collaboration or exports.

### Workspace color in review

`BoardViewer` accepts the same `workspaceColor` and `onWorkspaceColorChange` props as the editor. Omit both for per-viewer state that starts in Auto. Set only `workspaceColor` to hold a fixed choice and hide the local picker. An explicit `data.paper` takes precedence in all modes. Page changes recompute Auto. Zoom, contrast and interface theme do not alter the SVG. The viewer keeps its choice across live updates until unmount.

~~~tsx
import { BoardViewer, type DocumentData } from '@foldot/react'
import '@foldot/react/styles.css'

export function Review({ data }: { data: DocumentData }) {
  return <BoardViewer data={data} theme="dark" workspaceColor="light" />
}
~~~

## Interface themes on main

Build from main to use this API. Import the usual `@foldot/react/styles.css` once. The editor follows the system by default. Give one instance a fixed preference or share one across a subtree.

~~~tsx
import { Foldot, FoldotTheme } from '@foldot/react'
import '@foldot/react/styles.css'

export function Editors() {
  return (
    <FoldotTheme.Provider value="dark">
      <div style={{ height: 480 }}><Foldot /></div>
      <div style={{ height: 480 }}><Foldot theme="light" /></div>
    </FoldotTheme.Provider>
  )
}
~~~

`Foldot`, `BoardViewer` and `Player` accept `theme="light"`, `"dark"` or `"system"`. A prop overrides the provider. Use `useInterfaceTheme()` inside the provider to read the resolved mode for your own controls. An explicit editor prop also sets the instance's `data-foldot-theme` attribute. Custom UI inside that element can use the scoped `--fd-ui-*` variables. Keep document colors and image data independent of these variables.

The SDK does not save the choice. The host can remember it locally. Explicit paper colors, board history and the exported graph stay unchanged. Existing `--pr-main`, `--pr-ink` and `--pr-line` hooks remain available. The stylesheet includes DM Sans Latin from `@fontsource-variable/dm-sans` 5.3.1 under the SIL Open Font License 1.1. The source and full notice are in [ui-font.css](https://github.com/foldot/foldot-sdk/blob/main/src/ui-font.css). No font request is required.

## Canvas controls

Use Shift+F10 to open the canvas action menu. Navigate with Up, Down, Home and End. Enter activates the focused action, and Escape returns to the editor. Shortcut hints reflect platform modifiers.

A new board opens in hand mode. Click an object to inspect it or drag anywhere to pan. Double-click to edit text. Press V to select and move objects. Use N and F for the sticky palette and frame presets, P to draw, E to erase, and L to connect two objects. The view menu controls grid style, snapping and object dimensions. Press M for a minimap.

Documents without pages open on Page 1. New documents can store a pages list, page IDs on shapes, grid and paper settings, groups, locks, outlines and text styles. Local navigation and laser trails stay on the device. Shape locks prevent accidental UI changes and are not an authorization boundary. Update every client in a shared room before using new shape types. Prior alpha clients validate a smaller set of fields.

The layout, placement, palette and toolbar positioning adaptations are covered by the MIT attribution in NOTICE.

## Extending the editor

[Run this extension](https://github.com/foldot/foldot-sdk/blob/main/examples/extension.tsx) in a TypeScript React host. It inserts a custom metric from More tools, renders it, exposes an inspector action and adds a selection command. The host owns the React implementations. A document carries only a component key, serializable string properties and fallback text. Hosts should treat document values as untrusted.

Use board.query({kind:'button'}) to select records, board.update(id, patch) for a single edit, or board.transaction(draft => { ... }) for an atomic synchronous edit of the shape map. A transaction is one undo step. Use onSelectionChange for selection IDs and renderToolbar for host controls. Command callbacks receive the board, current page, local selection, visible center and insert, select and fit functions.

### Typed widgets

A widget renderer receives an optional `set` function when it is the only selection in an unlocked, editable canvas using Select or Hand. Render controls only when `set` is available. Give each interactive button the `data-foldot-control` attribute to keep clicks and key presses local. A call such as `set({ percent: 100 })` validates the change against the latest item, records one undo step and syncs through the board. Unselected cards and prototype playback receive no setter.

See [the workspace example](examples/workspace.tsx) for a task card whose Done button updates both the canvas and the host sidebar.

Use [the tested example](https://github.com/foldot/foldot-sdk/blob/main/examples/extension.tsx) as a starting point. defineWidget takes an ID, a label, an initial data factory, a runtime parser, a fallback and a React renderer. Add an inspector to expose editing controls. Supply drawLabel for drag placement. Spread the returned components and extensions into their respective editor props. Use create(x, y), read(shape) and update(board, id, patch) outside React.

The parser receives unknown data both during creation and when opening a document. Return a plain object with JSON-compatible values. Each top-level field is encoded as one JSON string in props. New widgets merge separate fields independently. Nested values are atomic. Older binary snapshots may keep atomic props. Choose a stable fallback label at creation for hosts without the renderer and for review links. A renderer or inspector that fails during rendering shows a local fallback. Extensions run with host privileges. Only load trusted implementations.

### Editable diagram paths

The editor, player and SVG exporter share the same diagram geometry. Use `diagramPaths` for custom overlays. Pass links in paint order, a map of projected nodes for one page and, optionally, a visibility predicate for the endpoints. The return value maps wire IDs to SVG paths in `d`, endpoints in `x, y, tx, ty` and label centers in `mx, my`. See [Print desk](examples/print-desk.mjs) for an editable graph.

~~~tsx
import { Board, diagramPaths, projectScene, shape, wire } from '@foldot/react'

const a = shape('diamond', 0, 0)
const b = shape('ellipse', 450, 60, { angle: 0.3 })
const edge = wire(a, b)
const board = new Board({ version: 1, title: 'Review', shapes: [a, b, edge] })
board.update(edge.id, { bend: -44 })
const scene = projectScene(board.get().shapes)
const paths = diagramPaths(scene.filter(s => s.kind === 'wire'), new Map(scene.map(s => [s.id, s])))
export const labelAnchor = paths.get(edge.id)
board.destroy()
~~~

A wire with no waypoints can store a `bend` offset in board units, from −10000 to 10000. Positive moves the midpoint down on horizontal routes or right on vertical routes. Set it to zero to center the midpoint or `undefined` to restore automatic routing. The renderer computes ports and control points as nodes move. Straight and elbow routes ignore the offset. Use matching main builds when exchanging files or collaborating with manual bends.

### Wire styling and keyboard access

On main, the **Line style** panel keeps a live sample visible as you scroll. It uses the wire's color, dash pattern and tip geometry. The sample caps its stroke at 4 px so both tips fit. The weight field and the exported line retain the actual value. A selection with mixed values has no single sample. Hosts need no additional CSS or data fields.

On a wire, set `routing` to `straight`, `curve` or `elbow`. Choose `solid`, `dotted`, `short-dash`, `dashed`, `long-dash` or `dash-dot` for `dash`. The `arrowheads` property accepts `none`, `end` (default) or `both`. Use a six-digit hex `stroke` and numeric `weight`. For example, `board.update(edge.id, { dash: 'dash-dot', weight: 3, stroke: '#008575', arrowheads: 'both' })` is one undo step. The stroke pattern applies only to the shaft. Serialized data retains the bend when switching routes.

Set `paletteOnly: true` on a host command to keep it in Quick actions without adding a More tools entry. On main, the question mark opens the offline Help Center and F1 goes directly to shortcuts. Help search runs inside the editor. It sends no search terms or board content to a service. F2 generates key hints for visible controls inside the editor, including host buttons. It leaves text inputs and open dialogs alone. [Keyboard reference](https://github.com/foldot/foldot/blob/main/docs/guide.md#keyboard-menus)

### Select matching connectors

On main, `matchesConnector(source, other, by)` compares two diagram wires. Omit `by` to match their appearance, or pass a `ConnectorMatch` value of `appearance`, `stroke`, `weight`, `dash`, `tips` or `routing`. Appearance resolves default colors, stroke widths, dash patterns and both tips. It ignores path type, text and geometry. Use `routing` to compare path types separately.

~~~tsx
import { matchesConnector, type EditorHandle } from '@foldot/react'

export function selectSameColor(editor: EditorHandle) {
  const [source] = editor.wireSelection
  if (!source) return
  const lines = editor.board.query({kind: 'wire', page: editor.page})
  editor.selectWires(lines.filter(w => matchesConnector(source, w, 'stroke')).map(w => w.id))
}
~~~

The comparison is independent of page, visibility or locks. The editor filters the requested IDs for its own editable selection. For a direct update, call `styleConnectors(board, ids, {weight: 3.25})`. [Canvas guide](https://github.com/foldot/foldot/blob/main/docs/guide.md#select-matching-connectors)

### Edit multiple connectors

On main, call `styleConnectors(board, ids, patch)` to update a set of wires in one undo step. It returns the changed IDs. Repeated IDs, missing objects, non-wires, hidden and locked wires and links to hidden objects are skipped. The function applies to the IDs you pass, even across pages. The editor limits its selection to the current page.

~~~tsx
import { useRef, useState } from 'react'
import { Foldot, styleConnectors, connectorStyle, type EditorHandle } from '@foldot/react'

export function Diagram() {
  const ref = useRef<EditorHandle | null>(null)
  const [lines, setLines] = useState<string[]>([])
  return <>
    <button disabled={!lines.length} onClick={() => {
      const editor = ref.current!
      const shared = connectorStyle(editor.wireSelection)
      styleConnectors(editor.board, lines, {weight: shared.weight === 4 ? 2 : 4})
    }}>Toggle line weight ({lines.length})</button>
    <div style={{height: '80vh'}}>
      <Foldot editorRef={ref} onWireSelectionChange={setLines} />
    </div>
  </>
}
~~~

Use `editor.selectWires(ids)` to replace the connector selection, or pass an empty list to clear it. `editor.focusSelection()` fits the lines and their attached shapes. Wire selection is separate from the existing shape selection and its callback.

`connectorStyle(wires)` returns shared displayed values for `routing`, `stroke`, `weight`, `dash`, `startTip` and `endTip`. A mixed or empty value is `undefined`. Send only the fields you intend to change. Assigning `undefined` removes an explicit property. Patches also support `autoRoute` and the `arrowheads` preset. A preset clears individual tips unless included in the same patch. Use `styleConnectors(board, ids, 'swapTips')` to exchange the two markers on each wire, preserving its direction. [Editor controls](https://github.com/foldot/foldot/blob/main/docs/guide.md#edit-multiple-connectors)

### Style each end of a connector

On main, use `startTip` and `endTip` to style a wire independently at either end. The `wireTips` list contains `none`, `open`, `arrow`, `triangle`, `diamond`, `circle` and `bar`. The two triangles point in opposite directions. A solid `arrow` points outward and `triangle` points back along the shaft.

~~~tsx
import { Board, shape, wire, wireEnds, type WireTip } from '@foldot/react'

const a = shape('rect', 0, 0)
const b = shape('rect', 540, 0)
const link = wire(a, b)
const board = new Board({version: 1, title: 'Rail services', shapes: [a, b, link]})
const startTip: WireTip = 'circle'
board.update(link.id, {startTip, endTip: 'arrow', stroke: '#006f63', weight: 4})
export const tips = wireEnds(board.query({kind: 'wire'})[0])
board.update(link.id, {startTip: tips.endTip, endTip: tips.startTip})
board.destroy()
~~~

A missing tip falls back to the corresponding end of the `arrowheads` preset. The default is an open arrow at the destination. Use `none` to hide one marker explicitly. Restore a preset with `board.update(link.id, {startTip: undefined, endTip: undefined, arrowheads: 'both'})`. Changing one property leaves the other available for independent collaboration and undo.

Swapping tips keeps `from` and `to` intact. Reversing via `connectShapes` keeps the roles of the styles and reverses the relationship. The shape renderer, presentation and vector export resolve the same choices. Use matching main builds for collaboration. [Runnable example](examples/rail-services.mjs) · [Editor controls](https://github.com/foldot/foldot/blob/main/docs/guide.md#style-each-end-of-a-connector)

### Adjust grid gaps

Use this development branch with the [studio example](examples/grid-order.mjs). Build and run `node examples/grid-order.mjs --spaced > spaced.foldot` to swap the cards and set horizontal spacing to 72 and vertical spacing to 48.

~~~ts
import { gridOrder, type Board } from '@foldot/react'

export function setGap(board: Board, ids: ReadonlySet<string>, axis: 'horizontal' | 'vertical', gap: number) {
  const grid = gridOrder(board.query().filter(s => ids.has(s.id)))
  if (!grid || grid.ids.length !== ids.size) return
  const changes = grid[axis].edits(gap)
  if (changes.length) board.edit(changes)
}
~~~

Check permissions and the free parent first. Each axis exposes `gap` (rounded to two decimals, or `undefined` for mixed gaps), `edge` (the end of the first card or the bottom of the first row) and `edits(value)`. Horizontal spacing anchors the first card in each row. Vertical spacing anchors the top row and uses the tallest rotated bounds in each row. Only the requested coordinates change. Invalid, negative, out-of-range or unchanged edits return an empty array. Read the selection again before the next edit so a second axis uses current coordinates.

### Swap cards in a grid

Build this development branch, then run `node examples/grid-order.mjs > grid-order.foldot`. Add `--ordered` for the result. The [Open studio example](examples/grid-order.mjs) exchanges Bind and Ink.

~~~ts
import { gridOrder, type Board } from '@foldot/react'

export function swapStudioSteps(board: Board) {
  const selected = new Set(['draft', 'bind', 'proof', 'show', 'ink', 'dry'])
  const grid = gridOrder(board.query().filter(s => selected.has(s.id)))
  if (!grid) return
  const changes = grid.move('bind', grid.ids.indexOf('ink'))
  if (changes.length) board.edit(changes)
}
~~~

Call `gridOrder` with siblings in a free parent. It reads top-aligned, left-aligned rows in visual order. Rows cannot overlap. Only the final row may be short. Use `gridSelection` first to arrange irregular selections. Rotated bounds and unequal gaps are supported.

Use zero-based indices. `destination(x, y)` reads the pointer in parent coordinates against the original slots. Gap midpoints divide adjacent slots. `neighbor(i, side)` accepts left, right, top or bottom and returns -1 at an edge. `move(id, to)` exchanges two cards and returns position edits. Row gaps and the gaps within each row stay in place relative to their slots. Mixed sizes can shift other cards or rows. Check surrounding objects, parent layout and permissions. Cancel stale previews after a peer edit. Commit once, then recalculate.

### Reorder a selection

Build this development branch and run `node examples/reorder.mjs > reorder.foldot`. Try the [print workflow](examples/reorder.mjs) with `--vertical` for a column or `--ordered` for the corrected order.

~~~ts
import { connectedSelection, linearOrder, type Board } from '@foldot/react'

export function movePrintAfterReview(board: Board) {
  const shapes = board.query()
  const { ids } = connectedSelection(shapes, ['draft'])
  const selected = new Set(ids)
  const run = linearOrder(shapes.filter(s => selected.has(s.id)))
  if (!run) return
  const to = run.ids.indexOf('review')
  if (to < 0 || run.ids.indexOf('print') >= to) return
  const changes = run.move('print', to)
  if (changes.length) board.edit(changes)
}
~~~

`linearOrder` takes sibling shapes in parent coordinates. It recognizes one non-overlapping row or column, including unequal gaps and rotated shapes. Its `ids` are in visual order. Pass an ID and a zero-based final index to `move`. The result contains the affected shapes with new coordinates. Gaps stay with their positions. The layer stack, comments and wires retain their identities.

For pointer interaction, call `destination(id, delta)` with the signed travel in canvas units along the detected axis. Use the original run throughout a drag. A missing ID or invalid delta returns -1. Invalid or unchanged moves produce no edits. Hosts check parent layout and permissions, cancel on a peer change and commit once on release.

### Adjust spacing on the canvas

Build this development branch and run `node examples/spacing.mjs > spacing.foldot`. The [example](examples/spacing.mjs) supports `--vertical` for a column and `--compact` for 36 px gaps.

~~~ts
import { connectedSelection, linearSpacing, type Board } from '@foldot/react'

export function compactSteps(board: Board) {
  const shapes = board.query()
  const { ids } = connectedSelection(shapes, ['draft'])
  const selected = new Set(ids)
  const run = linearSpacing(shapes.filter(s => selected.has(s.id)))
  if (!run) return
  const changes = run.edits(36)
  if (changes.length) board.edit(changes)
}
~~~

`linearSpacing` recognizes an evenly spaced row or column from sibling shapes in parent coordinates. It reports the direction, the first trailing edge and the shared gap. Its `edits` method returns only changed positions. Hosts must check parent visibility, edit permission and free layout. Recompute after a board change before committing. For uneven gaps, use `selectionSpacing` with an explicit axis.

### Arrange a flow

Build this development branch and run `node examples/press-layout.mjs > press-layout.foldot`. The [example](examples/press-layout.mjs) has two branches, a merge and an anchored comment. Pass `--arranged` to generate the result with default gaps.

~~~ts
import { connectedSelection, planFlowLayout, type Board } from '@foldot/react'

export function previewPrintFlow(board: Board) {
  const { ids } = connectedSelection(board.query(), ['draft'])
  const plan = planFlowLayout(board, ids, {
    direction: 'right', gap: 88, branchGap: 72,
  })
  if (!plan.ok) throw new Error(plan.reason)
  return plan
}
~~~

`planFlowLayout` reads a snapshot. Call `previewSVG()` only when a preview is needed. Inspect `changed`, `bounds` and `overlaps` before calling `apply()`. A stale plan cannot apply. If the proposed positions overlap a visible sibling, recompute with `findSpace: true` or request explicit approval before calling `apply({ allowOverlap: true })`. Handle a failed result in either case.

Choose at least two editable siblings in one free layout. Directions are `right` (default), `down`, `left` and `up`. Step and branch gaps accept 0–2,000, defaulting to 100 and 64. Space search moves the whole layout along one axis. Rotated bounds count toward spacing. Crossings and text overflow may remain. Applying changes positions in one undoable edit and keeps the existing wires, return paths and anchors.

### Select connected steps

Build the SDK, then run `node examples/parcel-paths.mjs > parcel-paths.foldot`. The [sample](examples/parcel-paths.mjs) includes a branch that does not lead to the reader.

~~~ts
import { connectedSelection, type Board, type EditorHandle } from '@foldot/react'

export function highlightDelivery(board: Board, editor: EditorHandle) {
  const result = connectedSelection(board.query(), ['order', 'reader'], 'between')
  if (result.wires.length) editor.selectWires(result.wires)
  return result.distance
}
~~~

`connectedSelection` reads a snapshot and returns step IDs, wire IDs and an optional hop distance. It never writes to the document. Use `editor.select(ids)` for the step set or `editor.selectWires(wires)` for just the connector set. Run the query again after the board changes.

The default scope is `all`. Use `upstream`, `downstream` or `neighbors` for one or more seeds. Only the two directional scopes follow arrow direction. The `between` scope requires two distinct steps and keeps the union of all equally short paths in either direction, including parallel wires. It returns an empty result if no path exists. The search uses two breadth-first traversals without enumerating every possible route. Notes and diagram shapes in editable frames are eligible. Grouped, locked and hidden steps, generated screen layers, hidden or locked connectors, and direct prototype actions are excluded. Results follow layer order.

### Join independent flows

After building the SDK run `node examples/dispatch-review.mjs > dispatch-review.foldot`. Add `--joined` to connect both delivery options. [Example source](examples/dispatch-review.mjs)

`connectorFlowCandidates` returns the independent connected components on the wire's page. Each result includes card IDs, internal wire IDs, possible entries and terminal exits. A valid entry reaches every card. If the flow has no terminal exit, choose a card explicitly. Locked and hidden wires remain part of the connectivity check and disqualify an incomplete selection.

~~~ts
import {
  connectorFlowCandidates, planConnectorFlow,
  type Board, type ConnectionRule,
} from '@foldot/react'

export function previewDelivery(board: Board, rule?: ConnectionRule) {
  const edge = board.query({ kind: 'wire' }).find(w => w.id === 'send')
  if (!edge) return
  const flows = connectorFlowCandidates(board.query(), edge)
  const delivery = flows.find(f => f.entries.includes('route'))
  if (!delivery) return
  return planConnectorFlow(board, edge.id, {
    entryId: 'route', percent: 50, rule,
  })
}
~~~

Check `plan.ok`, display `plan.previewSVG()` and ask the user to confirm before calling `plan.apply()`. Omit `exitId` to return all terminal steps or choose one terminal step. For a closed loop, supply an explicit exit. With `keepPosition: true`, only the new and retargeted wires are edited. A layout that cannot move as a unit defaults to that option. Otherwise `percent` chooses a point from 5 to 95. The planner preserves relative positions, internal wire IDs, labels and comment anchors. Inspect `shifted` for nearby placement.

A host rule sees each proposed connection and all its peers before the single edit. A rejected rule or stale preview leaves the document intact. Existing connectors and the board format are unchanged outside the proposal. This feature is available on the development branch.

### Reuse an existing step

After building the SDK run `node examples/print-check.mjs --joined > proof.foldot` for a connected example. Omit `--joined` to try the drag in an editor. The original note carries a pinned comment. [Example source](examples/print-check.mjs)

`connectorStepCandidates` returns the available notes and diagram shapes for a wire. Pass a candidate's ID to `planConnectorStep` with `existingId`. The planner moves that object, keeps the incoming wire ID and creates one outgoing wire. The original text, rich marks, style and comment pins stay intact. Omit `kind` and `text`. A successful plan accepts `apply()` after the user checks the preview. The rule checks both proposed legs. One undo restores the card and the wire.

~~~ts
import {
  connectorStepCandidates, planConnectorStep,
  type Board, type ConnectionRule,
} from '@foldot/react'

export function previewExisting(
  board: Board,
  edgeId: string,
  existingId: string,
  rule?: ConnectionRule,
) {
  const edge = board.query({ kind: 'wire' }).find(s => s.id === edgeId)
  if (!edge) return
  const cards = connectorStepCandidates(board.query(), edge)
  if (!cards.some(s => s.id === existingId)) return
  return planConnectorStep(board, edge.id, { existingId, percent: 50, rule })
}
~~~

Candidates are visible, unlocked, ungrouped cards on the same page with no attached wires or direct navigation. Hidden wires count. The planner excludes component sources, instances, generated layers and cards in unrelated auto layouts. A shared auto-layout frame may reorder a candidate already inside it. Check the same placement and expansion fields as for a new card. A stale board, rejected connection or missing object leaves the original graph untouched. The schema and storage format do not change.

### Keep manual route points

On this development branch, use [Print routes](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/print-routes.foldot) to preview two alternatives for the same Review card. Pass `routePoints` to both the candidate query and the planner. Omitting it keeps the original SDK behavior of excluding manual routes.

~~~ts
import { planStepMove, planStepRemoval, stepDestinations, type Board } from '@foldot/react'

export function reviewPrintRoutes(board: Board) {
  const options = { routePoints: 'keep' } as const
  const destinations = stepDestinations(board.get().shapes, 'by', options)
  const move = planStepMove(board, 'by', 'print-line', options)
  const remove = planStepRemoval(board, 'by', options)
  return { destinations, move, remove }
}
~~~

Use `plan.ok` to check availability. Compare `previewSVG()` and `points` before calling one plan’s `apply()`. Both plans expire on a board change. A `RoutePointReview` reports `mode`, `total` and `covered`. The editor defaults to `'keep'`. To compare a fresh path, build a separate plan with `'reset'` and request confirmation again. Include your connection rule on the planner when required.

Keep joins the two old legs in travel order. The destination splits at the chosen position. A curve bend becomes a waypoint at its displayed midpoint handle. Uncovered points retain page coordinates, even when ports shift. Curves between points are recalculated. A segment with retained points uses manual routing. The planner reports covered points that will be removed and rejects more than 32 points on one wire or hidden manual controls. Reset clears bends and waypoints on the affected lines only.

### Move a connected step

On this development branch, drag Inspect onto Pack → Dispatch in [Order review](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/order-prototype.foldot). A React host can choose a destination by ID and preview the same change. Connect the returned `confirm` to an explicit user action. Check its result and rebuild a stale plan.

~~~ts
import { planStepMove, stepDestinations, type Board, type ConnectionRule } from '@foldot/react'

export function moveInspection(board: Board, rule?: ConnectionRule) {
  const choices = stepDestinations(board.get().shapes, 'rect-5')
  const route = choices.find(line => line.edgeId === 'wire-11')
  if (!route) return { message: 'Choose another connection.' }
  const plan = planStepMove(board, 'rect-5', route.edgeId, { rule })
  if (!plan.ok) return { message: plan.reason }
  return { svg: plan.previewSVG(), confirm: plan.apply }
}
~~~

Each `StepDestination` has an edge ID, endpoint names and a label. The planner checks the selected candidate, including any generated actions. Use `percent` (5–95) for free placement or `slot` (one-based, from the source) in an automatic layout. The preview shows the old gap closed and both new legs. Each wire retains its ID, label and source styling. Destination ports and tips stay with their objects. On confirmation the host rule sees each changed wire against the other proposed connections. A rejection or a new revision prevents the whole move.

A step needs one input and one output. Automatic layout children move within their current frame. Resolve hidden branches, locked layout changes and customized navigation first. Generated screens keep their artwork, positions and numbering. An eligible move updates three buttons in the same undo entry.

### Remove and reconnect

On this branch, open [Shipping](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/shipping.foldot) and select Pack. **Shift + Delete** or **Shift + Backspace** previews Inspect → Ship. A host can display the same SVG and bind `confirm` to an explicit action.

~~~ts
import { planStepRemoval, type Board, type ConnectionRule } from '@foldot/react'

export function previewRemoval(board: Board, rule?: ConnectionRule) {
  const plan = planStepRemoval(board, 'pack', { rule })
  if (!plan.ok) return { message: plan.reason }
  return { svg: plan.previewSVG(), confirm: plan.apply }
}
~~~

The preview is local. Only `apply()` checks the connection rule, with both old legs excluded from `wires` and the incoming wire as `previous`. Check its result and show `reason` on failure. Rebuild a stale plan. The surviving edge keeps its ID, source port and style, with the destination port and end marker from the outgoing edge. One undo restores the graph.

Choose a single visible step with exactly one line in and one out. Resolve conflicting labels, duplicate routes and locked layout changes first. For a matching generated prototype, `detachedScreen` identifies the artwork that stays on the canvas. The incoming button now skips that screen. Shared start screens and customized navigation require a separate review.

### Choose a connector from a step

On this branch, [Editorial flow](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/choice-links.foldot) contains two routes to the same print screen. Use the connector ID for selection. `stepConnections(shapes, stepId)` lists outgoing connections first (`after`), then incoming ones (`before`). Each `StepConnection` includes `direction`, `edgeId`, `peerId`, `peer` and `label`. Hidden or locked links, endpoints and enclosing frames are excluded.

~~~ts
import { stepConnections, planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

function previewStockCheck(board: Board, rule?: ConnectionRule) {
  const routes = stepConnections(board.get().shapes, 'review')
  const rush = routes.find(item => item.edgeId === 'rush')
  if (rush) return planConnectorStep(board, rush.edgeId, { text: 'Check stock', rule })
}
~~~

The list only identifies candidates. Check the plan before showing its preview, then call `apply()` on confirmation. If the board changes, refresh the list and require a new choice when the chosen ID disappears. For a linked prototype you can then pass the inserted card ID in the additional steps to `reviewPrototype` and review the screen change separately.

### Insert a step on a connector

On main, use `planConnectorStep` to preview a new step on one diagram connector. Pass the same connection rule you use in the editor.

~~~ts
import { planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

export function insertReview(board: Board, edgeId: string, rule?: ConnectionRule) {
  const plan = planConnectorStep(board, edgeId, {
    kind: 'diamond', text: 'Approved?', percent: 45, rule,
  })
  if (!plan.ok) return plan
  return plan.apply()
}
~~~

Planning leaves the board and undo stack untouched. `percent` runs from 5 to 95 and defaults to 50. The returned `card` uses its parent's local coordinates. `preview` contains the endpoints, candidate and two wires in page coordinates for a schematic. It omits unrelated objects. `shifted` means the planner found a nearby opening across the route. In free layout, existing objects stay in place. Auto layout can reflow siblings.

Call `apply()` or `apply(name)` once. The rule sees each proposed edge with its counterpart, and the original edge as `previous` on the first leg. Rejection, a stale plan or an invalid name yields `{ ok: false, reason }` without inserting either leg. Recompute the plan after any board edit. The original connector keeps its ID, metadata and label on the first leg. Outer port bindings remain on the original endpoints. Both legs inherit stroke, dash, markers and routing. In free layout a manual bend sets the insertion point and the shorter legs get fresh curves. Waypoints covered by the new card are removed. Other manual points are rebased onto the new endpoints. See the auto-layout rules below for ordered frames. The shape and both links commit as one undoable edit, using the existing board format.

### Pick a point on a connector

Use the current page’s `diagramPaths` result and a point in page coordinates. `nearestWirePoint` projects onto the sampled route and returns `x`, `y`, the unrounded `percent` from the source and a `vertical` flag for the nearest segment. The result is undefined for a zero-length route or a nonfinite point. A tie uses the first matching segment. Restrict picking to a hit on the wire in your UI.

~~~ts
import { nearestWirePoint, planConnectorStep, type Board, type ConnectionRule, type diagramPaths } from '@foldot/react'

export function previewAt(
  board: Board,
  edgeId: string,
  paths: ReturnType<typeof diagramPaths>,
  point: { x: number, y: number },
  rule?: ConnectionRule,
) {
  const edge = board.query({ kind: 'wire' }).find(w => w.id === edgeId)
  const path = paths.get(edgeId)
  if (!edge || !path) return
  const hit = nearestWirePoint(edge, path, point)
  if (!hit || hit.percent < 5 || hit.percent > 95) return
  return planConnectorStep(board, edge.id, {
    kind: 'chevron', text: 'First firing', percent: hit.percent, rule,
  })
}
~~~

Present the preview before calling `apply()` on a successful plan. Manual waypoints keep their traversal order across loops. The original shape and label are left intact until approval. Generate a [sample](examples/kiln-route.mjs) with `node examples/kiln-route.mjs > kiln-route.foldot` after building the SDK. There is no new persisted field.

### Insert into auto layout

On main, the same planner can insert a step into a horizontal, vertical or wrapping grid frame. A shared frame orders its visible children by layer. For nested endpoints the planner uses their branches directly inside the nearest shared frame. Use a one-based `slot` measured from the source. When there are two gaps, slot 1 is the one nearer the source even on a reversed connection. Without `slot`, the planner maps `percent` to a gap.

~~~ts
import { planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

export function previewApproval(board: Board, edgeId: string, rule?: ConnectionRule) {
  return planConnectorStep(board, edgeId, {
    slot: 1, kind: 'rect', text: 'Review', expandFrame: true, rule,
  })
}
~~~

Inspect `plan.layout` for `mode`, `frameId`, `slot`, `slots`, `before`, `after` and `requiresExpansion`. The two sizes describe the projected frame in board units. Hug sizing remeasures derived bounds. Fill sizing redistributes available space. The default planner rejects a required fixed resize and returns the proposed layout with its reason. Pass `expandFrame: true` to preview the expanded frame, then ask for confirmation before `plan.apply()`. Only that final call writes the changes. If the result also needs a larger enclosing frame, use the separate ancestor option below.

Run `node examples/studio-lane.mjs` after building the SDK to print a complete [sample board](https://github.com/foldot/foldot/blob/main/examples/studio-lane.foldot). Add `--zh` for the Chinese version.

### Fit text to shape

```ts
import { shapeLabelLayout, projectScene, type Board } from '@foldot/react'

export function fitDecision(board: Board) {
  board.update('decision', { fitText: true })
  const item = projectScene(board.get().shapes).find(s => s.id === 'decision')
  return item && shapeLabelLayout(item)
}
```

Build and run `node examples/shape-labels.mjs` to print the sample. Add `--zh` for Chinese. Set `fitText` on any of the eight diagram kinds. Remove it to use the original layout. On a linked instance, set it to false to override an enabled source. The UI shortcut is **Alt/Option + Shift + F**.

Use the projected dimensions after auto layout. The read-only helper returns a local box, displayed size, line height, lines with their original UTF-16 offsets, and a truncation flag. It returns undefined for empty or unfitted labels. The stored text, marks, text style and maximum font size stay intact. The browser uses its font metrics. Headless rendering uses estimated widths.

Layout examines at most 4,096 graphemes per label. It stops shrinking at 6 board units or the authored size if smaller. A shortened label can end in an ellipsis. When no line fits the box, the helper returns an empty line list and sets `truncated`. Each device recomputes layout. Update the canvas, SDK and sync service together, since older validators do not accept this optional field.

### Change diagram shapes

```ts
import { changeShapes, diagramKinds, type Board } from '@foldot/react'

export function markDecision(board: Board) {
  const result = changeShapes(board, ['review'], 'diamond')
  if (!result.ok) throw new Error(result.reason)
  return result.changed
}
```

Build first and run `node examples/change-shape.mjs` to print the sample graph. Add `--decision` to print the transformed graph or `--zh` for Chinese. The eight diagram types in `diagramKinds` and `note` together form `StepKind`.

Pass a list of IDs to change one or more ordinary notes or diagram shapes in one undo step. The result lists only changed IDs. A missing, locked, hidden or incompatible layer rejects the entire request. Components, linked copies, source layers with copies and template slots are protected. Pass the host's optional `ConnectionRule` as the fourth argument. It sees both proposed endpoints of each affected wire and can reject the edit. The editor uses the same rule and never invokes it for hover previews.

The object ID, local bounds, text, comments and links stay intact. Sides transfer between stars and polygons. A star's inner radius is omitted for other kinds. Update Canvas, SDK and Server together before sharing linked typography on polygons. The file contract stays `foldot.board/1`. Earlier versions restrict which kinds can use a text style.

### Preview nested frame changes

On main, the planner can expand several fixed frames in one transaction. `expandFrame` still covers only the shared auto-layout frame. Pass `expandAncestors: true` separately to propose a stored resize higher up. The board remains untouched until you call `apply`.

~~~ts
import { planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

export function previewNestedStep(board: Board, edgeId: string, rule?: ConnectionRule) {
  const plan = planConnectorStep(board, edgeId, {
    kind: 'rect', text: 'Review', expandFrame: true, expandAncestors: true, rule,
  })
  if (!plan.ok) return plan
  return {
    svg: plan.previewSVG(),
    changes: plan.layout?.frameChanges ?? [],
    confirm: () => plan.apply(),
  }
}
~~~

Show the changes before confirming. `frameChanges` lists the affected frames from the shared container outward. Each entry has a `frameId`, `before` and `after` dimensions, and `resize`. A true value means stored dimensions change. False means a derived size changed, for example through Hug or Fill. Review all entries even if `requiresExpansion` on the shared frame is false. Use `plan.previewSVG(name)` to draw the two proposed legs with the page's obstacles and endpoint rankings while keeping unrelated objects out of the picture. A peer edit invalidates the plan. Replan and ask again.

When expanding the outer frame would introduce new page-level overlaps, `layout.clearance` provides the frame ID, proposed bounds, affected IDs and bounds, and a possible `offset` in page coordinates. The editor asks for a placement choice. The SDK keeps the original position by default. To request a move, plan again with `avoidOverlap: true` and the same options. Inspect `layout.clearance.moved` and the refreshed preview before applying. An unavailable move rejects that request. A move never grants resize permission.

The planner compares visible top-level bounding boxes, ignoring existing overlaps, wires and comments. It can reverse growth on either or both axes. It does not search the whole page or check protruding descendants. Add `--neighbor` to the command below to try it.

Build the SDK, then run `node examples/release-stack.mjs` to print the [nested board](https://github.com/foldot/foldot/blob/main/examples/release-stack.foldot). Add `--zh` for Chinese. This uses the current board format and needs no server migration.

### Preview a connected shape

On this development branch, the React editor previews the selected shape at a free drop point. Dragging a port between ordinary diagram shapes keeps the source dimensions and paint. Switching between diagrams and notes uses the new tool’s defaults. Hover and keyboard navigation stay local. Confirmation sends one proposal through the host’s existing `connectionRule` and commits the object and wire together. Layout frames may reposition the new child. No host changes or new document fields are required.

### Choose a path before adding a step

On this development branch, use the path selector in Quick create or after dragging a port to empty space. **Alt/Option + 1, 2 or 3** previews a straight, Bézier or elbow connector. Choose the adjacent line sample or use **Alt/Option + 4** to cycle patterns. The editor follows a common visible incoming style, including color, weight and both tips. A sibling follows its own incoming branch. Missing or mixed inputs start a solid Bézier curve. Use the line sample to reset (**Alt/Option + 0**), restore the incoming style (**Alt/Option + 8**) or swap tips (**Alt/Option + 9**). Previewing and canceling leave the document alone.

Both `connectShapes` and `reviewQuickLinks(...).plan` accept `FlowLineStyle` fields. Pass `...incomingConnectorStyle(board.query(), fromId)` in the options to follow visible incoming lines. Override `stroke`, `weight`, `startTip`, `endTip`, `routing` or `dash` as needed. The rule receives explicit paint choices at confirmation. Retargeting preserves the existing wire’s paint. Choose `solid`, `dotted`, `short-dash`, `dashed`, `long-dash` or `dash-dot` independently of the path. A plain new wire omits the default pattern in the document.

A host's `connectionRule` receives the effective `routing` and `dash` on a proposed connection. For example, use `({ routing }) => routing === 'straight' ? 'Choose a curve or elbow' : undefined`. A rejected creation saves neither the new card nor its connector. An endpoint change reports the retained path. Legacy connectors without a path or pattern report `curve` and `solid`. Both fields are optional for existing callers that construct their own contexts. This callback is for connection proposals. It does not enforce a document policy on style edits, imports or remote updates.

### Connect to an existing step

On this development branch, open Quick create with **Ctrl/⌘ + Shift + Enter** and press **E**. Search by step, layer or frame. Pick a destination to preview and press Enter in the search field to connect. For a custom picker, start with the same local review.

~~~ts
import { reviewQuickLinks, type Board, type ConnectionRule } from '@foldot/react'

export function returnLink(board: Board, sourceId: string) {
  const review = reviewQuickLinks(board, sourceId)
  return {
    destinations: review.targets,
    connect(id: string, rule?: ConnectionRule) {
      const plan = review.plan(id, {
        label: 'Revise', fromPort: 'bottom', toPort: 'bottom', routing: 'curve', dash: 'long-dash',
      })
      if (!plan.ok) return plan
      return plan.apply(rule)
    },
  }
}
~~~

Choose each endpoint independently. `fromPort` and `toPort` accept `top`, `right`, `bottom` or `left` relative to the shape. Or supply a point, for example `toPort: { u: 0.32, v: 1 }` for 32% across the bottom of a rectangle. Each coordinate must be a finite number between 0 and 1, measured from the unrotated top left. The connector meets the nearest point on the actual outline. Use `nearestConnectionPoint(shape, boardPoint)` to convert a pointer in board coordinates. Omit either port for automatic attachment.

The host rule receives the proposed positions. The plan snapshots each point, so later changes to the caller's objects or to the preview cannot change the committed position. `routing` accepts `curve` (default), `elbow` or `straight`. Straight lines ignore obstacle routing.

`targets` includes the ID, title, layer name, frame path, kind and local coordinates of eligible steps on the same page. A successful plan exposes a temporary `edge` for preview. Use the ID from the successful apply result for the saved wire. The optional connection rule runs only on apply. A rejected rule or a stale review leaves the proposed link unsaved. Rebuild after a board change. A single undo removes the connector. The existing cards keep their identities and prototype relationships.

### Continue from a label

On the development branch, the formatting toolbar includes **Add next connected shape**, **Choose next shape** and, for a single incoming branch, **Add sibling branch**. A sticky note offers **Add next sticky note**. Each uses the same label merge and connection checks as the keyboard shortcuts. A host can reject an outgoing wire in `connectionRule` without losing the text the author just entered. Resizing the embed keeps the active label in view at the same zoom. Toolbar state stays local.

### Quick create on four sides

On main, select one unlocked shape or sticky note. Hover over a connection port for a preview. Clicking creates an independent note or opens a shape picker for a connected step. **Alt/Option + Shift + an arrow key** chooses a side. On touch screens use **Quick create** in the selection toolbar. Open **Shapes and lines → More shapes** for the shape library.

On this development branch, an unlocked diagram shape or sticky note keeps its connection points while you type. Click a point to finish the label and continue, or drag to choose a destination. The editor merges the label before proposing a connection. Conflicting text stays available for recovery and cancels the connection. Press **Alt/Option + B** to search shapes and connectors by name or alias. Search stays local to each editor. The library closes after tool selection on narrow or short canvases.

Previews and the four most recently used shapes live in the editor instance. Creating a connected shape calls the host's `connectionRule` with the proposed target and source port, then writes the shape and wire in one undo step. The next card inherits dimensions and appearance. It gets a new identity and an empty label. Repeating on a side searches nearby open positions. Independent sticky notes require no connection rule. The document contract and CSS import stay the same.

### Keep typing

On main the React editor handles **⌘ Enter** on Mac and **Ctrl Enter** on Windows and Linux. It repeats a selected or edited sticky note without a wire. For an ordinary rectangle, ellipse or polygon, the editor submits the fresh target and its connector to the host's `connectionRule` in one proposal. A rejected connection keeps the text already committed to the source. [Keyboard guide](https://github.com/foldot/foldot/blob/main/docs/guide.md#keep-typing)

### Connect to a new shape

On main, pass a fresh shape to `connectShapes` to create the target and the wire in one edit. Use an ID for an existing target. A host can reject the proposed pair before either object enters history or sync.

~~~tsx
import { Board, connectShapes, shape } from '@foldot/react'

const first = shape('note', 0, 0, {text: 'Find a studio'})
const board = new Board({version: 1, title: 'Studio bookings', shapes: [first]})
const next = shape('note', 300, 0, {text: 'Choose a time'})
export const result = connectShapes(board, first.id, next, {
  fromPort: 'right', autoRoute: true,
  rule: ({target}) => target.kind === 'note' ? undefined : 'Choose a note.'
})
if (result.ok) board.undo()
board.destroy()
~~~

The new shape needs an unused ID on the source page. Specify its parent frame and local coordinates when needed. Use a target ID when changing an existing edge with `edgeId`. A successful call returns the wire in `result.edge`. The shape and wire use the existing `foldot.board/1` contract. [Canvas workflow](https://github.com/foldot/foldot/blob/main/docs/guide.md#connect-to-a-new-shape)

### Connect anywhere on a shape

On main, `ConnectionPort` accepts a named side or an `EdgePosition` object with `u` and `v` fields. Each coordinate is a fraction in [0, 1] measured from the top-left of the unrotated shape. Keep both values in a single endpoint property. The renderer projects this reference onto the current outline.

~~~tsx
import { Board, connectShapes, nearestConnectionPoint, connectionPort, projectScene, shape } from '@foldot/react'

const input = shape('rect', 0, 80)
const mixer = shape('rect', 480, 0, {width: 212, height: 320, radius: 16})
const board = new Board({version: 1, title: 'Signal flow', shapes: [input, mixer]})
const node = projectScene(board.get().shapes).find(s => s.id === mixer.id)!
const port = nearestConnectionPoint(node, {x: 477, y: 61})
export const position = connectionPort(node, port)
export const result = connectShapes(board, input.id, mixer.id, {
  fromPort: 'right', toPort: port, autoRoute: true
})
board.destroy()
~~~

Pass board coordinates to `nearestConnectionPoint` and a projected shape, including its current rotation. A host receiving a connection rule should check whether a port is a string or an object before using it. Use `null` to detach a fixed point while keeping the relationship. See [Signal flow](examples/signal-flow.mjs) and the [editing guide](https://github.com/foldot/foldot/blob/main/docs/guide.md#connect-anywhere-on-a-shape). Alpha.80 predates these fields.

### Connect from a side

Set fromPort and toPort in `connectShapes` to choose local sides. Each takes `'top'`, `'right'`, `'bottom'` or `'left'`. On an existing wire, leave the option out to keep the side of an unchanged endpoint. Pass `null` to release one end. The wire record omits the corresponding property for automatic placement.

~~~tsx
import { Board, connectShapes, connectionPorts, projectScene, shape, type ConnectionRule } from '@foldot/react'

const a = shape('rect', 0, 0)
const b = shape('ellipse', 460, 110, { angle: 0.18 })
const board = new Board({version: 1, title: 'Review', shapes: [a, b]})
const rule: ConnectionRule = ({ fromPort, toPort }) =>
  fromPort === 'right' && toPort === 'left' ? undefined : 'Use the output and input sides.'
export const result = connectShapes(board, a.id, b.id, {
  fromPort: 'right', toPort: 'left', autoRoute: true, rule
})
export const handles = connectionPorts(projectScene(board.get().shapes).find(s => s.id === b.id)!)
board.destroy()
~~~

A connection rule receives the proposed sides and the previous wire when editing. A rejection leaves the graph and undo history intact. Changing the object on one end resets that side unless you specify a new one. Reversing the wire swaps both sides in one edit. Use `connectionPorts(projectedNode)` for all four locations or `connectionPort(projectedNode, 'top')` for one. Each includes the point and its outward unit vector in board coordinates. [Review loop source](examples/review-loop.mjs) uses fixed sides on a rotated card. Build all three components from main for these fields.

### Automatic connector routing

On main, use `connectShapes(board, sourceId, targetId, { routing: 'curve', autoRoute: true })`. Set autoRoute on a new wire or use `board.update(edgeId, { autoRoute: true })` on an existing one. The editor enables it on new links. SDK helpers keep the earlier default unless the caller opts in. Straight links ignore this setting.

~~~tsx
import { Board, connectShapes, diagramPaths, projectScene, shape } from '@foldot/react'

const a = shape('rect', 0, 0)
const stop = shape('note', 280, -30)
const b = shape('rect', 600, 0)
const board = new Board({version: 1, title: 'Dispatch', shapes: [a, stop, b]})
const created = connectShapes(board, a.id, b.id, {routing: 'curve', autoRoute: true})
const nodes = projectScene(board.get().shapes)
const paths = diagramPaths(board.query({kind: 'wire'}), new Map(nodes.map(s => [s.id, s])))
export const route = created.ok ? paths.get(created.edge.id) : undefined
board.destroy()
~~~

Pass the visible projected scene, including possible obstacles, for a single page. Provide a visibility predicate when your map contains hidden groups. `route.detour` is undefined for the ordinary path, an array of generated corners for a detour, or null when the limited search could not route around a blockage. Use `route.d` for the actual rounded or orthogonal SVG path. Generated corners are transient. Keep only the Boolean preference in the graph.

To restore the previous manual settings, clear `autoRoute` with `undefined`. A host taking control with new waypoints should clear it in the same update. The [Dispatch example](examples/dispatch.mjs) generates a portable graph. [Routing limits](https://github.com/foldot/foldot/blob/main/docs/guide.md#automatic-connector-routing) apply. This requires matching main builds.

### Waypoints and labels

On main, a wire can store up to 32 ordered `waypoints`. Each pair is an offset in board units from the midpoint of the two attachment points. This lets a translated copy keep its shape. `diagramPaths` returns the absolute point coordinates in `points` and insertion positions in `grips`. Use `wireOffset` to turn a board position into a stored pair. `wireLabelPercent` projects a board position onto the route. Store the result as an integer `labelPercent` from 5 to 95.

~~~tsx
import { Board, connectShapes, diagramPaths, shape, wireOffset, wireLabelPercent } from '@foldot/react'

const a = shape('rect', 0, 0)
const b = shape('ellipse', 540, 20)
const board = new Board({version: 1, title: 'Print', shapes: [a, b]})
const added = connectShapes(board, a.id, b.id, {routing: 'curve'})
if (added.ok) {
  const edge = added.edge
  const nodes = new Map([a, b].map(s => [s.id, s]))
  const route = diagramPaths([edge], nodes).get(edge.id)!
  const waypoints = [wireOffset(route, {x: 290, y: -45}), wireOffset(route, {x: 415, y: -45})]
  const next = {...edge, waypoints}
  const path = diagramPaths([next], nodes).get(edge.id)!
  board.update(edge.id, {waypoints, text: 'Ready', labelPercent: wireLabelPercent(next, path, {x: 320, y: -45})})
}
export const graph = board.graph()
board.destroy()
~~~

Clear the list with `waypoints: undefined` to resume the existing single-bend route. Pass an existing `edgeId` to `connectShapes` to reverse a wire. Its waypoint order and label percentage are mirrored in the same edit. The routing option applies to new wires only. Waypoints merge as a single list, independently of label text and style. Use matching main builds. Alpha.80 SDK packages do not contain this API. See [Release routes](examples/route-map.mjs).

### Diagram connection rules

On main, pass a synchronous `connectionRule` to Foldot to check the Connect tool, dragging either endpoint, and Reverse connector. The [release planner](https://github.com/foldot/foldot-sdk/blob/main/examples/workspace.tsx) allows dependencies between task cards and rejects cycles. Press L, click Beta rollout, then click User interviews to see the rule in action.

~~~tsx
import { Board, Foldot, connectShapes, createsCycle, shape, type ConnectionRule } from '@foldot/react'

const rule: ConnectionRule = proposal => {
  if (proposal.source.kind !== 'note' || proposal.target.kind !== 'note') return 'Connect two notes.'
  if (createsCycle(proposal)) return 'This dependency would create a cycle.'
}
const idea = shape('note', 0, 0, { text: 'Design' })
const test = shape('note', 250, 0, { text: 'Test' })
const board = new Board({ version: 1, title: 'Steps', shapes: [idea, test] })
export const result = connectShapes(board, idea.id, test.id, { rule })
export const editor = <Foldot board={board} connectionRule={rule} />
~~~

A rule gets copies of the source and target, the previous wire if changing one, and other wires on that page. Return a short explanation to reject the proposal or undefined to accept. Do not write to the board from the callback. A rejected proposal or throwing callback leaves the wire untouched. In a command, check `result.ok` and use `result.edge` or `result.reason`. Supply `edgeId` alongside `rule` to move or reverse an existing wire without losing its label.

These checks guide local diagram edits. They do not run on prototype links, raw board writes, paste, imports or remote merges. Two offline edits can form a cycle after merging. Recheck domain constraints before relying on the resulting graph. Extensions stay in the host. Accepted edges use ordinary wire records with from and to relations, so undo, syncing and older readers keep working.

### Custom drawing and quick actions

Set `draw: { label: 'Draw metric' }` on an extension to enable dragging an instance onto the canvas. The default tool uses the drag rectangle. Supply a pure `draw.resize(initial, start, end)` to return a custom shape patch in board units. The editor controls identity, placement and one-step history. Escape cancels an in-progress gesture. Ctrl+K or Cmd+K searches enabled commands, tools and extensions. See [the React host example](https://github.com/foldot/foldot-sdk/blob/main/examples/extension.tsx). Run `npm run build`, `npx playwright install chromium` and `npm run test:consumer` to test an isolated install of the compiled package.

## Host controls

Use an editorRef to control Foldot from outside the canvas. Read the current ref at the time of each action. It is null while the initial replica is loading and after unmount.

~~~tsx
import { useRef } from 'react'
import { Foldot, type EditorHandle } from '@foldot/react'
import '@foldot/react/styles.css'

export default function Canvas() {
  const editor = useRef<EditorHandle | null>(null)
  return <div style={{height: '80dvh'}}>
    <button onClick={() => editor.current?.focusSelection()}>Fit selection</button>
    <Foldot editorRef={editor} />
  </div>
}
~~~

The handle exposes the command context, viewport, setViewport, clientToBoard, boardToClient, setPage, reveal, focusSelection, runCommand, startDrawing and cancel. Pass onViewportChange for an external zoom display. Coordinates use CSS client pixels and board units. reveal selects an object across pages. It returns false for missing or hidden objects. Commands can opt into the object menu with contextMenu. See the [working example](https://github.com/foldot/foldot-sdk/blob/main/examples/extension.tsx). The compiled package is tested in isolated React 18.3 and 19 hosts.

Use `measureGaps(a, b)` with two axis-aligned board bounds (x, y, width and height). It returns horizontal and vertical segments with x, y, dx and dy in board units. For nested or rotated objects, pass projected shapes through canvasOverviewBounds first. The editor shows these distances while Alt or Option is held over a second object.

For embedded workspaces set `density="compact"` on Foldot to use a smaller desktop tool rail. The standard desktop rail is 48px wide with 40px creation buttons. On main, compact mode uses 32px desktop creation and navigation buttons. Touch and narrow-screen creation targets stay at 44px. On resize the editor refits the initial view or retains the world center of a manually positioned camera.

### Export extensions

For custom widgets, implement `picture(item)` on the widget specification or extension. Return up to 1,000 validated, standalone native shapes in local coordinates with unique IDs. The editor places them over the card background and applies the card rotation and opacity. Keep all artwork within the card bounds. Unsupported or invalid drawings fall back to the standard card. See [the task card](examples/workspace.tsx).

Pass an array of `PictureExport` objects to the editor's `exporters` prop. Each provides a label and an asynchronous run function receiving the visible scene in board coordinates, visible frames in reading order and a filename-safe title. `vector(scene, frame)` uses exact frame bounds. Omit the second argument for a padded full-scene image. Use `await raster(svg, w, h)` for a browser PNG blob. The SDK does not depend on a PDF implementation.

### Read-only viewer

Render `<BoardViewer data={document} />` for a zoomable scene with page navigation. For live previews use `watchBoard(endpoint, viewToken, receive, status)` and call the returned function on unmount. Use a view token issued by the server for access control. UI restrictions alone do not enforce permissions. Custom React embeds use their plain text fallback.

### Named prototype flows

On main, set a frame's optional `flowName` to a trimmed, single-line name of 1–80 UTF-16 code units. Only visible top-level frames start a flow. New note prototypes name the first frame automatically. To clear a start, update the frame with `{ flowName: undefined }`. The property travels through the same graph, undo history and collaboration path as other frame settings.

~~~tsx
import { Board, Player, shape, prototypeFlow, presentationDocument, projectScene } from '@foldot/react'

const start = shape('frame', 0, 0, { flowName: 'Check in' })
const pass = shape('frame', 380, 0, { text: 'Ticket' })
const open = shape('button', 20, 40, { parent: start.id, to: pass.id, text: 'Show ticket' })
const board = new Board({ version: 1, title: 'Boarding', shapes: [start, pass, open] })
export const route = prototypeFlow(board.get().shapes, start.id)
const cut = presentationDocument(board.get(), 'first', start.id, 'flow')
export const player = <Player scene={projectScene(cut.data.shapes)} initial={cut.initial}
  flowOnly={cut.flowOnly} variables={cut.data.variables} layerKeys={cut.layerKeys} onClose={() => {}} />
~~~

`prototypeFlow(shapes, start)` returns the reachable frames and the subset of screens used by keyboard navigation, or undefined for a missing, hidden or nested start. It follows prototype links, including links inside overlays. Diagram wires cannot expand the flow. `presentationDocument` defaults to the whole page for existing callers. Its fourth argument `'flow'` requires a visible starting frame on the requested page. The projection strips flow names and remaps identifiers. Pass the remapped initial ID and flowOnly flag to Player. For a live review, `<BoardViewer initialFlow={frameId} data={document} />` opens at a named starting frame. A starting point does not narrow review access.

Build [Night ferry](https://github.com/foldot/foldot-sdk/blob/main/examples/night-ferry.mjs) with `npm run build` and `node examples/night-ferry.mjs > night-ferry.foldot`. It includes two independent journeys and a gate overlay. Upgrade the editor and server together before sharing named flows.

### Prototype variables

Build main to use [Pulp juice bar](examples/pulp.mjs). Run `node examples/pulp.mjs > pulp.foldot` after `npm run build`. The two juices share one order screen. Flavor decides which counter opens. Count and temperature carry over when the viewer goes back.

~~~tsx
import { Board, Player, shape, projectScene } from '@foldot/react'
import '@foldot/react/styles.css'

const menu = shape('frame', 0, 0, { flowName: 'Order' })
const one = shape('frame', 420, 0, { text: 'Single' })
const many = shape('frame', 840, 0, { text: 'Group' })
const board = new Board({ version: 1, title: 'Order', shapes: [menu, one, many] })
const count = board.createVariable('Tickets', 1)
board.edit([
  shape('text', 20, 20, { parent: menu.id, text: 'Tickets · {{value}}', displayVariable: count }),
  shape('button', 20, 90, {
    parent: menu.id, text: 'Add ticket', assignment: { variable: count, op: 'add', value: 1 }
  }),
  shape('button', 20, 170, {
    parent: menu.id, text: 'Continue', to: many.id,
    condition: { variable: count, op: 'gt', value: 1, otherwise: one.id }
  })
])
const data = board.get()
export const preview = <Player scene={projectScene(data.shapes)} variables={data.variables}
  onValuesChange={values => console.log(values.get(count))} onClose={() => {}} />
~~~

Each player owns its choices. `onValuesChange` receives a separate map on mount and when the values change. Back keeps choices. Restart and switching flows restore defaults. Pass `cut.data.variables` for a presentation created by `presentationDocument`, since both variable and layer IDs are remapped.

- `createVariable(name, initial, id?)` returns the ID. `updateVariable(id, {name, initial})` preserves its type. `removeVariable(id)` clears dependent bindings and conditional links in one undo step.
- A click can set a typed value, add a number or toggle a Boolean. It then tests the result. Equality uses matching types. Numbers also accept `lt`, `lte`, `gt` and `gte`. The true path uses `to` and the false path uses `condition.otherwise`. Both must reference different frames on the same page. See [ordered actions](#ordered-actions-and-compound-conditions) for multiple writes and tests.
- Use `prototypeValues`, `prototypeAction` and `prototypeLabel` to implement a custom player. The caller applies all valid writes together to its own state. The board keeps only author definitions, bindings and actions. Names and values should never contain secrets. Update the server and clients together before sharing.

### Ordered actions and compound conditions

On main, generate [Side A records](examples/side-a.mjs) with `npm run build` and `node examples/side-a.mjs > side-a.foldot`. The two account buttons initialize a basket. One click adds a record and updates the subtotal. Shipping is free when the customer is a member and has at least two records.

~~~tsx
import {
  Board, Player, shape, orderedAssignment, branchCondition, projectScene
} from '@foldot/react'
import '@foldot/react/styles.css'

const bag = shape('frame', 0, 0, {flowName: 'Record club'})
const free = shape('frame', 400, 0, {text: 'Free shipping'})
const rate = shape('frame', 800, 0, {text: 'Standard rate'})
const board = new Board({version: 1, title: 'Side A', shapes: [bag, free, rate]})
const count = board.createVariable('Records', 1)
const total = board.createVariable('Subtotal', 24)
const club = board.createVariable('Membership', false, undefined, {on: 'Member', off: 'Guest'})
board.edit([shape('button', 20, 120, {
  parent: bag.id, text: 'Add and check', to: free.id,
  assignment: orderedAssignment([
    {variable: count, op: 'add', value: 1},
    {variable: total, op: 'add', value: 24}
  ]),
  condition: branchCondition([
    {variable: club, op: 'eq', value: true},
    {variable: count, op: 'gte', value: 2}
  ], rate.id, 'all')
})])
const data = board.get()
export const preview = <Player scene={projectScene(data.shapes)} variables={data.variables}
  inspectVariables onClose={() => {}} />
~~~

Each list accepts 1–16 steps. To omit a list, leave the corresponding shape property undefined. Use `assignmentSteps` and `conditionTests` to read existing operations, including single-step documents. Values are applied in order and comparisons see the final result. Use `'any'` to accept one or more matches. Each condition group is flat. Removing a variable clears the whole affected list and removes the navigation if its condition was cleared.

A custom player should check `prototypeAction(...).valid` before applying every item in `writes` together. An invalid action returns no writes or target. The original `write` property remains available for single writes. A successful click reports one coherent state to `onValuesChange`. Boolean labels are optional display text. Numeric and Boolean comparisons still use the typed values.

Enable `inspectVariables` in an author-facing Player to try values without changing saved defaults. It is off by default. Keep it off in reviews and standalone presentations.

### Prototype transitions

On main, an interaction may carry a transition for a pointer-triggered screen change, overlay or swap. Instant navigation uses the existing `to` relation alone. Return to it by setting `interaction` to undefined. Use `isOverlay` for overlay-specific fields. The `usesDestination` predicate also accepts the new navigate action.

~~~tsx
import { Board, shape, type PrototypeTransition } from '@foldot/react'

const one = shape('frame', 0, 0)
const two = shape('frame', 400, 0)
const transition: PrototypeTransition = { effect: 'move-left', duration: 250, easing: 'ease-out' }
const trigger = shape('button', 20, 20, {
  parent: one.id, to: two.id, interaction: { action: 'navigate', transition }
})
export const board = new Board({ version: 1, title: 'Steps', shapes: [one, two, trigger] })
~~~

Supported effects are `fade`, `zoom`, `move-left`, `move-right`, `move-up` and `move-down`. Duration is an integer from 50 to 2,000 ms. Easing accepts `ease-out`, `ease-in-out` or `linear`. Player respects reduced motion and skips animation on keyboard navigation. Navigation callbacks describe the active destination immediately. Animations never write to the board. Ordinary screen navigation also supports the smart effect below.

### Smart animate

Use `{ action: 'navigate', transition: { effect: 'smart', duration: 350, easing: 'ease-in-out' } }` with the usual `to` relation. The player matches unique, case-sensitive layer names by type and parent hierarchy. It interpolates position, scale, rotation, opacity and solid paints using the projected layout. Duplicate names, changed images, gradient layers, tables and embeds fall back to a fade. Overlay and swap actions reject the smart effect.

~~~tsx
import { Board, shape, linkedFrame, matchPrototypeLayers, presentationDocument } from '@foldot/react'

const screen = shape('frame', 0, 0)
const dial = shape('ellipse', 20, 40, { parent: screen.id, name: 'Dial' })
const toggle = shape('button', 20, 260, { parent: screen.id, text: 'Switch' })
const board = new Board({ version: 1, title: 'Modes', shapes: [screen, dial, toggle] })
const pair = linkedFrame(board.get(), toggle.id)
board.edit(pair.edits)
const match = matchPrototypeLayers(board.query(), pair.source, pair.target)
  .find(item => item.from.id === dial.id)!
board.update(match.to.id, { x: 138, fill: '#f18538' })
export const demo = presentationDocument(board.get(), 'first', screen.id, 'flow')
~~~

`linkedFrame` prepares a copy of the visible screen and a pair of reversible links. It requires an unlocked trigger without an existing action. Apply its edits once for a single undo step. A standalone presentation uses `layerKeys` keyed by remapped shape IDs to match layers without including their original names. Pass this map to Player along with the projected scene, initial and flowOnly. Full editable boards match on the name field directly. See the [Solstice generator](https://github.com/foldot/foldot-sdk/blob/main/examples/observatory.mjs).

### Standalone prototype playback

Render Player with a projected single-page scene, an optional initial frame ID, optional trusted components, onNavigate and onClose callbacks. For example, use `scene={projectScene(board.query({page: 'first'}))}`. Back follows navigation history. Previous and Next use frame reading order for the full page and follow reachable screens for a named flow. The player owns keyboard navigation while open. Use a positioned container sized to the available viewport.

Use the [print shop generator](examples/print-shop.mjs) for a six-frame example. Run `npm run build`, then `node examples/print-shop.mjs > print-shop.foldot`. Open the file in Foldot or pass the parsed graph to `new Board(graph)`.

The `to` relation stores the primary destination. A plain link navigates. To open a sheet from an object inside a frame, call `board.update(id, { to: sheetId, interaction: { action: 'overlay', position: 'bottom', dismissOutside: true } })`. Position defaults to center and also accepts top, right and left. Swap replaces the active overlay or opens one if none is active. Set `{ to: undefined, interaction: { action: 'close' } }` to dismiss one overlay. Use `'back'` to dismiss one or retrace a navigation. Removing a destination drops its associated overlay settings.

`Player` accepts `onOverlayChange(stack)` with the displayed overlay frames in order, including an empty stack on mount. Playback state belongs to the viewer. It never writes to the board. Frames already in the displayed stack cannot recursively reopen themselves. The player limits the stack to twelve overlays. Upgrade all room clients and the server together for these actions.

For a scrollable screen, use `shape('frame', 0, 0, { width: 400, height: 1210, viewportHeight: 605 })`. An optional `viewportWidth` enables horizontal scrolling. `playbackSize(frame)` clamps both dimensions to the frame bounds. The active top-level frame defines the viewport. Its child layers can set `fixedOnScroll: true`, including nested groups of content inside a frame. Use a regular `to` link to a layer in the same screen to jump to it. Only the viewer tracks the scroll position, independently for each visit. Artwork geometry stays in document units.

Run `npm run build` then `node examples/weekend-guide.mjs > weekend-guide.foldot` to build [Northline](examples/weekend-guide.mjs). The example uses a fixed navigation frame, section anchors and independent detail overlays.

## Document contract

The SDK owns [foldot.board/1](https://github.com/foldot/foldot-sdk/blob/main/src/contract.ts). board.graph() exports entities and directed relations. new Board(graph) imports them. parseBoard accepts legacy version 1 documents too. The in-memory shape view from board.get() is compatible with previous editors. The collaboration binary includes history and should only be exchanged with trusted peers. JSON and standalone HTML contain the current graph without sync history.

Each board owns pages, shapes, groups and style identifiers. Stable IDs are namespaced by resource. Each shape has one page and at most one relation of each other kind (parent, from, to, replyTo, style, group, instanceOf). Frame parents and links must exist within the same page. Instances refer to a non-instance master of the same kind. Assets stay inline. Server and client use the same contract implementation. No additional service is required.

## Layout and visual editing

For a content-sized toolbar with a flexible middle item, create a fixed-width frame with automatic height.

~~~tsx
import { shape, projectScene } from '@foldot/react';

const frame = shape('frame', 0, 0, {
  layout: 'horizontal', sizingY: 'hug', width: 480, gap: 8,
  insets: { top: 8, right: 16, bottom: 8, left: 16 },
});
const children = [
  shape('text', 0, 0, { parent: frame.id, width: 96, text: 'Board', z: 1 }),
  shape('rect', 0, 0, { parent: frame.id, sizingX: 'fill', height: 42, z: 2 }),
  shape('button', 0, 0, { parent: frame.id, width: 88, text: 'Share', z: 3 }),
];
export const toolbar = projectScene([frame, ...children]);
~~~

Use `sizingX` and `sizingY` for each axis. An explicit `'fixed'` opts out of cross-axis stretch. An omitted policy retains prior behavior. A frame with `'hug'` measures visible children and resolves nested frame sizes before placement. Along a hugging main axis, `'fill'` children contribute their stored sizes. A filling grid wraps at the assigned width and may use `rowGap` for spacing between lines. A grid hugging its width stays on one line. `frameInsets(frame)` resolves per-edge padding or the uniform default. Persist the original shapes and use projected geometry for display, hit testing and export.

### Nested frames

Parent relations support up to 32 ancestors. ancestors returns parents nearest first. descendants includes the requested roots. projectScene composes nested positions and auto layouts into world geometry. unframe(board, id) removes a container and retains its children. If its parent uses auto layout the surviving children participate in that layout. Frames use axis-aligned geometry. Hidden ancestors suppress their entire subtree.

### Responsive frame layout

Set a frame's layout to horizontal, vertical or grid. distribute accepts start, center, end and between. crossAlign accepts start, center, end and stretch. Lines, pen paths and images keep their intrinsic proportions. Hidden children are excluded. Use `frameLayout(frame, children)` for its placed map and content bounds. `reorderFrame(frame, shapes, id, point)` returns edits for a drag to a new slot. Apply with board.edit in one step.

### Pages and selection transforms

Use `duplicatePage(board, pageId)`, `movePage(board, pageId, position)` and `deletePage(board, pageId)` for undoable page operations. Positions start at zero. Copying a page remaps its internal references. External masters retain their original IDs. The last page cannot be deleted.

`transformSelection(items, origin, scale, radians)` returns transformed unlocked siblings. Pass the result to board.edit once per gesture. The editor exposes these handles for non-frame siblings in free layouts.

Use `selectionSpacing(items, 'horizontal')` or `selectionSpacing(items, 'vertical')` with unlocked siblings in a free layout. The result contains the common gap (undefined for mixed gaps) and an edits function. Apply `board.edit(result.edits(24))` for an exact gap or `board.edit(gridSelection(items, 3, 24))` to pack three columns. Both use rotated bounds. A locked or mixed-parent selection returns no spacing result and an empty grid edit list.

### Board-local component library

Set library to true on an original object to list it in the component library. `componentLibrary(board)` returns visible sources and `instantiate(master, x, y, pageId)` returns an instance centered at a world position. Insert it with board.edit. Placement and prototype links remain local to the instance. Text, formatting, compatible appearance and widget props follow the master until overridden. Reset overrides by setting overrides to an empty array. Remove instanceOf and overrides together to detach. Frames, wires and comments are excluded.

Use `const group = publishGroup(board, ids)` with two or more unlocked originals in the same free layout. Each original receives the same group ID and becomes a library item. Pass `instantiateGroup(board, group, x, y, pageId)` to board.edit to insert them in one undo step. Each member has its own instanceOf relation. Internal wires and relative positions are copied once, without linking subsequent layout edits or external links. Frames, comments, topics, stacks, tables and instances cannot be group sources. Use a complete group when selecting existing grouped shapes.

Call `swapInstance(board, instanceId, masterId)` to switch to a visible library component of the same kind. Embedded widgets must use the same renderer. Local overrides and geometry stay with the instance, and instance color edits leave shared palette definitions unchanged. Upgrade all editors and the service together for field-level instance overrides.

### Resize constraints

Set a free-layout child’s horizontal and vertical fields to start, center, end, stretch or scale. Use constrainChild for a single geometry calculation or constrainedEdits for a preview. Board.edit applies frame resize constraints in one undo step. Explicit edits and locked children take precedence. Nested free-layout frames propagate their resized geometry.

### Selection colors

Run `npm run build` then `node examples/seed-swap.mjs > seed-swap.foldot` to generate the [Seed swap posters](examples/seed-swap.mjs) using the same API as the editor.

On main, use `selectionColors` to populate a host palette and `recolorSelection` to apply replacements together. Both read the board's resolved colors, including nested frames and color modes.

~~~tsx
import { Board, selectionColors, recolorSelection, shape } from '@foldot/react'

const frame = shape('frame', 0, 0)
const card = shape('rect', 16, 16, {parent: frame.id, fill: '#112233'})
const title = shape('text', 28, 32, {parent: frame.id, ink: '#ffeebb', text: 'Morning'})
const board = new Board({version: 1, title: 'Theme', shapes: [frame, card, title]})
const ids = [frame.id]
const palette = selectionColors(board.get(), ids)
const paper = palette.colors.find(c => c.color === '#ffffff')
if (paper?.styleTargets.length) board.saveColor('Paper', paper.color, paper.styleTargets)
export const edited = recolorSelection(board, ids, {
  '#112233': '#ffeebb',
  '#ffeebb': '#112233'
})
board.undo() // Restores both paints and leaves the earlier Paper style in place.
~~~

- Each entry has a lowercase hex color, unique `layerIds`, a count of linked paints and instances, and `styleTargets` for unbound base fills and standalone text colors that can take a named style.
- All replacements use the original values, so swapping two colors works in one undo step. Accept three or six hex digits with an optional #. Invalid colors and duplicate normalized keys throw before writing. The return value contains only changed layer IDs.
- The operation detaches changed named paints and creates instance overrides. Locked and hidden layers, collapsed topic descendants, images, tables, comments, connectors and widget internals are excluded. Originals with live instances are counted in `protectedOriginals` and skipped to keep other instances intact. Edit a shared original or its palette directly for a global update.

### Named color styles

Call `board.saveColor(name, fill, targetIds)` to create a named color, optionally linking existing shapes. The returned ID can be assigned as shape.style. Use the fourth argument to update an existing definition. Use board.removeColor to detach all links and retain the displayed colors. Style definitions appear once in the graph, with style relations from the linked shapes. Text objects use the ink field. Compatible shapes use fill.

### Appearance

Use a gradient with type linear or radial, angle in CSS degrees and color for the second stop. Shape fill is the first stop. paintCSS and gradientGeometry expose the corresponding CSS and vector geometry. applyAppearance copies compatible appearance fields without replacing object identity, text, coordinates, size of the box or links.

### Geometry

Use triangle, polygon, star, chevron or callout as the kind argument of shape. Polygon sides and star points range from 3 to 32. Star innerRadius is a fraction from 0.05 to 0.95. stroke, weight and dash control outline appearance. The editor and SVG exporter use the same polygonPoints and strokeDash helpers.

Layer names are optional metadata separate from shape text. `alignSelection(items, mode)` returns alignment or distribution edits computed from rotated bounds. Apply with board.edit. Use left, center, right, top, middle or bottom for alignment, horizontal or vertical for equal gaps.

### Boolean geometry

combineShapes accepts sibling geometry and union, difference, intersection or xor. The first shape supplies the base for difference. The operation returns an independent compound path, or undefined for an empty result. combineSelection applies it atomically to an unlocked selection with no label text or dependent links. Curves are approximated with polygons. Normalized closed contours retain holes during resizing and export. Dependency licenses are included in NOTICE.

### Edit lines and paths

Select an arrow or line and drag either endpoint. Double-click a pen stroke to edit points. Drag a small midpoint to insert a new vertex or Alt-click a vertex to remove it. Escape exits. Long strokes display a sample of up to 501 handles to bound DOM work. All points are available through the SDK.

```ts
import { moveVertex, splitSegment, removeVertex, reconnect } from '@foldot/react'
board.edit([moveVertex(stroke, 1, { x: 24, y: -8 })])
const updates = reconnect(board.get().shapes, sourceId, 'end', destinationId)
if (updates.length) board.edit(updates)
```

Vertex indices start at zero. Movement uses board units and accounts for rotation. Split and remove return fresh path shapes. Drag a purple handle on a selected linked object to reassign the source or destination. Reassigning a source requires a free outgoing link. Invalid reconnections return an empty array. Use `reconnect(board.get().shapes, sourceId, 'otherwise', frameId)` for the dashed alternative on a conditional action. Dropping on a child selects its top-level frame. Commit a nonempty result in one `board.edit` call. Both paths are included by `vector` when both targets are visible.

### Vector paths

Use `createPath([[0, 100], [100, 0, -40, 0, 40, 0], [200, 100]], true)` for a closed contour. Each point is [x, y] for a corner or [x, y, incomingX, incomingY, outgoingX, outgoingY] for a cubic node. Control vectors are offsets from the anchor. Path fill is the optional interior color. Use moveControl, splitSegment, toggleSmooth and removeVertex to edit the shape, and pathData for the SVG path string. Splitting uses de Casteljau subdivision. A closed path needs at least three anchors.

### Ink

inkStroke(samples, width, color) takes board positions and pressure values from zero to one. It returns an editable closed vector using the existing path format. Very long live previews use a subset of points. The committed contour uses the retained full stroke. The pressure tool accepts up to 24,980 samples per stroke.

### Crop an image

Double-click an unlocked photo or select **Crop image**. Zoom and drag within the original frame. Arrow keys reposition the focused preview. Escape cancels. Reset and Apply restore the original.

```ts
import { cropImage } from '@foldot/react'
board.edit([cropImage(photo, { x: 0.25, y: 0.25, zoom: 2 })])
// Pass the current shape without a crop to reset.
```

Coordinates are fractions of the fitted image frame from its top left. Zoom ranges from 1 to 10 and each offset from 0 to 1 − 1/zoom. Cropping preserves the frame and original data. Editable boards, shared copies, HTML and SVG retain hidden pixels. Use a flattened PNG when sharing only the visible region.

### Aspect crops

`refocus(photo, sourceAspect, frameRatio, zoom, center)` accepts normalized source coordinates for the focal point. resizeCrop changes the frame around its center while preserving area. imageWindow returns the fitted size and offsets for rendering. Legacy crops without aspect keep their original cover behavior. Editable documents and SVG retain full source pixels.

### Import simple vector artwork

Use `parsePathData(d, transform)` for a single SVG contour or `importSVG(text, { x, y })` in a browser for primitive shapes, solid paints, groups and paths. Both return native geometry. The second API returns an array centered on the given point. Stroke-only compound paths split into editable paths. The parser uses svgpath (MIT) for command normalization. The imported DOM is never inserted into the document. Unsupported effects, filled compound paths, text nodes, external references and embedded images are outside this subset. Use .foldot for lossless interchange.

### Custom file importers

On main, register a trusted reader by lowercase extension without the dot. It receives a browser File and returns a DocumentData or a `foldot.board/1` graph, directly or through a Promise. The host can offer a file picker, and the same reader handles a drop on the canvas.

~~~tsx
import { useRef } from 'react'
import { Foldot, shape, FileImportError, type EditorHandle, type FileImporter } from '@foldot/react'
import '@foldot/react/styles.css'

const readNotes: FileImporter = async file => {
  const lines = (await file.text()).split(/\r?\n/).filter(line => line.trim())
  if (!lines.length || lines.length > 40) throw new FileImportError('Choose 1 to 40 notes.')
  return {
    version: 1, title: 'Imported notes',
    shapes: lines.map((text, i) => shape('note', i % 5 * 220, Math.floor(i / 5) * 220, {text}))
  }
}

export function Workshop() {
  const ref = useRef<EditorHandle | null>(null)
  return <>
    <input type="file" accept=".notes" onChange={event => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (file) void ref.current?.insertFile(file)
    }} />
    <div style={{height: '80vh'}}><Foldot editorRef={ref} importers={{notes: readNotes}} /></div>
  </>
}
~~~

Try dropping a file named ideas.notes with one line per note. The editor checks the graph, remaps IDs, offers the page picker for multiple pages and inserts the chosen page in one undo step. Only visible artwork is inserted. A page switch during reading cancels insertion. The native .foldot format stays reserved. Files over 32 MiB are rejected before invoking a reader. Set `maxImportSnapshotBytes` for the resulting shared document limit. Readers must bound their own expansion and validate their input. Throw `FileImportError` only with guidance suitable for display. Other errors show a generic message.

Use `readBoardFile(file, importers)` to read separately without editing. The [widget host](examples/extension.tsx) accepts a .metric file containing JSON such as `{"label":"Backlog","count":18}`. The [Canvas CSV and TSV reader](https://github.com/foldot/foldot/blob/main/src/spreadsheet.ts) returns editable tables.

### Clipboard and batch imports

Use `pageFragment(data, pageId, ids)` on a projected document to build an editable selection. Omit ids for the whole page. Hidden layers, comments, outside links and shared style bindings are excluded. Embedded image data and custom widget properties remain in the result. Serialize `toGraph(fragment)` to save the same .foldot format the editor exports.

Use `editorRef.current?.insertDocument(data)` or `await editorRef.current?.insertFile(file)` to offer a page picker for multi-page boards and insert onto the active page. An optional second argument sets the drop point in board coordinates. File reads accept up to 32 MiB. The file promise resolves after reading and opening any required picker. Observe document changes for the actual insertion.

Use copyFragment(shapes, ids) to build a portable document with remapped internal relationships. pasteFragment(document, center) returns new objects ready to insert. Child objects copied without their frame retain projected coordinates. External references and discussions are omitted.

In a browser, importImages(files, center) decodes a batch and returns arranged shapes. The editor accepts up to 50 files and 12 MB per batch, subject to per-file limits. maxImportSnapshotBytes enables a speculative snapshot check before importing files, SVG or structured clipboard items. Concurrent updates can still change the final server size.

## Text, tables and diagrams

### Inline formatting

`board.format(shapeId, start, end, 'italic', true)` applies a mark to the half-open UTF-16 range. Set the final argument to false to remove it. Supported formats are bold, italic, underline and strike. The board stores formatting on Loro text. Graph projections expose normalized marks, and `textRuns(text, marks)` produces styled spans for custom renderers. Use compatible editor and server versions starting at alpha.12. Existing plain strings remain supported.

### Search

Use `searchBoard(board.get().shapes, query, {page, matchCase})` to list matching visible text fields and table cells. Omit page to search all pages. `replaceBoardText(board, query, replacement, options)` treats both inputs literally, skips locked objects and linked components and returns the number of changed objects. Undo once for the full operation.

On this development branch, `reviewTextReplacements` counts individual occurrences. Select just the IDs you want to change.

~~~tsx
import { reviewTextReplacements, type Board } from '@foldot/react'

export function reviewCopy(board: Board, ids: string[]) {
  const review = reviewTextReplacements(board, 'proof', {
    ids, wholeWord: true, connectors: true,
  })
  return {
    total: review.count,
    editable: review.editable,
    firstPage: review.page(0, 60),
    replace: (checked: string[]) => review.apply('sample', checked),
  }
}
~~~

The offsets are UTF-16 ranges. Each ID belongs to this review. Omit the ID list to replace all editable occurrences. An empty list leaves the board alone. The return value counts changed objects. The third argument to `apply` can be a host connection rule. Stale reviews, unavailable choices, ambiguous parallel labels or a rejected connector abort the entire batch. Rebuild the review after a board edit.

`ids` limits the scope to selected layers and descendants. When `connectors` is enabled, it also includes internal and explicitly selected connectors. The editor enables this option. Existing SDK calls omit captions by default. `wholeWord` treats Unicode letters, numbers, combining marks and underscores as word characters. Matching uses literal text without language-specific segmentation. Replacement text inherits the first matched character’s inline formatting.

### Tables

Double-click a cell to edit. Tab and Shift+Tab move between cells, Enter moves down, Shift+Enter adds a line and Escape discards the active draft. Paste a spreadsheet range into a cell to expand the table. With the table selected, Enter edits the whole TSV grid. The selection toolbar offers row and column additions and CSV download.

Use `setTableCell(table, row, column, value)` for literal text, or `pasteBoardTableRange` for tabular data. Commit the returned table with `board.edit`. Indices start at zero. New tables store separate cell values in Loro. Legacy snapshots keep their atomic table field. Avoid concurrent structural changes, whole-grid replacements or mixed editor versions.

### Table views

Use `tableRows(table, { query, column, sort: { column: 0, descending: false } })` to get source indices for a filtered, naturally sorted view. Omit column for global search. Filtering and sorting are local. Apply `growTable`, `deleteBoardTableRows` or `deleteTableColumn` to the original table. Structural edits are shared and undoable. Use `pasteTableView(table, view, row, column, text)` to paste tab-separated cells in display order. Supply zero-based source indices for the starting cell. Sorted or filtered views reject out-of-range pastes. A plain view can expand up to 1,000 rows and 100 columns. The returned table can be applied as a single edit.

### Branching diagrams

Use `board.edit([wire(source, target, 'elbow')])` for a diagram edge. The default curve uses cubic Bézier segments and an open, round-joined tip aligned with the final tangent. Straight and elbow routes remain selectable. Multiple edges may share a source. Each wire is an independent entity with from and to relations, label text and routing. Deleting an endpoint removes its incident wires. Use shape.to and an optional condition for prototype navigation. Upgrade the editor and service together to alpha.13 or newer before using branches.

### Mind maps

Create a root with topic(x, y, label) and attach a child by passing its parent topic as the fourth argument. layoutTopics(items, id) computes a rightward tree rooted at the selected topic's ancestor. branchOf edges must remain on one page and cannot form cycles. A branch can have up to 64 ancestors. Use foldedTopics to exclude collapsed descendants from a visual projection.

## Collaboration

Use Board.replica() for the first connection to an existing room. The editor waits for the server snapshot before accepting edits. A device with cached binary state can start offline from that state. Anyone who knows a room edit key has edit access.

### Live guest cursors

Create one stable `new Presence()` per editor and pass it both to `connect(board, endpoint, room, status, { presence })` and the Foldot component's `presence` prop. Use server alpha.7 or newer. Omit it to opt out. Coordinates are transient. On server alpha.50 or newer, supply an optional session nickname with `new Presence('Sam')` or `presence.setName('Sam')`. Use an empty string to return to Guest. Nicknames are unverified and never written to the board. Use `presence.sharePointer(false)` to stop broadcasting pointer movements while continuing to receive updates. Sharing a viewport remains independent. Disconnect by calling the cleanup function returned by connect.

### Follow a collaborator

Editors using Presence can opt into viewport sharing. The Follow a view menu enables broadcasting and following. Presence.shareView accepts a page and a visible world rectangle. Call it with no argument to stop. Manual panning and zooming release the follower. Viewport state does not enter history.

### Discussions

Use `const root = comment(x, y, text, pageId)` and `board.edit([root])`. Add an independent reply with `board.edit([comment(0, 0, text, root.page, root)])`. Replies inherit their root location and page. Set `board.update(root.id, { resolved: true })` to resolve. Deleting a thread root removes its replies. Discussion records are page-local comment entities linked by replyTo. Editable files include them. Vector and raster exports omit them.

To attach feedback, compute a point on the target in page coordinates. The following example pins the center of a visible object. The `anchor` relation stores the target ID and `pin` stores local fractions from 0 to 1. Page coordinates remain as a fallback for offline conflicts.

~~~tsx
import { Board, projectScene, comment, commentLocation } from '@foldot/react';

export function review(board: Board, page: string, id: string) {
  const target = projectScene(board.query({ page })).find(item => item.id === id);
  if (!target || target.kind === 'wire' || target.kind === 'comment') return;
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  board.edit([{ ...comment(x, y, 'Please review', page), ...commentLocation({ x, y }, target) }]);
  return board.query({ anchor: id });
}
~~~

Use `projectScene` for displayed coordinates or `pinLocation(thread, projectedById)` for one thread. To detach, call `board.update(thread.id, commentLocation(point))` with its current page point. Only a root comment can have an anchor. Query replies with `board.query({ replyTo: thread.id })`.

### Shared room checkpoints

Use `compareGraphs(saved, current)` on two board graphs. It returns sorted entity IDs under added, changed and removed. A relationship change counts against its source entity. Entity order and property key order do not count as changes. Compare snapshots of the same board because IDs are local to a document.

`sharedVersions('/versions', room)` returns list(), save(name) and read(id) methods. Save captures the most recent committed server graph. Wait for Live before saving. The read method returns DocumentData suitable for a new Board. Keep the edit key private.

### Workshop timer

The built-in timer runs locally. For collaborative timing pass the same `new WorkshopTimer(true)` to the workshop prop and as timer in the room options object. Use command with an integer number of seconds to start, or pause, resume, extend and stop. Timer state stays out of the board and its history.

### Workshop voting

Create a Voting object with an optional stable per-tab UUID. Pass it to the votes prop and to `connect(board, endpoint, room, onStatus, { presence, timer, votes })`. The options object replaces positional presence and timer arguments for new integrations. Existing positional calls remain supported. Each round snapshots the visible note labels from the current page. Only explicitly inserted results tables are added to the document.

### Concurrent deletion

A projection omits newly created wires and replies when the target has a deletion record. Undo can bring them back from the collaboration checkpoint. Newly added items on a concurrently deleted page appear on a recovered page. References to unknown IDs remain invalid. Run `node bench/convergence.mjs 200 7919` after building for a three-replica test with mixed updates, page operations and undo. Each round yields to the event loop so the runtime can release temporary objects.

## Performance

### Overview performance

Zoom ranges from 1% to 3000%. The viewport includes rotated bounds when culling or snapping. Large pages of plain, unrotated notes can use a simplified overview below 12% when the text is very small. Selection and editing use full elements. Document state, presentation and exports are unchanged.

### Measuring edits

Run `npm run build` then `node bench/edit.mjs 2000` for a local data-layer benchmark. Append `style` to link the notes to a shared color, or `component` to make every fourth note an instance. It measures movement, batches and undo and compares the result with a fresh checkpoint. Browser layout, network and persistence are excluded. Unchanged rows may retain identity between commits. Never mutate the result of board.get().

### Checking merge memory

After building, run `node --expose-gc bench/merge.mjs 4000`. The benchmark streams edits between two boards, compares their graphs every 250 changes, and reports resident, external and JavaScript heap memory. Run the same workload in a fresh process for each version. Memory includes retained operation history. External memory includes the WebAssembly heap and may stay allocated after its contents are released.

## Limits

A frame may contain frames and ordinary objects, with a maximum of 32 ancestors. Inline text supports four formatting marks. New tables merge individual cells. Concurrent structural table changes can conflict. PNG and SVG are static approximations. Custom React code is never serialized. Large image-heavy boards increase snapshot size. No performance guarantee is implied.

## License and attribution

MIT. Adapted viewport, arrangement, table, reading order, graph layout and personal history code retains the original MIT notice in [NOTICE](NOTICE). The editor and public document format are independent implementations. See the [app](https://github.com/foldot/foldot) for a complete integration.

### Typography

Use `board.update(id, { lineHeight: 1.6, letterSpacing: -0.025 })` for 160% line height and −2.5% tracking. The graph stores a font-size multiplier (0.5–5) and em units (−0.2–2). Omit both to keep the defaults by shape type. Use matching editor and server builds for rooms with these fields.

On this development branch, `similarLayers` returns IDs for a local selection. Open **Select similar** in the editor with **Ctrl/⌘ + Alt/Option + A**. A host can use the same query without opening the dialog.

~~~tsx
import { similarAttributes, similarLayers, type Board } from '@foldot/react'

export function matchingButtons(board: Board, id: string) {
  const { shapes } = board.get()
  const reference = shapes.find(layer => layer.id === id)
  if (!reference || !similarAttributes(reference).includes('fill')) return []
  return similarLayers(shapes, id, ['type', 'fill', 'size'], 'frame')
}
~~~

Use the full document snapshot. The default scope is `page`. Use `frame` for descendants of the enclosing frame, including nested layers, or `siblings` for the same direct parent. Results include the reference. A missing frame in frame scope, inaccessible reference, unsupported criterion or empty filter returns an empty list. Recompute after a document change. The query leaves history and the saved graph untouched.

All requested properties must match. Use `similarAttributes` to discover available filters. Size uses layout dimensions before rotation. Stroke compares the drawn stroke color. Text compares exact content, while name uses an explicit layer name. Locked, hidden, zero-opacity and folded layers are excluded along with comments and connectors.

Use `matchesAttribute(source, candidate, 'fill')` with a projected scene to build custom selection tools. Other modes are `'type'`, `'text style'` and `'component'`. The predicate compares two shapes only. Filter for page, visibility and edit permissions in the host. Text style compares base typography and ink, independent of inline marks. Component matching includes the source and direct instances.

For workshop layouts, call `clusterNotes(selection, 'tag')` or `clusterNotes(selection, 'color')`. Pass ungrouped, editable sticky notes from one free-layout parent. The result contains only changed shapes. Apply a nonempty result with one `board.edit(changes)` call for a single undo step. The host controls permissions and viewport.

### Subscribe to a projection

Every board commit offers a new document snapshot. Use a selector when a host panel only needs one value, or subscribe outside React and dispose when the host closes.

~~~tsx
import { type Board, useBoardSelector, subscribeSelector } from '@foldot/react';

export function DiscussionCount({board}: {board: Board}) {
  const count = useBoardSelector(board, doc =>
    doc.shapes.filter(s => s.kind === 'comment' && !s.replyTo && !s.resolved).length
  );
  return <output>{count} open discussions</output>;
}

export function followTitle(board: Board, display: (value: string) => void) {
  display(board.get().title);
  return subscribeSelector(board, doc => doc.title, next => display(next));
}
~~~

Selectors run against the committed document including sync, undo and redo. Keep them pure. The default comparison is `Object.is`. Provide a final equality callback for derived lists, e.g. `(a, b) => a.length === b.length && a.every((s, i) => s === b[i])`. Returning true retains the previous value and skips the notification. `subscribeSelector` reports changes after registration, passes the next and previous values, and returns an unsubscribe function.

### Named typography

Use a text style to share base typography without linking the wording, alignment, ink, or inline marks. A text layer, sticky note, rectangle, ellipse or button can be a target. An instance follows its master and may have local overrides.

~~~tsx
import { Board, shape } from '@foldot/react';

const title = shape('text', 0, 0, { text: 'Route', size: 28, font: 'Georgia' });
const caption = shape('text', 0, 60, { text: 'Overview' });
const board = new Board({ version: 1, title: 'Guide', shapes: [title, caption] });
const style = board.saveTextStyle('Heading', title);
board.applyTextStyle(style, [caption.id]);
board.update(title.id, { lineHeight: 1.5, letterSpacing: 0.02 });
board.renameTextStyle(style, 'Section title');
board.applyTextStyle(undefined, [caption.id]);
board.removeTextStyle(style);
~~~

The graph has one textStyle entity per definition, plus a textStyle relation per linked object. Use `board.query({ textStyle: id })` to list linked objects across pages. Edits to size, font, bold, tracking and line height update the linked definition. Independent fields can merge from offline editors. Detaching or removing a definition preserves the current values. Portable fragments and read-only reviews keep the resolved presentation and omit the shared link. Upgrade clients and server together.

### Point selection and focus mode

Use `editorRef.current?.layerIdsAtPoint({ x: event.clientX, y: event.clientY })` for a front-to-back list of visible shape IDs under a pointer in this editor. The hit test includes native DOM shapes and batched sticky notes. Hidden layers, comment pins and wires are excluded. Locked layers are returned for inspection. Hosts should respect locks when offering edits. Call `select([id])` for an individual member.

Read `editorRef.current?.interfaceVisible` and call `setInterfaceVisible(false)` to hide the standard toolbars and renderToolbar content while keeping the canvas editable. The editor provides a restore button. The setting is local to the mounted editor and does not enter graph data or history.

### Component variants

Group existing originals with `createVariantSet`. A set has one shape type, one to six property names and a value for each property on each original. Instances retain their own placement, dimensions, links and field overrides when switching.

~~~tsx
import { Board, shape, createVariantSet, availableVariants, instantiate, switchVariant } from '@foldot/react';

const off = shape('button', 0, 0, { text: 'Start', fill: '#236e61' });
const on = shape('button', 200, 0, { text: 'Playing', fill: '#184187' });
const board = new Board({version: 1, title: 'Player', shapes: [off, on]});
const setId = createVariantSet(board, 'Transport', ['State'], [
  { id: off.id, values: ['Idle'] },
  { id: on.id, values: ['Active'] },
]);
const instance = instantiate(availableVariants(board, setId)[0], 95, 160);
board.edit([instance]);
board.update(instance.id, {text:'Listen'});
switchVariant(board, [instance.id], { State: 'Active' });
~~~

Use `duplicateVariant(board, masterId)` to add an independent original, then `setVariantValues(board, setId, [{id, values}])` to assign a combination. The same call can attach compatible ungrouped originals. Values are ordered like the property names in `axes`. A batch can exchange combinations. An invalid, ambiguous, missing or hidden destination rejects the whole switch before writing. A partial property patch keeps each instance's remaining properties. Locked instances and locked ancestors cannot be edited by these commands.

Use `renameVariantSet(board, setId, name, axes)` to rename the set and its existing properties. `removeVariant(board, id)` and `dissolveVariantSet(board, setId)` preserve ordinary source links. In foldot.board/1, the **variantSet** relation joins each master to its definition. Instance selection is determined by the existing **instanceOf** relation. Read-only projections omit set metadata. A complete set travels through page insertion with new IDs. Partial fragments carry only the selected artwork and its internal links.

Run `npm run build` then `node examples/ceramics.mjs > ceramics.foldot` for the [Little Kiln example](examples/ceramics.mjs). Open it in the web editor to try two properties and three local label overrides. Update room clients and server together.

**Concurrent variant changes.** `board.switchVariant(ids, { State: 'Chosen' })` and the exported `switchVariant` helper update only changed property slots in collaboration history. If a second editor switches Glaze on the same instance while offline, both changes can survive. Each author can undo their own change. Simultaneous changes to the same property resolve using the shared document's ordering. A direct source swap replaces the whole choice.

The graph and editable exports still contain a single resolved `instanceOf` edge. When a combined choice is absent or ambiguous, the original source is displayed. `hasVariantConflict(instance)` is true on the live board. Show a prompt to choose a valid combination, or call `board.switchVariant([id], {})` to accept the displayed source if unique. Resolve conflicts before exporting, as portable files contain only the displayed result. Update server and clients together before editing a shared room with these changes.

### Frame color modes

Use a named color in multiple frames, then change its value per mode. Pick the nearest frame's explicit mode. A nested frame with no assignment inherits the enclosing one. A missing value uses the base color. Fill and text ink resolve on the shared graph projection. A locally overridden component color takes precedence.

~~~tsx
import { Board, shape } from '@foldot/react';
const page = shape('frame', 0, 0);
const label = shape('text', 20, 20, { parent: page.id, text: 'Open' });
const board = new Board({version: 1, title: 'Modes', shapes: [page, label]});
const ink = board.saveColor('Heading', '#153245', [label.id]);
const night = board.createColorMode('Midnight', [page.id]);
board.setModeColor(night, ink, '#fff8d2');
export const displayed = board.query({kind: 'text'})[0].ink;
~~~

Use `createColorMode(name, frameIds, copyFromId)` to duplicate values under a fresh ID. Use `applyColorMode(modeId, frameIds)` to assign a mode or pass undefined to inherit. Reset a single color with `setModeColor(modeId, colorId, undefined)`. Rename with `renameColorMode`, remove with `removeColorMode`, and query directly assigned frames with `board.query({colorMode: modeId})`. A board can hold up to 100 modes. Run `node examples/observatory.mjs > observatory.foldot` after building to generate the [Solstice example](examples/observatory.mjs).

This feature is on main. Use matching main commits of the editor and server. Older packages cannot read documents that contain the new mode entities.

### Use a frame design

On main, call `screenDesign(items, frameId)` to suggest a title and an action from a visible top-level frame. Pass the original board shapes, including all pages. The suggestion prefers previously bound layers and otherwise picks the largest text and first button. Override the suggested IDs to choose other direct children. Optional `index` and `accent` bind a second text layer and a rectangle.

~~~tsx
import { Board, shape, screenDesign, prototypeFromNotes, reviewPrototype } from '@foldot/react'

const a = shape('note', 0, 0, { text: 'Choose a hike' })
const b = shape('note', 240, 0, { text: 'Check the date' })
const c = shape('note', 480, 0, { text: 'Book a place' })
const frame = shape('frame', 900, 0, { width: 360, height: 480 })
const title = shape('text', 24, 80, { parent: frame.id, width: 312, size: 32 })
const button = shape('button', 24, 390, { parent: frame.id, width: 312, height: 48 })
const board = new Board({ version: 1, title: 'Hikes', shapes: [a, b, c, frame, title, button] })
const items = board.get().shapes
const design = screenDesign(items, frame.id)
if (!design) throw Error('Add text and a button inside a visible frame')
const screens = prototypeFromNotes([a, b], items, design)
board.edit(screens)
const plan = reviewPrototype(board, screens[0].id, [c.id], design)
export const additions = plan.additions
if (plan.count) plan.apply()
export const graph = board.graph()
board.destroy()
~~~

The fourth argument of `reviewPrototype` affects only new screens. `additions` is an independent preview of the new frames and layers. Rebuild a stale plan before applying. By default, each screen gets a snapshot of the visible artwork with independent IDs. Layout positions are resolved, links follow the notes and secondary buttons, widgets, source interactions and component bindings are omitted. Branching needs room above the button. Invalid bindings or a blocked stack throw before editing.

[Generate Ridge Club](examples/ridge-club.mjs) · [Try it in Canvas](https://github.com/foldot/foldot/blob/main/docs/guide.md#use-a-frame-design)

### Link screen appearance

Pass `linked: true` in a `ScreenDesign` to follow the original layers’ appearance across pages. Leave it out to make independent copies. The links use existing `instanceOf` relations and field overrides in `foldot.board/1`. No additional service or migration is needed.

~~~tsx
import { Board, shape, prototypeFromNotes, linkedScreenDesign, editScreenAppearance, appearanceOverrides, reviewPrototype } from '@foldot/react'

const a = shape('note', 0, 0, { text: 'Start' })
const b = shape('note', 240, 0, { text: 'Choose a route' })
const c = shape('note', 480, 0, { text: 'Reserve' })
const frame = shape('frame', 900, 0, { width: 360, height: 480 })
const title = shape('text', 24, 80, { parent: frame.id, width: 312, size: 32 })
const action = shape('button', 24, 390, { parent: frame.id, width: 312, height: 48 })
const board = new Board({ version: 1, title: 'Linked screens', shapes: [a, b, c, frame, title, action] })
const design = { frame: frame.id, title: title.id, action: action.id, linked: true }
const draft = prototypeFromNotes([a, b], board.get().shapes, design)
board.edit(draft)
const first = draft[0].id
const second = draft[1].id
const local = draft.find(s => s.parent === second && s.instanceOf === title.id)!
board.update(local.id, { size: 26, opacity: 0.85 })
board.update(title.id, { size: 28 })
const original = linkedScreenDesign(board.get().shapes, first)
if (original) reviewPrototype(board, first, [c.id], original).apply()
export const localStyle = appearanceOverrides(board.get().shapes.find(s => s.id === local.id)!)
export const resetSize = editScreenAppearance(board, second, 'reset', { layer: local.id, field: 'size' })
// The title now follows 28 while its opacity stays at 85%.
export const resetCount = editScreenAppearance(board, second, 'reset')
export const detachedCount = editScreenAppearance(board, second, 'detach')
export const result = board.graph()
board.destroy()
~~~

On this development branch, `appearanceOverrides(item)` lists the independently resettable style fields on a linked layer. Pass `{ layer, field }` as the fourth argument to reset only that field, or `{ layer }` for that layer’s styles. A selective reset checks the layer and its ancestors, so an unrelated locked sibling can stay locked. A field already following its design returns zero. Detach still applies to the whole screen.

Changing the original font size updates the first screen. The second keeps 26 until reset. `linkedScreenDesign(items, screenId)` returns the current source IDs for extending a linked prototype. It returns `undefined` when the screen, source or required bindings are unavailable. A missing binding should prompt a new choice.

`editScreenAppearance` returns the number of changed layers. Each call that changes a screen is one undo step. Reset removes local style overrides. Detach freezes the displayed styles. Both preserve text, note colors, placement and navigation. Locked or hidden linked layers prevent the batch. Text and image content, new or deleted layers and internal connectors stay independent. Geometry can follow the design with [Follow screen layout](#follow-screen-layout). Use original layers for the title, button and optional bindings. Other existing instances are copied without new links.

[Linked board](https://github.com/foldot/foldot/blob/main/examples/ridge-linked.foldot) · [Generator](examples/ridge-club.mjs) · [Workflow](https://github.com/foldot/foldot/blob/main/docs/guide.md#link-screen-appearance)

### Compare screen styles

On this development branch, `reviewScreenStyles` lists local style overrides across the visible screens linked to one design, including screens on other pages. Pass the top-level design frame ID or a linked screen ID. Review the current and target values, then pass only approved row IDs to `apply`.

~~~tsx
import { reviewScreenStyles, type Board } from '@foldot/react'

export function compareHeadlines(board: Board, frameId: string) {
  const review = reviewScreenStyles(board, frameId)
  const rows = review.changes.filter(row => row.field === 'size' && !row.blocked)
  const ids = rows.map(row => row.id)
  return {
    rows,
    preview: (screen: string) => review.preview(screen, ids),
    reset: () => review.apply(ids),
  }
}
~~~

`preview` returns the screen’s current and proposed layers in document coordinates. `apply` returns the number of changed layers and creates one undo step for the batch. Hidden layers are omitted. Locked layers appear with a reason. Invalid or blocked row IDs reject the entire batch. If the board changes, rebuild the review and ask the editor to confirm again. Content, note colors, layout and navigation stay local. Named paints follow the receiving screen’s color mode.

### Follow screen layout

On main, set both `linked` and `followLayout` when generating screens. Position, dimensions and rotation follow the original layers across pages. Screen frames keep their own canvas coordinates. Their width and height follow the original. Each changed field becomes local until reset.

~~~tsx
import { Board, shape, prototypeFromNotes, editScreenLayout, layoutOverrides } from '@foldot/react'

const a = shape('note', 0, 0, { text: 'Start' })
const b = shape('note', 240, 0, { text: 'Finish' })
const frame = shape('frame', 900, 0, { width: 360, height: 480 })
const title = shape('text', 24, 80, { parent: frame.id, width: 310, size: 32 })
const action = shape('button', 24, 390, { parent: frame.id, width: 310, height: 48 })
const board = new Board({ version: 1, title: 'Layout', shapes: [a, b, frame, title, action] })
const design = { frame: frame.id, title: title.id, action: action.id, linked: true, followLayout: true }
const draft = prototypeFromNotes([a, b], board.get().shapes, design)
board.edit(draft)
const screen = draft[1].id
const layer = draft.find(s => s.parent === screen && s.instanceOf === title.id)!.id
board.update(layer, { x: 40, y: 120 })
board.update(title.id, { x: 30, width: 270 })
editScreenLayout(board, screen, 'reset', { layer, field: 'x' })
const current = board.get().shapes.find(s => s.id === layer)!
export const position = [current.x, current.y, current.width] // [30, 120, 270]
export const localFields = layoutOverrides(current) // ['y']
board.destroy()
~~~

Call `editScreenLayout(board, screenId, 'link')` on an existing appearance-linked screen to keep differences as local overrides. Use `'freeze'` to retain the current geometry and continue following styles. Use `'reset'` without a target for the entire screen, with `{ layer }` for one layer or with `{ layer, field }` for one coordinate. A changed batch returns the number of layers affected and takes one undo step. Show and unlock affected layers first.

The optional `layoutLink` property stores local values for `x`, `y`, `width`, `height` and `angle` on instances. An empty object follows all eligible fields. A branch button can carry `above`, the number of sibling buttons below it. The original frame’s auto layout is resolved before copying relative coordinates. Custom path vertices and dimensions remain local. Adding, removing and reparenting layers does not rebuild existing screens. Use matching main builds of Canvas, SDK and Server when sharing boards with this field.

[Try the example](https://github.com/foldot/foldot/blob/main/examples/ridge-layout.foldot) · [Server projection](https://github.com/foldot/foldot-server#follow-screen-layout)

### Review design layers

On main, pass one or more screen IDs linked to the same original. Show changes and compare previews before calling `apply`. A stale review rejects the write. Rebuild it and ask the editor to review the latest board. All accepted changes apply in one undo step.

~~~tsx
import { Board, reviewDesignLayers } from '@foldot/react'

export function inspectScreens(board: Board, ids: string[]) {
  const plan = reviewDesignLayers(board, ids)
  const { before, after } = plan.preview(ids[0], plan.selected)
  return {
    before, after, changes: plan.changes, selected: plan.selected,
    confirm: (selected: string[], keepLocal: string[]) => plan.apply(selected, keepLocal),
  }
}
~~~

The returned `changes` use review-local IDs. Each row has a screen, kind, label and detail. A `requires` ID identifies a new parent frame. `selected` includes eligible additions and moves that have no warning. Removal always requires an explicit selection. Pass removal IDs as the second argument to keep those layers locally and dismiss their notices. Unselected decisions stay pending. Blocked rows cannot be applied, even if passed by ID. Preview results are independent copies. The return value of `apply` counts changed layers.

The planner compares linked IDs, never layer names. It copies visible original artwork without behavior. It does not import wires, buttons, embeds or existing instances. Layer moves with local placement overrides stay put. Geometry warnings use the [layer footprint](#find-space-for-a-layer) and can include intentional overlaps. Check the preview before applying.

[Download the review sample](https://github.com/foldot/foldot/blob/main/examples/ridge-review.foldot) · [Editor walkthrough](https://github.com/foldot/foldot/blob/main/docs/guide.md#review-design-layers) · [Storage](https://github.com/foldot/foldot-server#review-design-layers)

### Find space for a layer

On main, an editor can suggest a different position for a change that overlaps artwork or extends outside its parent. The suggestion moves only the incoming layer. Earlier suggestions reserve space so they remain stable while you compare changes.

~~~tsx
import { Board, reviewDesignLayers, layerOverlap, type Shape } from '@foldot/react'

export function suggestPlacement(board: Board, screen: string) {
  const plan = reviewDesignLayers(board, [screen])
  const row = plan.changes.find(c => c.kind === 'add' && c.warning && !c.requires)
  if (!row) return
  const point = plan.suggest(row.id)
  if (!point) return
  const selected = [...plan.selected, row.id]
  const placed = [row.id]
  const { before, after, highlights } = plan.preview(screen, selected, placed)
  return { point, before, after, highlights, confirm: () => plan.apply(selected, [], placed) }
}

export function inspectOverlap(a: Shape, b: Shape) {
  return layerOverlap(a, b)?.regions
}
~~~

Pass the same repositioned change IDs in the third argument of `preview` and `apply`. The second argument of `apply` still holds removal IDs to keep as local copies. Only selected changes are applied. The returned coordinates are relative to the parent. When layout links are enabled, only displaced coordinates get local overrides. An unavailable suggestion returns `undefined`. A stale review rejects the write.

For each conflict, `highlights` supplies the candidate outline, the intersection with the first conflicting sibling and the parent origin in board coordinates. Shapes passed to `layerOverlap` must use the same coordinate system. It returns intersection polygons, including holes, or `undefined` for no area in common. Its `approximate` flag indicates a sampled contour or simplified footprint. Curves are sampled. Strokes, image transparency and text glyphs are not checked pixel by pixel. Large or open paths and unsupported artwork can use bounds. Inspect the result before committing.

[Orbits generator](examples/orbits.mjs) · [Try the walkthrough](https://github.com/foldot/foldot/blob/main/docs/guide.md#find-space-for-a-layer)

### Prototype from flow

On this development branch, call `prototypeStarts(board.get().shapes, selectedId)` from any step, including the last one. The result lists playable source IDs in `starts` and upstream sources without incoming links in `entries`. Use `suggested` when available. A playable selection stays first. A terminal selection suggests a single entry when there is one. For multiple entries or a loop with no entry, ask the user to choose from `starts`. An empty list means the selection has no available path. Pass the chosen ID to `planFlowPrototype`. Refresh both results after a board change.

~~~ts
import { planFlowPrototype, type Board } from '@foldot/react'

export function previewEditorialFlow(board: Board) {
  const plan = planFlowPrototype(board, 'draft')
  return {
    sourceIds: plan.sources,
    skippedLinks: plan.excluded,
    screens: plan.preview,
    create: () => plan.apply(),
  }
}
~~~

Build first. Run `node examples/flow-prototype.mjs` to print the sample graph or add `--screens` for the generated screens. Add `--zh` for Chinese. Import the graph with `new Board(graph)`.

The planner follows outgoing direct links and visible connectors from the chosen start, visiting each eligible step once. Branches follow connection order. A cycle does not duplicate its starting step. Multiple captions can lead to one destination. See [parallel choices](#parallel-choices). Only unlocked, visible notes and diagram shapes outside groups on this page are eligible. Their containing frames must also be visible, unlocked and ungrouped. The planner requires at least two reachable sources and checks space for the generated objects. The `excluded` count reports distinct links from reachable sources to ineligible destinations. Hidden connectors are ignored.

The returned preview is separate from the pending edit. Call `apply()` only after review. It rejects a stale board and otherwise writes all screens in one undo step and returns the screen IDs. Pass a `ScreenDesign` as the third argument to use an existing frame. For explicit selections use `prototypeFromNotes`, which also accepts diagram shapes. The existing `sourceNote` relation now points to either kind of source. Use matching SDK, Canvas and Server builds. [Editor example](https://github.com/foldot/foldot/blob/main/docs/guide.md#prototype-from-flow)

### Parallel choices

Run `node examples/flow-prototype.mjs --parallel > press-options.foldot` after building the SDK. With `--screens` the example includes the generated prototype. The second screen has two print buttons pointing to screen 03 and a revision button pointing to screen 04. Each button can be edited independently.

`planFlowPrototype` and `prototypeFromNotes` keep one action per distinct nonempty caption on each source and destination pair. Repeated whitespace collapses. Unlabelled connectors and a direct link between the same steps share a fallback when no captions exist. Captions longer than 25 characters on parallel routes use a numbered abbreviation. Full labels remain on the wires.

`reviewPrototype` matches the destination and last generated caption first. It pairs remaining choices to that destination in layout order. A simultaneous rename and reorder can be ambiguous. Review the proposed labels before applying. Customized geometry, references or insufficient space can prevent automatic reflow. Existing boards change only on explicit approval. The document format is unchanged.

### Long prototypes

Build and run `node examples/press-run.mjs` to print the 16-step [sample](https://github.com/foldot/foldot/blob/main/examples/press-run.foldot). Add `--screens` for the generated screens or `--zh` for Chinese. Call `planFlowPrototype(board, 'step-1')` and inspect the preview before applying.

The fixed twelve-step cap has been removed. Creation accounts for the complete board, generated screens and copied template layers against `maxBoardShapes` (50,000). Appending a batch wraps additional rows. Catch planning and apply errors in the host, including capacity and stale previews.

The editor shows **Go to screen** for long previews. In the React player, press **G** to search the current playback scope by frame name, a visible heading, or position. Numeric input selects a one-based position. Heading lookup prefers a generated title or the largest visible nonnumeric text layer directly inside each frame. It skips variable-bound text. The finder does not persist search terms or navigation history. The board contract is still `foldot.board/1`. Older versions can reject step numbers above 99. Upgrade all three projects together.

### Prototype across frames

Build the SDK and run `node examples/studio-handoff.mjs` to print the sample. Add `--screens` for the generated screens or `--zh` for Chinese. Import the graph with `new Board(graph)`.

~~~ts
import { planFlowPrototype, reviewPrototype, type Board } from '@foldot/react'

export function previewHandoff(board: Board) {
  const plan = planFlowPrototype(board, 'draft')
  return { frames: plan.containers, draft: plan.preview, create: plan.apply }
}

export function previewAdditions(board: Board, screen: string) {
  const review = reviewPrototype(board, screen)
  if (review.connected.length) {
    return reviewPrototype(board, screen, review.connected)
  }
  return review
}
~~~

Show the preview before calling `apply()`. The `containers` array lists distinct outer source frame IDs. The `connected` array on a review contains reachable steps without a screen. Replan with the chosen IDs to add them. An edit by a collaborator invalidates the plan.

For explicit selections, pass the full ID map to `canPrototype(selection, ids)` or `prototypeSource(item, ids)` when steps have parents. Pass the original board shapes to `prototypeFromNotes`. The planner projects the layout before ordering and positioning screens. Stored child coordinates stay local. Hidden, locked and grouped ancestors or generated screens block traversal. Only linked screens are exported with flow scope unless a link leads back into the drawing. Page scope can include the source frames. [Walkthrough](https://github.com/foldot/foldot/blob/main/docs/guide.md#prototype-across-frames)

### Update from notes

On the development branch, call `prototypeUpdates(board, frameIds)` with the visible frames in the intended export. The result contains one `PrototypeUpdate` per linked prototype that needs attention. Each check covers the entire linked set, even if the export includes just one of its frames. `changes` counts proposed edits, `connected` counts reachable steps without screens, and `kept` counts protected differences. Check `unavailable` before using the counts. A locked source or a missing screen can prevent comparison.

Pass the returned `frameId` to `reviewPrototype` to show the details. Let the author choose whether to include connected steps and apply the review. Recompute the export scope after applying. Opening a review leaves the board, undo history and presentation data unchanged.

Use `reviewPrototype(board, frameId, additionalNoteIds)` on a screen generated on main. The review is read-only until you call `apply()`. The returned `changes` list names each field and its proposed change or the reason for keeping it. `count` excludes preserved fields. `frames` contains the resulting screen IDs in order, starting with the original entry point.

~~~tsx
import { Board, shape, prototypeFromNotes, reviewPrototype } from '@foldot/react'

const a = shape('note', 0, 0, {text: 'Book a trip'})
const b = shape('note', 250, 0, {text: 'Choose a time'})
const c = shape('note', 500, 0, {text: 'Get a pass'})
const board = new Board({version: 1, title: 'Trips', shapes: [a, b, c]})
const screens = prototypeFromNotes([a, b], board.get().shapes)
board.edit(screens)
board.update(b.id, {text: 'Choose a sailing'})
const review = reviewPrototype(board, screens[0].id, [c.id])
export const changes = review.changes
if (review.count) review.apply()
export const graph = board.graph()
board.destroy()
~~~

Pass source notes or diagram shapes already present in the board to `prototypeFromNotes`. Use `prototypeSources(items, frameId)` to find the screens in the set and read their `sourceNote` IDs. The first screen owns the group. Existing screens keep their IDs and geometry, except when an untouched stack needs more room for buttons. A stale plan throws if the board changed. Build a fresh plan and let the user review it. Each successful update is one undo step.

[Island pass generator](examples/island-pass.mjs) · [Editor workflow](https://github.com/foldot/foldot/blob/main/docs/guide.md#update-from-notes) · [Server fields](https://github.com/foldot/foldot-server#update-from-notes)

### From workshop notes to an offline prototype

On main, select at least two unlocked, ungrouped notes and choose **Properties → Create prototype**. Direct links and labeled connectors between selected notes become buttons. Without links, the screens follow reading order. Frames are ordinary editable objects. The source notes remain independent.

~~~tsx
import { Board, shape, wire, prototypeFromNotes, presentationDocument, toGraph } from '@foldot/react'

const a = shape('note', 0, 0, { text: 'Choose a route' })
const b = shape('note', 240, 0, { text: 'Reserve a place' })
const edge = { ...wire(a, b), text: 'Book' }
const board = new Board({ version: 1, title: 'Walks', shapes: [a, b, edge] })
const screens = prototypeFromNotes([a, b], board.get().shapes)
board.edit(screens)
const playback = presentationDocument(board.get(), 'first', screens[0].id, 'flow')
export const payload = { graph: toGraph(playback.data), initial: playback.initial, flowOnly: playback.flowOnly, layerKeys: playback.layerKeys }
~~~

One undo removes the generated screens. Pass the current page’s shapes and wires in the second argument. With a custom host, provide `onExportHTML` for the whole editable document and `onExportPresentation` for the chosen flow or visible frames. The latter receives a filtered snapshot and a remapped starting frame. See the [standalone player](https://github.com/foldot/foldot/blob/main/src/presentation.tsx). Original image pixels and playback data remain readable in the file. The projection omits off-frame notes, comments, other pages, hidden layers, palette definitions and custom widget properties. Unknown widgets show fallback text.
