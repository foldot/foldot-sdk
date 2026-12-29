import { useState, type RefObject } from 'react';
import { Search, X, type KubaiIconComponent } from 'kubai-icons-react/line';
import { Btn, shortcutLabel } from './controls';
import type { Kind, Shape } from './contract';
import { RouteIcon, routes } from './route-controls';

const aliases: Record<string, string> = {
  rect: 'square process 矩形 正方形 流程',
  ellipse: 'circle oval 圆形 椭圆',
  diamond: 'decision rhombus 菱形 判断',
  triangle: '三角形',
  polygon: 'hexagon 多边形 六边形',
  star: '星形',
  chevron: '燕尾形',
  callout: 'speech bubble 对话框 气泡',
  line: '线段',
  arrow: '箭头',
  curve: 'bézier bezier 曲线 贝塞尔',
  straight: '直线',
  elbow: 'orthogonal 折线 直角',
};

export function ShapeShelf({
  search,
  shapes,
  recent,
  tool,
  routing,
  choose,
  close,
}: {
  search: RefObject<HTMLInputElement | null>;
  shapes: [Kind, string, KubaiIconComponent, string][];
  recent: Kind[];
  tool: string;
  routing: Shape['routing'];
  choose: (id: Kind | 'connect', route?: Shape['routing']) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const words = term.split(/\s+/);
  const matches = (id: string, label: string) => {
    const description = label.toLowerCase() + ' ' + (aliases[id] ?? '');
    return words.every((word) => description.includes(word));
  };
  const cards = shapes.filter(([id, name]) => matches(id, name));
  const links = routes.filter((route) => matches(route, route + ' connector 连接线 连接器'));
  const clear = () => {
    setQuery('');
    search.current?.focus({ preventScroll: true });
  };
  return (
    <aside
      className="pr-pop pr-shape-shelf"
      aria-label="Shape library"
      onKeyDown={(e) => {
        // Arrow keys and Delete within the shelf must never edit the selection underneath.
        e.stopPropagation();
        if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          if (!e.repeat) query ? clear() : close();
          return;
        }
        const results = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>('.pr-library-grid button'),
        );
        const index = results.indexOf(e.target as HTMLButtonElement);
        if (e.key === 'Enter' && e.target === search.current) {
          e.preventDefault();
          if (!e.repeat) results[0]?.click();
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const next = e.key === 'ArrowDown' ? index + 1 : index < 0 ? results.length - 1 : index - 1;
          (results[next] ?? search.current)?.focus();
        }
      }}
    >
      <header>
        <strong>Shapes</strong>
        <Btn label="Close shape library" run={close}>
          <X trigger="auto" />
        </Btn>
      </header>
      <div className="pr-shape-search">
        <Search trigger="auto" aria-hidden="true" />
        <input
          ref={search}
          type="search"
          aria-label="Search shapes"
          aria-keyshortcuts="Alt+B"
          placeholder="Search shapes"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
        {query && (
          <Btn label="Clear shape search" run={clear}>
            <X trigger="auto" />
          </Btn>
        )}
      </div>
      {!term && !!recent.length && (
        <>
          <small>Recent</small>
          <div className="pr-library-grid">
            {recent.map((kind) => {
              const [id, label, Icon] = shapes.find(([id]) => id === kind)!;
              return (
                <Btn key={kind} label={'Recent ' + label} active={tool === id} run={() => choose(id)}>
                  <Icon trigger="auto" />
                </Btn>
              );
            })}
          </div>
        </>
      )}
      {!!cards.length && (
        <>
          <small>Shapes and lines</small>
          <div className="pr-library-grid" data-results={term ? '' : undefined}>
            {cards.map(([id, name, Icon, key]) => (
              <Btn key={id} label={name + ' (' + key + ')'} active={tool === id} run={() => choose(id)}>
                <Icon trigger="auto" />
                {term && (
                  <>
                    <span>{name}</span>
                    <kbd>{shortcutLabel(key)}</kbd>
                  </>
                )}
              </Btn>
            ))}
          </div>
        </>
      )}
      {!!links.length && (
        <>
          <small>Connectors</small>
          <div className="pr-library-grid" data-results={term ? '' : undefined}>
            {links.map((route) => (
              <Btn
                key={route}
                label={'Draw ' + route + ' connector'}
                active={tool === 'connect' && routing === route}
                run={() => choose('connect', route)}
              >
                <RouteIcon route={route} />
                {term && <span>{route[0].toUpperCase() + route.slice(1)}</span>}
              </Btn>
            ))}
          </div>
        </>
      )}
      {!cards.length && !links.length && <small role="status">No matching shapes</small>}
    </aside>
  );
}
