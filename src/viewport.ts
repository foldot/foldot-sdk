/** Pin a point in viewport coordinates. Toolbar zoom uses the center, wheel zoom uses the pointer. */
export function canvasZoom(
  state: { width: number; height: number; scrollX: number; scrollY: number; zoom: { value: number } },
  value: number,
  x = state.width / 2,
  y = state.height / 2,
) {
  const next = Math.max(0.01, Math.min(30, value));
  return {
    zoom: { value: next },
    scrollX: state.scrollX + x / next - x / state.zoom.value,
    scrollY: state.scrollY + y / next - y / state.zoom.value,
  };
}

// Browsers do not expose the pointing device. Preserve continuous two-finger gestures
// even if some later events in the same swipe look like discrete wheel steps.
export function mouseWheelDetector() {
  let lastSwipe = -Infinity;
  return (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
    const { deltaMode, deltaX, deltaY, timeStamp } = event;
    // Chromium may scale a physical 120-unit notch into fractional CSS pixels.
    const units = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
    const notch = !!units && units % 120 === 0;
    const discrete = deltaMode !== 0 || notch || (Number.isInteger(deltaY) && Math.abs(deltaY) >= 40);
    if (deltaX || !deltaY || !discrete || (deltaMode === 0 && timeStamp - lastSwipe < 160)) {
      lastSwipe = timeStamp;
      return false;
    }
    return true;
  };
}

/** Rotated element rectangles bound the drawing without changing document geometry. */
export function canvasOverviewBounds(
  elements: readonly { x: number; y: number; width: number; height: number; angle?: number }[],
) {
  if (!elements.length) return { x: 0, y: 0, width: 1, height: 1 };
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const element of elements) {
    const b = rotatedBounds(element);
    x = Math.min(x, b.x);
    y = Math.min(y, b.y);
    right = Math.max(right, b.x + b.width);
    bottom = Math.max(bottom, b.y + b.height);
  }
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}
export function rotatedBounds(element: CanvasViewport & { angle?: number }): CanvasViewport {
  if (!element.angle) return element;
  const c = Math.abs(Math.cos(element.angle)),
    s = Math.abs(Math.sin(element.angle));
  const width = element.width * c + element.height * s,
    height = element.width * s + element.height * c;
  return {
    x: element.x + (element.width - width) / 2,
    y: element.y + (element.height - height) / 2,
    width,
    height,
  };
}

/** The visible world rectangle, independent of device pixels and browser chrome. */
export interface CanvasViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}
export function fitPeerViewport(view: CanvasViewport, size: { width: number; height: number }) {
  if (
    ![view.x, view.y, view.width, view.height, size.width, size.height].every(Number.isFinite) ||
    Math.min(size.width, size.height, view.width, view.height) <= 0
  )
    return;
  const value = Math.min(30, Math.max(0.01, Math.min(size.width / view.width, size.height / view.height)));
  return {
    zoom: { value },
    scrollX: size.width / (2 * value) - view.x - view.width / 2,
    scrollY: size.height / (2 * value) - view.y - view.height / 2,
  };
}

/** The prefetch margin stays constant in CSS pixels at every zoom level. */
export function canvasNodeWindow(view: CanvasViewport & { zoom: number }, margin = 240) {
  const { x, y, width, height, zoom } = view;
  const measured = width > 0 && height > 0 && zoom > 0 && [x, y, width, height, zoom].every(Number.isFinite);
  const left = -x - margin / zoom,
    top = -y - margin / zoom;
  const right = (width + margin) / zoom - x,
    bottom = (height + margin) / zoom - y;
  // Fail open until the host is measured. Test separation so large spanning cards stay mounted.
  return (value: CanvasViewport & { angle?: number }) => {
    const rect = rotatedBounds(value);
    return (
      !measured ||
      !(rect.x > right || rect.y > bottom || rect.x + rect.width < left || rect.y + rect.height < top)
    );
  };
}
