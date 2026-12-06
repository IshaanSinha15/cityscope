export default function ReviewHistory({
  neighborhoodReviews,
  placeReviews,
  neighborhoods,
  loading,
  error,
  onClose,
  onSelectNeighborhood,
  onSelectPlace,
}) {
  const entries = [
    ...neighborhoodReviews.map((review) => ({
      ...review,
      kind: "neighborhood",
      title: neighborhoods.find((item) => item.id === review.neighborhoodId)?.name ?? "Neighborhood",
    })),
    ...placeReviews.map((review) => ({
      ...review,
      kind: "place",
      title: review.placeName
        ?? `Google place · ${(review.googlePlaceId ?? "").slice(-8)}`,
    })),
  ].sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));

  function openEntry(entry) {
    if (entry.kind === "neighborhood") {
      onSelectNeighborhood(entry.neighborhoodId);
    } else {
      onSelectPlace(entry);
    }
    onClose();
  }

  return (
    <div className="review-history-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        aria-labelledby="review-history-title"
        aria-modal="true"
        className="review-history"
        role="dialog"
      >
        <div className="review-history__heading">
          <div>
            <p className="eyebrow">YOUR CONTRIBUTIONS</p>
            <h2 id="review-history-title">My reviews</h2>
          </div>
          <button aria-label="Close review history" className="text-button" onClick={onClose} type="button">×</button>
        </div>
        {loading && <p className="empty-copy">Loading your reviews…</p>}
        {error && <p className="notice" role="alert">{error}</p>}
        {!loading && !error && (
          <div className="review-history__list">
            {entries.map((entry) => (
              <article className="review-history__item" key={`${entry.kind}-${entry.id}`}>
                <div>
                  <strong>{entry.title}</strong>
                  <small>{entry.kind === "neighborhood" ? "Neighborhood safety" : "Place safety"} · ★ {entry.rating}</small>
                  <p>{entry.reviewText}</p>
                </div>
                <button className="button button--outline" onClick={() => openEntry(entry)} type="button">
                  Open
                </button>
              </article>
            ))}
            {!entries.length && <p className="empty-copy">You haven’t shared a review yet.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
