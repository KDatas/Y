// =========================================================================
// 17. 初期化（起動・更新時は公開データ ./data/default_data.json を優先読込）
// =========================================================================
window.addEventListener('DOMContentLoaded', async () => {
  initThemeMode();
  const loadedHosted = await loadHostedDefaultData(true);
  if (loadedHosted) {
    saveStateToLocal();
  } else {
    loadStateFromLocal();
  }
  if (typeof resolveStartupDefaultYear === 'function') {
    const initY = resolveStartupDefaultYear();
    selectedYear = String(initY);
    if (typeof autoCalYear !== 'undefined') autoCalYear = initY;
  }
  setupDragAndDrop();
  refreshYearSelectors();
  updateLoadedStatusUI();
  renderAll();
});
