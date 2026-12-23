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

function softenRgbToLightPastel(r255, g255, b255) {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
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

  let newS, newL;
  if (s < 0.22 || (l < 0.28 && s < 0.36)) {
    // チャコール黒紺（#1e293b 等）はそのまま凛とした濃色チャコールを維持し、中間スレートグレーのみ明るいパステルスレートへ引き上げる
    if (l < 0.28) return [r255, g255, b255];
    if (l >= 0.66) return [r255, g255, b255];
    newS = s * 0.9;
    newL = 0.68;
  } else {
    const deg = h * 360;
    // 白背景の上で濁らず澄んで見える元のパステル調（高明度・クリアなパステル彩度）へ変換
    newS = Math.min(0.76, Math.max(0.66, s * 0.45 + 0.43));
    newL = Math.max(0.66, minLightCap(l));
    if (deg >= 22 && deg <= 75) {
      if (s < 0.52) {
        newS = 0.54;
        newL = 0.74;
      } else {
        newS = Math.min(0.80, Math.max(0.73, s * 0.40 + 0.48));
        newL = 0.66;
      }
    } else if (deg >= 110 && deg <= 185) {
      newS = minCap(0.66, Math.max(0.58, s * 0.40 + 0.38));
      newL = 0.63;
    }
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
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}

function minLightCap(l) {
  return Math.min(0.71, l * 0.25 + 0.55);
}

function minCap(a, b) {
  return Math.min(a, b);
}

function softenColorForLightMode(col) {
  if (typeof col !== 'string') return col;
  const trimmed = col.trim();
  const mHex = trimmed.match(/^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/);
  if (mHex) {
    const hex = mHex[1];
    const alphaHex = mHex[2] || '';
    const [nr, ng, nb] = softenRgbToLightPastel(
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16)
    );
    const toHex = x => x.toString(16).padStart(2, '0');
    return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}${alphaHex}`;
  }
  const mRgba = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i);
  if (mRgba) {
    const [nr, ng, nb] = softenRgbToLightPastel(Number(mRgba[1]), Number(mRgba[2]), Number(mRgba[3]));
    return mRgba[4] !== undefined ? `rgba(${nr}, ${ng}, ${nb}, ${mRgba[4]})` : `rgb(${nr}, ${ng}, ${nb})`;
  }
  return col;
}

function applyLightSoftColors(val) {
  if (Array.isArray(val)) return val.map(softenColorForLightMode);
  if (typeof val === 'string') return softenColorForLightMode(val);
  return val;
}

function getThemeDisplayColor(col, forceDark = null) {
  if (!col) return col;
  const dark = typeof forceDark === 'boolean' ? forceDark : isDarkMode();
  return dark ? col : softenColorForLightMode(col);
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
    if (!dark && config) {
      if (config.data && Array.isArray(config.data.datasets)) {
        config.data.datasets.forEach(ds => {
          if (ds.backgroundColor) ds.backgroundColor = applyLightSoftColors(ds.backgroundColor);
          if (ds.borderColor) ds.borderColor = applyLightSoftColors(ds.borderColor);
          if (ds.pointBackgroundColor) ds.pointBackgroundColor = applyLightSoftColors(ds.pointBackgroundColor);
          if (config.type === 'doughnut') ds.borderColor = '#ffffff';
        });
      }
      if (config.options && config.options.scales) {
        Object.values(config.options.scales).forEach(sc => {
          if (sc && sc.grid && sc.grid.display !== false) sc.grid.color = '#efeaf9';
        });
      }
    }

    if (dark && config && config.type === 'doughnut' && config.data && Array.isArray(config.data.datasets)) {
      config.data.datasets.forEach(ds => {
        ds.borderColor = '#0e0c18';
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
