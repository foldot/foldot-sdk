import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { HelpCenter, normalizeHelp } from './help-center';
import { CircleHelp, ExternalLink, Keyboard, Search, X } from 'kubai-icons-react/line';
import { shortcutLabel } from './controls';

type Entry = readonly [string, string];
const groups: Record<string, readonly Entry[]> = {
  'Getting started': [
    ['Keyboard shortcuts', 'F1'],
    ['Help', '?'],
    ['Quick help', '/'],
    ['Show keys for visible controls', 'F2'],
    ['Quick actions', 'Ctrl K'],
    ['Context menu', 'Shift F10'],
    ['Cancel or close', 'Esc'],
  ],
  Navigation: [
    ['Fit to screen', 'Shift 1'],
    ['Zoom to selection', 'Shift 2'],
    ['Actual size', 'Ctrl 0'],
    ['Zoom in', '+'],
    ['Zoom out', '−'],
    ['Zoom to 2000%', 'Alt 3'],
    ['Minimap', 'M'],
    ['Rulers (without a connector selected)', 'Shift R'],
    ['Manage guides', 'Shift ;'],
    ['Edit layout grids', 'Alt G'],
    ['Show or hide layout grids', "Shift '"],
    ['Cycle grid', 'G'],
    ['Workspace color', 'Alt Shift W'],
    ['Layers', 'Alt O'],
    ['Search shape library', 'Alt B'],
    ['Rename layers', 'Alt Shift X'],
    ['Find and replace', 'Ctrl F'],
    ['Next match in Find', 'Enter'],
    ['Previous match in Find', 'Shift Enter'],
    ['Replace checked matches', 'Ctrl Enter'],
    ['Hide or show interface', 'Ctrl \\'],
    ['Pan temporarily', 'Space Drag'],
    ['Measure distance', 'Alt Hover'],
  ],
  Editing: [
    ['Undo', 'Ctrl Z'],
    ['Redo', 'Ctrl Shift Z'],
    ['Select all', 'Ctrl A'],
    ['Select similar', 'Ctrl Alt A'],
    ['Extend selection', 'Shift Click'],
    ['Copy', 'Ctrl C'],
    ['Paste', 'Ctrl V'],
    ['Cut', 'Ctrl X'],
    ['Duplicate', 'Ctrl D'],
    ['Repeat copies', 'Alt Shift M'],
    ['Duplicate while moving', 'Alt Drag'],
    ['Copy style', 'Ctrl Alt C'],
    ['Paste style', 'Ctrl Alt V'],
    ['Copy as image', 'Ctrl Shift C'],
    ['Edit selected text', 'Enter'],
    ['Bulk create', 'Alt Shift Z'],
    ['Extend flow from a note or shape', 'Alt Shift J'],
    ['Add next sticky note', 'Ctrl Enter'],
    ['Add next connected shape', 'Ctrl Enter'],
    ['Confirm frame expansion', 'Ctrl Enter'],
    ['Choose next shape', 'Ctrl Shift Enter'],
    ['Add sibling branch', 'Ctrl Alt Enter'],
    ['Label the line in Quick create', 'L'],
    ['Delete', 'Delete'],
    ['Nudge one unit', '←↑↓→'],
    ['Nudge ten units', 'Shift ←↑↓→'],
  ],
  Arrange: [
    ['Alignment tools', 'Alt Shift V'],
    ['Edit selected dimensions', 'Alt Q'],
    ['Move selection', 'Alt X'],
    ['Move to frame', 'Alt M'],
    ['Adjust each size in a mixed field', '↑ ↓'],
    ['Match size', 'Alt Shift Q'],
    ['Align left', 'Alt A'],
    ['Align horizontal centers', 'Alt H'],
    ['Align right', 'Alt D'],
    ['Align top', 'Alt W'],
    ['Align vertical centers', 'Alt V'],
    ['Align bottom', 'Alt S'],
    ['Group', 'Ctrl G'],
    ['Ungroup', 'Ctrl Shift G'],
    ['Lock or unlock', 'Ctrl Shift L'],
    ['Add auto layout', 'Shift A'],
    ['Go to source connector or linked buttons', 'Alt Shift K'],
    ['Edit choices', 'Alt Shift T'],
    ['Connect in order', 'Alt Shift I'],
    ['Arrange flow', 'Alt Shift A'],
    ['Adjust spacing', 'Alt Shift G'],
    ['Reorder selection', 'Alt Shift O'],
    ['Move item while reordering', 'Shift ← → ↑ ↓'],
    ['Swap grid cells while reordering', 'Shift ← → ↑ ↓'],
    ['Bring forward', 'Ctrl ]'],
    ['Send backward', 'Ctrl ['],
    ['Bring to front', 'PageUp'],
    ['Send to back', 'PageDown'],
  ],
  Connectors: [
    ['Draw a connection', 'L'],
    ['Add or remove a connector', 'Shift Click'],
    ['Select all connectors', 'Shift K'],
    ['Select connected', 'Alt Shift R'],
    ['Select entire flow', 'Alt Shift C'],
    ['Select upstream', 'Alt Shift U'],
    ['Select downstream', 'Alt Shift D'],
    ['Select one hop', 'Alt Shift H'],
    ['Select shortest paths', 'Alt Shift B'],
    ['Select same line style', 'Shift J'],
    ['Copy connector style', 'Ctrl Alt C'],
    ['Paste connector style', 'Ctrl Alt V'],
    ['Fit text to shape', 'Alt Shift F'],
    ['Change shape', 'Alt Shift S'],
    ['Connect to new shape', 'Alt Shift N'],
    ['Insert step on selected connector', 'Alt Shift N'],
    ['Insert step here on connector', 'Alt Shift Enter'],
    ['Insert between steps', 'Alt Shift Enter'],
    ['Move step', 'Alt Shift E'],
    ['Remove and reconnect', 'Shift Delete'],
    ['Keep or reset manual route points in a preview', 'Space'],
    ['Insert existing step', 'Alt Shift E'],
    ['Insert connected flow', 'Alt Shift J'],
    ['Move without joining a connector', 'Shift Drag'],
    ['Use an existing step in Quick create', 'E'],
    ['Preview straight path in Quick create', 'Alt 1'],
    ['Preview Bézier path in Quick create', 'Alt 2'],
    ['Preview elbow path in Quick create', 'Alt 3'],
    ['Cycle line pattern in Quick create', 'Alt 4'],
    ['Match incoming line in Quick create', 'Alt 8'],
    ['Swap tips in Quick create', 'Alt 9'],
    ['Reset line style in Quick create', 'Alt 0'],
    ['Straight line in flow dialogs', 'Alt 1'],
    ['Bézier curve in flow dialogs', 'Alt 2'],
    ['Elbow in flow dialogs', 'Alt 3'],
    ['Cycle line pattern in flow dialogs', 'Alt 4'],
    ['Set start point in Use existing', 'Alt 5'],
    ['Set end point in Use existing', 'Alt 6'],
    ['Connect to the previewed step', 'Ctrl Enter'],
    ['Quick create to the right', 'Alt Shift →'],
    ['Quick create to the left', 'Alt Shift ←'],
    ['Quick create above', 'Alt Shift ↑'],
    ['Quick create below', 'Alt Shift ↓'],
    ['Straight path', '1'],
    ['Bézier curve', '2'],
    ['Elbow path', '3'],
    ['Auto route', 'Shift Q'],
    ['Cycle line pattern', 'Shift D'],
    ['Cycle arrowheads', 'Shift E'],
    ['Cycle start tip', 'Shift I'],
    ['Cycle end tip', 'Shift O'],
    ['Swap tips', 'Shift Y'],
    ['Reverse connector', 'Shift R'],
    ['Release fixed endpoints', 'Shift U'],
    ['Skip midpoint snapping', 'Alt Drag'],
    ['Edit label', 'Enter'],
    ['Decrease bend', '['],
    ['Increase bend', ']'],
    ['Add waypoint', 'Shift W'],
    ['Next waypoint', 'W'],
    ['Move selected point', '←↑↓→'],
    ['Remove waypoint', 'Shift X'],
    ['Arrange labels', 'Alt Shift Y'],
    ['Move label toward start', 'Shift ,'],
    ['Move label toward end', 'Shift .'],
    ['Reset connector path', 'Shift 0'],
  ],
  Playback: [
    ['Prototype from flow', 'Alt Shift P'],
    ['Use frame design', 'Shift H'],
    ['Compare screen styles', 'Ctrl Alt L'],
    ['Review design layers', 'Alt Shift L'],
    ['Update from notes', 'Shift F'],
    ['Update from flow', 'Shift F'],
    ['Find prototype changes during review', 'Ctrl F'],
    ['Clear prototype review filters', 'Esc'],
    ['Apply selected prototype changes', 'Ctrl Enter'],
    ['Present', 'Shift Enter'],
    ['Go to screen during playback', 'G'],
    ['Previous or next frame', '← →'],
    ['First frame', 'Home'],
    ['Last frame', 'End'],
    ['Go back', 'Backspace'],
    ['Exit or close overlay', 'Esc'],
    ['Focus next action', 'Tab'],
    ['Activate button', 'Enter'],
  ],
  'Text & topics': [
    ['Bold', 'Ctrl B'],
    ['Italic', 'Ctrl I'],
    ['Underline', 'Ctrl U'],
    ['New line', 'Shift Enter'],
    ['Add child topic', 'Tab'],
    ['Add sibling topic', 'Enter'],
  ],
};
export function ShortcutGuide({
  tools,
  close,
  palette,
  startOnGuides,
  design,
}: {
  startOnGuides: boolean;
  design?: () => void;
  tools: readonly Entry[];
  close: () => void;
  palette: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [guides, showGuides] = useState(startOnGuides);
  const [query, search] = useState('');
  const [tab, choose] = useState('All');
  const entries: Record<string, readonly Entry[]> = { ...groups, Tools: tools };
  const filter = normalizeHelp(query.trim())
    .replace(/(command|cmd|⌘|control)/g, 'ctrl ')
    .replaceAll('⌥', 'alt ')
    .replaceAll('⇧', 'shift ');
  const words = (filter === '+' ? filter : filter.replaceAll('+', ' ')).trim().split(/\s+/);
  const sections = [
    'Getting started',
    'Tools',
    'Navigation',
    'Editing',
    'Arrange',
    'Connectors',
    'Text & topics',
    'Playback',
  ];
  const result = sections
    .filter((s) => tab === 'All' || tab === s)
    .map((title) => ({
      title,
      items: entries[title].filter(([label, key]) => {
        const text = normalizeHelp([label, key, shortcutLabel(key), title].join(' '));
        return words.every((word) =>
          word.length === 1 ? key.toLowerCase().split(' ').includes(word) : text.includes(word),
        );
      }),
    }))
    .filter((s) => s.items.length);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    ref.current?.querySelector('input')?.focus();
  }, [guides]);
  function keyboard(term = '') {
    search(term);
    choose('All');
    showGuides(false);
  }
  return (
    <dialog
      ref={ref}
      aria-label={guides ? 'Help Center' : 'Keyboard shortcuts'}
      className="pr-shortcuts"
      onCancel={close}
      onCopy={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'F1') {
          e.preventDefault();
          if (guides) keyboard();
          else close();
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          palette();
        }
      }}
    >
      <div>
        <header>
          {guides ? <CircleHelp trigger="auto" /> : <Keyboard trigger="auto" />}
          <h2>{guides ? 'Help Center' : 'Keyboard shortcuts'}</h2>
          {guides ? (
            <button className="pr-guide-switch" aria-label="Keyboard shortcuts" onClick={() => keyboard()}>
              <Keyboard trigger="auto" />
              <span>Shortcuts</span>
            </button>
          ) : (
            <button
              className="pr-guide-switch"
              aria-label="Help Center"
              onClick={() => {
                search('');
                choose('All');
                showGuides(true);
              }}
            >
              <CircleHelp trigger="auto" />
              <span>Help Center</span>
            </button>
          )}
          <button aria-label="Close help" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        {guides ? (
          <HelpCenter
            shortcuts={keyboard}
            design={design}
            query={query}
            search={search}
            matches={query.trim() ? result.flatMap((section) => section.items) : []}
          />
        ) : (
          <>
            <label>
              <Search trigger="auto" />
              <input
                aria-label="Search shortcuts"
                placeholder="Search by action or key"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  choose('All');
                }}
              />
              {query && (
                <button
                  aria-label="Clear shortcut search"
                  onClick={() => {
                    search('');
                    ref.current?.querySelector('input')?.focus();
                  }}
                >
                  <X trigger="auto" />
                </button>
              )}
            </label>
            <nav aria-label="Shortcut categories">
              {['All', ...sections].map((s) => (
                <button
                  key={s}
                  aria-pressed={tab === s}
                  onClick={() => {
                    choose(s);
                    search('');
                  }}
                >
                  {s === 'Getting started' ? 'Basics' : s}
                </button>
              ))}
            </nav>
            <div
              className="pr-key-list"
              tabIndex={0}
              role="region"
              aria-label="Shortcut list"
              key={tab + query}
            >
              {result.map(({ title, items }) => (
                <section key={title}>
                  <h3>{title}</h3>
                  {title === 'Connectors' && (
                    <small>
                      Shift-click lines or labels to edit together. On touch, use Select multiple connectors.
                      Drag a connector to empty space to add a shape. Press N, R, O or D to choose, or Esc to
                      cancel. Drag a hollow point to add a waypoint. Double-click a point to remove it. Drag
                      text along the line.
                    </small>
                  )}
                  {title === 'Getting started' && (
                    <small>Press F2, then type the letters on a control. Esc cancels.</small>
                  )}
                  {items.map(([name, keys]) => (
                    <div key={name}>
                      <span>{name}</span>
                      <span>
                        {keys.split(' ').map((k, i) => (
                          <kbd key={i}>{shortcutLabel(k)}</kbd>
                        ))}
                      </span>
                    </div>
                  ))}
                </section>
              ))}
              {!result.length && (
                <p role="status">No shortcuts found. Try a tool name or open Quick actions.</p>
              )}
            </div>
          </>
        )}
        <footer>
          <button onClick={palette}>
            Quick actions <kbd>{shortcutLabel('Ctrl K')}</kbd>
          </button>
          <span>
            Powered by <strong>Foldot</strong>
          </span>
          <a href="https://github.com/foldot/foldot" target="_blank" rel="noopener noreferrer">
            GitHub <ExternalLink trigger="auto" />
          </a>
        </footer>
      </div>
    </dialog>
  );
}

