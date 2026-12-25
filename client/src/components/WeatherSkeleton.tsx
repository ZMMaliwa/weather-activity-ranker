/** The shape of the screen while a place loads, so the layout doesn't jump when it arrives. */
export function WeatherSkeleton() {
  return (
    <div className="skeleton" aria-hidden="true">
      <div className="skeleton-hero">
        <span className="bone" style={{ width: "9rem", height: "0.8rem" }} />
        <span className="bone" style={{ width: "11rem", height: "2rem" }} />
        <span className="bone" style={{ width: "8rem", height: "5.5rem" }} />
        <span className="bone" style={{ width: "10rem", height: "1.1rem" }} />
      </div>
      <div className="cards">
        <div className="card area-activities skeleton-card" style={{ height: "17rem" }} />
        <div className="card area-hourly skeleton-card" style={{ height: "9rem" }} />
        <div className="card area-daily skeleton-card" style={{ height: "22rem" }} />
        <div className="card tile skeleton-card" />
        <div className="card tile skeleton-card" />
      </div>
    </div>
  );
}
