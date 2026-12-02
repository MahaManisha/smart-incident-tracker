import React from 'react';
import { Line } from 'react-chartjs-2';
import '../../utils/chartConfig';

const LineChart = ({ data, title, height = 300 }) => {
    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top',
                align: 'end',
                labels: {
                    usePointStyle: true,
                    boxWidth: 8,
                    color: '#D1D1D4',
                    font: {
                        family: "'Inter', system-ui, sans-serif",
                        weight: '500',
                        size: 12
                    }
                }
            },
            title: {
                display: !!title,
                text: title,
                font: {
                    family: "'Orbitron', 'Inter', sans-serif",
                    size: 15,
                    weight: '600'
                },
                padding: {
                    bottom: 20
                },
                color: '#FFFFFF',
                align: 'start'
            },
            tooltip: {
                mode: 'index',
                intersect: false,
            },
        },
        scales: {
            y: {
                beginAtZero: true,
                ticks: {
                    precision: 0,
                    stepSize: 1,
                    color: '#A0A0A3',
                    font: {
                        family: "'Rajdhani', 'Inter', sans-serif",
                        weight: '600',
                        size: 12
                    }
                },
                grid: {
                    borderDash: [5, 5],
                    color: 'rgba(160, 160, 163, 0.12)'
                }
            },
            x: {
                ticks: {
                    color: '#A0A0A3',
                    font: {
                        family: "'Inter', system-ui, sans-serif",
                        weight: '500',
                        size: 11
                    }
                },
                grid: {
                    display: false
                }
            }
        },
        elements: {
            line: {
                tension: 0.4 // Smooth curves
            },
            point: {
                radius: 3,
                hoverRadius: 6
            }
        },
        interaction: {
            mode: 'nearest',
            axis: 'x',
            intersect: false
        }
    };

    if (!data || !data.labels || data.labels.length === 0) {
        return (
            <div style={{ height, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#A0A0A3' }}>
                <p>No data available</p>
            </div>
        );
    }

    return (
        <div style={{ height: height, width: '100%', position: 'relative' }}>
            <Line options={options} data={data} />
        </div>
    );
};

export default LineChart;
