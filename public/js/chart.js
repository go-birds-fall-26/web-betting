import { createChart } from 'https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.0/+esm';

const chartLook = {
  autoSize: true,
  layout: {
    background: { color: 'transparent' },
    textColor: '#a89a8a',
    fontFamily: 'IBM Plex Mono, monospace',
  },
  grid: {
    vertLines: { color: '#43362b' },
    horzLines: { color: '#43362b' },
  },
  rightPriceScale: { borderColor: '#43362b' },
  timeScale: { borderColor: '#43362b' },
};

export function drawLineChart(element, lines) {
  const chart = createChart(element, chartLook);

  lines.forEach(line => {
    chart.addLineSeries({ color: line.color }).setData(line.points);
  });

  chart.timeScale().fitContent();
}

// points look like [{ time: '2026-11-09', value: 50 }]
export function drawAreaChart(element, points) {
  const chart = createChart(element, chartLook);

  const series = chart.addAreaSeries({
    lineColor: '#129b62',
    topColor: 'rgba(18, 155, 98, 0.4)',
    bottomColor: 'rgba(18, 155, 98, 0)',
  });

  series.setData(points);
  chart.timeScale().fitContent();
}
