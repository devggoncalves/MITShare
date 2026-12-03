import { Navigate, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import OpenAppPage from "./pages/OpenAppPage";
import WatchPage from "./pages/WatchPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/open" element={<OpenAppPage />} />
      <Route path="/s/:code" element={<WatchPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
