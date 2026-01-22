import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Host from "./pages/Host";
import Join from "./pages/Join";
import Players from "./pages/Players";
import SharedDraftResults from "./components/SharedDraftResults";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Host />} />
        <Route path="/host" element={<Host />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="/join" element={<Join />} />
        <Route path="/dev_test" element={<Players />} />
        <Route path="/share/:encodedData" element={<SharedDraftResults />} />
      </Routes>
    </Router>
  );
}
