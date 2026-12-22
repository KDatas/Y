// =========================================================================
// 2. Chart.js カスタムプラグイン＆描画ヘルパー
// =========================================================================
const centerTextPlugin = {
  id: 'centerText',
  beforeDatasetsDraw(chart, args, opts) {
    try {
      if (!opts || !opts.label) return;
      const ds = chart.data.datasets[0];
      if (!ds || !ds.data) return;
      const isEmpty = chart.data.labels && chart.data.labels.length === 1 && chart.data.labels[0] === 'データなし';
      const total = isEmpty
        ? 0
        : ds.data.reduce((sum, val, idx) => {
            const visible = typeof chart.getDataVisibility === 'function' ? chart.getDataVisibility(idx) : true;
            return sum + (visible ? (Number(val) || 0) : 0);
          }, 0);
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const cx = (chartArea.left + chartArea.right) / 2;
      const cy = (chartArea.top + chartArea.bottom) / 2;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isDarkMode() ? '#94a3b8' : '#64748b';
      ctx.font = '700 10px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillText(opts.label, cx, cy - 10);
      ctx.fillStyle = isDarkMode() ? '#f8fafc' : '#1e1b2e';
      ctx.font = '900 16px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillText(`${total}${opts.unit || ''}`, cx, cy + 8);
      ctx.restore();
    } catch (e) {}
  }
};

const barTotalPlugin = {
  id: 'barTotal',
  afterDatasetsDraw(chart, args, opts) {
    try {
      if (!opts || !opts.enabled) return;
      const { ctx, data } = chart;
      const len = (data.labels || []).length;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = isDarkMode() ? '#cbd5e1' : '#475569';
      ctx.font = '700 10px "Inter", "Noto Sans JP", sans-serif';

      let grandTotal = 0;

      for (let i = 0; i < len; i++) {
        let sum = 0;
        let topY = null;
        let xPos = null;
        data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          if (meta.hidden || meta.type !== 'bar') return;
          const val = Number(ds.data[i]) || 0;
          sum += val;
          const barEl = meta.data[i];
          if (barEl && val > 0) {
            if (topY === null || barEl.y < topY) topY = barEl.y;
            xPos = barEl.x;
          }
        });
        grandTotal += sum;
        if (sum > 0 && topY !== null && xPos !== null) {
          const drawY = Math.max(12, topY - 4);
          const textVal = opts.fixed1 ? sum.toFixed(1) : String(Math.round(sum * 10) / 10);
          ctx.fillText(textVal, xPos, drawY);
        }
      }
      ctx.restore();

      if (opts.summaryElId) {
        const badge = document.getElementById(opts.summaryElId);
        if (badge) {
          const rounded = opts.fixed1 ? grandTotal.toFixed(1) : Math.round(grandTotal * 10) / 10;
          const unit = opts.unit || '';
          if (opts.monthDiv && opts.monthDiv > 0) {
            badge.textContent = `合計：${rounded}${unit} / 月平均：${(grandTotal / opts.monthDiv).toFixed(1)}${unit}`;
          } else {
            badge.textContent = `合計 ${rounded}${unit}`;
          }
        }
      }
    } catch (e) {}
  }
};

const barCenterLabelPlugin = {
  id: 'barCenterLabel',
  afterDatasetsDraw(chart, args, opts) {
    try {
      if (!opts || !opts.enabled) return;
      const { ctx, data } = chart;
      ctx.save();
      ctx.textAlign = 'center';

      data.datasets.forEach((ds, dsIdx) => {
        const meta = chart.getDatasetMeta(dsIdx);
        if (meta.hidden || meta.type !== 'bar') return;
        meta.data.forEach((barEl, i) => {
          const val = Number(ds.data[i]) || 0;
          if (!barEl || val <= 0) return;
          const barHeight = Math.abs(barEl.base - barEl.y);
          const textVal = opts.fixed1 ? val.toFixed(1) : String(Math.round(val * 10) / 10);

          if (barHeight >= 15) {
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
            ctx.shadowBlur = 3;
            const fontSize = barHeight < 19 ? 8.5 : 10;
            ctx.font = `800 ${fontSize}px "Inter", "Noto Sans JP", sans-serif`;
            ctx.fillText(textVal, barEl.x, (barEl.y + barEl.base) / 2);
          } else {
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = isDarkMode() ? '#e2e8f0' : '#334155';
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.font = '800 9px "Inter", "Noto Sans JP", sans-serif';
            ctx.fillText(textVal, barEl.x, Math.max(10, barEl.y - 2));
          }
        });
      });
      ctx.restore();
    } catch (e) {}
  }
};

