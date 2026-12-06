export default function MapDiscoveryToolbar({
  minimumRating,
  onMinimumRatingChange,
  radiusKm,
  onRadiusChange,
  placeQuery,
  onPlaceQueryChange,
  onSearch,
  hasSearchCenter,
  hasGoogleKey,
  searching,
}) {
  return (
    <div className="discovery-toolbar">
      <label className="place-name-search">
        <span className="sr-only">Filter places by name</span>
        <input
          onChange={(event) => onPlaceQueryChange(event.target.value)}
          placeholder="Search nearby places"
          type="search"
          value={placeQuery}
        />
      </label>
      <details className="discovery-filters">
        <summary>Filters</summary>
        <div className="discovery-controls">
          <label>
            <span>Minimum rating</span>
            <select
              aria-label="Minimum place rating"
              onChange={(event) => onMinimumRatingChange(Number(event.target.value))}
              value={minimumRating}
            >
              <option value={0}>Any</option>
              <option value={3}>3.0+</option>
              <option value={4}>4.0+</option>
              <option value={4.5}>4.5+</option>
            </select>
          </label>
          <label>
            <span>Search area</span>
            <select
              aria-label="Nearby search radius"
              onChange={(event) => onRadiusChange(Number(event.target.value))}
              value={radiusKm}
            >
              <option value={2}>2 km</option>
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
            </select>
          </label>
          <button
            className="button button--primary discovery-search"
            disabled={!hasSearchCenter || !hasGoogleKey || searching}
            onClick={onSearch}
            type="button"
          >
            {searching ? "Searching…" : "Search map"}
          </button>
        </div>
      </details>
    </div>
  );
}
