import { useEffect, useState } from "react";
import { googleRatingFor } from "../constants/mapMarkers";

const MINIMUM_SAFETY_REVIEWS = 3;

export default function PlaceDetail({
  place,
  reviews,
  reviewStatus,
  onRetryReviews,
  ownReview,
  userId,
  busy,
  notice,
  onSaveReview,
  onDeleteReview,
  backToNeighborhood,
  onClose,
}) {
  const [reviewText, setReviewText] = useState("");
  const [rating, setRating] = useState(4);
  const [reviewSort, setReviewSort] = useState("recent");
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : null;
  const hasReliableSample = reviews.length >= MINIMUM_SAFETY_REVIEWS;
  const googleRating = googleRatingFor(place);
  const sortedReviews = [...reviews].sort((first, second) => reviewSort === "rating"
    ? second.rating - first.rating || new Date(second.createdAt) - new Date(first.createdAt)
    : new Date(second.createdAt) - new Date(first.createdAt));

  useEffect(() => {
    setReviewText(ownReview?.reviewText ?? "");
    setRating(ownReview?.rating ?? 4);
  }, [place.id, place.googlePlaceId, ownReview?.id, ownReview?.reviewText, ownReview?.rating]);

  function submitReview(event) {
    event.preventDefault();
    onSaveReview({ rating: Number(rating), reviewText });
  }

  return (
    <div className="detail-panel">
      <div className="detail-body place-detail">
        <button className="text-button" onClick={onClose} type="button">
          {backToNeighborhood ? "← Neighborhood" : "← Nearby places"}
        </button>
        <p className="eyebrow">{place.primaryType?.replaceAll("_", " ") || place.category || "LOCAL PLACE"}</p>
        <h2>{place.name}</h2>
        {place.address && <p className="detail-description">{place.address}</p>}
        {place.googleMapsUri && (
          <a href={place.googleMapsUri} rel="noreferrer" target="_blank">View on Google Maps</a>
        )}

        <div className="rating-card">
          <div className="rating-number">
            {hasReliableSample ? averageRating.toFixed(1) : "—"}
            <span>/5</span>
          </div>
          <div className="rating-info">
            <strong>Community safety feedback</strong>
            <small>
              {hasReliableSample
                ? `${reviews.length} CityScope reviews`
                : `${reviews.length} of ${MINIMUM_SAFETY_REVIEWS} reviews needed before showing a score`}
            </small>
            {place.source === "GOOGLE" && (
              <small>{googleRating == null
                ? "No Google rating available"
                : `Google rating: ${googleRating.toFixed(1)} (${place.reviewCount} ratings)`}</small>
            )}
          </div>
        </div>
        <p className="form-footnote">
          Community opinions are not official safety data or a guarantee of personal safety.
        </p>

        <div className="review-heading">
          <h3>Community reviews</h3>
          <label className="review-sort">
            <span className="sr-only">Sort reviews</span>
            <select aria-label="Sort community reviews" onChange={(event) => setReviewSort(event.target.value)} value={reviewSort}>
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
                <button className="text-button text-button--danger" onClick={onDeleteReview} type="button">
                  Delete your review
                </button>
              )}
            </article>
          )) : <p className="empty-copy">Be the first to share a community safety perspective.</p>)}
        </div>
        <form className="review-form" onSubmit={submitReview}>
          <label htmlFor="place-rating">Your safety rating</label>
          <select id="place-rating" value={rating} onChange={(event) => setRating(event.target.value)}>
            {[5, 4, 3, 2, 1].map((value) => (
              <option value={value} key={value}>{value} / 5</option>
            ))}
          </select>
          <label htmlFor="place-review">Your review</label>
          <textarea
            id="place-review"
            maxLength="2000"
            minLength="1"
            placeholder="Describe your experience…"
            required
            rows="3"
            value={reviewText}
            onChange={(event) => setReviewText(event.target.value)}
          />
          <button className="button button--primary button--wide" disabled={busy || reviewStatus !== "ready"}>
            {busy ? "Saving…" : ownReview ? "Update my review" : "Share your review"}
          </button>
          <small className="form-footnote">One review per account for this place. You can edit or remove yours anytime.</small>
        </form>
        {notice && <p className="notice" role="status">{notice}</p>}
      </div>
    </div>
  );
}
