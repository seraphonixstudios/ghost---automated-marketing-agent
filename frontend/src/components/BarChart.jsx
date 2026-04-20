import React, { useRef, useEffect } from 'react';

const BarChart = ({ data, labels, title, height = 200 }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    
    const width = rect.width;
    const chartHeight = height - 40;
    const padding = 20;
    const barWidth = (width - padding * 2) / data.length - 10;
    const max = Math.max(...data);
    
    ctx.clearRect(0, 0, width, height);
    
    // Draw bars
    data.forEach((value, i) => {
      const x = padding + i * (barWidth + 10);
      const barHeight = (value / max) * (chartHeight - 20);
      const y = chartHeight - barHeight;
      
      const gradient = ctx.createLinearGradient(0, y, 0, chartHeight);
      gradient.addColorStop(0, '#3b82f6');
      gradient.addColorStop(1, '#1d4ed8');
      
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, barWidth, barHeight);
      
      // Value label
      ctx.fillStyle = '#000';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(value, x + barWidth / 2, y - 8);
      
      // X-axis label
      if (labels && labels[i]) {
        ctx.fillText(labels[i], x + barWidth / 2, chartHeight + 20);
      }
    });
  }, [data, labels, height]);

  return (
    <div className="chart-container">
      {title && <h4 className="chart-title">{title}</h4>}
      <canvas 
        ref={canvasRef} 
        style={{ width: '100%', height: `${height}px` }}
        height={height}
      />
    </div>
  );
};

export default BarChart;
