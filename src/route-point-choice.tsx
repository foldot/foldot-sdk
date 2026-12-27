import type { RoutePointReview, RoutePointMode } from './step-route';

export function RoutePointChoice({
  points,
  change,
}: {
  points: RoutePointReview;
  change: (mode: RoutePointMode) => void;
}) {
  const { total, covered, mode } = points;
  const keep = mode === 'keep';
  return (
    <div className="pr-route-points">
      <label className="pr-step-review">
        <input
          type="checkbox"
          aria-keyshortcuts="Space"
          title="Toggle keeping manual route points · Space"
          checked={keep}
          onChange={(e) => change(e.currentTarget.checked ? 'keep' : 'reset')}
        />
        Keep manual points
      </label>
      <p role="status">
        {keep
          ? covered
            ? `${covered} of ${total} covered by shapes will be removed.`
            : `${total} manual ${total === 1 ? 'point' : 'points'}`
          : `Reset ${total} manual ${total === 1 ? 'point' : 'points'} on confirmation.`}
      </p>
    </div>
  );
}
