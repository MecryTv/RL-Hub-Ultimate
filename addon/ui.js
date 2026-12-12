(daten) => {
  // Läuft im Hauptfenster des Hubs, bei jedem Laden der Seite neu.
  const version = document.querySelector('.version-label');
  if (!version || version.querySelector('.rlhu-marke')) return;
  const marke = document.createElement('b');
  marke.className = 'rlhu-marke';
  marke.textContent = daten.marke;
  marke.dataset.text = daten.marke;
  version.append(marke);
}
