import { useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  SquareDashed as BoxSelect,
  FileDown,
  Keyboard,
  PanelsTopLeft,
  Play,
  Search,
  Spline,
  StickyNote,
  X,
} from 'kubai-icons-react/line';
import { shortcutLabel } from './controls';

const guides = [
  {
    title: 'Capture ideas on sticky notes',
    icon: StickyNote,
    summary: 'Type a series of notes or paste a list.',
    keywords:
      'brainstorm bulk create extend flow add steps from list multi-line spreadsheet cells paragraphs list bullets quick add quick create stickies connect in order sequence snake rows columns branch and rejoin merge choice labels',
    steps: [
      'Select a note or diagram shape and choose Extend flow or press Alt Shift J. Paste only the new steps. Choose a direction and Sequence, Branch from selection or Branch and rejoin. Use label | title to name branch connectors. Add steps keeps the original in place. Undo removes the entire addition.',
      'Open Sticky note → Bulk create or press Alt Shift Z. Paste lines, paragraphs or spreadsheet cells. Choose Branch and rejoin for a decision. Try a decision fills in a working example. Check Preview prototype next and press Ctrl Enter to create the entire flow in one step.',
      'Press N and click the canvas. Type an idea and press Enter. Click the plus on a selected note’s edge for a new note on that side.',
      'While typing, use Add next sticky note or press Ctrl Enter. Use Choose next shape or press Ctrl Shift Enter to change direction or start a connected shape. Use Shift Enter for a line break in the same note.',
      'For a decision, select a start and at least two alternatives. Press Alt Shift I and choose Branch from first. Add a shared end with Branch and rejoin. Enter short labels to name the prototype buttons.',
      'To start from a list, leave text editing and paste several lines onto an empty part of the canvas. Select two or more notes or diagram shapes and press Alt Shift I to connect in order. Check the sequence, move steps with Shift and an arrow, then choose Connect. Turn on Preview prototype next to try the links.',
    ],
    tip: 'With a single unlocked shape or note selected, press Alt Shift and an arrow key to quick create on that side. Drag a connection point to link two notes.',
  },
  {
    title: 'Draw and style connectors',
    icon: Spline,
    summary: 'Bend a line, change dashes or swap arrows.',
    keywords:
      'auto layout before after selected step expand frame continue flow grow frame place on page line style line pattern incoming line match incoming line start tip end tip swap tips convert sticky notes change shape switch format arrange labels overlap crossing collision tidy position sibling branches name connector line label yes no branch go to source connector linked buttons trace jump edit choices rename reorder branch buttons destination retarget bezier wire link path keep manual points move step relocate reorder drag onto connection remove and reconnect bypass delete step shift backspace insert between steps choose connection insert step here insert existing step join insert connected flow drag drop split route dotted dashed arrowhead straight curve elbow diagram quick create continue typing add next connected shape choose next shape add sibling branch use existing step loop return merge change shape swap replace convert fit text label wrap overflow',
    steps: [
      'When connectors overlap, click the crossing and choose a line by its caption and endpoints. Select a connected shape or sticky note and press Alt Shift Enter to insert between steps. Choose a connection by its label and the other step. The original label stays on the first line. Name the step and press Ctrl Enter to insert it. For a linked button, choose Review screens next to compare the new screen and navigation before applying.',
      'Drag a middle step onto a different line to preview the new route. Hold Shift to move the shape only. Move step and Remove and reconnect keep manual points by default. Uncheck Keep manual points to preview a fresh route. Check the number of covered points before confirming. Focus Keep manual points and press Space to toggle it. With a step selected, press Alt Shift E for Move step. Pick a destination, check the arrows and press Ctrl Enter to confirm.',
      'Select a step with one line in and one out. Press Shift Delete or Shift Backspace to preview Remove and reconnect. Check the new path and choose Remove step. Delete alone removes both lines.',
      'Press Alt Shift Y to arrange labels. Compare before and after, then apply to the page or selected connectors. Auto moves overlapping labels. Turn on Include positioned labels to move labels already placed on a path.',
      'While typing, use the arrow on the formatting bar to add another connected shape. Choose next shape opens the picker. Add sibling branch starts another path from the previous step when there is one incoming connector. On a small screen look for these buttons at the bottom. You can also click an edge point to finish the label and choose the next step. Drag a point to place it elsewhere. On a sticky note, click for a separate note or drag to connect. Use Ctrl Shift Enter to choose a shape with the keyboard.',
      'Press Alt B to search the shape library. Try circle, decision or connector. Use Up and Down to browse and Enter to choose a tool. Esc clears a search, then closes the library.',
      'At the end of a row, column or wrapping grid, press Ctrl Enter or tap the arrow while typing to keep drawing. If the next step fits or the frame hugs its contents, you can type immediately. Moving other layers, changing fixed sizes or overlapping content opens a preview. Press Ctrl Shift Enter to preview the actual layout. Focus a shape to see nearby steps and lines move. Shift Left previews before the selection. Shift Right previews after it. Only you see the preview until you confirm. Use Position to insert before or after the selected step, or at the end. Check the new size and confirm with Ctrl Enter. Esc cancels.',
      'Quick create tries nearby space in your chosen direction. If the next step still crosses a free frame edge, compare Expand frame and Place on page. Expanding keeps the new step in the presentation. Check any overlap, then press Ctrl Enter to confirm. Esc cancels.',
      'Press L in Quick create to label the new line. Enter returns to the shape picker. Press Ctrl Alt Enter on a step with one incoming connector to add another branch from its source. A label also connects two sticky notes.',
      'Select a shape and hover over an edge point. Click the plus or drag to empty space. Hover over a shape or use the arrow keys to preview it. Press Enter to add it and type, or Esc to cancel. While typing, press Ctrl Shift Enter to choose the next shape. Hold Shift and press an arrow to change direction. Choose a path before adding the shape. Alt 1, 2 and 3 preview straight, Bézier and elbow paths. Use the line sample or press Alt 4 to cycle through solid, dotted, short dash, dashed, long dash and dash dot. Ctrl Enter repeats the path and pattern on the next connector. To rejoin a flow, press E in Quick create, search by step or frame and preview with Up or Down. Drag either endpoint along the shape outline. For precise positions choose Custom in Start or End, or press Alt 5 or Alt 6. Enter X and Y percentages before rotation and choose Set point. Esc cancels the adjustment. Auto lets the line follow a moving shape. The same path keys work in search. Press Enter there to connect or Ctrl Enter from a side or path control. Esc returns to shapes. Press Ctrl Enter to keep going in that direction. Use Shapes and lines → More shapes to keep the library open. Press L to link existing objects. Select sticky notes or diagram shapes and press Alt Shift S to change them in place. Choose D for a diamond or N for a sticky note. Attached comments and links stay connected. Hover to preview, then press Enter or Esc. Alt Shift F fits labels to their outlines. Enlarge the shape if the label ends in an ellipsis.',
      'Press 1 for straight, 2 for a Bézier curve or 3 for an elbow. Drag the blue dot on a straight line to bend it. Use [ and ] for smaller adjustments.',
      'Select a generated button and press Alt Shift K to find its source connector. Press it again to return to linked buttons. On older prototypes use Shift F and check Link buttons to source connectors before editing.',
      'Select one source and press Alt Shift T for Edit choices. Change a label or destination, add a wire, or use Shift with Up or Down in the list. Save choices and compare the old and new destinations before applying. If the target has no screen, choose Include connected steps. Buttons with manual actions stay protected.',
      'In Extend flow, Bulk create or Connect in order, press Alt 1, 2 or 3 for straight, Bézier or elbow paths. Alt 4 cycles the six patterns. Open Line style to change both tips, weight or color. Extend flow follows matching incoming lines. Reset line style starts fresh. Existing lines stay unchanged.',
      'Quick create follows the visible incoming line, including its weight, color and tips. Mixed styles start with a solid Bézier curve. Use the line sample to swap tips (Alt 9), reset the style (Alt 0) or match the incoming line (Alt 8). Captions and attachment points stay independent.',
      'Open Line style for weight, color and dashes. Set each tip separately in Start and End. Shift D cycles patterns and Shift Y swaps the tips.',
    ],
    tip: 'Drag an unconnected note or shape onto a line. Hold Shift while dragging to move only. Select the line and press Alt Shift E to choose an existing step. To join a complete flow, select a line and press Alt Shift J. Check the return paths before confirming. For a new step, click or tap a connector. Choose the plus or press Alt Shift Enter. Alt Shift N starts in the middle. Choose a shape, adjust its position and name it. Check the proposed sizes before expanding nested frames. For a new overlap, move the outer frame if space allows or keep the overlap. Press Enter to insert. On touch screens use Select multiple connectors.',
  },
  {
    title: 'Arrange a selection',
    icon: BoxSelect,
    summary: 'Select, group and position layers.',
    keywords:
      'move to frame reparent move to page move selection per frame local coordinates across frames position reference coordinates x y move by offset rename layers search names pattern numbering replace smart animate relative size scale percentage add subtract match size mixed width height dimensions keep proportions aspect ratio keep gaps equal dimensions align to key object parent frame align left right center middle top bottom repeat copies duplicate offset rows columns rotate pattern workspace color dark light background contrast zoom navigation move align zoom resize lock frame nudge arrange flow tidy up direction step gap branch gap adjust spacing equal gaps grid gaps row gap column gap horizontal vertical reorder selection move earlier later rows columns grid swap cells select connected upstream downstream neighbors shortest paths entire flow',
    steps: [
      'Choose Move to frame in Properties or press Alt M. Search for a frame on the page or choose Page to move out of a frame. Use Find space to avoid occupied areas, center the selection, keep its canvas position or specify coordinates. Check the preview. Enter applies and Esc cancels.',
      'Select several layers in one free layout and press Alt X. Move to sets the position of the whole selection. Pick a corner, edge midpoint or center with Position reference. Move by uses distances. Across frames, Move to uses page coordinates. Per frame places each set of layers in its own frame. Pick a row to copy its local position. Enter applies both fields together. Esc discards the draft.',
      'Select a frame and press Alt G for Layout grids. Combine columns, rows or squares. Stretch adapts to the frame. Fixed tracks keep their size. Shift and the apostrophe key toggle all grids and their snapping for you. The overlay stays out of presentations and image exports.',
      'Press Shift R with no connector selected to show rulers. Drag from the top or left ruler to create a guide. Drag a marker along its ruler or drag the guide on empty canvas to move it. Hold Alt to copy. Drag it back to the edge to remove it. Shift and the semicolon key open Manage guides for exact positions, locks and selection edges. Hiding rulers turns off guide snapping for you.',
      'Press V to select. Drag around several objects or Shift-click each one. Select a connected step and press Alt Shift R to preview the entire flow, one direction, direct neighbors or shortest paths. Choose steps or connectors. Shift 2 zooms to the selection. Press Alt Shift A on a connected step or selection to preview Arrange flow. Choose a direction and set the step and branch gaps. Check overlap before applying.',
      'Select one layer and press Ctrl Alt A to select similar layers. Match several properties at once. Choose Page, the enclosing Frame or direct Siblings. Uncheck individual results and press Ctrl Enter to select.',
      'Press Ctrl F to find text, connector labels or table cells. Enter and Shift Enter move between matches. Selection searches the layers selected when you opened Find. Check individual matches and press Ctrl Enter to replace just those occurrences. An empty replacement removes the checked text. One undo restores the batch.',
      'Use Alt O to open Layers. Search for a name or type, then choose Rename matches. To pick individual layers, use Select layers. Press Alt Shift X to rename a selection. Restart numbering per frame for matching Smart animate layers.',
      'Select one or more objects and press Alt Q to edit width in Properties. A single object keeps its X and Y by default. To fix a corner, edge midpoint or center, open Resize origin next to Keep proportions. Use the arrows and Enter to select a point. Choose Keep X and Y to reset. Auto layout controls the position of items in a stack. A path resizes with its handles. Images start with proportions locked. Tab moves to height. Mixed means the sizes differ. Type +16 or −8 to adjust each object, or 125% to grow each one by a quarter. The arrows also work on Mixed. Turn on Keep proportions to preserve each object’s own ratio. Enter applies one field. Esc cancels an edit.',
      'Press Alt Shift Q to match width, height or both. Pick a key object, largest or smallest dimensions, or enter a size. For relative changes, choose Add to each, Subtract from each or Scale each. Keep gaps preserves existing spacing in a row, column or regular grid. Compare the preview and apply once.',
      'Select layers and press Alt Shift V. Click a selected object to keep it in place or choose a key object in Align to. Choose Parent frame to move the selection together. Use Alt A, H or D to align left, center or right. Use Alt W, V or S for top, middle or bottom. Esc closes the tools.',
      'Alt-drag to make a copy. Press Ctrl D to repeat the move. Or duplicate once, move the copy and press Ctrl D again. Use Alt Shift M for Repeat copies. Enter the number of extra copies, offsets or grid gaps. One undo removes the whole batch.',
      'Use the arrow keys to move by one unit. Hold Shift to move by ten. Press Ctrl G to move the selection as a group.',
      'Drag a gap control on an evenly spaced row, column or grid. Press Alt Shift G to focus it and Tab to reach the second axis. Adjust spacing with the arrows, or hold Shift for ten pixels. For exact or mixed gaps, use Properties. Each axis changes independently.',
      'Drag a grip to reorder a row or column. In a grid, drop on another card to swap. Use Properties → Apply grid to line up uneven rows first. Or press Alt Shift O, pick an item with the arrow keys and hold Shift with an arrow to move it. Links stay attached. Esc exits.',
      'Use Zoom and navigation → Workspace color or press Alt Shift W. Auto chooses a background for text and strokes on this page. Pick Light, Dark or Match UI for your own view. A saved board background takes priority.',
      'Press Ctrl Shift G to ungroup. Use Shift 1 to fit everything on screen.',
    ],
    tip: 'If an object will not move, check the lock on the object and its parent in Layers.',
  },
  {
    title: 'Design screens from notes',
    icon: PanelsTopLeft,
    summary: 'Use your own frame as a starting point.',
    keywords:
      'prototype template design frame ridge club source title action button diagram shape decision prototype from flow reset appearance overrides',
    steps: [
      'Make a top-level frame with a text layer and a button directly inside it. The frame can be on another page.',
      'Select a note or diagram shape and press Shift H to use a frame design. Choose at least two visible steps. Unlock the steps and their containing frames first.',
      'Choose a frame, title and button. Optionally map the step number and note color. Check each preview, then choose Create screens.',
      'Press Ctrl Alt L on a linked screen or the original design to compare screen styles. Filter by property or screen, check the local changes you want to reset, then press Ctrl Enter. Undo restores the batch.',
    ],
    tip: 'Choose Link appearance for styles. Add Follow layout for size and position. In Properties, reset a whole screen or choose one local field on a linked layer. To restore just the title size, select the title and search Quick actions for Reset font size to design. Use Review design layers to preview new artwork. Find space suggests a local position for overlaps. Remove old copies only after checking them.',
  },
  {
    title: 'Update and play a prototype',
    icon: Play,
    summary: 'Review changes and follow a flow.',
    keywords:
      'prototype playback notes apply present restart changes start at upstream beginning end terminal merge entry',
    steps: [
      'Select a connected note or shape, including one inside a frame. Press Alt Shift P to follow the arrows, even while typing a label. From a final step, use Start at to choose an earlier point. Try the branches before creating screens. In long flows, search by title or number. Select a source or a generated screen and press Shift F to review changes.',
      'In the review, press Ctrl F to find a screen or value. Filter by screen and change type. Apply shown updates only the checked results and their listed dependencies. Press Esc to clear filters. Uncheck items to leave them for later. Linked changes apply together. Use Include more notes to add a screen. Choose Apply changes or press Ctrl Enter.',
      'Press Shift Enter to present. Click the buttons to check the flow. Press Esc to close an overlay or leave playback.',
    ],
    tip: 'A manual edit can protect a title or a button from updates. If someone edits the board during review, refresh the preview before applying.',
  },
  {
    title: 'Hand off an offline file',
    icon: FileDown,
    summary: 'Choose editable source or playback only.',
    keywords: 'export save download handoff html presentation copy .foldot share',
    steps: [
      'In Foldot Canvas, open Export. Choose Editable HTML to include the editor and full board, including other pages, hidden layers and comments.',
      'Open the trusted file offline, edit it and choose Save a copy. Check the new download before closing the window.',
      'For playback only, choose a scope in Export. Under Linked prototypes, review source changes, new steps and protected edits. Apply changes or keep the current screens. Choose Presentation HTML and test the buttons offline.',
    ],
    tip: 'Presentation files still contain readable content and original images. A downloaded copy cannot be revoked. Use Save .foldot for board data alone.',
  },
];

