import { useCallback, useEffect, useState } from "react";
import api from "../api";

const EMPTY_REVIEWS = [];

export default function useReviewList(path, userId) {
  const [results, setResults] = useState({});
  const key = path && userId ? `${userId}:${path}` : null;

  const refresh = useCallback(async (signal) => {
    if (!key) return;

    try {
      const { data } = await api.get(path, { signal });
      if (!signal?.aborted) {
        setResults((current) => ({ ...current, [key]: { status: "ready", data } }));
      }
    } catch (error) {
      if (signal?.aborted) return;
      setResults((current) => ({ ...current, [key]: { status: "error" } }));
      throw error;
    }
  }, [key, path]);

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch(() => {});
    return () => controller.abort();
  }, [refresh]);

  function retry() {
    setResults((current) => ({ ...current, [key]: { status: "loading" } }));
    refresh().catch(() => {});
  }

  const result = key ? results[key] : null;
  return {
    reviews: result?.data ?? EMPTY_REVIEWS,
    status: result?.status ?? "loading",
    refresh,
    retry,
  };
}
