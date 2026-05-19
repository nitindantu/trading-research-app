import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Strategies from './pages/Strategies';
import StrategyDetail from './pages/StrategyDetail';
import Portfolio from './pages/Portfolio';
import Pipeline from './pages/Pipeline';
import Correlation from './pages/Correlation';
import Compare from './pages/Compare';

export default function App() {
  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar />
      <main className="ml-52 flex-1 min-h-screen">
        <Routes>
          <Route path="/"                  element={<Dashboard />} />
          <Route path="/strategies"        element={<Strategies />} />
          <Route path="/strategies/:id"    element={<StrategyDetail />} />
          <Route path="/portfolio"         element={<Portfolio />} />
          <Route path="/pipeline"          element={<Pipeline />} />
          <Route path="/correlation"       element={<Correlation />} />
          <Route path="/compare"           element={<Compare />} />
        </Routes>
      </main>
    </div>
  );
}
