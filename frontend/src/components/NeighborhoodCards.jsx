const neighborhoodArt = {
  Indiranagar: ["central-bengaluru", "left top"],
  Koramangala: ["central-bengaluru", "right top"],
  Jayanagar: ["central-bengaluru", "left bottom"],
  Malleshwaram: ["central-bengaluru", "right bottom"],
  Whitefield: ["greater-bengaluru", "left top"],
  Rajajinagar: ["greater-bengaluru", "right top"],
  "HSR Layout": ["greater-bengaluru", "left bottom"],
  Yelahanka: ["greater-bengaluru", "right bottom"],
};

const displayOrder = Object.keys(neighborhoodArt);

export default function NeighborhoodCards({ neighborhoods, selectedId, hasLocation, onSelect }) {
  const results = hasLocation ? neighborhoods : [...neighborhoods].sort((first, second) => {
    const orderOf = (name) => {
      const index = displayOrder.indexOf(name);
      return index === -1 ? displayOrder.length : index;
    };
    return orderOf(first.name) - orderOf(second.name);
  });

  return (
    <section aria-labelledby="neighborhood-results-heading" className="neighborhood-results">
      <div className="results-heading">
        <div>
          <h1 id="neighborhood-results-heading" tabIndex={-1}>Explore Bengaluru</h1>
          <p>{results.length} {results.length === 1 ? "neighborhood" : "neighborhoods"}</p>
        </div>
        <small>Illustrative imagery</small>
      </div>
      {results.length > 0 ? (
        <ul className="neighborhood-cards">
          {results.map((neighborhood) => {
            const [sheet, position] = neighborhoodArt[neighborhood.name] ?? [];
            const accessIndex = neighborhood.livabilityScore;
            return (
              <li key={neighborhood.id}>
                <button
                  aria-current={selectedId === neighborhood.id ? "true" : undefined}
                  aria-label={`Explore ${neighborhood.name}`}
                  className="neighborhood-card"
                  onClick={() => onSelect(neighborhood)}
                  type="button"
                >
                  <span
                    aria-hidden="true"
                    className="neighborhood-card__photo"
                    style={sheet ? {
                      backgroundImage: `url("/neighborhoods/${sheet}.webp")`,
                      backgroundPosition: position,
                    } : undefined}
                  />
                  <span className="neighborhood-card__body">
                    <span className="neighborhood-card__title">
                      <strong>{neighborhood.name}</strong>
                      {accessIndex != null && <span className="neighborhood-card__access">Access {accessIndex}/100</span>}
                    </span>
                    <span className="neighborhood-card__meta">
                      {neighborhood.distanceKm != null
                        ? `${neighborhood.distanceKm.toFixed(1)} km away`
                        : neighborhood.city}
                      <span aria-hidden="true">·</span>
                      {neighborhood.reviewCount} {neighborhood.reviewCount === 1 ? "review" : "reviews"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="results-empty">No neighborhoods match your search.</p>}
    </section>
  );
}
