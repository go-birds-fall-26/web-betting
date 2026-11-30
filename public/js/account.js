import { drawAreaChart } from './chart.js';
import './tabs.js';

const chartElement = document.getElementById('value-chart');

drawAreaChart(chartElement, JSON.parse(chartElement.dataset.points));
