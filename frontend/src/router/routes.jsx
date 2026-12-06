import Dashboard from "../pages/Dashboard.jsx";
import Ideas from "../pages/Ideas.jsx";
import Planning from "../pages/Planning.jsx";
import Cycles from "../pages/Cycles.jsx";
import Settings from "../pages/Settings.jsx";

// Centralized route definitions.
//
// D02: detail and creation have their own URL. The optional segment keeps the same
// page mounted across list, detail and creation (data already loaded is not
// fetched again):
//   /ideas            list           /planning            list
//   /ideas/new        creation       /planning/new        creation (?ideaId= preselects)
//   /ideas/:ideaId    detail         /planning/:planningId detail
export const routes = [
  { path: "dashboard", element: <Dashboard /> },
  { path: "ideas/:ideaId?", element: <Ideas /> },
  { path: "planning/:planningId?", element: <Planning /> },
  // Stage 2: the cycle detail became a work screen with its own URL (/cycle/:cycleId).
  { path: "cycle/:cycleId?", element: <Cycles /> },
  { path: "settings", element: <Settings /> },
];
