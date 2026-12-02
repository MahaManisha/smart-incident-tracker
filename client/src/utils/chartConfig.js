import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';

// Register ChartJS components
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

// Global default options (Jet Black + Smoke Grey + Cherry Red | Orbitron + Inter + Rajdhani)
ChartJS.defaults.font.family = "'Inter', system-ui, sans-serif";
ChartJS.defaults.font.weight = '500';
ChartJS.defaults.color = '#A0A0A3';
ChartJS.defaults.borderColor = 'rgba(160, 160, 163, 0.16)';
ChartJS.defaults.scale.grid.color = 'rgba(160, 160, 163, 0.12)';
ChartJS.defaults.plugins.legend.labels.color = '#D1D1D4';
ChartJS.defaults.plugins.legend.labels.font = {
    family: "'Inter', system-ui, sans-serif",
    weight: '500',
    size: 12
};
ChartJS.defaults.plugins.tooltip.backgroundColor = '#141618';
ChartJS.defaults.plugins.tooltip.titleColor = '#FFFFFF';
ChartJS.defaults.plugins.tooltip.titleFont = {
    family: "'Orbitron', 'Inter', sans-serif",
    weight: '600',
    size: 12
};
ChartJS.defaults.plugins.tooltip.bodyColor = '#D1D1D4';
ChartJS.defaults.plugins.tooltip.bodyFont = {
    family: "'Rajdhani', 'Inter', sans-serif",
    weight: '600',
    size: 13
};
ChartJS.defaults.plugins.tooltip.borderColor = 'rgba(196, 18, 48, 0.45)';
ChartJS.defaults.plugins.tooltip.borderWidth = 1;
ChartJS.defaults.plugins.tooltip.padding = 10;
ChartJS.defaults.plugins.tooltip.cornerRadius = 6;

export default ChartJS;
