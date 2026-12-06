import AreaSearch from "./AreaSearch";
import Brand from "./Brand";
import { DISCOVERY_MODES } from "../services/googleMaps";

export default function AppHeader({ user, onSignOut, onShowReviews, areaSearch, mode, onModeChange }) {
  return (
    <header className="explore-header">
      <div className="topbar">
        <Brand />
        <AreaSearch {...areaSearch} />
        <div className="account">
          <span className="avatar" title={user.name}>{user.name.slice(0, 1).toUpperCase()}</span>
          <button className="button button--quiet" onClick={onShowReviews} type="button">My reviews</button>
          <button className="button button--quiet" onClick={onSignOut} type="button">Sign out</button>
        </div>
      </div>
      <div aria-label="Nearby place categories" className="explore-categories" role="group">
        {DISCOVERY_MODES.map((item) => (
          <button
            aria-pressed={mode.id === item.id}
            className={`discovery-chip ${mode.id === item.id ? "is-active" : ""}`}
            key={item.id}
            onClick={() => onModeChange(item)}
            type="button"
          >
            {item.id === "all" ? "All places" : item.label}
          </button>
        ))}
      </div>
    </header>
  );
}
