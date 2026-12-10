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
  setupDragAndDrop();
  refreshYearSelectors();
  updateLoadedStatusUI();
  renderAll();
});
