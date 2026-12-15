(daten) => {
  // Runs in the hub's main window, again on every page load.
  window.__rlhuDev = !!daten.dev; // the dev app shows a few things for testing
  const version = document.querySelector('.version-label');
  if (!version || version.querySelector('.rlhu-marke')) return;
  const marke = document.createElement('b');
  marke.className = 'rlhu-marke';
  marke.textContent = daten.marke;
  marke.dataset.text = daten.marke;
  version.append(marke);
}