// Key tips are local to the active editor. Read the actual controls when F2
// is pressed so a host extension receives the same access as a built-in tool.
type Tip = { target: HTMLElement; key: string; x: number; y: number };
const letters = 'ASDFGHJKLQWERTYUIOPZXCVBNM';
function visibleTips(host: HTMLElement) {
  const tips: Tip[] = [];
  const buttons = host.querySelectorAll<HTMLElement>(
    'button,summary,input,textarea,select,a[href],[role="button"],[tabindex="0"][role="option"]',
  );
  for (const target of buttons) {
    if (target.matches(':disabled,[aria-disabled=true],[type=hidden]') || target.closest('[inert]')) continue;
    const r = target.getBoundingClientRect();
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    if (!r.width || !r.height || !target.contains(document.elementFromPoint(x, y))) continue;
    tips.push({
      target,
      key: '',
      x: Math.min(innerWidth - 16, Math.max(16, r.right - 7)),
      y: Math.min(innerHeight - 12, Math.max(12, r.top + 3)),
    });
  }
  const digits = Math.max(1, Math.ceil(Math.log(Math.max(2, tips.length)) / Math.log(letters.length)));
  return tips.map((tip, i) => {
    let key = '';
    for (let k = 0; k < digits; k++) {
      key = letters[i % letters.length] + key;
      i = Math.floor(i / letters.length);
    }
    return { ...tip, key };
  });
}
export function KeyTips({ root }: { root: RefObject<HTMLDivElement | null> }) {
  const [list, set] = useState<Tip[]>([]);
  const [prefix, type] = useState('');
  useEffect(() => {
    const clear = () => {
      set([]);
      type('');
    };
    const key = (e: KeyboardEvent) => {
      const el = root.current?.closest<HTMLElement>('[data-foldot-workspace]') ?? root.current;
      if (!el || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'F2') {
        if (
          !el.contains(e.target as Node) &&
          !(e.target === document.body && document.querySelectorAll('.pr-root').length === 1)
        )
          return;
        if (
          el.querySelector('dialog[open]') ||
          (e.target as HTMLElement)?.closest('textarea,input,select,[contenteditable=true]')
        )
          return;
        e.stopPropagation();
        e.preventDefault();
        if (!e.repeat) {
          if (list.length) clear();
          else set(visibleTips(el));
        }
        return;
      }
      if (!list.length || e.key === 'Shift') return;
      if (!el.contains(e.target as Node) && e.target !== document.body) {
        clear();
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      if (e.repeat) return;
      const next = prefix + e.key.toUpperCase();
      const matches = list.filter((t) => t.key.startsWith(next));
      if (matches.length && matches[0].key !== next) {
        type(next);
        return;
      }
      clear();
      const control = matches[0]?.target;
      if (!control || !control.isConnected || control.matches(':disabled')) return;
      const rect = control.getBoundingClientRect();
      if (
        !control.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
      )
        return;
      control.focus({ preventScroll: true });
      if (control instanceof HTMLInputElement && ['number', 'text', 'search'].includes(control.type))
        control.select();
      else if (control instanceof HTMLSelectElement) {
        try {
          control.showPicker?.();
        } catch {
          /* Focus still allows keyboard selection in embedded browsers. */
        }
      } else control.click();
    };
    window.addEventListener('keydown', key, true);
    const events = ['resize', 'blur', 'pointerdown', 'wheel', 'scroll'];
    if (list.length) for (const e of events) window.addEventListener(e, clear, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      for (const e of events) window.removeEventListener(e, clear, true);
    };
  }, [list, prefix, root]);
  if (!list.length) return null;
  return createPortal(
    <div className="pr-key-tips" data-foldot-theme={root.current?.dataset.foldotTheme} aria-hidden="true">
      {list
        .filter((t) => t.key.startsWith(prefix))
        .map((t) => (
          <kbd key={t.key} style={{ left: t.x, top: t.y }}>
            {t.key}
          </kbd>
        ))}
    </div>,
    document.body,
  );
}
