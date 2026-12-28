import { BrowserRouter, Routes, Route } from "react-router-dom";

import AppLayout from "./components/layout/AppLayout";
import Home from "./pages/Home";
import Mortgage from "./pages/Mortgage";
import Bonds from "./pages/Bonds";
import Swaps from "./pages/Swaps";
import Options from "./pages/Options";
import Exposure from "./pages/Exposure";
import CVA from "./pages/CVA";
import MarketRates from "./pages/MarketRates";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/mortgage" element={<Mortgage />} />
          <Route path="/bonds" element={<Bonds />} />
          <Route path="/swaps" element={<Swaps />} />
          <Route path="/options" element={<Options />} />
          <Route path="/exposure" element={<Exposure />} />
          <Route path="/cva" element={<CVA />} />
          <Route path="/market-rates" element={<MarketRates />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
