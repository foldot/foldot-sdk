import { useLayoutEffect, type RefObject } from 'react';

// Native title supplies the mouse hint. Keep aria-label as the accessible name.
export function useHoverLabels(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;

    const apply = () => {
      host.querySelectorAll<HTMLElement>('button[aria-label], [role="button"][aria-label]').forEach((control) => {
        const label = control.getAttribute('aria-label')?.trim();
        if (!label) return;
        const previous = control.dataset.fdHoverTitle;
        const title = control.getAttribute('title');
        // A host-supplied title wins. An automatically assigned title follows
        // a dynamic aria-label such as More tools / Fewer tools.
        if (previous && title && title !== previous) {
          delete control.dataset.fdHoverTitle;
          return;
        }
        if (!title || previous === title) {
          if (title !== label) control.setAttribute('title', label);
          control.dataset.fdHoverTitle = label;
        }
      });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title'],
    });
    return () => observer.disconnect();
  }, []);
}
