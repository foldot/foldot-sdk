import { reviewQuickLinks } from './quick-link';
import { nearestConnectionPoint } from './perimeter';
import { PointFields, QuickPins, type PortKey } from './quick-pins';
import { QuickLinkPicker, QuickPath, QuickPattern, lineShortcut, type QuickLinkRoute } from './quick-link-picker';
import { FrameOverlay, GridDialog } from './grid-dialog';
import { gridStops } from './layout-grids';
import { Rulers, GuideDialog } from './rulers';
import { snapGuide } from './guides';
import { ShapeShelf } from './shape-shelf';
import { canExtendFlow } from './bulk-create';
import { BulkDialog } from './bulk-dialog';
import { SimilarDialog } from './similar-dialog';
import { Filter as ListFilter } from 'kubai-icons-react/line';
import { managedFrameLayer } from './move-to-frame';
import { FrameMoveDialog } from './frame-move-dialog';
import { RenameDialog } from './rename-dialog';
import { TextCursorInput } from 'kubai-icons-react/line';
import { Scaling } from 'kubai-icons-react/line';
import { MatchSizeDialog } from './match-size-dialog';
import { AlignStartVertical as AlignHorizontalJustifyStart } from 'kubai-icons-react/line';
import { positionUnits, planAlignment, type AlignmentReference, type AlignmentOptions } from './alignment';
import { alignActions, AlignmentTools, alignmentViewport } from './alignment-tools';
import { Tags } from 'kubai-icons-react/line';
import { ConnectorLabelDialog } from './connector-label-dialog';
import { LayersPlus as CopyPlus } from 'kubai-icons-react/line';
import { RepeatDialog } from './repeat-dialog';
import { checkCopyRules, copyFamily, copyRoots, copyStep, type CopyStep } from './repeat-copies';
import type { ChoiceRename } from './flow-choices';
import { ChoicesDialog } from './choices-dialog';
import { ListTree, Cable } from 'kubai-icons-react/line';
import { SequenceDialog } from './sequence-dialog';
import { Grid3x3 as Grid3X3, ListOrdered } from 'kubai-icons-react/line';
import { shapeLabelLayout } from './label-layout';
import { changeShapes, canChangeShape, withKind, isStepKind } from './change-shape';
import { isDiagramKind as diagramShape, canDisplayVariable } from './contract';
import { FramedStepDialog, type FramedPlan } from './framed-step-dialog';
import type { StepOrder } from './step-layout';
import { outsideFrame, planFramedStep } from './framed-step';
import { StepDialog } from './step-dialog';
import { ConnectedDialog, connectionScopes } from './connected-dialog';
import { connectedSelection, type ConnectedSelection, type ConnectionScope } from './connected-selection';
import { Network as ConnectedIcon } from 'kubai-icons-react/line';
import { FlowDialog } from './flow-dialog';
import { connectorFlowCandidates, planConnectorFlow, type FlowInsertion } from './insert-flow';
import { stepDropTarget, previewStepDrop, type StepDrop } from './step-drop';
import { StepButton } from './step-button';
import { stepConnections, type StepKind } from './insert-step';
import { RemoveStepDialog } from './remove-step-dialog';
import { MoveStepDialog } from './move-step-dialog';
import { stepDestinations } from './move-step';
import { DiagramFlowHorizontal as BetweenHorizontalStart, GitMerge, Waypoints as MoveStepIcon } from 'kubai-icons-react/line';
import { validBranchLabel } from './connections';
import {
  quickCard,
  fitQuickStep,
  quickPosition,
  quickStartPort,
  quickCreateView,
  revealStep,
  labelArea,
  shapePickerView,
  dropCard,
  siblingBranch,
} from './quick-create';
import type { CSSProperties } from 'react';
import {
  useInterfaceTheme,
  selectionSurface,
  underlay,
  useWorkspaceColor,
  type WorkspaceColor,
  type InterfaceTheme,
} from './theme';
import { StyleReview } from './style-review';
import { DesignReview } from './design-review';
import {
  appearanceOverrides,
  appearanceResetLabel,
  designLayers,
  editScreenAppearance,
  editScreenLayout,
} from './screen-design';
import { DesignDialog } from './design-picker';
import { canStartWire, ConnectionHandles, nearestPort, type Snap, type WireDrag } from './connection-handles';
import { connectionSides, samePort, wireTips, type ConnectionSide, type ConnectionPort } from './contract';
import { autoRouting, obstacleIndex } from './obstacles';
import { traceWire } from './waypoints';
import { Route as RouteSymbol } from 'kubai-icons-react/line';
import { wireOffset, wireLabelPercent, nearestWirePoint } from './waypoints';
import { routes as routeTypes, RouteIcon, WaypointTools, WaypointHandles } from './route-controls';
import {
  LineSettings,
  dashChoices,
  ends,
  tipFields,
  tipLabels,
  presetOf,
  wireColors,
  matchChoices,
} from './line-settings';
import { ListPlus, LassoSelect as SquareDashedMousePointer } from 'kubai-icons-react/line';
import { useHoverLabels } from './hover-labels';
import {
  connectorStyle,
  commonLineStyle,
  styleConnectors,
  wireAppearance,
  matchesConnector,
  type ConnectorMatch,
  type WireStyle,
} from './wire-style';
import { ShortcutGuide, KeyTips } from './shortcuts';
import { ArrowMarker, DiagramLine } from './visual';
import {
  diagramPaths,
  wireEnds,
  wireWidth,
  connectionPort,
  diagramBounds,
  wirePath,
  routeWire,
  linkColor,
  selectedLinkColor,
  dashLength,
} from './connector';
import { importedResources, pageFragment, placePage, PageImport, type PageResources } from './transfer';
import { toGraph } from './contract';
import { FileImportError, importerFor, readBoardFile, type FileImporters } from './importers';
import { Distances, GapLines } from './measure';
import { exportWidgets } from './export-widgets';
import { constrainedEdits } from './constraints';
import { ActionMenu, shortcutLabel } from './controls';
import { topic, layoutTopics } from './topics';
import { foldedTopics, topicBranch } from './contract';
import { Network, GitBranch, FoldVertical, UnfoldVertical } from 'kubai-icons-react/line';
import { inkStroke, type InkPoint } from './brush';
import { Highlighter, PencilLine as PenLine } from 'kubai-icons-react/line';
import { VotePanel, type Voting } from './votes';
import { Vote } from 'kubai-icons-react/line';
import { WorkshopTimer, TimerPanel } from './timer';
import { Timer } from 'kubai-icons-react/line';
import { canCombine, combineSelection, type BooleanOperation } from './boolean';
import { SquaresUnite as Combine } from 'kubai-icons-react/line';
import { FollowControls } from './presence';
import { fitPeerViewport } from './viewport';
import { Users } from 'kubai-icons-react/line';
import { frameColorMode, ancestors, descendants } from './contract';
import { paintOrder, unframe } from './scene';
import { instantiateGroup } from './component-groups';
import { ComponentLibrary, instantiate } from './library';
import { Component as Boxes } from 'kubai-icons-react/line';
import { FindPanel } from './search';
import { applyAppearance, matchesAttribute, type MatchAttribute } from './paint';
import { importImages } from './images';
import { bindPastedVariables } from './transfer';
import { copyFragment, pasteFragment } from './fragment';
import { importSVG } from './import-svg';
import { StoryReview } from './story-review';
import { prototypeSource, canPrototype, prototypeFromNotes, prototypeSources } from './storyboard';
import { type Presentation } from './presentation';
import { PresentationExport } from './presentation-export';
import { Player } from './player';
import { linkedFrame } from './linked-frame';
import { Visual, box, placement } from './visual';
import { Spline } from 'kubai-icons-react/line';
import { createPath, moveControl, toggleSmooth } from './vertices';
import { pathData, controls, segmentMidpoint } from './curves';
import { Layers as LayerPanel } from './layers';
import { Star, Triangle, Hexagon, ChevronRight, MessageSquare } from 'kubai-icons-react/line';
import { isPolygon, nearPolygon, polygonPoints } from './geometry';
import { DenseCards } from './dense';
import { reorderFrame } from './frame-layout';
import { duplicatePage, movePage, deletePage } from './pages';
import { ChevronUp } from 'kubai-icons-react/line';
import { transformSelection } from './interaction';
import { connectShapes, type ConnectionRule } from './connections';
import { Italic, Underline, Strikethrough } from 'kubai-icons-react/line';
import { mergeDraft } from './runs';
import { type Format, validRange } from './contract';
import { TableFocus, resizeTable } from './table-view';
import { MessageCircle } from 'kubai-icons-react/line';
import { commentLocation, pinLocation } from './projection';
import { Pins, DiscussionPanel, type Discussion } from './comments';
import { LiveCursors, type Presence } from './presence';
import { Palette, type QuickAction } from './palette';
import { Rows as Rows3, Columns as Columns3 } from 'kubai-icons-react/line';
import { CellEditor, type Cell } from './cell';
import { prototypePaths } from './scene';
import { reconnect } from './vertices';
import { PenTool } from 'kubai-icons-react/line';
import { moveVertex, vertices, removeVertex, splitSegment } from './vertices';
import { CropDialog } from './crop';
import { Crop } from 'kubai-icons-react/line';
import { Inspector, type Command, type EditorContext, type Extension } from './inspector';
import { Sliders as Settings2 } from 'kubai-icons-react/line';
import { flushSync } from 'react-dom';
import {
  Fragment,
  useImperativeHandle,
  type Ref,
  useState,
  useRef,
  useMemo,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  useId,
  type ReactNode,
  type ComponentType,
  type PointerEvent as Pointer,
} from 'react';
import {
  CursorArrow as MousePointer2,
  Hand,
  StickyNote,
  Frame,
  Type,
  Square,
  Circle,
  Pencil,
  ImagePlus,
  Table as Table2,
  RectangleHorizontal,
  Waypoints as MoveUpRight,
  Minus,
  Plus,
  RotateCcw,
  Undo2,
  Redo2,
  Play,
  Copy,
  Trash as Trash2,
  ArrowRight,
  ArrowLeft,
  X,
  Download,
  Grid as Grid2X2,
  GitFork,
  Route,
  Unlink,
  LayoutPanelTop,
  Diamond,
  Eraser,
  ChevronDown,
  Lock,
  LockOpen,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Group,
  Ungroup,
  Expand,
  CircleHelp,
  LayoutPanelTop as PanelTop,
  Pointer as Laser,
  Layers as SquareStack,
  Shapes,
  Letters as LetterText,
  Check,
  ArrowUpRight,
  Clipboard,
  Sliders as SlidersHorizontal,
  Scan,
  Layers,
  Link2,
  Search,
} from 'kubai-icons-react/line';
import {
  Action, Btn, Swatches, SelectionBar, NavigationMenu, Overview, ContinueButton, type Grid,
} from './controls';
import { framePresets, inkColors, noteColors, noteSizes, paperGridSize, paperOrigin } from './paper';
import {
  resizeFrom,
  alignMove,
  gridStyle,
  layerOrder,
  transitiveIds,
  makeGroup,
  snapStep,
  directions,
  gripLabels,
  type Grip,
} from './interaction';
import { Board, shape, validate, uid, firstSheet, type Shape, type Kind, type DocumentData } from './model';
import {
  rotatedBounds,
  canvasZoom,
  canvasOverviewBounds,
  canvasNodeWindow,
  mouseWheelDetector,
} from './viewport';
import { readingOrder } from './layout';
import { ArrangeDialog } from './arrange-dialog';
import { gridSelection, linearSpacing } from './align';
import { SpacingGrip } from './spacing-grip';
import { linearOrder } from './linear-order';
import { gridOrder } from './grid-order';
import { OrderHandles, OrderTools } from './order-tools';
import { ArrowLeftRight as ArrowRightLeft } from 'kubai-icons-react/line';
import { noteLines } from './arrange';
import { projectScene, copyShapes, connector, download, savePicture } from './scene';
import {
  tableHeaderRows,
  copyBoardTableRange,
  growTable,
  cellKey,
  normalizeBoardTable,
  pasteBoardTableRange,
  tableCSV,
} from './canvas-table';

export type Components = Record<
  string,
  ComponentType<{ shape: Shape; playing: boolean; editorBoard?: Board }>
>;
export interface PictureExport {
  label: string;
  run: (data: { scene: Shape[]; frames: Shape[]; title: string }) => Promise<void>;
}
export type CanvasViewport = {
  page: string;
  center: { x: number; y: number };
  zoom: number;
  width: number;
  height: number;
};
export interface EditorHandle extends EditorContext {
  interfaceVisible: boolean;
  setInterfaceVisible: (visible: boolean) => void;
  layerIdsAtPoint: (client: { x: number; y: number }) => string[];
  insertDocument: (data: DocumentData, at?: Point) => void;
  insertFile: (file: File, at?: Point) => Promise<void>;
  viewport: CanvasViewport;
  setViewport: (center: { x: number; y: number }, zoom?: number) => void;
  clientToBoard: (point: { x: number; y: number }) => { x: number; y: number };
  boardToClient: (point: { x: number; y: number }) => { x: number; y: number };
  setPage: (id: string) => boolean;
  focusSelection: () => boolean;
  readonly wireSelection: readonly Shape[];
  selectWires: (ids: readonly string[]) => void;
  reveal: (id: string) => boolean;
  runCommand: (id: string) => boolean;
  startDrawing: (extension: string) => boolean;
  cancel: () => void;
  closeSidebar?: () => void;
}
function SelectionRing({ zoom, reference = false }: { zoom: number; reference?: boolean }) {
  const gap = (reference ? 8 : 4) / zoom;
  return (
    <svg
      className="pr-selection-ring"
      data-align-key={reference || undefined}
      strokeDasharray={reference ? 6 / zoom + ' ' + 3 / zoom : undefined}
      aria-hidden="true"
      style={{
        left: -gap,
        top: -gap,
        width: 'calc(100% + ' + 2 * gap + 'px)',
        height: 'calc(100% + ' + 2 * gap + 'px)',
        strokeWidth: 1.5 / zoom,
      }}
    >
      <rect width="100%" height="100%" className="pr-ring-halo" strokeWidth={3.5 / zoom} />
      <rect width="100%" height="100%" />
    </svg>
  );
}

export interface FoldotProps {
  theme?: InterfaceTheme;
  workspaceColor?: WorkspaceColor;
  onWorkspaceColorChange?: (mode: WorkspaceColor) => void;
  density?: 'standard' | 'compact';
  maxImportSnapshotBytes?: number;
  editorRef?: Ref<EditorHandle | null>;
  onViewportChange?: (view: CanvasViewport) => void;
  /** Lets the host release its own task column before the editor shows one. */
  onSidebarChange?: (panel: string | null) => void;

  board?: Board;
  presence?: Presence;
  workshop?: WorkshopTimer;
  votes?: Voting;
  initial?: DocumentData;
  components?: Components;
  extensions?: Record<string, Extension>;
  commands?: Command[];
  connectionRule?: ConnectionRule;
  onSelectionChange?: (ids: string[]) => void;
  onWireSelectionChange?: (ids: string[]) => void;
  renderToolbar?: (context: EditorContext) => ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  exporters?: PictureExport[];
  importers?: FileImporters;
  onExportHTML?: (doc: DocumentData) => void;
  onExportPresentation?: (presentation: Presentation) => void;
  onChange?: (doc: DocumentData) => void;
}
type Tool = Kind | 'vector' | 'select' | 'pan' | 'connect' | 'erase' | 'laser';
const tools: [Tool, string, typeof MousePointer2, string][] = [
  ['select', 'Select', MousePointer2, 'V'],
  ['pan', 'Pan', Hand, 'H'],
  ['note', 'Sticky note', StickyNote, 'N'],
  ['text', 'Text', Type, 'T'],
  ['rect', 'Rectangle', Square, 'R'],
  ['ellipse', 'Ellipse', Circle, 'O'],
  ['path', 'Pen', Pencil, 'P'],
  ['vector', 'Vector pen', Spline, 'J'],
  ['erase', 'Eraser', Eraser, 'E'],
  ['laser', 'Laser pointer', Laser, 'K'],
  ['diamond', 'Diamond', Diamond, 'D'],
  ['triangle', 'Triangle', Triangle, 'Shift T'],
  ['polygon', 'Polygon', Hexagon, 'Shift P'],
  ['star', 'Star', Star, 'Shift S'],
  ['chevron', 'Chevron', ChevronRight, 'Shift V'],
  ['callout', 'Callout', MessageSquare, 'Shift B'],
  ['line', 'Line', Minus, 'Shift L'],
  ['arrow', 'Arrow', ArrowUpRight, 'A'],
  ['frame', 'Frame', Frame, 'F'],
  ['button', 'Button', RectangleHorizontal, 'B'],
  ['connect', 'Connect', MoveUpRight, 'L'],
  ['table', 'Table', Table2, 'Shift G'],
  ['topic', 'Mind map', Network, 'Shift M'],
  ['comment', 'Add comment', MessageCircle, 'C'],
  ['image', 'Image', ImagePlus, 'I'],
];
const nextShapes = tools.filter((t): t is [StepKind, string, typeof MousePointer2, string] =>
  ['note', 'rect', 'ellipse', 'diamond', 'triangle', 'polygon', 'star', 'chevron', 'callout'].includes(t[0]),
);
const shelfTools = tools.filter(
  (entry): entry is [Kind, string, typeof MousePointer2, string] =>
    entry[0] === 'line' || entry[0] === 'arrow' || diagramShape(entry[0] as Kind),
);
const directionKeys: Record<string, ConnectionSide | undefined> = {
  arrowup: 'top',
  arrowright: 'right',
  arrowdown: 'bottom',
  arrowleft: 'left',
};
const hasPortSpace = (s: Shape, zoom: number) => Math.min(s.width, s.height) * zoom >= 22;

// Hints and contrast backing belong to the active field only. Keep the
// placeholder out of the draft and leave compact labels room for the caret.
function labelEditorProps(
  s: Shape,
  surface: ReturnType<typeof selectionSurface>,
  camera: { scrollX: number; scrollY: number; zoom: { value: number } },
  area: { left: number; top: number; right: number; bottom: number },
) {
  const zoom = camera.zoom.value;
  const card = diagramShape(s.kind) || s.kind === 'note';
  const room = s.width >= s.size * 5 + 16 && s.height >= s.size * (s.lineHeight ?? 1.25) + 8;
  // Keep a single textarea through zoom changes so the caret and IME survive.
  // The temporary field fits between the connection handles, when present.
  if (card && zoom < 1 && s.size * zoom < 12) {
    const ports = hasPortSpace(s, zoom);
    const width = ports ? Math.min(240, s.width * zoom + 20) : 144;
    // At overview scale leave the tiny card and its incoming arrow visible.
    const cx = (s.x + s.width / 2 + camera.scrollX) * zoom;
    const cy = (s.y + s.height / 2 + camera.scrollY) * zoom;
    const offset = (s.height * zoom) / 2 + 36;
    const below = cy + offset + 26 <= area.bottom;
    const above = cy - offset - 26 >= area.top;
    const dy = !ports && !s.angle && s.height * zoom < 22 ? (below ? offset : above ? -offset : 0) : 0;
    const dx =
      ports || s.angle
        ? 0
        : Math.max(area.left + width / 2 + 8, Math.min(area.right - width / 2 - 8, cx)) - cx;
    return {
      className: 'pr-label-input pr-label-zoom',
      placeholder: room && width >= 76 ? 'Add text' : undefined,
      style: { width, transform: `translate(-50%, -50%) scale(${1 / zoom}) translate(${dx}px, ${dy}px)` },
    };
  }
  const background = s.outline ? surface : underlay(s.fill);
  const backing = card && (s.gradient || background === 'image' || background === underlay(s.ink));
  // A single line fits in the center band of a roomy diamond. Let the
  // actual shape show through while preserving the zoom and contrast field.
  const polygon = isPolygon(s.kind) || s.kind === 'compound';
  if (
    s.kind === 'diamond' && !s.outline && !s.fitText && !backing &&
    s.width * 0.65 >= s.size * 4 + 8 && s.height * 0.3 >= s.size * (s.lineHeight ?? 1.25) + 8
  ) {
    return { className: 'pr-diamond-input', placeholder: 'Add text' };
  }
  return {
    className: s.fitText || polygon || backing ? 'pr-label-input' : undefined,
    style: polygon && room
      ? { left: '50%', width: Math.max(s.width * 0.65, s.size * 4 + 16), transform: 'translate(-50%, -50%)' }
      : undefined,
    placeholder: card && room ? 'Add text' : undefined,
  };
}

const variableShapes = nextShapes.filter(([kind]) => canDisplayVariable(kind));
const diagramPaint = { outline: true, ink: '#1e1e1e', size: 20 };
const stickyPaint = (fill: string) => ({ fill, ink: fill === '#171717' ? '#ffffff' : '#171717' });
type NewStep = {
  existing?: ReturnType<typeof reviewQuickLinks>;
  autoPlace?: boolean;
  source: Snap;
  point: Point;
  side?: ConnectionSide;
  sibling?: { id: string; child: string };
};
const chord = (event: KeyboardEvent) =>
  (event.shiftKey ? 'Shift ' : '') +
  (event.code === 'Digit0'
    ? '0'
    : event.code === 'Comma'
      ? ','
      : event.code === 'Period'
        ? '.'
        : event.key.toUpperCase());
const colors = ['#ffe893', '#ffb19b', '#dbd5ff', '#9be6d1', '#b0d7ff', '#ffffff', '#5346df', '#152f32'];
const center = { scrollX: 0, scrollY: 0, zoom: { value: 1 } };
type Point = { x: number; y: number; pressure?: number };
type Drag = {
  at: Point;
  move: (p: Point, moveOnly?: boolean) => void;
  end: (moveOnly?: boolean) => void;
  copying?: boolean;
  spacing?: { direction: 'horizontal' | 'vertical'; gap: number };
  reorder?: { id: string; to: number };
  shift?: (held: boolean) => void;
};
const pt = (e: Pick<Pointer, 'clientX' | 'clientY'>) => ({ x: e.clientX, y: e.clientY });
const shift = (a: Point, b: Point, z: number) => ({ x: (a.x - b.x) / z, y: (a.y - b.y) / z });
const bounds = (a: Point, b: Point) => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
});
const editable = (s: Shape) => !['path', 'image', 'embed', 'line', 'arrow'].includes(s.kind);
export function Foldot({
  board: provided,
  density = 'standard',
  theme: preference,
  workspaceColor,
  onWorkspaceColorChange,
  maxImportSnapshotBytes,
  editorRef,
  onViewportChange,
  onSidebarChange,
  presence,
  workshop,
  votes,
  initial,
  components,
  extensions,
  commands,
  connectionRule,
  onSelectionChange,
  onWireSelectionChange,
  renderToolbar,
  start,
  end,
  exporters,
  importers,
  onExportHTML,
  onExportPresentation,
  onChange,
}: FoldotProps) {
  const [incoming, requestPage] = useState<{ data: DocumentData; at?: Point; destination: string }>();
  const [pictureScale, setPictureScale] = useState(2);
  const [usePaper, includePaper] = useState(false);
  const [exporting, exportBusy] = useState(false);
  const [discussion, discuss] = useState<Discussion>();
  // Reply drafts belong to this editor instance only. Never put them in shared history.
  const commentDrafts = useRef(new Map<string, string>());
  const [movingPin, movePin] = useState<string>();
  const [tableView, focusTable] = useState<string>();
  const [drawing, drawWith] = useState<string>();
  const [cell, focusCell] = useState<Cell>();
  const [nodes, setNodes] = useState<number[][]>([]);
  const [pathId, editPath] = useState<string>();
  const [cropping, crop] = useState<Shape>();
  const [local] = useState(() => provided ?? new Board(initial));
  const board = provided ?? local;
  const all = useSyncExternalStore(board.subscribe, board.get, board.get);
  const [activeSheet, sheet] = useState(firstSheet.id);
  const pages = useMemo(() => {
    const known = all.pages ?? [firstSheet];
    const seen = new Set(known.map((p) => p.id));
    const result = known.slice();
    for (const s of all.shapes) {
      const id = s.page ?? firstSheet.id;
      if (!seen.has(id)) {
        seen.add(id);
        result.push({ id, name: id === firstSheet.id ? firstSheet.name : 'Recovered page' });
      }
    }
    return result;
  }, [all]);
  const current = pages.find((p) => p.id === activeSheet) ?? pages[0] ?? firstSheet;
  const rawComments = useMemo(
    () => all.shapes.filter((s) => s.kind === 'comment' && (s.page ?? firstSheet.id) === current.id),
    [all, current.id],
  );
  const [wireDrag, dragWire] = useState<WireDrag>();
  const [quickHover, hoverPort] = useState<ConnectionSide>();
  const [lastBranch, branchFrom] = useState<{
    origin: string;
    side?: ConnectionSide;
    child: string;
  }>();
  const [quickKind, previewKind] = useState<Kind>();
  const [quickLabel, labelQuick] = useState('');
  const [destination, targetStep] = useState<string>();
  const [linkRoute, setLinkRoute] = useState<QuickLinkRoute>({ routing: 'curve' });
  const [linkError, reportLink] = useState('');
  const [pointEdit, editPoint] = useState<{ key: PortKey; original: QuickLinkRoute }>();
  const [pinView, freezePins] = useState<typeof center>();
  const labelInput = useRef<HTMLInputElement>(null);
  const [recentShapes, recentTo] = useState<Kind[]>([]);
  const [shapeShelf, shelfTo] = useState(false);
  const shelfSearch = useRef<HTMLInputElement>(null);
  function openShapeShelf() {
    openPanel('');
    shelfTo(true);
    requestAnimationFrame(() => shelfSearch.current?.select());
  }
  function closeShapeShelf() {
    shelfTo(false);
    root.current?.focus({ preventScroll: true });
  }
  function rememberKind(kind: Kind) {
    if (diagramShape(kind) || kind === 'line' || kind === 'arrow')
      recentTo((old) => [kind, ...old.filter((k) => k !== kind)].slice(0, 4));
  }
  const [armed, armPort] = useState<Snap>();
  const [nearEdge, showEdge] = useState<Snap>();
  const precise = useRef(false);
  const [deviceTimer] = useState(() => new WorkshopTimer());
  const [showPointers, setPointers] = useState(true);
  const [sharing, shareView] = useState(false);
  const [following, follow] = useState<string>();
  const [wireIds, setWireIds] = useState<string[]>([]);
  const [addingWires, setAddingWires] = useState(false);
  const [insertEdge, setInsertEdge] = useState<{
    id: string;
    percent?: number;
    existingId?: string;
    stepId?: string;
  }>();
  const [joinFlow, setJoinFlow] = useState<{ id: string; percent?: number; entry?: string }>();
  const [flowDrop, showFlowDrop] = useState<{ id: string; base: DocumentData; plan?: FlowInsertion }>();
  const highlightedFlow = flowDrop?.base === all ? flowDrop.id : undefined;
  const joining = highlightedFlow ? flowDrop?.plan : undefined;
  const returns = useMemo(() => new Set(joining?.outgoing.map((s) => s.id)), [joining]);
  function openFlow() {
    if (!activeWire || wireDrag || drag.current) return;
    context(undefined);
    panelTo('');
    setJoinFlow({ id: activeWire.id, percent: spot?.percent });
  }
  const [stepping, showDrop] = useState<StepDrop>();
  const stepDrop = stepping?.base === all ? stepping : undefined;
  const [wireSpot, markWire] = useState<{
    id: string;
    base: DocumentData;
    point: NonNullable<ReturnType<typeof nearestWirePoint>>;
  }>();
  const insertButton = useRef<HTMLButtonElement>(null);
  function openInsertStep(here = false, existingId?: string) {
    if (!activeWire || wireDrag || drag.current) return;
    context(undefined);
    panelTo('');
    setInsertEdge({ id: activeWire.id, percent: here ? spot?.percent : undefined, existingId });
  }
  function closeInsertStep() {
    flushSync(() => setInsertEdge(undefined));
    if (insertEdge?.stepId) {
      const trigger = root.current?.querySelector<HTMLButtonElement>('[data-insert-between]');
      (trigger ?? root.current)?.focus({ preventScroll: true });
      return;
    }
    const trigger =
      insertEdge?.percent === undefined
        ? null
        : root.current?.querySelector<HTMLButtonElement>('.pr-step-here');
    (trigger?.getClientRects().length && getComputedStyle(trigger).visibility === 'visible'
      ? trigger
      : (insertButton.current ?? root.current)
    )?.focus({ preventScroll: true });
  }
  const [nextRouting, setNextRouting] = useState<Shape['routing']>('curve');
  const [pointIndex, setPointIndex] = useState(0);
  function chooseWire(id?: string) {
    markWire(undefined);
    setWireIds((prev) => (id ? [id] : prev.length ? [] : prev));
    setAddingWires(false);
    setPointIndex(0);
  }
  const [wirePreview, showWirePreview] = useState<{
    id: string;
    waypoints?: Shape['waypoints'];
    labelPercent?: number;
  }>();
  const [temp, preview] = useState<Shape[]>([]);
  const draftLinks = useMemo(() => temp.filter((s) => s.kind === 'wire'), [temp]);
  const wires = useMemo(() => {
    const visible = all.shapes.filter(
      (s) => s.kind === 'wire' && !s.hidden && (s.page ?? firstSheet.id) === current.id,
    );
    if (draftLinks.length) return [...visible, ...draftLinks];
    if (joining)
      return visible.flatMap((w) =>
        w.id === joining.incoming.id ? [joining.incoming, ...joining.outgoing] : [w],
      );
    if (!stepDrop || stepDrop.review) return visible;
    const { incoming, outgoing } = stepDrop.plan;
    return visible.flatMap((w) => (w.id === incoming.id ? [incoming, outgoing] : [w]));
  }, [all, current.id, stepDrop, joining, draftLinks]);
  const doc = useMemo(
    () => ({
      ...all,
      shapes: all.shapes.filter(
        (s) => s.kind !== 'comment' && s.kind !== 'wire' && (s.page ?? firstSheet.id) === current.id,
      ),
    }),
    [all, current.id],
  );
  const grid = all.grid ?? 'grid';
  const changeGrid = (value: Grid) => board.setPaper({ grid: value });
  const [rulers, showRulers] = useState(false);
  const [guidePanel, manageGuides] = useState<{ page: string; id?: string }>();
  const [guideSnap, snapGuides] = useState(true);
  const [snap, changeSnap] = useState<'grid' | 'off' | 'objects'>('objects');
  const [overview, toggleMap] = useState(false),
    [dimensions, showSize] = useState(false);
  const [colorNote, pickNote] = useState<string>(noteColors[0]);
  const [preset, presetTo] = useState<keyof typeof framePresets>();
  const [brush, setBrush] = useState<'pen' | 'marker' | 'ink'>('pen');
  const penPointer = useRef<number | undefined>(undefined);
  const [pen, penTo] = useState({ fill: '#1e1e1e', weight: 2 });
  const [guides, guide] = useState<ReturnType<typeof alignMove>['guides']>({}),
    [pointer, point] = useState<Point>();
  const [interfaceVisible, setVisible] = useState(true);
  function toggleRulers() {
    context(undefined);
    panelTo('');
    showRulers((v) => !v);
    root.current?.focus({ preventScroll: true });
  }
  function openGuides(id?: string) {
    context(undefined);
    panelTo('');
    showRulers(true);
    manageGuides({ page: current.id, id });
  }
  const [underPointer, setUnderPointer] = useState<string[]>([]);
  const [menu, context] = useState<
      Point & {
        layers: string[];
        step?: NewStep;
        change?: { base: DocumentData; ids: Set<string>; original?: Kind; variable: boolean };
        wireChoices?: { id: string; label: string }[];
      }
    >(),
    [laser, trail] = useState<Point[]>([]);
  const originalText = useRef('');
  const [conflict, recover] = useState<string>();
  const inputText = useRef<HTMLTextAreaElement>(null);
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const [textSeed, seed] = useState<string>();
  const touch = useRef(new Map<number, Point>()),
    pinching = useRef(false),
    laserTimer = useRef<number>(undefined);
  const cached = useRef<DocumentData>({ version: 1, title: 'Clipboard', shapes: [] });
  const [appearance, rememberStyle] = useState<Shape>();
  const [confirmPage, askDelete] = useState<string>();
  const [sheetName, rename] = useState<string>();
  const touchTargets =
    typeof matchMedia !== 'undefined' && matchMedia('(any-pointer:coarse), (pointer:coarse)').matches;
  const [held, hold] = useState(false);
  const [movingView, panning] = useState(false);

  const theme = useInterfaceTheme(preference);
  const {
    workspace,
    tone: stageTone,
    changeWorkspace,
  } = useWorkspaceColor(doc.shapes, theme, all.paper, workspaceColor, onWorkspaceColorChange);
  const focusWorkspace = () => {
    context(undefined);
    panelTo('navigation');
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLSelectElement>('.pr-workspace-color select')?.focus(),
    );
  };
  const paper = all.paper ?? '#f2f2f2';
  const setPaper = (color: string) => board.setPaper({ paper: color });
  const root = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    drag = useRef<Drag | null>(null),
    space = useRef(false);
  const canvasPane = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 }),
    [view, camera] = useState(center),
    [tool, setTool] = useState<Tool>('pan');
  useHoverLabels(root);
  const [selected, select] = useState<string[]>([]),
    [ed, setEd] = useState<string>();
  const [port, link] = useState<string>(),
    [play, show] = useState<{ start?: string; preview?: Presentation }>(),
    [panel, panelTo] = useState('');
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
  const singlePane = workspaceWidth > 0 && workspaceWidth < 1000;
  const sideRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [marquee, mark] = useState<ReturnType<typeof bounds>>(),
    [message, tell] = useState('');
  const arrow = useId().replaceAll(':', '');
  const [layoutVisible, showLayout] = useState(true);
  const [layoutSnap, snapLayout] = useState(true);
  const [editingGrids, editGrids] = useState<string[]>();
  const gridTrigger = useRef<HTMLElement | null>(null);
  const gridOverlay = layoutVisible && interfaceVisible && !play;
  const visibleRulers = rulers && interfaceVisible && !play;
  const pageLines = visibleRulers && guideSnap ? (current.guides ?? []) : [];
  const changing = menu?.change;
  const shapeMenu = changing || menu?.step;
  const choices = changing?.variable ? variableShapes : nextShapes;
  const previewType = changing && changing.base === all ? quickKind : undefined;
  const scene = useMemo(() => {
    const draft = new Map(
      constrainedEdits(doc.shapes, draftLinks.length ? temp.filter((s) => s.kind !== 'wire') : temp).map(
        (s) => [s.id, s],
      ),
    );
    const merged = doc.shapes.map((s) => {
      const next = draft.get(s.id);
      draft.delete(s.id);
      if (previewType && isStepKind(previewType) && changing?.ids.has(s.id)) return withKind(s, previewType);
      return next || s;
    });
    return paintOrder(projectScene([...merged, ...draft.values()]));
  }, [doc, temp, changing, previewType, draftLinks]);
  const ids = useMemo(() => new Map(scene.map((s) => [s.id, s])), [scene]);
  const folded = useMemo(() => foldedTopics(doc.shapes), [doc]);
  const topics = useMemo(() => scene.filter((s) => s.kind === 'topic'), [scene]);
  const shown = (s: Shape) =>
    !folded.has(s.id) && !s.hidden && (!s.parent || !ancestors(s, ids).some((f) => f.hidden));
  const paths = useMemo(() => prototypePaths(ids, shown), [ids, folded]);
  const routes = useMemo(() => diagramPaths(wires, ids, shown), [wires, ids, folded]);
  function wireChoicesAt(point: Point, selectedId: string) {
    const radius = (touchTargets ? 14 : 9) / z;
    const choices = wires.flatMap((wire) => {
      if (wire.locked || wire.hidden || !shown(wire)) return [];
      const path = routes.get(wire.id);
      if (!path) return [];
      const hit = nearestWirePoint(wire, path, point);
      if (!hit || Math.hypot(hit.x - point.x, hit.y - point.y) > radius) return [];
      const from = ids.get(wire.from!)?.text.trim() || ids.get(wire.from!)?.name || wire.from;
      const to = ids.get(wire.to!)?.text.trim() || ids.get(wire.to!)?.name || wire.to;
      const caption = wire.text.trim();
      return [{
        id: wire.id,
        distance: Math.hypot(hit.x - point.x, hit.y - point.y),
        label: [caption, from + ' → ' + to].filter(Boolean).join(' · '),
      }];
    });
    return choices
      .sort((a, b) => a.distance - b.distance || (a.id === selectedId ? -1 : b.id === selectedId ? 1 : 0))
      .map(({ id, label }) => ({ id, label }));
  }
  // An invisible, removed or newly locked connection cannot remain a batch target.
  const wireSet = useMemo(() => new Set(wireIds), [wireIds]);
  const wireSelection = useMemo(
    () =>
      wireIds.length && !selected.length && !ed
        ? wires.filter((w) => wireSet.has(w.id) && !w.locked && routes.has(w.id))
        : [],
    [wires, wireSet, selected, ed, routes],
  );
  useLayoutEffect(() => {
    if (wireSelection.length !== wireIds.length) {
      setWireIds(wireSelection.map((w) => w.id));
      if (!wireSelection.length) setAddingWires(false);
    }
  }, [wireSelection, wireIds]);
  const wireNotice = useRef(onWireSelectionChange);
  wireNotice.current = onWireSelectionChange;
  useEffect(() => {
    wireNotice.current?.([...wireIds]);
  }, [wireIds]);
  const activeWire = wireSelection.length === 1 ? wireSelection[0] : undefined;
  const shared = connectorStyle(wireSelection);
  const canSwap = wireSelection.some((w) => {
    const pair = wireEnds(w);
    return pair.startTip !== pair.endTip;
  });
  const includeStraight = wireSelection.some((w) => w.routing === 'straight');
  const batchAuto = wireSelection.length > 0 && wireSelection.every(autoRouting);
  const activePath = activeWire && routes.get(activeWire.id);
  const spot =
    wireSpot && activeWire?.id === wireSpot.id && all === wireSpot.base ? wireSpot.point : undefined;
  useEffect(() => {
    if (wireSpot && !spot) markWire(undefined);
  }, [wireSpot, spot]);
  const latestRoutes = useRef(routes);
  latestRoutes.current = routes;
  const automatic = !!activeWire && autoRouting(activeWire);
  const pointCount = automatic ? 0 : (activeWire?.waypoints?.length ?? 0);
  const selectedPoint = Math.max(0, Math.min(pointCount - 1, pointIndex));
  const [bending, previewBend] = useState<number>();
  const bendValue =
    bending ??
    (activePath?.detour
      ? Math.round(
          activePath.vertical
            ? activePath.grips[0].x - (activePath.x + activePath.tx) / 2
            : activePath.grips[0].y - (activePath.y + activePath.ty) / 2,
        )
      : (activePath?.bend ?? 0));
  function styleWire(patch: WireStyle | 'swapTips') {
    styleConnectors(
      board,
      wireSelection.map((w) => w.id),
      patch,
    );
  }
  function selectWires(requested: readonly string[]) {
    const wanted = new Set(requested);
    const next = wires.filter((w) => wanted.has(w.id) && !w.locked && routes.has(w.id));
    mode('select');
    setEd(undefined);
    setWireIds(next.map((w) => w.id));
  }
  function selectMatchingWires(by: ConnectorMatch) {
    if (!activeWire) return;
    const matches = wires.filter((w) => !w.locked && routes.has(w.id) && matchesConnector(activeWire, w, by));
    selectWires(matches.map((w) => w.id));
    if (matches.length === 1) tell('No other matching connectors on this page.');
    else tell('');
    root.current?.focus({ preventScroll: true });
  }
  function selectAllWires() {
    selectWires([...routes.keys()]);
  }
  function removeWires() {
    const gone = board
      .get()
      .shapes.filter(
        (w) =>
          wireSet.has(w.id) && w.kind === 'wire' && !w.hidden && !w.locked && latestRoutes.current.has(w.id),
      );
    if (gone.length)
      board.edit(
        [],
        gone.map((w) => w.id),
      );
    chooseWire(undefined);
  }
  function saveRoute(
    w: Shape,
    patch: Partial<Pick<Shape, 'waypoints' | 'bend' | 'routing' | 'labelPercent' | 'autoRoute'>>,
  ) {
    const current = board.get().shapes.find((s) => s.id === w.id);
    const original = routes.get(w.id);
    if (
      !current ||
      current.locked ||
      current.hidden ||
      !original ||
      current.from !== w.from ||
      current.to !== w.to ||
      current.routing !== w.routing ||
      current.bend !== w.bend ||
      current.autoRoute !== w.autoRoute ||
      !samePort(current.fromPort, w.fromPort) ||
      !samePort(current.toPort, w.toPort) ||
      current.labelPercent !== w.labelPercent ||
      latestRoutes.current.get(w.id)?.d !== original.d ||
      JSON.stringify(current.waypoints) !== JSON.stringify(w.waypoints)
    )
      return;
    if (
      Object.entries(patch).every(
        ([key, value]) => JSON.stringify(current[key as keyof Shape]) === JSON.stringify(value),
      )
    )
      return;
    board.update(w.id, patch);
  }
  function toggleRouting() {
    if (includeStraight) return;
    if (!activeWire) {
      styleWire({ autoRoute: batchAuto ? undefined : true });
      return;
    }
    saveRoute(activeWire, { autoRoute: automatic ? undefined : true });
    setPointIndex(0);
  }
  function setBend(w: Shape, bend?: number) {
    saveRoute(w, {
      bend,
      routing: 'curve',
      autoRoute: undefined,
      waypoints: automatic ? undefined : w.waypoints,
    });
  }
  function savePoints(w: Shape, points: NonNullable<Shape['waypoints']>, i: number) {
    saveRoute(w, { waypoints: points.length ? points : undefined, autoRoute: undefined });
    setPointIndex(Math.max(0, Math.min(i, points.length - 1)));
  }
  function addPoint(i = pointCount ? selectedPoint + 1 : 0) {
    if (!activeWire || !activePath || pointCount >= 32) return;
    const points = automatic ? [] : [...(activeWire.waypoints ?? [])];
    points.splice(i, 0, wireOffset(activePath, activePath.grips[i]));
    savePoints(activeWire, points, i);
  }
  function removePoint(i = selectedPoint) {
    if (automatic || !activeWire?.waypoints) return;
    savePoints(
      activeWire,
      activeWire.waypoints.filter((_, k) => i !== k),
      i,
    );
  }
  function resetRoute() {
    if (activeWire) saveRoute(activeWire, { waypoints: undefined, bend: undefined, labelPercent: undefined });
    setPointIndex(0);
  }
  function nudgePoint(dx: number, dy: number) {
    if (automatic || !activeWire?.waypoints) return;
    const points = [...activeWire.waypoints];
    const [x, y] = points[selectedPoint];
    points[selectedPoint] = [x + dx, y + dy];
    savePoints(activeWire, points, selectedPoint);
  }
  const comments = useMemo(
    () => rawComments.map((s) => (s.anchor ? { ...s, ...pinLocation(s, ids) } : s)),
    [rawComments, ids],
  );
  const openThread = discussion?.id ? comments.find((s) => s.id === discussion.id) : undefined;
  const activeDiscussion =
    discussion && !discussion.id && discussion.anchor
      ? { ...discussion, ...pinLocation(discussion, ids) }
      : discussion;
  const anchorId = discussion?.id ? openThread?.anchor : discussion?.anchor;
  const lockedBy = (s: Shape) =>
    s.locked ? s.id : s.parent ? ancestors(s, ids).find((f) => f.locked)?.id : undefined;
  const owners = useMemo(() => scene.filter((s) => s.kind === 'frame' && shown(s)), [scene]);
  const frames = useMemo(() => readingOrder(owners.filter((s) => !s.parent)), [owners]);
  const notifySelection = useRef(onSelectionChange);
  notifySelection.current = onSelectionChange;
  useEffect(() => {
    notifySelection.current?.([...selected]);
  }, [selected]);
  const selection = useMemo(() => new Set(selected), [selected]);
  const picked = useMemo(
    () => doc.shapes.filter((s) => (ed ? s.id === ed : selection.has(s.id))),
    [selection, doc, ed],
  );
  const inSidebar = ['comments', 'layers', 'frames', 'properties', 'find', 'library',
    'follow', 'vote', 'timer', 'export', 'pages', 'navigation'].includes(panel);
  const side = inSidebar && interfaceVisible && !play && (panel !== 'properties' || picked.length > 0)
    ? panel : '';
  useLayoutEffect(() => {
    if (panel === 'properties' && !picked.length) panelTo('');
  }, [panel, picked.length]);
  const reportSidebar = useRef(onSidebarChange);
  reportSidebar.current = onSidebarChange;
  useLayoutEffect(() => {
    reportSidebar.current?.(side || null);
  }, [side]);
  const restoreSidebarFocus = useRef(false);
  const closeSide = () => {
    restoreSidebarFocus.current = true;
    panelTo('');
  };
  useLayoutEffect(() => {
    if (!side) {
      if (restoreSidebarFocus.current) {
        restoreSidebarFocus.current = false;
        const target = returnFocus.current;
        returnFocus.current = null;
        (target?.isConnected && target.offsetWidth ? target : root.current)?.focus({ preventScroll: true });
      }
      return;
    }
    const area = sideRef.current;
    if (!area) return;
    area.scrollTop = 0;
    if (!area.contains(document.activeElement)) area.focus({ preventScroll: true });
  }, [side]);

  const only = picked.length === 1 ? picked[0] : undefined;
  const canArrange = picked.length > 1 && picked.every((s) => s.parent === picked[0].parent);
  const locked = picked.some((s) => !!lockedBy(s));
  const pickedScene = useMemo(() => picked.flatMap((s) => ids.get(s.id) ?? []), [picked, ids]);
  const independent = useMemo(
    () =>
      picked.length > 0 &&
      picked.every(canChangeShape) &&
      !all.shapes.some((s) => s.instanceOf && selection.has(s.instanceOf)),
    [picked, all, selection],
  );
  const canChange =
    !locked &&
    !ed &&
    !play &&
    !drawing &&
    !port &&
    !temp.length &&
    !marquee &&
    independent &&
    pickedScene.every(shown);
  const canFitText =
    !locked &&
    !ed &&
    !play &&
    !drawing &&
    !port &&
    !temp.length &&
    !marquee &&
    picked.length > 0 &&
    picked.every((s) => diagramShape(s.kind)) &&
    pickedScene.every(shown);
  const fitting = canFitText && picked.every((s) => s.fitText);
  const displayedLabel = useMemo(
    () => (canFitText && only?.fitText && pickedScene[0] ? shapeLabelLayout(pickedScene[0]) : undefined),
    [canFitText, only, pickedScene],
  );
  function toggleFitText() {
    if (!canFitText) return;
    const value = !fitting;
    board.edit(
      picked
        .filter((s) => !!s.fitText !== value)
        .map((s) => ({ ...s, fitText: value ? true : s.instanceOf ? false : undefined })),
    );
    context(undefined);
    panelTo('');
    root.current?.focus({ preventScroll: true });
  }
  const limits = canvasOverviewBounds(pickedScene);
  const hoverId = useRef<string | undefined>(undefined);
  const [measureId, measure] = useState<string>();
  const reference = measureId && !selection.has(measureId) ? ids.get(measureId) : undefined;
  const container = picked[0]?.parent ? ids.get(picked[0].parent) : undefined;
  const [labelPlan, setLabelPlan] = useState<{ selected: string[]; page: string }>();
  const labelTrigger = useRef<HTMLElement | null>(null);
  const pageHasLabels = useMemo(
    () => wires.some((w) => w.text.trim() && routes.has(w.id) && !w.locked),
    [wires, routes],
  );
  const canArrangeLabels =
    pageHasLabels && !play && !ed && !marquee && !drawing && !port && !wireDrag && !temp.length;
  function arrangeLabels() {
    if (!canArrangeLabels) return;
    labelTrigger.current = root.current?.querySelector('button[aria-label="Arrange labels"]') ?? null;
    context(undefined);
    panelTo('');
    setLabelPlan({ selected: wireSelection.filter((w) => w.text.trim()).map((w) => w.id), page: current.id });
  }
  function closeLabels(count?: number) {
    flushSync(() => setLabelPlan(undefined));
    if (count) tell(count === 1 ? 'Moved 1 label.' : 'Moved ' + count + ' labels.');
    const button = labelTrigger.current;
    (button?.isConnected ? button : root.current)?.focus({ preventScroll: true });
  }
  const [anchor, markAnchor] = useState<AlignmentReference>('selection');
  const alignable = useMemo(
    () =>
      !ed && !locked && picked.length > 0 && (picked.length > 1 || picked[0].parent)
        ? positionUnits(doc.shapes, selected)
        : undefined,
    [doc, selected, picked, ed, locked],
  );
  const canArrangeTools =
    interfaceVisible &&
    !play &&
    !drawing &&
    !port &&
    !armed &&
    !marquee &&
    !temp.length &&
    !wireDrag &&
    (tool === 'select' || tool === 'pan');
  const canAlign = !!alignable?.ok && !alignable.mixed &&
    (alignable.units.length > 1 || !!alignable.parent) && canArrangeTools;
  const canPosition = !!alignable?.ok && picked.length > 1 && canArrangeTools;
  function focusPosition() {
    if (!canPosition) return;
    flushSync(() => panelTo('properties'));
    root.current?.querySelector<HTMLInputElement>('.pr-position input')?.focus();
  }
  const aligning = panel === 'align' && canAlign && alignable?.ok ? alignable : undefined;
  const keyMembers = useMemo(() => {
    if (!aligning || typeof anchor !== 'object') return;
    return new Set(
      aligning.units.find((group) => group.some((s) => s.id === anchor.keyId))?.map((s) => s.id),
    );
  }, [aligning, anchor]);
  useLayoutEffect(() => {
    if (
      panel === 'align' &&
      (!aligning ||
        (typeof anchor === 'object' && !keyMembers?.size) ||
        (anchor === 'parent' && !aligning.parent))
    ) {
      panelTo('');
      root.current?.focus({ preventScroll: true });
    }
  }, [aligning, anchor, keyMembers, panel]);
  function openAlignment() {
    if (!canAlign || !alignable?.ok) return;
    markAnchor(alignable.units.length === 1 ? 'parent' : 'selection');
    context(undefined);
    panelTo('align');
  }
  function closeAlignment() {
    panelTo('');
    root.current?.focus({ preventScroll: true });
  }
  function applyAlignment(options: AlignmentOptions) {
    if (!canAlign || board.get() !== all) return;
    const plan = planAlignment(board, selected, { ...options, reference: aligning ? anchor : undefined });
    if (!plan.ok) {
      tell(plan.reason);
      return;
    }
    const result = plan.apply();
    if (!result.ok) tell(result.reason);
  }
  const [frameMove, setFrameMove] = useState<string[]>();
  const canMoveFrame =
    canArrangeTools && !ed && !locked && !!picked.length &&
    (alignable?.ok ?? (picked.length === 1 && !picked[0].group)) &&
    picked.every((s) => shown(s) && !['topic', 'wire', 'comment'].includes(s.kind) &&
      !managedFrameLayer(s) && !ancestors(s, ids).some(managedFrameLayer)) &&
    (picked.some((s) => s.parent) || owners.some((f) =>
      (!f.layout || f.layout === 'free') && !lockedBy(f) &&
      ![f, ...ancestors(f, ids)].some((s) => selection.has(s.id) || managedFrameLayer(s))));
  const moveTrigger = useRef<HTMLElement | null>(null);
  function openFrameMove() {
    if (!canMoveFrame || drag.current) return;
    moveTrigger.current = root.current?.querySelector('.pr-inspector [data-frame-move]') ?? null;
    context(undefined);
    setFrameMove([...selected]);
  }
  function closeFrameMove(moved?: string[]) {
    flushSync(() => setFrameMove(undefined));
    if (moved) {
      panelTo('');
      select(moved);
      const keep = new Set(moved);
      const placed = projectScene(board.get().shapes.filter((s) => (s.page ?? firstSheet.id) === current.id));
      fit(placed.filter((s) => keep.has(s.id)));
      tell('Moved ' + moved.length + (moved.length === 1 ? ' layer.' : ' layers.'));
    }
    const trigger = moveTrigger.current;
    (!moved && trigger?.isConnected ? trigger : root.current)?.focus({ preventScroll: true });
  }
  const [naming, setNaming] = useState<string[]>();
  const renameTrigger = useRef<HTMLElement | null>(null);
  const canName =
    !!picked.length &&
    !ed &&
    !locked &&
    !play &&
    !drawing &&
    !port &&
    !wireDrag &&
    !temp.length &&
    !marquee &&
    pickedScene.every(shown);
  const canGrid = canName && picked.every((s) => s.kind === 'frame');
  function openLayoutGrids() {
    if (!canGrid || drag.current) return;
    gridTrigger.current =
      root.current?.querySelector<HTMLElement>('button[aria-label="Layout grids"]') ?? null;
    panelTo('');
    context(undefined);
    editGrids([...selected]);
  }
  function toggleLayout() {
    panelTo('');
    context(undefined);
    showLayout((v) => !v);
    root.current?.focus({ preventScroll: true });
  }
  function openNames(seeds = selected) {
    if (!seeds.length || play || ed || drag.current) return;
    const fromLayers = panel === 'layers' || panel === 'frames';
    renameTrigger.current =
      root.current?.querySelector<HTMLElement>(
        fromLayers ? '[data-rename-layers]' : 'button[aria-label="Rename layers"]',
      ) ?? null;
    context(undefined);
    if (!fromLayers) panelTo('');
    setNaming([...seeds]);
  }
  function closeNames(changed?: number) {
    flushSync(() => setNaming(undefined));
    if (changed) tell(changed === 1 ? 'Renamed 1 layer.' : 'Renamed ' + changed + ' layers.');
    const trigger = renameTrigger.current;
    (trigger?.isConnected && !trigger.matches(':disabled')
      ? trigger
      : (root.current?.querySelector<HTMLInputElement>('[aria-label="Search layers"]') ?? root.current)
    )?.focus({ preventScroll: true });
  }
  const [sizePlan, setSizePlan] = useState<{ seeds: string[]; keyId?: string }>();
  const sizeTrigger = useRef<HTMLElement | null>(null);
  const canMatchSize = canAlign && alignable?.ok && alignable.units.length > 1;
  const canEditSize = canMatchSize || (!!only && !locked && !ed && canArrangeTools && shown(only));
  function focusWidth() {
    if (!canEditSize) return;
    flushSync(() => panelTo('properties'));
    root.current?.querySelector<HTMLInputElement>('.pr-selection-size input')?.focus();
  }
  function openMatchSize() {
    if (!canMatchSize || !alignable?.ok) return;
    sizeTrigger.current = root.current?.querySelector('button[aria-label="Match size"]') ?? null;
    const keyId =
      aligning && typeof anchor === 'object'
        ? aligning.units.find((group) => group.some((s) => s.id === anchor.keyId))?.[0].id
        : undefined;
    context(undefined);
    if (!aligning) panelTo('');
    setSizePlan({ seeds: [...selected], keyId });
  }
  function closeSizePlan(changed?: number) {
    flushSync(() => setSizePlan(undefined));
    if (changed) {
      tell(changed === 1 ? 'Updated 1 layer.' : 'Updated ' + changed + ' layers.');
      const changedIds = new Set(sizePlan?.seeds);
      const placed = projectScene(
        board.get().shapes.filter((s) => (s.page ?? firstSheet.id) === current.id && s.kind !== 'wire'),
      ).filter((s) => changedIds.has(s.id));
      const bounds = canvasOverviewBounds(placed);
      if (
        (bounds.x + cam.scrollX) * z < 0 ||
        (bounds.y + cam.scrollY) * z < 0 ||
        (bounds.x + bounds.width + cam.scrollX) * z > size.width ||
        (bounds.y + bounds.height + cam.scrollY) * z > size.height
      )
        fit(placed);
    }
    const trigger = sizeTrigger.current;
    (trigger?.isConnected ? trigger : root.current)?.focus({ preventScroll: true });
  }
  const [arranging, arrange] = useState<string[]>();
  const layoutTrigger = useRef<HTMLElement | null>(null);
  const canLayout =
    !locked &&
    !ed &&
    !play &&
    !drawing &&
    !port &&
    !temp.length &&
    !marquee &&
    ((canArrange &&
      (!container?.layout || container.layout === 'free') &&
      picked.every((s) => !s.group && !s.hidden && s.kind !== 'topic' && !s.layoutLink && !s.storySlot)) ||
      (!!only &&
        prototypeSource(only, ids) &&
        (!container?.layout || container.layout === 'free') &&
        wires.some((w) => !w.locked && (w.from === only.id || w.to === only.id))));
  function openLayout() {
    if (!canLayout) return;
    const seeds = only ? connectedSelection(all.shapes, [only.id]).ids : picked.map((s) => s.id);
    if (seeds.length < 2) {
      tell('Select at least two unlocked steps.');
      return;
    }
    layoutTrigger.current =
      root.current?.querySelector<HTMLButtonElement>('button[aria-label="Arrange flow"]') ?? null;
    context(undefined);
    panelTo('');
    arrange(seeds);
  }
  function closeLayout() {
    flushSync(() => arrange(undefined));
    const el = layoutTrigger.current;
    (el?.isConnected ? el : root.current)?.focus({ preventScroll: true });
  }
  const canWrap =
    picked.length > 0 &&
    !locked &&
    !ed &&
    picked.every((s) => s.kind !== 'topic' && s.parent === picked[0].parent) &&
    (!container?.layout || container.layout === 'free');
  const canAutoLayout = canWrap && (only?.kind !== 'frame' || !only.layout || only.layout === 'free');
  const canTransform =
    canArrange &&
    !locked &&
    !picked.some((s) => s.kind === 'frame') &&
    (!container?.layout || container.layout === 'free');
  const selectedFrame = only?.kind === 'frame' ? (ancestors(only, ids).at(-1)?.id ?? only.id) : undefined;
  const run = useMemo(
    () => (canTransform && pickedScene.every(shown) ? (linearOrder(picked) ?? gridOrder(picked)) : undefined),
    [canTransform, picked, folded],
  );
  const [orderId, setOrderId] = useState<string>();
  const canReorder =
    !aligning &&
    !!run &&
    interfaceVisible &&
    (tool === 'select' || tool === 'pan') &&
    !ed &&
    !play &&
    !port &&
    !marquee &&
    !drawing;
  useLayoutEffect(() => {
    if (!canReorder) return;
    const stage = root.current?.querySelector<HTMLElement>('.pr-stage');
    // Chromium can consume the next tap to stop a fling after a fast drag.
    // Only claim one-finger reorders and spacing drags. Leave pinching and toolbar scrolling alone.
    const onMove = (e: TouchEvent) => {
      if ((drag.current?.reorder || drag.current?.spacing) && e.touches.length === 1 && e.cancelable)
        e.preventDefault();
    };
    stage?.addEventListener('touchmove', onMove, { passive: false });
    return () => stage?.removeEventListener('touchmove', onMove);
  }, [canReorder]);
  useLayoutEffect(() => {
    const stage = root.current?.querySelector<HTMLElement>('.pr-stage');
    if (!stage) return;
    // A tap selects on pointerdown. Chromium may then synthesize a click on
    // a newly mounted toolbar button directly over the finger.
    const finishTap = (e: TouchEvent) => {
      if (!e.cancelable || e.touches.length || e.changedTouches.length !== 1) return;
      const t = e.changedTouches[0];
      const hit = stage.ownerDocument.elementFromPoint(t.clientX, t.clientY);
      if (hit?.closest('.pr-options') && root.current?.contains(hit)) e.preventDefault();
    };
    stage.addEventListener('touchend', finishTap, { passive: false });
    return () => stage.removeEventListener('touchend', finishTap);
  }, [board, play]);
  const sorting = panel === 'reorder' && canReorder;
  const currentIndex = sorting ? Math.max(0, run.ids.indexOf(orderId ?? '')) : 0;
  const activeId = run?.ids[currentIndex];
  const finishOrder = () => {
    panelTo('');
    root.current?.focus({ preventScroll: true });
  };
  const openOrder = () => {
    if (!canReorder) return;
    setOrderId(run.ids[0]);
    setTool('select');
    context(undefined);
    panelTo('reorder');
    root.current?.focus({ preventScroll: true });
  };
  function chooseItem(index: number) {
    if (!run?.ids[index]) return;
    setOrderId(run.ids[index]);
    root.current?.focus({ preventScroll: true });
  }
  function moveItem(index: number) {
    if (!sorting || !activeId || board.get() !== all) return;
    const changes = run.move(activeId, index);
    if (changes.length) {
      setOrderId(activeId);
      board.edit(changes);
    }
    root.current?.focus({ preventScroll: true });
  }
  const spacings = useMemo(() => {
    const axes = run?.direction === 'grid' ? [run.horizontal, run.vertical] : [run && linearSpacing(picked)];
    return axes.flatMap((axis) =>
      axis && axis.gap !== undefined && axis.gap <= 2000 ? [{ ...axis, gap: axis.gap }] : [],
    );
  }, [run, picked]);
  const canAdjustSpacing = spacings.length > 0 && canReorder && tool === 'select';
  useLayoutEffect(() => {
    const reorder = drag.current?.reorder;
    const copying = drag.current?.copying;
    if (!drag.current?.spacing && !reorder && !copying) return;
    drag.current = null;
    preview([]);
    if (copying) guide({});
    tell(
      copying
        ? 'The board changed. Try duplicating again.'
        : reorder
          ? 'The board changed. Reorder again.'
          : 'The board changed. Adjust spacing again.',
    );
  }, [all, current.id]);
  const focusSpacing = () => {
    panelTo('');
    context(undefined);
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>('.pr-spacing-grip')?.focus({ preventScroll: true }),
    );
  };
  const [pickerSize, measurePicker] = useState({ width: 0, height: 0 });
  const step = menu?.step;
  const hasQuickLabel = !!step?.side;
  const dockPicker = hasQuickLabel || step?.autoPlace || changing;
  const existing = step?.existing;
  const labelValid = validBranchLabel(quickLabel);
  const caption = hasQuickLabel && labelValid ? quickLabel.trim().replace(/\s+/gu, ' ') : '';
  useLayoutEffect(() => {
    if (!dockPicker) return;
    const el = root.current?.querySelector<HTMLElement>('[data-next-shape]');
    if (!el) return;
    const measure = () =>
      measurePicker((prev) =>
        prev.width === el.offsetWidth && prev.height === el.offsetHeight
          ? prev
          : { width: el.offsetWidth, height: el.offsetHeight },
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [dockPicker, labelValid, existing, pointEdit]);
  const quickLink = useMemo(() => {
    if (!existing || !destination || !labelValid || !existing.current()) return;
    return existing.plan(destination, { ...linkRoute, label: caption });
  }, [existing, destination, labelValid, caption, linkRoute, all]);
  const linkPreview = useMemo(() => {
    if (!quickLink?.ok) return;
    const edge = quickLink.edge;
    const previewRoutes = diagramPaths([...wires, edge], ids, shown);
    const path = previewRoutes.get(edge.id);
    if (!path) return;
    const card = ids.get(edge.to!)!;
    const source = ids.get(edge.from!)!;
    const bounds = diagramBounds(new Map([[edge.id, path]]), [edge]);
    return { path, card, source, bounds, edge, previewRoutes };
  }, [quickLink, wires, ids, folded]);
  const sidePoint = useMemo(() => {
    if (existing) return;
    const origin = step?.side && ids.get(step.source.id);
    return origin && step?.side ? quickPosition(origin, step.side, scene, shown, caption) : undefined;
  }, [step, ids, scene, folded, caption]);
  const canRepeat = (s: Shape) =>
    (s.kind === 'note' || diagramShape(s.kind)) &&
    !s.component &&
    !s.instanceOf &&
    !s.library &&
    canStartWire(s) &&
    shown(s) &&
    !lockedBy(s);
  // Only paint the proposed reflow. Hit testing, export, history and other
  // editors still use the committed scene until the placement is accepted.
  const layoutPicker = useMemo(() => {
    if (!step || existing || (!step.side && !step.autoPlace)) return;
    const origin = ids.get(step.source.id);
    const frame = origin?.parent && ids.get(origin.parent);
    if (!origin || !frame || !frame.layout || frame.layout === 'free' || !canRepeat(origin)) return;
    const point = sidePoint ?? step.point;
    const kind = quickKind ?? (isStepKind(origin.kind) ? origin.kind : nextShapes[0][0]);
    const card = step.side ? quickCard(origin, kind) : cardAtDrop(origin, kind, step);
    const plan = framedProposal(origin, card, point, step, linkRoute, caption || undefined, stepOrder(step.side));
    const review = { plan, card, point };
    const draft = plan.ok && plan.previewScene();
    if (!draft) return { review };
    const edge = draft.find((s) => s.kind === 'wire' && s.to === card.id);
    const items = paintOrder(draft.filter((s) => s.kind !== 'wire' && s.kind !== 'comment'));
    const projected = new Map(items.map((s) => [s.id, s]));
    const target = projected.get(card.id)!;
    const source = projected.get(origin.id)!;
    const previewRoutes = diagramPaths(edge ? [...wires, edge] : wires, projected, shown);
    const path = edge && previewRoutes.get(edge.id);
    const preview = {
      items: items.filter((s) => s.id !== card.id),
      source,
      projected,
      previewRoutes,
      scene: items,
      comments: draft.filter((s) => s.kind === 'comment'),
      frames: items.filter((s) => s.kind === 'frame' && shown(s)),
      topics: items.filter((s) => s.kind === 'topic'),
      paths: prototypePaths(projected, shown),
      ghost: {
        card: target,
        point: { x: target.x + target.width / 2, y: target.y + target.height / 2 },
        ...(edge && path ? { edge, path } : {}),
      },
    };
    return { review, preview };
  }, [board, all, step, existing, ids, folded, sidePoint, quickKind, linkRoute, caption, colorNote, wires]);
  const layoutDraft = layoutPicker?.preview;
  const slot = layoutPicker?.review.plan.ok && layoutPicker.review.plan.layout;
  // Leave the actual view intact while picking. In tight spaces the menu
  // and the selection get separate regions, even at high zoom.
  const changeDock =
    changing &&
    (size.width <= 680 ||
      size.height <= 520 ||
      (limits.width * view.zoom.value + 2 * (pickerSize.width + 24) > size.width &&
        limits.height * view.zoom.value + 2 * (pickerSize.height + 24) > size.height));
  const pickerView = useMemo(() => {
    if (changeDock) {
      const connected = new Set<string>();
      for (const wire of wires) {
        if (selection.has(wire.from!)) connected.add(wire.to!);
        if (selection.has(wire.to!)) connected.add(wire.from!);
      }
      const others = scene.filter((s) => s.kind !== 'frame' && !selection.has(s.id) && shown(s));
      const fit = (box: typeof limits) => shapePickerView(box, view, size, pickerSize, others);
      // Keep attached steps in view if that leaves a usable preview.
      const nearby = others.filter((s) => connected.has(s.id));
      if (nearby.length) {
        const flow = fit(canvasOverviewBounds([limits, ...nearby]));
        if (flow && Math.min(limits.width, limits.height) * flow.camera.zoom.value >= 44) return flow;
      }
      return fit(limits);
    }
    if (step && existing) {
      const origin = ids.get(step.source.id);
      if (!origin) return;
      const bounds = canvasOverviewBounds(
        linkPreview ? [origin, linkPreview.card, ...linkPreview.bounds] : [origin],
      );
      return shapePickerView(bounds, view, size, pickerSize, [], true);
    }
    if (step && layoutPicker) {
      const origin = ids.get(step.source.id)!;
      if (!layoutDraft)
        return shapePickerView(rotatedBounds(origin), view, size, pickerSize,
          scene.filter((s) => s.kind !== 'frame' && s.id !== origin.id && shown(s)));
      const { source, ghost, projected } = layoutDraft;
      const frame = projected.get(source.parent!)!;
      const fit = (items: Shape[]) => shapePickerView(canvasOverviewBounds(items), view, size, pickerSize);
      const whole = fit([frame, source, ghost.card]);
      if (whole && Math.min(ghost.card.width, ghost.card.height) * whole.camera.zoom.value >= 36) return whole;
      return fit([source, ghost.card]);
    }
    if (step?.autoPlace) {
      const origin = ids.get(step.source.id);
      if (!origin) return;
      // Keyboard placement can land beyond the visible row. Reserve the largest
      // default card while browsing so changing the shape never moves the menu.
      const bounds = canvasOverviewBounds([
        origin,
        { x: step.point.x - 96, y: step.point.y - 96, width: 192, height: 192 },
      ]);
      return shapePickerView(bounds, view, size, pickerSize);
    }
    if (!step || !sidePoint) return;
    return quickCreateView(
      ids.get(step.source.id)!,
      sidePoint,
      view,
      size,
      pickerSize,
      scene.filter((s) => s.kind !== 'frame' && s.id !== step.source.id && shown(s)),
    );
  }, [
    existing,
    linkPreview,
    layoutPicker,
    layoutDraft,
    changeDock,
    limits.x,
    limits.y,
    limits.width,
    limits.height,
    selection,
    wires,
    step,
    sidePoint,
    view,
    size,
    pickerSize,
    ids,
    scene,
    folded,
  ]);
  const alignDock = aligning && (size.width <= 680 || size.height <= 520);
  const alignSide = size.width > 680;
  const alignArea =
    aligning?.parent && anchor === 'parent'
      ? canvasOverviewBounds([...pickedScene, ids.get(aligning.parent.id)!])
      : limits;
  const cam =
    (linkPreview && pinView) ??
    pickerView?.camera ??
    (alignDock ? alignmentViewport(view, alignArea, size, alignSide) : view);
  const z = cam.zoom.value;
  // A group can span different surfaces. Share one two-tone overlay rather than
  // scanning the whole scene for each selected item.
  const selectionTone = useMemo(
    () => pickedScene.length === 1
      ? selectionSurface(layoutDraft?.source ?? pickedScene[0], layoutDraft?.scene ?? scene, stageTone, z, shown)
      : 'image',
    [pickedScene, scene, layoutDraft, stageTone, z, folded],
  );
  // Reuse passive item elements during pans. Interactive handles and text editors
  // are rendered separately and never cached.
  const compact = scene.length >= 750 && z < 0.12;
  const batch = useMemo(() => {
    if (
      !compact ||
      scene.some(
        (s) =>
          s.kind !== 'note' || s.gradient || s.angle || s.size * z > 3 || s.parent || s.radius || s.outline,
      )
    )
      return;
    const items = scene.filter((s) => !s.hidden && !selection.has(s.id) && s.id !== ed);
    if (!items.length) return;
    const bounds = canvasOverviewBounds(items);
    if (Math.max(bounds.width, bounds.height) * z > 4096) return;
    return items;
  }, [compact, scene, selection, ed, z]);
  function cardAt(p: Point) {
    return batch?.findLast((s) => s.x <= p.x && s.x + s.width >= p.x && s.y <= p.y && s.y + s.height >= p.y);
  }
  const shelfVisible =
    shapeShelf && !play && interfaceVisible && !menu && !panel && !ed && !armed && !wireDrag;
  const shelfOverlay = size.width <= 680 || size.height <= 480;
  const portSource =
    only &&
    pickedScene[0] &&
    shown(pickedScene[0]) &&
    !locked &&
    (!ed || (interfaceVisible && !panel && canRepeat(pickedScene[0]))) &&
    !play &&
    !drawing &&
    !port &&
    !activeWire &&
    !marquee &&
    !temp.length &&
    ['select', 'pan', 'connect'].includes(tool) &&
    canStartWire(only)
      ? pickedScene[0]
      : undefined;
  // Keep text shortcuts and the formatting bar while the four ports remain usable.
  const stepSource = ed ? undefined : portSource;
  const handleSource =
    portSource && !(shelfVisible && shelfOverlay) && hasPortSpace(portSource, z)
      ? portSource
      : undefined;
  // Do not let a touch port take over a nearby step. Hairlines and
  // captions have no usable center target, so they do not push ports away.
  const touchCenters = useMemo(() => {
    if (!touchTargets || !handleSource) return [];
    const margin = 110 / z;
    const b = rotatedBounds(handleSource);
    return scene.flatMap((s) => {
      if (s.id === handleSource.id || s.kind === 'frame' || Math.min(s.width, s.height) * z < 16) return [];
      const x = s.x + s.width / 2,
        y = s.y + s.height / 2;
      if (
        x < b.x - margin ||
        x > b.x + b.width + margin ||
        y < b.y - margin ||
        y > b.y + b.height + margin ||
        !shown(s)
      )
        return [];
      return [{ x, y }];
    });
  }, [touchTargets, handleSource, scene, folded, z]);
  const hint = menu?.step
    ? undefined
    : (wireDrag?.hit ?? (tool === 'connect' && !drag.current && !armed ? nearEdge : undefined));
  const highlight = hint && ids.get(hint.id);
  const starting = wireDrag?.source ?? armed;
  const startShape = starting && ids.get(starting.id);
  const draftBlocks = useMemo(
    () => (wireDrag || armed || port ? obstacleIndex(scene, shown) : undefined),
    [!!wireDrag, !!armed, !!port, ids, folded],
  );
  function portAt(s: Shape, p: Point, outer = false) {
    const size = Math.min(s.width, s.height);
    const range = Math.min((outer ? 17 : 14) / z, size * 0.34);
    // On small cards the midpoint magnet should leave room for a precise drop on either side.
    return nearestPort(s, p, range, precise.current ? 0 : Math.min(10 / z, size * 0.18));
  }
  function dropAt(p: Point, skip: string): Snap | undefined {
    const local = world(p);
    const top = document
      .elementsFromPoint(p.x, p.y)
      .find((el) => el.hasAttribute('data-shape') && root.current?.contains(el))
      ?.getAttribute('data-shape');
    const item = top ? ids.get(top) : cardAt(local);
    if (item && item.kind !== 'frame') {
      if (item.id === skip || lockedBy(item) || !shown(item)) return;
      return {
        id: item.id,
        port: portAt(item, local),
      };
    }
    // A small outside halo lets a drop just beyond the painted edge snap.
    let best: Snap | undefined,
      limit = 17 / z;
    for (let i = scene.length - 1; i >= 0; i--) {
      const node = scene[i];
      if (node.id === skip || (node.kind === 'frame' && node.id !== top)) continue;
      const r = rotatedBounds(node);
      if (
        local.x < r.x - limit ||
        local.x > r.x + r.width + limit ||
        local.y < r.y - limit ||
        local.y > r.y + r.height + limit ||
        !shown(node) ||
        lockedBy(node)
      )
        continue;
      const side = portAt(node, local, true);
      if (side) {
        const hit = connectionPort(node, side);
        const distance = Math.hypot(hit.x - local.x, hit.y - local.y);
        if (distance < limit) {
          limit = distance;
          best = { id: node.id, port: side };
        }
      }
    }
    // A containing frame is also the empty canvas for its own children.
    if (!best && item?.kind === 'frame' && item.id !== skip && !lockedBy(item) && shown(item)) {
      const fixed = ids.get(skip);
      if (fixed && !ancestors(fixed, ids).some((f) => f.id === item.id)) return { id: item.id };
    }
    return best;
  }
  function dragPreview(draft: WireDrag, wire?: Shape) {
    const from = draft.source?.id ?? wire?.from,
      to = wire?.to;
    const fixed = ids.get((draft.side === 'start' ? to : from)!);
    if (!fixed) return;
    const item = (draft.hit && ids.get(draft.hit.id)) ?? {
      ...fixed,
      ...draft.point,
      angle: 0,
      kind: 'rect' as const,
      id: '',
      parent: undefined,
      width: 0,
      height: 0,
    };
    const a = draft.side === 'start' ? item : fixed,
      b = draft.side === 'start' ? fixed : item;
    const provisional: Shape = {
      ...(wire ?? fixed),
      id: wire?.id ?? '',
      weight: wire?.weight,
      kind: 'wire',
      from: a.id,
      to: b.id,
      autoRoute: wire ? wire.autoRoute : true,
      routing: wire ? wire.routing : styleFrom(fixed.id).routing,
      fromPort: draft.side === 'start' ? draft.hit?.port : (draft.source?.port ?? wire?.fromPort),
      toPort: draft.side === 'start' ? wire?.toPort : draft.hit?.port,
    };
    return wirePath(provisional, a, b, ids, undefined, draft.hit ? draftBlocks : undefined);
  }
  const batchSelection = useMemo(
    () => (batch ? scene.filter((s) => selection.has(s.id) || s.id === ed) : scene),
    [scene, selection, ed, batch],
  );
  // Paint drafts only in the canvas. Selection, exports and collaboration keep the committed scene.
  const [paletteOpen, setPaletteOpen] = useState(false);
  const phoneInspector = panel === 'properties' && singlePane && !following;
  const designFocus = useMemo(() => {
    if (!phoneInspector || !only || paletteOpen) return;
    const frame = ancestors(only, ids).at(-1) ?? only;
    if (frame.kind === 'frame' && (frame.instanceOf || all.shapes.some((s) => s.instanceOf === frame.id)))
      return frame;
  }, [phoneInspector, only, ids, all, paletteOpen]);
  // Auto-layout frames have their own viewport adjustment on desktop.
  const layoutTarget =
    panel === 'properties' &&
    only?.kind === 'frame' &&
    (only.colorMode || (only.layout && only.layout !== 'free'))
      ? pickedScene[0]
      : undefined;
  const sizing =
    panel === 'properties' &&
    (canEditSize || canPosition) &&
    !paletteOpen &&
    !designFocus &&
    !following &&
    !(size.width > 680 && layoutTarget);
  const docked = (phoneInspector && (paletteOpen || !!designFocus)) || (sizing && size.width <= 680);
  const [colorPreview, previewColors] = useState<ReadonlyMap<string, Shape>>();
  const painted = useMemo(() => {
    if (layoutDraft) return layoutDraft.items;
    if (!colorPreview) return batchSelection;
    return batchSelection.map((s) => {
      const patch = colorPreview.get(s.id);
      return patch
        ? {
            ...s,
            fill: patch.fill,
            ink: patch.ink,
            gradient: patch.gradient,
            stroke: patch.stroke,
            interior: patch.interior,
          }
        : s;
    });
  }, [batchSelection, colorPreview, layoutDraft]);
  const passive = useMemo(() => new WeakMap<Shape, ReactNode>(), [components]);
  function passiveItem(s: Shape) {
    const cached = passive.get(s);
    if (cached) return cached;
    const element = (
      <div
        key={s.id}
        data-shape={s.id}
        data-kind={s.kind}
        data-locked={s.locked || undefined}
        className={'pr-item pr-' + s.kind}
        style={box(s)}
      >
        <Visual s={s} components={components} />
      </div>
    );
    passive.set(s, element);
    return element;
  }
  const visible = canvasNodeWindow({ ...size, x: cam.scrollX, y: cam.scrollY, zoom: z });
  const autoCamera = useRef<typeof center | undefined>(undefined);
  const lastFit = useRef<{
    camera: typeof center;
    ids?: Set<string>;
    auto: boolean;
    extra: ReturnType<typeof diagramBounds>;
  }>(undefined);
  const measured = useRef({ width: 0, height: 0 });
  // A fit command can arrive between a host resize and the observer's next
  // render. Consume the new dimensions now so it won't recenter twice.
  function viewportSize() {
    const box = canvasPane.current;
    const before = measured.current;
    if (!box) return before;
    const width = box.clientWidth,
      height = box.clientHeight;
    if (!width || !height || (width === before.width && height === before.height)) return before;
    const area = { width, height };
    measured.current = area;
    setSize(area);
    return area;
  }
  const fit = (
    shapes = scene,
    area: typeof size & { top?: number } = viewportSize(),
    auto = false,
    extra: ReturnType<typeof diagramBounds> = [],
  ) => {
    const wholePage = shapes === scene;
    shapes = shapes.filter(shown);
    if (!shapes.length) {
      autoCamera.current = undefined;
      camera(center);
      return;
    }
    const b = canvasOverviewBounds([...shapes, ...(wholePage ? diagramBounds(routes, wires) : extra)]);
    // Keep routed links above the bottom toolbar without changing selection zoom.
    if (wholePage)
      for (const path of paths) {
        if (path.below !== undefined) b.height = Math.max(b.height, path.below - b.y);
      }
    // On small canvases the zoom and creation bars stack below the art.
    // Keep the familiar center whenever the last row already clears them.
    const bottomTools = area.width <= 680 && interfaceVisible;
    const inset = visibleRulers ? (touchTargets ? 44 : 24) : 0;
    const v = Math.max(
      0.01,
      Math.min(
        1.25,
        (area.width - inset - (area.width <= 680 ? 56 : 190)) / b.width,
        (area.height - inset - (bottomTools ? 212 : 186)) / b.height,
      ),
    );
    const middle = (area.height + inset) / 2 + 5;
    const centerY = bottomTools ? Math.min(middle, area.height - 136 - (b.height * v) / 2) : middle;
    const next = {
      scrollX: (area.width + inset) / (2 * v) - b.x - b.width / 2,
      scrollY: (centerY + (area.top ?? 0)) / v - b.y - b.height / 2,
      zoom: { value: v },
    };
    lastFit.current = {
      camera: next,
      ids: wholePage ? undefined : new Set(shapes.map((s) => s.id)),
      auto,
      extra,
    };
    autoCamera.current = auto ? next : undefined;
    camera(next);
  };
  // Refit only when the user was still looking at a fitted view. A manually
  // positioned camera must not move when toggling rulers.
  useLayoutEffect(() => {
    const previous = lastFit.current;
    if (!previous || previous.camera !== view || play) return;
    const subset = previous.ids ? scene.filter((s) => previous.ids!.has(s.id)) : scene;
    if (subset.length) fit(subset, viewportSize(), previous.auto, previous.extra);
  }, [visibleRulers]);
  function focusSelection() {
    if (wireSelection.length) {
      const endpoints = new Set(wireSelection.flatMap((w) => [w.from!, w.to!]));
      const lines = new Map(wireSelection.map((w) => [w.id, routes.get(w.id)!]));
      fit(
        [...endpoints].map((id) => ids.get(id)!),
        viewportSize(),
        false,
        diagramBounds(lines, wireSelection),
      );
    } else if (pickedScene.length) fit(pickedScene);
    else return false;
    return true;
  }
  // Repeated edits should restore the original camera when the inspector closes.
  const inspectorCamera = useRef<{ original: typeof view; fit: typeof view } | undefined>(undefined);
  // The side column has already been deducted from the canvas viewport.
  // Keep visible neighboring frames for comparison when they fit at a similar zoom.
  useLayoutEffect(() => {
    if (singlePane || canvasPane.current?.clientWidth !== size.width) return;
    if ((!paletteOpen && !designFocus && !sizing) || panel !== 'properties' || following || !pickedScene.length)
      return;
    const previous = inspectorCamera.current;
    const original = previous?.fit === view ? previous.original : view;
    const width = size.width;
    const height = size.height - 76;
    if (width < 220 || height < 150) return;
    const left = docked ? 27 : 80,
      right = docked ? 27 : 36;
    const visibleArt = only?.kind === 'frame' ? frames.filter((f) => visible(f)) : [];
    const neighbors = canvasOverviewBounds(visibleArt);
    const available = width - left - right;
    // Keep the rotation target below the document toolbar, including its
    // touch hit area. In very short sheets leave room for the artwork too.
    const top = sizing && only && only.kind !== 'frame'
      ? Math.min(touchTargets ? 136 : 108, height - 44)
      : 76;
    const room = height - top - (sizing && docked && height < 180 ? 16 : 22);
    const useContext =
      !sizing &&
      !docked &&
      only &&
      visibleArt.includes(pickedScene[0]) &&
      neighbors.width * z * 0.75 < available &&
      neighbors.height * z * 0.75 < room;
    // Across frames the shared margins are easiest to compare in context.
    // Only fit the parents if the selected layers remain legible.
    const parents = sizing && alignable?.ok && alignable.mixed
      ? pickedScene.flatMap((s) => (s.parent && ids.get(s.parent)) || s)
      : [];
    const contextBounds = parents.length && canvasOverviewBounds([...parents, ...pickedScene]);
    const fitParents = contextBounds &&
      Math.min(available / contextBounds.width, room / contextBounds.height) >=
        0.72 * Math.min(original.zoom.value, available / limits.width, room / limits.height);
    const bounds = designFocus ? canvasOverviewBounds([designFocus]) : useContext ? neighbors :
      contextBounds && fitParents ? contextBounds : limits;
    if (sizing && !docked) {
      const zoom = original.zoom.value;
      const x = (bounds.x + original.scrollX) * zoom;
      const y = (bounds.y + original.scrollY) * zoom;
      if (x >= left && x + bounds.width * zoom <= width - right && y >= top && y + bounds.height * zoom <= height)
        return;
    }
    const scale = Math.max(
      0.01,
      Math.min(docked ? 1.25 : original.zoom.value, available / bounds.width, room / bounds.height),
    );
    const fit = {
      scrollX: (left + available / 2) / scale - bounds.x - bounds.width / 2,
      scrollY: (top + room / 2) / scale - bounds.y - bounds.height / 2,
      zoom: { value: scale },
    };
    inspectorCamera.current = { original, fit };
    camera(fit);
    return () => camera((current) => (current === fit ? original : current));
  }, [
    paletteOpen,
    docked,
    designFocus?.id,
    size.width,
    size.height,
    following,
    sizing && only?.id,
    sizing && canPosition && limits.x,
    sizing && canPosition && limits.y,
    sizing && limits.width,
    sizing && limits.height,
  ]);
  // Reserve room for the inspector on activation and reflow. Manual pans
  // and zooms stay independent while the inspector remains open.
  useLayoutEffect(() => {
    if (!layoutTarget || drag.current || singlePane || size.width <= 680 || following) return;
    const width = canvasPane.current?.clientWidth ?? size.width;
    const left = (layoutTarget.x + cam.scrollX) * z,
      top = (layoutTarget.y + cam.scrollY) * z;
    if (
      left < 72 ||
      left + layoutTarget.width * z > width - 48 ||
      top < 90 ||
      top + layoutTarget.height * z > size.height - 76
    ) {
      const inView = layoutTarget.colorMode ? frames.filter((f) => visible(f)) : [];
      const area = canvasOverviewBounds(inView);
      // Keep neighboring frames available for comparisons if doing so
      // does not require zooming out more than a quarter of the current view.
      const keep =
        inView.includes(layoutTarget) &&
        area.width * z * 0.75 < width - 160 &&
        area.height * z * 0.75 < size.height - 170;
      fit(keep ? inView : [layoutTarget], { width, height: size.height });
    }
  }, [layoutTarget?.id, layoutTarget?.width, layoutTarget?.height]);
  useLayoutEffect(() => {
    const host = root.current;
    if (!host || !interfaceVisible || size.width <= 680) return;
    const flyout = host.querySelector<HTMLElement>('.pr-fly');
    const tools = host.querySelector<HTMLElement>('.pr-tools');
    const trigger = tools?.querySelector<HTMLElement>('[data-flyout="' + panel + '"]');
    if (!flyout || !tools || !trigger) return;
    const placeMenu = () => {
      const anchor = trigger.offsetTop - tools.scrollTop + tools.offsetTop - tools.offsetHeight / 2;
      const maxTop = host.clientHeight - flyout.offsetHeight - 70;
      flyout.style.top = Math.max(68, Math.min(maxTop, anchor)) + 'px';
    };
    placeMenu();
    const observer = new ResizeObserver(placeMenu);
    observer.observe(flyout);
    observer.observe(tools);
    tools.addEventListener('scroll', placeMenu);
    return () => {
      observer.disconnect();
      tools.removeEventListener('scroll', placeMenu);
      flyout.style.top = '';
    };
  }, [panel, size.width, size.height, density, interfaceVisible]);
  const world = (p: Point) => {
    const r = root.current!.getBoundingClientRect();
    return { x: (p.x - r.left) / z - cam.scrollX, y: (p.y - r.top) / z - cam.scrollY };
  };
  const zoomStep = (direction: number) => {
    const percent = Math.round(z * 100);
    const step = percent < 10 || (percent === 10 && direction < 0) ? 1 : 10;
    zoom((percent + direction * step) / (100 * z));
  };
  const zoom = (factor: number) => {
    follow(undefined);
    camera((v) => canvasZoom({ ...v, ...size }, v.zoom.value * factor));
  };
  const set = (s: Shape, patch: Partial<Shape>) => {
    const current = board.get().shapes.find((t) => t.id === s.id);
    if (current) board.edit([{ ...current, ...patch }]);
  };
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => tell(''), 3600);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const cancel = () => {
      penPointer.current = undefined;
      touch.current.clear();
      pinching.current = false;
      dragWire(undefined);
      armPort(undefined);
      previewBend(undefined);
      showWirePreview(undefined);
      setMoveHover(undefined);
      showDrop(undefined);
      showFlowDrop(undefined);
      drag.current = null;
      panning(false);
      guide({});
      preview([]);
      mark(undefined);
    };
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      clearTimeout(laserTimer.current);
    };
  }, []);
  function endVector(closed = false) {
    if (nodes.length < (closed ? 3 : 2)) return;
    const path = { ...createPath(nodes, closed), ...pen };
    insert([place(path)]);
    editPath(path.id);
  }
  const mode = (t: Tool, routing: Shape['routing'] = 'curve') => {
    armPort(undefined);
    hoverPort(undefined);
    branchFrom(undefined);
    showEdge(undefined);
    dragWire(undefined);
    if (t === 'line' || t === 'arrow' || nextShapes.some(([k]) => k === t)) rememberKind(t as Kind);
    if (t === 'connect') setNextRouting(routing);
    movePin(undefined);
    setNodes([]);
    chooseWire(undefined);
    drawWith(undefined);
    setTool(t);
    point(undefined);
    context(undefined);
    seed(undefined);
    link(undefined);
    panelTo('');
    if (t !== 'connect' && t !== 'pan') select([]);
  };
  const reset = () => {
    editPath(undefined);
    penPointer.current = undefined;
    dragWire(undefined);
    armPort(undefined);
    previewBend(undefined);
    showWirePreview(undefined);
    setMoveHover(undefined);
    showDrop(undefined);
    showFlowDrop(undefined);
    drag.current = null;
    guide({});
    trail([]);
    panning(false);
    rename(undefined);
    preview([]);
    mark(undefined);
    setEd(undefined);
    show(undefined);
    mode('select');
    tell('');
  };
  function topicAction(action: 'child' | 'sibling' | 'layout' | 'fold') {
    if (only?.kind !== 'topic' || locked) return;
    try {
      const parent = action === 'sibling' ? doc.shapes.find((s) => s.id === only.branchOf) : only;
      if (!parent) return;
      const fresh = action === 'child' || action === 'sibling' ? topic(0, 0, 'New topic', parent) : undefined;
      const source =
        action === 'fold'
          ? { ...parent, collapsed: !parent.collapsed }
          : fresh
            ? { ...parent, collapsed: false }
            : parent;
      const items = doc.shapes.map((s) => (s.id === parent.id ? source : s));
      if (fresh) items.push(fresh);
      const edits = layoutTopics(items, source.id);
      board.edit(edits);
      if (fresh) {
        const inserted = edits.find((s) => s.id === fresh.id)!;
        if (!canvasNodeWindow({ ...size, x: cam.scrollX, y: cam.scrollY, zoom: z }, -50)(inserted))
          fit(edits);
        setTool('select');
        select([]);
        seed(undefined);
        setEd(fresh.id);
      }
    } catch {
      tell('Check branch locks and nesting before editing.');
    }
  }
  function group() {
    return copyFamily([...doc.shapes, ...wires], ed ? [ed] : selected);
  }
  function fragment() {
    return copyFragment(
      [...doc.shapes, ...wires],
      group().map((s) => s.id),
      all.variables,
    );
  }
  function pasteItems(items: DocumentData, at?: Point) {
    const pasted = pasteFragment(items, at);
    if (!pasted.length) return;
    const bounds = canvasOverviewBounds(projectScene(pasted).filter((s) => s.kind !== 'wire'));
    const inside = canvasNodeWindow({ ...size, x: cam.scrollX, y: cam.scrollY, zoom: z }, 0);
    const results = !at && !inside(bounds) ? pasteFragment(items, ctx.center) : pasted;
    const { shapes, variables } = bindPastedVariables(
      items,
      results,
      items === cached.current ? all : undefined,
    );
    if (!importItems(shapes, { variables })) return;
    select(results.filter((s) => !s.parent && s.kind !== 'wire').map((s) => s.id));
  }
  function remove() {
    if (locked || !picked.length) return;
    const items = group();
    if (items.some((s) => s.kind === 'topic' && s.locked)) {
      tell('Unlock the branch before deleting.');
      return;
    }
    const gone = new Set(items.map((s) => s.id));
    board.edit(
      doc.shapes
        .filter((s) => s.to && gone.has(s.to) && !gone.has(s.id))
        .map((s) => ({ ...s, to: undefined, interaction: undefined, condition: undefined })),
      [...gone],
    );
    select([]);
    context(undefined);
    link(undefined);
  }
  function commitInsert(target: Board, items: Shape[], incoming: PageResources = {}) {
    const changes = items.map((s) => ({ ...s, page: current.id === firstSheet.id ? undefined : current.id }));
    const prior = target.get();
    const resources = importedResources(prior, incoming);
    const append = <T,>(base: T[] | undefined, extra: T[] | undefined) =>
      extra?.length ? [...(base ?? []), ...extra] : undefined;
    target.edit(
      changes,
      [],
      undefined,
      undefined,
      append(prior.styles, resources.styles),
      undefined,
      append(prior.variantSets, resources.variantSets),
      append(prior.colorModes, resources.colorModes),
      append(prior.variables, resources.variables),
    );
  }
  function insert(items: Shape[], resources?: PageResources) {
    commitInsert(board, items, resources);
    mode('select');
    select(items.filter((s) => s.kind !== 'wire').map((s) => s.id));
  }
  const duplicateSource = useRef(new Map<string, { source: string; chosen: string[] }>());
  // Only a local translation or turn of the current copy can extend the
  // repeat. Switching selections or receiving a board revision ends it.
  const recentCopy = useRef<{ base: DocumentData; originals: Shape[]; ids: string[] } | undefined>(undefined);
  const [repeat, setRepeat] = useState<{ seeds: string[]; step?: CopyStep }>();
  const repeatTrigger = useRef<HTMLElement | null>(null);
  const repeatRoots = useMemo(() => copyRoots(picked), [picked]);
  const repeatParent = repeatRoots[0]?.parent;
  const repeatLayout = repeatParent ? ids.get(repeatParent)?.layout : undefined;
  const canRepeatCopies =
    !!repeatRoots.length &&
    !ed &&
    !locked &&
    !play &&
    !drawing &&
    !port &&
    !marquee &&
    !temp.length &&
    repeatRoots.every((s) => !s.hidden && !s.layoutLink && s.parent === repeatParent) &&
    (!repeatLayout || repeatLayout === 'free');
  useLayoutEffect(() => {
    const c = recentCopy.current;
    if (
      c &&
      (c.base !== all || ed || c.ids.length !== selection.size || !c.ids.every((id) => selection.has(id)))
    )
      recentCopy.current = undefined;
  }, [all, selection, ed]);
  function repeatStepForSelection() {
    const c = recentCopy.current;
    if (
      !c ||
      c.base !== all ||
      !canRepeatCopies ||
      c.ids.length !== selection.size ||
      !c.ids.every((id) => selection.has(id))
    )
      return;
    const active = new Map(picked.map((s) => [s.id, s]));
    return copyStep(
      c.originals,
      c.ids.flatMap((id) => active.get(id) ?? []),
    );
  }
  function openRepeat() {
    if (!canRepeatCopies) return;
    repeatTrigger.current = root.current?.querySelector('button[aria-label="Repeat copies"]') ?? null;
    context(undefined);
    panelTo('');
    setRepeat({ seeds: picked.map((s) => s.id), step: repeatStepForSelection() });
  }
  function finishCopies(originals: Shape[], sets: string[][], grid = false) {
    const sources = originals.map((s) => s.id);
    const last = sets[sets.length - 1];
    if (duplicateSource.current.size + sets.length * sources.length > 50000) duplicateSource.current.clear();
    const chosen = grid ? [...sources, ...sets.flat()] : last;
    for (const ids of sets)
      ids.forEach((id, i) => duplicateSource.current.set(id, { source: sources[i], chosen }));
    mode('select');
    select(chosen);
    const data = board.get();
    const byId = new Map(data.shapes.map((s) => [s.id, s]));
    const prior = sets.length > 1 ? sets[sets.length - 2].map((id) => byId.get(id)!) : originals;
    recentCopy.current = grid ? undefined : { base: data, originals: prior, ids: last };
  }
  function commitCopies(originals: Shape[], copies: Shape[]) {
    const problem = checkCopyRules(all.shapes, copies, currentRule.current);
    if (problem || board.get() !== all) {
      tell(problem || 'The board changed. Try duplicating again.');
      return;
    }
    try {
      commitInsert(board, copies);
    } catch {
      tell('Could not duplicate. Check the board limits.');
      return;
    }
    finishCopies(copyRoots(originals), [copyRoots(copies).map((s) => s.id)]);
  }
  function moveSelection(updates: Shape[]) {
    const recent = recentCopy.current;
    const valid = recent?.base === all && board.get() === all;
    board.edit(updates);
    if (valid && recent) recentCopy.current = { ...recent, base: board.get() };
  }
  function historyStep(redo: boolean) {
    recentCopy.current = undefined;
    const before = new Set(doc.shapes.map((s) => s.id));
    if (redo) board.redo();
    else board.undo();
    const after = board.get().shapes.filter((s) => (s.page ?? firstSheet.id) === current.id);
    const live = new Set(after.map((s) => s.id));
    if (redo) {
      const restored = after.find((s) => !before.has(s.id) && duplicateSource.current.has(s.id));
      if (restored) {
        select(duplicateSource.current.get(restored.id)!.chosen.filter((id) => live.has(id)));
        return;
      }
    }
    const mapped = selected.map((id) =>
      live.has(id) ? id : (duplicateSource.current.get(id)?.source ?? id),
    );
    select([...new Set(mapped)]);
  }
  const currentRule = useRef(connectionRule);
  currentRule.current = connectionRule;
  function changeConnection(
    from: string,
    to: string | Shape,
    edgeId?: string,
    ports: { fromPort?: ConnectionPort | null; toPort?: ConnectionPort | null; label?: string } = {},
    { routing, dash, stroke, weight, startTip, endTip }: QuickLinkRoute = { routing: nextRouting ?? 'curve' },
  ) {
    const result = connectShapes(board, from, to, {
      edgeId,
      rule: currentRule.current,
      routing,
      dash,
      stroke,
      weight,
      startTip,
      endTip,
      ...ports,
      autoRoute: true,
    });
    if (!result.ok) {
      tell(result.reason);
      return;
    }
    tell('');
    return result.edge;
  }
  function bindSide(which: 'fromPort' | 'toPort', side: ConnectionPort | null) {
    if (activeWire) changeConnection(activeWire.from!, activeWire.to!, activeWire.id, { [which]: side });
  }
  function finishConnection(source: Snap, dest: Snap, style: QuickLinkRoute) {
    const result = changeConnection(
      source.id,
      dest.id,
      undefined,
      { fromPort: source.port, toPort: dest.port },
      style,
    );
    mode('select');
    if (result) chooseWire(result.id);
  }
  function openChange() {
    if (!canChange) return;
    panelTo('');
    tell('');
    previewKind(undefined);
    context({
      x: (limits.x + cam.scrollX) * z,
      y: (limits.y + cam.scrollY) * z,
      layers: [],
      change: {
        base: all,
        ids: new Set(picked.map((s) => s.id)),
        variable: picked.some((s) => !!s.displayVariable),
        original: picked.every((s) => s.kind === picked[0].kind) ? picked[0].kind : undefined,
      },
    });
  }
  function chooseKind(kind: Kind) {
    if (!changing) return addStep(kind);
    if (!isStepKind(kind)) return;
    context(undefined);
    root.current?.focus({ preventScroll: true });
    if (changing.base !== board.get()) {
      tell('The board changed. Select the shapes again.');
      return;
    }
    const result = changeShapes(board, [...changing.ids], kind, currentRule.current);
    if (!result.ok) tell(result.reason);
    else if (result.changed.length) rememberKind(kind);
  }
  useLayoutEffect(() => {
    if (
      changing &&
      (changing.base !== all ||
        !canChange ||
        picked.length !== changing.ids.size ||
        picked.some((s) => !changing.ids.has(s.id)))
    ) {
      context(undefined);
      tell('The board changed. Select the shapes again.');
      root.current?.focus({ preventScroll: true });
    }
  }, [changing, all, picked, canChange]);
  useLayoutEffect(() => {
    if (!shapeMenu) return;
    const el = root.current?.querySelector('[data-next-shape]');
    // A direction change reopens this picker. Keep its current shape.
    const kind = changing ? changing.original : (quickKind ?? ids.get(menu!.step!.source.id)?.kind);
    const index = choices.findIndex(([id]) => id === kind);
    // Mixed selections have no default shape. Focus Cancel until a tile is chosen.
    const buttons = el?.querySelectorAll('button');
    if (existing) el?.querySelector<HTMLInputElement>('[role=combobox]')?.focus({ preventScroll: true });
    else buttons?.[index >= 0 ? index : changing ? buttons.length - 1 : 0]?.focus({ preventScroll: true });
    function close(e: Event) {
      if (e.target instanceof Element && e.target.closest('[data-link-pin]') && root.current?.contains(e.target))
        return;
      if (!el?.contains(e.target as Node)) context(undefined);
    }
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('focusin', close, true);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('focusin', close, true);
    };
  }, [shapeMenu]);
  // Follow visible edges on this page, including edits made after a reload.
  // A sibling follows its own leg rather than another wire at the fork.
  const incomingStyle = useMemo(() => {
    const id = step?.sibling?.id;
    const child = step?.source.id ?? only?.id;
    if (!child) return;
    return commonLineStyle(wires.filter((w) => (id ? w.id === id : w.to === child) && routes.has(w.id)));
  }, [step, only?.id, wires, routes]);
  function styleFrom(id: string): QuickLinkRoute {
    if (tool === 'connect') return { routing: nextRouting ?? 'curve' };
    const style = id === (step?.source.id ?? only?.id)
      ? incomingStyle
      : commonLineStyle(wires.filter((w) => w.to === id && routes.has(w.id)));
    return { ...style, routing: style?.routing ?? 'curve' };
  }
  function resetQuickLine(match: boolean) {
    const { fromPort, toPort } = linkRoute;
    const style = match ? incomingStyle : undefined;
    setLinkRoute({ ...style, routing: style?.routing ?? 'curve', fromPort, toPort });
    reportLink('');
  }
  function swapQuickTips() {
    const { startTip, endTip } = wireEnds(linkRoute);
    setLinkRoute({ ...linkRoute, startTip: endTip, endTip: startTip });
    reportLink('');
  }
  function offerStep(proposal: NewStep, style = styleFrom(proposal.source.id)) {
    const { point, side } = proposal;
    hoverPort(undefined);
    if (!side || !menu?.step) {
      previewKind(undefined);
      labelQuick('');
      setLinkRoute(style);
    }
    const x = (point.x + cam.scrollX) * z,
      y = (point.y + cam.scrollY) * z;
    armPort(undefined);
    link(undefined);
    panelTo('');
    context({
      x,
      y,
      layers: [],
      step: proposal,
    });
  }
  function offerAtDrop(source: Snap, point: Point) {
    const r = root.current!.getBoundingClientRect();
    const x = r.left + (point.x + cam.scrollX) * z,
      y = r.top + (point.y + cam.scrollY) * z;
    const top = document.elementFromPoint(x, y);
    if (!top?.closest('.pr-stage') || !root.current!.contains(top)) return;
    const id = document
      .elementsFromPoint(x, y)
      .find((node) => node.hasAttribute('data-shape') && root.current!.contains(node))
      ?.getAttribute('data-shape');
    const item = id ? ids.get(id) : cardAt(point);
    if (item && (item.kind !== 'frame' || lockedBy(item))) return;
    offerStep({ source, point });
  }
  function nextPosition(origin: Shape, width = 192, height = 192, gap = 80) {
    const bounds = rotatedBounds(origin);
    const y = bounds.y + bounds.height / 2;
    const preferred = bounds.x + bounds.width + width / 2 + gap;
    let x = preferred;
    const row = scene
      .filter((s) => s.kind !== 'frame' && shown(s))
      .map(rotatedBounds)
      .filter((box) => Math.abs(box.y + box.height / 2 - y) < (height + box.height) / 2 + 8)
      .sort((a, b) => a.x - b.x);
    for (const box of row) {
      if (box.x >= x + width / 2 + 8) break;
      x = Math.max(x, box.x + box.width + width / 2 + gap);
    }
    return fitQuickStep(origin, scene, shown, { x, y }, { x: preferred, y }, true, 1, width, height);
  }
  // Continue an explicit direction only while its newest card is active.
  // Returning to an older card starts a fresh row.
  const direction =
    lastBranch?.child === only?.id && lastBranch?.side
      ? lastBranch.side
      : only?.parent && ids.get(only.parent)?.layout === 'vertical'
        ? 'bottom'
        : undefined;
  useLayoutEffect(() => {
    if (lastBranch && lastBranch.child !== only?.id) branchFrom(undefined);
  }, [lastBranch, only?.id]);
  function chooseNext(origin: Shape, side: ConnectionSide = direction ?? 'right') {
    offerStep({
      source: { id: origin.id, port: side },
      point: quickPosition(origin, side, scene, shown),
      side,
      sibling: step?.sibling,
    });
  }
  function quickSide(origin: Shape, side: ConnectionSide) {
    if (origin.kind === 'note') repeatStep(origin, side);
    else chooseNext(origin, side);
  }
  function nextStep() {
    if (stepSource)
      offerStep({ source: { id: stepSource.id }, point: nextPosition(stepSource), autoPlace: true });
  }
  type PendingStep = {
    plan: FramedPlan;
    card: Shape;
    point: Point;
    connection: Pick<NewStep, 'source' | 'side' | 'sibling' | 'autoPlace'>;
    label?: string;
    style: QuickLinkRoute;
  };
  const [pendingStep, reviewStep] = useState<PendingStep>();
  function stepOrder(side?: ConnectionSide): StepOrder {
    return side === 'left' || side === 'top' ? 'before' : 'after';
  }
  function framedProposal(
    origin: Shape,
    card: Shape,
    point: Point,
    connection: PendingStep['connection'],
    style: QuickLinkRoute,
    label: string | undefined,
    order?: StepOrder,
    fromPort?: Shape['fromPort'],
  ) {
    const proposed = { ...card, x: point.x - card.width / 2, y: point.y - card.height / 2 };
    return planFramedStep(board, origin.id, proposed, {
      ...style,
      fromPort,
      label,
      order,
      unconnected: !label && !connection.autoPlace && origin.kind === 'note' && card.kind === 'note',
    });
  }
  function startWriting(
    card: Shape,
    point: Point,
    placement: 'auto' | 'drop' | 'repeat',
    connection: PendingStep['connection'],
    label?: string,
    style = linkRoute,
    order?: StepOrder,
  ) {
    const proposed = { ...card, x: point.x - card.width / 2, y: point.y - card.height / 2 };
    const origin = ids.get(connection.source.id);
    const separateNote =
      !label && card.kind === 'note' && origin?.kind === 'note' && placement !== 'drop' && !connection.autoPlace;
    const fromPort = origin && connection.side
      ? quickStartPort(origin, connection.side, point, style, wires, routes)
      : connection.source.port;
    const frame = placement !== 'drop' && origin?.parent ? ids.get(origin.parent) : undefined;
    const framed = frame && origin && canRepeat(origin);
    const automatic = framed && frame.layout && frame.layout !== 'free';
    if (framed && (automatic || outsideFrame(frame, proposed))) {
      const plan = framedProposal(
        origin,
        card,
        point,
        connection,
        style,
        label,
        automatic ? order ?? stepOrder(connection.side) : undefined,
        automatic ? undefined : fromPort,
      );
      if (!plan.ok) return tell(plan.reason);
      if (placement === 'repeat' && plan.canAppend) {
        const result = plan.apply('frame', currentRule.current);
        if (!result.ok) return tell(result.reason);
        focusFramedStep(result.id, connection, plan.layout);
        return;
      }
      reviewStep({ plan, card, point, connection, label, style });
      return;
    }
    const target = framed
      ? { ...proposed, parent: frame.id, x: proposed.x - frame.x, y: proposed.y - frame.y }
      : place(proposed);
    if (!separateNote) {
      if (!changeConnection(connection.source.id, target, undefined, { fromPort, label }, style)) return;
    } else commitInsert(board, [target]);
    focusNewStep(target, point, placement === 'drop' ? 'drop' : 'auto', connection);
  }
  function orderFramedStep(order: StepOrder) {
    if (!pendingStep?.plan.current()) return;
    const { card, point, connection, label, style } = pendingStep;
    startWriting(card, point, 'auto', connection, label, style, order);
  }
  function finishFramedStep(added = false) {
    if (!pendingStep) return;
    const { card, connection } = pendingStep;
    flushSync(() => reviewStep(undefined));
    root.current?.focus({ preventScroll: true });
    if (added) focusFramedStep(card.id, connection, pendingStep.plan.layout);
    else if (connection.sibling && ids.has(connection.sibling.child)) select([connection.sibling.child]);
  }
  function focusFramedStep(id: string, connection: PendingStep['connection'], layout: FramedPlan['layout']) {
    const actual = projectScene(
      board.get().shapes.filter((s) => (s.page ?? firstSheet.id) === current.id),
    ).find((s) => s.id === id);
    if (!actual) return;
    const center = { x: actual.x + actual.width / 2, y: actual.y + actual.height / 2 };
    // After an explicit position change the next repeat follows the accepted order.
    if (actual.parent && layout) {
      const before = layout.order === 'before';
      const side = layout.mode === 'vertical' ? (before ? 'top' : 'bottom') : before ? 'left' : 'right';
      connection = { ...connection, side };
    }
    focusNewStep(actual, center, 'auto', connection);
  }
  function retryFramedStep() {
    if (!pendingStep) return;
    const { card, connection, label, style } = pendingStep;
    const origin = stepOrigin({ ...connection, point: pendingStep.point });
    finishFramedStep();
    if (!origin || !canRepeat(origin)) return;
    select([origin.id]);
    if (connection.autoPlace) {
      offerStep({ ...connection, point: nextPosition(origin) }, style);
    } else {
      const side = connection.side ?? 'right';
      offerStep({
        ...connection,
        source: { id: origin.id, port: side },
        side,
        point: quickPosition(origin, side, scene, shown, label),
      }, style);
    }
    labelQuick(label ?? '');
    previewKind(card.kind);
  }
  function focusNewStep(
    target: Shape,
    point: Point,
    placement: 'auto' | 'drop',
    connection?: PendingStep['connection'],
  ) {
    mode('select');
    select([target.id]);
    // Only automatic placement needs to reserve a full set of ports.
    // A free drop should stay at the point the user chose.
    const clearance = placement === 'auto' ? (touchTargets ? 84 : 56) : 12;
    camera((v) => revealStep(v, size, target, point, clearance));
    if (connection)
      branchFrom({
        origin: connection.source.id,
        side: connection.side,
        child: target.id,
      });
    rememberKind(target.kind);
    setEd(target.id);
  }
  const stepArea = labelArea(size);
  function repeatStep(origin: Shape, side: ConnectionSide | undefined = direction) {
    if (!canRepeat(origin)) return;
    const { kind, width, height } = origin;
    const next = quickCard(origin);
    const point = side
      ? quickPosition(origin, side, scene, shown)
      : nextPosition(origin, width, height, kind === 'note' ? 24 : 80);
    startWriting(
      next,
      point,
      'repeat',
      { source: { id: origin.id, port: side }, side },
      undefined,
      styleFrom(origin.id),
    );
  }
  function incomingBranch(child: Shape) {
    if (!canRepeat(child)) return;
    const prev = siblingBranch(child, wires, ids);
    return prev && canRepeat(prev.origin) ? prev : undefined;
  }
  const sibling =
    only &&
    pickedScene[0] &&
    !menu &&
    !play &&
    !port &&
    !wireDrag &&
    !drawing &&
    !temp.length &&
    !locked &&
    (tool === 'select' || tool === 'pan')
      ? incomingBranch(pickedScene[0])
      : undefined;
  function addSibling() {
    if (!sibling || !only) return;
    const { origin, side, edge } = sibling;
    select([origin.id]);
    offerStep(
      {
        source: { id: origin.id, port: side },
        point: quickPosition(origin, side, scene, shown),
        side,
        sibling: { id: edge.id, child: only.id },
      },
      { ...connectorStyle([edge]), routing: edge.routing ?? 'curve' },
    );
    previewKind(only.kind);
  }
  function cancelContext() {
    const child = step?.sibling && ids.get(step.sibling.child);
    if (child && shown(child)) select([child.id]);
    context(undefined);
    root.current?.focus({ preventScroll: true });
  }
  const adjusting = existing?.current() && linkPreview ? pointEdit : undefined;
  useLayoutEffect(() => {
    if (adjusting || !pointEdit) return;
    setLinkRoute(pointEdit.original);
    editPoint(undefined);
  }, [adjusting, pointEdit]);
  function startPoint(key: PortKey) {
    if (!linkPreview || !existing?.current() || pointEdit) return;
    const { source, card, path } = linkPreview;
    const value = linkRoute[key];
    const point =
      typeof value === 'object'
        ? value
        : key === 'fromPort'
          ? nearestConnectionPoint(source, path)
          : nearestConnectionPoint(card, { x: path.tx, y: path.ty });
    editPoint({ key, original: linkRoute });
    setLinkRoute({ ...linkRoute, [key]: point });
    reportLink('');
  }
  function endPoint(accept: boolean) {
    if (!adjusting) return;
    if (!accept) setLinkRoute(adjusting.original);
    flushSync(() => editPoint(undefined));
    const selector = adjusting.key === 'fromPort' ? 'Start side' : 'End side';
    root.current
      ?.querySelector<HTMLSelectElement>('[data-quick-link] [aria-label="' + selector + '"]')
      ?.focus({ preventScroll: true });
  }
  function pickDestination(id?: string) {
    targetStep(id);
    reportLink('');
  }
  function toggleExisting(open: boolean) {
    if (!menu || !step?.side) return;
    const review = open ? reviewQuickLinks(board, step.source.id) : undefined;
    if (open && !step.existing)
      setLinkRoute({ ...linkRoute, fromPort: step.side, toPort: undefined });
    pickDestination(review?.targets[0]?.id);
    context({ ...menu, step: { ...step, existing: review } });
  }
  function stepOrigin(proposal: NewStep) {
    const { source, side, sibling: previous } = proposal;
    const origin = ids.get(source.id);
    if (!origin || !canStartWire(origin) || !shown(origin) || lockedBy(origin) || (side && !canRepeat(origin))) {
      tell('This starting object is no longer available.');
      return;
    }
    if (previous) {
      const child = ids.get(previous.child);
      const current = child && incomingBranch(child);
      if (!current || current.edge.id !== previous.id || current.origin.id !== source.id) {
        tell('The incoming connection changed. Choose the branch again.');
        return;
      }
    }
    return origin;
  }
  function connectExisting() {
    if (!step || !quickLink?.ok || !linkPreview || pointEdit || pinView) return;
    const origin = stepOrigin(step);
    if (!origin) {
      cancelContext();
      return;
    }
    const result = quickLink.apply(currentRule.current);
    if (!result.ok) {
      reportLink(result.reason);
      return;
    }
    context(undefined);
    mode('select');
    select([linkPreview.card.id]);
    fit([origin, linkPreview.card], viewportSize(), false, linkPreview.bounds);
    root.current?.focus({ preventScroll: true });
  }
  function addStep(kind: Kind) {
    if (!menu?.step) return;
    if (hasQuickLabel && !labelValid) {
      labelInput.current?.focus();
      return;
    }
    const { side, point } = menu.step;
    context(undefined);
    root.current?.focus({ preventScroll: true });
    const origin = stepOrigin(menu.step);
    if (!origin) return;
    if (layoutPicker?.review.card.kind === kind) {
      const { plan, card, point } = layoutPicker.review;
      if (!plan.ok) return tell(plan.reason);
      if (!plan.current()) return tell('The board changed. Choose the step again.');
      reviewStep({ plan, card, point, connection: menu.step, label: caption || undefined, style: linkRoute });
      return;
    }
    if (side) {
      const destination = quickPosition(origin, side, scene, shown, caption);
      const card = quickCard(origin, kind);
      startWriting(card, destination, 'auto', menu.step, caption || undefined);
      return;
    }
    startWriting(cardAtDrop(origin, kind, menu.step), point, menu.step.autoPlace ? 'auto' : 'drop', menu.step);
  }
  function cardAtDrop(origin: Shape, kind: Kind, step: NewStep) {
    return dropCard(
      origin,
      kind,
      !!step.source.port && canRepeat(origin),
      kind === 'note' ? stickyPaint(colorNote) : diagramPaint,
    );
  }
  const previousOrigin =
    lastBranch && (ed === lastBranch.child || only?.id === lastBranch.child)
      ? ids.get(lastBranch.origin)
      : undefined;
  const branch =
    lastBranch?.side &&
    previousOrigin &&
    !(shelfVisible && shelfOverlay) &&
    !(previousOrigin.kind === 'note' && only?.kind === 'note') &&
    canRepeat(previousOrigin) &&
    !held &&
    !panel &&
    !play &&
    !menu &&
    !wireDrag &&
    !armed &&
    !drag.current &&
    !marquee &&
    !temp.length &&
    tool === 'select'
      ? {
          origin: previousOrigin,
          side: lastBranch.side,
          port: connectionPort(previousOrigin, lastBranch.side),
        }
      : undefined;
  // Keep the previous source's shortcut only when there is room between
  // the two cards. Add sibling branch remains available in the toolbar.
  const branchPoint = branch && {
    x: branch.port.x + (branch.port.normal.x * (touchTargets ? 48 : 28)) / z,
    y: branch.port.y + (branch.port.normal.y * (touchTargets ? 48 : 28)) / z,
  };
  const showBranch =
    branchPoint &&
    pickedScene[0] &&
    (() => {
      const b = rotatedBounds(pickedScene[0]);
      const clearance = (touchTargets ? 92 : 52) / z;
      return (
        branchPoint.x <= b.x - clearance ||
        branchPoint.x >= b.x + b.width + clearance ||
        branchPoint.y <= b.y - clearance ||
        branchPoint.y >= b.y + b.height + clearance
      );
    })();
  // The hover and drag previews are local. They never enter the board cache.
  const dragPoint =
    wireDrag?.side === 'new' && !wireDrag.hit && !armed && !menu && tool !== 'connect'
      ? wireDrag.point
      : undefined;
  const quickSource = step ? ids.get(step.source.id) : handleSource;
  const quickOrigin =
    quickSource &&
    !armed &&
    !held &&
    !panel &&
    (step && !step.side
      ? canStartWire(quickSource) && shown(quickSource) && !lockedBy(quickSource)
      : canRepeat(quickSource) && (step || tool !== 'connect'))
      ? quickSource
      : undefined;
  const sidePreview = step?.side ?? (!menu ? quickHover : undefined);
  const quickPreview = useMemo(() => {
    if (existing || !quickOrigin || (!step && !sidePreview && !dragPoint)) return;
    if (layoutPicker) return layoutDraft?.ghost;
    // A directional port cannot promise a free drop in a managed layout.
    // Wait for the picker before moving its siblings under the pointer.
    if (!step && !dragPoint && quickOrigin.parent) {
      const layout = ids.get(quickOrigin.parent)?.layout;
      if (layout && layout !== 'free') return;
    }
    const freeDrop = step && !step.side;
    const point = freeDrop
      ? step.point
      : (dragPoint ?? sidePoint ?? quickPosition(quickOrigin, sidePreview!, scene, shown));
    const kind = quickKind ?? nextShapes.find(([kind]) => kind === quickOrigin.kind)?.[0] ?? nextShapes[0][0];
    const card = freeDrop
      ? cardAtDrop(quickOrigin, kind, step)
      : quickCard(quickOrigin, step ? quickKind : undefined);
    card.x = point.x - card.width / 2;
    card.y = point.y - card.height / 2;
    if (!caption && !freeDrop && !dragPoint && quickOrigin.kind === 'note' && card.kind === 'note')
      return { card, point };
    const style = step ? linkRoute : styleFrom(quickOrigin.id);
    const edge: Shape = {
      ...card,
      kind: 'wire',
      from: quickOrigin.id,
      to: card.id,
      fromPort: sidePreview
        ? quickStartPort(quickOrigin, sidePreview, point, style, wires, routes)
        : step?.source.port ?? wireDrag?.source?.port,
      routing: style.routing,
      dash: style.dash,
      autoRoute: true,
      stroke: style.stroke,
      weight: style.weight,
      startTip: style.startTip,
      endTip: style.endTip,
    };
    const path = wirePath(
      edge,
      quickOrigin,
      card,
      ids,
      undefined,
      draftBlocks ?? obstacleIndex(scene, shown),
    );
    return { card, point, path, edge };
  }, [
    existing,
    quickOrigin,
    layoutPicker,
    layoutDraft,
    caption,
    sidePreview,
    linkRoute,
    incomingStyle,
    wires,
    routes,
    tool,
    nextRouting,
    sidePoint,
    quickKind,
    step,
    scene,
    ids,
    folded,
    dragPoint,
    draftBlocks,
    wireDrag?.source?.port,
    colorNote,
  ]);
  const previewStep = linkPreview ?? quickPreview;
  const previewPath = previewStep?.path;
  const dragPath = !quickPreview && !step && wireDrag?.side === 'new' ? dragPreview(wireDrag) : undefined;
  const [reviewFrame, setReviewFrame] = useState<string>();
  const designRoot = useMemo(() => {
    if (!only) return;
    const frame = ancestors(only, ids).at(-1) ?? only;
    if (frame.kind !== 'frame' || frame.hidden || frame.parent) return;
    if (frame.instanceOf || all.shapes.some((s) => s.instanceOf === frame.id && !s.parent && !s.hidden))
      return frame.id;
  }, [only, ids, all]);
  function appearanceActions(): QuickAction[] {
    if (!only?.instanceOf || !designRoot || locked || !shown(only)) return [];
    const frame = ids.get(designRoot);
    if (!frame?.instanceOf || !designLayers(all.shapes, frame).some((layer) => layer.id === only.id))
      return [];
    return appearanceOverrides(only).map((field) => ({
      label: appearanceResetLabel(field),
      run: () => {
        if (all !== board.get()) return tell('The board changed. Choose the field again.');
        editScreenAppearance(board, designRoot, 'reset', { layer: only.id, field });
        tell('Following the design again.');
      },
    }));
  }
  const [styleFrame, setStyleFrame] = useState<string>();
  function compareStyles() {
    if (!designRoot || ed || play || drag.current) return;
    context(undefined);
    if (panel !== 'properties') panelTo('');
    setStyleFrame(designRoot);
  }
  function reviewLayers() {
    if (!designRoot) return;
    panelTo('');
    context(undefined);
    setReviewFrame(designRoot);
  }
  const [story, reviewStory] = useState<{
    frameId: string;
    renames?: ChoiceRename[];
    newStep?: string;
    exportTrigger?: HTMLButtonElement;
  }>();
  function closeStory() {
    const trigger = story?.exportTrigger;
    reviewStory(undefined);
    if (!trigger) {
      root.current?.focus({ preventScroll: true });
      return;
    }
    // Keep the export scope and scroll position, even if applying the
    // review removes the last outstanding notice.
    requestAnimationFrame(() => {
      const scope = root.current?.querySelector<HTMLSelectElement>('.pr-presentation-export select');
      (trigger.isConnected ? trigger : scope ?? root.current)?.focus();
    });
  }
  const [designNotes, setDesignNotes] = useState<{ ids: string[]; connected?: boolean }>();
  const [tracing, trace] = useState<{ seeds: string[]; scope: ConnectionScope }>();
  const traceSeeds = useMemo(() => {
    if (ed || play || drawing || port || temp.length || marquee || addingWires) return [];
    if (activeWire) {
      const from = ids.get(activeWire.from!),
        to = ids.get(activeWire.to!);
      return from && to && prototypeSource(from, ids) && prototypeSource(to, ids) ? [from.id, to.id] : [];
    }
    if (!picked.length || !picked.every((s) => prototypeSource(s, ids))) return [];
    return wires.some(
      (w) => !w.locked && routes.has(w.id) && (selection.has(w.from!) || selection.has(w.to!)),
    )
      ? picked.map((s) => s.id)
      : [];
  }, [
    picked,
    selection,
    wires,
    routes,
    ed,
    play,
    drawing,
    port,
    temp,
    marquee,
    activeWire,
    addingWires,
    ids,
  ]);
  const canTrace = traceSeeds.length > 0;
  const traceTrigger = useRef<HTMLElement | null>(null);
  function closeTrace() {
    flushSync(() => trace(undefined));
    const el = traceTrigger.current;
    (el?.isConnected ? el : root.current)?.focus({ preventScroll: true });
  }
  function openTrace(scope: ConnectionScope = 'all') {
    if (!canTrace) return;
    traceTrigger.current =
      root.current?.querySelector<HTMLButtonElement>('[aria-label="Select connected"]') ?? null;
    context(undefined);
    panelTo('');
    trace({ seeds: traceSeeds, scope });
  }
  function applyTrace(found: ConnectedSelection, lines = false, zoomTo = false) {
    trace(undefined);
    panelTo('');
    context(undefined);
    if (!found.wires.length) {
      tell('No other steps in this direction.');
      root.current?.focus({ preventScroll: true });
      return;
    }
    if (lines) selectWires(found.wires);
    else {
      mode('select');
      select(found.ids);
    }
    if (zoomTo) {
      follow(undefined);
      const links = new Set(found.wires);
      fit(
        found.ids.map((id) => ids.get(id)!),
        viewportSize(),
        false,
        diagramBounds(new Map([...routes].filter(([id]) => links.has(id))), wires),
      );
    }
    root.current?.focus({ preventScroll: true });
  }
  function traceNow(scope: ConnectionScope) {
    if (!canTrace) return;
    if (scope === 'between' && traceSeeds.length !== 2) {
      if (traceSeeds.length === 1) openTrace(scope);
      else tell('Select one or two steps to find a path.');
      return;
    }
    const result = connectedSelection(all.shapes, traceSeeds, scope);
    if (!result.wires.length && scope === 'between') {
      openTrace(scope);
      return;
    }
    applyTrace(result);
  }
  const traceActions: QuickAction[] = canTrace
    ? [
        { label: 'Select connected', hint: 'Alt Shift R', run: () => openTrace() },
        ...connectionScopes.map((item) => ({
          label: 'Select ' + item.label.toLowerCase(),
          hint: 'Alt Shift ' + item.key,
          disabled: item.id === 'between' && traceSeeds.length > 2,
          run: () => traceNow(item.id),
        })),
      ]
    : [];
  const flowStep =
    only &&
    prototypeSource(only, ids) &&
    !play &&
    !drawing &&
    !port &&
    !temp.length &&
    !marquee &&
    (only.to ||
      wires.some((w) => {
        if (w.from === only.id) return true;
        const from = w.to === only.id && ids.get(w.from!);
        return from && prototypeSource(from, ids);
      }) ||
      doc.shapes.some((s) => s.to === only.id && prototypeSource(s, ids)))
      ? only
      : undefined;
  const flowStart = !ed && flowStep;
  function previewFlow() {
    if (!flowStep || (ed && !finishLabel())) return;
    panelTo('');
    context(undefined);
    setDesignNotes({ ids: [flowStep.id], connected: true });
  }
  const connectedStep = stepSource && isStepKind(stepSource.kind) ? stepSource.id : undefined;
  const adjacent = useMemo(
    () => connectedStep ? stepConnections(all.shapes, connectedStep) : [],
    [all, connectedStep],
  );
  const [moveStep, setMoveStep] = useState<{ stepId: string; edgeId?: string; percent?: number }>();
  const [moveHover, setMoveHover] = useState<{ id: string; base: DocumentData }>();
  const moveLine = moveHover?.base === all ? moveHover.id : undefined;
  function openStepMove() {
    if (!connectedStep || drag.current || board.get() !== all) return;
    context(undefined);
    panelTo('');
    setMoveStep({ stepId: connectedStep });
  }
  const [removingStep, setRemovingStep] = useState<string>();
  const canReconnect =
    adjacent.length === 2 && adjacent[0].direction === 'after' && adjacent[1].direction === 'before';
  const canMoveStep = canReconnect && wires.length >= 3;
  function openRemoval() {
    if (!connectedStep || drag.current || board.get() !== all) return;
    context(undefined);
    panelTo('');
    setRemovingStep(connectedStep);
  }
  function insertBetween() {
    if (!connectedStep || !adjacent.length || drag.current || board.get() !== all) return;
    context(undefined);
    panelTo('');
    setInsertEdge({ id: adjacent[0].edgeId, stepId: connectedStep });
  }
  const extendSource = stepSource && canExtendFlow(stepSource, ids) ? stepSource : undefined;
  const [bulk, setBulk] = useState<{ point: Point; page: string; fromId?: string }>();
  const bulkTrigger = useRef<HTMLElement | null>(null);
  function extendFlow() {
    if (extendSource) openBulk(undefined, extendSource.id);
  }
  function openBulk(at?: Point, fromId?: string) {
    if (
      !board.isReady() ||
      play ||
      ed ||
      drag.current ||
      drawing ||
      marquee ||
      temp.length ||
      port ||
      wireDrag
    )
      return;
    bulkTrigger.current =
      panel === 'note' ? (root.current?.querySelector<HTMLElement>('[data-flyout="note"]') ?? null) : null;
    panelTo('');
    context(undefined);
    if (fromId) bulkTrigger.current = root.current?.querySelector('[data-extend-flow]') ?? null;
    setBulk({ point: at ?? ctx.center, page: current.id, fromId });
  }
  function closeBulk() {
    flushSync(() => setBulk(undefined));
    const el = bulkTrigger.current;
    (el?.isConnected ? el : root.current)?.focus({ preventScroll: true });
  }
  const [sequence, setSequence] = useState<string[]>();
  const sequenceTrigger = useRef<HTMLElement | null>(null);
  const canSequence =
    !locked &&
    !ed &&
    !play &&
    !drawing &&
    !port &&
    !temp.length &&
    !marquee &&
    selected.length === picked.length &&
    canPrototype(picked, ids);
  function openSequence() {
    if (!canSequence) return;
    sequenceTrigger.current = root.current?.querySelector('button[aria-label="Connect in order"]') ?? null;
    context(undefined);
    panelTo('');
    setSequence([...selected]);
  }
  const canDesign = only ? prototypeSource(only, ids) : canPrototype(picked, ids);
  function openDesign() {
    if (!canDesign) return;
    panelTo('');
    context(undefined);
    setDesignNotes({ ids: picked.map((s) => s.id) });
  }
  const storyFrame = useMemo(() => {
    if (!picked.length) return;
    const frame = only?.kind === 'frame' ? only : only?.parent ? ids.get(only.parent) : undefined;
    if (frame?.sourceNote) return frame;
    if (!picked.every((s) => s.kind === 'note' || diagramShape(s.kind))) return;
    const matching = doc.shapes.filter((s) => s.sourceNote && selection.has(s.sourceNote) && !s.hidden);
    const roots = new Set(matching.map((s) => s.storyRoot ?? s.id));
    return roots.size === 1 ? matching[0] : undefined;
  }, [picked, ids, doc, selection]);
  const wireSource = useMemo(() => {
    const id = picked[0]?.sourceWire;
    if (!id || !routes.has(id) || !picked.every((s) => s.sourceWire === id)) return;
    return wires.find((w) => w.id === id && !w.locked);
  }, [picked, routes, wires]);
  const linkedButtons = useMemo(
    () => (activeWire ? scene.filter((s) => s.sourceWire === activeWire.id && shown(s) && !lockedBy(s)) : []),
    [activeWire, scene, folded],
  );
  // Keep the toolbar outside the generated stack instead of covering a
  // neighboring choice. Selection and edits still target the chosen button.
  const selectionBarItems = useMemo(() => {
    if (!only?.parent || only.storySlot?.role !== 'action') return pickedScene;
    return scene.filter((s) => s.parent === only.parent && s.storySlot?.role === 'action' && shown(s));
  }, [only, pickedScene, scene, folded]);
  const jumpLabel = wireSource
    ? 'Go to source connector'
    : linkedButtons.length
      ? 'Go to linked buttons'
      : undefined;
  function jumpChoice() {
    if (board.get() !== all || !jumpLabel) return;
    follow(undefined);
    if (wireSource) {
      selectWires([wireSource.id]);
      const endpoints = [ids.get(wireSource.from!)!, ids.get(wireSource.to!)!];
      fit(
        endpoints,
        viewportSize(),
        false,
        diagramBounds(new Map([[wireSource.id, routes.get(wireSource.id)!]]), [wireSource]),
      );
    } else {
      mode('select');
      select(linkedButtons.map((s) => s.id));
      // Include the title and sibling choices so the destination has context.
      const screens = new Set(
        linkedButtons
          .map((s) => s.parent && ids.get(s.parent))
          .filter((f): f is Shape => !!f && !!f.sourceNote),
      );
      fit([...linkedButtons, ...screens]);
    }
    root.current?.focus({ preventScroll: true });
  }
  const [choiceEditor, editChoices] = useState<{ sourceId: string; frameId?: string }>();
  const choicesTrigger = useRef<HTMLElement | null>(null);
  const canEditChoices =
    !!only && !ed && !play && !drawing && !port && !temp.length && !marquee && prototypeSource(only, ids);
  function openChoices() {
    if (!canEditChoices || !only) return;
    choicesTrigger.current = root.current?.querySelector('button[aria-label="Edit choices"]') ?? null;
    panelTo('');
    context(undefined);
    editChoices({ sourceId: only.id, frameId: storyFrame?.id });
  }
  const fromDiagram = useMemo(() => {
    if (!storyFrame) return false;
    return (
      prototypeSources(doc.shapes, storyFrame.id)?.some(
        (f) => f.sourceNote && ids.get(f.sourceNote)?.kind !== 'note',
      ) ?? false
    );
  }, [storyFrame, doc, ids]);
  const reviewLabel = fromDiagram ? 'Update from flow' : 'Update from notes';
  const sourceLabel = fromDiagram ? 'Select source steps' : 'Select source notes';
  function reviewFromNotes() {
    if (!storyFrame) return;
    panelTo('');
    context(undefined);
    reviewStory({ frameId: storyFrame.id });
  }
  function selectSourceNotes() {
    if (!storyFrame) return;
    const linked = prototypeSources(doc.shapes, storyFrame.id) ?? [];
    const notes = linked.flatMap((f) => {
      const note = f.sourceNote && ids.get(f.sourceNote);
      return note && shown(note) ? [note] : [];
    });
    if (!notes.length) {
      tell('No source steps available.');
      return;
    }
    mode('select');
    select(notes.map((s) => s.id));
    fit(notes);
    root.current?.focus({ preventScroll: true });
  }
  function createPrototype() {
    try {
      const items = prototypeFromNotes(picked, [...doc.shapes, ...wires]);
      const screens = items.filter((s) => s.kind === 'frame');
      insert(items);
      panelTo('');
      context(undefined);
      select([screens[0].id]);
      fit(screens);
      tell('Prototype created. Choose Present to try it.');
    } catch {
      tell('Cannot create a prototype here. Check the selection and available board space.');
    }
  }
  function wrapFrame(auto: boolean) {
    if (!canWrap) return;
    const existing = auto && only?.kind === 'frame' ? only : undefined;
    const vertical = limits.height > limits.width;
    const pad = auto ? 16 : 32;
    const frame =
      existing ??
      shape('frame', limits.x - pad - (container?.x ?? 0), limits.y - pad - (container?.y ?? 0), {
        parent: picked[0].parent,
        width: limits.width + 2 * pad,
        height: limits.height + 2 * pad,
      });
    let children: Shape[] = existing
      ? []
      : picked.map((s) => ({ ...s, parent: frame.id, x: s.x - frame.x, y: s.y - frame.y }));
    if (auto) {
      const distinct = children.every((s, i) => !i || children[i - 1].z < s.z);
      children = readingOrder(children).map((s, i) => ({
        ...s,
        z: distinct ? children[i].z : children[0].z + i / children.length,
      }));
    }
    try {
      const layout = auto
        ? {
            layout: vertical ? ('vertical' as const) : ('horizontal' as const),
            ...(!existing ? { sizingX: 'hug' as const, sizingY: 'hug' as const, padding: pad } : {}),
          }
        : {};
      insert([{ ...frame, ...layout }, ...children]);
      select([frame.id]);
      if (auto) panelTo('properties');
    } catch {
      tell('Unable to nest another frame');
    }
  }
  function duplicate() {
    if (locked || !picked.length || drag.current) return;
    const originals = group();
    const step = repeatStepForSelection();
    const copies = copyShapes(originals, step?.dx ?? 10, step?.dy ?? 10);
    if (step?.degrees) copyRoots(copies)[0].angle += (step.degrees * Math.PI) / 180;
    commitCopies(originals, copies);
  }
  const [similar, setSimilar] = useState<string>();
  const canMatch =
    canName && !!only && only.opacity !== 0 && !ancestors(only, ids).some((f) => f.opacity === 0);
  function openSimilar() {
    if (!canMatch || !only || drag.current) return;
    context(undefined);
    panelTo('');
    setSimilar(only.id);
  }
  const matchActions: QuickAction[] = [];
  if (only && !locked && !ed && !['wire', 'comment'].includes(only.kind)) {
    for (const attribute of ['type', 'fill', 'text style', 'component'] as MatchAttribute[]) {
      if (attribute === 'component' && !only.instanceOf && !only.library) continue;
      if (!matchesAttribute(only, only, attribute)) continue;
      matchActions.push({
        label: 'Select same ' + attribute,
        run: () => {
          const matches = scene.filter(
            (s) => matchesAttribute(only, s, attribute) && shown(s) && !lockedBy(s),
          );
          select(matches.map((s) => s.id));
          context(undefined);
          panelTo('');
          tell(
            matches.length === 1
              ? 'No other editable matches on this page'
              : matches.length + ' objects selected',
          );
        },
      });
    }
  }
  function copyAppearance() {
    if (!only && !activeWire) return;
    rememberStyle(activeWire ?? only);
    tell('Style copied');
    context(undefined);
    panelTo('');
  }
  const canPasteStyle =
    !!appearance && (appearance.kind === 'wire' ? wireSelection.length > 0 : !locked && picked.length > 0);
  function pasteAppearance() {
    if (!canPasteStyle || !appearance) return;
    if (appearance.kind === 'wire') styleWire(wireAppearance(appearance));
    else board.edit(picked.map((s) => applyAppearance(appearance, s)));
    context(undefined);
    panelTo('');
  }
  function color(fill: string) {
    if (locked) return;
    if (ed && only) {
      set(only, { ink: fill });
      return;
    }
    const styles = new Set(
      picked
        .filter((s) => !s.instanceOf)
        .filter((s) => s.style)
        .map((s) => JSON.stringify([s.style, frameColorMode(s, ids)])),
    );
    board.edit(
      doc.shapes
        .filter(
          (s) =>
            selection.has(s.id) ||
            (!s.instanceOf && s.style && styles.has(JSON.stringify([s.style, frameColorMode(s, ids)]))),
        )
        .map((s) =>
          s.kind === 'path' && s.noStroke
            ? { ...s, fill, interior: fill }
            : s.kind === 'text'
              ? { ...s, ink: fill }
              : {
                  ...s,
                  fill,
                  outline: undefined,
                  ink: ['#171717', '#152f32', '#5346df', '#1e1e1e'].includes(fill) ? '#ffffff' : '#252432',
                },
        ),
    );
  }
  function importItems(items: Shape[], resources?: PageResources) {
    if (maxImportSnapshotBytes !== undefined) {
      const trial = new Board(board.snapshot());
      try {
        commitInsert(trial, items, resources);
        if (trial.snapshot().byteLength > maxImportSnapshotBytes) {
          tell('This import exceeds the shared board limit. Try smaller files or a local board.');
          return false;
        }
      } finally {
        trial.destroy();
      }
    }
    insert(items, resources);
    return true;
  }
  function insertPage(data: DocumentData, page: string, at?: Point) {
    try {
      const part = pageFragment(data, page);
      if (!part.shapes.length) {
        tell('No visible objects to insert.');
        return;
      }
      const { shapes: items, ...resources } = placePage(part, scene, ctx.center, at, data);
      if (!importItems(items, resources)) return;
      select(items.filter((s) => !s.parent && s.kind !== 'wire').map((s) => s.id));
      if (!at) fit(projectScene(items).filter((s) => s.kind !== 'wire'));
    } catch {
      tell('Cannot insert these objects. Check the document and available board space.');
    }
  }
  function insertDocument(data: DocumentData, at?: Point) {
    if ((data.pages?.length ?? 0) > 1) requestPage({ data, at, destination: current.id });
    else insertPage(data, data.pages?.[0]?.id ?? firstSheet.id, at);
  }
  async function insertFile(file: File, at?: Point) {
    try {
      const data = await readBoardFile(file, importers);
      if (!root.current || currentBoard.current !== board) return;
      if (sheetRef.current !== current.id) {
        tell('Page changed. Import again on the desired page.');
        return;
      }
      insertDocument(data, at);
    } catch (error) {
      if (!root.current || currentBoard.current !== board) return;
      if (importerFor(file.name, importers))
        tell(
          error instanceof FileImportError
            ? error.message.slice(0, 200)
            : 'Could not import this file. Check its format and size.',
        );
      else tell('Choose a valid .foldot file under 32 MiB.');
    }
  }
  function addSVG(text: string, at?: Point) {
    try {
      const pos = at ?? { x: size.width / 2 / z - cam.scrollX, y: size.height / 2 / z - cam.scrollY };
      const items = importSVG(text, pos);
      const frame = owner(pos);
      importItems(
        frame && !frame.locked
          ? items.map((s) => ({ ...s, parent: frame.id, x: s.x - frame.x, y: s.y - frame.y }))
          : items,
      );
    } catch {
      tell('Unable to import SVG. Use simple shapes and single paths with solid colors.');
    }
  }
  const currentBoard = useRef(board);
  currentBoard.current = board;
  const sheetRef = useRef(current.id);
  sheetRef.current = current.id;
  async function addImages(files: File[], at?: Point) {
    const center = at ?? { x: size.width / 2 / z - cam.scrollX, y: size.height / 2 / z - cam.scrollY };
    const frame = owner(center);
    try {
      const results = await importImages(files, center);
      if (!root.current || !results.length) return;
      if (sheetRef.current !== current.id) {
        tell('Page changed. Import again on the desired page.');
        return;
      }
      const objectIndex = new Map(board.get().shapes.map((s) => [s.id, s]));
      const candidate = frame && objectIndex.get(frame.id);
      const parent =
        candidate && ![candidate, ...ancestors(candidate, objectIndex)].some((s) => s.hidden || s.locked)
          ? frame
          : undefined;
      const added = importItems(
        parent
          ? results.map((s) => ({ ...s, x: s.x - parent.x, y: s.y - parent.y, parent: parent.id }))
          : results,
      );
      if (added && files.length > 1) fit(results);
    } catch (err) {
      tell(err instanceof Error ? err.message : 'Unable to import images');
    }
  }
  const owner = (p: Point) =>
    owners.findLast(
      (f) => !lockedBy(f) && p.x > f.x && p.x < f.x + f.width && p.y > f.y && p.y < f.y + f.height,
    );
  function place(s: Shape): Shape {
    if (s.kind === 'topic') return { ...s, parent: undefined };
    const f = s.kind !== 'frame' && owner({ x: s.x + s.width / 2, y: s.y + s.height / 2 });
    return f ? { ...s, parent: f.id, x: s.x - f.x, y: s.y - f.y } : { ...s, parent: undefined };
  }
  function openPanel(id: string) {
    const trigger = document.activeElement;
    if (trigger instanceof HTMLElement && canvasPane.current?.contains(trigger)) returnFocus.current = trigger;
    if (armed) {
      armPort(undefined);
      dragWire(undefined);
    }
    context(undefined);
    link(undefined);
    tell('');
    point(undefined);
    panelTo(panel === id ? '' : id);
  }
  function lock() {
    const targets = new Set(picked.map((s) => lockedBy(s) ?? s.id));
    if (targets.size)
      board.edit(doc.shapes.filter((s) => targets.has(s.id)).map((s) => ({ ...s, locked: !locked })));
    context(undefined);
  }
  function order(up: boolean, end: boolean) {
    if (!locked) board.edit(layerOrder(doc.shapes, selection, up, end));
    context(undefined);
    panelTo('');
  }
  function hasMark(format: Format) {
    return !!only?.marks?.some((m) => m.format === format && m.start <= range[0] && m.end >= range[1]);
  }
  function formatSelection(format: Format) {
    const el = inputText.current;
    if (!only || !el || locked || only.table) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    if (!validRange(el.value, start, end)) {
      tell('Select text to format');
      return;
    }
    if (originalText.current !== only.text) {
      tell('Text changed remotely. Finish editing before formatting.');
      return;
    }
    if (el.value !== only.text) {
      set(only, { text: el.value });
      originalText.current = el.value;
    }
    const current = board.get().shapes.find((v) => v.id === only.id);
    if (!current || current.locked) return;
    const enabled = !current.marks?.some((m) => m.format === format && m.start <= start && m.end >= end);
    board.format(only.id, start, end, format, enabled);
    setRange([start, end]);
  }
  function patch(change: Partial<Shape>) {
    if (!locked) board.edit(picked.map((s) => ({ ...s, ...change })));
  }
  const pageCameras = useRef(new Map<string, typeof center>());
  function pageTo(id: string, fromPeer = false) {
    if (!fromPeer) follow(undefined);
    pageCameras.current.set(current.id, cam);
    askDelete(undefined);
    reset();
    sheet(id);
    const saved = pageCameras.current.get(id);
    camera(saved ?? center);
    initialized.current = !!saved;
  }
  function addPage() {
    const id = uid();
    board.edit([], [], undefined, [...pages, { id, name: 'Page ' + (pages.length + 1) }]);
    pageTo(id);
  }
  function full() {
    if (document.fullscreenElement) document.exitFullscreen();
    else root.current?.requestFullscreen?.().catch(() => tell('Full screen unavailable'));
    panelTo('');
  }
  function setInterfaceVisible(visible: boolean) {
    if (visible === interfaceVisible) return;
    context(undefined);
    panelTo('');
    setVisible(visible);
    if (!ed) root.current?.focus({ preventScroll: true });
  }
  function layerIdsAtPoint(client: Point) {
    const host = root.current;
    if (!host || play || !Number.isFinite(client.x) || !Number.isFinite(client.y)) return [];
    const box = (canvasPane.current ?? host).getBoundingClientRect();
    if (client.x < box.left || client.y < box.top || client.x >= box.right || client.y >= box.bottom)
      return [];
    const hits = new Set<string>();
    for (const el of host.ownerDocument.elementsFromPoint(client.x, client.y)) {
      if (el.closest('.pr-root') !== host || !el.closest('.pr-stage')) continue;
      const id = el.closest<HTMLElement>('[data-shape]')?.dataset.shape;
      const item = id && ids.get(id);
      if (item && shown(item)) hits.add(item.id);
    }
    if (batch) {
      const p = world(client);
      for (let i = batch.length - 1; i >= 0; i--) {
        const s = batch[i];
        if (p.x >= s.x && p.x <= s.x + s.width && p.y >= s.y && p.y <= s.y + s.height && shown(s))
          hits.add(s.id);
      }
    }
    return [...hits];
  }
  function pointSelect(id: string, add: boolean, deep = false) {
    if (deep) return !add ? [id] : selection.has(id) ? selected.filter((v) => v !== id) : [...selected, id];
    const values = transitiveIds(doc.shapes, [id]);
    return add
      ? selection.has(id)
        ? selected.filter((v) => !values.includes(v))
        : [...new Set([...selected, ...values])]
      : selection.has(id)
        ? selected
        : values;
  }
  function menuAt(at: Point, id?: string) {
    const r = root.current!.getBoundingClientRect();
    panelTo('');
    link(undefined);
    const layers = layerIdsAtPoint(at);
    context({ x: at.x - r.left, y: at.y - r.top, layers });
    select(id ? pointSelect(id, false) : []);
  }
  function atMenu(kind: Kind) {
    if (!menu) return;
    const x = menu.x / z - cam.scrollX,
      y = menu.y / z - cam.scrollY;
    const s = shape(kind, x, y, kind === 'note' ? stickyPaint(colorNote) : {});
    insert([place({ ...s, x: x - s.width / 2, y: y - s.height / 2 })]);
    setEd(s.id);
  }
  function useSticky(fill: string) {
    pickNote(fill);
    mode('note');
  }
  function chooseFrame(value?: keyof typeof framePresets) {
    presetTo(value);
    mode('frame');
  }
  // Use the same blur and conflict check as the typing shortcuts. A canceled
  // press or a swipe through the toolbar must never submit the label.
  function continueLabel(action: 'same' | 'choose' | 'sibling') {
    const field = inputText.current;
    if (!field || field.dataset.composing || field.ownerDocument.activeElement !== field) return;
    field.dataset.repeat = action;
    root.current?.focus({ preventScroll: true });
  }
  function finishLabel() {
    const field = inputText.current;
    if (field?.dataset.composing) return false;
    root.current?.focus({ preventScroll: true });
    return !field || !!field.dataset.saved;
  }
  function begin(e: Pointer) {
    precise.current = e.altKey;
    showEdge(undefined);
    if ((e.target as Element).closest('[data-foldot-control]') && e.button === 0) return;
    measure(undefined);
    hoverId.current = undefined;
    if (penPointer.current !== undefined && e.pointerId !== penPointer.current) return;
    follow(undefined);
    if (play || !board.isReady() || e.button > 2) return;
    const at = pt(e),
      target = e.target as HTMLElement;
    if (e.pointerType === 'touch') {
      touch.current.set(e.pointerId, at);
      if (touch.current.size >= 2) {
        pinching.current = true;
        dragWire(undefined);
        armPort(undefined);
        previewBend(undefined);
        showWirePreview(undefined);
        setMoveHover(undefined);
        showDrop(undefined);
        showFlowDrop(undefined);
        drag.current = null;
        preview([]);
        mark(undefined);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    if (drag.current) return;
    if (tool === 'path' && e.pointerType === 'pen') penPointer.current = e.pointerId;
    e.preventDefault();
    // A port press finishes the current label through the normal blur/merge path.
    // Capture the revision after this local edit, before any subsequent peer edits.
    const fromEditor = ed && target.dataset.port && e.button === 0 && !space.current;
    if (fromEditor) {
      if (!finishLabel()) return;
      select([ed]);
    } else root.current!.focus({ preventScroll: true });
    if (shelfVisible && shelfOverlay) shelfTo(false);
    const orderTarget =
      target.dataset.reorder ??
      (sorting ? target.closest<HTMLElement>('[data-shape]')?.dataset.shape : undefined);
    if (orderTarget && canReorder && run.ids.includes(orderTarget) && !space.current && e.button === 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      tell('');
      if (sorting) setOrderId(orderTarget);
      // Grid slots use the free parent's coordinates, including inside nested frames.
      let moved = false;
      const state = { id: orderTarget, to: run.ids.indexOf(orderTarget) };
      let changes: Shape[] = [];
      drag.current = {
        at,
        reorder: state,
        move(p) {
          const dx = p.x - at.x,
            dy = p.y - at.y;
          if (!moved && run.direction === 'grid' && Math.hypot(dx, dy) < 4) return;
          let to: number;
          if (run.direction === 'grid') {
            const point = world(p);
            to = run.destination(point.x - (container?.x ?? 0), point.y - (container?.y ?? 0));
          } else {
            const delta = run.direction === 'horizontal' ? dx : dy;
            to = run.destination(orderTarget, Math.abs(delta) < 4 ? 0 : delta / z);
          }
          if (to === state.to) return;
          moved = true;
          state.to = to;
          changes = run.move(orderTarget, to);
          preview(changes);
        },
        end() {
          if (board.get() !== all) {
            tell('The board changed. Reorder again.');
            return;
          }
          if (changes.length) board.edit(changes);
          else if (!moved && !sorting) {
            setOrderId(orderTarget);
            panelTo('reorder');
          }
        },
      };
      return;
    }
    const spacing = spacings.find((axis) => axis.direction === target.dataset.spacing);
    if (spacing && canAdjustSpacing && !space.current && e.button === 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      tell('');
      let changes: Shape[] = [];
      const horizontal = spacing.direction === 'horizontal';
      const active = { direction: spacing.direction, gap: spacing.gap };
      drag.current = {
        at,
        spacing: active,
        move(p, snap) {
          const delta = (horizontal ? p.x - at.x : p.y - at.y) / z;
          const value = snap ? Math.round((spacing.gap + delta) / 10) * 10 : spacing.gap + Math.round(delta);
          active.gap = Math.max(0, Math.min(2000, Math.round(value * 100) / 100));
          changes = spacing.edits(active.gap);
          preview(changes);
        },
        end() {
          if (board.get() !== all) {
            tell('The board changed. Adjust spacing again.');
            return;
          }
          if (changes.length) board.edit(changes);
        },
      };
      return;
    }
    target.setPointerCapture(e.pointerId);
    const a = world(at),
      id = target.closest<HTMLElement>('[data-shape]')?.dataset.shape;
    let item = id ? ids.get(id) : cardAt(a);
    // An empty outline only catches its stroke with the selection pointer.
    // The hand can select anywhere within it. Keep dragged selections intact.
    if (
      item?.outline &&
      item.kind !== 'compound' &&
      !item.text &&
      (e.button === 2 || tool === 'select') &&
      !selection.has(item.id) &&
      !port
    ) {
      const dx = a.x - item.x - item.width / 2,
        dy = a.y - item.y - item.height / 2;
      const x = Math.abs(dx * Math.cos(item.angle) + dy * Math.sin(item.angle)) / (item.width / 2);
      const y = Math.abs(dy * Math.cos(item.angle) - dx * Math.sin(item.angle)) / (item.height / 2);
      const distance =
        item.kind === 'ellipse' ? Math.hypot(x, y) : item.kind === 'diamond' ? x + y : Math.max(x, y);
      if (isPolygon(item.kind)) {
        if (
          !nearPolygon(
            item,
            dx * Math.cos(item.angle) + dy * Math.sin(item.angle) + item.width / 2,
            dy * Math.cos(item.angle) - dx * Math.sin(item.angle) + item.height / 2,
            9 / z + (item.weight ?? 2) / 2,
          )
        )
          item = undefined;
      } else if (Math.abs(distance - 1) * Math.min(item.width, item.height) * z > 18) item = undefined;
    }
    if (
      aligning &&
      aligning.units.length > 1 &&
      item &&
      selection.has(item.id) &&
      !space.current &&
      e.button === 0 &&
      !e.shiftKey &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      target.closest('[data-shape]') &&
      !target.closest('[data-resize],[data-turn],[data-multi]')
    ) {
      const keyId = item.id;
      if (aligning.units.some((group) => group.some((n) => n.id === keyId))) {
        markAnchor(keyMembers?.has(keyId) ? 'selection' : { keyId });
        return;
      }
    }
    const hit = item;
    const currentTool: Tool = panel === 'note' ? 'note' : panel === 'frame' ? 'frame' : tool;
    if (!['comments', 'layers', 'frames', 'properties', 'find'].includes(side)) panelTo('');
    context(undefined);
    tell('');
    point(undefined);
    seed(undefined);
    const track = (move: Drag['move'], end: Drag['end'] = () => {}) => (drag.current = { at, move, end });
    const multi = target.dataset.multi;
    if (multi && canTransform && !space.current && e.button === 0) {
      const turn = multi === 'turn';
      const origin = {
        x: limits.x + (turn ? limits.width / 2 : multi.endsWith('w') ? limits.width : 0),
        y: limits.y + (turn ? limits.height / 2 : multi.startsWith('n') ? limits.height : 0),
      };
      const vx = a.x - origin.x,
        vy = a.y - origin.y;
      const pivot = { x: origin.x - (container?.x ?? 0), y: origin.y - (container?.y ?? 0) };
      let changes: Shape[] = [];
      track(
        (p) => {
          const d = world(p),
            x = d.x - origin.x,
            y = d.y - origin.y;
          const ratio = turn
            ? 1
            : Math.max(0.02, Math.min(100, (x * vx + y * vy) / Math.max(1, vx * vx + vy * vy)));
          let angle = turn ? Math.atan2(y, x) - Math.atan2(vy, vx) : 0;
          if (e.shiftKey) angle = (Math.round((angle * 12) / Math.PI) * Math.PI) / 12;
          changes = transformSelection(picked, pivot, ratio, angle);
          preview(changes);
        },
        () => {
          if (!changes.length) return;
          const latest = new Map(board.get().shapes.map((s) => [s.id, s]));
          if (
            picked.some((s) => JSON.stringify(latest.get(s.id)) !== JSON.stringify(s)) ||
            (container && latest.get(container.id)?.locked)
          ) {
            tell('Selection changed. Try again.');
            return;
          }
          board.edit(changes);
        },
      );
      return;
    }
    const insertAt = target.dataset.addPoint;
    const via = target.dataset.waypoint;
    if (
      activeWire &&
      activePath &&
      !activeWire.locked &&
      (via !== undefined || insertAt !== undefined) &&
      !space.current &&
      e.button === 0
    ) {
      const index = Number(via ?? insertAt);
      const insert = insertAt !== undefined;
      const origin = insert ? activePath.grips[index] : activePath.points[index];
      if (!origin || (insert && pointCount >= 32)) return;
      if (!insert) setPointIndex(index);
      // An insertion can hide its own grip during the preview. Keep the drag on the stage.
      if (insert) e.currentTarget.setPointerCapture(e.pointerId);
      let next: Shape['waypoints'];
      track(
        (p) => {
          if (!next && Math.hypot(p.x - at.x, p.y - at.y) < 3) return;
          const pos = { x: origin.x + (p.x - at.x) / z, y: origin.y + (p.y - at.y) / z };
          next = [...(activeWire.waypoints ?? [])];
          next.splice(index, insert ? 0 : 1, wireOffset(activePath, pos));
          showWirePreview({ id: activeWire.id, waypoints: next });
        },
        () => {
          if (next) savePoints(activeWire, next, index);
          else if (insert) addPoint(index);
        },
      );
      return;
    }
    if (
      activeWire &&
      activePath &&
      !activeWire.locked &&
      target.dataset.bend &&
      !space.current &&
      e.button === 0
    ) {
      let next: number | undefined;
      track(
        (p) => {
          const delta = (activePath.vertical ? p.x - at.x : p.y - at.y) / z;
          next = Math.max(-10000, Math.min(10000, Math.round(bendValue + delta)));
          previewBend(next);
        },
        () => {
          if (next === undefined || next === bendValue) return;
          const latest = board.get();
          if (latest !== all) {
            const now = new Map(latest.shapes.map((s) => [s.id, s]));
            for (const id of [activeWire.from!, activeWire.to!]) {
              const then = all.shapes.find((s) => s.id === id);
              if (!then || JSON.stringify(then) !== JSON.stringify(now.get(id))) return;
            }
          }
          setBend(activeWire, next);
        },
      );
      return;
    }
    const anchor = target.dataset.anchor;
    const startPort = target.dataset.port as ConnectionSide | undefined;
    hoverPort(undefined);
    if (armed && !startPort && e.button === 0 && !space.current) {
      const hit = dropAt(at, armed.id);
      if (hit) finishConnection(armed, hit, styleFrom(armed.id));
      else offerAtDrop(armed, a);
      armPort(undefined);
      dragWire(undefined);
      return;
    }
    const edgeStart =
      currentTool === 'connect' && !port && !armed && !startPort && e.button === 0 && !space.current
        ? dropAt(at, '')
        : undefined;
    const sourceHandle =
      startPort && handleSource
        ? { id: handleSource.id, port: startPort }
        : edgeStart?.port && canStartWire(ids.get(edgeStart.id)!)
          ? edgeStart
          : undefined;
    if (sourceHandle && e.button === 0 && !space.current) {
      const source = sourceHandle;
      const base = fromEditor ? board.get() : all;
      e.currentTarget.setPointerCapture(e.pointerId);
      armPort(undefined);
      let draft: WireDrag | undefined;
      track(
        (p) => {
          if (!draft && Math.hypot(p.x - at.x, p.y - at.y) < 4) return;
          draft = { side: 'new', source, point: world(p), hit: dropAt(p, source.id) };
          dragWire(draft);
        },
        () => {
          if (fromEditor && board.get() !== base) {
            tell('The board changed. Start the connection again.');
            return;
          }
          if (!draft) {
            if (
              startPort &&
              handleSource &&
              canRepeat(handleSource) &&
              tool !== 'connect' &&
              e.pointerType !== 'touch' &&
              !e.shiftKey
            ) {
              // The source may have moved or been locked while the pointer was down.
              if (board.get() === base) quickSide(handleSource, startPort);
              return;
            }
            armPort(source);
            return;
          }
          if (draft.hit) finishConnection(source, draft.hit, styleFrom(source.id));
          else offerAtDrop(source, draft.point);
        },
      );
      return;
    }
    if (
      activeWire &&
      (anchor === 'start' || anchor === 'end') &&
      !activeWire.locked &&
      !space.current &&
      e.button === 0
    ) {
      const source = anchor === 'start';
      const fixed = source ? activeWire.to! : activeWire.from!;
      let hit: Snap | undefined;
      e.currentTarget.setPointerCapture(e.pointerId);
      track(
        (p) => {
          hit = dropAt(p, fixed);
          dragWire({ side: anchor, point: world(p), hit });
        },
        () => {
          const current = board.get().shapes.find((s) => s.id === activeWire.id);
          if (
            !hit ||
            !current ||
            current.locked ||
            current.hidden ||
            current.from !== activeWire.from ||
            current.to !== activeWire.to ||
            !samePort(current.fromPort, activeWire.fromPort) ||
            !samePort(current.toPort, activeWire.toPort)
          )
            return;
          changeConnection(
            source ? hit.id : current.from!,
            source ? current.to! : hit.id,
            current.id,
            source ? { fromPort: hit.port ?? null } : { toPort: hit.port ?? null },
          );
        },
      );
      return;
    }
    const wireTarget = target.dataset.wire ?? target.dataset.wireLabel;
    if (wireTarget && e.button === 0 && !space.current && ['select', 'pan'].includes(currentTool) && !port) {
      const wire = wires.find((w) => w.id === wireTarget);
      if (!wire || wire.locked) {
        if (!e.shiftKey && !addingWires) chooseWire(undefined);
        return;
      }
      if (e.shiftKey || addingWires) {
        markWire(undefined);
        const next = wireSet.has(wireTarget)
          ? wireIds.filter((id) => id !== wireTarget)
          : [...wireIds, wireTarget];
        mode('select');
        setWireIds(next);
        setAddingWires(addingWires && next.length > 0);
        return;
      }
      const label = target.dataset.wireLabel && wire;
      if (!label) {
        const choices = wireChoicesAt(a, wireTarget);
        if (choices.length > 1) {
          const rect = root.current!.getBoundingClientRect();
          context({ x: at.x - rect.left, y: at.y - rect.top, layers: [], wireChoices: choices });
          return;
        }
      }
      mode('select');
      chooseWire(wireTarget);
      const path = routes.get(wireTarget);
      if (!label && path) {
        const point = nearestWirePoint(wire, path, a);
        if (point && point.percent >= 5 && point.percent <= 95) markWire({ id: wire.id, base: all, point });
      }
      if (label && path && !label.locked) {
        let next: number | undefined;
        track(
          (p) => {
            if (next === undefined && Math.hypot(p.x - at.x, p.y - at.y) < 4) return;
            next = wireLabelPercent(label, path, {
              x: path.mx + (p.x - at.x) / z,
              y: path.my + (p.y - at.y) / z,
            });
            showWirePreview({ id: label.id, labelPercent: next });
          },
          () => {
            if (next !== undefined && next !== (label.labelPercent ?? 50))
              saveRoute(label, { labelPercent: next });
          },
        );
      }
      return;
    }
    chooseWire(undefined);
    if (
      (anchor === 'start' || anchor === 'end' || anchor === 'otherwise') &&
      only?.to &&
      !locked &&
      e.button === 0 &&
      !space.current &&
      ['select', 'pan'].includes(currentTool)
    ) {
      let destination: string | undefined;
      track(
        (p) => {
          destination =
            document
              .elementsFromPoint(p.x, p.y)
              .find((el) => el.hasAttribute('data-shape') && root.current?.contains(el))
              ?.getAttribute('data-shape') ?? cardAt(world(p))?.id;
          preview(destination ? reconnect(doc.shapes, only.id, anchor, destination) : []);
        },
        () => {
          if (!destination) return;
          const shapes = board.get().shapes;
          const latest = shapes.find((s) => s.id === only.id);
          if (latest?.to !== only.to || latest?.condition?.otherwise !== only.condition?.otherwise) {
            tell('Link changed. Try again.');
            return;
          }
          const changes = reconnect(shapes, only.id, anchor, destination);
          if (changes.length) {
            board.edit(changes);
            select([changes[changes.length - 1].id]);
          } else if (
            destination !== only.id &&
            destination !== (anchor === 'otherwise' ? only.condition?.otherwise : only.to)
          )
            tell(
              anchor === 'start'
                ? 'Choose an unlocked source without an existing link'
                : 'Choose a different destination frame.',
            );
        },
      );
      return;
    }
    if (drawing && currentTool === 'select' && !space.current && e.button === 0) {
      const extension = extensions?.[drawing];
      if (!extension?.draw) {
        reset();
        return;
      }
      const initial = { ...extension.create(a.x, a.y), id: uid(), component: drawing };
      let draft = initial;
      track(
        (p) => {
          const end = world(p),
            rect = bounds(a, end);
          const patch = extension.draw?.resize?.(initial, a, end) ?? {
            ...rect,
            width: Math.max(1, rect.width),
            height: Math.max(1, rect.height),
          };
          draft =
            Math.hypot(at.x - p.x, at.y - p.y) < 4
              ? initial
              : { ...initial, ...patch, id: initial.id, component: drawing };
          preview([draft]);
        },
        () => insert([place(draft)]),
      );
      return;
    }
    if (
      space.current ||
      e.button === 1 ||
      e.button === 2 ||
      currentTool === 'pan' ||
      (!item && e.pointerType === 'touch' && currentTool === 'select')
    ) {
      let moved = false;
      track(
        (p) => {
          if (!moved && Math.hypot(p.x - at.x, p.y - at.y) < 4) return;
          moved = true;
          panning(true);
          const d = shift(p, at, z);
          camera({ ...cam, scrollX: cam.scrollX + d.x, scrollY: cam.scrollY + d.y });
        },
        () => {
          if (moved) return;
          if (e.button === 2) menuAt(at, hit?.id);
          else if (e.button === 0 && !space.current)
            select(hit ? pointSelect(hit.id, e.shiftKey, e.metaKey || e.ctrlKey) : []);
        },
      );
      return;
    }
    if (currentTool === 'comment') {
      mode('select');
      const location = commentLocation(a, hit);
      if (movingPin) {
        const root = comments.find((s) => s.id === movingPin);
        if (!root) {
          tell('This thread no longer exists.');
          return;
        }
        board.update(root.id, location);
        discuss({ id: root.id, ...a });
      } else discuss(location);
      panelTo('comments');
      return;
    }
    if (currentTool === 'erase') {
      const gone = new Set<string>();
      const erase = (p: Point) => {
        const elem = document.elementFromPoint(p.x, p.y)?.closest<HTMLElement>('[data-shape]');
        const s = elem ? ids.get(elem.dataset.shape!) : cardAt(world(p));
        if (s && !lockedBy(s) && s.kind !== 'frame') {
          gone.add(s.id);
          select([...gone]);
        }
      };
      erase(at);
      track(erase, () => {
        board.edit(
          doc.shapes
            .filter((s) => s.to && gone.has(s.to) && !gone.has(s.id))
            .map((s) => ({ ...s, to: undefined, interaction: undefined, condition: undefined })),
          [...gone],
        );
        select([]);
      });
      return;
    }
    if (currentTool === 'laser') {
      clearTimeout(laserTimer.current);
      trail([a]);
      track(
        (p) => trail((points) => [...points.slice(-55), world(p)]),
        () => {
          laserTimer.current = window.setTimeout(() => trail([]), 550);
        },
      );
      return;
    }
    if (currentTool === 'connect' || port) {
      const targetHit =
        port && currentTool === 'connect' && ids.get(port)?.kind !== 'button' ? dropAt(at, port) : undefined;
      if (targetHit?.port) item = ids.get(targetHit.id);
      if (!item) {
        link(undefined);
        return;
      }
      if (!port) {
        link(item.id);
        select([item.id]);
        return;
      }
      const source = doc.shapes.find((s) => s.id === port);
      const destination =
        source?.kind === 'button' && item.parent && item.parent !== source.parent ? item.parent : item.id;
      if (source && !source.locked && destination !== port) {
        if (currentTool === 'connect' && source.kind !== 'button') {
          const id = item.id;
          const existing = wires.find((w) => w.from === source.id && w.to === id);
          const edge =
            existing ??
            changeConnection(source.id, id, undefined, {
              toPort: targetHit?.id === id ? targetHit.port : undefined,
            });
          mode('select');
          if (edge) chooseWire(edge.id);
          return;
        }
        if (
          source.condition &&
          (source.condition.otherwise === destination || ids.get(destination)?.kind !== 'frame')
        ) {
          tell('Choose a different destination frame for this branch.');
          return;
        }
        set(source, { to: destination, interaction: source.to ? source.interaction : undefined });
        mode('select');
        select([source.id]);
      }
      return;
    }
    if (currentTool === 'topic') {
      const rootTopic = topic(a.x - 106, a.y - 40, 'Main topic');
      insert([rootTopic]);
      select([]);
      setEd(rootTopic.id);
      return;
    }
    if (currentTool === 'vector') {
      if (nodes.length >= 3 && Math.hypot(nodes[0][0] - a.x, nodes[0][1] - a.y) * z < 10) {
        endVector(true);
        return;
      }
      if (nodes.length >= 50000) {
        tell('Finish this path before adding points');
        return;
      }
      setNodes([...nodes, [a.x, a.y]]);
      track((p) => {
        const d = shift(p, at, z);
        if (Math.hypot(d.x, d.y) * z >= 3) setNodes([...nodes, [a.x, a.y, -d.x, -d.y, d.x, d.y]]);
      });
      return;
    }
    if (currentTool !== 'select') {
      const kind = currentTool;
      const line = kind === 'arrow' || kind === 'line';
      const fixed = kind === 'frame' && preset ? framePresets[preset] : undefined;
      const opts: Partial<Shape> =
        kind === 'table'
          ? { table: normalizeBoardTable({}) }
          : kind === 'path'
            ? {
                ...pen,
                width: 1,
                height: 1,
                ...(brush === 'marker' ? { weight: Math.min(40, pen.weight * 4), opacity: 0.38 } : {}),
              }
            : kind === 'note' || kind === 'stack'
              ? stickyPaint(colorNote)
              : fixed
                ? { width: fixed[0], height: fixed[1] }
                : diagramShape(kind)
                  ? diagramPaint
                  : {};
      let s = shape(kind, a.x, a.y, opts);
      const points: InkPoint[] = [{ ...a, pressure: e.pointerType === 'pen' ? e.pressure : 1 }];
      let drawn = false;
      track(
        (p) => {
          let b = world(p);
          if (e.shiftKey && kind !== 'path') {
            const dx = b.x - a.x,
              dy = b.y - a.y;
            if (line) {
              const angle = (Math.round((Math.atan2(dy, dx) * 4) / Math.PI) * Math.PI) / 4;
              b = {
                x: a.x + Math.cos(angle) * Math.hypot(dx, dy),
                y: a.y + Math.sin(angle) * Math.hypot(dx, dy),
              };
            } else {
              const edge = Math.max(Math.abs(dx), Math.abs(dy));
              b = { x: a.x + (dx < 0 ? -edge : edge), y: a.y + (dy < 0 ? -edge : edge) };
            }
          }
          if (kind === 'path') {
            if (points.length >= (brush === 'ink' ? 24980 : 50000)) return;
            points.push({ ...b, pressure: p.pressure ?? 1 });
            if (brush === 'ink') {
              const stride = Math.ceil(points.length / 1024);
              const samples =
                stride === 1 ? points : points.filter((_, i) => i % stride === 0 || i === points.length - 1);
              s = { ...inkStroke(samples, pen.weight * 2, pen.fill), id: s.id, z: s.z };
              preview([s]);
              return;
            }
            const x = Math.min(s.x, b.x),
              y = Math.min(s.y, b.y),
              width = Math.max(s.x + s.width, b.x) - x,
              height = Math.max(s.y + s.height, b.y) - y;
            s = { ...s, x, y, width, height, points: points.map((p) => [p.x - x, p.y - y]) };
          } else if (!fixed && kind !== 'note' && kind !== 'stack') {
            const box = bounds(a, b);
            if (Math.max(box.width, box.height) * z > 4) {
              drawn = true;
              const width = Math.max(line ? 1 : 12, box.width),
                height = Math.max(line ? 1 : 12, box.height);
              s = { ...s, ...box, width, height, ...(line ? { reverse: b.x < a.x, flip: b.y < a.y } : {}) };
            }
          }
          preview([s]);
        },
        () => {
          if (kind === 'path' && brush === 'ink' && points.length > 1024)
            s = { ...inkStroke(points, pen.weight * 2, pen.fill), id: s.id, z: s.z };
          if (kind === 'path' && points.length === 1) {
            s = {
              ...inkStroke(points, (s.weight ?? 2) * (brush === 'ink' ? 2 : 1), s.fill),
              id: s.id,
              opacity: s.opacity,
            };
          }
          if (kind !== 'path' && !drawn)
            s = { ...s, ...paperOrigin(a.x, a.y, s, { gridModeEnabled: snap === 'grid', gridSize: 20 }) };
          else if (snap === 'grid' && kind !== 'path') s = { ...s, x: snapStep(s.x), y: snapStep(s.y) };
          insert([place(s)]);
          if (kind === 'text' || kind === 'note' || kind === 'button') {
            select([]);
            setEd(s.id);
          }
          if (kind === 'path') {
            setTool('path');
            select([]);
          }
        },
      );
      return;
    }
    if (!item) {
      const keep = e.shiftKey ? selected : [];
      select(keep);
      track((p) => {
        const m = bounds(a, world(p));
        mark(m);
        const found = scene
          .filter((item) => {
            if (!shown(item)) return false;
            const s = rotatedBounds(item);
            return (
              s.x >= m.x && s.y >= m.y && s.x + s.width <= m.x + m.width && s.y + s.height <= m.y + m.height
            );
          })
          .map((s) => s.id);
        select(transitiveIds(doc.shapes, [...keep, ...found]));
      });
      return;
    }
    if (item.kind === 'stack' && target.hasAttribute('data-peel') && !item.locked) {
      let note = shape('note', item.x + 24, item.y + 80, { fill: item.fill });
      track(
        (p) => {
          const d = shift(p, at, z);
          note = { ...note, x: item.x + 24 + d.x, y: item.y + 80 + d.y };
          preview([note]);
        },
        () => {
          if (note.x === item.x + 24 && note.y === item.y + 80) note.x += 250;
          insert([place(note)]);
          setEd(note.id);
        },
      );
      return;
    }
    const next = pointSelect(
      item.id,
      e.shiftKey && !target.hasAttribute('data-resize') && !target.hasAttribute('data-turn'),
      (e.metaKey || e.ctrlKey) && !target.hasAttribute('data-resize') && !target.hasAttribute('data-turn'),
    );
    select(next);
    const setIds = new Set(next);
    if (item.kind === 'topic' && !target.dataset.resize && !target.hasAttribute('data-turn')) {
      for (const key of topicBranch(doc.shapes, setIds)) setIds.add(key);
    }
    const moving = doc.shapes.filter(
      (s) => setIds.has(s.id) && !ancestors(s, ids).some((f) => setIds.has(f.id)),
    );
    if (moving.some((s) => !!lockedBy(s))) return;
    if (target.dataset.vertex !== undefined && moving.length === 1) {
      const original = moving[0],
        index = Number(target.dataset.vertex);
      const control = target.dataset.control;
      const split = target.hasAttribute('data-split');
      const base = split ? splitSegment(original, index) : original;
      let change = base;
      if ((e.ctrlKey || e.metaKey) && !split && control === undefined && original.kind === 'path') {
        if ((original.points?.length ?? 0) >= 2) board.edit([toggleSmooth(original, index)]);
        return;
      }
      if (e.altKey && !split && control === undefined && original.kind === 'path') {
        if ((original.points?.length ?? 0) > (original.closed ? 3 : 2))
          board.edit([removeVertex(original, index)]);
        else tell(original.closed ? 'Keep at least three points' : 'Keep at least two points');
        return;
      }
      track(
        (p) => {
          change =
            control === undefined
              ? moveVertex(base, index + Number(split), shift(p, at, z))
              : moveControl(base, index, Number(control) as 0 | 1, shift(p, at, z), e.shiftKey);
          preview([change]);
        },
        () => {
          if (change === original) return;
          const current = board.get().shapes.find((t) => t.id === original.id);
          if (
            !current ||
            current.locked ||
            JSON.stringify(current) !== JSON.stringify(original) ||
            (current.parent && board.get().shapes.find((t) => t.id === current.parent)?.locked)
          ) {
            tell('Shape changed. Try again.');
            return;
          }
          board.edit([change]);
        },
      );
      return;
    }
    const grip = target.dataset.resize as Grip | undefined,
      turn = target.hasAttribute('data-turn');
    const center = { x: item.x + item.width / 2, y: item.y + item.height / 2 };
    const peers = scene.filter(
      (s) => shown(s) && visible(s) && !setIds.has(s.id) && !ancestors(s, ids).some((f) => setIds.has(f.id)),
    );
    const originals = moving.map((s) => ids.get(s.id)!);
    const parentGrid =
      gridOverlay && layoutSnap && item.parent && originals.every((s) => s.parent === item.parent)
        ? ids.get(item.parent)
        : undefined;
    const layoutFrame =
      moving.length === 1 && item.parent && !grip && !turn && !e.altKey ? ids.get(item.parent) : undefined;
    let reordered: Shape[] | undefined;
    let changes: Shape[] = [];
    // A standalone card can join a route in one drag. Existing connections
    // and ordinary duplication, resize and auto-layout sorting take priority.
    const join =
      wires.length &&
      moving.length === 1 &&
      moving[0].id === item.id &&
      !grip &&
      !turn &&
      !e.altKey &&
      !e.shiftKey &&
      (item.kind === 'note' || diagramShape(item.kind)) &&
      !item.group &&
      !item.to &&
      !item.storySlot &&
      !item.instanceOf &&
      !item.library &&
      (!layoutFrame?.layout || layoutFrame.layout === 'free') &&
      !all.shapes.some((s) => s.from === item.id || s.to === item.id);
    // Only inspect eligible routes once per drag. A drop opens a private
    // review. Shift retains ordinary movement and frame reordering.
    const moveLines =
      moving.length === 1 &&
      moving[0].id === item.id &&
      !grip &&
      !turn &&
      !e.altKey &&
      !e.shiftKey &&
      !join &&
      wires.length >= 3 &&
      (item.kind === 'note' || diagramShape(item.kind))
        ? new Set(stepDestinations(all.shapes, item.id, { routePoints: 'keep' }).map((d) => d.edgeId))
        : undefined;
    let moveTarget: { id: string; percent: number } | undefined;
    const joinMany =
      wires.length &&
      moving.length > 1 &&
      !grip &&
      !turn &&
      !e.altKey &&
      !e.shiftKey &&
      moving.every(
        (s) =>
          (s.kind === 'note' || diagramShape(s.kind)) &&
          !s.group &&
          !s.locked &&
          (!s.parent || !ids.get(s.parent)?.layout || ids.get(s.parent)?.layout === 'free'),
      );
    let flowTarget: { id: string; percent: number; entry: string } | undefined;
    const copyItems = e.altKey && !grip && !turn ? copyFamily([...doc.shapes, ...wires], next) : undefined;
    const clones = copyItems && copyShapes(copyItems, 0, 0);
    const entries = new Map<string, string | undefined>();
    let last: Point | undefined,
      drop: StepDrop | undefined,
      staleDrop = false;
    track(
      (p, moveOnly) => {
        last = p;
        if (Math.hypot(p.x - at.x, p.y - at.y) < 3 && !changes.length && !drop && !flowTarget && !moveTarget && !staleDrop)
          return;
        const d = shift(p, at, z);
        if (moveLines?.size) {
          const hit = !moveOnly && stepDropTarget(wires, routes, world(p), (e.pointerType === 'touch' ? 14 : 9) / z);
          moveTarget = hit && moveLines.has(hit.id) ? hit : undefined;
          setMoveHover(moveTarget ? { id: moveTarget.id, base: all } : undefined);
          if (moveTarget) {
            guide({});
            preview([]);
            return;
          }
        }
        if (joinMany) {
          const target =
            !moveOnly && stepDropTarget(wires, routes, world(p), (e.pointerType === 'touch' ? 14 : 9) / z);
          if (target && !entries.has(target.id)) {
            const edge = wires.find((w) => w.id === target.id)!;
            const candidate = connectorFlowCandidates(all.shapes, edge).find(
              (f) => f.ids.length === moving.length && f.ids.every((id) => setIds.has(id)),
            );
            entries.set(target.id, candidate?.entries[0]);
          }
          const entry = target && entries.get(target.id);
          flowTarget = target && entry ? { ...target, entry } : undefined;
          if (flowTarget) {
            if (board.get() !== all) {
              showFlowDrop(undefined);
              preview([]);
              return;
            }
            const plan = planConnectorFlow(board, flowTarget.id, {
              entryId: flowTarget.entry,
              percent: flowTarget.percent,
            });
            showFlowDrop({ id: flowTarget.id, base: all, plan: plan.ok ? plan : undefined });
            guide({});
            preview(plan.ok ? plan.cards : []);
            return;
          }
          showFlowDrop(undefined);
        }
        if (join) {
          const target =
            !moveOnly &&
            stepDropTarget(wires, routes, world(p), (e.pointerType === 'touch' ? 14 : 9) / z, originals[0]);
          if (target && board.get() !== all) {
            staleDrop = true;
            drop = undefined;
            setMoveHover(undefined);
            showDrop(undefined);
            showFlowDrop(undefined);
            preview([]);
            return;
          }
          staleDrop = false;
          drop = target ? previewStepDrop(board, target, item.id, currentRule.current) : undefined;
          showDrop(drop);
          if (drop && !drop.review) {
            guide({});
            preview([drop.plan.card]);
            return;
          }
        }
        if (layoutFrame?.layout && layoutFrame.layout !== 'free') {
          const pos = world(p),
            f = layoutFrame;
          if (pos.x >= f.x && pos.y >= f.y && pos.x <= f.x + f.width && pos.y <= f.y + f.height) {
            reordered = reorderFrame(f, doc.shapes, moving[0].id, pos, ids);
            preview(reordered);
            return;
          }
          reordered = undefined;
          const next = place({ ...originals[0], x: originals[0].x + d.x, y: originals[0].y + d.y });
          changes = [next];
          preview(changes);
          return;
        }
        if (turn) {
          let angle =
            item.angle +
            Math.atan2(a.y + d.y - center.y, a.x + d.x - center.x) -
            Math.atan2(a.y - center.y, a.x - center.x);
          if (e.shiftKey) angle = (Math.round((angle * 12) / Math.PI) * Math.PI) / 12;
          changes = [{ ...moving[0], angle }];
        } else if (grip) {
          const original = moving[0],
            projected = originals[0];
          const resizeDelta = { ...d };
          if (
            (pageLines.length || parentGrid?.layoutGrids) &&
            !e.shiftKey &&
            !e.altKey &&
            !item.angle &&
            item.kind !== 'image'
          ) {
            const marks: { x?: number; y?: number } = {};
            for (const axis of ['x', 'y'] as const) {
              const high = grip.includes(axis === 'x' ? 'e' : 's');
              if (!high && !grip.includes(axis === 'x' ? 'w' : 'n')) continue;
              const edge = projected[axis] + (high ? (axis === 'x' ? projected.width : projected.height) : 0);
              const point = edge + d[axis];
              const line =
                snapGuide(axis, [point], pageLines, z) ??
                (parentGrid?.layoutGrids
                  ? snapGuide(axis, [point], gridStops(parentGrid, axis, [point], z), z)
                  : undefined);
              if (line) {
                resizeDelta[axis] = line.position - edge;
                marks[axis] = line.position;
              }
            }
            guide(marks);
          }
          const resized = resizeFrom(
            { ...original, width: projected.width, height: projected.height },
            grip,
            resizeDelta,
            e.shiftKey || item.kind === 'image',
          );
          for (const [key, axis] of [
            ['width', 'sizingX'],
            ['height', 'sizingY'],
          ] as const) {
            if (Math.abs(resized[key] - projected[key]) < 1e-6) resized[key] = original[key];
            else if (original[axis] || projected[key] !== original[key]) resized[axis] = 'fixed';
          }
          changes = [resized];
        } else {
          const aligned = alignMove(
            originals,
            peers,
            d,
            z,
            snap === 'grid',
            snap === 'objects' && !e.altKey,
            e.altKey ? [] : pageLines,
            e.altKey ? undefined : parentGrid,
          );
          guide(aligned.guides);
          changes = moving.map((s) => ({ ...s, x: s.x + aligned.d.x, y: s.y + aligned.d.y }));
        }
        if (clones && copyItems) {
          const moved = new Map(changes.map((s) => [s.id, s]));
          preview(
            clones.map((clone, i) => {
              const point = moved.get(copyItems[i].id);
              return point ? { ...clone, x: point.x, y: point.y } : clone;
            }),
          );
        } else preview(changes);
      },
      (moveOnly) => {
        if (moveTarget && moveOnly && last) drag.current?.move(last, true);
        if (moveTarget) {
          if (board.get() !== all) tell('The board changed. Try moving the step again.');
          else setMoveStep({ stepId: item.id, edgeId: moveTarget.id, percent: moveTarget.percent });
          return;
        }
        if (flowTarget && moveOnly && last) drag.current?.move(last, true);
        if (flowTarget && !moveOnly) {
          if (board.get() !== all) tell('The board changed. Try moving the flow again.');
          else setJoinFlow(flowTarget);
          return;
        }
        if (staleDrop || (drop && board.get() !== all)) {
          tell('The board changed. Try moving the step again.');
          return;
        }
        if (drop && moveOnly && last) drag.current?.move(last, true);
        if (drop) {
          if (drop.review) {
            setInsertEdge({ id: drop.id, percent: drop.percent, existingId: drop.existingId });
          } else {
            const result = drop.plan.apply();
            if (!result.ok) tell(result.reason);
          }
          return;
        }
        if (reordered) {
          if (!reordered.length) return;
          const latest = new Map(board.get().shapes.map((s) => [s.id, s]));
          const edits = reordered.flatMap((s) => {
            const current = latest.get(s.id);
            return current && current.parent === s.parent && !current.locked ? [{ ...current, z: s.z }] : [];
          });
          if (edits.length === reordered.length && !latest.get(layoutFrame!.id)?.locked) board.edit(edits);
          else tell('Frame changed. Try again.');
          return;
        }
        if (!changes.length) return;
        const updates = changes.flatMap<Shape>((s) => {
          const current = board.get().shapes.find((t) => t.id === s.id);
          if (!current || current.locked || lockedBy(current)) return [];
          const next = {
            ...current,
            x: s.x,
            y: s.y,
            width: s.width,
            height: s.height,
            angle: s.angle,
            points: s.points,
            ...(grip ? { sizingX: s.sizingX, sizingY: s.sizingY } : {}),
          };
          if (grip || turn || s.kind === 'frame') return [next];
          const parent = s.parent && ids.get(s.parent);
          return [place(parent ? { ...next, x: s.x + parent.x, y: s.y + parent.y } : next)];
        });
        if (clones && copyItems) {
          if (board.get() !== all || updates.length !== moving.length) {
            tell('The board changed. Try duplicating again.');
            return;
          }
          const moved = new Map(updates.map((s) => [s.id, s]));
          const copies = clones.map((clone, i) => {
            const point = moved.get(copyItems[i].id);
            return point ? { ...clone, x: point.x, y: point.y, parent: point.parent } : clone;
          });
          commitCopies(copyItems, copies);
        } else if (grip) board.edit(updates);
        else moveSelection(updates);
      },
    );
    if (clones && drag.current) (drag.current as Drag).copying = true;
    if ((join || joinMany || moveLines?.size) && drag.current)
      (drag.current as Drag).shift = (held) => {
        if (last) drag.current?.move(last, held);
      };
  }
  function movePointer(e: Pointer) {
    precise.current = e.altKey;
    if (!drag.current && !e.buttons && e.pointerType !== 'touch' && !e.shiftKey) {
      const side = (e.target as Element).getAttribute('data-port') as ConnectionSide | null;
      if ((side ?? undefined) !== quickHover) hoverPort(side ?? undefined);
    } else if (quickHover) hoverPort(undefined);
    if (tool === 'connect' && !drag.current && !armed && !e.buttons && e.pointerType !== 'touch') {
      const hit = dropAt(pt(e), port ?? '');
      showEdge(hit?.port ? hit : undefined);
    }
    if (penPointer.current !== undefined && e.pointerId !== penPointer.current) return;
    if (!drag.current && !e.buttons && e.pointerType !== 'touch' && picked.length) {
      hoverId.current = (e.target as Element).closest<HTMLElement>('[data-shape]')?.dataset.shape;
      if (e.altKey || measureId) measure(e.altKey ? hoverId.current : undefined);
    }
    if (armed && !drag.current)
      dragWire({ side: 'new', source: armed, point: world(pt(e)), hit: dropAt(pt(e), armed.id) });
    if (presence && e.pointerType !== 'touch') presence.move({ ...world(pt(e)), page: current.id });
    if (touch.current.has(e.pointerId)) {
      const [a, b] = [...touch.current.values()];
      touch.current.set(e.pointerId, pt(e));
      if (a && b && pinching.current) {
        const [c, d] = [...touch.current.values()],
          r = root.current!.getBoundingClientRect();
        const factor = Math.hypot(c.x - d.x, c.y - d.y) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        camera((v) => {
          const next = canvasZoom(
            { ...v, ...size },
            v.zoom.value * factor,
            (a.x + b.x) / 2 - r.left,
            (a.y + b.y) / 2 - r.top,
          );
          return {
            ...next,
            scrollX: next.scrollX + (c.x + d.x - a.x - b.x) / 2 / next.zoom.value,
            scrollY: next.scrollY + (c.y + d.y - a.y - b.y) / 2 / next.zoom.value,
          };
        });
        return;
      }
    }
    if (drag.current)
      drag.current.move({ ...pt(e), pressure: e.pointerType === 'pen' ? e.pressure : 1 }, e.shiftKey);
    else if (port || ['note', 'frame', 'stack', 'vector'].includes(tool)) point(world(pt(e)));
  }
  function endPointer(e: Pointer) {
    if (penPointer.current !== undefined && e.pointerId !== penPointer.current) return;
    penPointer.current = undefined;
    touch.current.delete(e.pointerId);
    if (!pinching.current && e.type === 'pointerup') drag.current?.end(e.shiftKey);
    if (!touch.current.size) pinching.current = false;
    dragWire(undefined);
    if (e.type === 'pointercancel') armPort(undefined);
    previewBend(undefined);
    showWirePreview(undefined);
    setMoveHover(undefined);
    showDrop(undefined);
    showFlowDrop(undefined);
    drag.current = null;
    panning(false);
    preview([]);
    mark(undefined);
    guide({});
  }
  const writing = ed && portSource?.id === ed && (tool === 'select' || tool === 'pan') ? portSource : undefined;
  const live = useRef({ scene, frames, fit, cam, writing, touchTargets });
  live.current = { scene, frames, fit, cam, writing, touchTargets };
  const initialized = useRef(false);
  const wasEmpty = useRef(!scene.length);
  useLayoutEffect(() => {
    if (wasEmpty.current && scene.length > 1 && size.width)
      fit(size.width < 680 && frames.length ? [frames[0]] : scene, size, true);
    wasEmpty.current = !scene.length;
  }, [doc]);
  useLayoutEffect(() => {
    const box = canvasPane.current;
    const workspace = root.current;
    if (!box || !workspace) return;
    const resize = () => {
      setWorkspaceWidth(workspace.clientWidth);
      const before = measured.current;
      const area = viewportSize();
      if (!area.width || !area.height || (area === before && initialized.current)) return;
      const currentView = live.current;
      const active = currentView.writing;
      if (!initialized.current || (!active && autoCamera.current === currentView.cam)) {
        currentView.fit(
          area.width < 680 && currentView.frames.length ? [currentView.frames[0]] : currentView.scene,
          area,
          true,
        );
        initialized.current = true;
      } else if (before.width && before.height) {
        camera((v) => {
          const resized = {
            ...v,
            scrollX: v.scrollX + (area.width - before.width) / 2 / v.zoom.value,
            scrollY: v.scrollY + (area.height - before.height) / 2 / v.zoom.value,
          };
          if (!active) return resized;
          const point = { x: active.x + active.width / 2, y: active.y + active.height / 2 };
          return revealStep(resized, area, rotatedBounds(active), point, currentView.touchTargets ? 84 : 56);
        });
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    ro.observe(workspace);
    const discrete = mouseWheelDetector();
    const wheel = (e: WheelEvent) => {
      if (!(e.target as Element).closest('.pr-stage')) return;
      follow(undefined);
      e.preventDefault();
      const r = box.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey || discrete(e))
        camera((v) =>
          canvasZoom(
            { ...v, width: r.width, height: r.height },
            v.zoom.value *
              (e.metaKey || e.ctrlKey ? Math.exp(-e.deltaY * 0.01) : 1.15 ** -Math.sign(e.deltaY)),
            e.clientX - r.left,
            e.clientY - r.top,
          ),
        );
      else
        camera((v) => ({
          ...v,
          scrollX: v.scrollX - e.deltaX / v.zoom.value,
          scrollY: v.scrollY - e.deltaY / v.zoom.value,
        }));
    };
    box.addEventListener('wheel', wheel, { passive: false });
    return () => {
      ro.disconnect();
      box.removeEventListener('wheel', wheel);
    };
  }, [board, board.isReady(), current.id]);
  useEffect(() => (onChange ? board.subscribe(() => onChange(board.get())) : undefined), [board, onChange]);
  const handleKey = useRef<(e: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    handleKey.current = (e: KeyboardEvent) => {
      if (
        !board.isReady() ||
        e.isComposing ||
        (!root.current?.contains(e.target as Node) &&
          !(e.target === document.body && document.querySelectorAll('.pr-root').length === 1))
      )
        return;
      if (
        (e.target as HTMLElement).closest?.('[data-foldot-control]') &&
        e.key !== 'Escape' &&
        !((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase()))
      )
        return;
      if ((e.target as HTMLElement).matches('input,textarea,[contenteditable],select')) {
        if (e.key === 'Escape' && panel) {
          e.preventDefault();
          panelTo('');
          rename(undefined);
          root.current?.focus();
        }
        return;
      }
      const key = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (drag.current?.spacing || drag.current?.reorder || drag.current?.copying) {
        if (key === 'escape') {
          drag.current = null;
          preview([]);
          guide({});
        }
        e.preventDefault();
        return;
      }
      if (
        !menu &&
        !mod &&
        !e.altKey &&
        e.shiftKey &&
        !play &&
        !ed &&
        !drag.current &&
        interfaceVisible &&
        ((!wireSelection.length && e.code === 'KeyR') || e.code === 'Semicolon')
      ) {
        e.preventDefault();
        if (!e.repeat) {
          if (e.code === 'KeyR') toggleRulers();
          else openGuides();
        }
        return;
      }
      if (!menu && !mod && !drag.current && interfaceVisible && !play && !ed) {
        if (e.altKey && !e.shiftKey && e.code === 'KeyB') {
          e.preventDefault();
          if (!e.repeat) openShapeShelf();
          return;
        }
        if (e.altKey && !e.shiftKey && e.code === 'KeyG' && canGrid) {
          e.preventDefault();
          if (!e.repeat) openLayoutGrids();
          return;
        }
        if (!e.altKey && e.shiftKey && e.code === 'Quote') {
          e.preventDefault();
          if (!e.repeat) toggleLayout();
          return;
        }
      }
      if (!menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyJ' && extendSource) {
        e.preventDefault();
        if (!e.repeat) extendFlow();
        return;
      }
      if (!menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyZ') {
        e.preventDefault();
        if (!e.repeat) openBulk();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyW' && changeWorkspace) {
        e.preventDefault();
        if (!e.repeat) focusWorkspace();
        return;
      }
      if (!drag.current && !menu && mod && e.altKey && !e.shiftKey && e.code === 'KeyA' && canMatch) {
        e.preventDefault();
        if (!e.repeat) openSimilar();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && !e.shiftKey && e.code === 'KeyM' && canMoveFrame) {
        e.preventDefault();
        if (!e.repeat) openFrameMove();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && !e.shiftKey && e.code === 'KeyX' && canPosition) {
        e.preventDefault();
        if (!e.repeat) focusPosition();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyX' && canName) {
        e.preventDefault();
        if (!e.repeat) openNames();
        return;
      }
      if (
        !drag.current &&
        !menu &&
        !mod &&
        e.altKey &&
        e.code === 'KeyQ' &&
        (e.shiftKey ? canMatchSize : canEditSize)
      ) {
        e.preventDefault();
        if (!e.repeat) (e.shiftKey ? openMatchSize : focusWidth)();
        return;
      }
      if (canAlign && !drag.current && !menu && !mod && e.altKey) {
        if (e.shiftKey && e.code === 'KeyV') {
          e.preventDefault();
          if (!e.repeat) aligning ? closeAlignment() : openAlignment();
          return;
        }
        const alignment = !e.shiftKey && alignActions.find(([, key]) => e.code === 'Key' + key);
        if (alignment) {
          e.preventDefault();
          if (!e.repeat) applyAlignment(alignment[3]);
          return;
        }
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyO' && canReorder) {
        e.preventDefault();
        if (!e.repeat) (sorting ? finishOrder : openOrder)();
        return;
      }
      if (sorting && !mod && !e.altKey && !drag.current) {
        const back = key === 'arrowleft' || key === 'arrowup';
        if (back || key === 'arrowright' || key === 'arrowdown' || key === 'home' || key === 'end') {
          e.preventDefault();
          const index =
            key === 'home'
              ? 0
              : key === 'end'
                ? run.ids.length - 1
                : run.direction === 'grid'
                  ? run.neighbor(currentIndex, directionKeys[key]!)
                  : currentIndex + (back ? -1 : 1);
          if (e.shiftKey) moveItem(index);
          else chooseItem(index);
          return;
        }
        if (key === 'enter' && !(e.target as Element).closest('button')) {
          e.preventDefault();
          finishOrder();
          return;
        }
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyG' && canAdjustSpacing) {
        e.preventDefault();
        focusSpacing();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyK' && jumpLabel) {
        e.preventDefault();
        if (!e.repeat) jumpChoice();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyY' && canArrangeLabels) {
        e.preventDefault();
        if (!e.repeat) arrangeLabels();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyM' && canRepeatCopies) {
        e.preventDefault();
        if (!e.repeat) openRepeat();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyT' && canEditChoices) {
        e.preventDefault();
        if (!e.repeat) openChoices();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyI' && canSequence) {
        e.preventDefault();
        if (!e.repeat) openSequence();
        return;
      }
      if (!drag.current && !menu && !mod && e.altKey && e.shiftKey && e.code === 'KeyA' && canLayout) {
        e.preventDefault();
        if (!e.repeat) openLayout();
        return;
      }
      if (canTrace && !drag.current && !menu && !mod && e.altKey && e.shiftKey) {
        const option = connectionScopes.find((x) => 'Key' + x.key === e.code);
        if (option || e.code === 'KeyR') {
          e.preventDefault();
          if (!e.repeat) {
            if (option) traceNow(option.id);
            else openTrace();
          }
          return;
        }
      }
      if (
        !play &&
        !menu &&
        !drag.current &&
        !mod &&
        e.altKey &&
        e.shiftKey &&
        e.code === 'KeyJ' &&
        activeWire
      ) {
        e.preventDefault();
        if (!e.repeat) openFlow();
        return;
      }
      if (key === 'shift' && !e.repeat) drag.current?.shift?.(true);
      if (!play && !menu && !drag.current && !mod && e.altKey && e.shiftKey && e.code === 'KeyE' && canMoveStep) {
        e.preventDefault();
        if (!e.repeat) openStepMove();
        return;
      }
      if (
        !play &&
        !menu &&
        !drag.current &&
        !mod &&
        e.altKey &&
        e.shiftKey &&
        e.code === 'KeyE' &&
        activeWire
      ) {
        e.preventDefault();
        if (!e.repeat) openInsertStep(true, '');
        return;
      }
      if (!drag.current && !mod && e.altKey && e.shiftKey && e.code === 'KeyP' && flowStart && !menu) {
        e.preventDefault();
        if (!e.repeat) previewFlow();
        return;
      }
      if (!drag.current && !mod && e.altKey && e.shiftKey && e.code === 'KeyF' && canFitText && !menu) {
        e.preventDefault();
        if (!e.repeat) toggleFitText();
        return;
      }
      if (!drag.current && !mod && e.altKey && e.shiftKey && e.code === 'KeyS' && canChange && !menu) {
        e.preventDefault();
        if (!e.repeat) openChange();
        return;
      }
      if (
        !play &&
        !drag.current &&
        !mod &&
        e.altKey &&
        e.shiftKey &&
        key === 'enter' &&
        (activeWire || adjacent.length) &&
        !menu
      ) {
        e.preventDefault();
        if (!e.repeat) {
          if (activeWire) openInsertStep(true);
          else insertBetween();
        }
        return;
      }
      if (!play && !drag.current && !mod && e.altKey && e.shiftKey && e.code === 'KeyN' && activeWire) {
        e.preventDefault();
        if (!e.repeat) openInsertStep();
        return;
      }
      if (!menu && !play && !ed && !drag.current && mod && e.altKey && !e.shiftKey && e.code === 'KeyL' && designRoot) {
        e.preventDefault();
        if (!e.repeat) compareStyles();
        return;
      }
      if (!play && !drag.current && !mod && e.altKey && e.shiftKey && e.code === 'KeyL' && designRoot) {
        e.preventDefault();
        if (!e.repeat) reviewLayers();
        return;
      }
      if (!play && !drag.current && !mod && !e.altKey && e.shiftKey && key === 'h' && canDesign) {
        e.preventDefault();
        openDesign();
        return;
      }
      if (!play && !drag.current && !mod && !e.altKey && e.shiftKey && key === 'f' && storyFrame) {
        e.preventDefault();
        reviewFromNotes();
        return;
      }
      if (!play && !drag.current && !mod && !e.altKey && (key === 'f1' || key === '?' || key === '/')) {
        e.preventDefault();
        if (!e.repeat) openPanel(key === 'f1' ? 'help' : 'guide');
        return;
      }
      const side = directionKeys[key];
      if (
        !mod &&
        e.altKey &&
        e.shiftKey &&
        side &&
        stepSource &&
        canRepeat(stepSource) &&
        !drag.current &&
        !menu &&
        !play
      ) {
        e.preventDefault();
        if (!e.repeat) quickSide(stepSource, side);
        return;
      }
      if (existing && key !== 'escape') return;
      if (menu?.step && !mod && !e.altKey && e.shiftKey && side) {
        const origin = ids.get(menu.step.source.id);
        if (origin && side && canRepeat(origin)) {
          e.preventDefault();
          chooseNext(origin, side);
        }
        return;
      }
      if (hasQuickLabel && !mod && !e.altKey && !e.shiftKey && e.code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) toggleExisting(true);
        return;
      }
      if (hasQuickLabel && !mod && !e.altKey && !e.shiftKey && e.code === 'KeyL') {
        e.preventDefault();
        if (!e.repeat) labelInput.current?.select();
        return;
      }
      if (shapeMenu && !mod && !e.altKey) {
        const option = choices.find((t) => t[3] === chord(e));
        if (option) {
          e.preventDefault();
          if (!e.repeat) chooseKind(option[0]);
          return;
        }
      }
      if (!mod && e.altKey && e.shiftKey && e.code === 'KeyN' && !play && !drag.current && stepSource) {
        e.preventDefault();
        if (!e.repeat) nextStep();
        return;
      }
      if (e.key === 'Alt' && !drag.current) measure(hoverId.current);
      if ((e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) && !play) {
        e.preventDefault();
        const r = root.current!.getBoundingClientRect();
        menuAt(
          {
            x: r.left + (picked.length ? (limits.x + limits.width / 2 + cam.scrollX) * z : size.width / 2),
            y: r.top + (picked.length ? (limits.y + limits.height / 2 + cam.scrollY) * z : size.height / 2),
          },
          picked[0]?.id,
        );
        return;
      }
      if (
        (menu || panel === 'order') &&
        (['arrowup', 'arrowdown', 'home', 'end'].includes(key) ||
          (shapeMenu && ['arrowleft', 'arrowright'].includes(key)))
      ) {
        const entries = Array.from(
          root.current!.querySelectorAll<HTMLButtonElement>('.pr-context button:not(:disabled)'),
        );
        if (!entries.length) return;
        e.preventDefault();
        const index = entries.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          key === 'home'
            ? 0
            : key === 'end'
              ? entries.length - 1
              : key === 'arrowdown' || key === 'arrowright'
                ? (index + 1) % entries.length
                : index < 0
                  ? entries.length - 1
                  : (index + entries.length - 1) % entries.length;
        entries[next].focus();
        return;
      }
      if (
        (menu || panel === 'order' || panel === 'properties') &&
        key === 'enter' &&
        (e.target as HTMLElement).closest('button')
      )
        return;
      if (
        key === 'escape' &&
        shapeShelf &&
        !menu &&
        !panel &&
        !drag.current &&
        !ed &&
        tool === 'select' &&
        !selected.length
      ) {
        e.preventDefault();
        closeShapeShelf();
        return;
      }
      if (key === 'escape') {
        // The next printable key must see the cleared selection, even in a rapid key sequence.
        flushSync(() => {
          if (menu || panel) {
            panelTo('');
            cancelContext();
            return;
          }
          if (play) {
            show(undefined);
            return;
          }
          if (!interfaceVisible && !ed && !drag.current && (tool === 'pan' || tool === 'select')) {
            setInterfaceVisible(true);
            return;
          }
          reset();
        });
        return;
      }
      if (play || shapeMenu) return;
      if (mod && e.altKey && !e.shiftKey && key === 'enter' && sibling && !drag.current && !panel) {
        e.preventDefault();
        if (!e.repeat) addSibling();
        return;
      }
      if (following && !mod && !e.altKey) follow(undefined);
      if (tool === 'vector' && nodes.length && ['enter', 'delete', 'backspace'].includes(key)) {
        e.preventDefault();
        if (key === 'enter') endVector();
        else setNodes(nodes.slice(0, -1));
        return;
      }
      if (key === ' ' && !(e.target as HTMLElement).closest('button')) {
        space.current = true;
        hold(true);
        e.preventDefault();
        return;
      }
      if (mod && !e.altKey && !drag.current && !e.shiftKey && (key === '\\' || e.code === 'Backslash')) {
        e.preventDefault();
        setInterfaceVisible(!interfaceVisible);
        return;
      }
      if (!mod && e.altKey && !e.shiftKey && !drag.current && (key === 'o' || e.code === 'KeyO')) {
        e.preventDefault();
        openPanel('layers');
        return;
      }
      if (mod && key === 'k' && !drag.current) {
        e.preventDefault();
        openPanel('palette');
        return;
      }
      if (!drag.current && !e.altKey && mod && ['-', '=', '+'].includes(key)) {
        e.preventDefault();
        zoomStep(key === '-' ? -1 : 1);
        return;
      }
      if (!drag.current && !mod && e.altKey && e.code === 'Digit2') {
        e.preventDefault();
        focusSelection();
        return;
      }
      if (mod && key === '0') {
        e.preventDefault();
        zoom(1 / z);
        return;
      }
      if (!mod && !e.altKey && e.shiftKey && !drag.current && ['Digit1', 'Digit2'].includes(e.code)) {
        e.preventDefault();
        if (e.code === 'Digit1') fit();
        else focusSelection();
        return;
      }
      if (e.altKey && ['Digit1', 'Digit3'].includes(e.code)) {
        e.preventDefault();
        if (e.code === 'Digit1') fit();
        else zoom(20 / z);
        return;
      }
      if (!mod && e.shiftKey && !e.altKey && key === 'a' && !drag.current && canAutoLayout) {
        e.preventDefault();
        wrapFrame(true);
        return;
      }
      if (
        mod &&
        key === 'enter' &&
        !e.altKey &&
        !drag.current &&
        !menu &&
        !panel &&
        stepSource &&
        canRepeat(stepSource)
      ) {
        e.preventDefault();
        if (!e.repeat) {
          if (e.shiftKey) chooseNext(stepSource);
          else repeatStep(stepSource);
        }
        return;
      }
      if (mod && key === 'g') {
        e.preventDefault();
        if (!locked && canArrange) board.edit(makeGroup(picked, e.shiftKey));
        return;
      }
      if (mod && e.shiftKey && key === 'l') {
        e.preventDefault();
        lock();
        return;
      }
      if (mod && (key === '[' || key === ']')) {
        e.preventDefault();
        order(key === ']', e.shiftKey || e.altKey);
        return;
      }
      if (!mod && key.startsWith('arrow') && picked.length && !locked) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const branches = topicBranch(doc.shapes, selection);
        const moving = doc.shapes.filter((s) => branches.has(s.id));
        if (moving.some((s) => lockedBy(s))) return;
        moveSelection(
          moving
            .filter((s) => !s.parent || !ancestors(s, ids).some((f) => selection.has(f.id)))
            .map((s) => ({
              ...s,
              x: s.x + step * (key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0),
              y: s.y + step * (key === 'arrowup' ? -1 : key === 'arrowdown' ? 1 : 0),
            })),
        );
        return;
      }
      if (mod && e.altKey && (['c', 'v'].includes(key) || ['KeyC', 'KeyV'].includes(e.code))) {
        e.preventDefault();
        if (key === 'c' || e.code === 'KeyC') copyAppearance();
        else pasteAppearance();
        return;
      }
      if (mod && e.shiftKey && key === 'c') {
        e.preventDefault();
        copyPicture(true);
        return;
      }
      if (mod && ['z', 'a', 'd', 'y', 'f'].includes(key)) {
        e.preventDefault();
        if (key === 'a') {
          chooseWire(undefined);
          select(doc.shapes.map((s) => s.id));
        }
        if (key === 'f') panelTo('find');
        if (key === 'd') duplicate();
        if (key === 'z' || key === 'y') historyStep(key === 'y' || e.shiftKey);
        return;
      }
      if (mod || e.altKey) return;
      if (
        !drag.current &&
        (key !== 'enter' || !(e.target as HTMLElement).closest('button,summary,a[href]')) &&
        wireSelection.length
      ) {
        if (activePath && pointCount && key.startsWith('arrow')) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          nudgePoint(
            key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0,
            key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0,
          );
          return;
        }
        const command = wireCommands.find((a) => !a.disabled && a.hint === chord(e));
        if (command) {
          e.preventDefault();
          if (!e.repeat || key === '[' || key === ']') command.run();
          return;
        }
      }
      if (
        key === 'enter' &&
        e.shiftKey &&
        frames.length &&
        !drag.current &&
        !(e.target as HTMLElement).closest('button,a,summary')
      ) {
        e.preventDefault();
        panelTo('');
        show({ start: selectedFrame });
        return;
      }
      if (key === 'backspace' || key === 'delete') {
        e.preventDefault();
        if (e.shiftKey) {
          if (!e.repeat && !play && !menu) openRemoval();
          return;
        }
        if (wireSelection.length) {
          removeWires();
          return;
        }
        remove();
      }
      if (only?.kind === 'topic' && !locked && !ed && (key === 'tab' || (key === 'enter' && only.branchOf))) {
        e.preventDefault();
        topicAction(key === 'tab' ? 'child' : 'sibling');
        return;
      }
      if (key === 'enter' && only && editable(only) && !locked) {
        e.preventDefault();
        setTool('select');
        select([]);
        setEd(only.id);
        return;
      }
      if (
        tool === 'select' &&
        only?.kind === 'note' &&
        !locked &&
        !panel &&
        !menu &&
        !drag.current &&
        key.length === 1 &&
        !e.repeat
      ) {
        e.preventDefault();
        seed(e.key);
        setEd(only.id);
        return;
      }
      if (drag.current) return;
      if (['pageup', 'pagedown'].includes(key) && picked.length && !locked) {
        e.preventDefault();
        order(key === 'pageup', !e.shiftKey);
        return;
      }
      if (e.shiftKey && key === 'k' && routes.size) {
        e.preventDefault();
        selectAllWires();
        return;
      }
      if (!e.shiftKey && key === 's') {
        e.preventDefault();
        openPanel('shapes');
        return;
      }
      if (!e.shiftKey && key === 'g') {
        e.preventDefault();
        cycleGrid();
        return;
      }
      if (key === 'm' && !e.shiftKey) {
        toggleMap(!overview);
        return;
      }
      if (!e.shiftKey && (key === 'n' || key === 'f')) {
        openPanel(key === 'n' ? 'note' : 'frame');
        return;
      }
      if (key === '-' || key === '=' || key === '+') {
        zoomStep(key === '-' ? -1 : 1);
        return;
      }
      if (key === '1') fit();
      const t = tools.find((t) => t[3] === chord(e));
      if (t) {
        e.preventDefault();
        if (t[0] === 'image') file.current?.click();
        else mode(t[0]);
      }
    };
  });
  useLayoutEffect(() => {
    const keyboard = (e: KeyboardEvent) => handleKey.current(e);
    const up = (e: KeyboardEvent | Event) => {
      if ((e as KeyboardEvent).key === 'Shift') drag.current?.shift?.(false);
      if (e.type === 'blur' || (e as KeyboardEvent).key === 'Alt') measure(undefined);
      if (e.type === 'blur' || (e as KeyboardEvent).code === 'Space') {
        space.current = false;
        hold(false);
      }
    };
    window.addEventListener('keydown', keyboard);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', up);
    return () => {
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', up);
    };
  }, []);
  const ctx: EditorContext = {
    board,
    selection: picked,
    select: (requested) => select([...new Set(requested)].filter((id) => ids.has(id))),
    page: current.id,
    center: { x: size.width / 2 / z - cam.scrollX, y: size.height / 2 / z - cam.scrollY },
    insert,
    fit: () => fit(),
  };
  const viewport = useMemo<CanvasViewport>(
    () => ({
      page: current.id,
      center: { x: size.width / 2 / z - cam.scrollX, y: size.height / 2 / z - cam.scrollY },
      zoom: z,
      ...size,
    }),
    [current.id, cam, size, z],
  );
  const reportViewport = useRef(onViewportChange);
  reportViewport.current = onViewportChange;
  const ready = board.isReady();
  useEffect(() => {
    if (ready && viewport.width && viewport.height) reportViewport.current?.(viewport);
  }, [viewport, ready]);
  const startDrawing = (extension: string) => {
    if (!extensions || !Object.hasOwn(extensions, extension) || !extensions[extension].draw) return false;
    mode('select');
    drawWith(extension);
    return true;
  };
  const runCommand = (id: string) => {
    const command = commands?.find((c) => c.id === id);
    if (!command || (command.enabled && !command.enabled(ctx))) return false;
    panelTo('');
    context(undefined);
    command.run(ctx);
    return true;
  };
  const compactFind = singlePane;
  const reveal = (id: string, area?: typeof size & { top?: number }) => {
    // A host can insert and reveal an object in a single event before React renders again.
    const all = board.get();
    const item = all.shapes.find((s) => s.id === id);
    if (
      !item ||
      item.hidden ||
      foldedTopics(all.shapes).has(id) ||
      item.kind === 'comment' ||
      item.kind === 'wire'
    )
      return false;
    const pageId = item.page ?? firstSheet.id;
    const target = projectScene(all.shapes.filter((s) => (s.page ?? firstSheet.id) === pageId)).find(
      (s) => s.id === id,
    )!;
    if (item.parent && ancestors(item, new Map(all.shapes.map((s) => [s.id, s]))).some((f) => f.hidden))
      return false;
    pageTo(pageId);
    initialized.current = true;
    select([id]);
    fit([target], area);
    return true;
  };
  useImperativeHandle<EditorHandle | null, EditorHandle | null>(editorRef, () =>
    ready
      ? {
          ...ctx,
          wireSelection,
          selectWires,
          interfaceVisible,
          setInterfaceVisible,
          layerIdsAtPoint,
          insertDocument,
          insertFile,
          viewport,
          setViewport: (p, value = z) => {
            if (![p.x, p.y, value].every(Number.isFinite) || value <= 0) throw Error('Invalid viewport');
            const zoom = Math.min(30, Math.max(0.01, value));
            camera({
              scrollX: size.width / 2 / zoom - p.x,
              scrollY: size.height / 2 / zoom - p.y,
              zoom: { value: zoom },
            });
          },
          clientToBoard: world,
          boardToClient: (p) => {
            const box = root.current!.getBoundingClientRect();
            return { x: box.left + (p.x + cam.scrollX) * z, y: box.top + (p.y + cam.scrollY) * z };
          },
          setPage: (id) => {
            if (!pages.some((p) => p.id === id)) return false;
            pageTo(id);
            return true;
          },
          reveal,
          focusSelection,
          cancel: reset,
          closeSidebar: () => { if (side) panelTo(''); },
          runCommand,
          startDrawing,
        }
      : null,
  );
  if (!board.isReady())
    return (
      <div className="pr-root" data-foldot-theme={theme} data-density={density}>
        <div className="pr-bar pr-top" role="status">
          Opening board… {end}
        </div>
      </div>
    );
  const pluginActions: QuickAction[] =
    panel !== 'more' && panel !== 'palette'
      ? []
      : [
          ...Object.entries(extensions ?? {}).flatMap(([id, ext]) => [
            {
              label: ext.label,
              run: () => insert([{ ...ext.create(ctx.center.x, ctx.center.y), id: uid(), component: id }]),
            },
            ...(ext.draw
              ? [
                  {
                    label: ext.draw.label,
                    run: () => {
                      startDrawing(id);
                    },
                  },
                ]
              : []),
          ]),
          ...(commands ?? [])
            .filter((c) => panel === 'palette' || !c.paletteOnly)
            .map((c) => ({
              label: c.label,
              disabled: c.enabled ? !c.enabled(ctx) : false,
              run: () => {
                runCommand(c.id);
              },
            })),
        ];
  const toggle = (id: string) => () => openPanel(id);
  const choice = (t: Tool) => () => mode(t);
  const sticky = only?.kind === 'note';
  const focused = only ?? picked[0];
  const paint = ed || focused?.kind === 'text' ? focused?.ink : focused?.fill;
  const canText =
    only &&
    (!!ed || only.kind === 'text' || sticky || !!only.text) &&
    editable(only) &&
    !['table', 'frame', 'stack', 'arrow', 'line'].includes(only.kind);
  const focusAt = (x: number, y: number) =>
    camera({ ...cam, scrollX: size.width / 2 / z - x, scrollY: size.height / 2 / z - y });
  const fitAll = () => {
    follow(undefined);
    fit();
    panelTo('');
    context(undefined);
  };
  function combine(operation: BooleanOperation) {
    try {
      const result = combineSelection(board, picked, operation);
      if (result) select([result.id]);
      else tell('Empty result. No shapes changed.');
    } catch {
      tell('Unable to combine. Use simple, unlinked shapes.');
    }
    panelTo('');
  }
  const exportOptions = { scale: pictureScale, background: usePaper ? paper : undefined };
  async function downloadPicture(png: boolean, selection = false) {
    if (exporting) return;
    exportBusy(true);
    try {
      const items = selection
        ? group()
            .map((s) => ids.get(s.id) ?? s)
            .filter(shown)
        : [...scene.filter(shown), ...wires];
      await savePicture(items, selection ? name + '-selection' : name, png, false, extensions, exportOptions);
    } catch {
      tell('Export failed. Try a smaller selection.');
    } finally {
      exportBusy(false);
    }
  }
  const copyPicture = (png: boolean) => {
    context(undefined);
    panelTo('');
    const items = picked.length ? group().map((s) => ids.get(s.id) ?? s) : [...scene, ...wires];
    savePicture(items, name, png, true, extensions, exportOptions)
      .then(() => tell(png ? 'PNG copied' : 'SVG copied'))
      .catch(() => tell('Clipboard unavailable. Choose Export to download.'));
  };
  const showGrid = () => {
    context(undefined);
    panelTo('navigation');
  };
  const activate = (t: Tool) => () => {
    if (['note', 'frame', 'path'].includes(t)) openPanel(t);
    else mode(t);
  };
  const pickShape = tools.find(
    (t) =>
      t[0] === tool &&
      [
        'rect',
        'ellipse',
        'diamond',
        'triangle',
        'polygon',
        'star',
        'chevron',
        'callout',
        'arrow',
        'line',
      ].includes(t[0]),
  );
  const Glyph = pickShape?.[2] ?? (tool === 'connect' ? MoveUpRight : Square);
  // Exactly one creation button owns the current mode, including tools inside More.
  function activeTool() {
    if (held) return 'pan';
    if (['frame', 'note', 'formats', 'shapes', 'more', 'path'].includes(panel)) return panel;
    if (['table', 'button', 'topic'].includes(tool)) return 'formats';
    if (pickShape || tool === 'connect') return 'shapes';
    if (tool === 'vector') return 'path';
    if (tool === 'stack') return 'note';
    return tool;
  }
  const currentTool = activeTool();
  const secondary =
    size.width <= 680 && ['pan', 'formats', 'frame', 'erase', 'laser', 'comment'].includes(currentTool);
  const narrow = size.width <= 576;
  const followButton = presence && (
    <Btn label="Follow a view" active={panel === 'follow' || !!following || sharing} run={toggle('follow')}>
      <Users trigger="auto" />
    </Btn>
  );
  const showUndo = size.width >= 328;
  const showRedo = size.width >= 376;
  const SecondaryIcon = held ? Hand : (tools.find(([id]) => id === tool)?.[2] ?? Plus);
  const sizeText = (delta: number) => {
    if (only) patch({ size: Math.min(300, Math.max(6, only.size + delta)) });
  };
  const cycleGrid = () => changeGrid(grid === 'plain' ? 'grid' : grid === 'grid' ? 'dots' : 'plain');
  const bendBy = (delta: number) => {
    if (!activeWire || !activePath) return;
    if (pointCount) nudgePoint(activePath.vertical ? delta : 0, activePath.vertical ? 0 : delta);
    else setBend(activeWire, Math.max(-10000, Math.min(10000, bendValue + delta)));
  };
  const wireCommands: QuickAction[] = wireSelection.length
    ? [
        ...(activeWire ? [{ label: 'Insert flow', hint: 'Alt Shift J', run: openFlow }] : []),
        ...(activeWire
          ? [{ label: 'Insert existing step', hint: 'Alt Shift E', run: () => openInsertStep(true, '') }]
          : []),
        ...(activeWire ? [{ label: 'Insert step', hint: 'Alt Shift N', run: () => openInsertStep() }] : []),
        ...(spot
          ? [{ label: 'Insert step here', hint: 'Alt Shift Enter', run: () => openInsertStep(true) }]
          : []),
        ...(['straight', 'curve', 'elbow'] as const).map((routing, i) => ({
          label: 'Connector · ' + routing,
          hint: String(i + 1),
          run: () => styleWire({ routing }),
        })),
        {
          label: 'Cycle line pattern',
          hint: 'Shift D',
          run: () =>
            styleWire({
              dash: dashChoices[
                (dashChoices.findIndex(([k]) => k === shared.dash) + 1) % dashChoices.length
              ][0],
            }),
        },
        {
          label: 'Cycle arrowheads',
          hint: 'Shift E',
          run: () =>
            styleWire({
              arrowheads: ends[(ends.findIndex(([k]) => k === presetOf(shared)) + 1) % ends.length][0],
            }),
        },
        ...tipFields.flatMap(([key, label, hint]) => [
          {
            label: 'Cycle ' + label.toLowerCase() + ' tip',
            hint,
            run: () => {
              const current = shared[key];
              styleWire({
                [key]: wireTips[(wireTips.findIndex((t) => t === current) + 1) % wireTips.length],
              });
            },
          },
          ...wireTips.map((tip) => ({
            label: label + ' tip · ' + tipLabels[tip],
            run: () => styleWire({ [key]: tip }),
          })),
        ]),
        {
          label: 'Swap tips',
          hint: 'Shift Y',
          disabled: !canSwap,
          run: () => styleWire('swapTips'),
        },
        {
          label: 'Auto route',
          hint: 'Shift Q',
          disabled: includeStraight,
          run: toggleRouting,
        },
        ...(activeWire && activePath
          ? [
              {
                label: 'Edit connector label',
                hint: 'Enter',
                run: () => {
                  const field = root.current?.querySelector<HTMLInputElement>(
                    '.pr-routing input[aria-label="Connector label"]',
                  );
                  field?.focus();
                  field?.select();
                },
              },
              {
                label: 'Reverse connector',
                hint: 'Shift R',
                run: () => changeConnection(activeWire.to!, activeWire.from!, activeWire.id),
              },
              {
                label: 'Release fixed endpoints',
                hint: 'Shift U',
                disabled: !activeWire.fromPort && !activeWire.toPort,
                run: () =>
                  changeConnection(activeWire.from!, activeWire.to!, activeWire.id, {
                    fromPort: null,
                    toPort: null,
                  }),
              },
              ...(['fromPort', 'toPort'] as const).flatMap((end) =>
                [...connectionSides, null].map((side) => ({
                  label: (end === 'fromPort' ? 'Start side' : 'End side') + ' · ' + (side ?? 'auto'),
                  run: () => bindSide(end, side),
                })),
              ),
              { label: 'Decrease bend', hint: '[', run: () => bendBy(-10) },
              { label: 'Increase bend', hint: ']', run: () => bendBy(10) },
              { label: 'Reset connector path', hint: 'Shift 0', run: resetRoute },
              { label: 'Add waypoint', hint: 'Shift W', disabled: pointCount >= 32, run: () => addPoint() },
              { label: 'Remove waypoint', hint: 'Shift X', disabled: !pointCount, run: () => removePoint() },
              {
                label: 'Next waypoint',
                hint: 'W',
                disabled: pointCount < 2,
                run: () => setPointIndex((selectedPoint + 1) % pointCount),
              },
              ...([-1, 1] as const).map((n) => ({
                label: n < 0 ? 'Move label toward start' : 'Move label toward end',
                hint: n < 0 ? 'Shift ,' : 'Shift .',
                disabled: !activeWire.text,
                run: () =>
                  saveRoute(activeWire, {
                    labelPercent: Math.max(5, Math.min(95, (activeWire.labelPercent ?? 50) + n * 5)),
                  }),
              })),
              {
                label: 'Center connector label',
                disabled: activeWire.labelPercent === undefined,
                run: () => saveRoute(activeWire, { labelPercent: undefined }),
              },
            ]
          : []),
        ...[1, 2, 3, 4, 6, 8].map((weight) => ({
          label: 'Line weight · ' + weight + ' px',
          run: () => styleWire({ weight }),
        })),
        ...(activeWire
          ? matchChoices.map(([key, label]) => ({
              label: 'Select same ' + label.toLowerCase(),
              hint: key === 'appearance' ? 'Shift J' : undefined,
              run: () => selectMatchingWires(key),
            }))
          : []),
        ...wireColors.map((stroke) => ({
          label: 'Line color · ' + stroke,
          swatch: stroke,
          run: () => styleWire({ stroke }),
        })),
        ...dashChoices.map(([dash, label]) => ({
          label: 'Line style · ' + label,
          run: () => styleWire({ dash }),
        })),
        ...ends.map(([arrowheads, label]) => ({
          label: 'Arrowheads · ' + label,
          run: () => styleWire({ arrowheads }),
        })),
      ]
    : [];
  const saveNative = () =>
    download(new Blob([JSON.stringify(board.graph())], { type: 'application/json' }), name + '.foldot');
  const endpoints =
    activeWire && wireDrag && wireDrag.side !== 'new'
      ? (dragPreview(wireDrag, activeWire) ?? activePath)
      : activePath;
  const alignTools = aligning && (
    <AlignmentTools
      units={aligning.units}
      parent={aligning.parent}
      reference={anchor}
      choose={markAnchor}
      run={applyAlignment}
      close={closeAlignment}
    />
  );
  const name = doc.title.replace(/[^a-zA-Z0-9\u4e00-\u9fff -]/g, '').slice(0, 90) || 'Foldot';
  return (
    <div
      className="pr-root"
      data-sidebar={side || undefined}
      data-single-pane={side && singlePane ? '' : undefined}
      data-density={density}
      data-rulers={visibleRulers || undefined}
      data-foldot-theme={theme}
      data-underlay={stageTone}
      data-focus-mode={!interfaceVisible || undefined}
      data-writing={
        writing && size.width <= 800 && size.height <= 680
          ? size.width > 680 || size.height <= 480
            ? 'short'
            : 'compact'
          : undefined
      }
      data-quick-dock={dockPicker && size.width <= 680 && size.height < 760 ? '' : undefined}
      tabIndex={0}
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && (e.target as HTMLElement).tagName === 'BUTTON' && panel)
          e.currentTarget.focus();
      }}
      onCut={(e) => {
        if (
          (e.target as HTMLElement).matches('input,textarea,[contenteditable=true]') ||
          locked ||
          !picked.length
        )
          return;
        const items = fragment();
        e.clipboardData.setData('text/plain', items.shapes.map((s) => s.text).join('\n'));
        e.clipboardData.setData('application/x-foldot', JSON.stringify(items));
        cached.current = items;
        e.preventDefault();
        remove();
      }}
      onCopy={(e) => {
        if (!picked.length || (e.target as Element).matches('textarea,input')) return;
        const copied = fragment();
        cached.current = copied;
        e.clipboardData.setData('text/plain', copied.shapes.map((s) => s.text).join('\n'));
        e.clipboardData.setData('application/x-foldot', JSON.stringify(copied));
        e.preventDefault();
      }}
      onPaste={(e) => {
        if ((e.target as Element).matches('textarea,input') || play) return;
        const clip = e.clipboardData.getData('application/x-foldot');
        if (clip) {
          e.preventDefault();
          try {
            const items =
              clip === JSON.stringify(cached.current) ? cached.current : validate(JSON.parse(clip));
            pasteItems(items);
          } catch {
            tell('Invalid clipboard contents');
          }
          return;
        }
        if (e.clipboardData.files.length) {
          e.preventDefault();
          void addImages([...e.clipboardData.files]);
          return;
        }
        const text = e.clipboardData.getData('text/plain');
        if (/^\s*<svg[\s>]/i.test(text)) {
          e.preventDefault();
          addSVG(text);
          return;
        }
        if (!text || text.length > 100000) return;
        e.preventDefault();
        const x = size.width / 2 / z - cam.scrollX,
          y = size.height / 2 / z - cam.scrollY;
        if (text.includes('\t')) {
          const table = pasteBoardTableRange(
            normalizeBoardTable({}),
            { row: 0, endRow: 0, column: 0, endColumn: 0 },
            text,
          );
          insert([
            shape('table', x - 180, y - 90, {
              table,
              width: table.columns.length * 155,
              height: table.rowCount * 38,
            }),
          ]);
          return;
        }
        if (cached.current.shapes.length && text === cached.current.shapes.map((s) => s.text).join('\n')) {
          pasteItems(cached.current);
          return;
        }
        const lines = noteLines(text);
        if (lines.length) {
          const columns = Math.ceil(Math.sqrt(lines.length));
          const rows = Math.ceil(lines.length / columns);
          const notes = lines.map((line, i) => {
            const note = shape('note', x, y, { text: line });
            note.x += ((i % columns) - (columns - 1) / 2) * (note.width + 16) - note.width / 2;
            note.y += (Math.floor(i / columns) - (rows - 1) / 2) * (note.height + 16) - note.height / 2;
            return note;
          });
          insert(notes);
        } else insert([shape('text', x - 130, y - 40, { text, width: 260, height: 100 })]);
      }}
    >
      <div className="pr-canvas-pane" ref={canvasPane} inert={!!side && singlePane}>
      <div
        className={
          'pr-stage pr-tool-' + (held ? 'pan' : drawing ? 'draw' : tool) + (movingView ? ' pr-panning' : '')
        }
        data-workspace={all.paper ? undefined : stageTone}
        style={{
          backgroundColor: all.paper ?? 'var(--fd-ui-stage)',
          ...gridStyle(
            grid,
            z,
            cam.scrollX,
            cam.scrollY,
            snap === 'grid' ? 20 * z : paperGridSize(20, z),
            !all.paper,
          ),
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          const files = [...e.dataTransfer.files];
          const custom = files.some((file) => importerFor(file.name, importers));
          const documentFile = files.some(
            (file) =>
              /\.foldot$/i.test(file.name) ||
              (!file.type && !/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(file.name)),
          );
          if (custom || documentFile) {
            if (files.length !== 1) {
              tell(custom ? 'Drop one document at a time.' : 'Drop one .foldot file at a time.');
              return;
            }
            void insertFile(files[0], world(pt(e)));
            return;
          }
          void addImages(files, world(pt(e)));
        }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={begin}
        onPointerMove={movePointer}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onPointerLeave={() => {
          hoverPort(undefined);
          showEdge(undefined);
          hoverId.current = undefined;
          measure(undefined);
          point(undefined);
          presence?.move(null);
        }}
        onDoubleClick={(e) => {
          if ((e.target as Element).closest('[data-foldot-control]')) return;
          if (e.button !== 0 || port || !['select', 'pan'].includes(tool)) return;
          if (
            (e.target as HTMLElement).dataset.port ||
            sorting ||
            (e.target as HTMLElement).dataset.reorder !== undefined ||
            (e.target as HTMLElement).dataset.spacing !== undefined
          )
            return;
          const { wire, wireLabel, bend, waypoint, addPoint } = (e.target as HTMLElement).dataset;
          if (waypoint !== undefined) {
            removePoint(Number(waypoint));
            return;
          }
          if (addPoint !== undefined) return;
          if (bend) {
            if (
              activeWire?.id === bend &&
              !automatic &&
              !activeWire.locked &&
              activeWire.routing !== 'straight'
            )
              setBend(activeWire);
            return;
          }
          if (wire || wireLabel) {
            const field = root.current?.querySelector<HTMLInputElement>(
              '.pr-routing input[aria-label="Connector label"]',
            );
            field?.focus({ preventScroll: true });
            field?.select();
            return;
          }
          const id = (e.target as HTMLElement).closest<HTMLElement>('[data-shape]')?.dataset.shape;
          const item = id ? ids.get(id) : cardAt(world(pt(e)));
          if (item && item.kind === 'path' && !item.locked && !lockedBy(item)) {
            setTool('select');
            select([item.id]);
            editPath(item.id);
            return;
          }
          if (item && item.kind === 'image' && item.source && !item.locked && !lockedBy(item)) {
            crop(item);
            return;
          }
          if (item && item.table && !item.locked && !lockedBy(item)) {
            const t = item.table,
              p = world(pt(e)),
              x = p.x - item.x - item.width / 2,
              y = p.y - item.y - item.height / 2;
            const cos = Math.cos(item.angle),
              sin = Math.sin(item.angle);
            const column = Math.min(
              t.columns.length - 1,
              Math.max(0, Math.floor(((x * cos + y * sin) / item.width + 0.5) * t.columns.length)),
            );
            const header = tableHeaderRows(t);
            const row = Math.min(
              t.rowCount - 1,
              Math.max(0, Math.floor(((y * cos - x * sin) / item.height + 0.5) * (t.rowCount + header))) -
                header,
            );
            if (row < 0) {
              select([item.id]);
              focusTable(item.id);
              return;
            }
            select([]);
            setTool('select');
            focusCell({ id: item.id, row, column });
            return;
          }
          if (item && editable(item) && !item.locked && !lockedBy(item)) {
            setTool('select');
            select([]);
            seed(undefined);
            setEd(item.id);
          } else if (!item) {
            const a = world(pt(e));
            const t = shape('text', a.x - 110, a.y - 21);
            insert([place(t)]);
            setEd(t.id);
          }
        }}
      >
        <div
          className="pr-world"
          style={{ transform: 'scale(' + z + ') translate(' + cam.scrollX + 'px,' + cam.scrollY + 'px)' }}
        >
          {batch && (
            <DenseCards
              items={colorPreview ? batch.map((s) => colorPreview.get(s.id) ?? s) : batch}
              zoom={z}
            />
          )}
          {painted
            .filter((s) => shown(s) && (visible(s) || s.id === ed || s.id === cell?.id))
            .map((s) =>
              !selection.has(s.id) && s.id !== ed && s.id !== cell?.id && s.id !== only?.id ? (
                passiveItem(s)
              ) : (
                <div
                  key={s.id}
                  data-shape={s.id}
                  data-kind={s.kind}
                  data-locked={s.locked || undefined}
                  className={'pr-item pr-' + s.kind + (selection.has(s.id) ? ' pr-picked' : '')}
                  data-underlay={selection.has(s.id) ? selectionTone : undefined}
                  style={{
                    ...box(s),
                  }}
                >
                  {selection.has(s.id) && <SelectionRing zoom={z} />}
                  {keyMembers?.has(s.id) && <SelectionRing zoom={z} reference />}
                  {cell?.id === s.id &&
                    s.table &&
                    cell.row < s.table.rowCount &&
                    s.table.columns[cell.column] && (
                      <CellEditor
                        key={cell.id + ':' + cell.row + ':' + cell.column}
                        cell={cell}
                        table={s.table}
                        board={board}
                        notify={tell}
                        focus={(next) => {
                          focusCell(next);
                          if (!next) root.current?.focus({ preventScroll: true });
                        }}
                      />
                    )}
                  {ed === s.id && (isPolygon(s.kind) || s.kind === 'compound') && (
                    <Visual s={s} hideLabel />
                  )}
                  {ed === s.id ? (
                    <textarea
                      ref={inputText}
                      {...labelEditorProps(s, selectionTone, cam, stepArea)}
                      onSelect={(e) =>
                        setRange([e.currentTarget.selectionStart, e.currentTarget.selectionEnd])
                      }
                      aria-label="Edit content"
                      autoFocus
                      defaultValue={
                        s.table
                          ? copyBoardTableRange(s.table, {
                              row: 0,
                              column: 0,
                              endRow: s.table.rowCount - 1,
                              endColumn: s.table.columns.length - 1,
                            })
                          : (textSeed ?? s.text)
                      }
                      onPointerDown={(e) => e.stopPropagation()}
                      onCompositionStart={(e) => {
                        e.currentTarget.dataset.composing = 'true';
                      }}
                      onCompositionEnd={(e) => {
                        delete e.currentTarget.dataset.composing;
                      }}
                      onFocus={(e) => {
                        delete e.currentTarget.dataset.saved;
                        originalText.current = s.text;
                        textSeed === undefined
                          ? e.target.select()
                          : e.target.setSelectionRange(e.target.value.length, e.target.value.length);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (
                          flowStep?.id === s.id &&
                          e.altKey &&
                          e.shiftKey &&
                          !e.metaKey &&
                          !e.ctrlKey &&
                          e.code === 'KeyP'
                        ) {
                          e.preventDefault();
                          e.stopPropagation();
                          // Firefox can deliver the shortcut before compositionend
                          // without isComposing. Consume it without inserting a “p”.
                          if (!e.repeat && !e.currentTarget.dataset.composing) previewFlow();
                          return;
                        }
                        if (e.currentTarget.dataset.composing) return;
                        if ((e.metaKey || e.ctrlKey) && !s.table) {
                          const key = ({ b: 'bold', i: 'italic', u: 'underline' } as Record<string, Format>)[
                            e.key.toLowerCase()
                          ];
                          if (key) {
                            e.preventDefault();
                            formatSelection(key);
                            return;
                          }
                        }
                        if (e.key === 'Escape') {
                          e.currentTarget.dataset.cancel = 'yes';
                          setEd(undefined);
                          seed(undefined);
                          select([]);
                          if (s.kind === 'text' && !s.text) board.edit([], [s.id]);
                          root.current?.focus();
                        }
                        if (e.key === 'Enter' && !s.table) {
                          if ((e.metaKey || e.ctrlKey) && e.altKey && !e.shiftKey) {
                            if (!sibling) return;
                            e.preventDefault();
                            if (!e.repeat) continueLabel('sibling');
                            return;
                          }
                          const next = (e.metaKey || e.ctrlKey) && !e.altKey && canRepeat(s);
                          if (e.shiftKey && !next) return;
                          e.preventDefault();
                          if (next) {
                            if (!e.repeat) continueLabel(e.shiftKey ? 'choose' : 'same');
                            return;
                          }
                          select([s.id]);
                          root.current?.focus({ preventScroll: true });
                        }
                      }}
                      onBlur={(e) => {
                        setEd(undefined);
                        seed(undefined);
                        if (e.target.dataset.cancel) return;
                        const value = s.table
                          ? e.target.value
                          : mergeDraft(originalText.current, e.target.value, s.text);
                        if (value === undefined || !!lockedBy(s)) {
                          if (e.target.value !== originalText.current) recover(e.target.value);
                          return;
                        }
                        if (s.table)
                          set(s, {
                            table: pasteBoardTableRange(
                              { ...s.table, cells: {} },
                              { row: 0, column: 0, endRow: 0, endColumn: 0 },
                              value,
                            ),
                          });
                        else if (value !== s.text)
                          set(s, {
                            text: value,
                            ...(s.kind === 'text'
                              ? {
                                  height: Math.max(
                                    s.height,
                                    value.split('\n').length * s.size * (s.lineHeight ?? 1.25),
                                  ),
                                }
                              : {}),
                          });
                        if (s.kind === 'text' && !value && !s.text) board.edit([], [s.id]);
                        e.currentTarget.dataset.saved = 'true';
                        // Continue only after a successful draft merge. A conflict stays with the original note.
                        if (e.target.dataset.repeat === 'sibling') addSibling();
                        else if (e.target.dataset.repeat === 'choose') chooseNext(s);
                        else if (e.target.dataset.repeat === 'same') repeatStep(s);
                      }}
                    />
                  ) : (
                    <Visual
                      s={s}
                      components={components}
                      editorBoard={
                        s.kind === 'embed' &&
                        only?.id === s.id &&
                        !locked &&
                        !play &&
                        !port &&
                        (tool === 'select' || tool === 'pan')
                          ? board
                          : undefined
                      }
                    />
                  )}
                  {only?.id === s.id && !ed && !locked && !step?.autoPlace && !step?.side && (
                    <>
                      {s.kind === 'line' || s.kind === 'arrow' || (s.kind === 'path' && pathId === s.id)
                        ? vertices(s).map(([x, y], index, all) => {
                            const end = all[index + 1] ?? (s.closed ? all[0] : undefined);
                            const pos = (a: number, b: number) => ({ left: a, top: b, scale: 1 / z });
                            const stride = Math.max(1, Math.ceil(all.length / 500));
                            if (index % stride && end) return null;
                            return (
                              <Fragment key={index}>
                                {all[index].length === 6 &&
                                  controls(all[index]).map(([cx, cy], side) =>
                                    Math.hypot(cx - x, cy - y) * z < 6 ? null : (
                                      <Fragment key={side}>
                                        <i
                                          className="pr-handle-line"
                                          style={{
                                            left: x,
                                            top: y,
                                            width: Math.hypot(cx - x, cy - y),
                                            height: 1 / z,
                                            transform: 'rotate(' + Math.atan2(cy - y, cx - x) + 'rad)',
                                          }}
                                        />
                                        <i
                                          data-vertex={index}
                                          data-control={side}
                                          title="Adjust curve · Shift to mirror"
                                          style={pos(cx, cy)}
                                        />
                                      </Fragment>
                                    ),
                                  )}

                                {s.kind === 'path' &&
                                  end &&
                                  all.length < 50000 &&
                                  Math.hypot(end[0] - x, end[1] - y) * z > 34 && (
                                    <i
                                      data-vertex={index}
                                      data-split=""
                                      title="Insert point"
                                      style={pos(...(segmentMidpoint(all[index], end) as [number, number]))}
                                    />
                                  )}
                                <i
                                  data-vertex={index}
                                  title={
                                    s.kind === 'path'
                                      ? 'Drag point · Ctrl/⌘-click to smooth or sharpen · Alt-click to remove'
                                      : index
                                        ? 'End point'
                                        : 'Start point'
                                  }
                                  style={pos(x, y)}
                                />
                              </Fragment>
                            );
                          })
                        : directions.map((dir) => (
                            <i
                              key={dir}
                              data-resize={dir}
                              title={'Resize ' + gripLabels[dir]}
                              style={{
                                scale: 1 / z,
                                left: dir.endsWith('w') ? -4 / z : 'auto',
                                right: dir.endsWith('e') ? -4 / z : 'auto',
                                top: dir.startsWith('n') ? -4 / z : 'auto',
                                bottom: dir.startsWith('s') ? -4 / z : 'auto',
                              }}
                            />
                          ))}
                      {!['arrow', 'line', 'image'].includes(s.kind) &&
                        pathId !== s.id &&
                        (['n', 'e', 's', 'w'] as const).map((dir) => {
                          const horizontal = dir === 'e' || dir === 'w';
                          if ((horizontal ? s.height : s.width) * z < (touchTargets ? 88 : 50)) return null;
                          return (
                            <i
                              key={dir}
                              data-resize={dir}
                              data-side=""
                              title={'Resize ' + gripLabels[dir]}
                              style={{
                                scale: 1 / z,
                                cursor: horizontal ? 'ew-resize' : 'ns-resize',
                                left: horizontal ? (dir === 'e' ? s.width + 4 / z : -4 / z) : s.width / 2,
                                top: horizontal ? s.height / 2 : dir === 's' ? s.height + 4 / z : -4 / z,
                              }}
                            />
                          );
                        })}
                      {s.kind !== 'frame' && (
                        <i
                          data-turn=""
                          title="Rotate selection"
                          style={{ scale: 1 / z, top: (touchTargets ? -48 : -28) / z }}
                        />
                      )}
                    </>
                  )}
                  {only?.id === s.id && locked && (
                    <span className="pr-locked">
                      <Lock trigger="auto" />
                    </span>
                  )}
                </div>
              ),
            )}
          {linkPreview && (
            <div
              aria-hidden="true"
              data-link-target={linkPreview.card.id}
              className="pr-link-target"
              data-underlay={selectionSurface(linkPreview.card, scene, stageTone, z, shown)}
              style={placement(linkPreview.card)}
            >
              <SelectionRing zoom={z} />
            </div>
          )}
          {quickPreview && (
            <div
              aria-hidden="true"
              className={'pr-item pr-quick-preview pr-' + quickPreview.card.kind}
              data-underlay={layoutDraft && selectionSurface(quickPreview.card, layoutDraft.scene, stageTone, z, shown)}
              style={{ ...box(quickPreview.card), outlineOffset: (layoutDraft ? 4 : 3) / z, outlineWidth: 1.5 / z }}
            >
              <Visual s={quickPreview.card} />
            </div>
          )}
          {pointer &&
            !drag.current &&
            ['note', 'frame', 'stack'].includes(tool) &&
            (() => {
              const dims =
                tool === 'frame'
                  ? preset
                    ? framePresets[preset]
                    : [308, 464]
                  : tool === 'stack'
                    ? [240, 320]
                    : [192, 192];
              const pos = paperOrigin(
                pointer.x,
                pointer.y,
                { width: dims[0], height: dims[1] },
                { gridSize: 20, gridModeEnabled: snap === 'grid' },
              );
              return (
                <div
                  className="pr-ghost"
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: dims[0],
                    height: dims[1],
                    background: tool === 'frame' ? 'white' : colorNote,
                  }}
                />
              );
            })()}
          <svg className="pr-wires" width="1" height="1" strokeLinecap="round" strokeLinejoin="round">
            <defs>
              <ArrowMarker id={arrow} />
              <ArrowMarker id={arrow + '-selected'} color={selectedLinkColor} />
            </defs>
            {port && pointer && ids.has(port) && (
              <path
                d={
                  tool === 'connect' && ids.get(port)?.kind !== 'button'
                    ? dragPreview({ side: 'new', source: { id: port }, point: pointer, hit: nearEdge })?.d
                    : connector(
                        ids.get(port)!,
                        { ...ids.get(port)!, x: pointer.x, y: pointer.y, width: 0, height: 0, kind: 'rect' },
                        ids,
                      )
                }
                fill="none"
                stroke={linkColor}
                strokeDasharray="5 4"
                strokeWidth={2 / z}
              />
            )}
            {tool === 'vector' && nodes.length > 0 && (
              <g>
                <path
                  d={pathData({ points: pointer ? [...nodes, [pointer.x, pointer.y]] : nodes })}
                  stroke={pen.fill}
                  strokeWidth={pen.weight}
                  fill="none"
                />
                {nodes.map(([x, y], i) => (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r={(i ? 4 : 6) / z}
                    stroke="#206be3"
                    strokeWidth={2 / z}
                    fill="white"
                  />
                ))}
              </g>
            )}
            {laser.length > 0 && (
              <polyline
                points={laser.map((p) => p.x + ',' + p.y).join(' ')}
                stroke="#f43f5e"
                strokeWidth={4 / z}
                strokeLinecap="round"
                fill="none"
              />
            )}
            {guides.x != null && (
              <line
                x1={guides.x}
                x2={guides.x}
                y1={-cam.scrollY}
                y2={size.height / z - cam.scrollY}
                stroke="#df4695"
                strokeWidth={1 / z}
              />
            )}
            {guides.y != null && (
              <line
                y1={guides.y}
                y2={guides.y}
                x1={-cam.scrollX}
                x2={size.width / z - cam.scrollX}
                stroke="#df4695"
                strokeWidth={1 / z}
              />
            )}
            {(layoutDraft?.topics ?? topics).map((s) =>
              s.branchOf && shown(s) && ids.has(s.branchOf) ? (
                <path
                  key={s.id}
                  data-branch={s.id}
                  fill="none"
                  stroke="#54988e"
                  strokeWidth={2}
                  d={connector((layoutDraft?.projected ?? ids).get(s.branchOf)!, s, layoutDraft?.projected ?? ids)}
                />
              ) : null,
            )}
            {(layoutDraft?.paths ?? paths).map((path) => {
              const { source, alternate, d } = path;
              return (
                <path
                  key={source + ':' + alternate}
                  data-otherwise={alternate ? source : undefined}
                  fill="none"
                  stroke={linkColor}
                  strokeDasharray={alternate ? '7 5' : undefined}
                  strokeDashoffset={alternate ? 3.5 : undefined}
                  pathLength={alternate ? dashLength(path) : undefined}
                  strokeWidth={Math.min(3, 2 / z)}
                  d={d}
                  markerEnd={'url(#' + arrow + ')'}
                />
              );
            })}
            {wires.map((w) => {
              let route = (linkPreview?.previewRoutes ?? layoutDraft?.previewRoutes ?? routes).get(w.id);
              if (!route) return null;
              const active = !addingWires && activeWire?.id === w.id;
              const multiPicked = (addingWires || wireSelection.length > 1) && wireSet.has(w.id) && !w.locked;
              if (active && wireDrag && wireDrag.side !== 'new') {
                route = endpoints ?? route;
              } else if (active && bending !== undefined)
                route = routeWire(route, 'curve', bending, undefined, w.labelPercent);
              else if (
                active &&
                wirePreview?.id === w.id &&
                wirePreview.labelPercent !== undefined &&
                autoRouting(w)
              )
                route = traceWire(
                  route,
                  w.routing,
                  route.bend,
                  undefined,
                  wirePreview.labelPercent,
                  false,
                  route.detour,
                );
              else if (active && wirePreview?.id === w.id)
                route = routeWire(
                  route,
                  w.routing,
                  route.bend,
                  wirePreview.waypoints ?? w.waypoints,
                  wirePreview.labelPercent ?? w.labelPercent,
                );
              const thickness = wireWidth(w, route.length, z, active);
              const { d: path, mx, my, vertical } = route;
              const grip = route.grips[0];
              const lift =
                w.text &&
                Math.abs(mx - grip.x) < w.text.length * 4.5 + 12 / z &&
                Math.abs(my - grip.y) < 10 + 12 / z
                  ? 9 + 14 / z
                  : 0;
              const selectable = !port && !drawing && ['pan', 'select'].includes(tool);
              return (
                <g key={w.id}>
                  {route.detour === null && (
                    <title>Connector route blocked. Move a shape or add a waypoint.</title>
                  )}
                  {(moveLine === w.id ||
                    highlightedFlow === w.id ||
                    returns.has(w.id) ||
                    (stepDrop && (w.id === stepDrop.id || w.id === stepDrop.plan.outgoing.id))) && (
                    <path
                      data-step-drop={w.id}
                      d={path}
                      fill="none"
                      stroke="var(--fd-ui-active)"
                      strokeWidth={thickness + 10 / z}
                      strokeOpacity={0.28}
                      pointerEvents="none"
                    />
                  )}
                  {multiPicked && (
                    <path
                      data-wire-selected={w.id}
                      d={path}
                      fill="none"
                      stroke={selectedLinkColor}
                      strokeOpacity={0.19}
                      strokeWidth={thickness + 9 / z}
                      pointerEvents="none"
                    />
                  )}
                  <DiagramLine
                    wire={w}
                    path={route}
                    zoom={z}
                    selected={active}
                    marker={arrow + (active ? '-selected' : '')}
                  />
                  <path
                    data-wire={w.id}
                    data-route={
                      autoRouting(w)
                        ? route.detour === null
                          ? 'blocked'
                          : route.detour
                            ? 'detour'
                            : 'clear'
                        : undefined
                    }
                    d={path}
                    stroke="transparent"
                    strokeWidth={Math.max(14 / z, thickness)}
                    strokeLinecap="butt"
                    fill="none"
                    role={route.detour === null ? 'img' : undefined}
                    aria-label={
                      route.detour === null
                        ? 'Connector route blocked. Move a shape or add a waypoint.'
                        : undefined
                    }
                    style={{
                      pointerEvents: selectable ? 'stroke' : 'none',
                      cursor: 'pointer',
                    }}
                  />
                  {w.text && (
                    <text
                      data-wire-label={w.id}
                      style={{
                        pointerEvents: selectable ? 'all' : 'none',
                        cursor: w.locked ? 'pointer' : 'grab',
                      }}
                      x={mx}
                      y={my}
                      dominantBaseline="middle"
                      textAnchor="middle"
                      color="#302858"
                      fill="currentColor"
                      fontSize="14"
                      stroke="white"
                      strokeWidth="6"
                      paintOrder="stroke"
                    >
                      {w.text}
                    </text>
                  )}
                  {active && !w.locked && !wireDrag && !!route.points.length && (
                    <WaypointHandles path={route} zoom={z} index={selectedPoint} text={w.text} />
                  )}
                  {active && !w.locked && !route.points.length && w.routing !== 'elbow' && !wireDrag && (
                    <g transform={`translate(${grip.x} ${grip.y - lift}) scale(${1 / z})`}>
                      <circle r={5} fill={selectedLinkColor} stroke="white" strokeWidth={2} />
                      <circle
                        data-bend={w.id}
                        r={12}
                        fill="transparent"
                        style={{ pointerEvents: 'all', cursor: vertical ? 'ew-resize' : 'ns-resize' }}
                      >
                        <title>Drag to bend connector</title>
                      </circle>
                    </g>
                  )}
                </g>
              );
            })}
            {/* Keep both handles above every hit path, even where wires converge. */}
            {activeWire &&
              !addingWires &&
              endpoints &&
              !activeWire.locked &&
              (['start', 'end'] as const).map((side) => (
                <circle
                  key={side}
                  data-anchor={side}
                  cx={side === 'start' ? endpoints.x : endpoints.tx}
                  cy={side === 'start' ? endpoints.y : endpoints.ty}
                  r={(side === 'start' ? 5 : 12) / z}
                  fill={side === 'start' ? 'white' : 'transparent'}
                  stroke={selectedLinkColor}
                  strokeOpacity={side === 'start' ? 1 : 0.6}
                  strokeWidth={(side === 'start' ? 2 : 1.5) / z}
                  style={{ pointerEvents: 'all', cursor: 'crosshair' }}
                >
                  <title>{side === 'start' ? 'Change source' : 'Change destination'}</title>
                </circle>
              ))}
            {branch && showBranch && (
              <g
                transform={`translate(${branchPoint.x} ${branchPoint.y}) scale(${1 / z})`}
                className="pr-add-branch"
                data-underlay={selectionSurface(branch.origin, scene, stageTone, z, shown)}
              >
                <circle r="10" stroke="var(--fd-ui-halo)" fill="var(--fd-ui-selection)" strokeWidth="2" />
                <path d="M-4 0H4M0 -4V4" stroke="var(--fd-ui-halo)" strokeWidth="2" />
                <circle
                  data-add-branch={branch.side}
                  r={touchTargets ? 22 : 12}
                  fill="transparent"
                  style={{ pointerEvents: 'all', cursor: 'pointer' }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    e.preventDefault();
                    if (!finishLabel()) return;
                    if (sibling && sibling.origin.id === branch.origin.id && branch.origin.kind !== 'note') {
                      addSibling();
                    } else {
                      select([branch.origin.id]);
                      quickSide(branch.origin, branch.side);
                    }
                  }}
                >
                  <title>Add another branch</title>
                </circle>
              </g>
            )}
            {handleSource && !step?.autoPlace && !step?.side && (
              <ConnectionHandles
                shape={handleSource}
                editing={!!ed}
                touch={touchTargets}
                coversObject={(x, y) =>
                  touchCenters.some((center) => Math.hypot(center.x - x, center.y - y) * z < 36)
                }
                viewport={{
                  x: (ed ? stepArea.left / z : 0) - cam.scrollX,
                  y: (ed ? stepArea.top / z : 0) - cam.scrollY,
                  width: (ed ? stepArea.right - stepArea.left : size.width) / z,
                  height: (ed ? stepArea.bottom - stepArea.top : size.height) / z,
                }}
                quick={quickOrigin && !menu ? quickHover : undefined}
                underlay={selectionTone}
                zoom={z}
                source={!(touchTargets && armed)}
                highlight={armed?.port ?? wireDrag?.source?.port}
              />
            )}
            {tool === 'connect' && starting?.port && startShape && !handleSource && (
              <ConnectionHandles
                shape={startShape}
                underlay={selectionSurface(startShape, scene, stageTone, z, shown)}
                zoom={z}
                highlight={starting.port}
              />
            )}
            {previewPath && previewStep.edge && (
              <DiagramLine
                wire={previewStep.edge}
                path={previewPath}
                zoom={z}
                marker={arrow}
                preview={step && !step.side ? 'drop' : 'quick'}
              />
            )}
            {caption && previewPath && (
              <text
                data-quick-label=""
                x={previewPath.mx}
                y={previewPath.my}
                dominantBaseline="middle"
                textAnchor="middle"
                fontSize={Math.max(14, 12 / z)}
                fill="var(--fd-ui-ink)"
                stroke="var(--fd-ui-surface)"
                strokeWidth={Math.max(6, 4 / z)}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {caption}
              </text>
            )}
            {dragPath && wireDrag && (
              wireDrag.hit && wireDrag.source ? (
                <DiagramLine
                  wire={styleFrom(wireDrag.source.id)}
                  path={dragPath}
                  zoom={z}
                  marker={arrow}
                  preview="drag"
                />
              ) : (
                <path
                  data-connection-preview=""
                  d={dragPath.d}
                  fill="none"
                  stroke={selectedLinkColor}
                  strokeDasharray={`${5 / z} ${4 / z}`}
                  strokeWidth={2 / z}
                  markerEnd={'url(#' + arrow + '-selected)'}
                />
              )
            )}
            {highlight && (
              <ConnectionHandles
                shape={highlight}
                underlay={selectionSurface(highlight, scene, stageTone, z, shown)}
                zoom={z}
                highlight={hint?.port}
              />
            )}
            {only?.to &&
              !locked &&
              ['select', 'pan'].includes(tool) &&
              !port &&
              paths
                .filter((p) => p.source === only.id)
                .flatMap(({ alternate, x, y, tx, ty }) =>
                  (alternate ? ['otherwise'] : ['start', 'end']).map((side) => (
                    <circle
                      key={side}
                      data-anchor={side}
                      cx={side === 'start' ? x : tx}
                      cy={side === 'start' ? y : ty}
                      r={(side === 'start' ? 5 : 10) / z}
                      fill={side === 'start' ? 'white' : 'transparent'}
                      strokeOpacity={side === 'start' ? 1 : 0.6}
                      stroke={linkColor}
                      strokeDasharray={alternate ? `${4 / z} ${2 / z}` : undefined}
                      strokeWidth={2 / z}
                      style={{ pointerEvents: 'all', cursor: 'crosshair' }}
                    >
                      <title>
                        {alternate
                          ? 'Change alternative destination'
                          : side === 'start'
                            ? 'Change source'
                            : 'Change destination'}
                      </title>
                    </circle>
                  )),
                )}
          </svg>
          {picked.length > 1 && (
            <div
              className="pr-outline"
              style={{
                left: limits.x,
                top: limits.y,
                width: limits.width,
                height: limits.height,
              }}
              data-underlay={selectionTone}
            >
              <SelectionRing zoom={z} />
              {canTransform && !marquee && !aligning && (
                <>
                  {directions.map((dir) => (
                    <i
                      key={dir}
                      data-multi={dir}
                      data-resize={dir}
                      title="Scale selection"
                      style={{
                        scale: 1 / z,
                        left: dir.endsWith('w') ? -4 / z : 'auto',
                        right: dir.endsWith('e') ? -4 / z : 'auto',
                        top: dir.startsWith('n') ? -4 / z : 'auto',
                        bottom: dir.startsWith('s') ? -4 / z : 'auto',
                      }}
                    />
                  ))}
                  <i
                    data-multi="turn"
                    data-turn=""
                    title="Rotate selection"
                    style={{ scale: 1 / z, top: (touchTargets ? -48 : -28) / z }}
                  />
                </>
              )}
            </div>
          )}
          {reference &&
            picked.length > 0 &&
            !ed &&
            !play &&
            (tool === 'select' || tool === 'pan') &&
            shown(reference) && (
              <Distances selection={limits} target={canvasOverviewBounds([reference])} zoom={z} />
            )}
          {guides.gaps && <GapLines gaps={guides.gaps} zoom={z} />}
          {dimensions && picked.length > 0 && (
            <div
              className="pr-dims"
              style={{
                left: limits.x + limits.width / 2,
                top: limits.y + limits.height + 14 / z,
                transform: 'translateX(-50%) scale(' + 1 / z + ')',
              }}
            >
              {Math.round(limits.width)} × {Math.round(limits.height)}
            </div>
          )}
          {only?.kind === 'frame' &&
            !only.parent &&
            !play &&
            (only.viewportWidth || only.viewportHeight) &&
            pickedScene[0] && (
              <div
                aria-hidden="true"
                className="pr-viewport-outline"
                style={{
                  left: pickedScene[0].x,
                  top: pickedScene[0].y,
                  width: Math.min(pickedScene[0].width, only.viewportWidth ?? Infinity),
                  height: Math.min(pickedScene[0].height, only.viewportHeight ?? Infinity),
                  borderWidth: 2 / z,
                }}
              />
            )}
          {gridOverlay &&
            (layoutDraft?.frames ?? owners).map((s) =>
              s.layoutGrids?.some((g) => !g.hidden && g.opacity !== 0) && visible(s) ? (
                <FrameOverlay key={s.id} frame={s} zoom={z} />
              ) : null,
            )}
          {canReorder &&
            tool === 'select' &&
            !held &&
            !movingView &&
            !menu &&
            (!panel || sorting) &&
            (!temp.length || drag.current?.reorder) &&
            (sorting || !touchTargets || drag.current?.reorder) && (
              <OrderHandles
                run={run}
                items={pickedScene}
                zoom={z}
                active={sorting ? activeId : undefined}
                dragging={drag.current?.reorder}
                touch={touchTargets}
              />
            )}
          {!play && (
            <Pins
              drop={(item, pt) => {
                const stage = root.current?.querySelector('.pr-stage');
                if (!stage || !board.get().shapes.some((s) => s.id === item.id)) return;
                const hits = document.elementsFromPoint(pt.x, pt.y).filter((el) => stage.contains(el));
                if (!hits.length) return;
                const local = world(pt);
                const id = hits.find((el) => el.hasAttribute('data-shape'))?.getAttribute('data-shape');
                const target = id ? ids.get(id) : cardAt(local);
                board.update(item.id, commentLocation(local, target));
              }}
              items={(layoutDraft?.comments ?? comments).filter(
                (s) => !s.anchor || (ids.has(s.anchor) && shown(ids.get(s.anchor)!)),
              )}
              zoom={z}
              active={panel === 'comments' ? activeDiscussion : undefined}
              open={(d) => {
                mode('select');
                discuss(d);
                panelTo('comments');
              }}
            />
          )}
          {presence && !play && (
            <LiveCursors visible={showPointers} presence={presence} zoom={z} page={current.id} />
          )}
          {marquee && (
            <div
              className="pr-marquee"
              style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }}
            />
          )}
        </div>
        {canAdjustSpacing &&
          (!temp.length || drag.current?.spacing) &&
          !held &&
          !movingView &&
          !menu &&
          !panel &&
          spacings.map((spacing) => (
            <SpacingGrip
              key={spacing.direction}
              spacing={spacing}
              size={size}
              preview={
                drag.current?.spacing?.direction === spacing.direction ? drag.current.spacing.gap : undefined
              }
              obstacles={scene}
              camera={cam}
              dimensions={dimensions}
              bounds={{
                x: (limits.x + cam.scrollX) * z,
                y: (limits.y + cam.scrollY) * z,
                width: limits.width * z,
                height: limits.height * z,
              }}
              origin={
                spacing.direction === 'horizontal'
                  ? (container?.x ?? 0) + cam.scrollX
                  : (container?.y ?? 0) + cam.scrollY
              }
              exit={() => root.current?.focus({ preventScroll: true })}
              commit={(value) => {
                if (board.get() !== all) return;
                const changes = spacing.edits(value);
                if (changes.length) board.edit(changes);
              }}
            />
          ))}
      </div>
      {editingGrids && (
        <GridDialog
          board={board}
          seeds={editingGrids}
          snap={layoutSnap}
          toggleSnap={snapLayout}
          close={(applied) => {
            flushSync(() => {
              editGrids(undefined);
              if (applied) showLayout(true);
            });
            const button = gridTrigger.current;
            (button?.isConnected ? button : root.current)?.focus({ preventScroll: true });
          }}
        />
      )}
      {visibleRulers && (
        <Rulers
          key={current.id}
          board={board}
          sheet={current}
          camera={cam}
          size={size}
          touch={touchTargets}
          selection={pickedScene.length ? limits : undefined}
          scene={scene.filter(shown)}
          direct={
            tool === 'select' &&
            !held &&
            !panel &&
            !menu &&
            !ed &&
            !port &&
            !wireDrag &&
            !drawing &&
            !drag.current
          }
          open={openGuides}
          notify={tell}
        />
      )}
      {guidePanel && guidePanel.page === current.id && !play && (
        <GuideDialog
          board={board}
          sheet={current}
          id={guidePanel.id}
          point={ctx.center}
          selection={pickedScene.length ? limits : undefined}
          snap={guideSnap}
          snapGuides={snapGuides}
          close={() => {
            flushSync(() => manageGuides(undefined));
            root.current?.focus({ preventScroll: true });
          }}
        />
      )}
      <div className="pr-bar pr-top" role="toolbar" aria-label="Board">
        {start}
        <input
          aria-label="Board name"
          key={doc.title}
          defaultValue={doc.title}
          maxLength={100}
          onBlur={(e) => {
            const title = e.target.value.trim() || 'Untitled';
            e.target.value = title;
            if (title !== doc.title) board.edit([], [], title);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              e.currentTarget.value = doc.title;
              e.currentTarget.blur();
            }
          }}
        />
        <em />
        {showUndo && (
          <Btn label="Undo" disabled={!board.canUndo()} run={() => historyStep(false)}>
            <Undo2 trigger="auto" />
          </Btn>
        )}
        {showRedo && (
          <Btn label="Redo" disabled={!board.canRedo()} run={() => historyStep(true)}>
            <Redo2 trigger="auto" />
          </Btn>
        )}
        <em />
        {!narrow && (
          <Btn label="Export" run={toggle('export')}>
            <Download trigger="auto" />
          </Btn>
        )}
        <Btn label="Pages" description={current.name} run={toggle('pages')}>
          <span className="pr-page-name">{current.name}</span>
          <ChevronDown trigger="parent" />
        </Btn>
      </div>
      {interfaceVisible && renderToolbar?.(ctx)}
      {!interfaceVisible && !play && (
        <button
          className="pr-restore-tools"
          onClick={() => setInterfaceVisible(true)}
          title="Show interface"
          aria-label="Show interface"
        >
          <Expand trigger="auto" size={17} />
        </button>
      )}
      {tool === 'vector' && (
        <div className="pr-bar pr-routing">
          <Btn label="Finish path" disabled={nodes.length < 2} run={() => endVector()}>
            Finish
          </Btn>
          <Btn label="Close path" disabled={nodes.length < 3} run={() => endVector(true)}>
            Close path
          </Btn>
          <Btn label="Cancel path" run={reset}>
            <X trigger="auto" />
          </Btn>
        </div>
      )}
      {spot &&
        interfaceVisible &&
        !menu &&
        !panel &&
        !play &&
        !addingWires &&
        !wireDrag &&
        !wirePreview &&
        bending === undefined &&
        !held &&
        !movingView && (
          <StepButton
            x={(spot.x + cam.scrollX) * z}
            y={(spot.y + cam.scrollY) * z}
            vertical={spot.vertical}
            viewport={size}
            open={() => openInsertStep(true)}
          />
        )}
      {choiceEditor && (
        <ChoicesDialog
          theme={theme}
          board={board}
          sourceId={choiceEditor.sourceId}
          linked={!!choiceEditor.frameId}
          rule={connectionRule}
          close={() => {
            flushSync(() => editChoices(undefined));
            const el = choicesTrigger.current;
            (el?.isConnected ? el : root.current)?.focus({ preventScroll: true });
          }}
          saved={(review, renames) => {
            editChoices(undefined);
            if (review && choiceEditor.frameId) reviewStory({ frameId: choiceEditor.frameId, renames });
            else root.current?.focus({ preventScroll: true });
          }}
        />
      )}
      {similar && (
        <SimilarDialog
          reference={similar}
          page={current.id}
          board={board}
          close={() => {
            flushSync(() => setSimilar(undefined));
            const trigger = root.current?.querySelector<HTMLElement>('button[aria-label="Select similar"]');
            (trigger ?? root.current)?.focus({ preventScroll: true });
          }}
          apply={(matches, zoomTo) => {
            flushSync(() => setSimilar(undefined));
            mode('select');
            select(matches);
            if (zoomTo) {
              follow(undefined);
              fit(matches.flatMap((id) => ids.get(id) ?? []));
            }
            root.current?.focus({ preventScroll: true });
          }}
        />
      )}
      {pendingStep && (
        <FramedStepDialog
          plan={pendingStep.plan}
          reorder={orderFramedStep}
          rule={connectionRule}
          close={finishFramedStep}
          retry={retryFramedStep}
        />
      )}
      {frameMove && <FrameMoveDialog board={board} seeds={frameMove} close={closeFrameMove} />}
      {naming && <RenameDialog board={board} seeds={naming} close={closeNames} />}
      {sizePlan && (
        <MatchSizeDialog
          board={board}
          seeds={sizePlan.seeds}
          theme={theme}
          keyId={sizePlan.keyId}
          close={closeSizePlan}
        />
      )}
      {repeat && (
        <RepeatDialog
          board={board}
          theme={theme}
          seeds={repeat.seeds}
          initial={repeat.step}
          rule={connectionRule}
          close={() => {
            flushSync(() => setRepeat(undefined));
            const el = repeatTrigger.current;
            (el?.isConnected ? el : root.current)?.focus({ preventScroll: true });
          }}
          applied={(sources, sets, grid) => {
            setRepeat(undefined);
            const sourceSet = new Set(sources);
            const originals = all.shapes.filter((s) => sourceSet.has(s.id));
            finishCopies(originals, sets, grid);
            const chosen = new Set([...sources, ...sets.flat()]);
            const placed = projectScene(
              board.get().shapes.filter((s) => (s.page ?? firstSheet.id) === current.id && s.kind !== 'wire'),
            );
            fit(placed.filter((s) => chosen.has(s.id)));
            root.current?.focus({ preventScroll: true });
          }}
        />
      )}
      {bulk && (
        <BulkDialog
          board={board}
          theme={theme}
          point={bulk.point}
          page={bulk.page}
          fromId={bulk.fromId}
          initialFill={colorNote}
          kinds={nextShapes}
          rule={connectionRule}
          close={closeBulk}
          created={(cards, prototype) => {
            setBulk(undefined);
            mode('select');
            follow(undefined);
            const ids = prototype === 'flow'
              ? [cards[0].id]
              : cards.filter((s) => s.id !== bulk.fromId).map((s) => s.id);
            select(ids);
            fit(cards);
            if (prototype) setDesignNotes({ ids, connected: prototype === 'flow' });
            else requestAnimationFrame(() => root.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      {sequence && (
        <SequenceDialog
          theme={theme}
          board={board}
          seeds={sequence}
          rule={connectionRule}
          close={() => {
            flushSync(() => setSequence(undefined));
            const el = sequenceTrigger.current;
            (el?.isConnected ? el : root.current)?.focus({ preventScroll: true });
          }}
          applied={(ids, preview) => {
            setSequence(undefined);
            mode('select');
            select(preview ? [ids[0]] : ids);
            if (preview) setDesignNotes({ ids: [ids[0]], connected: true });
            else requestAnimationFrame(() => root.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      {labelPlan && (
        <ConnectorLabelDialog
          board={board}
          theme={theme}
          selected={labelPlan.selected}
          page={labelPlan.page}
          close={closeLabels}
        />
      )}
      {arranging && (
        <ArrangeDialog
          board={board}
          seeds={arranging}
          close={closeLayout}
          applied={(plan) => {
            arrange(undefined);
            mode('select');
            select(plan.nodes.map((s) => s.id));
            const view = { x: -cam.scrollX, y: -cam.scrollY, width: size.width / z, height: size.height / z };
            const b = plan.bounds;
            if (
              b.x < view.x ||
              b.y < view.y ||
              b.x + b.width > view.x + view.width ||
              b.y + b.height > view.y + view.height
            )
              fit([{ ...plan.nodes[0], ...b, angle: 0, parent: undefined }]);
            requestAnimationFrame(() => root.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      {tracing && (
        <ConnectedDialog
          board={board}
          seeds={tracing.seeds}
          initial={tracing.scope}
          world={ids}
          routes={routes}
          close={closeTrace}
          apply={applyTrace}
        />
      )}
      {joinFlow && (
        <FlowDialog
          board={board}
          id={joinFlow.id}
          initialEntry={joinFlow.entry}
          initialPercent={joinFlow.percent}
          rule={connectionRule}
          close={() => {
            flushSync(() => setJoinFlow(undefined));
            (insertButton.current ?? root.current)?.focus({ preventScroll: true });
          }}
          inserted={(plan) => {
            setJoinFlow(undefined);
            mode('select');
            select(plan.cards.map((s) => s.id));
            const cards = plan.preview.filter((s) => s.kind !== 'wire');
            if (cards.some((s) => !visible(s))) fit(cards);
            requestAnimationFrame(() => root.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      {moveStep && (
        <MoveStepDialog
          board={board}
          stepId={moveStep.stepId}
          edgeId={moveStep.edgeId}
          initialPercent={moveStep.percent}
          rule={connectionRule}
          close={(item) => {
            flushSync(() => setMoveStep(undefined));
            if (item) {
              mode('select');
              select([item.id]);
              if (!visible(item)) fit([item]);
              root.current?.focus({ preventScroll: true });
            } else {
              const trigger = root.current?.querySelector<HTMLButtonElement>('[data-move-step]');
              (trigger ?? root.current)?.focus({ preventScroll: true });
            }
          }}
        />
      )}
      {removingStep && (
        <RemoveStepDialog
          board={board}
          stepId={removingStep}
          rule={connectionRule}
          close={(targetId) => {
            flushSync(() => setRemovingStep(undefined));
            if (targetId) {
              mode('select');
              select([targetId]);
              root.current?.focus({ preventScroll: true });
            } else {
              const trigger = root.current?.querySelector<HTMLButtonElement>('[data-reconnect]');
              (trigger ?? root.current)?.focus({ preventScroll: true });
            }
          }}
        />
      )}
      {insertEdge && (
        <StepDialog
          board={board}
          id={insertEdge.id}
          stepId={insertEdge.stepId}
          choices={nextShapes}
          initialPercent={insertEdge.percent}
          initialCard={insertEdge.existingId}
          useFlow={(percent, id) => {
            setInsertEdge(undefined);
            setJoinFlow({ id, percent });
          }}
          rule={connectionRule}
          close={closeInsertStep}
          inserted={({ card, preview }, reviewFrame) => {
            setInsertEdge(undefined);
            mode('select');
            select([card.id]);
            const item = preview.find((s) => s.id === card.id)!;
            const point = { x: item.x + item.width / 2, y: item.y + item.height / 2 };
            camera((v) => revealStep(v, size, item, point, 12));
            rememberKind(card.kind);
            if (reviewFrame) reviewStory({ frameId: reviewFrame, newStep: card.id });
            else if (!card.text && !ids.has(card.id)) setEd(card.id);
            else requestAnimationFrame(() => root.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      {wireSelection.length > 0 && !play && !(compactFind && panel === 'find') && (
        <div
          className="pr-bar pr-routing"
          data-batch={!activeWire || undefined}
          style={{ '--fd-host-height': size.height + 'px' } as CSSProperties}
          role="toolbar"
          aria-label="Connector"
        >
          {jumpLabel && activeWire && (
            <Btn label={jumpLabel} run={jumpChoice}>
              <Cable trigger="auto" />
            </Btn>
          )}
          <Btn
            label="Select multiple connectors"
            active={addingWires}
            run={() => setAddingWires(!addingWires)}
          >
            <ListPlus trigger="auto" />
          </Btn>
          {(addingWires || !activeWire) && (
            <>
              <span className="pr-wire-count" role="status">
                {wireSelection.length} selected
              </span>
              <Btn label="Select all connectors" run={selectAllWires}>
                <SquareDashedMousePointer trigger="auto" />
              </Btn>
              {!activeWire && (
                <Btn label="Delete selected connectors" run={removeWires}>
                  <Trash2 trigger="auto" />
                </Btn>
              )}
            </>
          )}
          <em />
          <div className="pr-wire-routes" role="group" aria-label="Connector path">
            {!shared.routing && <span className="pr-mixed">Mixed paths</span>}
            {routeTypes.map((route) => (
              <button
                key={route}
                aria-label={route}
                title={
                  route[0].toUpperCase() +
                  route.slice(1) +
                  ' · ' +
                  ({ straight: 1, curve: 2, elbow: 3 } as const)[route]
                }
                aria-pressed={shared.routing === route}
                onClick={() => styleWire({ routing: route })}
              >
                <RouteIcon route={route} />
              </button>
            ))}
          </div>
          <em />
          <button
            type="button"
            className="pr-auto-route"
            aria-label="Auto route"
            aria-pressed={batchAuto ? true : wireSelection.some(autoRouting) ? 'mixed' : false}
            disabled={includeStraight}
            onClick={toggleRouting}
            title={
              includeStraight ? 'Choose a curve or elbow to route around objects' : 'Auto route · Shift Q'
            }
          >
            <RouteSymbol trigger="auto" />
            <span>Auto</span>
          </button>
          {automatic && activePath?.detour === null && (
            <div className="pr-route-alert" role="status">
              No clear route. Move a shape or add a waypoint.
            </div>
          )}
          {activeWire && canTrace && (
            <Btn label="Select connected" run={() => openTrace()}>
              <ConnectedIcon trigger="auto" />
            </Btn>
          )}
          {activeWire && !addingWires && (
            <button
              type="button"
              ref={insertButton}
              aria-label="Insert step"
              title="Insert step · Alt Shift N"
              onClick={() => openInsertStep()}
            >
              <BetweenHorizontalStart trigger="auto" />
            </button>
          )}
          <LineSettings
            key={activeWire ? 'single:' + activeWire.id : 'multi'}
            wire={activeWire}
            shared={shared}
            canSwap={canSwap}
            match={selectMatchingWires}
            copy={activeWire ? copyAppearance : undefined}
            paste={canPasteStyle ? pasteAppearance : undefined}
            change={styleWire}
            bindSide={bindSide}
          />
          <em />
          {activeWire && (
            <>
              <WaypointTools
                count={pointCount}
                index={selectedPoint}
                focus={(i) => {
                  setPointIndex(i);
                  root.current?.focus();
                }}
                add={() => addPoint()}
                remove={() => removePoint()}
                reset={resetRoute}
              />
              {activePath && !pointCount && activeWire.routing !== 'elbow' && (
                <>
                  <label>
                    Bend
                    <input
                      key={activeWire.id + ':' + bendValue}
                      aria-label="Connector bend"
                      type="number"
                      step="any"
                      min={-10000}
                      max={10000}
                      defaultValue={bendValue}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === 'Escape') e.currentTarget.value = String(bendValue);
                        if (['Enter', 'Escape'].includes(e.key)) root.current?.focus();
                      }}
                      onBlur={(e) => {
                        const field = e.currentTarget,
                          value = field.valueAsNumber;
                        if (!field.validity.valid || !Number.isFinite(value)) field.value = String(bendValue);
                        else if (value !== bendValue) setBend(activeWire, value);
                      }}
                    />
                  </label>
                  <Btn
                    label="Reset connector bend"
                    disabled={automatic || activeWire.bend === undefined || activeWire.routing === 'straight'}
                    run={() => setBend(activeWire)}
                  >
                    <RotateCcw trigger="auto" />
                  </Btn>
                </>
              )}
              <input
                key={'label:' + activeWire.id + ':' + activeWire.text}
                aria-label="Connector label"
                placeholder="Label"
                maxLength={120}
                defaultValue={activeWire.text}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Escape') e.currentTarget.value = activeWire.text;
                  if (['Enter', 'Escape'].includes(e.key)) root.current?.focus();
                }}
                onBlur={(e) => {
                  if (
                    e.target.value !== activeWire.text &&
                    board.get().shapes.some((s) => s.id === activeWire.id && !s.locked)
                  )
                    board.update(activeWire.id, { text: e.target.value });
                }}
              />
              <Btn
                label="Reverse connector"
                run={() => changeConnection(activeWire.to!, activeWire.from!, activeWire.id)}
              >
                <ArrowRight trigger="auto" />
              </Btn>
            </>
          )}
          {canArrangeLabels && (
            <Btn label="Arrange labels" run={arrangeLabels}>
              <Tags trigger="auto" />
            </Btn>
          )}
          {activeWire && (
            <Btn label="Delete connector" run={removeWires}>
              <Trash2 trigger="auto" />
            </Btn>
          )}
        </div>
      )}
      {conflict !== undefined && (
        <div className="pr-recover" role="alert">
          <strong>Another editor changed this text</strong>
          <p>The shared version was kept. Copy your draft before closing.</p>
          <textarea
            aria-label="Your draft"
            readOnly
            value={conflict}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button onClick={() => recover(undefined)}>Close draft</button>
        </div>
      )}
      {tableView && only?.id === tableView && only.table && !locked && (
        <TableFocus board={board} shape={only} close={() => focusTable(undefined)} />
      )}
      {tool === 'comment' && (
        <div className="pr-toast" role="status">
          {movingPin ? 'Click to move the pin' : 'Click an object or the canvas to comment'} · Esc to cancel
        </div>
      )}
      {panel === 'point-layers' && (
        <Palette
          title="Layers at point"
          prompt="Find a layer"
          close={() => {
            panelTo('');
            root.current?.focus({ preventScroll: true });
          }}
          actions={underPointer.flatMap((id, i) => {
            const s = ids.get(id);
            if (!s || !shown(s)) return [];
            const label = (s.name || s.text || s.kind).trim().slice(0, 70);
            return [
              {
                label: i + 1 + '. ' + label,
                swatch: s.kind === 'text' ? s.ink : s.fill,
                hint:
                  (lockedBy(s) ? 'Locked · ' : '') +
                  s.kind +
                  ' · ' +
                  Math.round(s.width) +
                  ' × ' +
                  Math.round(s.height),
                run: () => {
                  mode('select');
                  select([id]);
                },
              },
            ];
          })}
        />
      )}
      {panel === 'palette' && (
        <Palette
          close={() => {
            panelTo('');
            root.current?.focus();
          }}
          actions={[
            ...tools
              .filter((t) => t[0] !== 'image')
              .map(([id, label, , hint]) => ({ label, hint, run: choice(id) })),
            { label: 'Upload image', hint: 'I', run: () => file.current?.click() },
            { label: 'Shapes and lines', hint: 'S', run: toggle('shapes') },
            { label: 'Search shape library', hint: 'Alt B', run: openShapeShelf },
            ...routeTypes.map((route) => ({
              label: 'Draw ' + route + ' connector',
              run: () => mode('connect', route),
            })),
            ...(canMoveStep ? [{ label: 'Move step', hint: 'Alt Shift E', run: openStepMove }] : []),
            ...(canReconnect
              ? [{ label: 'Remove and reconnect', hint: 'Shift Delete', run: openRemoval }]
              : []),
            ...(adjacent.length
              ? [{ label: 'Insert between steps', hint: 'Alt Shift Enter', run: insertBetween }]
              : []),
            ...(sibling ? [{ label: 'Add sibling branch', hint: 'Ctrl Alt Enter', run: addSibling }] : []),
            ...(stepSource && canRepeat(stepSource)
              ? [
                  {
                    label: stepSource.kind === 'note' ? 'Add next sticky note' : 'Add next connected shape',
                    hint: 'Ctrl Enter',
                    run: () => repeatStep(stepSource),
                  },
                  { label: 'Choose next shape', hint: 'Ctrl Shift Enter', run: () => chooseNext(stepSource) },
                ]
              : []),
            { label: 'Fit text to shape', hint: 'Alt Shift F', disabled: !canFitText, run: toggleFitText },
            ...(jumpLabel ? [{ label: jumpLabel, hint: 'Alt Shift K', run: jumpChoice }] : []),
            { label: 'Edit choices', hint: 'Alt Shift T', disabled: !canEditChoices, run: openChoices },
            { label: 'Connect in order', hint: 'Alt Shift I', disabled: !canSequence, run: openSequence },
            { label: 'Arrange flow', hint: 'Alt Shift A', disabled: !canLayout, run: openLayout },
            ...(canReorder ? [{ label: 'Reorder selection', hint: 'Alt Shift O', run: openOrder }] : []),
            ...(canAdjustSpacing
              ? [{ label: 'Adjust spacing', hint: 'Alt Shift G', run: focusSpacing }]
              : []),
            ...traceActions,
            { label: 'Change shape', hint: 'Alt Shift S', disabled: !canChange, run: openChange },
            { label: 'Connect to new shape', hint: 'Alt Shift N', disabled: !stepSource, run: nextStep },
            { label: 'Help Center', hint: '?', run: toggle('guide') },
            { label: 'Keyboard shortcuts', hint: 'F1', run: toggle('help') },
            { label: 'Cycle grid', hint: 'G', run: cycleGrid },
            { label: 'Minimap', hint: 'M', run: () => toggleMap(!overview) },
            { label: 'Layout grids', hint: 'Alt G', disabled: !canGrid, run: openLayoutGrids },
            {
              label: layoutVisible ? 'Hide layout grids' : 'Show layout grids',
              hint: "Shift '",
              run: toggleLayout,
            },
            { label: rulers ? 'Hide rulers' : 'Show rulers', hint: 'Shift R', run: toggleRulers },
            { label: 'Manage guides', hint: 'Shift ;', run: () => openGuides() },
            { label: 'Zoom and navigation', run: toggle('navigation') },
            ...(changeWorkspace
              ? [{ label: 'Workspace color', hint: 'Alt Shift W', run: focusWorkspace }]
              : []),
            { label: 'Actual size', hint: 'Ctrl 0', run: () => zoom(1 / z) },
            { label: 'Toggle full screen', run: full },
            { label: 'Present', disabled: !frames.length, run: () => show({ start: selectedFrame }) },
            { label: 'Comments', run: toggle('comments') },
            { label: 'Formats', run: toggle('formats') },
            { label: 'Pen settings', run: toggle('path') },
            { label: 'Prototype from flow', hint: 'Alt Shift P', disabled: !flowStart, run: previewFlow },
            { label: 'Create prototype', disabled: !canPrototype(picked, ids), run: createPrototype },
            { label: 'Use frame design', hint: 'Shift H', disabled: !canDesign, run: openDesign },
            ...(only?.instanceOf
              ? [
                  {
                    label: 'Go to design',
                    run: () => {
                      if (!reveal(only.instanceOf!)) tell('Show the design layer first.');
                    },
                  },
                  ...appearanceActions(),
                  ...(only.kind === 'frame' && !only.parent
                    ? [...(only.layoutLink ? (['reset', 'freeze'] as const) : (['link'] as const))].map(
                        (action) => ({
                          label:
                            action === 'reset'
                              ? 'Reset layout'
                              : action === 'freeze'
                                ? 'Freeze layout'
                                : 'Follow layout',
                          run: () => {
                            try {
                              editScreenLayout(board, only.id, action);
                            } catch {
                              tell('Show and unlock the linked layers first.');
                            }
                          },
                        }),
                      )
                    : []),
                  ...(only.kind === 'frame'
                    ? (['reset', 'detach'] as const).map((action) => ({
                        label: action === 'reset' ? 'Reset appearance' : 'Detach design',
                        run: () => {
                          try {
                            editScreenAppearance(board, only.id, action);
                          } catch {
                            tell('Show and unlock the linked layers first.');
                          }
                        },
                      }))
                    : []),
                ]
              : []),
            { label: 'Compare screen styles', hint: 'Ctrl Alt L', disabled: !designRoot, run: compareStyles },
            { label: 'Review design layers', hint: 'Alt Shift L', disabled: !designRoot, run: reviewLayers },
            { label: reviewLabel, hint: 'Shift F', disabled: !storyFrame, run: reviewFromNotes },
            { label: sourceLabel, disabled: !storyFrame, run: selectSourceNotes },
            {
              label: 'Select all',
              hint: 'Ctrl A',
              run: () => {
                chooseWire(undefined);
                select(doc.shapes.map((s) => s.id));
              },
            },
            { label: locked ? 'Unlock' : 'Lock', hint: 'Ctrl Shift L', disabled: !picked.length, run: lock },
            {
              label: 'Group',
              hint: 'Ctrl G',
              disabled: locked || !canArrange,
              run: () => board.edit(makeGroup(picked, false)),
            },
            {
              label: 'Ungroup',
              hint: 'Ctrl Shift G',
              disabled: locked || !picked.some((s) => s.group),
              run: () => board.edit(makeGroup(picked, true)),
            },
            {
              label: 'Bring to front',
              hint: 'PageUp',
              disabled: locked || !picked.length,
              run: () => order(true, true),
            },
            {
              label: 'Send to back',
              hint: 'PageDown',
              disabled: locked || !picked.length,
              run: () => order(false, true),
            },
            { label: 'Arrange labels', hint: 'Alt Shift Y', disabled: !canArrangeLabels, run: arrangeLabels },
            ...wireCommands,
            {
              label: interfaceVisible ? 'Hide interface' : 'Show interface',
              hint: 'Ctrl \\',
              run: () => setInterfaceVisible(!interfaceVisible),
            },
            { label: 'Bulk create', hint: 'Alt Shift Z', run: () => openBulk() },
            { label: 'Extend flow', hint: 'Alt Shift J', disabled: !extendSource, run: extendFlow },
            { label: 'Layers', hint: 'Alt O', run: toggle('layers') },
            { label: 'Find and replace', hint: 'Ctrl F', run: toggle('find') },
            { label: 'Components', run: toggle('library') },
            ...(votes ? [{ label: 'Voting', run: toggle('vote') }] : []),
            { label: 'Timer', run: toggle('timer') },
            { label: 'Pages', run: toggle('pages') },
            ...matchActions,
            { label: 'Select similar', hint: 'Ctrl Alt A', disabled: !canMatch, run: openSimilar },
            {
              label: 'Add auto layout',
              hint: 'Shift A',
              disabled: !canAutoLayout,
              run: () => wrapFrame(true),
            },
            { label: 'Select all connectors', hint: 'Shift K', disabled: !routes.size, run: selectAllWires },
            { label: 'Copy style', hint: 'Ctrl Alt C', disabled: !only && !activeWire, run: copyAppearance },
            {
              label: 'Paste style',
              hint: 'Ctrl Alt V',
              disabled: !canPasteStyle,
              run: pasteAppearance,
            },
            { label: 'Fit all', hint: 'Shift 1', run: () => fit() },
            {
              label: 'Zoom to selection',
              hint: 'Shift 2',
              disabled: !picked.length && !wireSelection.length,
              run: focusSelection,
            },
            { label: 'Undo', hint: 'Ctrl Z', disabled: !board.canUndo(), run: () => historyStep(false) },
            { label: 'Redo', hint: 'Ctrl Shift Z', disabled: !board.canRedo(), run: () => historyStep(true) },
            { label: 'Rename layers', hint: 'Alt Shift X', disabled: !canName, run: () => openNames() },
            { label: 'Move to frame', hint: 'Alt M', disabled: !canMoveFrame, run: openFrameMove },
            { label: 'Move selection', hint: 'Alt X', disabled: !canPosition, run: focusPosition },
            { label: 'Edit selected dimensions', hint: 'Alt Q', disabled: !canEditSize, run: focusWidth },
            { label: 'Match size', hint: 'Alt Shift Q', disabled: !canMatchSize, run: openMatchSize },
            { label: 'Alignment tools', hint: 'Alt Shift V', disabled: !canAlign, run: openAlignment },
            ...(canAlign
              ? alignActions.map(([label, key, , options]) => ({
                  label,
                  hint: 'Alt ' + key,
                  run: () => applyAlignment(options),
                }))
              : []),
            { label: 'Repeat copies', hint: 'Alt Shift M', disabled: !canRepeatCopies, run: openRepeat },
            { label: 'Duplicate', hint: 'Ctrl D', disabled: !picked.length || locked, run: duplicate },
            { label: 'Properties', disabled: !picked.length, run: toggle('properties') },
            { label: 'Export', run: toggle('export') },
            { label: 'Save .foldot', run: saveNative },
            { label: 'Export SVG', run: () => downloadPicture(false) },
            { label: 'Export PNG', run: () => downloadPicture(true) },
            ...pluginActions,
          ]}
        />
      )}
      {drawing && (
        <div className="pr-toast" role="status">
          {extensions?.[drawing]?.draw?.label} · Drag on canvas · Esc to cancel
        </div>
      )}
      {designNotes && (
        <DesignDialog
          board={board}
          noteIds={designNotes.ids}
          connected={designNotes.connected}
          close={() => {
            setDesignNotes(undefined);
            root.current?.focus({ preventScroll: true });
          }}
          applied={(screens) => {
            setDesignNotes(undefined);
            mode('select');
            select([screens[0]]);
            fit(board.get().shapes.filter((s) => screens.includes(s.id)));
            root.current?.focus({ preventScroll: true });
            tell('Prototype created. Choose Present to try it.');
          }}
        />
      )}
      {styleFrame && (
        <StyleReview
          board={board}
          frameId={styleFrame}
          done={(count) => {
            flushSync(() => setStyleFrame(undefined));
            const trigger = root.current?.querySelector<HTMLButtonElement>('.pr-inspector button[title^="Compare screen styles"]');
            (trigger ?? root.current)?.focus({ preventScroll: true });
            if (count) tell(count === 1 ? 'Updated 1 linked layer.' : 'Updated ' + count + ' linked layers.');
          }}
        />
      )}
      {reviewFrame && (
        <DesignReview
          board={board}
          frameId={reviewFrame}
          done={(n) => {
            setReviewFrame(undefined);
            root.current?.focus({ preventScroll: true });
            if (n) tell(n === 1 ? '1 layer change applied.' : n + ' layer changes applied.');
          }}
        />
      )}
      {story && (
        <StoryReview
          board={board}
          frameId={story.frameId}
          renames={story.renames}
          newStep={story.newStep}
          close={closeStory}
          applied={(screens) => {
            if (story.exportTrigger) {
              closeStory();
              tell('Prototype updated. Check the included screens before exporting.');
              return;
            }
            reviewStory(undefined);
            mode('select');
            select([screens[0]]);
            fit(board.get().shapes.filter((s) => screens.includes(s.id)));
            root.current?.focus({ preventScroll: true });
            tell('Prototype updated. Choose Present to try it.');
          }}
        />
      )}
      <div className="pr-bar pr-actions" role="toolbar" aria-label="Collaboration">
        {!narrow && followButton}
        <Btn label="Full screen" run={full}>
          <Expand trigger="auto" />
        </Btn>
        <Btn
          label="Comments"
          active={panel === 'comments'}
          run={() => {
            discuss(undefined);
            openPanel('comments');
          }}
        >
          <MessageCircle trigger="auto" />
        </Btn>
        <Btn
          label="Present"
          disabled={!frames.length}
          run={() => {
            panelTo('');
            show({ start: selectedFrame });
          }}
        >
          <Play trigger="auto" />
          <b>Present</b>
        </Btn>
        {end}
      </div>
      <div
        className="pr-bar pr-tools"
        data-bottom={size.width <= 680 || undefined}
        role="toolbar"
        aria-label="Creation"
        data-tool={held ? 'pan' : tool}
      >
        <Btn label="Select (V)" active={currentTool === 'select'} run={choice('select')}>
          <MousePointer2 trigger="auto" />
        </Btn>
        {size.width > 680 && (
          <span className="pr-wide-tools">
            <Btn label="Pan (H)" active={currentTool === 'pan'} run={choice('pan')}>
              <Hand trigger="auto" />
            </Btn>
            <Btn flyout="formats" label="Formats" active={currentTool === 'formats'} run={toggle('formats')}>
              <LayoutPanelTop trigger="auto" />
            </Btn>
            <Btn flyout="frame" label="Frame (F)" run={activate('frame')} active={currentTool === 'frame'}>
              <Frame trigger="auto" />
            </Btn>
          </span>
        )}
        <Btn flyout="note" label="Sticky note (N)" run={activate('note')} active={currentTool === 'note'}>
          <StickyNote trigger="auto" />
        </Btn>
        <Btn label="Text (T)" run={choice('text')} active={currentTool === 'text'}>
          <Type trigger="auto" />
        </Btn>
        <Btn
          flyout="shapes"
          label="Shapes and lines"
          run={toggle('shapes')}
          active={currentTool === 'shapes'}
        >
          <Glyph trigger="auto" />
          <i />
        </Btn>
        <Btn
          flyout="path"
          label="Pen (P)"
          run={() => {
            if (tool === 'path') {
              openPanel('path');
            } else {
              mode('path');
              panelTo('path');
            }
          }}
          active={currentTool === 'path'}
        >
          <Pencil trigger="auto" />
        </Btn>
        {size.width > 680 && (
          <span className="pr-wide-tools">
            <Btn label="Eraser (E)" run={choice('erase')} active={currentTool === 'erase'}>
              <Eraser trigger="auto" />
            </Btn>
            <Btn label="Image" run={() => file.current?.click()}>
              <ImagePlus trigger="auto" />
            </Btn>
            <Btn label="Laser pointer" run={choice('laser')} active={currentTool === 'laser'}>
              <Laser trigger="auto" />
            </Btn>
            <Btn label="Comment (C)" run={choice('comment')} active={currentTool === 'comment'}>
              <MessageCircle trigger="auto" />
            </Btn>
            <em />
          </span>
        )}
        <Btn
          flyout="more"
          label="More tools"
          run={toggle('more')}
          active={currentTool === 'more' || secondary}
        >
          {secondary ? (
            <>
              <SecondaryIcon trigger="auto" />
              <i />
            </>
          ) : (
            <Plus trigger="auto" />
          )}
        </Btn>
      </div>
      {shelfVisible && (
        <ShapeShelf
          search={shelfSearch}
          shapes={shelfTools}
          recent={recentShapes}
          tool={tool}
          routing={nextRouting}
          choose={(kind, route) => {
            if (shelfOverlay) shelfTo(false);
            mode(kind, route);
            root.current?.focus({ preventScroll: true });
          }}
          close={closeShapeShelf}
        />
      )}
      {['formats', 'frame', 'note', 'shapes', 'path', 'more'].includes(panel) && (
        <div className={'pr-pop pr-fly pr-fly-' + panel}>
          {panel === 'note' && (
            <>
              <button
                type="button"
                className="pr-bulk-trigger"
                title="Bulk create · Alt Shift Z"
                onClick={() => openBulk()}
              >
                <ListPlus trigger="auto" />
                Bulk create
              </button>
              <Swatches value={colorNote} choose={useSticky} stack={() => mode('stack')} />
            </>
          )}
          {panel === 'frame' && (
            <>
              <Action run={() => chooseFrame()}>
                <Scan trigger="auto" />
                Custom
              </Action>
              {Object.entries(framePresets).map(([label, [w, h]]) => (
                <Action key={label} run={() => chooseFrame(label as keyof typeof framePresets)}>
                  <span
                    className="pr-ratio"
                    style={{ width: (22 * w) / Math.max(w, h), height: (22 * h) / Math.max(w, h) }}
                  />
                  {label[0].toUpperCase() + label.slice(1)}
                </Action>
              ))}
            </>
          )}
          {panel === 'formats' && (
            <>
              <Action run={toggle('library')}>
                <Boxes trigger="auto" />
                Components
              </Action>
              <Action run={choice('topic')}>
                <Network trigger="auto" />
                Mind map
              </Action>
              <Action run={choice('table')}>
                <Table2 trigger="auto" />
                Table
              </Action>
              <Action run={choice('button')} hint="B">
                <RectangleHorizontal trigger="auto" />
                Button
              </Action>
              <Action run={() => chooseFrame('16:9')}>
                <PanelTop trigger="auto" />
                Slide
              </Action>
            </>
          )}
          {panel === 'shapes' && (
            <div className="pr-connector-tools" role="group" aria-label="Draw connector">
              {routeTypes.map((route) => (
                <Btn key={route} label={'Draw ' + route + ' connector'} run={() => mode('connect', route)}>
                  <RouteIcon route={route} />
                </Btn>
              ))}
            </div>
          )}
          {panel === 'shapes' &&
            (
              [
                'rect',
                'ellipse',
                'diamond',
                'triangle',
                'polygon',
                'star',
                'chevron',
                'callout',
                'line',
                'arrow',
                'connect',
              ] as const
            ).map((kind) => {
              const [t, label, Icon, k] = tools.find((v) => v[0] === kind)!;
              return (
                <Action key={t} run={choice(t)} hint={k}>
                  <Icon trigger="auto" />
                  {label}
                </Action>
              );
            })}
          {panel === 'shapes' && (
            <Action
              hint={shapeShelf ? undefined : 'Alt B'}
              run={() => {
                shelfTo(!shapeShelf);
                panelTo('');
                root.current?.focus({ preventScroll: true });
              }}
            >
              <LayoutPanelTop trigger="auto" />
              {shapeShelf ? 'Close shape library' : 'More shapes'}
            </Action>
          )}
          {panel === 'path' && (
            <>
              <Btn
                label="Freehand"
                active={brush === 'pen'}
                run={() => {
                  setBrush('pen');
                  penTo({ fill: '#1e1e1e', weight: 2 });
                }}
              >
                <Pencil trigger="auto" />
              </Btn>
              <Btn
                label="Pressure brush"
                active={brush === 'ink'}
                run={() => {
                  setBrush('ink');
                  penTo({ fill: '#1e1e1e', weight: 8 });
                }}
              >
                <PenLine trigger="auto" />
              </Btn>
              <Btn
                label="Highlighter"
                active={brush === 'marker'}
                run={() => {
                  setBrush('marker');
                  penTo({ fill: '#f3d129', weight: 8 });
                }}
              >
                <Highlighter trigger="auto" />
              </Btn>
              <Btn label="Vector pen" active={tool === 'vector'} run={choice('vector')}>
                <Spline trigger="auto" />
              </Btn>
              {[2, 4, 8].map((n) => (
                <Btn
                  key={n}
                  label={n + ' px'}
                  active={n === pen.weight}
                  run={() => penTo({ ...pen, weight: n })}
                >
                  <i style={{ width: 22, height: n, borderRadius: n, background: pen.fill }} />
                </Btn>
              ))}
              <hr />
              {inkColors.slice(0, 5).map((c) => (
                <Btn
                  key={c}
                  label={'Pen ' + c}
                  active={pen.fill === c}
                  run={() => penTo({ ...pen, fill: c })}
                >
                  <span className="pr-dot" style={{ background: c }} />
                </Btn>
              ))}
            </>
          )}
          {panel === 'more' && (
            <>
              {size.width <= 680 && (
                <>
                  {presence && size.width < 376 && (
                    <Action run={toggle('follow')}>
                      <Users trigger="auto" />
                      Follow a view
                    </Action>
                  )}
                  <Action run={toggle('formats')}>
                    <LayoutPanelTop trigger="auto" />
                    Formats
                  </Action>
                  <Action run={activate('frame')} hint="F">
                    <Frame trigger="auto" />
                    Frame
                  </Action>
                  <Action run={choice('erase')} hint="E">
                    <Eraser trigger="auto" />
                    Eraser
                  </Action>
                  <Action run={choice('laser')} hint="K">
                    <Laser trigger="auto" />
                    Laser pointer
                  </Action>
                  <Action run={choice('comment')} hint="C">
                    <MessageCircle trigger="auto" />
                    Add comment
                  </Action>
                  <Action run={toggle('frames')}>
                    <Frame trigger="auto" />
                    Frames
                  </Action>
                  <Action run={toggle('layers')}>
                    <Layers trigger="auto" />
                    Layers
                  </Action>
                </>
              )}
              {!showUndo && (
                <Action run={() => historyStep(false)} disabled={!board.canUndo()} hint="Ctrl Z">
                  <Undo2 trigger="auto" />
                  Undo
                </Action>
              )}
              {!showRedo && (
                <Action run={() => historyStep(true)} disabled={!board.canRedo()} hint="Ctrl Shift Z">
                  <Redo2 trigger="auto" />
                  Redo
                </Action>
              )}
              <Action hint="Ctrl K" run={() => openPanel('palette')}>
                <Search trigger="auto" />
                Quick actions
              </Action>

              {votes && (
                <Action run={toggle('vote')}>
                  <Vote trigger="auto" />
                  Voting
                </Action>
              )}
              <Action run={toggle('timer')}>
                <Timer trigger="auto" />
                Timer
              </Action>
              {pluginActions.map((a, i) => (
                <Action key={i} disabled={a.disabled} run={a.run}>
                  {a.label}
                </Action>
              ))}
            </>
          )}
          {panel === 'more' && (
            <>
              <Action run={choice('pan')} hint="H">
                <Hand trigger="auto" />
                Hand
              </Action>
              <Action run={choice('connect')} hint="L">
                <Link2 trigger="auto" />
                Connect
              </Action>
              <Action run={() => file.current?.click()}>
                <ImagePlus trigger="auto" />
                Upload image
              </Action>
              <Action run={toggle('find')} hint="Ctrl F">
                <Search trigger="auto" />
                Find on board
              </Action>
              <Action run={toggle('pages')}>
                <SquareStack trigger="auto" />
                Manage pages
              </Action>
              <Action run={toggle('help')}>
                <CircleHelp trigger="auto" />
                Shortcuts
              </Action>
            </>
          )}
        </div>
      )}
      <input
        hidden
        ref={file}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        onChange={(e) => {
          if (e.target.files?.length) void addImages([...e.target.files]);
          e.target.value = '';
        }}
      />
      <div className="pr-bar pr-zoom" role="toolbar" aria-label="View controls">
        {narrow && (
          <Btn label="Export" run={toggle('export')}>
            <Download trigger="auto" />
          </Btn>
        )}
        <Btn label="Find and replace" run={toggle('find')} active={panel === 'find'}>
          <Search trigger="auto" />
        </Btn>
        <Btn label="Frames" run={toggle('frames')} active={panel === 'frames'}>
          <Frame trigger="auto" />
        </Btn>
        <label className="pr-color" title="Background color">
          <input
            type="color"
            aria-label="Background color"
            value={paper}
            onChange={(e) => setPaper(e.target.value)}
          />
          <span className="pr-dot" style={{ background: paper }} />
        </label>
        {narrow && size.width >= 376 && presence ? (
          followButton
        ) : (
          <Btn label="Layers" run={toggle('layers')} active={panel === 'layers'}>
            <Layers trigger="auto" />
          </Btn>
        )}
        <em />
        <Btn label="Zoom out" disabled={z <= 0.01} run={() => zoomStep(-1)}>
          <Minus trigger="auto" />
        </Btn>
        <Btn label="Actual size" description={Math.round(z * 100) + '%'} run={() => zoom(1 / z)}>
          {Math.round(z * 100)}%
        </Btn>
        <Btn label="Zoom in" disabled={z >= 30} run={() => zoomStep(1)}>
          <Plus trigger="auto" />
        </Btn>
        <Btn label="Zoom and navigation" run={toggle('navigation')} active={panel === 'navigation'}>
          <ChevronDown trigger="parent" />
        </Btn>
        <Btn label="Help" run={toggle('guide')}>
          <CircleHelp trigger="auto" />
        </Btn>
      </div>
      {overview && (
        <Overview items={scene} cam={cam} size={size} focus={focusAt} close={() => toggleMap(false)} />
      )}
      <KeyTips root={root} />
      {(panel === 'help' || panel === 'guide') && (
        <ShortcutGuide
          startOnGuides={panel === 'guide'}
          design={canDesign ? openDesign : undefined}
          tools={[...tools.map(([, label, , key]) => [label, key] as const), ['Shapes and lines', 'S']]}
          close={() => {
            panelTo('');
            root.current?.focus({ preventScroll: true });
          }}
          palette={() => panelTo('palette')}
        />
      )}
      {sorting && activeId && !temp.length && !movingView && !menu && (
        <SelectionBar items={pickedScene} cam={cam} size={size} column={run.direction === 'vertical'}>
          <OrderTools
            compact={size.width < 368 || size.height <= 480}
            run={run}
            index={currentIndex}
            choose={chooseItem}
            move={moveItem}
            close={finishOrder}
            labels={(id) => {
              const s = ids.get(id)!;
              return (s.text.trim() || s.name || s.kind).slice(0, 90);
            }}
          />
        </SelectionBar>
      )}
      {aligning &&
        !menu &&
        !movingView &&
        (alignDock ? (
          <div
            className="pr-bar pr-options pr-align-dock"
            data-side={alignSide || undefined}
            role="toolbar"
            aria-label="Selection"
          >
            {alignTools}
          </div>
        ) : (
          <SelectionBar items={selectionBarItems} cam={cam} size={size}>
            {alignTools}
          </SelectionBar>
        ))}
      {picked.length > 0 &&
        !(shelfVisible && shelfOverlay) &&
        !aligning &&
        !sorting &&
        !paletteOpen &&
        !designFocus &&
        !(sizing && (docked || size.height <= 520)) &&
        !port &&
        !armed &&
        !wireDrag &&
        ['select', 'pan'].includes(tool) &&
        !menu &&
        !movingView &&
        !temp.length &&
        !marquee &&
        !['note', 'frame', 'shapes', 'formats', 'more', 'find'].includes(panel) && (
          <SelectionBar
            key={ed ? 'editing' : picked.map((item) => item.id).join(',')}
            items={selectionBarItems}
            primary={!ed && !locked && picked.length > 0 && picked.every((item) => item.kind === 'note') && (
              <>
                <Btn label="Color" run={toggle('color')} active={panel === 'color'}>
                  <span className="pr-dot" style={{ background: paint }} />
                </Btn>
                {only && (
                  <input
                    key={only.size}
                    aria-label="Font size"
                    title="Font size"
                    inputMode="numeric"
                    defaultValue={only.size}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
                    }}
                    onBlur={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n) && n >= 6 && n <= 300 && n !== only.size) patch({ size: n });
                      else e.target.value = String(only.size);
                    }}
                  />
                )}
                {only && stepSource && canRepeat(stepSource) && (
                  <Btn label="Quick create" run={() => chooseNext(stepSource)}>
                    <Plus trigger="auto" />
                  </Btn>
                )}
                {canAlign && panel !== 'properties' && (
                  <Btn label="Alignment tools" run={openAlignment}>
                    <AlignHorizontalJustifyStart trigger="auto" />
                  </Btn>
                )}
                {canArrange && (
                  <Btn
                    label={picked[0].group ? 'Ungroup' : 'Group'}
                    run={() => board.edit(makeGroup(picked, !!picked[0].group))}
                  >
                    {picked[0].group ? <Ungroup trigger="auto" /> : <Group trigger="auto" />}
                  </Btn>
                )}
                <Btn label="Properties" run={toggle('properties')} active={panel === 'properties'}>
                  <Settings2 trigger="auto" />
                </Btn>
              </>
            )}
            cam={cam}
            size={size}
            column={canReorder && run.direction === 'vertical'}
            keepRow={!!ed && (sibling?.side === 'left' || sibling?.side === 'right')}
          >
            {writing && (
              <>
                <ContinueButton
                  label={writing.kind === 'note' ? 'Add next sticky note' : 'Add next connected shape'}
                  hint="Ctrl Enter"
                  run={() => continueLabel('same')}
                >
                  <ArrowRight trigger="auto"
                    style={{ transform: 'rotate(' + (connectionSides.indexOf(direction ?? 'right') - 1) * 90 + 'deg)' }}
                  />
                </ContinueButton>
                <ContinueButton label="Choose next shape" hint="Ctrl Shift Enter" run={() => continueLabel('choose')}>
                  <Shapes trigger="auto" />
                </ContinueButton>
                {sibling && (
                  <ContinueButton label="Add sibling branch" hint="Ctrl Alt Enter" run={() => continueLabel('sibling')}>
                    <GitFork trigger="auto" />
                  </ContinueButton>
                )}
                <em />
              </>
            )}
            <Btn label="Properties" run={toggle('properties')} active={panel === 'properties'}>
              <Settings2 trigger="auto" />
            </Btn>
            {canAlign && panel !== 'properties' && (
              <Btn label="Alignment tools" run={openAlignment}>
                <AlignHorizontalJustifyStart trigger="auto" />
              </Btn>
            )}
            {canMatchSize && panel !== 'properties' && (
              <Btn label="Match size" run={openMatchSize}>
                <Scaling trigger="auto" />
              </Btn>
            )}
            {adjacent.length > 0 && (
              <button
                type="button"
                data-insert-between=""
                aria-label="Insert between steps"
                aria-keyshortcuts="Alt+Shift+Enter"
                title={'Insert between steps · ' + shortcutLabel('Alt Shift Enter')}
                onClick={insertBetween}
              >
                <BetweenHorizontalStart trigger="auto" />
              </button>
            )}
            {canMoveStep && (
              <button
                type="button"
                data-move-step=""
                aria-label="Move step"
                aria-keyshortcuts="Alt+Shift+E"
                title={'Move step · ' + shortcutLabel('Alt Shift E')}
                onClick={openStepMove}
              >
                <MoveStepIcon trigger="auto" />
              </button>
            )}
            {canReconnect && (
              <button
                type="button"
                data-reconnect=""
                aria-label="Remove and reconnect"
                aria-keyshortcuts="Shift+Delete Shift+Backspace"
                title={'Remove and reconnect · ' + shortcutLabel('Shift Delete')}
                onClick={openRemoval}
              >
                <GitMerge trigger="auto" />
              </button>
            )}
            {canMatch && (
              <Btn label="Select similar" run={openSimilar}>
                <ListFilter trigger="auto" />
              </Btn>
            )}
            {canName && picked.length > 1 && (
              <Btn label="Rename layers" run={() => openNames()}>
                <TextCursorInput trigger="auto" />
              </Btn>
            )}
            {jumpLabel && wireSource && (
              <Btn label={jumpLabel} run={jumpChoice}>
                <Cable trigger="auto" />
              </Btn>
            )}
            {canSequence && (
              <Btn label="Connect in order" run={openSequence}>
                <ListOrdered trigger="auto" />
              </Btn>
            )}
            {canReorder && (
              <Btn label="Reorder selection" run={openOrder}>
                {run.direction === 'grid' ? <Grid3X3 trigger="auto" /> : <ArrowRightLeft trigger="auto" />}
              </Btn>
            )}
            {canChange && (
              <Btn label="Change shape" run={openChange}>
                <Shapes trigger="auto" />
              </Btn>
            )}
            {flowStart && (
              <Btn label="Prototype from flow" run={previewFlow}>
                <Route trigger="auto" />
              </Btn>
            )}
            {flowStart && canEditChoices && (
              <Btn label="Edit choices" run={openChoices}>
                <ListTree trigger="auto" />
              </Btn>
            )}
            {canTrace && (
              <Btn label="Select connected" run={() => openTrace()}>
                <ConnectedIcon trigger="auto" />
              </Btn>
            )}
            {canFitText && (
              <Btn label="Fit text to shape" run={toggleFitText} active={fitting}>
                <LetterText trigger="auto" />
              </Btn>
            )}
            {stepSource && canRepeat(stepSource) && (
              <Btn label="Quick create" run={() => chooseNext(stepSource)}>
                <Plus trigger="auto" />
              </Btn>
            )}
            {extendSource && (
              <button
                data-extend-flow=""
                type="button"
                aria-label="Extend flow"
                title={'Extend flow · ' + shortcutLabel('Alt Shift J')}
                aria-keyshortcuts="Alt+Shift+J"
                onClick={extendFlow}
              >
                <ListPlus trigger="auto" />
              </button>
            )}
            {sibling && !ed && (
              <Btn label="Add sibling branch" run={addSibling}>
                <GitFork trigger="auto" />
              </Btn>
            )}
            {!locked && (
              <>
                {only?.kind === 'topic' && !ed && (
                  <>
                    <Btn label="Add child topic" run={() => topicAction('child')}>
                      <GitBranch trigger="auto" />
                    </Btn>
                    {only.branchOf && (
                      <Btn label="Add sibling topic" run={() => topicAction('sibling')}>
                        <Plus trigger="auto" />
                      </Btn>
                    )}
                    {topics.some((s) => s.branchOf === only.id) && (
                      <Btn
                        label={only.collapsed ? 'Expand branch' : 'Collapse branch'}
                        run={() => topicAction('fold')}
                      >
                        {only.collapsed ? <UnfoldVertical trigger="auto" /> : <FoldVertical trigger="auto" />}
                      </Btn>
                    )}
                    <Btn label="Arrange mind map" run={() => topicAction('layout')}>
                      <Network trigger="auto" />
                    </Btn>
                  </>
                )}
                {only?.kind === 'path' && (
                  <Btn
                    label={pathId === only.id ? 'Finish editing points' : 'Edit points'}
                    active={pathId === only.id}
                    run={() => {
                      editPath(pathId === only.id ? undefined : only.id);
                      setTool('select');
                    }}
                  >
                    <PenTool trigger="auto" />
                  </Btn>
                )}
                {only?.kind === 'image' && only.source && (
                  <Btn label="Crop image" run={() => crop(only)}>
                    <Crop trigger="auto" />
                  </Btn>
                )}
                {only && !ed && (
                  <Btn
                    label="Link to object"
                    run={() => {
                      panelTo('');
                      setTool('select');
                      link(only.id);
                    }}
                  >
                    <ArrowRight trigger="auto" />
                  </Btn>
                )}
                {only?.to && (
                  <Btn
                    label="Remove link"
                    run={() => set(only, { to: undefined, interaction: undefined, condition: undefined })}
                  >
                    <Unlink trigger="auto" />
                  </Btn>
                )}
                {canText && (
                  <>
                    {ed && (
                      <select
                        aria-label="Font family"
                        value={only.font || 'Helvetica'}
                        onChange={(e) => patch({ font: e.target.value as Shape['font'] })}
                      >
                        {['Helvetica', 'Georgia', 'monospace'].map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    )}
                    {ed && range[0] !== range[1] ? (
                      <>
                        {(
                          [
                            ['bold', Bold],
                            ['italic', Italic],
                            ['underline', Underline],
                            ['strike', Strikethrough],
                          ] as const
                        ).map(([key, Icon]) => (
                          <button
                            key={key}
                            className={hasMark(key) ? 'pr-active' : ''}
                            title={key}
                            aria-label={
                              key === 'strike' ? 'Strikethrough' : key[0].toUpperCase() + key.slice(1)
                            }
                            aria-pressed={hasMark(key)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => formatSelection(key)}
                          >
                            <Icon trigger="auto" />
                          </button>
                        ))}
                      </>
                    ) : (
                      <Btn label="Bold" active={!!only.bold} run={() => patch({ bold: !only.bold })}>
                        <Bold trigger="auto" />
                      </Btn>
                    )}
                    {only.textStyle && (
                      <button
                        className="pr-type-link"
                        title="Linked typography. Edit or detach in Properties."
                        aria-label="Linked text style"
                        onClick={toggle('properties')}
                      >
                        {all.textStyles?.find((t) => t.id === only.textStyle)?.name}
                      </button>
                    )}
                    <Btn label="Decrease font size" run={() => sizeText(-2)}>
                      <Minus trigger="auto" />
                    </Btn>
                    <input
                      key={only.size}
                      aria-label="Font size"
                      title={
                        displayedLabel
                          ? 'Maximum font size. Displayed at ' +
                            Number(displayedLabel.size.toFixed(1)) +
                            ' px.'
                          : undefined
                      }
                      inputMode="numeric"
                      defaultValue={only.size}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      onBlur={(e) => {
                        const n = Number(e.target.value);
                        if (Number.isFinite(n) && n >= 6 && n <= 300) patch({ size: n });
                        else e.target.value = String(only.size);
                      }}
                    />
                    <Btn label="Increase font size" run={() => sizeText(2)}>
                      <Plus trigger="auto" />
                    </Btn>
                    <Btn
                      label="Text alignment"
                      run={() =>
                        patch({
                          align: only.align === 'left' ? 'center' : only.align === 'right' ? 'left' : 'right',
                        })
                      }
                    >
                      {only.align === 'left' ? (
                        <AlignLeft trigger="auto" />
                      ) : only.align === 'right' ? (
                        <AlignRight trigger="auto" />
                      ) : (
                        <AlignCenter trigger="auto" />
                      )}
                    </Btn>
                  </>
                )}
                {sticky && (
                  <select
                    aria-label="Sticky size"
                    value={Object.entries(noteSizes).find(([, w]) => w === only.width)?.[0] ?? ''}
                    onChange={(e) => {
                      const w = noteSizes[e.target.value as keyof typeof noteSizes];
                      if (w) patch({ width: w, height: w });
                    }}
                  >
                    <option value="" disabled>
                      Size
                    </option>
                    {Object.keys(noteSizes).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                )}
                {canGrid && (
                  <Btn label="Layout grids" run={openLayoutGrids}>
                    <Grid3X3 trigger="auto" />
                  </Btn>
                )}
                {only?.kind === 'frame' && (
                  <select
                    aria-label="Frame layout"
                    value={only.layout || 'free'}
                    onChange={(e) => set(only, { layout: e.target.value as Shape['layout'] })}
                  >
                    {['free', 'horizontal', 'vertical', 'grid'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                )}
                {only?.kind !== 'image' && only?.kind !== 'table' && (
                  <Btn label="Color" run={toggle('color')} active={panel === 'color'}>
                    <span
                      className="pr-dot"
                      style={{ background: focused.outline ? 'transparent' : paint }}
                    />
                  </Btn>
                )}
                {only &&
                  !ed &&
                  [
                    'rect',
                    'ellipse',
                    'diamond',
                    'triangle',
                    'polygon',
                    'star',
                    'chevron',
                    'callout',
                    'compound',
                  ].includes(only.kind) && (
                    <>
                      <label className="pr-color" title="Stroke color">
                        <input
                          type="color"
                          aria-label="Stroke color"
                          value={only.ink}
                          onChange={(e) => patch({ ink: e.target.value })}
                        />
                        <span className="pr-dot" style={{ background: only.ink }} />
                      </label>
                      <Btn
                        label="Toggle fill"
                        active={!only.outline}
                        run={() => patch({ outline: !only.outline })}
                      >
                        <SlidersHorizontal trigger="auto" />
                      </Btn>
                    </>
                  )}
                {canArrange && (
                  <>
                    {canCombine(picked) && (!container?.layout || container.layout === 'free') && (
                      <Btn label="Combine shapes" active={panel === 'combine'} run={toggle('combine')}>
                        <Combine trigger="auto" />
                      </Btn>
                    )}
                    <Btn
                      label="Arrange grid"
                      disabled={!!container?.layout && container.layout !== 'free'}
                      run={() => {
                        const changes = gridSelection(picked);
                        if (changes.length) board.edit(changes);
                      }}
                    >
                      <Grid2X2 trigger="auto" />
                    </Btn>
                    <Btn label="Arrange flow" disabled={!canLayout} run={openLayout}>
                      <GitFork trigger="auto" />
                    </Btn>
                    <Btn
                      label={picked[0].group ? 'Ungroup' : 'Group'}
                      run={() => board.edit(makeGroup(picked, !!picked[0].group))}
                    >
                      {picked[0].group ? <Ungroup trigger="auto" /> : <Group trigger="auto" />}
                    </Btn>
                  </>
                )}
                {only?.table && (
                  <>
                    <Btn label="Focus table" run={() => focusTable(only.id)}>
                      <Table2 trigger="auto" />
                    </Btn>
                    <Btn
                      label="Add row"
                      disabled={only.table.rowCount >= 1000}
                      run={() => set(only, resizeTable(only, growTable(only.table!, 'row')))}
                    >
                      <Rows3 trigger="auto" />
                    </Btn>
                    <Btn
                      label="Add column"
                      disabled={only.table.columns.length >= 100}
                      run={() => set(only, resizeTable(only, growTable(only.table!, 'column')))}
                    >
                      <Columns3 trigger="auto" />
                    </Btn>
                  </>
                )}
                {only?.table && (
                  <Btn
                    label="Download CSV"
                    run={() => download(new Blob([tableCSV(only.table!)]), name + '.csv')}
                  >
                    <Download trigger="auto" />
                  </Btn>
                )}
                <em />
                <Btn label="Arrange" run={toggle('order')}>
                  <Layers trigger="auto" />
                </Btn>
                <Btn label="Duplicate" run={duplicate}>
                  <Copy trigger="auto" />
                </Btn>
                {canRepeatCopies && (
                  <Btn label="Repeat copies" run={openRepeat}>
                    <CopyPlus trigger="auto" />
                  </Btn>
                )}
                <Btn label="Delete" run={remove}>
                  <Trash2 trigger="auto" />
                </Btn>
              </>
            )}
            <Btn label={locked ? 'Unlock' : 'Lock'} run={lock}>
              {locked ? <LockOpen trigger="auto" /> : <Lock trigger="auto" />}
            </Btn>
          </SelectionBar>
        )}
      {panel === 'combine' && canCombine(picked) && (
        <div className="pr-pop pr-combine">
          <b>Combine shapes</b>
          <Action run={() => combine('union')}>Union</Action>
          <Action run={() => combine('difference')}>Subtract front</Action>
          <Action run={() => combine('intersection')}>Intersect</Action>
          <Action run={() => combine('xor')}>Exclude overlap</Action>
          <small>Curves become polygon outlines. Undo restores the original shapes.</small>
        </div>
      )}
      {panel === 'color' && focused && !locked && (
        <div
          className="pr-pop pr-palette"
          style={{
            left: Math.max(
              8,
              Math.min(size.width - 245, (limits.x + limits.width / 2 + cam.scrollX) * z - 110),
            ),
            top: Math.max(62, Math.min(size.height - 376, (limits.y + cam.scrollY) * z + 10)),
          }}
        >
          {!focused.instanceOf &&
            focused.style &&
            (!ed || focused.kind === 'text') &&
            all.styles?.some((v) => v.id === focused.style) && (
              <small className="pr-shared-color">
                Shared color · {board.query({ style: focused.style }).length} linked objects
              </small>
            )}
          <Swatches
            value={paint}
            choose={(c) => {
              color(c);
              panelTo('');
            }}
          />
          <div className="pr-row">
            {colors.slice(-2).map((c) => (
              <button
                key={c}
                aria-label={'Color ' + c}
                onClick={() => {
                  color(c);
                  panelTo('');
                }}
              >
                <span className="pr-dot" style={{ background: c }} />
              </button>
            ))}
            <input
              type="color"
              aria-label="Custom fill"
              value={paint}
              onChange={(e) => color(e.target.value)}
            />
            <code>{paint}</code>
          </div>
        </div>
      )}
      {linkPreview && !adjusting && (
        <QuickPins
          preview={linkPreview}
          view={cam}
          touch={touchTargets}
          freeze={freezePins}
          edit={startPoint}
          update={(key, point) => {
            setLinkRoute((route) => ({ ...route, [key]: point }));
            reportLink('');
          }}
        />
      )}
      {(panel === 'order' || menu) && (
        <div
          className="pr-pop pr-context"
          role={shapeMenu ? undefined : 'menu'}
          aria-label={shapeMenu ? undefined : 'Canvas actions'}
          // WebKit focuses the canvas ancestor on mouse down, before the menu receives its click.
          onMouseDown={
            shapeMenu
              ? (e) => {
                  if (!(e.target as HTMLElement).closest('input,select')) e.preventDefault();
                }
              : undefined
          }
          onKeyDownCapture={(e) => {
            if (!step || adjusting || pinView || e.nativeEvent.isComposing || (existing && !existing.current())) return;
            if (existing && linkPreview && e.altKey && !e.shiftKey && !e.metaKey && !e.ctrlKey &&
                (e.code === 'Digit5' || e.code === 'Digit6')) {
              e.preventDefault();
              e.stopPropagation();
              if (!e.repeat) startPoint(e.code === 'Digit5' ? 'fromPort' : 'toPort');
              return;
            }
            if (e.altKey && !e.shiftKey && !e.metaKey && !e.ctrlKey &&
                (e.code === 'Digit0' || e.code === 'Digit9' || (e.code === 'Digit8' && incomingStyle))) {
              e.preventDefault();
              e.stopPropagation();
              if (e.repeat) return;
              if (e.code === 'Digit9') swapQuickTips();
              else resetQuickLine(e.code === 'Digit8');
              return;
            }
            const patch = lineShortcut(e, linkRoute.dash);
            if (!patch) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat) return;
            setLinkRoute({ ...linkRoute, ...patch });
            reportLink('');
          }}
          onKeyDown={(e) => {
            if (!step || e.nativeEvent.isComposing || !(e.target instanceof HTMLSelectElement)) return;
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              if (existing) toggleExisting(false);
              else cancelContext();
            } else if (existing && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              if (!e.repeat && !linkError) connectExisting();
            }
          }}
          data-direction-picker={step?.side ? (size.height <= 620 ? 'short' : '') : undefined}
          data-next-shape={shapeMenu ? '' : undefined}
          data-point-edit={adjusting ? '' : undefined}
          data-quick-link={existing ? (size.width > 480 && size.height < 520 ? 'beside' : '') : undefined}
          data-drop-picker={
            step && !step.side
              ? step.autoPlace && size.height <= 520
                ? 'short'
                : size.width > 680 && size.height <= 480
                  ? 'landscape'
                  : ''
              : undefined
          }
          data-change-shape={changing ? '' : undefined}
          ref={(el) => {
            if (!el) return;
            if (pickerView) {
              el.style.left = pickerView.left + 'px';
              el.style.top = pickerView.top + 'px';
              return;
            }
            const y = menu?.y ?? (limits.y + cam.scrollY) * z;
            if (changing || (step && quickPreview)) {
              // Reserve the largest possible choice so hovering a tile never moves the menu.
              const inherit = step?.source.port && quickOrigin && canRepeat(quickOrigin);
              const origin = changing
                ? limits
                : step?.side
                  ? quickOrigin!
                  : {
                      width: Math.max(192, inherit ? quickOrigin.width : 0),
                      height: Math.max(192, inherit ? quickOrigin.height : 0),
                    };
              const center = changing
                ? { x: limits.x + limits.width / 2, y: limits.y + limits.height / 2 }
                : quickPreview!.point;
              const x = (center.x - origin.width / 2 + cam.scrollX) * z,
                top = (center.y - origin.height / 2 + cam.scrollY) * z;
              const w = origin.width * z,
                h = origin.height * z;
              const gap = 12,
                mx = size.width - el.offsetWidth - gap,
                my = size.height - el.offsetHeight - gap;
              const centerX = Math.max(gap, Math.min(mx, x + (w - el.offsetWidth) / 2));
              const centerY = Math.max(gap, Math.min(my, top + (h - el.offsetHeight) / 2));
              const candidates = [
                [x + w + gap, centerY],
                [x - el.offsetWidth - gap, centerY],
                [centerX, top + h + gap],
                [centerX, top - el.offsetHeight - gap],
              ];
              const side = menu?.step?.side;
              if (side && quickOrigin) {
                const first = connectionPort(quickOrigin, side).normal;
                const preferred =
                  Math.abs(first.x) > Math.abs(first.y) ? (first.x > 0 ? 0 : 1) : first.y > 0 ? 2 : 3;
                candidates.unshift(candidates[preferred]);
              }
              const fits = ([a, b]: number[]) => a >= gap && a <= mx && b >= gap && b <= my;
              const options = candidates.filter(fits);
              // Avoid covering the next step on a horizontal or vertical flow.
              // If every position is occupied, favor the edge farther from the selection.
              const away = [centerX, top + h / 2 < size.height / 2 ? Math.max(gap, my) : gap];
              let position = options[0];
              if (changing) {
                const free = [...options, [mx, centerY], [gap, centerY], [centerX, my], [centerX, gap]].find(
                  ([left, top]) =>
                    fits([left, top]) &&
                    !scene.some((s) => {
                      if (!shown(s) || s.kind === 'frame') return false;
                      const b = rotatedBounds(s);
                      const x = (b.x + cam.scrollX) * z,
                        y = (b.y + cam.scrollY) * z;
                      return (
                        x < left + el.offsetWidth + gap &&
                        y < top + el.offsetHeight + gap &&
                        x + b.width * z > left - gap &&
                        y + b.height * z > top - gap
                      );
                    }),
                );
                position = free ?? position ?? away;
              }
              if (step && !side && quickOrigin) {
                const source = rotatedBounds(quickOrigin);
                const sx = (source.x + cam.scrollX) * z,
                  sy = (source.y + cam.scrollY) * z;
                const dest = { left: x, top, right: x + w, bottom: top + h };
                const clear = ([a, b]: number[], rect: typeof dest) =>
                  a >= rect.right + gap ||
                  a + el.offsetWidth + gap <= rect.left ||
                  b >= rect.bottom + gap ||
                  b + el.offsetHeight + gap <= rect.top;
                const edges = [
                  [gap, centerY],
                  [mx, centerY],
                  [centerX, gap],
                  [centerX, my],
                ].filter((p) => fits(p) && clear(p, dest));
                const start = {
                  left: sx,
                  top: sy,
                  right: sx + source.width * z,
                  bottom: sy + source.height * z,
                };
                position =
                  [...options, ...edges].find((p) => clear(p, start)) ?? position ?? edges[0] ?? away;
              }
              const [left, y] = position ?? [centerX, centerY];
              el.style.left = left + 'px';
              el.style.top = y + 'px';
              return;
            }
            if (menu?.step) {
              el.style.left =
                Math.max(
                  8,
                  menu.x + el.offsetWidth + 20 > size.width
                    ? Math.min(size.width - el.offsetWidth - 8, menu.x - el.offsetWidth - 12)
                    : menu.x + 12,
                ) + 'px';
            }
            el.style.top =
              Math.max(
                8,
                Math.min(
                  size.height - el.offsetHeight - 8,
                  y + el.offsetHeight + 8 > size.height ? y - el.offsetHeight : y,
                ),
              ) + 'px';
          }}
          style={{
            left: Math.max(8, Math.min(size.width - 294, menu?.x ?? (limits.x + cam.scrollX) * z)),
            top: Math.max(8, Math.min(size.height - 15, menu?.y ?? (limits.y + cam.scrollY) * z)),
          }}
        >
          <ActionMenu.Provider value={true}>
            {step && (
              <div className="pr-quick-label">
                {hasQuickLabel ? (
                  <input
                    ref={labelInput}
                    type="text"
                    aria-label="New connector label"
                    title={existing ? undefined : 'Connector label · L'}
                    aria-keyshortcuts={existing ? undefined : 'L'}
                    aria-invalid={!labelValid}
                    aria-describedby={labelValid ? undefined : arrow + '-quick-limit'}
                    placeholder={
                      existing ? 'Connector label' : quickOrigin?.kind === 'note' ? 'Link notes' : 'Label'
                    }
                    value={quickLabel}
                    onChange={(e) => {
                      labelQuick(e.currentTarget.value);
                      reportLink('');
                    }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        if (existing) toggleExisting(false);
                        else cancelContext();
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (existing)
                          root.current
                            ?.querySelector<HTMLInputElement>('[data-quick-link] [role=combobox]')
                            ?.focus();
                        else if (labelValid && !e.repeat)
                          root.current
                            ?.querySelector<HTMLElement>('[data-kind-choice="' + quickKind + '"]')
                            ?.focus({ preventScroll: true });
                      }
                    }}
                  />
                ) : (
                  <span className="pr-step-title">Connector</span>
                )}
                {!existing && (
                  <QuickPath
                    value={linkRoute.routing}
                    change={(routing) => setLinkRoute({ ...linkRoute, routing })}
                  />
                )}
                <QuickPattern
                  value={linkRoute.dash}
                  reset={() => resetQuickLine(false)}
                  restore={incomingStyle ? () => resetQuickLine(true) : undefined}
                  swap={swapQuickTips}
                  change={(dash) => {
                    setLinkRoute({ ...linkRoute, dash });
                    reportLink('');
                  }}
                />
                {hasQuickLabel && !labelValid && !existing && (
                  <small id={arrow + '-quick-limit'} role="alert">
                    Use 25 characters or fewer.
                  </small>
                )}
              </div>
            )}
            {adjusting && (
              <PointFields
                end={adjusting.key}
                point={linkRoute[adjusting.key]!}
                update={(point) => setLinkRoute({ ...linkRoute, [adjusting.key]: point })}
                done={endPoint}
              />
            )}
            {existing && (
              <QuickLinkPicker
                review={existing}
                editPoint={startPoint}
                route={linkRoute}
                changeRoute={(route) => {
                  setLinkRoute(route);
                  reportLink('');
                }}
                destination={destination}
                choose={pickDestination}
                labelErrorId={labelValid ? undefined : arrow + '-quick-limit'}
                error={linkError || (quickLink && !quickLink.ok ? quickLink.reason : undefined)}
                enabled={!!linkPreview}
                submit={connectExisting}
                back={() => toggleExisting(false)}
                reload={() => toggleExisting(true)}
              />
            )}
            {layoutPicker && (
              <div
                className="pr-layout-slot"
                role="status"
                title={layoutPicker.review.plan.reason || undefined}
              >
                {slot && layoutDraft
                  ? (slot.order === 'before' ? 'Before' : 'After') + ' · Step ' + slot.slot + ' of ' + slot.slots
                  : 'Position unavailable · Review options'}
              </div>
            )}
            {shapeMenu && !existing && (
              <div
                className="pr-shape-commands"
                role="menu"
                aria-label={changing ? 'Change shape' : 'Connect to new shape'}
              >
                {changing && (
                  <div className="pr-step-title" aria-hidden="true">
                    {changing.ids.size === 1 ? 'Change shape' : 'Change ' + changing.ids.size + ' shapes'}
                  </div>
                )}
                {changing?.variable && <p className="pr-kind-hint">Only these shapes can show a variable.</p>}
                <div className="pr-quick-choices">
                  {choices.map(([kind, name, Icon, key]) => (
                    <button
                      type="button"
                      role="menuitem"
                      key={kind}
                      aria-label={name}
                      title={name + ' · ' + key}
                      data-kind-choice={kind}
                      aria-current={changing?.original === kind ? 'true' : undefined}
                      onPointerMove={(e) => {
                        // Only real pointer movement should take over from keyboard navigation.
                        if (
                          e.pointerType !== 'touch' &&
                          e.currentTarget !== document.activeElement &&
                          labelInput.current !== document.activeElement
                        )
                          e.currentTarget.focus({ preventScroll: true });
                      }}
                      onFocus={() => previewKind(kind)}
                      onClick={() => chooseKind(kind)}
                    >
                      <Icon trigger="auto" />
                      <span>{name}</span>
                      {changing?.original === kind && (
                        <Check trigger="parent" className="pr-current-shape" aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
                {menu?.step?.side && (
                  <div className="pr-quick-directions" role="group" aria-label="Direction">
                    {connectionSides.map((side, i) => (
                      <button
                        type="button"
                        key={side}
                        role="menuitemradio"
                        aria-label={'Create to ' + side}
                        title={'Create to ' + side}
                        aria-checked={menu.step?.side === side}
                        onClick={() => {
                          if (!menu.step) return;
                          const origin = ids.get(menu.step.source.id);
                          if (origin && canRepeat(origin)) chooseNext(origin, side);
                        }}
                      >
                        <ArrowRight trigger="auto" style={{ transform: 'rotate(' + (i - 1) * 90 + 'deg)' }} />
                      </button>
                    ))}
                  </div>
                )}
                <hr />
                {hasQuickLabel && (
                  <Action run={() => toggleExisting(true)} hint="E">
                    Use existing
                  </Action>
                )}
                <Action run={cancelContext} hint="Esc">
                  Cancel
                </Action>
              </div>
            )}
            {menu?.wireChoices && !shapeMenu && !picked.length && (
              <>
                <div className="pr-context-title">Choose a connector</div>
                {menu.wireChoices.map((choice) => (
                  <Action
                    key={choice.id}
                    run={() => {
                      chooseWire(choice.id);
                      context(undefined);
                      root.current?.focus({ preventScroll: true });
                    }}
                  >
                    {choice.label}
                  </Action>
                ))}
                <hr />
                <Action run={() => context(undefined)} hint="Esc">
                  Cancel
                </Action>
              </>
            )}
            {menu && !menu.wireChoices && !shapeMenu && !picked.length && (
              <>
                <Action
                  run={async () => {
                    context(undefined);
                    if (cached.current.shapes.length)
                      pasteItems(cached.current, {
                        x: menu.x / z - cam.scrollX,
                        y: menu.y / z - cam.scrollY,
                      });
                    else
                      try {
                        const text = await navigator.clipboard.readText();
                        if (text)
                          insert([
                            shape('text', menu.x / z - cam.scrollX, menu.y / z - cam.scrollY, { text }),
                          ]);
                      } catch {
                        tell('Paste using Ctrl or ⌘ V');
                      }
                  }}
                  hint="Ctrl V"
                >
                  <Clipboard trigger="auto" />
                  Paste
                </Action>
                <Action
                  run={() => {
                    select(doc.shapes.map((s) => s.id));
                    context(undefined);
                  }}
                  hint="Ctrl A"
                >
                  Select all
                </Action>
                <hr />
                <Action run={() => atMenu('text')}>Add text</Action>
                <Action run={() => atMenu('note')}>Add sticky note</Action>
                <Action
                  run={() => openBulk({ x: menu.x / z - cam.scrollX, y: menu.y / z - cam.scrollY })}
                  hint="Alt Shift Z"
                >
                  Bulk create
                </Action>
                <hr />
                <Action run={showGrid}>
                  Grid <ChevronRight trigger="parent" />
                </Action>
                <Action
                  checked={snap === 'objects'}
                  run={() => changeSnap(snap === 'objects' ? 'off' : 'objects')}
                >
                  Snap to objects
                </Action>
                <Action checked={dimensions} run={() => showSize(!dimensions)}>
                  Object dimensions
                </Action>
                <Action run={fitAll} hint="Alt 1">
                  Fit to screen
                </Action>
                <hr />
                <Action run={() => copyPicture(true)} hint="Ctrl Shift C">
                  Copy as image (PNG)
                </Action>
                <Action run={() => copyPicture(false)}>Copy as SVG</Action>
              </>
            )}
            {!shapeMenu && picked.length > 0 && (
              <>
                {menu && (
                  <>
                    <Action
                      run={() => {
                        cached.current = fragment();
                        navigator.clipboard
                          ?.writeText(cached.current.shapes.map((s) => s.text).join('\n'))
                          .catch(() => {});
                        context(undefined);
                      }}
                      hint="Ctrl C"
                    >
                      Copy
                    </Action>
                    {canFitText && (
                      <Action run={toggleFitText} hint="Alt Shift F" checked={fitting}>
                        Fit text to shape
                      </Action>
                    )}
                    {canReorder && (
                      <Action hint="Alt Shift O" run={openOrder}>
                        Reorder selection
                      </Action>
                    )}
                    {canSequence && (
                      <Action hint="Alt Shift I" run={openSequence}>
                        Connect in order
                      </Action>
                    )}
                    {canLayout && (
                      <Action hint="Alt Shift A" run={openLayout}>
                        Arrange flow
                      </Action>
                    )}
                    {canTrace && (
                      <Action hint="Alt Shift R" run={() => openTrace()}>
                        Select connected
                      </Action>
                    )}
                    {canChange && (
                      <Action run={openChange} hint="Alt Shift S">
                        <Shapes trigger="auto" />
                        Change shape
                      </Action>
                    )}
                    {adjacent.length > 0 && (
                      <Action run={insertBetween} hint="Alt Shift Enter">
                        <BetweenHorizontalStart trigger="auto" />
                        Insert between steps
                      </Action>
                    )}
                    {stepSource && (
                      <Action run={nextStep} hint="Alt Shift N">
                        <MoveUpRight trigger="auto" />
                        Connect to new shape
                      </Action>
                    )}
                    {extendSource && (
                      <Action run={extendFlow} hint="Alt Shift J">
                        <ListPlus trigger="auto" />
                        Extend flow
                      </Action>
                    )}
                    {menu.layers.length > 1 && (
                      <Action
                        run={() => {
                          setUnderPointer(menu.layers);
                          context(undefined);
                          panelTo('point-layers');
                        }}
                      >
                        Select layer
                      </Action>
                    )}
                    <Action disabled={!only} run={copyAppearance} hint="Ctrl Alt C">
                      Copy style
                    </Action>
                    <Action disabled={!canPasteStyle} run={pasteAppearance} hint="Ctrl Alt V">
                      Paste style
                    </Action>
                    {canMatch && (
                      <Action run={openSimilar} hint="Ctrl Alt A">
                        Select similar
                      </Action>
                    )}
                    {matchActions.map(({ label, run }) => (
                      <Action key={label} run={run}>
                        {label}
                      </Action>
                    ))}
                    {commands
                      ?.filter((c) => c.contextMenu)
                      .map((c) => (
                        <Action
                          key={c.id}
                          disabled={c.enabled ? !c.enabled(ctx) : false}
                          run={() => runCommand(c.id)}
                        >
                          {c.label}
                        </Action>
                      ))}
                    <Action run={() => copyPicture(true)} hint="Ctrl Shift C">
                      Copy as image (PNG)
                    </Action>
                    <Action run={() => copyPicture(false)}>Copy as SVG</Action>
                    <Action disabled={locked} run={duplicate} hint="Ctrl D">
                      Duplicate
                    </Action>
                    {canAlign && (
                      <Action run={openAlignment} hint="Alt Shift V">
                        Alignment tools
                      </Action>
                    )}
                    {canMatchSize && (
                      <Action hint="Alt Shift Q" run={openMatchSize}>
                        Match size
                      </Action>
                    )}
                    {canName && (
                      <Action run={() => openNames()} hint="Alt Shift X">
                        Rename layers
                      </Action>
                    )}
                    {canRepeatCopies && (
                      <Action run={openRepeat} hint="Alt Shift M">
                        Repeat copies
                      </Action>
                    )}
                    {canMoveStep && (
                      <Action run={openStepMove} hint="Alt Shift E">
                        <MoveStepIcon trigger="auto" />
                        Move step
                      </Action>
                    )}
                    {canReconnect && (
                      <Action run={openRemoval} hint="Shift Delete">
                        <GitMerge trigger="auto" />
                        Remove and reconnect
                      </Action>
                    )}
                    <Action disabled={locked} run={remove} hint="Delete">
                      Delete
                    </Action>
                    <hr />
                  </>
                )}
                {!locked && (
                  <>
                    {canArrange && (
                      <Action
                        run={() => {
                          board.edit(makeGroup(picked, !!picked[0].group));
                          context(undefined);
                          panelTo('');
                        }}
                        hint="Ctrl G"
                      >
                        {picked[0].group ? 'Ungroup' : 'Group selection'}
                      </Action>
                    )}
                    {canEditChoices && (
                      <Action hint="Alt Shift T" run={openChoices}>
                        <ListTree trigger="auto" />
                        Edit choices
                      </Action>
                    )}
                    {flowStart && (
                      <Action run={previewFlow} hint="Alt Shift P">
                        <Route trigger="auto" />
                        Prototype from flow
                      </Action>
                    )}
                    {canPrototype(picked, ids) && <Action run={createPrototype}>Create prototype</Action>}
                    {canDesign && (
                      <Action run={openDesign} hint="Shift H">
                        Use frame design
                      </Action>
                    )}
                    {designRoot && (
                      <Action run={compareStyles} hint="Ctrl Alt L">
                        Compare screen styles
                      </Action>
                    )}
                    {designRoot && (
                      <Action run={reviewLayers} hint="Alt Shift L">
                        Review design layers
                      </Action>
                    )}
                    {storyFrame && (
                      <Action run={reviewFromNotes} hint="Shift F">
                        {reviewLabel}
                      </Action>
                    )}
                    {canMoveFrame && <Action run={openFrameMove} hint="Alt M">Move to frame</Action>}
                    {canWrap && <Action run={() => wrapFrame(false)}>Create frame</Action>}
                    {canAutoLayout && (
                      <Action hint="Shift A" run={() => wrapFrame(true)}>
                        Add auto layout
                      </Action>
                    )}
                    {canGrid && (
                      <Action run={openLayoutGrids} hint="Alt G">
                        Layout grids
                      </Action>
                    )}
                    {only?.kind === 'frame' && (
                      <Action
                        run={() => {
                          select(unframe(board, only.id));
                          panelTo('');
                          context(undefined);
                        }}
                      >
                        Remove frame only
                      </Action>
                    )}
                    <Action run={() => order(true, true)}>Bring to front</Action>
                    <Action run={() => order(true, false)} hint="Ctrl ]">
                      Bring forward
                    </Action>
                    <Action run={() => order(false, false)} hint="Ctrl [">
                      Send backward
                    </Action>
                    <Action run={() => order(false, true)}>Send to back</Action>
                    {only && only.kind !== 'frame' && (
                      <Action
                        run={() => {
                          set(only, { angle: only.angle + Math.PI / 12 });
                          context(undefined);
                          panelTo('');
                        }}
                      >
                        Rotate 15 degrees
                      </Action>
                    )}
                    <hr />
                  </>
                )}
                <Action
                  run={() => {
                    lock();
                    panelTo('');
                  }}
                  hint="Ctrl Shift L"
                >
                  {locked ? 'Unlock' : 'Lock'}
                </Action>
              </>
            )}
          </ActionMenu.Provider>
        </div>
      )}
      {moveLine && (
        <div className="pr-toast pr-step-drop" role="status">
          Release to review move{!touchTargets && ' · Shift to move only'}
        </div>
      )}
      {highlightedFlow && (
        <div className="pr-toast pr-step-drop" role="status">
          Release to review flow{!touchTargets && ' · Shift to move only'}
        </div>
      )}
      {stepDrop && (
        <div className="pr-toast pr-step-drop" role="status">
          {stepDrop.review ? 'Release to review placement' : 'Release to insert step'}
          {!touchTargets && ' · Shift to move only'}
        </div>
      )}
      {(armed || port || tool === 'connect' || message) && (
        <div className="pr-toast" role="status">
          {message ||
            (armed || port ? 'Choose a destination · Esc to cancel' : 'Select a source, then a destination')}
        </div>
      )}
      {cropping && (
        <CropDialog
          image={cropping}
          close={() => crop(undefined)}
          apply={(value) => {
            const current = board.get().shapes.find((s) => s.id === cropping.id);
            if (
              !current ||
              current.locked ||
              lockedBy(current) ||
              current.source !== cropping.source ||
              current.width !== cropping.width ||
              current.height !== cropping.height ||
              JSON.stringify(current.crop) !== JSON.stringify(cropping.crop)
            )
              tell('Image changed. Reopen crop to try again.');
            else
              set(current, {
                crop: value.crop,
                x: current.x + (current.width - value.width) / 2,
                y: current.y + (current.height - value.height) / 2,
                width: value.width,
                height: value.height,
              });
            crop(undefined);
          }}
        />
      )}
      {incoming && (
        <PageImport
          data={incoming.data}
          close={() => requestPage(undefined)}
          choose={(page) => {
            requestPage(undefined);
            if (current.id !== incoming.destination) {
              tell('Page changed. Import again on the desired page.');
              return;
            }
            insertPage(incoming.data, page, incoming.at);
          }}
        />
      )}
      {play && (
        <Player
          theme={theme}
          scene={play.preview ? projectScene(play.preview.data.shapes) : [...scene, ...wires]}
          variables={play.preview ? play.preview.data.variables : all.variables}
          inspectVariables={!play.preview}
          initial={play.preview?.initial ?? play.start}
          flowOnly={play.preview?.flowOnly}
          layerKeys={play.preview?.layerKeys}
          components={play.preview ? undefined : components}
          onClose={(target) => {
            show(undefined);
            if (target) fit([target]);
          }}
        />
      )}
      </div>
      <div
        ref={sideRef}
        className="pr-sidebar"
        role={side ? 'complementary' : undefined}
        aria-label={side ? 'Board tools' : undefined}
        tabIndex={side ? -1 : undefined}
        onKeyDown={(e) => {
          if (!side || e.nativeEvent.isComposing || e.defaultPrevented) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closeSide();
          }
        }}
      >
      {panel === 'comments' && (
        <DiscussionPanel
          key={discussion?.id ?? (discussion ? 'draft' : 'list')}
          page={current.id}
          items={comments}
          active={activeDiscussion}
          drafts={commentDrafts.current}
          back={() => discuss(undefined)}
          target={anchorId ? ids.get(anchorId) : undefined}
          move={(root) => {
            mode('comment');
            movePin(root.id);
          }}
          detach={() => {
            if (!activeDiscussion) return;
            const location = commentLocation(openThread ?? activeDiscussion);
            if (openThread) board.update(openThread.id, location);
            else discuss(location);
          }}
          board={board}
          close={closeSide}
          add={() => mode('comment')}
          open={(s) => {
            discuss({ id: s.id, x: s.x, y: s.y });
            if (!discussion) focusAt(s.x, s.y);
          }}
        />
      )}
      {panel === 'properties' && picked.length > 0 && (
        <Inspector
          layoutGrids={canGrid ? openLayoutGrids : undefined}
          canPosition={canPosition}
          moveToFrame={canMoveFrame ? openFrameMove : undefined}
          matchSize={canMatchSize ? openMatchSize : undefined}
          align={canAlign ? applyAlignment : undefined}
          openAlignment={canAlign ? openAlignment : undefined}
          previewColors={previewColors}
          onPaletteOpen={setPaletteOpen}
          displayed={pickedScene[0]}
          createPrototype={canPrototype(picked, ids) ? createPrototype : undefined}
          openDesign={canDesign ? openDesign : undefined}
          previewFlow={flowStart ? previewFlow : undefined}
          reviewLabel={reviewLabel}
          sourceLabel={sourceLabel}
          compareStyles={designRoot ? compareStyles : undefined}
          reviewLayers={designRoot ? reviewLayers : undefined}
          reviewStory={storyFrame ? reviewFromNotes : undefined}
          selectSources={selectSourceNotes}
          linkCopy={(id) => {
            try {
              const next = linkedFrame(board.get(), id);
              if (!importItems(next.edits)) return;
              const pair = projectScene(board.get().shapes).filter(
                (s) => s.id === next.source || s.id === next.target,
              );
              fit(pair);
              select([next.target]);
              tell('Linked both screens. Edit the new frame and choose Present.');
            } catch {
              tell('Could not link a copy. Check the selection and available board space.');
            }
          }}
          showCluster={() => {
            panelTo('');
            fit(
              projectScene(board.get().shapes.filter((s) => (s.page ?? firstSheet.id) === current.id)).filter(
                (s) => selection.has(s.id),
              ),
            );
          }}
          reveal={reveal}
          revealVariant={(id) => {
            const found = reveal(id);
            if (found) panelTo('properties');
            return found;
          }}
          ctx={ctx}
          extensions={extensions}
          close={closeSide}
        />
      )}
      {panel === 'library' && (
        <ComponentLibrary
          board={board}
          reveal={reveal}
          close={closeSide}
          insertGroup={(id) => {
            try {
              insert(instantiateGroup(board, id, ctx.center.x, ctx.center.y, ctx.page));
            } catch {
              tell('Cannot insert the group. Check the source and available board space.');
            }
          }}
          insert={(master) => {
            const s = instantiate(master, ctx.center.x, ctx.center.y, ctx.page);
            insert([place(s)]);
          }}
        />
      )}
      {panel === 'pages' && (
        <div className="pr-pop pr-pages">
          <header><b>Pages</b><Btn label="Close pages" run={closeSide}><X trigger="auto" /></Btn></header>
          {pages.map((p, index) => (
            <div key={p.id} className="pr-row">
              {confirmPage === p.id ? (
                <>
                  <span>Delete {p.name}?</span>
                  <Action run={() => askDelete(undefined)}>Cancel</Action>
                  <Action
                    run={() => {
                      const next = deletePage(board, p.id);
                      if (current.id === p.id) pageTo(next.id);
                      askDelete(undefined);
                    }}
                  >
                    Delete page
                  </Action>
                </>
              ) : sheetName === p.id ? (
                <input
                  aria-label="Page name"
                  autoFocus
                  defaultValue={p.name}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (name && name !== p.name && e.target.dataset.cancel !== 'yes')
                      board.edit(
                        [],
                        [],
                        undefined,
                        pages.map((v) => (v.id === p.id ? { ...v, name } : v)),
                      );
                    rename(undefined);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.currentTarget.dataset.cancel = 'yes';
                      rename(undefined);
                    } else if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
              ) : (
                <>
                  <Action run={() => pageTo(p.id)} checked={p.id === current.id}>
                    {p.name}
                  </Action>
                  <Btn label={'Rename ' + p.name} run={() => rename(p.id)}>
                    <Pencil trigger="auto" />
                  </Btn>
                  <Btn
                    label={'Duplicate ' + p.name}
                    disabled={pages.length >= 1000}
                    run={() => pageTo(duplicatePage(board, p.id).id)}
                  >
                    <Copy trigger="auto" />
                  </Btn>
                  <Btn
                    label={'Move ' + p.name + ' up'}
                    disabled={!index}
                    run={() => movePage(board, p.id, index - 1)}
                  >
                    <ChevronUp trigger="parent" />
                  </Btn>
                  <Btn
                    label={'Move ' + p.name + ' down'}
                    disabled={index === pages.length - 1}
                    run={() => movePage(board, p.id, index + 1)}
                  >
                    <ChevronDown trigger="parent" />
                  </Btn>
                  <Btn label={'Delete ' + p.name} disabled={pages.length === 1} run={() => askDelete(p.id)}>
                    <Trash2 trigger="auto" />
                  </Btn>
                </>
              )}
            </div>
          ))}
          <hr />
          <Action run={addPage} disabled={pages.length >= 1000}>
            <Plus trigger="auto" />
            Add page
          </Action>
        </div>
      )}
      {panel === 'navigation' && (
        <NavigationMenu
          close={closeSide}
          rulers={rulers}
          layoutVisible={layoutVisible}
          toggleLayout={toggleLayout}
          toggleRulers={toggleRulers}
          openGuides={() => openGuides()}
          {...{ grid, changeGrid, snap, changeSnap, dimensions, overview }}
          workspace={all.paper ? undefined : workspace}
          changeWorkspace={changeWorkspace}
          showSize={() => showSize(!dimensions)}
          toggleMap={() => {
            toggleMap(!overview);
            panelTo('');
          }}
          zoom={(v) => {
            zoom(v / z);
            panelTo('');
          }}
          currentZoom={z}
          fitSelection={
            pickedScene.length || wireSelection.length
              ? () => {
                  follow(undefined);
                  focusSelection();
                  panelTo('');
                }
              : undefined
          }
          fit={fitAll}
          fullscreen={full}
          hideInterface={() => setInterfaceVisible(false)}
        />
      )}
      {panel === 'export' && (
        <div className="pr-pop pr-export">
          <header><b>Export</b><Btn label="Close export" run={closeSide}><X trigger="auto" /></Btn></header>
          <button onClick={saveNative}>Save .foldot</button>
          {all.shapes.some((s) => s.sourceWire) && (
            <button
              onClick={() => {
                const graph = board.graph();
                graph.relations = graph.relations.filter((r) => r.kind !== 'sourceWire');
                download(
                  new Blob([JSON.stringify(graph)], { type: 'application/json' }),
                  name + '-compatible.foldot',
                );
              }}
            >
              Save without choice links
            </button>
          )}
          {picked.length > 0 && (
            <button
              onClick={() => {
                const part = pageFragment(
                  all,
                  current.id,
                  picked.map((s) => s.id),
                );
                if (!part.shapes.length) {
                  tell('No visible objects to export.');
                  return;
                }
                download(
                  new Blob([JSON.stringify(toGraph(part))], { type: 'application/json' }),
                  name + '-selection.foldot',
                );
              }}
            >
              Selection .foldot
            </button>
          )}
          {(onExportHTML || onExportPresentation) && <hr />}
          {onExportHTML && (
            <div className="pr-handoff">
              <button aria-describedby={arrow + '-source-info'} onClick={() => onExportHTML(all)}>
                Editable HTML
              </button>
              <small id={arrow + '-source-info'}>
                Full board, including hidden layers and comments. Edit offline and save a copy.
              </small>
            </div>
          )}
          {onExportPresentation && (
            <PresentationExport
              key={current.id}
              board={board}
              review={(frameId, exportTrigger) => reviewStory({ frameId, exportTrigger })}
              data={all}
              page={current.id}
              frames={frames}
              selected={selectedFrame}
              preview={(preview) => show({ preview })}
              download={onExportPresentation}
            />
          )}
          <hr />
          <label>
            PNG scale
            <select
              aria-label="PNG scale"
              value={pictureScale}
              onChange={(e) => setPictureScale(Number(e.target.value))}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={usePaper} onChange={(e) => includePaper(e.target.checked)} />
            Include canvas color
          </label>
          <small>PNG and SVG · PNG up to 4096 px</small>
          {picked.length > 0 && (
            <>
              <button disabled={exporting} onClick={() => downloadPicture(false, true)}>
                Selection SVG
              </button>
              <button disabled={exporting} onClick={() => downloadPicture(true, true)}>
                Selection PNG
              </button>
            </>
          )}
          <button disabled={exporting} onClick={() => downloadPicture(false)}>
            Export SVG
          </button>
          <button disabled={exporting} onClick={() => downloadPicture(true)}>
            Export PNG
          </button>
          {exporters?.map((exporter) => (
            <button
              key={exporter.label}
              disabled={exporting}
              onClick={async () => {
                exportBusy(true);
                try {
                  await exporter.run({
                    scene: exportWidgets([...scene.filter(shown), ...wires], extensions),
                    frames,
                    title: name,
                  });
                } catch {
                  tell('Export failed. Try a smaller board.');
                } finally {
                  exportBusy(false);
                }
              }}
            >
              {exporting ? 'Exporting…' : exporter.label}
            </button>
          ))}
        </div>
      )}
      {panel === 'find' && (
        <FindPanel
          board={board}
          page={current.id}
          selection={wireSelection.length ? wireIds : selected}
          compact={compactFind}
          rule={connectionRule}
          close={closeSide}
          reveal={(id) => {
            const viewport = viewportSize();
            // A compact search result can return to the canvas.
            const top = Math.min(64, Math.max(0, viewport.height - 260));
            const area = compactFind
              ? { ...viewport, top, height: viewport.height - top }
              : viewport;
            const edge = all.shapes.find((s) => s.id === id && s.kind === 'wire');
            if (!edge) {
              if (!reveal(id, area)) return false;
            } else {
              const page = edge.page ?? firstSheet.id;
              const items = all.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
              const placed = projectScene(items.filter((s) => s.kind !== 'wire' && s.kind !== 'comment'));
              const world = new Map(placed.map((s) => [s.id, s]));
              const collapsed = foldedTopics(items);
              const paths = diagramPaths(
                items.filter((s) => s.kind === 'wire'),
                world,
                (s) => !s.hidden && !collapsed.has(s.id) && !ancestors(s, world).some((f) => f.hidden),
              );
              const path = paths.get(id);
              if (!path) return false;
              pageTo(page);
              initialized.current = true;
              if (!edge.locked) chooseWire(id);
              fit(
                [world.get(edge.from!)!, world.get(edge.to!)!],
                area,
                false,
                diagramBounds(new Map([[id, path]]), [edge]),
              );
            }
            panelTo('find');
            return true;
          }}
        />
      )}
      {(panel === 'layers' || panel === 'frames') && (
        <LayerPanel
          select={(ids) => {
            chooseWire(undefined);
            select(ids);
          }}
          renameLayers={openNames}
          selected={selection}
          frames={panel === 'frames'}
          items={panel === 'frames' ? frames : scene}
          board={board}
          close={closeSide}
          clear={() => select([])}
          focus={(s, fromKeyboard) => {
            fit([s]);
            select([s.id]);
            if (singlePane || fromKeyboard) {
              panelTo('');
              root.current?.focus({ preventScroll: true });
            }
          }}
        />
      )}
      {votes && !play && (
        <VotePanel votes={votes} ctx={ctx} open={panel === 'vote'} toggle={toggle('vote')} />
      )}
      {!play && (
        <TimerPanel timer={workshop ?? deviceTimer} open={panel === 'timer'} toggle={toggle('timer')} />
      )}
      {presence && !play && (
        <FollowControls
          showPointers={showPointers}
          setPointers={setPointers}
          presence={presence}
          view={{
            page: current.id,
            x: -cam.scrollX,
            y: -cam.scrollY,
            width: size.width / z,
            height: size.height / z,
          }}
          sharing={sharing}
          share={shareView}
          following={following}
          follow={(id) => {
            if (id) mode('pan');
            follow(id);
          }}
          onView={(view, page) => {
            const next = fitPeerViewport(view, size);
            if (!next || !pages.some((v) => v.id === page)) return;
            if (current.id !== page) {
              pageTo(page, true);
              setTool('pan');
              initialized.current = true;
            }
            camera(next);
          }}
          open={panel === 'follow'}
          close={closeSide}
        />
      )}
      </div>
    </div>
  );
}