const mixedLegendIconPlugin = {
  id: 'mixedLegendIcon',
  afterDraw(chart) {
    try {
      const legend = chart.legend;
      if (!legend || !legend.options || legend.options.display === false) return;
      const items = legend.legendItems || [];
      const hitBoxes = legend.legendHitBoxes || [];
      if (!items.length || items.length !== hitBoxes.length) return;
      if (!items.some(it => it && it._customMixedIcon)) return;

      const ctx = chart.ctx;
      const defaultBoxW = (legend.options.labels && legend.options.labels.boxWidth) || 18;
      items.forEach((item, idx) => {
        if (!item || !item._customMixedIcon) return;
        const hb = hitBoxes[idx];
        if (!hb) return;
        const cy = hb.top + hb.height / 2;
        const x0 = hb.left;
        const col = item._iconColor || '#9333ea';
        const boxW = defaultBoxW;

        ctx.save();
        if (item.hidden) ctx.globalAlpha = 0.35;

        if (item._isLine) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.2;
          if (Array.isArray(item._borderDash) && item._borderDash.length) {
            ctx.setLineDash(item._borderDash);
          }
          ctx.beginPath();
          ctx.moveTo(x0, cy);
          ctx.lineTo(x0 + boxW, cy);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(x0 + boxW / 2, cy, 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const sq = 10;
          ctx.fillStyle = col;
          ctx.fillRect(x0 + (boxW - sq) / 2, cy - sq / 2, sq, sq);
        }
        ctx.restore();
      });
    } catch (e) {}
  }
};

Chart.register(centerTextPlugin, barTotalPlugin, barCenterLabelPlugin, mixedLegendIconPlugin);

function softenColorForLightMode(col) {
  if (typeof col !== 'string') return col;
  const m = col.trim().match(/^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/);
  if (!m) return col;
  const hex = m[1];
  const alphaHex = m[2] || '';
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  if (s < 0.15) return col;
  const deg = h * 360;
  let newS = Math.min(Math.max(s * 0.82, 0.52), 0.76);
  let newL = Math.max(0.62, Math.min(0.70, l * 0.45 + 0.42));
  if (deg >= 25 && deg <= 75) {
    newS = Math.min(Math.max(s * 0.85, 0.65), 0.78);
    newL = 0.66;
  } else if (deg >= 110 && deg <= 175) {
    newS = Math.min(Math.max(s * 0.75, 0.48), 0.65);
    newL = 0.62;
  }
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = newL < 0.5 ? newL * (1 + newS) : newL + newS - newL * newS;
  const p = 2 * newL - q;
  const toHex = x => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(hue2rgb(p, q, h + 1 / 3))}${toHex(hue2rgb(p, q, h))}${toHex(hue2rgb(p, q, h - 1 / 3))}${alphaHex}`;
}

function softenColorForDarkMode(col) {
  if (typeof col !== 'string') return col;
  const m = col.trim().match(/^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/);
  if (!m) return col;
  const hex = m[1];
  const alphaHex = m[2] || '';
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  if (s < 0.16) return col;
  // ネオン発光を抑え、暗い背景でも目に優しく判別しやすい彩度・明度へ落ち着かせる
  const newS = Math.min(s * 0.78, 0.58);
  const newL = Math.max(0.46, Math.min(0.64, l * 0.85 + 0.08));
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = newL < 0.5 ? newL * (1 + newS) : newL + newS - newL * newS;
  const p = 2 * newL - q;
  const toHex = x => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(hue2rgb(p, q, h + 1 / 3))}${toHex(hue2rgb(p, q, h))}${toHex(hue2rgb(p, q, h - 1 / 3))}${alphaHex}`;
}

function adaptColorForTheme(col, forceDark = null) {
  const dark = typeof forceDark === 'boolean' ? forceDark : isDarkMode();
  return dark ? softenColorForDarkMode(col) : softenColorForLightMode(col);
}

