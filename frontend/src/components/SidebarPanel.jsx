import { useId } from "react";

export default function SidebarPanel({ title, count, open, onToggle, buttonRef, children }) {
  const id = useId();
  const headingId = `${id}-heading`;

  return (
    <section className="sidebar-panel">
      <h2 className="sidebar-panel__heading">
        <button
          aria-controls={id}
          aria-expanded={open}
          className="sidebar-panel__toggle"
          id={headingId}
          onClick={onToggle}
          ref={buttonRef}
          type="button"
        >
          <span>{title}</span>
          {count != null && <span className="count-pill">{count.toLocaleString()}</span>}
          <span aria-hidden="true" className="sidebar-panel__chevron" />
        </button>
      </h2>
      <div aria-labelledby={headingId} className="sidebar-panel__content" hidden={!open} id={id} role="region">
        {children}
      </div>
    </section>
  );
}
