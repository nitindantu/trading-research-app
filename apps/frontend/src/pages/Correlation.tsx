import { useQuery } from '@tanstack/react-query';
import Plot from 'react-plotly.js';
import { api } from '../api';
import { Spinner, SectionTitle } from '../components/ui';

const CARD = '#161b22';

export default function Correlation() {
  const { data, isLoading } = useQuery({ queryKey: ['correlation'], queryFn: api.correlation });

  if (isLoading) return <div className="p-8"><Spinner /></div>;
  if (!data) return null;

  const trace: Plotly.Data = {
    type: 'heatmap',
    z: data.matrix,
    x: data.labels,
    y: data.labels,
    colorscale: [
      [0, '#f85149'], [0.25, '#f0883e'], [0.45, '#21262d'],
      [0.55, '#21262d'], [0.75, '#3fb950'], [1, '#26a641'],
    ],
    zmin: -1, zmax: 1,
    hovertemplate: '%{y}<br>%{x}<br>Correlation: <b>%{z:.2f}</b><extra></extra>',
    colorbar: { thickness: 12, title: 'ρ', titlefont: { size: 11 }, tickfont: { size: 9 } },
  } as any;

  return (
    <div className="p-8 max-w-7xl">
      <SectionTitle num="§ Correlation" title="Strategy Correlation Matrix" sub="Proxy via symbol/category similarity. Same symbol ≈ 0.75, same category ≈ 0.4" />

      <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-3 mb-6">
        <Plot
          data={[trace]}
          layout={{
            paper_bgcolor: CARD,
            plot_bgcolor: CARD,
            font: { family: "'Courier New', monospace", color: '#e6edf3', size: 10 },
            margin: { l: 140, r: 80, t: 20, b: 140 },
            height: Math.max(500, data.labels.length * 22 + 160),
            xaxis: { tickangle: -45, tickfont: { size: 9 }, gridcolor: '#21262d' },
            yaxis: { tickfont: { size: 9 }, gridcolor: '#21262d' },
          } as any}
          config={{ displayModeBar: false, responsive: true }}
          style={{ width: '100%' }}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        {[
          { label: 'Highly Correlated (> 0.7)', color: '#3fb950', desc: 'Strategies that move together — limited diversification benefit' },
          { label: 'Low Correlation (< 0.3)',   color: '#58a6ff', desc: 'Good diversifiers — combine for portfolio risk reduction' },
          { label: 'Negative Correlation',       color: '#f85149', desc: 'Natural hedges — excellent pair trading candidates' },
        ].map(({ label, color, desc }) => (
          <div key={label} className="bg-[#161b22] border border-[#30363d] rounded-lg p-3">
            <div style={{ color }} className="font-bold mb-1">{label}</div>
            <div className="text-muted text-[10px]">{desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