export const normalizeHelp = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const platform = (text: string) =>
  text.replace(/Ctrl (?:(?:Alt|Shift) )?(?:Enter|G)/g, (key) => shortcutLabel(key));

export function HelpCenter({
  shortcuts,
  query,
  search,
  matches,
  design,
}: {
  query: string;
  search: (value: string) => void;
  matches: readonly (readonly [string, string])[];
  shortcuts: (term: string) => void;
  design?: () => void;
}) {
  const [guide, read] = useState<(typeof guides)[number]>();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const phrase = normalizeHelp(query.trim()).replace(/\s+/gu, ' ');
  const words = phrase.split(' ');
  // Keep the original reading order within each rank. An exact expression
  // should beat a guide that happens to contain the words in different steps.
  const results =
    query.trim().length === 1 && matches.length
      ? []
      : guides
          .flatMap((guide) => {
            const headline = normalizeHelp(guide.title + ' ' + guide.summary);
            const keywords = normalizeHelp(guide.keywords);
            const content = normalizeHelp([headline, keywords, ...guide.steps, guide.tip].join(' '));
            if (!words.every((word) => content.includes(word))) return [];
            // Prefer the topic's own terms over mentions inside another tutorial.
            const rank = headline.includes(phrase)
              ? 0
              : keywords.includes(phrase)
                ? 1
                : content.includes(phrase)
                  ? 2
                  : 3;
            return [{ guide, rank }];
          })
          .sort((a, b) => a.rank - b.rank)
          .map((item) => item.guide);
  const count = (n: number, name: string) => n + ' ' + name + (n === 1 ? '' : 's');
  useLayoutEffect(() => {
    if (guide) back.current?.focus();
    else {
      const row =
        previous.current === undefined
          ? undefined
          : root.current?.querySelectorAll<HTMLButtonElement>('[data-guide]')[previous.current];
      (row ?? input.current)?.focus();
    }
  }, [guide]);
  if (guide)
    return (
      <div className="pr-guide-page" tabIndex={0} role="region" aria-label={guide.title}>
        <button ref={back} onClick={() => read(undefined)}>
          <ArrowLeft trigger="auto" /> Help Center
        </button>
        <article>
          <guide.icon />
          <h3>{guide.title}</h3>
          <ol>
            {guide.steps.map((step) => (
              <li key={step}>{platform(step)}</li>
            ))}
          </ol>
          <p>{guide.tip}</p>
          {guide.icon === PanelsTopLeft && design && (
            <button className="pr-guide-action" onClick={design}>
              Use frame design <ArrowRight trigger="auto" />
            </button>
          )}
        </article>
      </div>
    );
  return (
    <div
      ref={root}
      className="pr-help-home"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
        const rows = Array.from(root.current!.querySelectorAll<HTMLButtonElement>('[data-guide]'));
        if (e.key === 'Enter' && e.target === input.current) {
          e.preventDefault();
          rows[0]?.click();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const index = rows.indexOf(e.target as HTMLButtonElement);
          const next = e.key === 'ArrowDown' ? index + 1 : index < 0 ? rows.length - 1 : index - 1;
          (rows[next] ?? input.current)?.focus();
        }
      }}
    >
      <div className="pr-help-search">
        <h3>How can we help?</h3>
        <label>
          <Search trigger="auto" />
          <input
            ref={input}
            aria-label="Search Help Center"
            placeholder="Search guides or shortcuts"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <button
              aria-label="Clear help search"
              onClick={() => {
                search('');
                input.current?.focus();
              }}
            >
              <X trigger="auto" />
            </button>
          )}
        </label>
      </div>
      <div className="pr-help-list" key={query} role="region" aria-label="Help topics" tabIndex={0}>
        <div role="status" className="pr-guide-title">
          {query.trim()
            ? count(results.length, 'guide') + ' · ' + count(matches.length, 'shortcut')
            : 'Explore guides'}
        </div>
        <div className="pr-guide-grid">
          {results.map((g, index) => (
            <button
              data-guide=""
              key={g.title}
              onClick={() => {
                previous.current = index;
                read(g);
              }}
            >
              <g.icon />
              <span>
                <strong>{g.title}</strong>
                <small>{g.summary}</small>
              </span>
            </button>
          ))}
        </div>
        {!results.length && !matches.length && <p>Try “connector”, “prototype” or “offline”.</p>}
        {matches.length ? (
          <button
            data-guide=""
            className="pr-guide-keys pr-guide-matches"
            onClick={() => shortcuts(query.trim())}
          >
            {matches.slice(0, 3).map(([name, key]) => (
              <span key={name}>
                {name} <kbd>{shortcutLabel(key)}</kbd>
              </span>
            ))}
            <strong>
              View matching shortcuts <ArrowRight trigger="auto" />
            </strong>
          </button>
        ) : (
          <button data-guide="" className="pr-guide-keys" onClick={() => shortcuts('')}>
            <Keyboard trigger="auto" /> Keyboard shortcuts <kbd>F1</kbd>
          </button>
        )}
      </div>
    </div>
  );
}
