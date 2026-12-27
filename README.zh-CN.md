# <img src="examples/foldot.svg" width="40" height="40" alt=""> Foldot SDK

**Unfold your ideas.** The open-source canvas you can build on.

已有本地克隆可以用以下命令更新远端地址。 `git remote set-url origin https://github.com/foldot/foldot-sdk.git`

[英文 API 文档](README.md) · [画板](https://github.com/foldot/foldot) · [产品路线与开源边界](https://github.com/foldot/foldot/blob/main/docs/roadmap.zh-CN.md)

Foldot Canvas 自用的 React 编辑器。它支持本机编辑、自定义组件、属性面板、命令、导出和多人协作。完整自托管所需的基础 SDK 继续以 MIT 开源。

## 运行示例

在本仓库使用 Node.js 22.18+ 或 24。

~~~sh
npm ci
npm test
npm run demo
~~~

打开 demo/index.html。选中左侧 Flow prototype，点卡片上的 Done，再点 Undo。打开 Data 查看宿主和画布共享的字段。刷新会重置示例。

![任务卡片与 React 宿主](docs/workspace.png)

## 接入 React

从 [Foldot SDK alpha.80](https://github.com/foldot/foldot-sdk/releases/tag/v0.1.0-alpha.80) 下载 `foldot-react-0.1.0-alpha.80.tgz`，放入 React 项目根目录，运行 `npm install ./foldot-react-0.1.0-alpha.80.tgz`。同一版本的 HTML 附件可离线体验。

自行构建时运行 `npm run build` 和 `npm pack ./dist`。将生成的 tgz 文件复制到已有的 React 18.3.1 或 19 应用目录，运行 `npm install ./foldot-react-VERSION.tgz`，将 VERSION 换成实际版本。构建工具需要支持 CSS 导入。无需依赖 npm 公共发布。

~~~tsx
import { Foldot } from '@foldot/react'
import '@foldot/react/styles.css'

export default function App() {
  return <div style={{height: '100dvh'}}><Foldot /></div>
}
~~~

main 的包名为 `@foldot/react`，主组件为 `Foldot`，类型为 `FoldotProps`。请从源码打包并更新 CSS 导入。旧发布附件保持当时的包名和接口。使用协作时同步升级服务端。

[组件示例](examples/extension.tsx)展示如何定义字段、校验、渲染、属性编辑和命令。[宿主示例](examples/workspace.tsx)展示画布与外部控件联动。仅注册可信代码。数据遵循 `foldot.board/1`，接入协作请使用配套的[服务端](https://github.com/foldot/foldot-server)。

## 独立播放器样式

本开发分支中，仅渲染 `Player` 的应用可以导入 `@foldot/react/player.css`，其中包含主题变量、字体、作品、屏幕查找和播放控件的样式。包含完整编辑器的应用继续导入一次 `@foldot/react/styles.css` 即可，已包含播放器样式。演示数据仍由 `presentationDocument` 生成。

## 搜索并连接已有步骤

本开发分支提供 `reviewQuickLinks(board, sourceId)`。用 `review.targets` 列出同页可用的便签和图形，按标题、图层名和画框路径筛选。调用 `review.plan(targetId, { label: '退回', fromPort: 'bottom', toPort: 'bottom', routing: 'curve' })`，成功后可用 `plan.edge` 预览。确认时调用 `plan.apply(rule)`，以成功结果中的连线 ID 为准。起点和终点可以分别选四边或传入精确位置，省略任意一端即自动选择。例如 `toPort: { u: 0.32, v: 1 }` 指向矩形底边从左数 32% 的位置。坐标从图形旋转前的左上角计算，两个值都必须是 0 到 1 之间的有限数字。用 `nearestConnectionPoint(shape, boardPoint)` 把画板上的指针位置换算为轮廓坐标。方案生成后，修改传入对象或预览里的坐标不会改变提交结果。路径支持贝塞尔曲线（默认）、直线和折线。宿主规则仅在提交时运行，并接收预览中的两个端点。协作者更新画板后需要重新获取目标。撤销只移除新连线。

## 逐处查找与替换

本开发分支提供 `reviewTextReplacements(board, 'proof', { ids, wholeWord: true, connectors: true })`。返回的 `count` 和 `editable` 按出现次数统计，`page(0, 60)` 提供匹配的 UTF-16 区间与本次预览的 ID。用 `apply('sample', checkedIds, rule)` 替换勾选的内容，返回修改对象数，整批一次撤销。空数组不修改内容，省略 ID 列表会替换所有可编辑匹配。

`ids` 限定图层及其后代，开启 `connectors` 时也包括内部和明确选中的连接线。SDK 默认跳过连线，画板会开启。整词依据 Unicode 字母、数字、组合标记和下划线判定。替换文本沿用首个匹配字符的格式。画板已变更、无效选项、重复的并行连线标签或宿主规则拒绝都会取消整批写入。

## 批量创建

构建本开发分支后，运行 `node examples/bulk-create.mjs --zh --text` 查看四行示例。把 `--text` 换成 `--flow` 可输出带连线的画板，换成 `--screens` 可生成四屏原型。[查看完整示例](examples/bulk-create.mjs)。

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

每行创建一张卡片。启用 `labelBranches` 后，分支行「自取 | 选择门店」会把「自取」写入连线，把「选择门店」写入卡片。确认前可以检查预览。调用 `confirm()` 后，成功结果的 `ids` 保持输入顺序。若失败，展示原因。文档变化后应重新计算预览。提交时，可选的 `rule` 能检查本页和同批次的其他连线，拒绝任一连线会取消整批创建。

`layout` 可选 `grid`、`row`、`column`、`chain`、`branch`、`merge`、`split-join`。用 `split` 指定按行、空行分段或按制表符和换行分隔单元格，分别对应 `lines`、`paragraphs`、`cells`。默认在第一页创建便签网格。用 `page` 和 `center` 指定页面与中心点。遇到已有对象时整批右移，通过 `moved` 返回。最多可创建 500 张卡片，整批一次撤销。编辑器在 250 张以内提供图像预览。

### 从现有节点续画

传入一个未锁定、未编组的便签或图形 ID。清单里只写新增步骤。下面的例子在订单流程末尾向下接上打包和发货两个步骤。

```ts
import { planBulkCreate, type Board } from '@foldot/react'

function extend(board: Board, fromId: string) {
  return planBulkCreate(board, 'Pack\nSend', { fromId, direction: 'down', kind: 'rect' })
}
```

先检查 `extend(board, fromId)` 返回的 `plan.ok`。`plan.source` 是起点在画布上的投影副本。预览图展示起点和拟新增的部分，`cards` 和 `wires` 只包含新对象。用户确认后调用 `plan.apply()`，成功结果里的 `ids` 按输入顺序列出新增卡片的 ID。画板变化后需要重新预览，任一连线被规则拒绝都会取消整批写入。

默认向右接成 `chain`，方向可选 `right`、`down`、`left`、`up`。`columns` 指定连续添加多少步后折返。`branch` 至少需要两项，`split-join` 再多写一行作为共同终点。新卡片沿用起点的显示尺寸和外观，可用 `kind` 和 `fill` 覆盖。新增卡片放在起点所在页的顶层，位置由方向决定，忽略 `center`。原有连线保留，`planFlowPrototype(board, fromId)` 会同时沿原有和新增路径生成原型。

要沿用编辑器的续画行为，先调用 `incomingConnectorStyle(board.query(), fromId)`。所有可见入线样式一致时，它返回这套显示样式。没有入线或样式不一致时返回 `undefined`。规划函数未指定样式时使用默认值。先展开入线样式，再指定需要覆盖的字段。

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

`planBulkCreate` 和 `planSequence` 都接受 `routing`、`dash`、`stroke`（六位十六进制颜色）、`weight`（1 至 40 像素）、`startTip` 和 `endTip`。预览、确认时的连线规则和保存的新连线使用同一套设置。原有连线的样式和几何信息保持不变。刷新预览时先重新读取入线样式，再应用手动改过的字段。

## 把便签变成判断节点

构建本开发分支，运行 `node examples/gallery-check.mjs --zh --decision > gallery.foldot`。去掉 `--decision` 可生成原来的四张便签。[查看示例](examples/gallery-check.mjs)。

```ts
import { changeShapes, type Board, type StepKind } from '@foldot/react'

function convert(board: Board, ids: string[], kind: StepKind) {
  const result = changeShapes(board, ids, kind)
  if (!result.ok) throw Error(result.reason)
  return result.changed
}
```

对原始画板调用 `convert(board, ['check'], 'diamond')`，传入 `'note'` 可以换回便签。对象的文字、评论、连线和原型来源始终保留。便签变成图形时自动适应文字。换回便签时使用底色，移除图形的描边、文字适应和多边形参数。一次撤销可以恢复整批对象。显示变量的对象可选择便签、矩形和椭圆。多人编辑请使用配套服务端。

## 画框布局网格

在本开发分支构建 SDK 后，运行 `node examples/coast-grid.mjs --zh --grids > coast.foldot`。加上 `--aligned` 可对齐标题，省略后两个参数生成原始画板。[查看示例](examples/coast-grid.mjs)。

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

`measureLayoutGrid` 接收画框显示尺寸。行列网格返回起点、尺寸、数量和步长。方格可以用 `{ kind: 'square', size: 8 }`。固定行列支持 `start`、`center` 和 `end`，使用 `size` 指定尺寸，`margin` 指定靠边偏移。还可设置六位十六进制颜色、0 到 1 的透明度和 `hidden`。传空数组可以清除网格。调用 `confirm()` 后检查结果，画板版本变化时重新预览。

画框可选属性 `layoutGrids` 最多保存八层。调整时不会移动子图层，也不会更新自动布局。同一画框的网格整体同步，多个画框独立更新。请与配套的 Canvas 和 Server 一起使用。

## 标尺与参考线

构建本开发分支后，运行 `node examples/print-guides.mjs --zh --guides --aligned > posters.foldot`。省略后两个选项即可得到尚未对齐标题、没有参考线的版本。[查看示例](examples/print-guides.mjs)。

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

X 坐标对应竖线，Y 坐标对应横线。页面的可选属性 `Sheet.guides` 存放参考线记录，每条有 `id`、`axis`、`position` 和可选的 `locked`。`editGuides` 支持 `add`、`move`、`lock`、`remove`、`clear-unlocked` 和 `from-selection`。批量设置跳过重复坐标，操作一次撤销。参考线独立同步，不进入只读分享和演示。多人使用前请同步升级画板、SDK 和服务端。旧客户端另存时可能丢失参考线。

## 选择相似对象

在本开发分支选中一个图层，按 **Ctrl/⌘ + Alt/Option + A** 可以组合多个条件。宿主可用 `similarAttributes(reference)` 获取图层支持的属性，用 `similarLayers(board.get().shapes, id, ['type', 'fill', 'size'], 'frame')` 找到同一画框内类型、填充和尺寸都相同的对象。传入完整文档快照，返回值是包含参照对象的 ID 列表。尺寸按自动布局后的宽高计算，忽略旋转。

默认范围 `page` 是当前参照对象所在页。`frame` 包括直接父画框下的嵌套图层，`siblings` 只取同一直接父级的图层。隐藏、锁定、完全透明、折叠分支中的对象，以及评论和连接线均跳过。空条件、不支持的属性、无效参照、没有父画框却指定画框范围都会返回空列表。文档变化后请重新查询。查询不会写入画板和撤销历史。

## 批量重命名图层

在本开发分支构建 SDK，运行 `node examples/harbor-signals.mjs --zh --named > harbor.foldot`。去掉 `--named` 可以得到六个圆点尚未命名的画板。[查看完整示例](examples/harbor-signals.mjs)。

```ts
import { planLayerNames, type Board, type LayerNameOptions } from '@foldot/react'

function previewNames(board: Board, ids: string[]) {
  const options: LayerNameOptions = {
    pattern: '信号 {nn}', order: 'rows', restartPerParent: true
  }
  const plan = planLayerNames(board, ids, options)
  if (!plan.ok) throw Error(plan.reason)
  return { rows: plan.rows, motion: plan.motion, duplicates: plan.duplicates, confirm: plan.apply }
}
```

传入六个圆点的 ID，就能预览早晨与傍晚之间的三对匹配。展示改名前后的名称，检查各组匹配的 `lost` 和 `gained`。用户确认后调用 `confirm()`。如果返回 `ok: false`，显示原因并用当前画板重新预览。整批操作只更新图层名，可以一次撤销。

`order` 可选 `rows`、`columns`、`layers`（从前到后）或 `selection`。用 `start` 指定起始编号，用 `reverse` 反转顺序。也可以传入 `{ find: '信号', replacement: '潮汐' }` 做区分大小写的纯文本替换。一次处理同一页上的可编辑图层，作品中的文字和画板格式保持不变。

## 精确移动选区

本开发分支使用与画板“移动选区”相同的可视边界。顶层对象使用页面坐标，画框内的对象使用父画框坐标。可从 `resizeOrigins` 的九个参考点中选择一个，默认是左上角 `top-left`。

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

按距离移动时传入 `{ mode: 'offset', x: -12, y: 32 }`。省略某一轴可保持该轴原值。方案提供移动前后的参考点 `before`、`after`，偏移量 `dx`、`dy`，发生变化的根图层 ID 列表 `changed`，以及是否超出父画框的标志 `overflow`。确认后检查 `confirm().ok`。画板发生变化后重新计算方案。整组移动只需一次撤销，画框内的子图层只跟随一次。请选择同一页内的自由布局图层，编组需要完整选中并解锁。

### 跨画框统一位置

选中不同父画框中的图层时，整体参考点使用页面坐标。`measureSelectionPosition(board, ids, origin)` 成功后，`frames` 列出每个画框内选区的局部坐标和尺寸。页面顶层项没有父画框 ID。

```ts
import { planSelectionMove, type Board } from '@foldot/react'

function matchLeftMargins(board: Board, ids: string[]) {
  const plan = planSelectionMove(board, ids, { mode: 'each-frame', x: 40 })
  if (!plan.ok) throw Error(plan.reason)
  return { frames: plan.moves, changed: plan.changed, confirm: plan.apply }
}
```

`each-frame` 模式要求选区的根图层都在画框中。同一画框内的选中图层一起平移。`moves` 提供每个父画框的 ID、位移量、移动前后的位置和是否越界。顶层 `dx`、`dy` 表示整体参考点的位移。省略 Y 保持各自的纵坐标。需要跨画框平移相同距离时，使用 `offset`。

## 在自动布局中继续画流程

在本开发分支将[订单审核](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/order-review.foldot)载入 `board`。横排、竖排和自动换行的网格都可使用 `order`。取值为 `'before'`（选中项之前）、`'after'`（选中项之后）或 `'end'`（末尾）。传入同页、没有父画框的新图形。用户选择放到页面顶层时，才会用传入的页面坐标。

```ts
import { planFramedStep, shape, type StepOrder } from '@foldot/react'

const order: StepOrder = 'after'
const plan = planFramedStep(
  board, 'check',
  shape('rect', 800, 172, { width: 160, height: 104, text: 'Inspect' }),
  { order, label: 'Yes' }
)
```

先检查 `plan.ok`。当 `plan.canGrow` 为真时，`plan.layout` 给出从 1 开始的位置、可见项总数，以及需要移动或改变大小的已有非画框图层数。示例中 Inspect 排在四项中的第三位，页面坐标为 (560, 172)。Dispatch 向右移动，画框宽度从 672 增至 896。用 `plan.placed` 读取实际布局边界，`plan.frames` 从内到外列出画框变化。标有 `derived` 的尺寸由布局算出，保留该画框原有的尺寸设置。无法放入时显示 `plan.reason`，可改选其他位置或页面顶层。

提交前展示 `plan.previewSVG()` 并核对 `plan.overlaps`。若 `plan.current()` 为假，重新计算方案。确认后调用 `plan.apply('frame', rule, allowOverlap)` 并检查返回结果。可传入宿主的连线规则，用户明确同意后才能允许重叠。一次撤销恢复布局并移除新图形和连线。页面顶层方案使用 `plan.previewSVG(true)` 和 `plan.apply('page', rule)`。

### 读取预览坐标

检查 `plan.ok` 后，用 `plan.previewScene()` 读取画框内方案，用 `plan.previewScene(true)` 读取页面顶层方案。返回的是来源页的图形数组副本，使用页面坐标，包含新增步骤、连线和锚定评论。数组也可能包含隐藏图层，绘制前请沿用编辑器的可见性规则。预览只在本地使用，取消时直接丢弃。

位置不可用或方案过期时返回 `undefined`。画板变化后请重新计算。修改数组不会改变方案或画板，确认后再调用 `plan.apply`。参见[选择形状时预览布局](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/docs/guide.md#preview-a-step-in-its-layout)。

### 在末尾直接追加

本分支可用[发货流程](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/shipping.foldot)试用。按 **Ctrl/⌘ + Enter** 重复上一步，按 **Ctrl/⌘ + Shift + Enter** 打开完整选项。宿主从最后一步请求 `order: 'after'`。若 `plan.ok && plan.canAppend && plan.current()`，调用 `plan.apply('frame', rule)` 并检查结果。宿主连线规则仍可拒绝本次操作。

画框有空位或根据内容自动调整时，可直接追加。指定其他顺序、空位被占用、需要改固定尺寸或移动已有图层时，`canAppend` 为假。若方案有效，展示位置选项。连续创建两张独立便签时传入 `unconnected: true`。

## 在画框边缘继续画流程

在本开发分支打开[结账流程](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/checkout-flow.foldot)，尝试在右边缘外添加一步。传入同页的新图形，使用**页面坐标**，省略父画框。连续创建独立便签时可设置 `unconnected: true` 并省略连线标签。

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

`frames` 从内到外列出需要扩展的画框。越界方向会多留 24 个单位。原有内容保持画布位置，包含设置了约束的同级图层。若扩框会新增与可见同级图层外接矩形的重叠，先展示 `overlaps`，用户同意后才给 `addInside` 传入 `true`。选择放在页面上会保留画框原尺寸，新增步骤不会进入该画框的演示。

省略 `order` 时，起点需要在已解锁的自由布局画框里。布局联动、编组、旋转和自动布局等情况可能阻止扩框。确认前使用 `plan.current()`，确认后检查结果的 `ok`。协作者改动画板后重新计算方案。宿主只在确认时校验连线，拒绝后不会改变画框。一次撤销恢复画框并移除新增图形和连线，随后输入的文字单独撤销。

## 把图层移入画框

本开发分支中，**Alt/Option + M** 和 `reviewFrameMove(board, ids)` 使用同一份目标列表。成功后从 `targets` 读取画框 ID、层级名称和实际尺寸。用 `pageAvailable` 判断能否把图层移回页面顶层。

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

默认 `'center'` 居中，`'space'` 寻找空位，`'canvas'` 保持页面坐标，`'local'` 保留同一来源画框内的坐标。`{x, y}` 指定选区可视边界左上角在目标画框内的位置。`review.plan(null)` 原地移回页面顶层。确认前检查 `overlap`、`overflow` 和 `matchingInk`，分别提示重叠、越界、文字与画框纯色底同色。页面超过 1,000 个对象时，编辑器省略缩略图。

寻找空位时，按选区和目标画框内可见同级图层的外接矩形计算，忽略评论和连线。先预留 8 个单位的间距，再尝试无间距，每轮最多检查 256 行。找不到空位时画板保持原样。请选择同页自由布局内的完整编组，避开锁定、隐藏、布局联动和自动生成的图层。程序会保护原型跳转目标并检查循环嵌套。预览只在本地展示。用户确认后调用一次 `confirm()` 并检查结果的 `ok`。协作者改动画板时，重新生成方案供用户确认。一次撤销恢复原归属和坐标。

## 统一尺寸

在本开发分支构建 SDK，运行 `node examples/match-size.mjs --zh --matched > print.foldot`。去掉 `--matched` 可以得到调整前的画板。[查看示例](examples/match-size.mjs)

本开发分支提供 `measureMatchSize(board, ids)` 读取多选尺寸。成功时返回 `{ ok: true, count, width, height }`，不一致的轴返回 `undefined`。完整的组按可见外框计一次，单个图形按旋转前的宽高计算。读取不会写入画板或撤销历史。

多选后按 **Alt/Option + Q** 聚焦宽度，按 **Tab** 切到高度。自定义属性面板可用 `planMatchSize(board, ids, { axis: 'width', reference: { width: 240 }, proportional: true })` 让每个对象等比缩放。提交时检查 `plan.ok` 和 `plan.apply().ok`。协作者在输入期间改动画板时，先重新读取尺寸，再让用户确认。

单个对象也可以用 `measureMatchSize` 和 `planMatchSize`。例如 `planMatchSize(board, ['curve'], { axis: 'width', reference: { scale: 1.75 }, proportional: true })` 会给出按原尺寸等比放大到 175% 的方案，保留本地 X、Y，缩放路径顶点与贝塞尔控制柄。检查 `plan.ok` 后调用 `plan.apply()` 并检查执行结果。单选时省略 `keepGaps`。自动布局按当前显示尺寸计算，实际变动的轴转为固定，位置仍由父画框决定。属性面板默认锁定单张图片的宽高比，SDK 调用方通过 `proportional` 明确指定。

在单个可自由定位的图层上，可用 `planMatchSize(board, ['step'], { axis: 'width', reference: { delta: 40 }, origin: 'right' })` 向左加宽 40，保持右边中点不动。定位点随图层旋转。先检查 `plan.ok`，执行时检查 `plan.apply().ok`。导出的 `resizeOrigins` 按行列出九个 `ResizeOrigin` 值，四角为 `top-left`、`top-right`、`bottom-left`、`bottom-right`，边中点为 `top`、`left`、`right`、`bottom`，中心为 `center`。省略 `origin` 时沿用原定位规则。多选和自动布局中的子项不接受该参数。面板选择不会写入画板，只有实际几何变更会同步。

按原尺寸批量调整时，使用 `planMatchSize(board, ids, { axis: 'width', reference: { delta: 16 } })` 给每个对象加宽 16，负数表示减小。传入 `{ reference: { scale: 1.25 } }` 可将每个对象的宽高放大到原来的 125%。相对调整没有统一的目标宽高，计划中的 `width` 和 `height` 均为 `undefined`。任何对象的结果非正都会拒绝整批修改，协作更新后应重新预览。

调用 `planMatchSize(board, ['draft', 'proof', 'press'], { reference: { keyId: 'proof' }, axis: 'both', keepGaps: true })` 以校样为基准统一宽高。也可以分别取最大值、最小值或设置精确尺寸。只改宽或高时，`proportional: true` 让另一轴等比缩放。

传入同一自由布局中的可见、未锁定图层和完整编组。自动识别行、列或规则网格的间距。设置 `keepGaps: false` 保留中心点。用 `previewSVG(true)` 和 `previewSVG()` 比较调整前后，检查 `overlap` 和 `overflow`。确认后调用 `apply()` 并检查返回结果。画板变化后重新规划。单次撤销可还原本次修改，包括画框约束引起的子图层变化。

## 对齐到基准对象

在本开发分支构建 SDK，运行 `node examples/align-key.mjs --zh --aligned > handoff.foldot`。去掉 `--aligned` 可得到对齐前的画板。[查看示例](examples/align-key.mjs)

调用 `planAlignment(board, ['a', 'b', 'c'], { reference: { keyId: 'b' }, vertical: 'middle' })`，以选区内的 b 为基准垂直居中。水平可选 `left`、`center`、`right`，垂直可选 `top`、`middle`、`bottom`。同时传入两轴时一次撤销即可恢复。

默认参考选区边界。单个对象默认参考父画框，多个对象指定 `reference: 'parent'` 后会整体平移。对象应在同一个自由布局中，编组需要完整选中。计划按投影后的可见边界计算，把每个图层的位移保存在 `moves`。检查 `ok` 后调用 `apply()`，再检查提交结果。画板有新修改时重新规划。原有 `alignSelection` 接口保留。

## 整理连线标签

构建本开发分支后运行 `node examples/museum-arrivals.mjs --zh --arranged > museum.foldot`。去掉 `--arranged` 即可对比整理前的交叉点。[查看示例](examples/museum-arrivals.mjs)

使用 `planConnectorLabels(board, { ids, position: 'auto' })` 规划同页连线，也可以省略 `ids`，用 `page` 指定整页。两者均省略时处理第一页。成功后用 `previewSVG({ before: true, zoom: true })` 和 `previewSVG({ zoom: true })` 对比前后。通过 `moves` 和 `unresolved` 核对变化及仍有遮挡的文字。

默认保护已有位置，传入 `includePositioned: true` 才重新考虑这些标签。锁定的连线始终不动。确认后调用 `apply()` 并检查 `ok`，画板发生变化时重新规划。一次撤销即可还原。测量文字使用本机字体，预览可能因环境略有差异，最终共享的是画板已有的 `labelPercent` 值。

## 具名分支

构建本开发分支后运行 `node examples/named-branches.mjs --zh --linked > decision.foldot`。去掉 `--linked` 即可从单个菱形开始。[查看示例](examples/named-branches.mjs)

新建连线时可以传入 `connectShapes(board, sourceId, target, { label: '通过', fromPort: 'right' })`。源和目标必须同页。标签去掉首尾空格后最多 25 个字符，连续空白会合并。传入新对象作为目标时，对象、连线和标签一次写入，一次撤销。连线规则可读取 `label` 并返回拒绝原因。请检查 `result.ok`，失败时显示 `result.reason`。重连和反转沿用原标签，不能同时传 `label` 和 `edgeId`。

批量连线、增改目标、插入、换形和复制过程中调用的连线规则也能读取拟用的文字。该回调只检查连线提案，不会拦截所有导入或普通文字编辑。

## 连续选形

本开发分支的 React 编辑器支持在图形或便签中输入时按 **Ctrl/⌘ + Shift + Enter**，用 **Shift + 方向键** 转向，按 **O** 接一个椭圆。继续按 **Ctrl/⌘ + Enter** 会沿用最新一步的方向。在选形菜单按 **Esc** 恢复之前的视野。用户确认后仍由已有连线规则校验。方向与预览缩放仅在当前编辑器生效，文档格式和宿主参数保持不变。

## 批量复制与预览

在本开发分支构建 SDK 后，运行 [贴纸样例](examples/label-sheet.mjs) 的命令 `node examples/label-sheet.mjs --zh --sheet > sheet.foldot`。去掉 `--sheet` 即可得到单张贴纸。

调用 `planCopies(board, ids, {mode: 'grid', count: 5, columns: 3, columnGap: 24, rowGap: 24})`。传入选中的所有图层 ID，包含整组成员。原件占第一个格子，`count` 只计算新增份数。也可选中单个矩形，传入 `{count: 3, dx: 150, dy: 0, degrees: 10}` 逐次移动和旋转。

选区的根对象要处在同一个自由布局中。规划成功后，通过 `previewSVG()`、`extent` 和 `overflow` 核对结果。用户确认后再调用 `apply()`，一次撤销即可移除全批副本。两步都要检查 `ok`，失败时显示 `reason`。画板变化后重新规划。可传入 `rule` 校验新连线。每组 `sets` 中的 ID 顺序与 `sources` 一致，内部连线和按钮会指向各自那一份里的对象。

## 定位原型按钮的来源连线

本开发分支支持在原型审核中筛选改动。用 `plan.screens` 获取有变化的屏幕 ID 和标题。调用 `plan.findChanges({ frameId, field: 'Title', query: 'East' })` 时三个参数均可省略。同名屏幕用 ID 区分，搜索会匹配标题、属性、原值、新值与保留原因。

`matches` 是直接命中的行号，`indices` 还包含需要一起展示的关联行。将 `groups` 和用户勾选的组 ID 取交集后交给 `plan.apply`，即可只应用当前筛选范围内的勾选项。空数组不会应用改动。

本开发分支的 `reviewPrototype` 返回 `groups`。每组的 `indices` 对应 `changes` 的零基下标。将勾选组的 ID 传入 `plan.apply({ groups: ids })`，即可一次应用并撤销。空数组保留待处理变化，省略参数时默认应用全部可更新项。返回值为实际保留和新建的屏幕 ID。

新增屏幕和依赖它的跳转、按钮重排和标签互换等操作按组生效。受保护行不参与选择。勾选状态保留在当前窗口，接手人重新审核时会根据当前来源计算剩余改动。协作者修改文档后需重新获取方案。

本开发分支中，分支改接其他节点时，按钮仍跟随原连线。用 `reviewPrototype(...).changes` 中的 `destination` 预览变化。`buttonId` 和 `wireId` 标识按钮和连线，`from` 和 `to` 分别是原目标屏幕和新目标屏幕的 ID。`oldLabel`、`newLabel`、`oldTitle`、`newTitle` 分别提供按钮文字和目标名称。重命名和改接同时发生时计为一项变化。

有评论或受保护的按钮保留原状。目标尚未生成屏幕时，保留来源屏幕的原按钮组。将 `plan.connected` 中要新增的节点 ID 作为第三个参数重新调用 `reviewPrototype`，核对后再应用。

新生成的按钮通过 `sourceWire` 指向同页来源连线。在 `foldot.board/1` 图中它是关系。完整复制会重新映射，演示和只读数据会移除。没有实际连线的直接跳转、隐式顺序与自动 Restart 按钮不会生成该关系。

用 `reviewPrototype(board, frameId)` 查看 `changes` 和 `linkable`，确认后调用 `plan.apply({ linkChoices: true })`，会应用审阅列表并给能匹配的旧按钮补关联。请使用配套的编辑器与协作服务。兼容副本可通过 **Save without choice links** 导出。

## 编辑已有分支

在本开发分支构建后运行 `node examples/print-branches.mjs --zh --connected | node examples/edit-choices.mjs --zh > updated.foldot`。[查看示例](examples/edit-choices.mjs)。

先用 `planFlowChoices(board, sourceId)` 读取可编辑的出线与可选目标。按需要调整完整的 `choices` 列表，保留 `wireId` 修改旧线，省略 ID 新建曲线。把列表和连接规则传给下一次规划，检查 `ok` 和 `previewSVG()`。旧线若从列表中省略，请先核对 `removed`，再用 `apply({ allowRemoval: true })` 确认移除。画板改变会让草稿失效。

保存后立即调用 `reviewPrototype(board, frameId, [], undefined, result.renames)`，核对按钮顺序和自定义内容，再单独应用原型更新。改名记录只供紧接着的这次审阅使用。重新打开文件后优先按已保存的连线 ID 匹配，未关联的旧按钮按文案与目标匹配，需要复核。

## 分支与汇合

在本开发分支构建后执行 `node examples/print-branches.mjs --zh > print-branches.foldot`。加 `--connected` 输出已连线的示例。[查看完整代码](examples/print-branches.mjs)。

`planSequence` 的 `pattern` 默认是 `chain`，还支持 `branch`、`merge` 和 `split-join`。分支从排序后的第一步出发，汇合指向最后一步。分支后汇合时，每个中间步骤都接收一条起点连线，再连接到终点。

用 `labels` 传入卡片 ID 到短标签的 Map。分支按目标 ID，汇合按来源 ID，分支后汇合按中间卡片 ID，只给起点发出的连线命名。每个标签最多 25 个 Unicode 码点。`labelIds` 列出可以命名的卡片。已有连接保留原来的文字、样式和顺序。生成原型时只包含从起点可达的路径。

## 按顺序连接

在本开发分支构建后运行 `node examples/connect-in-order.mjs --zh > sequence.foldot`，加 `--connected` 生成已连线的版本。[查看示例](examples/connect-in-order.mjs)。

先调用 `planSequence(board, ids, { order: 'snake', routing: 'curve', rule })`，检查 `ok`，用 `previewSVG()` 预览。确认后调用 `apply()`，检查返回结果。成功后用 `planFlowPrototype(board, plan.ids[0])` 从起点预览原型。其他分支和回路会保留。

顺序支持按行、按列、蛇形和传入顺序，对应 `rows`、`columns`、`snake`、`selection`。新线支持曲线、直线和折线。已有同向连接会复用。每条新线的规则检查都包含其他拟新增的线。任一规则拒绝或画板已变化时，这批线都不会写入。成功后一键撤销，不移动原对象。

## 工作台底色

在本开发分支，`<Foldot theme="dark" workspaceColor="light" />` 可以在深色工具栏下使用固定浅色工作台。需要用户自行选择时，通过 `onWorkspaceColorChange` 更新状态。两个属性都省略时，各实例独立管理。按 **Alt/Option + Shift + W** 或从 **Zoom and navigation** 进入。

`WorkspaceColor` 支持 `'auto'`、`'theme'`、`'light'`、`'dark'`。默认根据当前页顶层文字和线条与标准工作台底色的对比度选择。没有明显倾向时跟随界面。已有画纸色优先。SDK 不向文档、协作记录或导出内容写入偏好。

### 只读视图的工作台底色

`BoardViewer` 和编辑器共用 `workspaceColor` 与 `onWorkspaceColorChange`。默认每个只读实例独立管理，自动模式按当前页计算。只传固定值时隐藏选择器。文档指定的 `data.paper` 始终优先。改变底色不会改动 SVG，实时更新也会保留本次查看的偏好。

## 界面主题

从 main 构建后，继续导入 `@foldot/react/styles.css`。默认跟随系统。可给 `Foldot`、`BoardViewer` 和 `Player` 传 `theme="light"`、`"dark"` 或 `"system"`。下面两个实例在同一页面独立显示。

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

组件属性优先于上层设置。在 Provider 内用 `useInterfaceTheme()` 获取解析后的主题。实例内的扩展控件可以使用 `--fd-ui-*` 变量，保留原有 `--pr-main`、`--pr-ink` 和 `--pr-line` 接口。SDK 不存储偏好。画纸、对象颜色、历史和导出数据保持独立。紧凑模式的桌面工具为 32 像素，触摸工具仍为 44 像素。样式表内置 DM Sans 拉丁字形，来源和 SIL OFL 1.1 全文见 [ui-font.css](src/ui-font.css)。

## 用自己的画框生成原型

在 main 版，把 `board.get().shapes` 和画框 ID 传给 `screenDesign`。它优先沿用已绑定的图层，否则建议字号最大的文本和第一个按钮。可以替换 `title` 和 `action`，也可以用 `index` 指定另一层文本显示序号，用 `accent` 指定一个矩形跟随便签颜色。图层必须是该画框的可见直接子层。

将配置传给 `prototypeFromNotes(notes, items, design)`，预览通过后调用 `board.edit(screens)`。追加便签时用 `reviewPrototype(board, frameId, extraIds, design)`。先展示 `plan.additions` 和 `plan.changes`，再由用户确认 `plan.apply()`。若协作者已改动画板，需要重新生成预览。设计只影响新增的屏幕。

新屏保留可见图稿和文字，按当前排版复制为可编辑的独立图层。跳转来自便签流程。其他按钮、组件绑定、小部件和原有交互不会带入。分支按钮上方空间不足或指定图层无效时，生成会在写入前报错。

[可运行的代码](README.md#use-a-frame-design) · [Ridge Club 示例](examples/ridge-club.mjs)

## 关联屏幕样式

将 `linked: true` 传给 `ScreenDesign`，生成的屏幕即通过已有的 `instanceOf` 关系与属性覆盖跟随样板。默认仍创建独立副本。用 `linkedScreenDesign(items, screenId)` 恢复追加屏幕需要的图层映射。若返回 `undefined`，请让用户重新选择设计。

本开发分支可以用 `appearanceOverrides(item)` 列出关联图层可恢复的样式字段。调用 `editScreenAppearance(board, screenId, 'reset', { layer: item.id, field: 'size' })` 让字号重新跟随原稿，保留本地颜色、不透明度和位置。省略 `field` 可恢复这一层的全部样式。单层操作检查本层和祖先的锁定与隐藏状态，其他图层可以保持锁定。已跟随的字段返回 0。

`editScreenAppearance(board, screenId, 'reset')` 清除该屏局部样式，`'detach'` 则保留当前外观并断开关联。两种操作均返回修改图层数，每次修改可一次撤销。隐藏或锁定的关联图层会阻止整批操作。文字内容、图片、便签配色、布局位置和跳转保留。新增、删除或移动样板图层不会同步改变屏幕结构。用 `node examples/ridge-club.mjs --linked` 可生成四屏示例。

[代码示例](README.md#link-screen-appearance) · [下载画板](https://github.com/foldot/foldot/blob/main/examples/ridge-linked.foldot)

## 跨屏对比样式

在本开发分支使用 `reviewScreenStyles(board, frameId)`，传入顶层原稿或关联屏幕的 ID。`changes` 列出各屏的本地样式、当前值与恢复后的值，包含其他页面的关联屏幕。隐藏图层会跳过，锁定项带有 `blocked` 原因。

用 `review.preview(screenId, ids)` 对比该屏前后图层，确认后调用 `review.apply(ids)`。只传入勾选的变更 ID。返回值是修改的图层数量，整批一次撤销。画板变化、条目无效或包含锁定项时整批拒绝，需重新读取并确认。文字、便签配色、排版和跳转保留。

## 跟随屏幕布局

在 main 版为 `ScreenDesign` 同时设置 `linked: true` 和 `followLayout: true`。生成后，画框保留自己在画布上的位置，宽高跟随样板。已有图层按字段跟随相对位置、宽高和旋转。自定义路径的顶点和尺寸保留本地值。样板的自动布局会先算出实际排版，再同步到屏幕。图层结构变动不会重建已有屏幕。

使用 `layoutOverrides(item)` 查看本地覆盖。调用 `editScreenLayout(board, screenId, 'reset', {layer, field: 'x'})` 单独恢复横坐标。省略 field 可恢复该图层，省略整个目标参数可恢复整屏。用 `'freeze'` 固定当前布局并保留样式关联，用 `'link'` 为已关联样式的画框启用跟随并保留现有差异。每次修改可一次撤销。

可选字段 `layoutLink` 沿用 `foldot.board/1`。共享前请同步升级三端。用 `node examples/ridge-club.mjs --layout` 生成示例，或读[完整接入代码](README.md#follow-screen-layout)。

## 复核设计图层

在 main 版调用 `reviewDesignLayers(board, screenIds)`，传入关联同一份原始设计的一个或多个画框 ID。用 `plan.changes` 展示候选项，`plan.selected` 是没有警告的默认选择。用 `plan.preview(screenId, selected)` 获取修改前后的独立副本。确认后调用 `plan.apply(selected, keepLocal)`，一次写入并返回受影响的图层数。协作者改变画板后需要重新生成预览。

选择项使用本次预览的 ID。`requires` 指向必须同时接受的新父画框。删除默认不勾选，若要保留为本地图层，将对应的删除候选 ID 传入第二个参数。被锁定、隐藏或有依赖的内容会受到保护。碰撞提示会检查常见图形的轮廓，仍需人工确认。用 `node examples/ridge-club.mjs --review` 生成示例。

[接入代码](README.md#review-design-layers)

## 寻找图层空位

在 main 版使用 `plan.suggest(changeId)` 获取相对父画框的建议坐标。如果找不到可用位置，返回 `undefined`。将要移动的变更 ID 同时放入已选列表和第三个参数，调用 `plan.preview(screen, selected, placed)` 预览，再调用 `plan.apply(selected, keepLocal, placed)` 确认。第二个参数仍用于保留本地副本。开启布局跟随后，只对发生移动的坐标设置局部覆盖。

预览的 `highlights` 包含候选轮廓、与首个冲突图层相交的区域和父画框原点。也可以调用 `layerOverlap(a, b)` 比较同一坐标系中的两个图层。曲线采用采样，文字、图片及部分路径使用简化范围。需要用户检查最终效果。

[可运行的接入示例](README.md#find-space-for-a-layer)

## 从流程图生成原型

运行 `node examples/flow-prototype.mjs --zh` 生成示例，附加 `--screens` 可输出带原型的画板。加载示例后，调用 `planFlowPrototype(board, 'draft')`。通过 `sources` 读取按步骤排列的来源 ID，通过 `excluded` 查看跳过的关联数，通过 `preview` 渲染预览。确认后调用 `apply()` 一次写入并返回屏幕 ID。过期预览会报错，需要重新计算。

在当前开发分支，可以从任意一步调用 `prototypeStarts(board.get().shapes, selectedId)`。`starts` 列出可以起播的步骤 ID，`entries` 列出没有入线的上游入口。当前步骤可以起播时，`suggested` 保留当前步骤。选中末端时默认选用唯一入口。多个入口或无入口的回路需要用户选择，空列表表示没有可用路线。将选定的 ID 传给 `planFlowPrototype`。画板变化后重新计算两项结果。

从指定起点沿有向连线和直接链接前进，分支按连接顺序访问。循环和汇合只生成一份屏幕。同一起点和终点之间的不同连线标题各生成一个按钮。至少需要两个同页、可见、未锁定、未编组的便签和图形。可传入第三个参数 `ScreenDesign` 复用设计。保留现有 `sourceNote` 关系名，允许它指向流程图形。请同步升级三个仓库。

### 多个选择共用一个目标

构建 SDK 后运行 `node examples/flow-prototype.mjs --parallel --zh > press-options.foldot`。加上 `--screens` 可以直接生成四屏原型。第二屏有两个印刷按钮，都跳到第三屏。退回修改跳到第四屏。

`planFlowPrototype` 和 `prototypeFromNotes` 会折叠标题内连续空白，并去掉首尾空白。相同起点、终点和标题只生成一个按钮。如果没有带标题的连线，空白连线和直接链接合用一个默认按钮。超过 25 个字符的并行选项会显示序号和首尾摘要，原始连线保留全文。

`reviewPrototype` 优先按目标和上次生成的标题匹配按钮，剩余选项按布局顺序匹配。同时改名和重排时需要人工核对。自定义布局、被引用的按钮或空间不足可能阻止自动重排。旧画板只在确认应用后更新，数据格式保持不变。

### 长流程与屏幕查找

构建后运行 `node examples/press-run.mjs --zh` 获取 16 步示例。加载画板后调用 `planFlowPrototype(board, 'step-1')`，检查预览后再应用。按包含原图、连线、生成画框及复制图层在内的 50,000 个画板对象上限检查容量。宿主需要处理容量不足和预览失效。

长流程的预览支持按标题、画框名称和序号定位。播放中按 **G** 在当前流程范围内查找，纯数字按从 1 开始的位置跳转。搜索内容和播放历史不写入画板。屏幕编号超过两位时，旧校验器可能拒绝数据，请同步升级三个仓库。

### 跨画框生成原型

构建后运行 `node examples/studio-handoff.mjs --zh` 获取中文示例。加载画板，调用 `planFlowPrototype(board, 'draft')`。返回的 `containers` 列出源步骤所属的最外层画框 ID。规划器按实际布局排列屏幕，原步骤保留画框内的本地坐标。

`reviewPrototype(board, screenId)` 返回的 `connected` 列出尚未生成屏幕的可达步骤。选择需要追加的 ID，传给 `reviewPrototype` 的第三个参数，复核预览再调用 `apply()`。可新增的屏幕数取决于画板剩余容量。使用 `canPrototype(selection, ids)` 和 `prototypeSource(item, ids)` 校验嵌套步骤时，传入完整的 ID 映射。隐藏、锁定、编组的祖先和已生成屏幕中的内容不可作为来源。

演示时按命名流程导出可避免带出无关画框。全页导出会包含可见的源画框，手工跳回源画框的流程也会包含它。

## 从便签更新原型

在开发分支，调用 `prototypeUpdates(board, frameIds)` 检查准备导出的可见画框。只要导出范围包含某个原型的一屏，就会检查该组全部关联页面。每组需要关注的原型只返回一条 `PrototypeUpdate`。先检查 `unavailable`，来源被锁定等情况会导致无法比较。`changes` 是可应用的修改数，`connected` 是还没生成页面的可达步骤数，`kept` 是需要保留的差异数。

将返回的 `frameId` 传给 `reviewPrototype` 查看明细。由作者决定是否加入新步骤并应用修改。应用后重新计算演示范围。查看摘要和预览不会写入画板、撤销历史或演示文件。

在 main 版，`prototypeFromNotes` 的源便签需要存在于同一画板中。用 `prototypeSources(items, frameId)` 查找同组画框，通过各自的 `sourceNote` 获取便签 ID。调用 `reviewPrototype(board, frameId, additionalNoteIds)` 预览差异，最后一个参数可选。检查 changes 后调用 apply()，整次更新只需一次撤销。预览后画板内容发生变化时，需要重新生成预览再提交。[可编译示例](README.md#update-from-notes) · [Island pass](examples/island-pass.mjs)

## 把便签生成的原型交给别人

在 main 中将 至少两张同页、未锁定、未编组的便签和当前页的对象、连线传给 `prototypeFromNotes`，再用一次 `board.edit` 插入结果。生成的画框和按钮可以单独修改，一次撤销会移除全部新对象。原始便签保持不变。

宿主传入 `onExportHTML` 时收到全量可编辑文档。传入 `onExportPresentation` 时收到当前页可见画框的播放数据和重映射后的起点。也可直接调用 `presentationDocument`。演示文件仍能读取播放所需数据和原图。详见[示例代码](README.md#from-workshop-notes-to-an-offline-prototype)。

## 自定义连线规则

main 的 React 编辑器支持 `connectionRule`。创建连线、拖动任一端点和反转方向时，回调收到起点、终点、同页其他连线和被修改的旧连线副本。返回提示文字可拒绝此次操作，返回 undefined 允许提交。也可在自定义命令中调用 `connectShapes`，传入同一规则和可选的 edgeId。

运行示例，按 L，从 Beta rollout 连接到 User interviews，宿主会提示形成循环。规则只检查本机连线操作，不覆盖直接写入、导入、粘贴、原型跳转或远程合并。离线编辑合并后仍需复核业务约束。[查看完整示例](README.md#diagram-connection-rules)。

## 命名原型流程

在顶层画框设置 `flowName`，主分支的 Player 会提供流程切换。调用 `prototypeFlow(shapes, start)` 查看参与流程的画框及方向键可以访问的屏幕。只作为弹层打开的画框不会打断正常翻页。

`presentationDocument(board.get(), pageId, startId, 'flow')` 导出单条流程，起点无效会报错。第四个参数省略时仍导出整页。播放时使用返回的 initial 和 flowOnly。在线查看链接的起点不限制访问范围。[示例代码](README.md#named-prototype-flows) · [夜航渡轮](examples/night-ferry.mjs)

## 原型过渡

main 允许在对象的 interaction 上为 navigate、overlay 和 swap 配置 transition。时长取 50 至 2,000 毫秒的整数，支持三种缓动。即时跳转沿用原来的 to 关系。判断是否为弹层请用 isOverlay，usesDestination 还包括带动效的普通跳转。键盘导航与减少动态效果模式即时切换。[类型和接入示例](README.md#prototype-transitions)

### 智能动画

主分支的 navigate 动作支持 `effect: 'smart'`。同一嵌套位置、同类型且在同层内名称唯一的图层可以在两个画框之间移动、缩放、旋转、调整不透明度和实色。用 `linkedFrame` 准备可撤销的一组编辑，`matchPrototypeLayers` 读取配对结果。播放独立演示时，除了 initial 和 flowOnly，也要把返回的 layerKeys 传给 Player，用匿名编号匹配。详见[接入示例](README.md#smart-animate)。

## 原型变量与条件跳转

在 main 运行 `npm run build` 和 `node examples/pulp.mjs > pulp.foldot`。打开[果汁店示例](examples/pulp.mjs)，选择两种不同的口味，同一张定制页会把你带到不同的取餐台。

用 `board.createVariable('Tickets', 1)` 建立数字变量，返回值是绑定使用的 ID。通过 `updateVariable` 改名或调整同类型初值。调用 `removeVariable` 会一并清除相关绑定和条件跳转，可以撤销。

把 `variables={data.variables}` 传给 Player。使用演示数据时，传演示文档中重新编号的变量。每次点击最多按顺序执行 16 个变量操作，再对最终值做最多 16 个条件判断。匹配时进入 `to`，否则进入 `condition.otherwise`。两者指向同页不同画框。`displayVariable` 将值显示在标签中。`onValuesChange` 在初始化和数值变化时收到独立的 Map 副本。返回上一步保留选择，重新开始或切换流程重置选择。访客操作只影响自己的播放器。见[完整 React 示例](README.md#prototype-variables)。

在 main 中，可用 `reconnect(board.get().shapes, sourceId, 'otherwise', frameId)` 调整条件跳转的备用目标。拖到子对象时选取该对象所在的顶层画框。用一次 `board.edit` 提交非空结果。两个目标都可见时，`vector` 同时输出实线和虚线。

## 注册自定义文件格式

主分支的 Foldot 接受 `importers={{metric: readMetric}}`。键为不带点的小写扩展名。拖放文件和 `editorRef.current?.insertFile(file)` 共用同一读取器。读取器可同步或异步返回 DocumentData 或 `foldot.board/1`，由编辑器校验对象关系、生成新 ID、选择来源页并一次性插入。整个导入可以一步撤销。[完整 React 示例](README.md#custom-file-importers) · [可运行的组件读取器](examples/extension.tsx)

加载过程中切换目标页面会取消插入。单文件上限为 32 MiB，.foldot 保留给原生格式。只加载可信读取器，按业务格式校验内容并限制解析后的数据规模。用 FileImportError 返回可公开的纠错提示。只想读取数据时可调用 `readBoardFile(file, importers)`。

## 选区颜色

在 main 调用 `selectionColors(board.get(), ids)`，按当前画框的实际配色汇总选区及其子图层。每种颜色返回去重的 layerIds、可绑定为共享样式的 styleTargets、已有样式和实例的数量。可把 styleTargets 传给 `board.saveColor`。调用 `recolorSelection(board, ids, {'#112233': '#ffeebb', '#ffeebb': '#112233'})` 同时互换两种颜色，返回改动的图层 ID，一次撤销即可恢复。

局部替换会解除受影响的颜色样式关联并保留色板。实例保留其他联动属性。隐藏、锁定、折叠分支下的对象、图片、表格、扩展组件以及已被实例引用的原件会跳过。[React 和 TypeScript 示例](README.md#selection-colors)

## 多步操作与复合条件

用 `orderedAssignment` 组合赋值、加减或布尔切换。用 `branchCondition` 设置全部满足（all）或任一满足（any），匹配时进入主目标，否则走备用目标。读取已有文档可用 `assignmentSteps` 和 `conditionTests`。自定义播放器需检查 valid，再一次应用 writes 中的全部值。某一步失败时不会提交部分结果。作者可在 Player 开启 inspectVariables 试填值，默认关闭。详见[可编译的接入示例](README.md#ordered-actions-and-compound-conditions)。

## 线型和键盘操作

在 main 版滚动 **Line style** 面板时，顶部保留当前样式的预览。预览沿用连线的颜色、线型和端点几何。为容纳两端标记，样本线宽最多显示 4 像素。输入框和导出使用实际线宽。多选样式不一致时不显示单一预览。宿主沿用原有的 CSS 入口和文档格式即可。

用 `board.update(edge.id, { dash: 'dash-dot', weight: 3, stroke: '#008575', arrowheads: 'both' })` 设置双向点划线。直线、贝塞尔曲线和折线共享这些样式。箭头独立绘制，保持实线。详见[可用选项](README.md#wire-styling-and-keyboard-access)。

宿主命令可设 `paletteOnly: true`，仅加入快捷命令面板。在 main 版，问号打开离线帮助中心，F1 直达快捷键。搜索在编辑器内完成，查询词和画板内容都不会发送给搜索服务。F2 为编辑器内可见的控件显示快捷字母，包括宿主注册的按钮。

## 选择相似连线

用 `matchesConnector(source, other, by)` 比较两条线。默认比较完整外观，包括颜色、线宽、线型和两端标记。也可以单独比较 stroke、weight、dash、tips 或 routing。比较函数只判断样式，页面、可见性和锁定状态由 `editor.selectWires` 筛选。用 `styleConnectors(board, ids, {weight: 3.25})` 可以批量设置小数线宽。[可编译示例](README.md#select-matching-connectors)

## 批量编辑连线

在 main 版用 `editor.selectWires(ids)` 选择当前页的连线，`editor.wireSelection` 读取当前选区，`onWireSelectionChange` 接收 ID 列表。连线选区与原有对象选区分开。用 `editor.focusSelection()` 查看所选连线及端点对象。

`connectorStyle(wires)` 返回共同的显示值。混合值或空选区返回 undefined。用 `styleConnectors(board, ids, patch)` 提交要修改的字段并获取实际变更的 ID。显式传入 undefined 会删除该属性，所以请只传需要修改的字段。传入 'swapTips' 可逐条交换起止标记。SDK 按传入的 ID 工作，可跨页。无效 ID、非连线对象、隐藏或锁定的线及端点不可见的线会跳过。一次提交可以一次撤销。[可编译示例](README.md#edit-multiple-connectors)

## 单独设置连线两端的样式

main 版用 `startTip` 与 `endTip` 分别设置起点和终点。可选值由 `wireTips` 提供，包括 none、open、arrow、triangle、diamond、circle、bar。用 `wireEnds(wire)` 读取实际样式。未设置的端点沿用 `arrowheads` 预设，显式设置 none 会隐藏该端标记。把两个独立属性设为 undefined 可恢复预设。交换标记保留关系方向，反转连接后标记跟随新的起点和终点。[可编译示例](README.md#style-each-end-of-a-connector) · [线路图](examples/rail-services.mjs)

## 分别调整行距和列距

在本开发分支构建后运行 `node examples/grid-order.mjs --zh --spaced > spaced.foldot`。[示例](examples/grid-order.mjs)先交换「装订」和「上墨」，然后把列距设为 72，行距设为 48。

~~~ts
import { gridOrder, type Board } from '@foldot/react'

export function setGap(board: Board, ids: ReadonlySet<string>, axis: 'horizontal' | 'vertical', gap: number) {
  const grid = gridOrder(board.query().filter(s => ids.has(s.id)))
  if (!grid || grid.ids.length !== ids.size) return
  const changes = grid[axis].edits(gap)
  if (changes.length) board.edit(changes)
}
~~~

先检查编辑权限和父级是否为自由布局。`gridOrder` 返回的 `horizontal` 和 `vertical` 各自提供间距 `gap`、起始边缘 `edge` 和位置修改 `edits(value)`。间距保留两位小数，同一方向有多个间距时返回 `undefined`。横向以每行第一张卡片为锚点，纵向固定首行，按上一行旋转后最低的底边计算。修改一个方向会保留另一个方向的所有间距。负值、非有限数、坐标越界和无变化都返回空数组。连续调整两个方向时，每次提交后重新读取选区。

## 网格换位

在当前开发分支构建后运行 `node examples/grid-order.mjs --zh > studio.foldot`。加入 `--ordered` 可输出换位结果。[印刷工作室示例](examples/grid-order.mjs)交换「装订」和「上墨」。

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

`gridOrder` 接收同一自由布局父级内的对象。每行顶边对齐，各行从相同的左边缘开始，末行允许少放几个。按旋转后外接框计算，支持不等间距，不能重叠。可先用 `gridSelection` 整理不规则选区。

索引从零开始。`destination(x, y)` 按父级坐标和原始位置判断落点，间距中点是相邻位置的分界。`neighbor(i, side)` 接收 left、right、top 或 bottom，到边界返回 -1。`move(id, to)` 交换两张卡片，返回位置变动，保留各处间距。不同尺寸可能让后续卡片或整行顺移。宿主需检查周围对象、父级布局和权限。协作者修改时取消预览，松手后一次提交并重新计算。

## 拖动换位

构建当前开发分支后，运行 `node examples/reorder.mjs --zh > reorder.foldot` 生成[小刊物示例](examples/reorder.mjs)。加上 `--vertical` 可生成竖排，加上 `--ordered` 可直接查看整理结果。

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

`linearOrder` 使用父级坐标识别同一自由布局中互不重叠的一行或一列，支持旋转和不等间距。返回的 `ids` 按视觉顺序排列。向 `move` 传入对象 ID 和从零开始的最终位置，得到受影响对象的新坐标。各处间隔保持原值，图层层级、评论和连线关系不变。

拖动时使用开始时的布局，调用 `destination(id, delta)`，传入沿排列方向移动的画布距离，反向为负。对象不存在或距离无效时返回 -1。目标无效或位置不变时不产生编辑。宿主负责检查父级布局和编辑权限。协作者改动时取消预览，松手时一次提交。

## 在画布上调整间距

构建当前开发分支后，运行 `node examples/spacing.mjs --zh > spacing.foldot` 生成[三步示例](examples/spacing.mjs)。加上 `--vertical` 可生成竖排，加上 `--compact` 可生成间距为 36 的版本。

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

`linearSpacing` 使用父级坐标识别等间距的一行或一列，返回方向、首个图形的尾边坐标和统一间距。`edits` 仅返回位置变化的对象。宿主负责检查父级可见性、编辑权限和自由布局。画板变化后先重新计算，再提交。间距不等时可使用 `selectionSpacing` 指定方向。

## 整理流程

构建当前开发分支后运行 `node examples/press-layout.mjs --zh > press-layout.foldot`，可生成包含两条分支、汇合点和锚定评论的[印制间示例](examples/press-layout.mjs)。加上 `--arranged` 可直接生成按默认间距整理后的版本。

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

`planFlowLayout` 读取当前快照，按需调用 `previewSVG()` 生成预览。确认 `changed`、`bounds` 和 `overlaps` 后再调用 `apply()` 并检查返回结果。画板变化后需要重新计算。若与同层可见对象重叠，可用 `findSpace: true` 重新规划，或让用户明确同意后调用 `apply({ allowOverlap: true })`。

至少选择同一自由布局内的两个可编辑对象。方向可用 `right`（默认）、`down`、`left`、`up`。步骤和分支间距范围为 0 至 2,000，默认为 100 和 64。间距计算考虑旋转后的外接框，找空位时沿单轴整体平移。连线交叉和溢出的文字仍需人工检查。应用时只提交一次坐标变更，保留连线、回路和评论锚点，可一步撤销。

## 按连接关系选择

构建 SDK 后运行 `node examples/parcel-paths.mjs --zh > parcel-paths.foldot`，可生成带分叉、汇合和额外开票支线的[中文示例](examples/parcel-paths.mjs)。

~~~ts
import { connectedSelection, type Board, type EditorHandle } from '@foldot/react'

export function highlightDelivery(board: Board, editor: EditorHandle) {
  const result = connectedSelection(board.query(), ['order', 'reader'], 'between')
  if (result.wires.length) editor.selectWires(result.wires)
  return result.distance
}
~~~

`connectedSelection` 读取快照，返回步骤 ID、连线 ID 和可选的最短连接数，不写入画板。可用 `editor.select(ids)` 选择步骤，或用 `editor.selectWires(wires)` 只选择命中的连线。画板变化后重新查询。

默认 `all` 选择整个连通区域。`upstream` 和 `downstream` 按连线存储方向查找上游、下游，`neighbors` 只走一条线。`between` 需要两个不同步骤，不区分方向，两次广度优先遍历可找出所有同样短的路径和并行连线。无路径时返回空结果。同页可编辑画框中的便签和图形可参与。跳过隐藏、锁定、编组和原型生成图层，忽略隐藏或锁定连线及直接原型跳转。结果按图层顺序返回。

## 接入独立流程

构建 SDK 后运行 `node examples/dispatch-review.mjs --zh > dispatch-review.foldot`，加上 `--joined` 可直接接入两条寄送分支。[示例源码](examples/dispatch-review.mjs)

`connectorFlowCandidates` 返回目标连线所在页面内可用的独立流程。每个流程包含卡片和内部连线的 ID、能到达所有步骤的入口，以及没有后继的终点。隐藏或锁定的连线也参与完整性检查。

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

检查 `plan.ok`，展示 `plan.previewSVG()`，确认后再调用 `plan.apply()`。省略 `exitId` 时所有终点都会接到原目标，也可只选一个终点。闭环没有自然终点，需要明确指定出口。设置 `keepPosition: true` 时只改连线，不能整体移动的布局默认采用这种方式。否则 `percent` 在 5 到 95 之间指定位置，`shifted` 表示为避让而平移。内部连线、文字和评论保持原有标识。宿主规则逐条检查新连线和其余提案，全部通过才一次提交。过期预览不会写入。画板格式保持不变。

## 把已有便签接入流程

构建 SDK 后运行 `node examples/print-check.mjs --zh --joined > proof.foldot`。去掉 `--joined` 即可在画板里练习拖入。[示例源码](examples/print-check.mjs)

用 `connectorStepCandidates` 读取可选的便签和图形。把选中的 ID 作为 `existingId` 传给 `planConnectorStep`，省略 `kind` 和 `text`。复核预览后调用 `apply()`。原有对象和前段连线保持 ID，只有后段连线是新对象。文字、富文本标记、样式和评论锚点都会保留。两段连线都经过宿主规则检查，一次撤销就能恢复原图。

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

候选对象限同一页可见、未锁定、未编组的独立便签或流程图形。已连线、有直接导航、属于组件或原型生成图层的对象除外，隐藏连线也计入。共享自动布局里的同级对象可以在对话框里重排，其他自动布局内的卡片需先移出。复核扩容和避让提案后再提交。画板过期或规则拒绝时，原图保持不变。数据格式不变。

## 保留手动调整的连线

在本开发分支打开[印刷路线](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/print-routes.foldot)，用同一张 Review 卡片分别预览移动与移除。查询目标和生成预览时都传入 `routePoints`。省略参数时，SDK 仍按原有行为排除手动路线。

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

先检查 `plan.ok`，比较 `previewSVG()` 和 `points`，用户确认后只调用其中一个方案的 `apply()`。画板一旦更新，两个方案都会过期。`RoutePointReview` 提供模式 `mode`、总数 `total` 和被覆盖的点数 `covered`。编辑器默认使用 `'keep'`。如需比较重置后的路线，用 `'reset'` 重新生成方案并单独确认。宿主的连线规则仍通过规划函数传入。

原来的两段线按行进顺序合并，目标连线按选定位置拆开。手调的贝塞尔弯曲手柄转换为途经点。未被图形遮住的点保留页面坐标，点之间的曲线重新计算。保留途经点的线段采用手动布线。预览会提示被覆盖后将移除的点数。如果单条线超过 32 个点，或存在被自动布线等设置隐藏的控制点，保留方案会被阻止。重置只清除本次改动连线上的手调点。

## 移动已连接的步骤

在本开发分支打开[订单示例](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/order-prototype.foldot)，把 Inspect 拖到 Pack → Dispatch 这条连线上。React 宿主可以按连线 ID 指定目标，先显示预览，再由用户确认调用 `confirm`。检查返回值，画板变化后重新生成方案。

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

每个 `StepDestination` 包含连线 ID、两端名称和标签。规划时会检查目标连线及关联原型按钮。自由布局可指定 `percent`（5 至 95），自动布局用 `slot` 指定从起点算起的第几个间隙。原位置接回去，新位置接入两条线。每条线保留 ID、标签和起点样式，终点端口与箭头跟随目标。确认时，宿主规则逐条检查改动后的整组连线。任一规则拒绝或预览过期都不会提交此次移动。

仅处理一条入线和一条出线的步骤。自动布局内限同一画框。需先处理隐藏分支、锁定对象移位或自定义导航。原型画面位置、内容和编号不变。符合条件的三个按钮随流程更新，一次撤销恢复。

## 移除步骤并重新连接

在本开发分支打开[发货流程](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/shipping.foldot)，选中 Pack。按 **Shift + Delete** 或 **Shift + Backspace**，预览 Inspect → Ship。宿主可以显示同一张 SVG，把 `confirm` 绑定到确认按钮。

~~~ts
import { planStepRemoval, type Board, type ConnectionRule } from '@foldot/react'

export function previewRemoval(board: Board, rule?: ConnectionRule) {
  const plan = planStepRemoval(board, 'pack', { rule })
  if (!plan.ok) return { message: plan.reason }
  return { svg: plan.previewSVG(), confirm: plan.apply }
}
~~~

预览只在本地生成。用户确认时，`apply()` 才调用连线规则。`previous` 是原入线，`wires` 排除原来的两条线。提交失败时显示 `reason`，画板变化后重新预览。保留入线的 ID、起点端口和样式，沿用出线的终点端口与结束标记。一次撤销恢复整个操作。

只处理一条入线、一条出线的可见步骤。先解决标签冲突、重复路线和锁定对象移位问题。如果关联原型的按钮仍与流程对应，按钮会跳过该屏，`detachedScreen` 标明保留在画布上的原画面。原型起点、多原型共用的步骤和自定义导航需单独核对。

## 从选中节点查找连线

本开发分支的[印刷流程](https://github.com/foldot/foldot/blob/feat/prototype-from-flow/examples/choice-links.foldot)有两条路线指向同一个印刷页面。用连线 ID 区分它们。调用 `stepConnections(shapes, stepId)`，先列出出线（`after`），再列出入线（`before`）。每个 `StepConnection` 包含 `direction`、`edgeId`、`peerId`、`peer` 和 `label`。连线、端点或所属画框被隐藏或锁定时，该连线不参与选择。

~~~ts
import { stepConnections, planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

function previewStockCheck(board: Board, rule?: ConnectionRule) {
  const routes = stepConnections(board.get().shapes, 'review')
  const rush = routes.find(item => item.edgeId === 'rush')
  if (rush) return planConnectorStep(board, rush.edgeId, { text: 'Check stock', rule })
}
~~~

列表只提供候选项。检查方案是否可用，展示预览并在确认时调用 `apply()`。协作者修改画板后，重新查询列表。原连线消失后请用户重新选择。若已关联原型，可将新节点 ID 作为新增步骤传入 `reviewPrototype`，单独核对屏幕和跳转变化。

## 沿连线插入步骤

在 main 版可先调用 `planConnectorStep` 预览。把编辑器使用的连线规则一并传入。

~~~ts
import { planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

export function insertReview(board: Board, edgeId: string, rule?: ConnectionRule) {
  const plan = planConnectorStep(board, edgeId, {
    kind: 'diamond', text: '是否通过？', percent: 45, rule,
  })
  if (!plan.ok) return plan
  return plan.apply()
}
~~~

`percent` 的范围为 5 到 95，默认取 50。预览不写入画板或撤销历史。`card` 使用父画框内的局部坐标，`preview` 使用页面坐标展示起点、终点、候选图形和两段连线。`shifted` 表示为避免遮挡而移动了候选图形。自由布局保持原对象的位置。自动布局会按图层顺序重新排列。

确认时调用 `apply()`，也可用 `apply(name)` 提交最终名称。两段连线会分别交给规则检查，每次都能看到另一段提议的连线。前段保留原始 ID、标签和元数据。原有外侧连接点留在对应端点。两段沿用线型、粗细、颜色、标记与路由类型。弧度参与定位，插入后曲线重新计算。新图形覆盖的途经点会移除，其余手动途经点重新换算。若画板已变更，需重新生成预览。拒绝时返回 `{ ok: false, reason }`。成功时新图形和两段连线一次写入、一次撤销。

## 预览连接目标

在当前开发分支中，从普通流程图形的连接点拖到空白处，可以在落点预览下一步。换成其他流程图形时沿用起点尺寸和外观，便签与流程图形之间切换时使用目标工具的默认值。悬停和键盘预览只在本地显示，确认时才调用宿主的 `connectionRule`，把新对象和连线一起提交。自动布局容器可能重新排列子项。宿主接口和文档结构保持不变。

## 创建图形时选择连线路径

本开发分支的快速创建和拖放面板都能预览路径。**Alt/Option + 1、2、3** 分别选择直线、贝塞尔曲线、折线。点击路径旁的线型样例或按 **Alt/Option + 4** 切换线型。可见入线样式一致时，沿用其路径、线型、颜色、粗细和两端标记。添加同级分支时沿用对应分支的样式。没有入线或样式不一致时默认使用实线贝塞尔曲线。用线型菜单或 **Alt/Option + 0、8、9** 分别重置样式、恢复入线样式或互换两端标记。

向 `connectShapes` 和 `reviewQuickLinks(...).plan` 的选项传入 `...incomingConnectorStyle(board.query(), fromId)` 可沿用入线样式，也可以用 `stroke`、`weight`、`startTip`、`endTip`、`routing` 和 `dash` 单独覆盖。提交时宿主规则会收到指定的样式。改接已有线的端点时保留原样式。实线、点线、短虚线、虚线、长虚线和点划线分别对应 `solid`、`dotted`、`short-dash`、`dashed`、`long-dash` 和 `dash-dot`。新建实线时省略默认值。

宿主可通过 `connectionRule` 的可选字段 `routing` 和 `dash` 检查本次操作实际使用的路径和线型。例如 `({ routing }) => routing === 'straight' ? '请选择曲线或折线' : undefined`。预览不会调用规则。拒绝创建时，图形和连线都不会写入文档。重连时报告保留的路径，旧连线缺少路径时按 `curve` 处理。样式修改、导入和远程更新不受这个回调约束。

## 四向快速创建

开发分支支持在编辑标签时直接点工具栏的箭头续画、切换下一形状，或在只有一条入线时新增同级分支。便签可直接新增独立便签。按钮和快捷键共用文本合并与连线校验逻辑。宿主通过 `connectionRule` 拒绝新连线时，已提交的标签会保留。嵌入容器变小时，当前标签会留在可视区，缩放比例不变。工具栏状态只保存在当前编辑器中。

在 main 版选中一个未锁定的图形或便签，悬停连接点查看预览。点击可新增独立便签或打开相连图形选择器。**Alt/Option + Shift + 方向键** 指定方向，触屏可点选区工具栏里的 **Quick create**。在 **Shapes and lines → More shapes** 打开形状库。

当前开发分支在编辑便签或图形文字时也保留四边连接点。点击可保存文字并继续创建，拖动可指定落点。保存文字发生冲突时，画板保留可复制的草稿并取消接线。按 **Alt/Option + B** 可用中英文名称或别名搜索形状、线条和连接器，搜索内容仅保留在当前编辑器中。在窄屏或较矮的窗口里选完工具后，形状库会自动收起。

预览和最近使用的四个形状仅保留在当前编辑器实例。创建相连图形时，宿主的 `connectionRule` 会先收到目标对象和起点信息。规则通过后，新图形和连线一次写入、一次撤销。新对象继承尺寸和外观，名称留空，重复在同侧创建时会寻找相邻空位。独立便签不产生连线。文档契约与 CSS 入口不变。

## 在选中的线段上插入

传入当前页的 `diagramPaths` 结果和页面坐标。先判断指针是否点中了连线，再调用 `nearestWirePoint`。它沿采样路径找到最近点，返回 `x`、`y`、从起点量起的未取整百分比 `percent`，以及局部线段是否偏竖直的 `vertical`。零长度路径或无效坐标返回 `undefined`。距离相同时选最先经过的部分。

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

先展示计划，用户确认后在成功的计划上调用 `apply()`。路径多次经过同一坐标时，途经点仍按行进顺序分配。构建 SDK 后运行 `node examples/kiln-route.mjs --zh > kiln-route.foldot` 可生成[中文示例](examples/kiln-route.mjs)。画板格式不变。

## 在自动布局中插入步骤

在 main 版对横排、竖排或换行网格调用 `planConnectorStep(board, edgeId, { slot: 1, kind: 'rect', text: '团队评审', expandFrame: true, rule })`。嵌套对象按最近共同画框中的直属分支排序。`slot` 从连线起点一侧的第一个可见间隙开始计数。省略时由 `percent` 映射到间隙。

检查 `plan.layout` 中的 `mode`、`frameId`、`slot`、`slots`、`before`、`after` 和 `requiresExpansion`。自适应画框重新测量内容，填充项目共享剩余空间。默认拒绝扩大固定尺寸的画框并返回建议的布局。显式传入 `expandFrame: true` 可预览扩大后的尺寸。宿主确认后调用 `plan.apply()` 才会写入。若还需要扩大外层画框，使用下面的独立选项。

构建 SDK 后运行 `node examples/studio-lane.mjs --zh` 可输出中文示例画板。

## 文字适应图形

构建后运行 `node examples/shape-labels.mjs --zh` 生成审稿台示例。用 `board.update('decision', { fitText: true })` 开启适应模式。将 `projectScene` 投影后的对象传给 `shapeLabelLayout`，可读出本地文字区域、实际字号、行高、各行文字与原文 UTF-16 起始位置，以及 `truncated` 标记。空标签或未开启适应时返回 undefined。

八种图形支持该选项。清除属性可回到原排版。关联实例可设置 false 覆盖源图层的适应模式。布局最多检查 4,096 个字素，通常缩小到 6 个画板单位为止，设置字号小于 6 时保留原字号。极小图形可能放不下一行。全文、富文本标记、关联样式和字号保持不变。不同设备的字体可能改变换行结果，服务端使用估算宽度。多人使用前请同步升级三个仓库。

## 原地换形

构建后运行 `node examples/change-shape.mjs --zh` 生成审稿流程。加上 `--decision` 可查看换形后的图谱。调用 `changeShapes(board, ['review'], 'diamond', rule)` 将矩形改为菱形。`diagramKinds` 列出支持的八种流程图形。可同时传入多个对象 ID，成功返回 `changed`，一次撤销可恢复整个批次。

换形保留对象 ID、位置、文字、样式、评论及关联。多边形与星形之间保留边数，仅星形保留内半径。可选的 `ConnectionRule` 会看到同批变更后的两个端点，拒绝时整批取消。预览不会触发规则。锁定、隐藏、组件、关联副本、拥有副本的源图层和模板槽位不能直接换形。

沿用 `foldot.board/1`。多人协作使用绑定文字样式的多边形之前，请同步升级 Canvas、SDK 和 Server，旧版本可能拒绝这类样式关联。

## 预览嵌套画框的尺寸变化

在 main 版中，`expandFrame` 仍然只允许扩大共同的自动布局画框。宿主可以单独传入 `expandAncestors: true`，让规划器计算需扩大的外层画框。

~~~ts
import { planConnectorStep, type Board, type ConnectionRule } from '@foldot/react'

export function previewNestedStep(board: Board, edgeId: string, rule?: ConnectionRule) {
  const plan = planConnectorStep(board, edgeId, {
    kind: 'rect', text: '团队评审', expandFrame: true, expandAncestors: true, rule,
  })
  if (!plan.ok) return plan
  return {
    svg: plan.previewSVG(),
    changes: plan.layout?.frameChanges ?? [],
    confirm: () => plan.apply(),
  }
}
~~~

`frameChanges` 由内向外列出受影响的画框。每项有 `frameId`、`before`、`after` 和 `resize`。后者为真时需要改写尺寸，为假时尺寸由自适应或填充规则重新计算。即便共同画框的 `requiresExpansion` 是假，也请检查全部变化。先显示清单，用户确认后调用 `confirm()`。若其他编辑者已改动画板，需要重新预览和确认。调用 `plan.previewSVG(name)` 可复用整页的避障和端点分配结果，预览只绘制局部图形。

外框扩展后会与页面上的其他顶层对象产生新重叠时，`layout.clearance` 会列出画框标识、预览边界、相交对象的标识与边界。若可向反方向扩展，还会给出位移 `offset`。编辑器要求用户确认位置。SDK 默认保持原位。若希望避让，保留原选项并加上 `avoidOverlap: true` 重新规划，核对 `layout.clearance.moved` 和预览，再提交。无可用位移时该请求会被拒绝。扩框仍需单独授权。

检测范围是当前页可见顶层对象的外接矩形，不计已有重叠、连线与评论。画框可以沿一个或两个方向反向扩展。超出父框的内容需要另行检查。给下方命令加上 `--neighbor` 可生成带日历的示例。

构建 SDK 后运行 `node examples/release-stack.mjs --zh` 可生成中文示例。文档格式和服务端存储方式不变。

## 连续输入

在 main 的 React 编辑器中用 **⌘ Enter** 或 **Ctrl Enter** 连续输入。普通便签独立创建。矩形、椭圆和内置多边形会把新图形与连线一起提交给宿主的 `connectionRule`。规则拒绝时，原图形上刚提交的文字仍然保留。[键盘操作](https://github.com/foldot/foldot/blob/main/docs/guide.md#keep-typing)

## 创建目标和连线

在 main 版，`connectShapes(board, source.id, target, options)` 的第三个参数可以传入新图形。图形和连线会一次写入、同步和撤销。目标需要使用新 ID，并与起点同页。父画框存在时使用画框内的相对坐标。宿主规则拒绝连接时，两者都不会写入。连接已有对象或修改已有连线时仍传目标 ID。[可编译示例](README.md#connect-to-a-new-shape) · [画板操作](https://github.com/foldot/foldot/blob/main/docs/guide.md#connect-to-a-new-shape)

## 自定义轮廓位置

在 main 版，`ConnectionPort` 可使用边名或 `{u,v}` 对象。两个数均在 0 到 1 之间，按未旋转图形的宽高归一化。用 `nearestConnectionPoint` 把画布指针坐标映射到最近轮廓，`connectionPort` 可从同一位置得到投影坐标和朝外的单位向量。已有的连接规则可按字符串或对象区分两种落点。传入 null 解除单端固定。[接入示例](README.md#connect-anywhere-on-a-shape) · [混音台示例](examples/signal-flow.mjs)

## 固定连线端点

在 main 版的 `connectShapes` 调用中使用 `fromPort` 和 `toPort` 指定对象自身的 top、right、bottom 或 left 边。传入已有 edgeId 时，省略选项保留同一端点的固定边，显式传 null 解除固定。换对象时默认重选，反向时两边对调。连接规则可读取拟使用的两条边，拒绝时不会新增撤销记录。

用 `connectionPorts` 查询投影后对象的四个落点及朝外方向，或用 `connectionPort` 查询单个位置。[可编译示例](README.md#connect-from-a-side)和[Review loop 源码](examples/review-loop.mjs)需要配套的 main 版本。

## 自动避障

在 main 上使用 `connectShapes(board, from, to, { routing: 'curve', autoRoute: true })`，或用 `board.update(id, { autoRoute: true })` 开启。编辑器对新建曲线和折线默认开启。SDK 创建函数需要显式开启。将当前页可见物体的投影坐标传给 `diagramPaths`。结果中的 `detour` 在无需绕行时为 undefined，绕行时为临时拐点列表，受阻时为 null。请直接渲染 `d`，避免把临时拐点写入画板。[接入示例](README.md#automatic-connector-routing)需要配套的 main 版本。

## 途经点和沿线标签

在 main 上，`waypoints` 保存 1 至 32 对坐标，原点为两端落点的中点。`diagramPaths` 返回途经点和各段可插入新点的位置。用 `wireOffset` 将画布坐标转换为偏移，用 `wireLabelPercent` 将指针位置投影到连线上。`labelPercent` 是从起点量起的整数百分比，范围 5 至 95。反向时会同步翻转点序和标签位置。删除途经点属性会恢复单弯曲线。多个点作为一组同步，离线同时修改同一组点时需要协调。[可编译示例](README.md#waypoints-and-labels)需要三端配套的 main 版本。

## 贝塞尔连线

用 `board.update(edge.id, { bend: -44 })` 调整曲线中点。横向连线正值向下，纵向连线正值向右，单位是画布坐标。零值固定在正中，设成 `undefined` 恢复自动分流。直线和折线会保留这个值。编辑器、播放器和 SVG 导出使用相同的路径计算。外部应用可用 [diagramPaths](README.md#editable-diagram-paths) 获取每条连线的路径、端点和标签坐标。可运行[印刷审稿示例](examples/print-desk.mjs)生成对应画板。协作时请一起升级编辑器和服务端。

默认连接线使用三次贝塞尔曲线和圆角开放式箭头。旧文件保留原扩展名时可用 `readBoardFile` 导入。新文件和选区使用 .foldot，图谱契约是 `foldot.board/1`。
