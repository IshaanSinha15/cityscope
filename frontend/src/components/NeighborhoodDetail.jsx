import { useEffect, useState } from "react";

export default function NeighborhoodDetail({
  neighborhood,
  reviews,
  reviewStatus,
  onRetryReviews,
  ownReview,
  userId,
  busy,
  notice,
  onSelectPlace,
  onSaveReview,
  onDeleteReview,
}) {
  const [reviewText, setReviewText] = useState("");
  const [rating, setRating] = useState(4);
  const [reviewSort, setReviewSort] = useState("recent");

  useEffect(() => {
    setReviewText(ownReview?.reviewText ?? "");
    setRating(ownReview?.rating ?? 4);
  }, [neighborhood?.id, ownReview?.id, ownReview?.reviewText, ownReview?.rating]);

  if (!neighborhood) {
    return (
      <div className="detail-panel">
        <div className="detail-empty">
          <span>✳</span>
          <h2>Choose a neighborhood</h2>
          <p>Select one on the map or from the list to see community reviews.</p>
        </div>
      </div>
    );
  }

  function submitReview(event) {
    event.preventDefault();
    onSaveReview({ rating: Number(rating), reviewText });
  }

  const hasReliableSafetySample = neighborhood.reviewCount >= 3;
  const roundedRating = Math.round(neighborhood.averageRating ?? 0);
  const stars = !hasReliableSafetySample || neighborhood.averageRating == null
    ? "No score yet"
    : `${"★".repeat(roundedRating)}${"☆".repeat(5 - roundedRating)}`;
  const sortedReviews = [...reviews].sort((first, second) => reviewSort === "rating"
    ? second.rating - first.rating || new Date(second.createdAt) - new Date(first.createdAt)
    : new Date(second.createdAt) - new Date(first.createdAt));

  return (
    <div className="detail-panel">
      <div className="detail-cover">
        <span className="cover-coordinates">BENGALURU · COMMUNITY GUIDE</span>
        <span className="cover-decoration cover-decoration--a" />
        <span className="cover-decoration cover-decoration--b" />
        <span className="cover-decoration cover-decoration--c" />
        <span className="cover-initial">{neighborhood.name.slice(0, 1)}</span>
      </div>
      <div className="detail-body">
        <p className="eyebrow">{neighborhood.city.toUpperCase()} · NEIGHBORHOOD</p>
        <h2>{neighborhood.name}</h2>
        <p className="detail-description">{neighborhood.description}</p>
        <div className="rating-card">
          <div className="rating-number">
            {!hasReliableSafetySample || neighborhood.averageRating == null
              ? "—"
              : neighborhood.averageRating.toFixed(1)}
            <span>/5</span>
          </div>
          <div className="rating-info">
            <div
              className="stars"
              aria-label={!hasReliableSafetySample || neighborhood.averageRating == null
                ? "Insufficient safety reviews"
                : `${neighborhood.averageRating.toFixed(1)} out of 5`}
            >
              {stars}
            </div>
            <strong>
              {neighborhood.reviewCount} {neighborhood.reviewCount === 1 ? "community review" : "community reviews"}
            </strong>
            <small>
              {hasReliableSafetySample
                ? "Community-reported; not official safety data"
                : "At least 3 reviews are needed to show a community score"}
            </small>
          </div>
        </div>
        <section className="neighborhood-intelligence" aria-label="Neighborhood access assessment">
          <div className="intelligence-heading">
            <div>
              <span className="eyebrow">PLACE ACCESS · APPROXIMATE</span>
              <h3>{neighborhood.livabilityScore == null
                ? "Not enough place data"
                : `${neighborhood.livabilityScore}/100 access index`}</h3>
            </div>
            <span>{neighborhood.dataCoveragePercent ?? 0}% categories represented</span>
          </div>
          <p className="form-footnote">
            Based on nearest stored places within 3 km of the approximate neighborhood center.
            It is not an official livability or safety score.
          </p>
          <div className="accessibility-grid">
            {(neighborhood.accessibility ?? []).map((indicator) => (
              <div className="accessibility-item" key={indicator.category}>
                <strong>{indicator.category}</strong>
                <span>{indicator.score == null ? "—" : `${Math.round(indicator.score)}/100`}</span>
                <small>
                  {indicator.nearbyPlaceCount} places
                  {indicator.nearestDistanceKm == null
                    ? ""
                    : ` · nearest ${indicator.nearestDistanceKm.toFixed(1)} km`}
                </small>
              </div>
            ))}
          </div>
          <small className="form-footnote">{neighborhood.dataSource}</small>
          {neighborhood.boundaryGeoJson == null && (
            <small className="form-footnote">Official boundary geometry is unavailable; the map uses an approximate center.</small>
          )}
        </section>
        <div className="review-heading review-heading--facilities">
          <h3>Nearby stored places</h3>
          <span>{neighborhood.nearbyPlaces?.length ?? 0}</span>
        </div>
        <div className="neighborhood-facilities">
          {(neighborhood.nearbyPlaces ?? []).map((place) => (
            <button
              className="neighborhood-facility"
              key={place.id}
              onClick={() => onSelectPlace(place)}
              type="button"
            >
              <strong>{place.name}</strong>
              <small>{place.category.replaceAll("_", " ").toLowerCase()} · {place.distanceKm?.toFixed(1)} km</small>
            </button>
          ))}
          {!neighborhood.nearbyPlaces?.length && (
            <p className="empty-copy">No stored OSM places are available for this area yet.</p>
          )}
        </div>
        <div className="review-heading review-heading--community">
          <h3>Community safety reviews</h3>
          <label className="review-sort">
            <span className="sr-only">Sort reviews</span>
            <select aria-label="Sort neighborhood reviews" onChange={(event) => setReviewSort(event.target.value)} value={reviewSort}>
              <option value="recent">Recent</option>
              <option value="rating">Highest rating</option>
            </select>
          </label>
          <span>{reviews.length}</span>
        </div>
        <div className="reviews-list" aria-busy={reviewStatus === "loading"}>
          {reviewStatus === "loading" && <p className="empty-copy" role="status">Loading community reviews…</p>}
          {reviewStatus === "error" && (
            <p className="notice" role="alert">
              Could not load reviews. <button className="text-button" onClick={onRetryReviews} type="button">Retry</button>
            </p>
          )}
          {reviewStatus === "ready" && (sortedReviews.length ? sortedReviews.map((review) => (
            <article className="review-card" key={review.id}>
              <div className="review-card__top">
                <span className="review-avatar">{review.reviewerName.slice(0, 1).toUpperCase()}</span>
                <strong>{review.reviewerName}</strong>
                <span className="review-score">★ {review.rating}</span>
              </div>
              <p>{review.reviewText}</p>
              {review.userId === userId && (
                <button className="text-button text-button--danger" onClick={onDeleteReview}>
                  Delete your review
                </button>
              )}
            </article>
          )) : <p className="empty-copy">Be the first to share a local perspective.</p>)}
        </div>
        <form className="review-form" onSubmit={submitReview}>
          <label htmlFor="rating">Your safety rating</label>
          <select id="rating" value={rating} onChange={(event) => setRating(event.target.value)}>
            {[5, 4, 3, 2, 1].map((value) => (
              <option value={value} key={value}>{value} / 5</option>
            ))}
          </select>
          <label htmlFor="review">Your neighborhood safety review</label>
          <textarea
            id="review"
            maxLength="2000"
            minLength="1"
            placeholder="Share what you appreciate or what could be better…"
            required
            rows="3"
            value={reviewText}
            onChange={(event) => setReviewText(event.target.value)}
          />
          <button className="button button--primary button--wide" disabled={busy || reviewStatus !== "ready"}>
            {busy ? "Saving…" : ownReview ? "Update my review" : "Share your review"}
          </button>
          <small className="form-footnote">One review per account. Community opinions are not a guarantee of personal safety.</small>
        </form>
        {notice && <p className="notice" role="status">{notice}</p>}
      </div>
    </div>
  );
}
