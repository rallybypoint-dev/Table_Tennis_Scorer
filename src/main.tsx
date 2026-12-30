import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import App from "./App";
import Home from "./screens/Home";
import Setup from "./screens/Setup";
import LiveMatch from "./screens/LiveMatch";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="new" element={<Setup />} />
          <Route path="match/:id" element={<LiveMatch />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
