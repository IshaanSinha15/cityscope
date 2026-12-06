import { useEffect, useId, useRef, useState } from "react";
import { GOOGLE_MAPS_API_KEY } from "../constants/map";
import { loadGoogleMaps, resolveBengaluruArea, suggestBengaluruAreas } from "../services/googleMaps";

export default function AreaSearch({
  query,
  onQueryChange,
  selectedAreaName,
  onSelectArea,
  onSearchSavedNeighborhoods,
  googleEnabled,
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [result, setResult] = useState(null);
  const [resolving, setResolving] = useState(false);
  const sessionToken = useRef(null);
  const selection = useRef(0);
  const input = query.trim();
  const canSuggest = googleEnabled && open && !resolving && input.length >= 3 && input !== selectedAreaName;
  const currentResult = result?.input === input ? result : null;
  const suggestions = canSuggest ? currentResult?.suggestions ?? [] : [];

  useEffect(() => {
    if (!canSuggest) return;

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const maps = await loadGoogleMaps(GOOGLE_MAPS_API_KEY);
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await maps.importLibrary("places");
        if (!active) return;
        sessionToken.current ??= new AutocompleteSessionToken();
        const suggestions = await suggestBengaluruAreas(AutocompleteSuggestion, input, sessionToken.current);
        if (active) setResult({ input, suggestions });
      } catch {
        if (active) setResult({ input, error: "Google area search is unavailable. You can still search saved neighborhoods." });
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [canSuggest, input]);

  function closeSuggestions() {
    setOpen(false);
    setActiveIndex(-1);
    setResult(null);
    sessionToken.current = null;
  }

  async function chooseArea(prediction) {
    const selectionId = ++selection.current;
    closeSuggestions();
    setResolving(true);
    try {
      const area = await resolveBengaluruArea(prediction);
      if (selectionId === selection.current) onSelectArea(area);
    } catch {
      if (selectionId === selection.current) {
        setResult({ input, error: "Could not open that area. Try another suggestion." });
        setOpen(true);
      }
    } finally {
      if (selectionId === selection.current) setResolving(false);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    if (resolving) return;
    if (suggestions.length) {
      void chooseArea(suggestions[Math.max(activeIndex, 0)]);
    } else if (!canSuggest || currentResult) {
      closeSuggestions();
      onSearchSavedNeighborhoods(input);
    }
  }

  function handleKeys(event) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeSuggestions();
    } else if (suggestions.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => current < 0
        ? direction === 1 ? 0 : suggestions.length - 1
        : (current + direction + suggestions.length) % suggestions.length);
    }
  }

  return (
    <form
      className="explore-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeSuggestions();
      }}
      onSubmit={submitSearch}
      role="search"
    >
      <span className="explore-search__city">Bengaluru</span>
      <input
        aria-activedescendant={suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined}
        aria-autocomplete="list"
        aria-controls={suggestions.length ? listId : undefined}
        aria-expanded={suggestions.length > 0}
        aria-label="Search any area in Bengaluru"
        autoComplete="off"
        onChange={(event) => {
          selection.current += 1;
          setResolving(false);
          setActiveIndex(-1);
          setResult(null);
          setOpen(true);
          if (!event.target.value.trim()) sessionToken.current = null;
          onQueryChange(event.target.value);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeys}
        placeholder="Search any area"
        role="combobox"
        type="search"
        value={query}
      />
      <button aria-label="Search Bengaluru" className="explore-search__submit" type="submit">
        <span aria-hidden="true" className="search-icon" />
      </button>
      {(canSuggest || resolving) && (
        <div className="area-suggestions">
          {suggestions.length > 0 ? (
            <>
              <ul aria-label="Bengaluru areas" className="area-suggestions__list" id={listId} role="listbox">
                {suggestions.map((prediction, index) => (
                  <li
                    aria-selected={index === activeIndex}
                    id={`${listId}-${index}`}
                    key={prediction.placeId}
                    onClick={() => void chooseArea(prediction)}
                    onMouseDown={(event) => event.preventDefault()}
                    role="option"
                  >
                    <strong>{prediction.mainText?.toString() ?? prediction.text.toString()}</strong>
                    {prediction.secondaryText && <small>{prediction.secondaryText.toString()}</small>}
                  </li>
                ))}
              </ul>
              <p className="google-attribution area-suggestions__attribution" translate="no">Google Maps</p>
            </>
          ) : (
            <p className="area-suggestions__status" role="status">
              {resolving ? "Opening area…" : currentResult?.error
                ?? (currentResult ? "No matching areas in Bengaluru." : "Finding areas…")}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
