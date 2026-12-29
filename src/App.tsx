import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

/** Follows the system light/dark setting; no manual toggle. */
function useSystemTheme() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
}

export default function App() {
  useSystemTheme();
  const location = useLocation();
  const [title, setTitle] = useState("Table Tennis Scorer");

  useEffect(() => {
    if (location.pathname === "/new") setTitle("New Match");
    else if (location.pathname.startsWith("/match/")) setTitle("Match");
    else setTitle("Table Tennis Scorer");
    document.title = `${title} · TT Scorer`;
  }, [location.pathname, title]);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      <Outlet />
    </div>
  );
}