function applyThemeChartColors(val, forceDark = null) {
  if (Array.isArray(val)) return val.map(c => adaptColorForTheme(c, forceDark));
  if (typeof val === 'string') return adaptColorForTheme(val, forceDark);
  return val;
}

const chartInstances = {};
function createChart(key, canvasId, config) {
  try {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      delete chartInstances[key];
    }
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    // 全タブ共通：棒グラフの角丸を0（直角）に統一し、積み上げ時の段差・くびれを完全防止
    if (config && config.data && Array.isArray(config.data.datasets)) {
      config.data.datasets.forEach(ds => {
        const isBar = (ds.type || config.type) === 'bar';
        if (isBar) {
          ds.borderRadius = 0;
          ds.borderWidth = 0;
        }
      });
    }

    const dark = isDarkMode();
    if (config && config.data && Array.isArray(config.data.datasets)) {
      config.data.datasets.forEach(ds => {
        if (ds.backgroundColor) ds.backgroundColor = applyThemeChartColors(ds.backgroundColor, dark);
        if (ds.borderColor) ds.borderColor = applyThemeChartColors(ds.borderColor, dark);
        if (ds.pointBackgroundColor) ds.pointBackgroundColor = applyThemeChartColors(ds.pointBackgroundColor, dark);
        if (config.type === 'doughnut') ds.borderColor = dark ? '#0e0c18' : '#ffffff';
      });
    }

    if (!dark && config && config.options && config.options.scales) {
      Object.values(config.options.scales).forEach(sc => {
        if (sc && sc.grid && sc.grid.display !== false) sc.grid.color = '#efeaf9';
      });
    }

    if (dark && config) {
      const tickColor = '#cbd5e1';
      const gridColor = '#241e3a';
      if (config.options && config.options.scales) {
        Object.values(config.options.scales).forEach(sc => {
          if (!sc) return;
          if (sc.ticks) sc.ticks.color = tickColor;
          if (sc.grid && sc.grid.display !== false) sc.grid.color = gridColor;
          if (sc.angleLines) sc.angleLines.color = gridColor;
          if (sc.pointLabels) sc.pointLabels.color = '#e2e8f0';
        });
      }
      if (config.options && config.options.plugins && config.options.plugins.legend && config.options.plugins.legend.labels) {
        config.options.plugins.legend.labels.color = '#cbd5e1';
      }
    }

    // 折れ線データセットを含むグラフ（棒＋折れ線複合、または累計折れ線）は凡例記号を線グラフ表示（─●─ / -●-）にする
    const isCartesianMixedOrLine = config && config.type !== 'radar' && config.type !== 'doughnut' && config.type !== 'pie' &&
      config.data && Array.isArray(config.data.datasets) &&
      config.data.datasets.some(ds => (ds.type || config.type) === 'line');
    if (isCartesianMixedOrLine && config.options && config.options.plugins && config.options.plugins.legend && config.options.plugins.legend.display !== false) {
      const legLabels = config.options.plugins.legend.labels || (config.options.plugins.legend.labels = {});
      legLabels.boxWidth = 18;
      legLabels.boxHeight = 10;
      legLabels.generateLabels = (ch) => {
        const base = Chart.defaults.plugins.legend.labels.generateLabels(ch);
        return base.map(item => {
          const ds = ch.data.datasets[item.datasetIndex] || {};
          const isLine = (ds.type || ch.config.type) === 'line';
          const rawCol = isLine ? (ds.borderColor || ds.backgroundColor) : (ds.backgroundColor || ds.borderColor);
          const col = Array.isArray(rawCol) ? rawCol[0] : rawCol;
          return {
            ...item,
            fillStyle: 'rgba(0,0,0,0)',
            strokeStyle: 'rgba(0,0,0,0)',
            lineWidth: 0,
            _customMixedIcon: true,
            _isLine: isLine,
            _iconColor: col || '#9333ea',
            _borderDash: Array.isArray(ds.borderDash) ? ds.borderDash : []
          };
        });
      };
    }

    chartInstances[key] = new Chart(canvas, config);
    return chartInstances[key];
  } catch (e) {
    console.warn('Chart draw error:', key, e);
    return null;
  }
}
