"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/providers";
import {
  deleteReview,
  getProductReviews,
  submitReview,
  updateReview,
} from "@/lib/api";
import type { ProductReviews } from "@/lib/types";
import { StarIcon } from "@/components/icons";

const MAX_COMMENT_LENGTH = 1000;
const RATING_STEPS = [1, 2, 3, 4, 5];

function Stars({ value, size = 13 }: { value: number; size?: number }) {
  const filled = Math.round(value);
  return (
    <span
      className="review-stars"
      role="img"
      aria-label={`${value.toFixed(1)} out of 5 stars`}
    >
      {RATING_STEPS.map((step) => (
        <StarIcon
          key={step}
          width={size}
          height={size}
          style={{ opacity: step <= filled ? 1 : 0.22 }}
        />
      ))}
    </span>
  );
}

function when(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function Reviews({
  productId,
  productRating,
}: {
  productId: string;
  productRating: number;
}) {
  const { user, loading: accountLoading } = useStore();
  const [data, setData] = useState<ProductReviews | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await getProductReviews(productId);
      setData(next);
      setError("");
      const own = next.reviews.find((review) => review.mine);
      if (own) {
        setRating(own.rating);
        setComment(own.comment);
        setEditing(false);
      }
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const own = data?.reviews.find((review) => review.mine) ?? null;
  const summary = data?.summary ?? { average: 0, count: 0 };
  const shownRating = summary.count > 0 ? summary.average : productRating;
  const formOpen = Boolean(user) && (!own || editing);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = comment.trim();
    if (!trimmed) {
      setFormError("Write a few words about the product.");
      return;
    }
    setSaving(true);
    setFormError("");
    setNotice("");
    try {
      if (own) await updateReview(productId, { rating, comment: trimmed });
      else await submitReview(productId, { rating, comment: trimmed });
      setNotice(own ? "Your review is updated." : "Thanks — your review is published.");
      setEditing(false);
      await load();
    } catch (caught) {
      setFormError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    setFormError("");
    setNotice("");
    try {
      await deleteReview(productId);
      setNotice("Your review was removed.");
      setConfirming(false);
      setComment("");
      setRating(5);
      await load();
    } catch (caught) {
      setFormError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="section reviews" id="reviews">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Reviews</span>
          <h2>What people say.</h2>
        </div>
        <div className="review-summary">
          <b>{shownRating.toFixed(1)}</b>
          <div>
            <Stars value={shownRating} />
            <small>
              {summary.count === 0
                ? "No reviews yet"
                : `${summary.count} review${summary.count === 1 ? "" : "s"}`}
            </small>
          </div>
        </div>
      </div>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="review-notice" role="status">
          {notice}
        </p>
      )}

      {!accountLoading && !user && (
        <div className="review-signin">
          <p>Sign in to rate this product and leave a review.</p>
          <Link className="primary-link ghost" href="/login">
            Sign in
          </Link>
        </div>
      )}

      {own && !editing && (
        <div className="review-actions review-own-actions">
          <small>Your review is published.</small>
          <button
            className="review-link"
            type="button"
            onClick={() => {
              setEditing(true);
              setNotice("");
            }}
          >
            Edit your review
          </button>
          {confirming ? (
            <>
              <span className="review-confirm">Delete this review?</span>
              <button
                className="review-link danger"
                type="button"
                onClick={() => void remove()}
                disabled={saving}
              >
                Delete
              </button>
              <button
                className="review-link"
                type="button"
                onClick={() => setConfirming(false)}
              >
                Keep it
              </button>
            </>
          ) : (
            <button
              className="review-link"
              type="button"
              onClick={() => setConfirming(true)}
            >
              Delete
            </button>
          )}
        </div>
      )}

      {formOpen && (
        <form className="review-form" onSubmit={save}>
          <div className="review-form-head">
            <h3>{own ? "Edit your review" : "Write a review"}</h3>
            <div className="review-picker" role="radiogroup" aria-label="Rating">
              {RATING_STEPS.map((step) => (
                <button
                  key={step}
                  type="button"
                  role="radio"
                  aria-checked={rating === step}
                  aria-label={`${step} star${step === 1 ? "" : "s"}`}
                  className={step <= rating ? "picked" : undefined}
                  onClick={() => setRating(step)}
                >
                  <StarIcon width={18} height={18} />
                </button>
              ))}
            </div>
          </div>
          <label>
            Your review
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={MAX_COMMENT_LENGTH}
              rows={4}
              placeholder="What did you like or dislike?"
              required
            />
          </label>
          {formError && (
            <p className="field-error" role="alert">
              {formError}
            </p>
          )}
          <div className="review-actions">
            <button className="btn" type="submit" disabled={saving}>
              {saving ? "Saving…" : own ? "Save changes" : "Publish review"}
            </button>
            {own && (
              <button
                className="review-link"
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </button>
            )}
            <small>
              {comment.trim().length}/{MAX_COMMENT_LENGTH}
            </small>
          </div>
        </form>
      )}

      {loading ? (
        <p role="status">Loading reviews…</p>
      ) : data && data.reviews.length ? (
        <ul className="review-list">
          {data.reviews.map((review) => (
            <li
              key={review.id}
              className={`review-item${review.mine ? " mine" : ""}`}
            >
              <header>
                <b>
                  {review.authorName}
                  {review.mine && <span className="review-you">You</span>}
                </b>
                <small>{when(review.createdAt)}</small>
              </header>
              <Stars value={review.rating} />
              <p>{review.comment}</p>
            </li>
          ))}
        </ul>
      ) : (
        !error && (
          <p className="review-empty" role="status">
            No reviews yet. Be the first to review this product.
          </p>
        )
      )}
    </section>
  );
}
