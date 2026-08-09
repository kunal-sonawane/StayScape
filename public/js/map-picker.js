(() => {
  const mapEl = document.getElementById('pickerMap');
  if (!mapEl || !window.L) return;
  const latInput = document.getElementById('latInput');
  const lngInput = document.getElementById('lngInput');
  const locationInput = document.getElementById('locationInput');
  const countryInput = document.getElementById('countryInput');
  const status = document.getElementById('mapStatus');
  const button = document.getElementById('findLocation');
  const initialLat = Number(latInput?.value);
  const initialLng = Number(lngInput?.value);
  const hasInitial = Number.isFinite(initialLat) && Number.isFinite(initialLng);
  const map = L.map(mapEl, { scrollWheelZoom: false }).setView(hasInitial ? [initialLat, initialLng] : [20.5937, 78.9629], hasInitial ? 12 : 4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
  let marker = hasInitial ? L.marker([initialLat, initialLng], { draggable: true }).addTo(map) : null;

  function setPoint(lat, lng, zoom = 13) {
    latInput.value = Number(lat).toFixed(6);
    lngInput.value = Number(lng).toFixed(6);
    if (!marker) marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    marker.setLatLng([lat, lng]);
    map.setView([lat, lng], zoom);
    status.textContent = `Pinned at ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}.`;
    marker.off('dragend').on('dragend', e => { const p = e.target.getLatLng(); setPoint(p.lat, p.lng, map.getZoom()); });
  }
  if (marker) marker.on('dragend', e => { const p = e.target.getLatLng(); setPoint(p.lat, p.lng, map.getZoom()); });
  map.on('click', e => setPoint(e.latlng.lat, e.latlng.lng));

  document.getElementById('useMyLocation')?.addEventListener('click', () => {
    if (!navigator.geolocation) { status.textContent = 'Geolocation is not supported by this browser.'; return; }
    status.textContent = 'Requesting your location…';
    navigator.geolocation.getCurrentPosition((position) => {
      setPoint(position.coords.latitude, position.coords.longitude, 14);
      status.textContent = 'Pinned to your current location.';
    }, () => { status.textContent = 'Location permission was unavailable. You can search or click the map instead.'; }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });

  button?.addEventListener('click', async () => {
    const q = `${locationInput.value}, ${countryInput.value}`.trim();
    if (q.length < 3) { status.textContent = 'Enter a location and country first.'; return; }
    button.disabled = true; button.textContent = 'Finding…'; status.textContent = 'Searching the map…';
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok || !data.length) throw new Error(data.error || 'No matching place found.');
      setPoint(data[0].lat, data[0].lng, 13);
      status.textContent = `Pinned: ${data[0].displayName}`;
    } catch (err) { status.textContent = err.message; }
    finally { button.disabled = false; button.textContent = 'Find on map'; }
  });
})();
