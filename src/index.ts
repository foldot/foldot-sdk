export { planFramedStep, type FramedStepOptions } from './framed-step';
export { reviewQuickLinks } from './quick-link';
export { measureLayoutGrid, planLayoutGrids } from './layout-grids';
export { editGuides, type GuideEdit } from './guides';
export { planBulkCreate, type BulkCreateOptions, type BulkLayout } from './bulk-create';
export { shapeLabelLayout, type ShapeLabelLayout } from './label-layout';
export { changeShapes } from './change-shape';
export * from './model';
export * from './sync';
export * from './editor';
export * from './canvas-table';
export { arrangeBoxes, noteLines } from './arrange';
export { linearOrder } from './linear-order';
export { gridOrder } from './grid-order';
export { wireOffset, wireLabelPercent, nearestWirePoint } from './waypoints';
export { nearestConnectionPoint } from './perimeter';
export {
  connectorStyle,
  styleConnectors,
  matchesConnector,
  type ConnectorMatch,
  type WireStyle,
  incomingConnectorStyle,
  type FlowLineStyle,
} from './wire-style';
export { diagramPaths, connectionPort, connectionPorts, wireEnds } from './connector';
export { projectScene, download } from './scene';
export type { Command, EditorContext, Extension } from './inspector';
export { frameScene, vector, raster, copyShapes } from './scene';
export { canvasOverviewBounds, canvasZoom, canvasNodeWindow } from './viewport';
export * from './vertices';
export { Presence, type Peer, type SharedView, type Cursor } from './presence';
export { comment } from './comments';
export { commentLocation, pinLocation, type PinLocation } from './projection';
export { textRuns } from './runs';
export { transformSelection } from './interaction';
export { duplicatePage, movePage, deletePage } from './pages';
export { BoardViewer, watchBoard } from './viewer';
export { frameLayout, frameInsets, reorderFrame } from './frame-layout';
export { polygonPoints, strokeDash } from './geometry';
export {
  alignSelection,
  clusterNotes,
  gridSelection,
  linearSpacing,
  selectionSpacing,
  type Alignment,
} from './align';
export { pathData, segmentMidpoint } from './curves';
export { Player, type PlayerProps } from './player';
export { importSVG, parsePathData } from './import-svg';
export { defineWidget, type WidgetSpec } from './widgets';
export { copyFragment, pasteFragment } from './fragment';
export { importImages } from './images';
export { similarLayers, similarAttributes, type SimilarScope, type SimilarAttribute } from './similar';
export { applyAppearance, matchesAttribute, type MatchAttribute, gradientGeometry, paintCSS } from './paint';
export {
  searchBoard,
  replaceBoardText,
  reviewTextReplacements,
  type SearchOptions,
  type TextOccurrence,
} from './text-replace';
export { componentLibrary, instantiate, swapInstance } from './library';
export { unframe } from './scene';
export { sharedVersions, type SavedVersion } from './versions';
export { resizeCrop, refocus, imageWindow } from './image-window';
export { combineShapes, combineSelection, compoundPath, canCombine, type BooleanOperation } from './boolean';
export { WorkshopTimer, type ClockState, type TimerCommand } from './timer';
export { Voting, type Ballot } from './votes';
export { inkStroke, type InkPoint } from './brush';
export { topic, layoutTopics } from './topics';
export { constrainChild, constrainedEdits } from './constraints';
export { exportWidgets } from './export-widgets';
export { measureGaps } from './measure';
export { publishGroup, instantiateGroup } from './component-groups';
export { pageFragment } from './transfer';
export { compareGraphs } from './compare';
export { useBoardSelector, subscribeSelector } from './selector';
export { playbackSize } from './scroll-screen';
export {
  createVariantSet,
  duplicateVariant,
  availableVariants,
  setVariantValues,
  switchVariant,
  removeVariant,
  renameVariantSet,
  dissolveVariantSet,
  variantCaption,
  type VariantMember,
} from './variants';
export { presentationDocument, prototypeFlow, type Presentation } from './presentation';
export {
  canPrototype,
  prototypeSource,
  prototypeStarts,
  planFlowPrototype,
  prototypeFromNotes,
  prototypeSources,
  reviewPrototype,
  prototypeUpdates,
  type PrototypeUpdate,
  type PrototypeChange,
} from './storyboard';
export {
  connectShapes,
  createsCycle,
  type ConnectionRule,
  type ConnectionContext,
  type ConnectionResult,
} from './connections';
export { matchPrototypeLayers, type LayerMatch, type LayerKeys } from './smart-animate';
export { linkedFrame } from './linked-frame';
export {
  prototypeValues,
  prototypeAction,
  prototypeLabel,
  meetsCondition,
  type PrototypeState,
} from './prototype-state';
export { readBoardFile, FileImportError, type FileImporter, type FileImporters } from './importers';
export { selectionColors, recolorSelection, type SelectionColor } from './selection-colors';

export {
  screenDesign,
  editScreenLayout,
  layoutOverrides,
  linkedScreenDesign,
  editScreenAppearance,
  appearanceOverrides,
  type AppearanceField,
  type ScreenDesign,
} from './screen-design';

export { reviewScreenStyles, type ScreenStyleChange } from './screen-styles';
export { reviewDesignLayers, type DesignChange } from './design-changes';

export { layerOverlap, type DesignOverlap } from './design-overlap';

export { FoldotTheme, useInterfaceTheme, type InterfaceTheme, type WorkspaceColor } from './theme';

export type { RoutePointMode, RoutePointReview } from './step-route';
export { stepDestinations, planStepMove, type StepDestination, type StepMove } from './move-step';
export { planStepRemoval, type StepRemoval } from './remove-step';
export { planConnectorStep, connectorStepCandidates, stepConnections, type StepConnection, type ConnectorStep, type StepKind } from './insert-step';
export type { StepClearance } from './step-clearance';
export type { StepLayout, StepFrameChange, StepOrder } from './step-layout';
export {
  connectorFlowCandidates,
  planConnectorFlow,
  type FlowCandidate,
  type FlowInsertion,
} from './insert-flow';
export { connectedSelection, type ConnectedSelection, type ConnectionScope } from './connected-selection';
export { planFlowChoices, type ChoiceRename, type FlowChoice } from './flow-choices';
export { planSequence, type SequenceOrder, type SequencePattern, type SequenceOptions } from './sequence';
export { planFlowLayout, type FlowLayoutPlan, type FlowLayoutOptions } from './flow-layout';
export { planCopies, type CopyStep, type RepeatOptions } from './repeat-copies';
export { planConnectorLabels, type ConnectorLabelOptions } from './connector-labels';
export { reviewFrameMove, type FramePlacement } from './move-to-frame';
export { measureSelectionPosition, planSelectionMove, type SelectionMoveOptions } from './selection-position';
export { planAlignment, type AlignmentOptions, type AlignmentReference } from './alignment';
export { measureMatchSize, planMatchSize, resizeOrigins, type MatchSizeOptions, type ResizeOrigin } from './match-size';
export { planLayerNames, type LayerNameOptions } from './layer-names';
