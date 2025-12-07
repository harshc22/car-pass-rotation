import React from "react";
import { getRotationForDate } from "./lib/pass";

export default function Home() {
  // get rotation using server-side logic (midnight in America/New_York)
  const rot = getRotationForDate();

  let content: React.ReactNode;
  let upcomingItems: { display: string; name: string }[] = [];

  if (!rot.namesCount) {
    content = (
      <div className="empty-state">
        Rotation not configured. Add `PASS_NAMES_JSON` env or
        <code>secrets/pass-names.json</code> on the server.
      </div>
    );
  } else if (!rot.started) {
    content = (
      <>
        <div className="today-label">Rotation not started yet</div>
        <div className="today-date">{rot.todayYmd}</div>
        <div className="empty-state">
          The rotation begins on <strong>{rot.startDateYmd}</strong>.
        </div>
      </>
    );
  } else {
    content = (
      <>
        <div className="today-label">Today</div>
        <div className="today-date">{rot.todayYmd}</div>
        <div className="today-name">{rot.todayName}</div>
      </>
    );

    upcomingItems = rot.upcoming.map((u) => ({ display: u.display, name: u.name }));
  }

  return (
    <main className="root">
      <div className="app">
        <header className="app-header">
          <div>
            <div className="app-title">Car Pass Rotation</div>
          </div>
        </header>

        <section className="today-card">
          <div>{content}</div>
        </section>

        <section className="upcoming">
          <div className="upcoming-title">Next days</div>
          <ul className="upcoming-list">
            {upcomingItems.map((item) => (
              <li key={item.display} className="upcoming-item">
                <span className="upcoming-date">{item.display}</span>
                <span className="upcoming-name">{item.name}</span>
              </li>
            ))}
            {rot.namesCount > 0 && rot.started && upcomingItems.length === 0 && (
              <li className="upcoming-item">
                <span className="upcoming-date">–</span>
                <span className="upcoming-name">No upcoming days yet in this window.</span>
              </li>
            )}
          </ul>
        </section>
      </div>
    </main>
  );
}
