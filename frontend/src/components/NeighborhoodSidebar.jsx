export default function NeighborhoodSidebar({
  neighborhoods,
  selectedId,
  origin,
  onSelect,
}) {
  const safetyScoreIsReliable = (neighborhood) => neighborhood.reviewCount >= 3;

  return (
    <div className="neighborhood-browser">
      <p className="neighborhood-order">{origin ? "Nearest to your location first" : "Use My location to sort by distance."}</p>
      <div className="neighborhood-list">
        {neighborhoods.map((neighborhood) => (
          <button
            className={`neighborhood-row ${selectedId === neighborhood.id ? "is-selected" : ""}`}
            key={neighborhood.id}
            onClick={() => onSelect(neighborhood)}
            type="button"
          >
            <span className="row-copy">
              <strong>{neighborhood.name}</strong>
              <small>
                {origin && neighborhood.distanceKm != null
                  ? `${neighborhood.distanceKm.toFixed(1)} km · `
                  : ""}
                {neighborhood.reviewCount} {neighborhood.reviewCount === 1 ? "local review" : "local reviews"}
              </small>
            </span>
            <span className="row-score">
              {!safetyScoreIsReliable(neighborhood) || neighborhood.averageRating == null
                ? "—"
                : neighborhood.averageRating.toFixed(1)}
              <small>{safetyScoreIsReliable(neighborhood) ? "safety ★" : "insufficient data"}</small>
            </span>
          </button>
        ))}
        {neighborhoods.length === 0 && <p className="empty-copy">No saved neighborhoods are available.</p>}
      </div>
      <p className="sidebar-foot">Neighborhood scores reflect community reviews.</p>
    </div>
  );
}
