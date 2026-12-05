const canvas = document.querySelector("#earth-canvas");
const stage = document.querySelector(".stage");
const label = document.querySelector("#forecast-label");
const frameDetails = document.querySelector("#forecast-frame-details");
const dataStatus = document.querySelector("#forecast-data-status");
const sampleDateLabel = document.querySelector("#forecast-sample-date");
const timeLabel = document.querySelector("#forecast-time");
const textureStatus = document.querySelector("#texture-status");
const forecastReadyButton = document.querySelector("#forecast-ready");
const forecastStartup = document.querySelector("#forecast-startup");
const forecastStartupProgress = document.querySelector("#forecast-startup-progress");
const playToggle = document.querySelector("#play-toggle");
const earthRotationToggle = document.querySelector("#earth-rotation-toggle");
const weatherToggle = document.querySelector("#weather-toggle");
const resetViewButton = document.querySelector("#reset-view");
const slider = document.querySelector("#frame-slider");
const timelineStart = document.querySelector("#timeline-start");
const timelineEnd = document.querySelector("#timeline-end");
const timelineTicks = document.querySelector("#timeline-ticks");
const citySearch = document.querySelector("#city-search");
const fullscreenToggle = document.querySelector("#fullscreen-toggle");
const citySearchToggle = document.querySelector("#city-search-toggle");
const citySearchFields = document.querySelector("#city-search-fields");
const cityInput = document.querySelector("#city-input");
const citySearchButton = document.querySelector("#city-search-button");
const cityResults = document.querySelector("#city-results");
const citySearchMessage = document.querySelector("#city-search-message");
const locationPanel = document.querySelector("#location-panel");
const locationLeader = document.querySelector("#location-leader");
const locationClose = document.querySelector("#location-close");
const locationName = document.querySelector("#location-name");
const locationCoordinates = document.querySelector("#location-coordinates");
const locationLocalTime = document.querySelector("#location-local-time");
const locationTemperature = document.querySelector("#location-temperature");
const locationWind = document.querySelector("#location-wind");
const locationPrecipitation = document.querySelector("#location-precipitation");
const layerControls = document.querySelector("#layer-controls");
const legendDisclosure = document.querySelector("#legend-disclosure");
const legendToggle = document.querySelector("#legend-toggle");
const activeLayerLegend = document.querySelector("#active-layer-legend");
const legendEntries = document.querySelector("#legend-entries");
let layerInputs = [];
const baseMapSelect = document.querySelector("#base-map");
const baseMapStatus = document.querySelector("#base-map-status");
const dayNightToggle = document.querySelector("#day-night-toggle");
const weatherSourceSelect = document.querySelector("#weather-source");
const controllerPairButton = document.querySelector("#controller-pair-button");
const controllerPairingPanel = document.querySelector("#controller-pairing-panel");
const controllerPairingClose = document.querySelector("#controller-pairing-close");
const controllerPanelEyebrow = document.querySelector("#controller-panel-eyebrow");
const controllerPanelTitle = document.querySelector("#controller-panel-title");
const controllerPairingDetails = document.querySelector("#controller-pairing-details");
const controllerConnectedDetails = document.querySelector("#controller-connected-details");
const controllerDisconnectButton = document.querySelector("#controller-disconnect-button");
const controllerPairingQr = document.querySelector("#controller-pairing-qr");
const controllerPairingUrl = document.querySelector("#controller-pairing-url");
const controllerPairingCode = document.querySelector("#controller-pairing-code");
const controllerConnectionStatus = document.querySelector("#controller-connection-status");
const controllerProtocol = window.DigitalTwinProtocol;
const forecastBinary = window.DigitalTwinForecastBinary;

// A compact built-in gazetteer keeps the MVP usable without a geocoding service.
const cities = [
  { name: "New York", country: "United States", lat: 40.713, lon: -74.006, timeZone: "America/New_York" },
  { name: "London", country: "United Kingdom", lat: 51.507, lon: -0.128, timeZone: "Europe/London" },
  { name: "San Francisco", country: "United States", lat: 37.775, lon: -122.419, timeZone: "America/Los_Angeles" },
  { name: "Los Angeles", country: "United States", lat: 34.052, lon: -118.244, timeZone: "America/Los_Angeles" },
  { name: "Chicago", country: "United States", lat: 41.878, lon: -87.630, timeZone: "America/Chicago" },
  { name: "Miami", country: "United States", lat: 25.762, lon: -80.192, timeZone: "America/New_York" },
  { name: "Mexico City", country: "Mexico", lat: 19.433, lon: -99.133, timeZone: "America/Mexico_City" },
  { name: "Sao Paulo", country: "Brazil", lat: -23.551, lon: -46.633, timeZone: "America/Sao_Paulo" },
  { name: "Reykjavik", country: "Iceland", lat: 64.147, lon: -21.942, timeZone: "Atlantic/Reykjavik" },
  { name: "Paris", country: "France", lat: 48.857, lon: 2.352, timeZone: "Europe/Paris" },
  { name: "Cairo", country: "Egypt", lat: 30.044, lon: 31.236, timeZone: "Africa/Cairo" },
  { name: "Nairobi", country: "Kenya", lat: -1.292, lon: 36.822, timeZone: "Africa/Nairobi" },
  { name: "Cape Town", country: "South Africa", lat: -33.925, lon: 18.424, timeZone: "Africa/Johannesburg" },
  { name: "Dubai", country: "United Arab Emirates", lat: 25.205, lon: 55.271, timeZone: "Asia/Dubai" },
  { name: "Mumbai", country: "India", lat: 19.076, lon: 72.878, timeZone: "Asia/Kolkata" },
  { name: "Singapore", country: "Singapore", lat: 1.352, lon: 103.820, timeZone: "Asia/Singapore" },
  { name: "Tokyo", country: "Japan", lat: 35.676, lon: 139.650, timeZone: "Asia/Tokyo" },
  { name: "Sydney", country: "Australia", lat: -33.869, lon: 151.209, timeZone: "Australia/Sydney" },
  { name: "Auckland", country: "New Zealand", lat: -36.851, lon: 174.764, timeZone: "Pacific/Auckland" },
];

const localNasaTextures = {
  earth: "./nasa-blue-marble-hd.jpg",
  lights: "./nasa-black-marble-2016.jpg",
};
const localPlanetTextures = {
  // Natural Earth 1:10m linework with subtle shading from the bundled NASA Blue Marble.
  darkEarth: "./assets/planets/dark-earth.webp?v=2",
  normal: "./assets/planets/earth_normal_2048.jpg",
  specular: "./assets/planets/earth_specular_2048.jpg",
  lights: "./assets/planets/earth_lights_2048.png",
};

const scene = new THREE.Scene();
const baseCameraFov = 34;
const camera = new THREE.PerspectiveCamera(baseCameraFov, window.innerWidth / window.innerHeight, 0.1, 100);
const baseCameraPosition = new THREE.Vector3(0, 0.12, 5.9);
const targetCameraPosition = baseCameraPosition.clone();
let targetCameraFov = baseCameraFov;
camera.position.copy(baseCameraPosition);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const localTextureLoader = new THREE.TextureLoader();
const globeRaycaster = new THREE.Raycaster();
const globePointer = new THREE.Vector2();

const root = new THREE.Group();
root.rotation.y = -0.55;
root.rotation.x = 0.06;
scene.add(root);
const baseRotation = { x: root.rotation.x, y: root.rotation.y, z: root.rotation.z };

const locationMarker = makeLocationMarker();
locationMarker.visible = false;
root.add(locationMarker);

const sun = new THREE.DirectionalLight(0xffffff, 3.2);
sun.position.set(3.6, 2.2, 4.5);
scene.add(sun);
const ambientLight = new THREE.AmbientLight(0x8ab8ff, 0.1);
scene.add(ambientLight);

const earthGeometry = new THREE.SphereGeometry(1.55, 192, 128);
const earthRadius = 1.55;
const earthSpecular = new THREE.Color(0x253044);

function makeEarthLayer(radius, material) {
  const mesh = new THREE.Mesh(earthGeometry, material);
  mesh.scale.setScalar(radius / earthRadius);
  return mesh;
}

const earthMaterial = new THREE.MeshPhongMaterial({
  map: makeSimplifiedEarthTexture(),
  bumpScale: 0.018,
  specular: earthSpecular.clone(),
  shininess: 9,
});
const earth = new THREE.Mesh(earthGeometry, earthMaterial);
root.add(earth);
loadLocalTexture(localNasaTextures.earth, (texture) => {
  earthMaterial.map = texture;
  earthMaterial.needsUpdate = true;
});
loadLocalTexture(localPlanetTextures.normal, (texture) => {
  earthMaterial.normalMap = texture;
  earthMaterial.needsUpdate = true;
});
loadLocalTexture(localPlanetTextures.specular, (texture) => {
  earthMaterial.specularMap = texture;
  earthMaterial.needsUpdate = true;
});

function loadNasaCityLights() {
  loadLocalTexture(localNasaTextures.lights, (texture) => {
    cityLightMaterial.uniforms.cityLights.value = texture;
    cityLightMaterial.needsUpdate = true;
  }, () => {
    loadLocalTexture(localPlanetTextures.lights, (texture) => {
      cityLightMaterial.uniforms.cityLights.value = texture;
      cityLightMaterial.needsUpdate = true;
    });
  });
}

const cityLightMaterial = makeCityLightMaterial(makeCityLightTexture());
const cityLightLayer = makeEarthLayer(1.558, cityLightMaterial);
root.add(cityLightLayer);
loadNasaCityLights();

const baseMapPreferenceKey = "digital-twin-earth.base-map";
const lightDayNightPreferenceKey = "digital-twin-earth.light-day-night";
let darkEarthMaterialPromise;

// Windy-style flow fields read as a continuous layer because they keep a short
// history for thousands of moving particles. Scale the count to the display,
// while keeping a ceiling that remains comfortable for integrated GPUs.
const windParticleCount = clamp(Math.round((window.innerWidth * window.innerHeight) / 300), 3200, 4800);
const windStreamlines = makeWindStreamlines(windParticleCount, 6);
root.add(windStreamlines.lines);

const cloudBands = [
  { field: "cloudLow", height: 0.003, opticalDepth: 3.2, detail: 185, stretch: 0.18 },
  { field: "cloudMiddle", height: 0.006, opticalDepth: 2.35, detail: 150, stretch: 0.46 },
  { field: "cloudHigh", height: 0.010, opticalDepth: 1.45, detail: 133, stretch: 0.85 },
];
const cloudFrames = new Map();
const cloudLayers = cloudBands.map((band, index) => {
  const mesh = makeEarthLayer(earthRadius + band.height, makeCloudMaterial(band));
  mesh.renderOrder = 7 + index;
  mesh.visible = false;
  root.add(mesh);
  return mesh;
});

const pipelineLayers = new Map();
const readyForecasts = new Map();
const failedForecasts = new Map();
const forecastNodeKey = "digital-twin-earth.node-source";
const forecastStartupKey = "digital-twin-earth.forecast-startup";
const forecastPollMs = 15_000;
const forecastFrameConcurrency = 3;
const startupBufferFrames = 4;
let forecastNodes = [];
let forecastLoad = null;
let displayedForecast = null;
let refreshingForecastNodes = false;
let startupPending = openForecastStartup();
let forecastFrames = [];
let requestedWeatherSource = startupPending ? "" : savedForecastNode();
let nodeSourcesSignature = "";
const layerPreferencesKey = "digital-twin-earth.layer-preferences";
let layerPreferences = {};
try {
  const saved = JSON.parse(localStorage.getItem(layerPreferencesKey) || "{}");
  if (saved && typeof saved === "object" && !Array.isArray(saved)) layerPreferences = saved;
} catch (error) {
  console.warn("Could not read saved layer preferences", error);
}

const stars = makeStars();
scene.add(stars);

let isPlaying = true;
let earthRotationEnabled = true;
let activeFrame = 0;
let frameTimer = 0;
const forecastFrameSeconds = 0.35;
const cloudForecastFrameSeconds = 0.8;
let pendingFrame = null;
let localScrubPointer = null;
let remoteScrubbing = false;
let lastScrubAt = -Infinity;
let pointerDown = false;
let previousPointerX = 0;
let previousPointerY = 0;
let pointerStartX = 0;
let pointerStartY = 0;
let weatherVisible = false;
let weatherWanted = true;
let selectedCity = null;
let locationLookupRequest = 0;
let targetRotation = null;
let lightDayNightEnabled = localStorage.getItem(lightDayNightPreferenceKey) !== "false";
let dayNightEnabled = lightDayNightEnabled;
let suggestedCities = [];
let citySuggestionQuery = "";
let citySuggestionTimer = null;
let citySuggestionRequest = 0;
let citySearchRequest = 0;
let legendKeptOpen = false;
let legendPreviewTimer = null;
let renderedLegendLayers = "";
const locationTimeZoneRequests = new Map();
let controllerSocket = null;
let controllerReconnectTimer = null;
let controllerConnected = false;
let controllerStateRevision = 0;
let lastRemoteCameraSequence = -1;
let remoteCameraIntent = { pan: 0, tilt: 0, zoom: 0 };
let remoteCameraInputAt = 0;

refreshForecastNodes();
window.setInterval(refreshForecastNodes, forecastPollMs);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshForecastNodes();
});

playToggle.addEventListener("click", () => {
  setPlaying(!isPlaying);
});

earthRotationToggle.addEventListener("click", () => {
  setEarthRotation(!earthRotationEnabled);
});

resetViewButton.addEventListener("click", resetCameraView);

slider.addEventListener("input", () => {
  scrubForecastTo(Number(slider.value));
});
slider.addEventListener("pointerdown", (event) => {
  localScrubPointer = event.pointerId;
  startForecastScrub();
});
window.addEventListener("pointerup", endLocalForecastScrub);
window.addEventListener("pointercancel", endLocalForecastScrub);
window.addEventListener("blur", () => { localScrubPointer = null; });
forecastReadyButton.addEventListener("click", () => {
  const replacement = readyForecastReplacement();
  if (replacement) activateForecast(replacement);
});

weatherToggle.addEventListener("click", () => {
  setWeatherVisibility(!weatherVisible);
});

legendToggle.addEventListener("click", () => {
  window.clearTimeout(legendPreviewTimer);
  legendKeptOpen = activeLayerLegend.inert;
  setLegendOpen(legendKeptOpen);
});

weatherSourceSelect.addEventListener("change", () => {
  selectWeatherSource(weatherSourceSelect.value);
});

dayNightToggle.addEventListener("change", () => {
  setDayNight(dayNightToggle.checked);
});
dayNightToggle.checked = dayNightEnabled;

baseMapSelect.addEventListener("change", () => {
  selectBaseMap(baseMapSelect.value);
});
if (localStorage.getItem(baseMapPreferenceKey) === "dark-earth") {
  selectBaseMap("dark-earth");
}

fullscreenToggle.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (error) {
    console.error("Unable to change full-screen mode:", error);
  }
});

document.addEventListener("fullscreenchange", () => {
  const isFullscreen = Boolean(document.fullscreenElement);
  const label = isFullscreen ? "Exit full screen" : "Enter full screen";
  fullscreenToggle.setAttribute("aria-pressed", String(isFullscreen));
  fullscreenToggle.setAttribute("aria-label", label);
  fullscreenToggle.title = label;
});

citySearchToggle.addEventListener("click", () => {
  if (citySearchFields.inert) openCitySearch();
  else closeCitySearch(true);
});

document.addEventListener("keydown", (event) => {
  if (startupPending || controllerConnected || event.defaultPrevented || event.isComposing) return;
  if (event.key.toLowerCase() === "f" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
    event.preventDefault();
    openCitySearch();
  } else if (event.key === "Escape" && !citySearchFields.inert) {
    event.preventDefault();
    closeCitySearch(true);
  }
});

citySearch.addEventListener("submit", async (event) => {
  event.preventDefault();
  const requestedCity = cityInput.value.trim().toLocaleLowerCase();
  if (citySearchFields.inert || citySearchButton.disabled || !requestedCity) return;

  const request = ++citySearchRequest;
  citySearchMessage.textContent = "Finding location...";
  citySearchButton.disabled = true;
  const city = cities.find((candidate) => candidate.name.toLocaleLowerCase() === requestedCity)
    ?? (citySuggestionQuery === requestedCity ? suggestedCities[0] : null)
    ?? await findCity(requestedCity);
  if (request !== citySearchRequest) return;
  citySearchButton.disabled = false;
  if (!city) {
    citySearchMessage.textContent = "Location not found. Check the spelling and try again.";
    return;
  }
  closeCitySearch(true);
  focusCity(city);
});

cityInput.addEventListener("input", () => {
  citySearchRequest++;
  citySearchButton.disabled = false;
  citySearchMessage.textContent = "";
  const query = cityInput.value.trim();
  window.clearTimeout(citySuggestionTimer);
  citySuggestionQuery = "";
  if (!query) {
    hideCityResults();
    if (selectedCity) closeCity();
    return;
  }
  citySuggestionTimer = window.setTimeout(() => updateCitySuggestions(query), 180);
});

cityResults.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-result-index]");
  if (!button) return;
  const city = suggestedCities[Number(button.dataset.resultIndex)];
  if (!city) return;
  closeCitySearch(true);
  focusCity(city);
});

document.addEventListener("pointerdown", (event) => {
  if (!citySearch.contains(event.target)) closeCitySearch();
});

function openCitySearch() {
  if (citySearchFields.inert) cityInput.value = "";
  citySearch.classList.add("is-open");
  citySearchToggle.setAttribute("aria-expanded", "true");
  citySearchToggle.setAttribute("aria-label", "Close city search");
  citySearchFields.inert = false;
  cityInput.focus({ preventScroll: true });
}

function closeCitySearch(restoreFocus = false) {
  if (citySearchFields.inert) return;
  if (restoreFocus && citySearch.contains(document.activeElement)) citySearchToggle.focus({ preventScroll: true });
  citySearchFields.inert = true;
  citySearch.classList.remove("is-open");
  citySearchToggle.setAttribute("aria-expanded", "false");
  citySearchToggle.setAttribute("aria-label", "Open city search");
  window.clearTimeout(citySuggestionTimer);
  citySuggestionRequest++;
  citySearchRequest++;
  citySuggestionQuery = "";
  suggestedCities = [];
  hideCityResults();
  citySearchButton.disabled = false;
  citySearchMessage.textContent = "";
  cityInput.value = "";
}

locationClose.addEventListener("click", closeCity);

controllerPairButton.addEventListener("click", () => {
  controllerPairingPanel.hidden = !controllerPairingPanel.hidden;
  controllerPairButton.setAttribute("aria-pressed", String(!controllerPairingPanel.hidden));
});

function closeControllerPairingPanel() {
  controllerPairingPanel.hidden = true;
  controllerPairButton.setAttribute("aria-pressed", "false");
}

controllerPairingClose.addEventListener("click", closeControllerPairingPanel);

controllerDisconnectButton.addEventListener("click", () => {
  if (!controllerConnected) return;
  controllerDisconnectButton.disabled = true;
  controllerConnectionStatus.textContent = "Disconnecting iPad…";
  sendControllerMessage({ type: "controller.disconnect" });
});

canvas.addEventListener("pointerdown", (event) => {
  pointerDown = true;
  previousPointerX = event.clientX;
  previousPointerY = event.clientY;
  pointerStartX = event.clientX;
  pointerStartY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointerDown) return;
  const deltaX = event.clientX - previousPointerX;
  const deltaY = event.clientY - previousPointerY;
  previousPointerX = event.clientX;
  previousPointerY = event.clientY;
  orbitCamera(deltaX, deltaY);
});

canvas.addEventListener("pointerup", (event) => {
  pointerDown = false;
  canvas.releasePointerCapture?.(event.pointerId);
  const moved = Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY);
  if (moved < 7) selectGlobeLocation(event);
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateLocationPanelPosition();
});

connectControllerService();

function setPlaying(value) {
  isPlaying = Boolean(value);
  if (!isPlaying && pendingFrame && !pendingFrame.manual) pendingFrame = null;
  if (!cloudLayers[0].visible) frameTimer = 0;
  setControlState(playToggle, isPlaying, isPlaying ? "Weather timeline playing" : "Weather timeline paused");
  updateForecastStatus();
  publishControlState();
}

function setEarthRotation(value) {
  earthRotationEnabled = Boolean(value);
  setControlState(earthRotationToggle, earthRotationEnabled, earthRotationEnabled ? "Earth rotation on" : "Earth rotation off");
  publishControlState();
}

function setWeatherVisibility(value) {
  weatherWanted = Boolean(value);
  weatherVisible = weatherWanted && Boolean(displayedForecast);
  const windWasVisible = windStreamlines.lines.visible;
  setLayerVisibility();
  if (!windWasVisible && windStreamlines.lines.visible) refreshWindTrailsForFrame(activeFrame);
  setControlState(weatherToggle, weatherVisible, weatherVisible ? "Forecast layers on" : "Forecast layers off");
  publishControlState();
}

function selectWeatherSource(source) {
  if (startupPending || ![...weatherSourceSelect.options].some((option) => option.value === source)) return false;
  setRequestedForecastNode(source);
  reconcileForecastDisplay();
  scheduleForecastLoad();
  publishControlState();
  return true;
}

function setDayNight(value) {
  if (earth.material !== earthMaterial) return false;
  lightDayNightEnabled = Boolean(value);
  localStorage.setItem(lightDayNightPreferenceKey, String(lightDayNightEnabled));
  syncDayNight();
  return true;
}

function syncDayNight() {
  const lightMapActive = earth.material === earthMaterial;
  dayNightEnabled = lightMapActive && lightDayNightEnabled;
  dayNightToggle.checked = dayNightEnabled;
  dayNightToggle.disabled = !lightMapActive;
  updateLighting();
  publishControlState();
}

async function selectBaseMap(value) {
  baseMapSelect.value = value;
  baseMapStatus.textContent = "";
  if (value === "satellite") {
    earth.material = earthMaterial;
    localStorage.setItem(baseMapPreferenceKey, value);
    syncDayNight();
    return;
  }

  if (earth.material !== earthMaterial) return;
  if (!darkEarthMaterialPromise) {
    darkEarthMaterialPromise = new Promise((resolve, reject) => {
      loadLocalTexture(
        localPlanetTextures.darkEarth,
        (texture) => {
          texture.wrapS = THREE.RepeatWrapping;
          resolve(makeDarkEarthMaterial(texture));
        },
        reject,
      );
    }).catch(() => {
      darkEarthMaterialPromise = undefined;
      return null;
    });
  }

  baseMapStatus.textContent = "Loading dark map…";
  const material = await darkEarthMaterialPromise;
  if (baseMapSelect.value !== "dark-earth") return;
  if (!material) {
    baseMapSelect.value = "satellite";
    localStorage.setItem(baseMapPreferenceKey, "satellite");
    baseMapStatus.textContent = "Dark map could not load.";
    return;
  }
  earth.material = material;
  localStorage.setItem(baseMapPreferenceKey, value);
  baseMapStatus.textContent = "";
  syncDayNight();
}

function setWeatherLayer(layerId, visible) {
  const input = layerInputs.find((candidate) => candidate.dataset.layer === layerId);
  if (!input || input.checked === Boolean(visible)) return;
  input.checked = Boolean(visible);
  applyLayerSelection();
}

function applyLayerSelection() {
  saveLayerPreferences();
  const windWasVisible = windStreamlines.lines.visible;
  setLayerVisibility();
  if (!windWasVisible && windStreamlines.lines.visible) refreshWindTrailsForFrame(activeFrame);
  previewLayerLegend();
  publishControlState();
}

function controllerState(extra = {}) {
  return {
    revision: ++controllerStateRevision,
    connected: controllerConnected,
    playback: { playing: isPlaying },
    earth: {
      rotating: earthRotationEnabled,
      dayNight: dayNightEnabled,
      dayNightAvailable: earth.material === earthMaterial,
    },
    camera: {
      distance: targetCameraPosition.length(),
      fov: targetCameraFov,
    },
    weather: {
      visible: weatherVisible,
      requestedSource: requestedWeatherSource,
      activeSource: displayedForecast?.node.id ?? "pipeline-unavailable",
      layers: layerInputs.map((input) => ({
        id: input.dataset.layer,
        label: input.parentElement?.textContent.trim() || input.dataset.layer,
        visible: input.checked,
      })),
    },
    timeline: {
      activeFrame,
      frames: forecastFrames.map((frame) => ({
        index: frame.index,
        leadHours: frame.leadHours,
        validTime: frame.validTime.toISOString(),
      })),
    },
    city: selectedCity ? {
      name: selectedCity.name,
      country: selectedCity.country,
      lat: selectedCity.lat,
      lon: selectedCity.lon,
      timeZone: selectedCity.timeZone,
    } : null,
    capabilities: {
      weatherSources: [...weatherSourceSelect.options].map((option) => ({ id: option.value, label: option.textContent })),
    },
    ...extra,
  };
}

function sendControllerMessage(message) {
  if (controllerSocket?.readyState === WebSocket.OPEN) controllerSocket.send(JSON.stringify(message));
}

function publishControlState(extra) {
  sendControllerMessage({ type: "state", state: controllerState(extra) });
}

function setControllerStatus(message, connected = false) {
  controllerConnected = connected;
  if (!connected) remoteScrubbing = false;
  if (connected) closeCitySearch();
  stage.classList.toggle("ipad-controller-connected", connected);
  controllerPanelEyebrow.hidden = connected;
  controllerPanelTitle.textContent = connected ? "iPad connected" : "Scan to connect";
  controllerPairingDetails.hidden = connected;
  controllerConnectedDetails.hidden = !connected;
  controllerDisconnectButton.disabled = false;
  controllerConnectionStatus.textContent = message;
  controllerConnectionStatus.hidden = connected;
  controllerConnectionStatus.classList.toggle("is-connected", connected);
  setControlState(
    controllerPairButton,
    connected,
    connected ? "iPad controller connected" : "Connect iPad controller",
  );
}

function connectControllerService() {
  window.clearTimeout(controllerReconnectTimer);
  if (!controllerProtocol) {
    setControllerStatus("Controller protocol could not load.");
    return;
  }
  const socketProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  controllerSocket = new WebSocket(`${socketProtocol}//${window.location.host}/ws`);

  controllerSocket.addEventListener("open", () => {
    sendControllerMessage({
      type: "hello",
      role: controllerProtocol.ROLES.DISPLAY,
      protocolVersion: controllerProtocol.VERSION,
    });
    setControllerStatus("Ready to create a controller session.");
  });

  controllerSocket.addEventListener("message", (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === "session.created") {
      controllerPairingQr.src = message.qrCodeDataUrl;
      controllerPairingCode.textContent = message.pairCode;
      controllerPairingUrl.textContent = new URL(message.controllerUrl).origin + "/controller/";
      setControllerStatus("Ready for an iPad to connect.");
    } else if (message.type === "controller.status") {
      setControllerStatus(message.connected ? "iPad connected" : "Waiting for an iPad…", message.connected);
      if (message.connected) {
        closeControllerPairingPanel();
        publishControlState();
      }
    } else if (message.type === "state.request") {
      publishControlState();
    } else if (message.type === "command") {
      executeRemoteCommand(message.command, message.id);
    }
  });

  controllerSocket.addEventListener("close", () => {
    setControllerStatus("Controller service unavailable. Start this project with npm start.");
    controllerReconnectTimer = window.setTimeout(connectControllerService, 2000);
  });

  controllerSocket.addEventListener("error", () => {
    controllerSocket.close();
  });
}

function executeRemoteCommand(command, id) {
  const commands = controllerProtocol.COMMANDS;
  let accepted = true;
  switch (command?.type) {
    case commands.CAMERA_INPUT: {
      if (command.sequence <= lastRemoteCameraSequence) return;
      lastRemoteCameraSequence = command.sequence;
      remoteCameraIntent = {
        pan: controllerProtocol.clampUnit(command.pan),
        tilt: controllerProtocol.clampUnit(command.tilt),
        zoom: controllerProtocol.clampUnit(command.zoom),
      };
      remoteCameraInputAt = performance.now();
      if (remoteCameraIntent.pan || remoteCameraIntent.tilt || remoteCameraIntent.zoom) targetRotation = null;
      break;
    }
    case commands.CAMERA_RESET:
      resetCameraView();
      break;
    case commands.CITY_SELECT: {
      const lat = Number(command.city?.lat);
      const lon = Number(command.city?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        accepted = false;
        break;
      }
      const city = {
        name: String(command.city.name || "Selected location").slice(0, 120),
        country: String(command.city.country || "").slice(0, 120),
        lat,
        lon,
        timeZone: isValidTimeZone(command.city.timeZone) ? command.city.timeZone : undefined,
      };
      cityInput.value = city.name;
      focusCity(city);
      break;
    }
    case commands.CITY_CLEAR:
      if (selectedCity) closeCity();
      break;
    case commands.TIMELINE_FRAME_SET: {
      const frame = Math.round(Number(command.frame));
      if (!Number.isFinite(frame) || frame < 0 || frame >= forecastFrames.length || slider.disabled) accepted = false;
      else scrubForecastTo(frame);
      break;
    }
    case commands.TIMELINE_SCRUB_SET:
      remoteScrubbing = Boolean(command.scrubbing);
      startForecastScrub();
      break;
    case commands.PLAYBACK_SET:
      setPlaying(command.playing);
      break;
    case commands.EARTH_ROTATION_SET:
      setEarthRotation(command.rotating);
      break;
    case commands.WEATHER_VISIBLE_SET:
      setWeatherVisibility(command.visible);
      break;
    case commands.WEATHER_SOURCE_SET:
      accepted = selectWeatherSource(command.source);
      break;
    case commands.WEATHER_LAYER_SET:
      setWeatherLayer(command.layer, command.visible);
      break;
    case commands.EARTH_DAY_NIGHT_SET:
      accepted = setDayNight(command.enabled);
      break;
    default:
      accepted = false;
  }
  sendControllerMessage({ type: "command.result", id, accepted });
}

function openForecastStartup() {
  try {
    if (sessionStorage.getItem(forecastStartupKey)) return false;
    sessionStorage.setItem(forecastStartupKey, "1");
  } catch (error) {
    console.warn("Could not save forecast startup state", error);
  }
  forecastStartup.hidden = false;
  stage.inert = true;
  return true;
}

function savedForecastNode() {
  try {
    return sessionStorage.getItem(forecastNodeKey) || localStorage.getItem(forecastNodeKey) || "";
  } catch {
    return "";
  }
}

function setRequestedForecastNode(id) {
  requestedWeatherSource = id;
  weatherSourceSelect.value = id;
  try {
    sessionStorage.setItem(forecastNodeKey, id);
    localStorage.setItem(forecastNodeKey, id);
  } catch (error) {
    console.warn("Could not save forecast node selection", error);
  }
}

function syncForecastNodeOptions() {
  const selectable = forecastNodes.filter((node) => node.self || node.connected || node.id === requestedWeatherSource);
  const signature = JSON.stringify(selectable.map(({ id, name, self }) => [id, name, self]));
  if (signature === nodeSourcesSignature) return false;
  nodeSourcesSignature = signature;
  weatherSourceSelect.replaceChildren(...selectable.map((node) => new Option(
    `${node.name}${node.self && node.role === "master" ? " (master)" : ""}`,
    node.id,
  )));
  weatherSourceSelect.value = requestedWeatherSource;
  return true;
}

async function refreshForecastNodes() {
  if (refreshingForecastNodes) return;
  refreshingForecastNodes = true;
  let optionsChanged = false;
  try {
    const url = new URL("./api/nodes", window.location.href);
    const response = await fetchForecastAsset(url, "json", undefined, "no-store");
    forecastNodes = response.nodes || [];
    const nodeIds = new Set(forecastNodes.map((node) => node.id));
    for (const id of readyForecasts.keys()) {
      if (!nodeIds.has(id)) readyForecasts.delete(id);
    }
    for (const id of failedForecasts.keys()) {
      if (!nodeIds.has(id)) failedForecasts.delete(id);
    }
    optionsChanged = syncForecastNodeOptions();
    const main = forecastNodes.find((node) => node.self);
    const connected = forecastNodes.filter((node) => !node.self && node.connected);
    if (startupPending) {
      const candidates = (main ? [main, ...connected] : connected)
        .filter((node) => node.forecastAvailable !== false);
      for (const node of candidates) {
        forecastStartupProgress.removeAttribute("value");
        const prepared = await startForecastLoad(node);
        if (!prepared) continue;
        setRequestedForecastNode(node.id);
        activateForecast(prepared);
        break;
      }
      if (!displayedForecast) setRequestedForecastNode(main?.id ?? connected[0]?.id ?? "");
    } else if (!requestedWeatherSource || (!displayedForecast && !nodeIds.has(requestedWeatherSource))) {
      setRequestedForecastNode(main?.id ?? connected[0]?.id ?? "");
    }
  } catch (error) {
    console.warn("Could not check for node forecasts", error);
    if (!displayedForecast) showForecastUnavailable("Forecasts are unavailable right now", "Cluster could not be reached.");
    return;
  } finally {
    refreshingForecastNodes = false;
    if (startupPending) {
      startupPending = false;
      forecastStartup.hidden = true;
      stage.inert = false;
    }
  }
  reconcileForecastDisplay();
  scheduleForecastLoad();
  if (optionsChanged) publishControlState();
}

function forecastNeedsLoading(node) {
  if (!node || node.forecastAvailable === false) return false;
  const ready = readyForecasts.get(node.id);
  if (ready && (!node.forecastRunId || ready.manifest.runId === node.forecastRunId)) return false;
  const failure = failedForecasts.get(node.id);
  return !failure || failure.runId !== node.forecastRunId || Date.now() >= failure.retryAt;
}

function forecastLoadFailed(node) {
  const failure = failedForecasts.get(node.id);
  return Boolean(failure && failure.runId === node.forecastRunId);
}

function scheduleForecastLoad() {
  if (startupPending) return;
  const selected = forecastNodes.find((node) => node.id === requestedWeatherSource);
  const next = forecastNeedsLoading(selected) ? selected
    : forecastNodes.find((node) => (node.self || node.connected) && forecastNeedsLoading(node));
  if (forecastLoad) {
    const current = forecastNodes.find((node) => node.id === forecastLoad.node.id);
    const superseded = current?.forecastRunId && current.forecastRunId !== forecastLoad.node.forecastRunId;
    if (!current || superseded || (next === selected && next && next.id !== forecastLoad.node.id)) {
      forecastLoad.cancelled = true;
      forecastLoad.controller.abort();
    }
  } else if (next) {
    void startForecastLoad(next);
  }
}

async function startForecastLoad(node) {
  const load = { node, controller: new AbortController(), run: null, cancelled: false };
  forecastLoad = load;
  try {
    const { manifest, manifestUrl, binary } = await loadForecastManifest(node, load.controller.signal);
    const displayed = displayedForecast;
    const run = displayed?.node.id === node.id && displayed.manifest.runId === manifest.runId && !displayed.complete
      ? displayed
      : { node, manifest, manifestUrl, binary, surfaces: [], loaded: 0, complete: false };
    load.run = run;
    await loadForecastFrames(load);
    if (load.cancelled) return null;
    run.complete = true;
    failedForecasts.delete(node.id);
    readyForecasts.set(node.id, run);
    return run;
  } catch (error) {
    if (!load.cancelled) {
      failedForecasts.set(node.id, { runId: node.forecastRunId, retryAt: Date.now() + forecastPollMs });
      console.warn(`Could not load forecast from ${node.name}`, error);
    }
    return null;
  } finally {
    forecastLoad = null;
    if (!startupPending) {
      reconcileForecastDisplay();
      scheduleForecastLoad();
    }
  }
}

async function loadForecastManifest(node, signal) {
  const root = node.self ? new URL("./forecasts/", window.location.href)
    : new URL(`./node-forecasts/${encodeURIComponent(node.id)}/`, window.location.href);
  let manifestUrl;
  if (node.forecastManifestPath) {
    manifestUrl = new URL(node.forecastManifestPath, root);
  } else {
    const catalogUrl = new URL("catalog.json", root);
    const catalog = await fetchForecastAsset(catalogUrl, "json", signal, "no-store");
    const model = catalog.models?.[0];
    if (!model?.latestManifestPath) throw new Error("Forecast catalog has no model manifest");
    manifestUrl = new URL(model.latestManifestPath, catalogUrl);
  }
  let manifest = await fetchForecastAsset(manifestUrl, "json", signal, "no-store");
  if (manifest.manifestPath) {
    manifestUrl = new URL(manifest.manifestPath, manifestUrl);
    manifest = await fetchForecastAsset(manifestUrl, "json", signal, "no-store");
  }
  if (!Number.isFinite(Date.parse(manifest.initializationTime))) throw new Error("Invalid forecast initialization time");
  if (node.forecastRunId && node.forecastRunId !== manifest.runId) throw new Error("The published forecast changed");
  let binary;
  if (isBinaryForecastManifest(manifest)) {
    binary = forecastBinary.validateManifest(manifest);
  } else if (!isLegacyJsonForecastManifest(manifest)) {
    throw new Error(`Unsupported forecast manifest schema ${manifest?.schemaVersion ?? "unknown"}`);
  }
  return { manifest, manifestUrl, binary };
}

async function loadForecastFrames(load) {
  const { run, controller } = load;
  const total = run.manifest.leadTimesHours.length;
  const pending = new Set(Array.from({ length: total }, (_, index) => index).filter((index) => !run.surfaces[index]));
  if (startupPending) {
    forecastStartupProgress.max = total;
    forecastStartupProgress.value = run.loaded;
  }
  const workers = Array.from({ length: Math.min(forecastFrameConcurrency, pending.size) }, async () => {
    while (pending.size && !controller.signal.aborted) {
      const priority = displayedForecast === run ? pendingFrame?.index : undefined;
      const index = pending.has(priority) ? priority : pending.values().next().value;
      pending.delete(index);
      const surface = await fetchForecastFrame(run, index, controller.signal);
      if (controller.signal.aborted) return;
      run.surfaces[index] = surface;
      run.loaded++;
      if (startupPending) forecastStartupProgress.value = run.loaded;
      else if (run.node.id === requestedWeatherSource) reconcileForecastDisplay();
    }
  });
  try {
    await Promise.all(workers);
  } catch (error) {
    controller.abort();
    await Promise.allSettled(workers);
    throw error;
  }
}

function isBinaryForecastManifest(manifest) {
  return manifest?.schemaVersion === forecastBinary?.SCHEMA_VERSION
    && manifest?.uiSurface?.encoding === forecastBinary?.ENCODING;
}

function isLegacyJsonForecastManifest(manifest) {
  return manifest?.schemaVersion === "1.0"
    && manifest?.uiSurface?.encoding === "json"
    && typeof manifest.uiSurface.pathTemplate === "string"
    && Array.isArray(manifest.leadTimesHours)
    && manifest.leadTimesHours.length > 0;
}

function validateLegacyJsonSurface(surface, manifest, leadHours) {
  if (!surface?.grid || !surface?.fields) throw new Error("JSON UI surface is incomplete");
  if (surface.grid.width !== manifest.grid?.width || surface.grid.height !== manifest.grid?.height) {
    throw new Error("JSON UI surface grid does not match its manifest");
  }
  if (surface.leadHours !== leadHours) throw new Error("JSON UI surface lead time does not match its manifest");
  return surface;
}

async function fetchForecastFrame({ manifest, manifestUrl, binary }, index, signal) {
  const leadHours = manifest.leadTimesHours[index];
  if (binary) {
    const url = new URL(binary.filesByLead.get(leadHours).path, manifestUrl);
    const buffer = await fetchForecastAsset(url, "arrayBuffer", signal, "no-store");
    return forecastBinary.parseSnapshot(manifest, leadHours, buffer);
  }
  const path = manifest.uiSurface.pathTemplate.replaceAll("{leadHours}", String(leadHours));
  const surface = await fetchForecastAsset(new URL(path, manifestUrl), "json", signal, "no-store");
  return validateLegacyJsonSurface(surface, manifest, leadHours);
}

async function fetchForecastAsset(url, type, signal, cache) {
  const timeout = AbortSignal.timeout(forecastPollMs);
  const response = await fetch(url, {
    cache,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new Error(`Could not load ${url.pathname} (HTTP ${response.status})`);
  return response[type]();
}

function samplePipelineForecast(lon, lat, frameIndex) {
  const surface = displayedForecast?.surfaces[frameIndex];
  if (!surface) return { temperature: null, rain: null, pressure: null, windU: null, windV: null };
  return {
    temperature: samplePipelineField(surface, "temperature", lon, lat),
    rain: samplePipelineField(surface, "rain", lon, lat),
    pressure: samplePipelineField(surface, "pressure", lon, lat),
    windU: samplePipelineField(surface, "windU", lon, lat),
    windV: samplePipelineField(surface, "windV", lon, lat),
  };
}

function samplePipelineField(surface, fieldName, lon, lat) {
  const values = surface.fields?.[fieldName];
  const grid = surface.grid;
  if (!values || !grid) return null;
  const [lonMin, lonMax] = grid.longitudeRange;
  const [latTop, latBottom] = grid.latitudeRange;
  const wrappedLon = wrapLon(lon);
  const x = ((wrappedLon - lonMin) / (lonMax - lonMin)) * (grid.width - 1);
  const y = ((clamp(lat, Math.min(latTop, latBottom), Math.max(latTop, latBottom)) - latTop) / (latBottom - latTop)) * (grid.height - 1);
  const x0 = clamp(Math.floor(x), 0, grid.width - 1);
  const x1 = clamp(x0 + 1, 0, grid.width - 1);
  const y0 = clamp(Math.floor(y), 0, grid.height - 1);
  const y1 = clamp(y0 + 1, 0, grid.height - 1);
  const cells = [values[y0 * grid.width + x0], values[y0 * grid.width + x1], values[y1 * grid.width + x0], values[y1 * grid.width + x1]];
  if (cells.some((value) => value === null || !Number.isFinite(value))) return null;
  const tx = x - x0;
  const ty = y - y0;
  return (cells[0] * (1 - tx) + cells[1] * tx) * (1 - ty) + (cells[2] * (1 - tx) + cells[3] * tx) * ty;
}

function makePipelineScalarTexture(surface, fieldName) {
  const { width, height } = surface.grid;
  const values = surface.fields[fieldName];
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (value === null || !Number.isFinite(value)) continue;
    let color = [190, 226, 255]; let alpha = 0;
    if (fieldName === "temperature") { color = temperatureColor(value); alpha = 224; }
    else if (fieldName === "rain") {
      // Values remain the pipeline's six-hour accumulations. Only the hue is
      // classified into human-readable meteorological intensity bands.
      const intensity = clamp(value / 20, 0, 1);
      color = pipelineRainColor(value);
      alpha = rainAlpha(intensity);
    }
    else if (fieldName === "pressure") { color = interpolateStops([[69, 126, 255], [133, 215, 231], [250, 241, 183], [255, 145, 101]], clamp((value - 970) / 75, 0, 1)); alpha = 126; }
    else if (fieldName === "moisture") alpha = Math.round(clamp(value, 0, 1) ** 1.9 * 132);
    const pixel = index * 4;
    pixels[pixel] = color[0]; pixels[pixel + 1] = color[1]; pixels[pixel + 2] = color[2]; pixels[pixel + 3] = alpha;
  }
  const context = createCanvas(width, height);
  context.putImageData(new ImageData(pixels, width, height), 0, 0);
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function hasEstimatedClouds(surface) {
  return Boolean(surface && cloudBands.every(({ field }) => (
    surface.fields[field] && surface.fields[field + "U"] && surface.fields[field + "V"]
  )));
}

function makeCloudTexture(surface, field) {
  const { width, height } = surface.grid;
  const [cover, east, north] = [field, field + "U", field + "V"].map((name) => surface.fields[name]);
  // Duplicate the first column so linear filtering joins the date line on any GPU.
  const pixels = new Uint8Array((width + 1) * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x <= width; x++) {
      const source = y * width + (x % width);
      const offset = (y * (width + 1) + x) * 4;
      pixels[offset] = Math.round(255 * clamp(cover[source] || 0, 0, 1));
      pixels[offset + 1] = 128 + Math.round(clamp(east[source] || 0, -127, 127));
      pixels[offset + 2] = 128 + Math.round(clamp(north[source] || 0, -127, 127));
      pixels[offset + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, width + 1, height);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function currentFrameDuration() {
  return cloudLayers[0].visible ? cloudForecastFrameSeconds : forecastFrameSeconds;
}

function cloudFrameBlend() {
  return clamp(frameTimer / cloudForecastFrameSeconds, 0, 1);
}

function clearCloudFrames() {
  for (const textures of cloudFrames.values()) textures.forEach((texture) => texture.dispose());
  cloudFrames.clear();
  for (const { material } of cloudLayers) {
    material.uniforms.currentCloud.value = null;
    material.uniforms.nextCloud.value = null;
  }
}

function updateCloudLayers() {
  const surfaces = displayedForecast?.surfaces;
  const current = surfaces?.[activeFrame];
  const visible = weatherVisible && hasEstimatedClouds(current)
    && layerInputs.some((input) => input.dataset.layer === "clouds" && input.checked);
  if (cloudLayers[0].visible !== visible) {
    cloudLayers.forEach((mesh) => { mesh.visible = visible; });
    // Reduce the broad ocean glint so it does not wash out thin cloud bands.
    earthMaterial.specular.copy(earthSpecular).multiplyScalar(visible ? 0.36 : 1);
  }
  if (!visible) {
    if (cloudFrames.size) clearCloudFrames();
    return;
  }

  // Hold the final forecast frame at the loop boundary. There is no wind
  // trajectory from the last forecast frame back to the initialization.
  const nextIndex = hasEstimatedClouds(surfaces[activeFrame + 1]) ? activeFrame + 1 : activeFrame;
  for (const [index, textures] of cloudFrames) {
    if (index === activeFrame || index === nextIndex) continue;
    textures.forEach((texture) => texture.dispose());
    cloudFrames.delete(index);
  }
  for (const index of new Set([activeFrame, nextIndex])) {
    if (!cloudFrames.has(index)) {
      cloudFrames.set(index, cloudBands.map(({ field }) => makeCloudTexture(surfaces[index], field)));
    }
  }
  const blend = nextIndex === activeFrame ? 0 : cloudFrameBlend();
  const seconds = (forecastFrames[nextIndex].leadHours - forecastFrames[activeFrame].leadHours) * 3600;
  cloudLayers.forEach(({ material: { uniforms } }, index) => {
    uniforms.currentCloud.value = cloudFrames.get(activeFrame)[index];
    uniforms.nextCloud.value = cloudFrames.get(nextIndex)[index];
    uniforms.gridSize.value.set(current.grid.width, current.grid.height);
    uniforms.frameBlend.value = blend;
    uniforms.frameSeconds.value = seconds;
    uniforms.sunDirection.value.copy(sun.position).normalize();
    uniforms.nightLight.value = dayNightEnabled ? 0.07 : 0.35;
  });
}

function reconcileForecastDisplay() {
  const node = forecastNodes.find((candidate) => candidate.id === requestedWeatherSource);
  if (displayedForecast?.node.id !== requestedWeatherSource) {
    const loading = forecastLoad?.run;
    const forecast = readyForecasts.get(requestedWeatherSource)
      ?? (loading?.node.id === requestedWeatherSource && loading.surfaces[0] ? loading : null);
    if (forecast) {
      activateForecast(forecast);
      return;
    }
    const published = forecastNodes.filter((candidate) => (
      (candidate.self || candidate.connected || candidate === node) && candidate.forecastAvailable !== false
    ));
    if (!published.length) {
      showForecastUnavailable("No forecasts available yet");
    } else if (published.every(forecastLoadFailed) || !node) {
      showForecastUnavailable("Forecasts are unavailable right now");
    } else if (node?.forecastAvailable === false) {
      showForecastUnavailable("No forecast available for this node");
    } else if (forecastLoadFailed(node)) {
      showForecastUnavailable("Forecasts are unavailable right now");
    } else {
      showForecastUnavailable("Loading forecast…", node.name);
    }
    return;
  }
  if (pendingFrame && displayedForecast.surfaces[pendingFrame.index]) commitForecastFrame(pendingFrame.index);
  else updateForecastStatus();
}

function readyForecastReplacement() {
  if (!displayedForecast) return null;
  const ready = readyForecasts.get(displayedForecast.node.id);
  return ready && ready !== displayedForecast ? ready : null;
}

function hasPlaybackBuffer() {
  const { surfaces, manifest } = displayedForecast;
  const count = Math.min(startupBufferFrames, manifest.leadTimesHours.length);
  return Array.from({ length: count }, (_, index) => surfaces[index]).every(Boolean);
}

function updateForecastStatus() {
  if (!displayedForecast) return;
  const { node, manifest, complete } = displayedForecast;
  const current = forecastNodes.find((candidate) => candidate.id === node.id);
  const failed = current && forecastLoadFailed(current);
  const replacement = readyForecastReplacement();
  const buffering = pendingFrame || (isPlaying && activeFrame === 0 && !hasPlaybackBuffer());
  const updating = current?.forecastRunId && current.forecastRunId !== manifest.runId;
  let message = "";
  if (!replacement) {
    if (buffering) message = failed ? "Forecast frame unavailable. Retrying…" : "Buffering forecast…";
    else if (complete && updating) {
      message = failed ? "Forecast update delayed. Showing the previous run." : "Updating forecast…";
    }
  }
  if (textureStatus.textContent !== message) textureStatus.textContent = message;
  forecastReadyButton.hidden = !replacement;
}

function activateForecast(run) {
  displayedForecast = run;
  activeFrame = 0;
  pendingFrame = null;
  weatherVisible = weatherWanted;
  setControlState(weatherToggle, weatherVisible, weatherVisible ? "Forecast layers on" : "Forecast layers off");
  const initialization = Date.parse(run.manifest.initializationTime);
  forecastFrames = run.manifest.leadTimesHours.map((leadHours, index) => ({
    index,
    leadHours,
    validTime: new Date(initialization + leadHours * 3_600_000),
  }));
  frameTimer = 0;
  updateTimelineBounds();
  const surface = run.surfaces[0];
  buildPipelineLayers(surface);
  buildLayerControls(pipelineLayerControls(surface));
  resetWindTrailsForCurrentSource(0);
  updateForecastStatus();
  updateForecastReadout(0);
}

function updateTimelineBounds() {
  const firstFrame = forecastFrames[0];
  const lastFrame = forecastFrames.at(-1);
  slider.min = "0";
  slider.max = String(Math.max(0, forecastFrames.length - 1));
  if (!firstFrame) slider.value = "0";
  slider.disabled = forecastFrames.length <= 1;
  timelineStart.textContent = firstFrame ? `${firstFrame.leadHours}h` : "--";
  timelineEnd.textContent = lastFrame ? `${lastFrame.leadHours}h` : "--";
  const intermediateFrames = forecastFrames.slice(1, -1);
  const tickCount = Math.min(3, intermediateFrames.length);
  const tickFrames = Array.from({ length: tickCount }, (_, index) => (
    intermediateFrames[Math.floor(((index + 1) * (intermediateFrames.length + 1)) / (tickCount + 1)) - 1]
  ));
  timelineTicks.replaceChildren(...tickFrames.map((frame) => {
    const tick = document.createElement("span");
    tick.textContent = `${frame.leadHours}h`;
    return tick;
  }));
}

function setControlState(control, isActive, description) {
  control.classList.toggle("is-active", isActive);
  control.setAttribute("aria-pressed", String(isActive));
  control.setAttribute("aria-label", description);
  control.title = description;
}

function showForecastUnavailable(message, status = "") {
  if (!displayedForecast && timeLabel.textContent === message && textureStatus.textContent === status) return;
  displayedForecast = null;
  forecastFrames = [];
  activeFrame = 0;
  pendingFrame = null;
  weatherVisible = false;
  disposePipelineLayers();
  layerControls.replaceChildren();
  layerInputs = [];
  setLayerVisibility();
  setControlState(weatherToggle, false, "Forecast layers off");
  updateTimelineBounds();
  frameDetails.hidden = true;
  sampleDateLabel.textContent = "";
  timeLabel.textContent = message;
  textureStatus.textContent = status;
  forecastReadyButton.hidden = true;
  if (selectedCity) updateLocationForecast(selectedCity);
  publishControlState();
}

function buildLayerControls(layers) {
  layerControls.replaceChildren();
  layerInputs = layers.map((layer, index) => {
    const labelElement = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.layer = layer.id;
    input.checked = typeof layerPreferences[layer.id] === "boolean"
      ? layerPreferences[layer.id]
      : layer.id !== "clouds" && index < 2;
    input.addEventListener("change", applyLayerSelection);
    labelElement.append(input, ` ${layer.label}`);
    layerControls.append(labelElement);
    return input;
  });
  saveLayerPreferences();
  setLayerVisibility();
}

function saveLayerPreferences() {
  layerInputs.forEach((input) => { layerPreferences[input.dataset.layer] = input.checked; });
  try {
    localStorage.setItem(layerPreferencesKey, JSON.stringify(layerPreferences));
  } catch (error) {
    console.warn("Could not save layer preferences", error);
  }
}

function pipelineLayerControls(surface) {
  const fields = surface.fields;
  return [
    fields.temperature && { id: "temperature", label: "Temperature" },
    fields.rain && { id: "rain", label: "Rain" },
    fields.windU && fields.windV && { id: "wind", label: "Wind" },
    fields.moisture && { id: "moisture", label: "Moisture" },
    hasEstimatedClouds(surface) && { id: "clouds", label: "Estimated Clouds" },
  ].filter(Boolean);
}

function disposePipelineLayers() {
  pipelineLayers.forEach((mesh) => {
    root.remove(mesh);
    mesh.material.map?.dispose();
    mesh.material.dispose();
  });
  pipelineLayers.clear();
  clearCloudFrames();
}

function buildPipelineLayers(surface) {
  disposePipelineLayers();
  ["temperature", "rain", "pressure", "moisture"].filter((field) => surface.fields[field]).forEach((field, index) => {
    const material = new THREE.MeshBasicMaterial({
      map: makePipelineScalarTexture(surface, field), transparent: true,
      opacity: field === "temperature" ? 0.82 : field === "rain" ? 0.72 : field === "pressure" ? 0.58 : 0.42, depthWrite: false,
    });
    const mesh = makeEarthLayer(1.568 + index * 0.012, material);
    // The Google mosaic is transparent, so distance-based transparent sorting
    // can otherwise paint it after the forecast. Keep pipeline surfaces above it.
    mesh.renderOrder = 10 + index;
    mesh.visible = false;
    root.add(mesh);
    pipelineLayers.set(field, mesh);
  });
}

function requestForecastFrame(index, manual = false) {
  if (!forecastFrames[index]) return;
  frameTimer = 0;
  if (displayedForecast.surfaces[index]) {
    commitForecastFrame(index);
  } else {
    pendingFrame = { index, manual };
    slider.value = String(activeFrame);
    updateForecastStatus();
    if (manual) publishControlState();
    scheduleForecastLoad();
  }
}

function commitForecastFrame(index) {
  pendingFrame = null;
  if (index === activeFrame) {
    updateForecastStatus();
    updateForecastReadout(index);
    return;
  }
  const surface = displayedForecast.surfaces[index];
  for (const [field, mesh] of pipelineLayers) {
    const previous = mesh.material.map;
    mesh.material.map = surface.fields[field] ? makePipelineScalarTexture(surface, field) : null;
    if (Boolean(previous) !== Boolean(mesh.material.map)) mesh.material.needsUpdate = true;
    previous?.dispose();
  }
  activeFrame = index;
  frameTimer = 0;
  setLayerVisibility();
  if (windStreamlines.lines.visible) refreshWindTrailsForFrame(index);
  updateForecastStatus();
  updateForecastReadout(index);
}

function isForecastScrubbing() {
  return localScrubPointer !== null || remoteScrubbing || performance.now() - lastScrubAt < 750;
}

function startForecastScrub() {
  lastScrubAt = performance.now();
  if (pendingFrame && !pendingFrame.manual) pendingFrame = null;
  frameTimer = 0;
  updateForecastStatus();
}

function endLocalForecastScrub(event) {
  if (localScrubPointer !== event.pointerId) return;
  localScrubPointer = null;
  startForecastScrub();
}

function scrubForecastTo(index) {
  startForecastScrub();
  requestForecastFrame(index, true);
}

function advanceForecast(delta) {
  if (!isPlaying || isForecastScrubbing() || !displayedForecast) return;
  const replacement = readyForecastReplacement();
  const buffering = pendingFrame || (activeFrame === 0 && !hasPlaybackBuffer());
  if (buffering || forecastFrames.length < 2) {
    // A superseded partial run may be missing the frames needed to reach its loop boundary.
    if (replacement) activateForecast(replacement);
    return;
  }
  frameTimer += delta;
  if (frameTimer < currentFrameDuration()) return;
  const next = (activeFrame + 1) % forecastFrames.length;
  if (next === 0 && replacement) activateForecast(replacement);
  else requestForecastFrame(next);
}


const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = clock.getDelta();
  const remoteCameraActive = performance.now() - remoteCameraInputAt < 220
    && Boolean(remoteCameraIntent.pan || remoteCameraIntent.tilt || remoteCameraIntent.zoom);

  if (remoteCameraActive) {
    // A joystick describes where the camera should move, while a pointer drag
    // describes how the globe should follow the hand. Their directions are
    // intentionally opposite so right/up on the iPad now pans right/tilts up.
    orbitCamera(-remoteCameraIntent.pan * 220 * delta, -remoteCameraIntent.tilt * 220 * delta);
    zoomCamera(remoteCameraIntent.zoom, delta);
  }

  advanceForecast(delta);

  if (targetRotation) {
    root.rotation.x = dampAngle(root.rotation.x, targetRotation.x, delta, 4.6);
    root.rotation.y = dampAngle(root.rotation.y, targetRotation.y, delta, 4.6);
    root.rotation.z = dampAngle(root.rotation.z, targetRotation.z, delta, 4.6);
    if (
      Math.abs(THREE.MathUtils.euclideanModulo(targetRotation.x - root.rotation.x + Math.PI, Math.PI * 2) - Math.PI) < 0.001
      && Math.abs(THREE.MathUtils.euclideanModulo(targetRotation.y - root.rotation.y + Math.PI, Math.PI * 2) - Math.PI) < 0.001
      && Math.abs(THREE.MathUtils.euclideanModulo(targetRotation.z - root.rotation.z + Math.PI, Math.PI * 2) - Math.PI) < 0.001
    ) {
      targetRotation = null;
    }
  } else if (!pointerDown && !remoteCameraActive && !selectedCity && earthRotationEnabled) {
    root.rotation.y += delta * 0.07;
  }
  const cameraDamping = pointerDown || remoteCameraActive ? 15 : 4.2;
  camera.position.lerp(targetCameraPosition, 1 - Math.exp(-cameraDamping * delta));
  camera.fov += (targetCameraFov - camera.fov) * (1 - Math.exp(-cameraDamping * delta));
  camera.updateProjectionMatrix();
  camera.lookAt(0, 0, 0);
  if (isPlaying) advectWindStreamlines(delta);
  updateLighting();
  updateCloudLayers();
  updateLocationPanelPosition();
  renderer.render(scene, camera);
});

function updateForecastReadout(index) {
  const frame = forecastFrames[index];
  slider.value = String(index);
  label.textContent = `T+${String(frame.leadHours).padStart(2, "0")}h`;
  frameDetails.hidden = false;
  const isActual = frame.leadHours === 0;
  dataStatus.textContent = isActual ? "Actual data" : "Inferred data";
  dataStatus.classList.toggle("is-inferred", !isActual);
  const initialization = new Date(displayedForecast.manifest.initializationTime);
  sampleDateLabel.textContent = `Input sample: ${formatUtcDateTime(initialization)}`;
  timeLabel.textContent = formatUtcDateTime(frame.validTime);
  updateLighting();
  if (selectedCity) updateLocationForecast(selectedCity, frame);
  publishControlState();
}

function formatUtcDateTime(date) {
  return date.toUTCString().replace(/^[A-Z][a-z]{2},\s/, "").replace(":00 GMT", " UTC");
}

function setLayerVisibility() {
  windStreamlines.lines.visible = false;
  pipelineLayers.forEach((mesh) => { mesh.visible = false; });
  if (displayedForecast && weatherVisible) {
    const fields = displayedForecast.surfaces[activeFrame].fields;
    layerInputs.forEach((input) => {
      const field = input.dataset.layer;
      if (!input.checked) return;
      if (field === "wind") windStreamlines.lines.visible = Boolean(fields.windU && fields.windV);
      else if (pipelineLayers.has(field)) pipelineLayers.get(field).visible = Boolean(fields[field]);
    });
  }
  updateCloudLayers();
  updateActiveLayerLegend();
}

const layerLegendDefinitions = {
  temperature: {
    title: "Temperature (°C / °F)",
    gradient: "linear-gradient(90deg, #5b1a98 0%, #315cff 18%, #12c7ff 35%, #3ee59b 50%, #f6eb5b 64%, #ff9b2f 77%, #f13b2b 89%, #a90b4e 100%)",
    labels: [[-30, "0%"], [0, "42%"], [20, "68%"], [40, "100%"]],
  },
  rain: {
    title: "6 h precipitation (mm)",
    entries: [["#0948b2", "0.1–1 light"], ["#008450", "1–5"], ["#3eb029", "5–15 moderate"], ["#ebbe0a", "15–30 heavy"], ["#9414a5", "30+ very heavy"]],
  },
  pressure: {
    title: "Pressure (hPa)",
    entries: [["#457eff", "970 low"], ["#85d7e7", "995"], ["#faf1b7", "1020"], ["#ff9165", "1045 high"]],
  },
  wind: {
    title: "10 m wind (km/h / mph)", entries: [["#bcecff", "Particle trails follow wind"], ["#fff8da", "Longer, faster trails = stronger wind"]],
  },
  moisture: { title: "Moisture", entries: [["#bee2ff", "Higher moisture"]] },
  clouds: { title: "Estimated Clouds", entries: [["#e4edf8", "GraphCast-derived cloud cover"]] },
};

function setLegendOpen(open) {
  legendDisclosure.classList.toggle("is-open", open);
  legendToggle.setAttribute("aria-expanded", String(open));
  legendToggle.setAttribute("aria-label", open ? "Close layer legend" : "Open layer legend");
  activeLayerLegend.inert = !open;
}

function previewLayerLegend() {
  if (legendKeptOpen) return;
  window.clearTimeout(legendPreviewTimer);
  setLegendOpen(true);
  legendPreviewTimer = window.setTimeout(() => setLegendOpen(false), 8_000);
}

function updateActiveLayerLegend() {
  const activeLayers = weatherVisible
    ? layerInputs.filter((input) => input.checked && layerLegendDefinitions[input.dataset.layer]).map((input) => input.dataset.layer)
    : [];
  const signature = activeLayers.join(",");
  if (signature === renderedLegendLayers) return;
  renderedLegendLayers = signature;
  legendEntries.replaceChildren();
  if (!activeLayers.length) {
    const empty = document.createElement("p");
    empty.className = "legend-empty";
    empty.textContent = "No forecast layers are active.";
    legendEntries.append(empty);
    return;
  }

  activeLayers.forEach((id) => {
    const definition = layerLegendDefinitions[id];
    const title = document.createElement("h3");
    title.textContent = definition.title;
    legendEntries.append(title);
    if (definition.gradient) {
      const scale = document.createElement("div");
      scale.className = "legend-gradient-scale is-dual-unit";
      scale.style.setProperty("--legend-gradient", definition.gradient);
      definition.labels.forEach(([celsius, position], index) => {
        const tick = document.createElement("span");
        const suffix = index === definition.labels.length - 1 ? "+" : "";
        const metric = document.createElement("b");
        const imperial = document.createElement("em");
        metric.textContent = `${formatSignedNumber(celsius)}${suffix}°C`;
        imperial.textContent = `${formatSignedNumber(celsius * 9 / 5 + 32)}${suffix}°F`;
        tick.append(metric, imperial);
        tick.style.setProperty("--legend-position", position);
        scale.append(tick);
      });
      legendEntries.append(scale);
      return;
    }
    const list = document.createElement("ul");
    definition.entries.forEach(([color, label]) => {
      const item = document.createElement("li");
      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.setProperty("--legend-color", color);
      item.append(swatch, label);
      list.append(item);
    });
    legendEntries.append(list);
  });
}

function updateLighting() {
  if (!dayNightEnabled) {
    sun.position.set(3.6, 2.2, 4.5);
    sun.intensity = 2.7;
    ambientLight.intensity = 0.62;
    cityLightMaterial.uniforms.strength.value = 0;
    return;
  }

  const current = forecastFrames[activeFrame]?.validTime ?? new Date();
  const next = forecastFrames[activeFrame + 1]?.validTime;
  const interpolate = cloudLayers[0].visible && next
    && hasEstimatedClouds(displayedForecast?.surfaces[activeFrame + 1]);
  const time = interpolate
    ? new Date(current.getTime() + (next - current) * cloudFrameBlend())
    : current;
  const sunPosition = solarPosition(time);
  const localSun = lonLatToVector3(sunPosition.lon, sunPosition.lat, 12);
  root.updateMatrixWorld();
  root.localToWorld(localSun);
  sun.position.copy(localSun);
  sun.intensity = 3.15;
  ambientLight.intensity = 0.14;
  cityLightMaterial.uniforms.sunDirection.value.copy(localSun).normalize();
  cityLightMaterial.uniforms.strength.value = 1;
}

function solarPosition(time) {
  const yearStart = Date.UTC(time.getUTCFullYear(), 0, 0);
  const dayOfYear = (time.getTime() - yearStart) / 86_400_000;
  const utcHours = (time.getTime() % 86_400_000 + 86_400_000) % 86_400_000 / 3_600_000;
  const latitude = -23.44 * Math.cos((Math.PI * 2 * (dayOfYear + 10)) / 365.25);
  const longitude = wrapLon((12 - utcHours) * 15);
  return { lat: latitude, lon: longitude };
}

function focusCity(city, { rotateToLocation = true } = {}) {
  selectedCity = city;
  citySuggestionRequest++;
  citySuggestionQuery = "";
  suggestedCities = [];
  hideCityResults();
  if (rotateToLocation) {
    // Rotate the selected point toward the current camera without changing zoom.
    const locationDirection = lonLatToVector3(city.lon, city.lat, 1).applyQuaternion(root.quaternion);
    const cameraDirection = targetCameraPosition.clone().normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(locationDirection, cameraDirection);
    const destination = new THREE.Euler().setFromQuaternion(rotation.multiply(root.quaternion), root.rotation.order);
    targetRotation = { x: destination.x, y: destination.y, z: destination.z };
  } else {
    targetRotation = null;
  }
  locationMarker.position.copy(lonLatToVector3(city.lon, city.lat, 1.64));
  locationMarker.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    locationMarker.position.clone().normalize(),
  );
  locationMarker.visible = true;
  locationName.textContent = city.name;
  locationCoordinates.textContent = `${formatLatitude(city.lat)}, ${formatLongitude(city.lon)} · ${city.country}`;
  locationPanel.hidden = false;
  updateLocationForecast(city, forecastFrames[activeFrame]);
  ensureLocationTimeZone(city);
  requestAnimationFrame(() => requestAnimationFrame(updateLocationPanelPosition));
  publishControlState();
}

async function selectGlobeLocation(event) {
  const bounds = canvas.getBoundingClientRect();
  globePointer.set(
    ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
    -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
  );
  globeRaycaster.setFromCamera(globePointer, camera);
  const hit = globeRaycaster.intersectObject(earth, false)[0];
  if (!hit) return;

  // Hit points are in world space; convert through the rotating globe before
  // translating the spherical coordinate back to latitude/longitude.
  const point = root.worldToLocal(hit.point.clone()).normalize();
  const lat = THREE.MathUtils.radToDeg(Math.asin(point.y));
  const lon = wrapLon(THREE.MathUtils.radToDeg(Math.atan2(-point.z, point.x)));
  const requestId = ++locationLookupRequest;
  const city = {
    name: "Locating place…",
    country: "Looking up location name",
    lat,
    lon,
  };

  focusCity(city, { rotateToLocation: false });
  const namedLocation = await reverseGeocodeLocation(lat, lon);
  if (requestId !== locationLookupRequest || selectedCity !== city) return;

  city.name = namedLocation.name;
  city.country = namedLocation.country;
  locationName.textContent = city.name;
  locationCoordinates.textContent = `${formatLatitude(city.lat)}, ${formatLongitude(city.lon)} · ${city.country}`;
}

async function reverseGeocodeLocation(lat, lon) {
  const fallback = { name: "Selected location", country: "Location name unavailable" };
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({ format: "jsonv2", lat: lat.toFixed(5), lon: lon.toFixed(5), zoom: "10", addressdetails: "1" });
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) return fallback;
    const { address = {} } = await response.json();
    const name = address.city ?? address.town ?? address.village ?? address.municipality
      ?? address.county ?? address.state ?? fallback.name;
    return { name, country: address.country ?? fallback.country };
  } catch {
    return fallback;
  }
}

function closeCity() {
  selectedCity = null;
  locationLookupRequest++;
  targetRotation = null;
  locationMarker.visible = false;
  locationPanel.hidden = true;
  locationLeader.hidden = true;
  stars.visible = true;
  hideCityResults();
  cityInput.value = "";
  citySearchMessage.textContent = "";
  isPlaying = true;
  setControlState(playToggle, true, "Weather timeline playing");
  publishControlState();
}

function orbitCamera(deltaX, deltaY) {
  const spherical = new THREE.Spherical().setFromVector3(targetCameraPosition);
  spherical.theta -= deltaX * 0.006;
  spherical.phi = clamp(spherical.phi - deltaY * 0.006, 0.18, Math.PI - 0.18);
  targetCameraPosition.setFromSpherical(spherical);
}

function zoomCamera(direction, delta) {
  if (!direction) return;
  const spherical = new THREE.Spherical().setFromVector3(targetCameraPosition);
  spherical.radius = clamp(spherical.radius * Math.exp(-direction * 1.15 * delta), 1.78, 9.5);
  targetCameraPosition.setFromSpherical(spherical);
}

function resetCameraView() {
  if (selectedCity) closeCity();
  targetCameraPosition.copy(baseCameraPosition);
  targetCameraFov = baseCameraFov;
  targetRotation = { ...baseRotation };
  publishControlState();
}

function updateLocationPanelPosition() {
  if (!selectedCity || locationPanel.hidden) {
    locationLeader.hidden = true;
    return;
  }

  const markerPosition = projectWorldPosition(locationMarker.getWorldPosition(new THREE.Vector3()));
  const earthCircle = getEarthScreenCircle();
  const panelWidth = locationPanel.offsetWidth;
  const panelHeight = locationPanel.offsetHeight;
  const markerClearance = 52;
  let directionX = markerPosition.x - earthCircle.x;
  let directionY = markerPosition.y - earthCircle.y;
  const markerDistance = Math.hypot(directionX, directionY);
  if (markerDistance < 1) {
    directionX = 0.7;
    directionY = -0.7;
  } else {
    directionX /= markerDistance;
    directionY /= markerDistance;
  }

  const preferredAngle = Math.atan2(directionY, directionX);
  const panelPosition = chooseLocationPanelPosition({
    earthCircle,
    markerClearance,
    markerPosition,
    panelHeight,
    panelWidth,
    preferredAngle,
  });
  const { left: panelLeft, top: panelTop } = panelPosition;

  const leaderStartDistance = Math.min(markerDistance, earthCircle.radius - 8);
  const lineStartX = earthCircle.x + directionX * leaderStartDistance;
  const lineStartY = earthCircle.y + directionY * leaderStartDistance;
  const lineEndX = clamp(lineStartX, panelLeft, panelLeft + panelWidth);
  const lineEndY = clamp(lineStartY, panelTop, panelTop + panelHeight);
  const lineLength = Math.hypot(lineEndX - lineStartX, lineEndY - lineStartY);
  const lineAngle = Math.atan2(lineEndY - lineStartY, lineEndX - lineStartX);

  locationPanel.style.left = `${panelLeft}px`;
  locationPanel.style.top = `${panelTop}px`;
  locationLeader.hidden = false;
  locationLeader.style.left = `${lineStartX}px`;
  locationLeader.style.top = `${lineStartY}px`;
  locationLeader.style.width = `${lineLength}px`;
  locationLeader.style.transform = `rotate(${lineAngle}rad)`;
}

function distanceToRectangle(x, y, left, top, width, height) {
  const nearestX = clamp(x, left, left + width);
  const nearestY = clamp(y, top, top + height);
  return Math.hypot(x - nearestX, y - nearestY);
}

function chooseLocationPanelPosition({
  earthCircle,
  markerClearance,
  markerPosition,
  panelHeight,
  panelWidth,
  preferredAngle,
}) {
  const panelHalfWidth = panelWidth * 0.5;
  const panelHalfHeight = panelHeight * 0.5;
  const earthInset = 18;
  const halfDiagonal = Math.hypot(panelHalfWidth, panelHalfHeight);
  const safeCenterRadius = Math.max(0, earthCircle.radius - halfDiagonal - earthInset);
  const markerGap = markerClearance + 8;
  const primarySide = markerPosition.x >= earthCircle.x ? "left" : "right";
  const secondarySide = primarySide === "left" ? "right" : "left";
  const primaryVertical = markerPosition.y >= earthCircle.y ? "above" : "below";
  const secondaryVertical = primaryVertical === "above" ? "below" : "above";
  const candidates = [];

  const addRect = (left, top, priority) => {
    candidates.push({ left, top, priority });
  };

  const sideLeft = markerPosition.x - panelWidth - markerGap;
  const sideRight = markerPosition.x + markerGap;
  const sideTop = markerPosition.y - panelHalfHeight;
  const aboveTop = markerPosition.y - panelHeight - markerGap;
  const belowTop = markerPosition.y + markerGap;
  const centerLeft = markerPosition.x - panelHalfWidth;
  const sidePositions = {
    left: sideLeft,
    right: sideRight,
    above: aboveTop,
    below: belowTop,
  };

  addRect(sidePositions[primarySide], sideTop, 0);
  addRect(sidePositions[primarySide], primaryVertical === "above" ? aboveTop : belowTop, 0.2);
  addRect(sidePositions[primarySide], primaryVertical === "above" ? belowTop : aboveTop, 0.4);
  addRect(sidePositions[secondarySide], sideTop, 1);
  addRect(sidePositions[secondarySide], primaryVertical === "above" ? aboveTop : belowTop, 1.2);
  addRect(sidePositions[secondarySide], primaryVertical === "above" ? belowTop : aboveTop, 1.4);
  addRect(centerLeft, sidePositions[primaryVertical], 2);
  addRect(centerLeft, sidePositions[secondaryVertical], 2.4);

  const sweepSteps = 32;
  [safeCenterRadius, safeCenterRadius * 0.78, safeCenterRadius * 0.56, safeCenterRadius * 0.34].forEach((radius, ringIndex) => {
    for (let index = 0; index < sweepSteps; index++) {
      const angle = preferredAngle + (Math.PI * 2 * index) / sweepSteps;
      const centerX = earthCircle.x + Math.cos(angle) * radius;
      const centerY = earthCircle.y + Math.sin(angle) * radius;
      addRect(centerX - panelHalfWidth, centerY - panelHalfHeight, 4 + ringIndex);
    }
  });

  const scored = candidates.map((candidate) => {
    const clearance = distanceToRectangle(markerPosition.x, markerPosition.y, candidate.left, candidate.top, panelWidth, panelHeight);
    const centerX = candidate.left + panelHalfWidth;
    const centerY = candidate.top + panelHalfHeight;
    const centerDistance = Math.hypot(centerX - markerPosition.x, centerY - markerPosition.y);
    const earthOverflow = getRectEarthOverflow(candidate.left, candidate.top, panelWidth, panelHeight, earthCircle, earthInset);
    const markerOverlap = Math.max(0, markerClearance - clearance);
    return {
      left: candidate.left,
      top: candidate.top,
      clearance,
      earthOverflow,
      markerOverlap,
      score:
        candidate.priority * 1000
        + markerOverlap * 500
        + earthOverflow * 300
        + centerDistance * 0.4,
    };
  });

  const validCandidates = scored
    .filter((candidate) => candidate.earthOverflow === 0 && candidate.markerOverlap === 0)
    .sort((a, b) => a.score - b.score);
  if (validCandidates[0]) return validCandidates[0];

  return scored.sort((a, b) => {
    if (a.markerOverlap !== b.markerOverlap) return a.markerOverlap - b.markerOverlap;
    if (a.earthOverflow !== b.earthOverflow) return a.earthOverflow - b.earthOverflow;
    return a.score - b.score;
  })[0];
}

function getRectEarthOverflow(left, top, width, height, earthCircle, inset) {
  const allowedRadius = earthCircle.radius - inset;
  return Math.max(
    0,
    ...[
      [left, top],
      [left + width, top],
      [left, top + height],
      [left + width, top + height],
    ].map(([x, y]) => {
      return Math.hypot(x - earthCircle.x, y - earthCircle.y) - allowedRadius;
    }),
  );
}

function projectWorldPosition(worldPosition) {
  const bounds = canvas.getBoundingClientRect();
  const projected = worldPosition.project(camera);
  return {
    x: bounds.left + (projected.x * 0.5 + 0.5) * bounds.width,
    y: bounds.top + (-projected.y * 0.5 + 0.5) * bounds.height,
  };
}

function getEarthScreenCircle() {
  root.updateMatrixWorld();
  const center = projectWorldPosition(root.localToWorld(new THREE.Vector3()));
  const radius = Math.max(
    ...[
      new THREE.Vector3(1.55, 0, 0), new THREE.Vector3(-1.55, 0, 0),
      new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(0, -1.55, 0),
      new THREE.Vector3(0, 0, 1.55), new THREE.Vector3(0, 0, -1.55),
    ].map((point) => {
      const edge = projectWorldPosition(root.localToWorld(point));
      return Math.hypot(edge.x - center.x, edge.y - center.y);
    }),
  );
  return { ...center, radius };
}

function formatSignedNumber(value) {
  return String(Math.round(value)).replace("-", "−");
}

function formatTemperaturePair(celsius, decimals = 1) {
  const fahrenheit = celsius * 9 / 5 + 32;
  return `${celsius.toFixed(decimals)} °C · ${fahrenheit.toFixed(decimals)} °F`;
}

function formatWindSpeedPair(kilometersPerHour, decimals = 1) {
  const milesPerHour = kilometersPerHour * 0.621371;
  return `${kilometersPerHour.toFixed(decimals)} km/h · ${milesPerHour.toFixed(decimals)} mph`;
}

function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

function formatLocationLocalTime(date, city) {
  if (isValidTimeZone(city.timeZone)) {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: city.timeZone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  }

  // Keep direct globe selections useful while their civil time zone is being
  // resolved. Longitude supplies a deterministic nearest-hour UTC offset.
  const offsetHours = clamp(Math.round(city.lon / 15), -12, 14);
  const localDate = new Date(date.getTime() + offsetHours * 3_600_000);
  const localText = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(localDate);
  const sign = offsetHours < 0 ? "−" : "+";
  return `${localText} UTC${sign}${String(Math.abs(offsetHours)).padStart(2, "0")}:00`;
}

async function ensureLocationTimeZone(city) {
  if (isValidTimeZone(city.timeZone)) return;
  const key = `${city.lat.toFixed(4)},${city.lon.toFixed(4)}`;
  if (!locationTimeZoneRequests.has(key)) {
    const request = lookupLocationTimeZone(city.lat, city.lon).catch(() => null);
    locationTimeZoneRequests.set(key, request);
  }
  const timeZone = await locationTimeZoneRequests.get(key);
  if (!timeZone) return;
  city.timeZone = timeZone;
  if (selectedCity === city) updateLocationForecast(city, forecastFrames[activeFrame]);
}

async function lookupLocationTimeZone(lat, lon) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: lat.toFixed(5),
    longitude: lon.toFixed(5),
    current: "temperature_2m",
    timezone: "auto",
    forecast_days: "1",
  });
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) return null;
  const timeZone = (await response.json()).timezone;
  return isValidTimeZone(timeZone) ? timeZone : null;
}

function updateLocationForecast(city, frame) {
  locationLocalTime.textContent = frame ? formatLocationLocalTime(frame.validTime, city) : "Unavailable";
  const output = samplePipelineForecast(city.lon, city.lat, frame?.index);
  locationTemperature.textContent = output.temperature === null ? "Unavailable" : formatTemperaturePair(output.temperature);
  const windSpeed = output.windU === null || output.windV === null ? null : Math.hypot(output.windU, output.windV);
  locationWind.textContent = windSpeed === null ? "Unavailable" : formatWindSpeedPair(windSpeed * 3.6);
  locationPrecipitation.textContent = output.rain === null ? "Unavailable" : `${output.rain.toFixed(1)} mm`;
}

async function findCity(query) {
  const matches = await findCities(query, 1);
  return matches[0] ?? null;
}

async function findCities(query, count = 6) {
  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=${count}&language=en&format=json`,
    );
    if (!response.ok) return [];
    return ((await response.json()).results ?? []).map((result) => ({
      name: result.name,
      area: result.admin1 ?? result.admin2 ?? "",
      country: result.country ?? "Selected location",
      lat: result.latitude,
      lon: result.longitude,
      timeZone: isValidTimeZone(result.timezone) ? result.timezone : undefined,
    }));
  } catch {
    return [];
  }
}

async function updateCitySuggestions(query) {
  const requestId = ++citySuggestionRequest;
  const normalizedQuery = query.toLocaleLowerCase();
  const localMatches = cities
    .filter((city) => city.name.toLocaleLowerCase().includes(normalizedQuery))
    .slice(0, 6);
  const remoteMatches = query.length >= 2 ? await findCities(query, 6) : [];
  if (requestId !== citySuggestionRequest || cityInput.value.trim() !== query) return;
  if (selectedCity && normalizedQuery === selectedCity.name.toLocaleLowerCase()) {
    hideCityResults();
    return;
  }

  const seen = new Set();
  suggestedCities = [...localMatches, ...remoteMatches].filter((city) => {
    const key = `${city.name}|${city.country}|${city.lat.toFixed(3)}|${city.lon.toFixed(3)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 7);
  citySuggestionQuery = normalizedQuery;
  renderCitySuggestions();
}

function renderCitySuggestions() {
  cityResults.replaceChildren();
  suggestedCities.forEach((city, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.resultIndex = String(index);
    button.setAttribute("role", "option");
    const name = document.createElement("strong");
    name.textContent = city.name;
    const context = document.createElement("span");
    context.textContent = [city.area, city.country].filter(Boolean).join(", ");
    button.append(name, context);
    cityResults.append(button);
  });
  cityResults.hidden = suggestedCities.length === 0;
  cityInput.setAttribute("aria-expanded", String(suggestedCities.length > 0));
}

function hideCityResults() {
  cityResults.hidden = true;
  cityInput.setAttribute("aria-expanded", "false");
}

function lonLatToVector3(lon, lat, radius) {
  const lonRadians = THREE.MathUtils.degToRad(lon);
  const latRadians = THREE.MathUtils.degToRad(lat);
  return new THREE.Vector3(
    Math.cos(latRadians) * Math.cos(lonRadians) * radius,
    Math.sin(latRadians) * radius,
    -Math.cos(latRadians) * Math.sin(lonRadians) * radius,
  );
}

function makeLocationMarker() {
  const marker = new THREE.Group();
  const shadow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeMarkerShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.scale.set(0.042, 0.042, 1);
  marker.add(shadow);

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.006, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xf7fbff }),
  );
  marker.add(dot);

  const ring = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeMarkerTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.scale.set(0.04, 0.04, 1);
  marker.add(ring);
  return marker;
}

function makeMarkerTexture() {
  const ctx = createCanvas(128, 128);
  const gradient = ctx.createRadialGradient(64, 64, 5, 64, 64, 58);
  gradient.addColorStop(0, "rgba(139,255,214,0)");
  gradient.addColorStop(0.28, "rgba(139,255,214,0)");
  gradient.addColorStop(0.36, "rgba(139,255,214,0.98)");
  gradient.addColorStop(0.43, "rgba(139,255,214,0.46)");
  gradient.addColorStop(0.64, "rgba(139,255,214,0.16)");
  gradient.addColorStop(1, "rgba(139,255,214,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(ctx.canvas);
}

function makeMarkerShadowTexture() {
  const ctx = createCanvas(128, 128);
  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 56);
  gradient.addColorStop(0, "rgba(0,0,0,0.62)");
  gradient.addColorStop(0.42, "rgba(0,0,0,0.28)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(ctx.canvas);
}

function dampAngle(current, target, delta, speed) {
  const difference = THREE.MathUtils.euclideanModulo(target - current + Math.PI, Math.PI * 2) - Math.PI;
  return current + difference * (1 - Math.exp(-speed * delta));
}

function formatLatitude(value) {
  return `${Math.abs(value).toFixed(1)}° ${value >= 0 ? "N" : "S"}`;
}

function formatLongitude(value) {
  return `${Math.abs(value).toFixed(1)}° ${value >= 0 ? "E" : "W"}`;
}

function loadLocalTexture(url, onLoad, onError) {
  loadTexture(localTextureLoader, url, onLoad, onError);
}

function loadTexture(loader, url, onLoad, onError) {
  loader.load(
    url,
    (texture) => {
      texture.encoding = THREE.sRGBEncoding;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      onLoad(texture);
    },
    undefined,
    () => {
      console.warn(`Could not load texture: ${url}`);
      onError?.();
    },
  );
}

function makeSimplifiedEarthTexture() {
  const width = 2048;
  const height = 1024;
  const ctx = createCanvas(width, height);

  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, "#19467b");
  ocean.addColorStop(0.52, "#0c346b");
  ocean.addColorStop(1, "#071d3e");
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  drawGraticule(ctx, width, height);
  drawLand(ctx, width, height, landPolygons());
  drawCoastGlow(ctx, width, height, landPolygons());

  const image = ctx.canvas;
  const texture = new THREE.CanvasTexture(image);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 8;
  return texture;
}

function makeCityLightMaterial(cityLightTexture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      cityLights: { value: cityLightTexture },
      sunDirection: { value: new THREE.Vector3(0, 0, 1) },
      strength: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D cityLights;
      uniform vec3 sunDirection;
      uniform float strength;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        vec4 lights = texture2D(cityLights, vUv);
        float daylight = dot(normalize(vWorldNormal), normalize(sunDirection));
        float night = 1.0 - smoothstep(-0.12, 0.28, daylight);
        float luminance = dot(lights.rgb, vec3(0.2126, 0.7152, 0.0722));
        float signal = smoothstep(0.025, 0.18, luminance);
        gl_FragColor = vec4(lights.rgb * signal * night * strength, signal * night * strength);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function makeCloudMaterial({ opticalDepth, detail, stretch }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      currentCloud: { value: null },
      nextCloud: { value: null },
      gridSize: { value: new THREE.Vector2(1, 1) },
      frameBlend: { value: 0 },
      frameSeconds: { value: 0 },
      sunDirection: { value: new THREE.Vector3(0, 0, 1) },
      nightLight: { value: 0.07 },
      opticalDepth: { value: opticalDepth },
      detail: { value: detail },
      stretch: { value: stretch },
    },
    vertexShader: `
      varying vec2 globeUv;
      varying vec3 worldNormal;
      varying vec3 worldPosition;
      varying vec3 localSun;
      uniform vec3 sunDirection;
      void main() {
        globeUv = vec2(uv.x, 1.0 - uv.y);
        mat3 earthToWorld = mat3(modelMatrix);
        worldNormal = normalize(earthToWorld * normal);
        worldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        localSun = vec3(dot(normalize(earthToWorld[0]), sunDirection),
                        dot(normalize(earthToWorld[1]), sunDirection),
                        dot(normalize(earthToWorld[2]), sunDirection));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D currentCloud;
      uniform sampler2D nextCloud;
      uniform vec2 gridSize;
      uniform float frameBlend;
      uniform float frameSeconds;
      uniform vec3 sunDirection;
      uniform float nightLight;
      uniform float opticalDepth;
      uniform float detail;
      uniform float stretch;
      varying vec2 globeUv;
      varying vec3 worldNormal;
      varying vec3 worldPosition;
      varying vec3 localSun;

      const float PI = 3.14159265359;
      const float EARTH_RADIUS = 6371000.0;

      vec3 cloudAt(sampler2D clouds, vec2 point) {
        vec2 pixel = vec2(fract(point.x) * gridSize.x,
                         clamp(point.y, 0.0, 1.0) * (gridSize.y - 1.0));
        return texture2D(clouds, (pixel + 0.5) / (gridSize + vec2(1.0, 0.0))).rgb;
      }

      vec2 moveWithWind(vec2 wind, vec2 point, float seconds) {
        float latitude = (0.5 - point.y) * PI;
        float angularDistance = seconds / EARTH_RADIUS;
        // Fade east/west motion near the poles, where longitude is singular.
        float latitudeScale = cos(latitude);
        float zonalScale = smoothstep(0.0, 0.10, latitudeScale) / max(0.10, latitudeScale);
        return point + angularDistance * vec2(wind.x * zonalScale / (2.0 * PI), -wind.y / PI);
      }

      float hash(vec3 point) {
        point = fract(point * 0.1031);
        point += dot(point, point.yzx + 33.33);
        return fract((point.x + point.y) * point.z);
      }

      float noise(vec3 position) {
        vec3 cell = floor(position);
        vec3 f = fract(position);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(mix(hash(cell), hash(cell + vec3(1, 0, 0)), f.x),
              mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(cell + vec3(0, 0, 1)), hash(cell + vec3(1, 0, 1)), f.x),
              mix(hash(cell + vec3(0, 1, 1)), hash(cell + vec3(1, 1, 1)), f.x), f.y), f.z);
      }

      vec3 spherePosition(vec2 point) {
        float lon = 2.0 * PI * fract(point.x);
        float lat = PI * (0.5 - clamp(point.y, 0.0, 1.0));
        return vec3(-cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
      }

      float cloudDetail(vec3 point, vec3 stream) {
        float base = mix(noise(point), 0.5 * (noise(point + stream) + noise(point - stream)), stretch);
        return 0.57 * base + 0.28 * noise(point.zxy * 2.13 + 4.7)
          + 0.15 * noise(point.yzx * 4.41 - 3.0);
      }

      void main() {
        vec2 windA = cloudAt(currentCloud, globeUv).gb * 255.0 - 128.0;
        vec2 windB = cloudAt(nextCloud, globeUv).gb * 255.0 - 128.0;
        vec2 from = moveWithWind(windA, globeUv, -frameSeconds * frameBlend);
        vec2 to = moveWithWind(windB, globeUv, frameSeconds * (1.0 - frameBlend));
        float cover = mix(cloudAt(currentCloud, from).r, cloudAt(nextCloud, to).r, frameBlend);
        // Let wisps trail toward the downwind edge of each band within a
        // fraction of a forecast cell. Keep the main cloud mass in place.
        vec2 trailA = moveWithWind(windA, from, -1800.0 * stretch);
        vec2 trailB = moveWithWind(windB, to, -1800.0 * stretch);
        float trailingCover = mix(cloudAt(currentCloud, trailA).r, cloudAt(nextCloud, trailB).r, frameBlend);
        float fringe = max(0.0, trailingCover - cover);
        if (cover + fringe * 0.24 < 0.006) discard;

        // Use a shared position in the moving field so the detail travels
        // with a cloud band. Stretch the upper clouds along their wind.
        vec3 cloudNormal = normalize(mix(spherePosition(from), spherePosition(to), frameBlend));
        float lon = globeUv.x * (2.0 * PI);
        vec3 east = vec3(sin(lon), 0.0, cos(lon));
        vec3 north = normalize(cross(cloudNormal, east));
        vec2 wind = mix(windA, windB, frameBlend);
        vec3 flow = wind.x * east + wind.y * north;
        vec3 stream = 1.28 * flow / max(length(flow), 5.0);
        vec3 point = cloudNormal * detail;
        vec3 warp = vec3(noise(point * 0.31 + 10.0), noise(point * 0.31 + 27.0),
                         noise(point * 0.31 + 43.0));
        point += (warp - 0.5) * 2.8;
        float textureDetail = cloudDetail(point, stream);
        float filament = smoothstep(0.47, 0.67, textureDetail);

        // The coverage guides the cloud's extent. Fine detail breaks up
        // cell edges and light attenuates through denser cloud.
        float body = smoothstep(0.05, 0.91, pow(cover, 0.84) + (textureDetail - 0.55) * 0.79);
        float density = clamp(body + (0.22 * fringe + 0.13 * min(cover * 3.0, 1.0))
          * filament * (1.0 - body), 0.0, 1.0);
        vec3 normal = normalize(worldNormal);
        vec3 view = normalize(cameraPosition - worldPosition);
        float sunAngle = dot(normal, sunDirection);
        float daylight = smoothstep(-0.09, 0.23, sunAngle);
        float viewAngle = max(0.0, dot(normal, view));
        float pathLength = mix(1.6, 1.0, sqrt(viewAngle));
        float alpha = 1.0 - exp(-opticalDepth * density * pathLength);
        vec3 sideLight = localSun - cloudNormal * dot(cloudNormal, localSun);
        float illuminatedEdge = noise(point) - noise(point + 0.69 * sideLight);
        float relief = clamp(0.76 + 0.88 * illuminatedEdge + 0.16 * textureDetail, 0.45, 1.0);
        float silver = pow(max(dot(view, -sunDirection), 0.0), 6.0) * (1.0 - density);
        vec3 shadow = vec3(0.55, 0.63, 0.75);
        vec3 light = mix(shadow, vec3(1.0, 0.99, 0.97), clamp(relief + 0.3 * silver, 0.0, 1.0));
        vec3 dark = vec3(0.25, 0.31, 0.43);
        gl_FragColor = vec4(mix(dark, light, daylight), alpha * mix(nightLight, 1.0, daylight));
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

function makeDarkEarthMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: {
      baseMap: { value: map },
    },
    toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      void main() {
        vUv = uv;
        vViewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D baseMap;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      void main() {
        vec3 normal = normalize(vViewNormal);
        float light = max(0.0, dot(normal, normalize(vec3(-0.42, 0.52, 0.75))));
        float blue = pow(light, 3.0);
        float violet = pow(max(0.0, dot(normal, normalize(vec3(0.55, -0.8, 0.45)))), 5.0);
        float rim = pow(1.0 - clamp(normal.z, 0.0, 1.0), 4.0);
        vec3 color = texture2D(baseMap, vUv).rgb;
        color += blue * vec3(0.003, 0.008, 0.020);
        color += violet * vec3(0.010, 0.004, 0.020);
        color += rim * vec3(0.006, 0.012, 0.022);
        gl_FragColor = vec4(color, 1.0);
        #include <encodings_fragment>
      }
    `,
  });
}

function makeCityLightTexture() {
  const width = 2048;
  const height = 1024;
  const ctx = createCanvas(width, height);
  const locations = [
    [-74.006, 40.713, 1.0], [-118.244, 34.052, 0.9], [-87.630, 41.878, 0.84],
    [-122.419, 37.775, 0.8], [-80.192, 25.762, 0.72], [-99.133, 19.433, 0.75],
    [-46.633, -23.551, 0.82], [-0.128, 51.507, 0.94], [2.352, 48.857, 0.88],
    [13.405, 52.52, 0.8], [12.496, 41.903, 0.72], [-3.704, 40.417, 0.67],
    [4.904, 52.367, 0.66], [31.236, 30.044, 0.8], [28.979, 41.008, 0.77],
    [55.271, 25.205, 0.75], [72.878, 19.076, 0.94], [77.103, 28.704, 0.88],
    [88.363, 22.572, 0.78], [103.820, 1.352, 0.76], [100.502, 13.756, 0.72],
    [106.846, -6.209, 0.86], [114.169, 22.319, 0.82], [121.474, 31.23, 0.96],
    [116.407, 39.904, 0.94], [126.978, 37.566, 0.82], [139.65, 35.676, 1.0],
    [151.209, -33.869, 0.82], [144.963, -37.814, 0.76], [174.764, -36.851, 0.68],
    [18.424, -33.925, 0.65], [36.822, -1.292, 0.62], [3.379, 6.524, 0.7],
    [-43.173, -22.907, 0.7], [-58.381, -34.603, 0.72], [-70.669, -33.449, 0.62],
    [-79.519, 43.653, 0.67], [-123.121, 49.282, 0.64], [-157.858, 21.307, 0.58],
  ];

  ctx.globalCompositeOperation = "lighter";
  locations.forEach(([lon, lat, intensity], locationIndex) => {
    const count = Math.round(8 + intensity * 26);
    for (let pointIndex = 0; pointIndex < count; pointIndex++) {
      const seed = Math.sin((locationIndex + 1) * 127.1 + (pointIndex + 1) * 311.7) * 43_758.5453;
      const angle = (seed - Math.floor(seed)) * Math.PI * 2;
      const spread = Math.pow(Math.sin(seed * 2.3) * 0.5 + 0.5, 1.9) * (0.45 + intensity * 1.9);
      const pointLon = lon + Math.cos(angle) * spread;
      const pointLat = lat + Math.sin(angle) * spread * 0.54;
      const [x, y] = projectLonLat(pointLon, pointLat, width, height);
      const radius = 1 + (pointIndex % 3) * 0.55;
      const alpha = 0.2 + intensity * (0.18 + (pointIndex % 5) * 0.08);
      ctx.fillStyle = `rgba(255, ${185 + (pointIndex % 4) * 12}, 94, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 8;
  return texture;
}

function drawGraticule(ctx, width, height) {
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) {
    ctx.beginPath();
    const x = ((lon + 180) / 360) * width;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.beginPath();
    const y = ((90 - lat) / 180) * height;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawLand(ctx, width, height, polygons) {
  for (const polygon of polygons) {
    ctx.beginPath();
    polygon.forEach(([lon, lat], index) => {
      const [x, y] = projectLonLat(lon, lat, width, height);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();

  const bounds = polygon.reduce(
      (acc, [, lat]) => [Math.min(acc[0], lat), Math.max(acc[1], lat)],
      [90, -90],
    );
    const isIce = bounds[0] < -62 || bounds[0] > 55;
    const fill = ctx.createLinearGradient(0, 0, width, height);
    if (isIce) {
      fill.addColorStop(0, "#f3f7f2");
      fill.addColorStop(1, "#cfdfe6");
    } else {
      fill.addColorStop(0, "#8da66a");
      fill.addColorStop(0.46, "#53784a");
      fill.addColorStop(1, "#b99561");
    }
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "rgba(226,242,222,0.28)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawCoastGlow(ctx, width, height, polygons) {
  ctx.save();
  ctx.strokeStyle = "rgba(155,218,205,0.18)";
  ctx.lineWidth = 6;
  for (const polygon of polygons) {
    ctx.beginPath();
    polygon.forEach(([lon, lat], index) => {
      const [x, y] = projectLonLat(lon, lat, width, height);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function projectLonLat(lon, lat, width, height) {
  return [((lon + 180) / 360) * width, ((90 - lat) / 180) * height];
}

function landPolygons() {
  return [
    [
      [-168, 71], [-156, 58], [-141, 60], [-134, 54], [-127, 50], [-124, 43], [-117, 33],
      [-111, 28], [-105, 23], [-97, 19], [-90, 21], [-83, 25], [-80, 31], [-75, 39],
      [-66, 45], [-60, 52], [-53, 58], [-57, 64], [-70, 68], [-88, 73], [-112, 74],
      [-132, 71], [-150, 72],
    ],
    [
      [-101, 21], [-94, 18], [-89, 17], [-84, 13], [-81, 9], [-77, 8], [-76, 6],
      [-81, 7], [-86, 10], [-91, 14], [-99, 16],
    ],
    [
      [-82, 12], [-74, 11], [-66, 7], [-58, -1], [-50, -7], [-43, -16], [-39, -23],
      [-45, -33], [-53, -46], [-64, -55], [-72, -50], [-75, -39], [-79, -25],
      [-81, -12], [-78, -2],
    ],
    [
      [-73, 60], [-58, 59], [-43, 64], [-25, 73], [-32, 81], [-52, 83], [-68, 78],
      [-75, 69],
    ],
    [
      [-11, 36], [-8, 50], [-24, 64], [-9, 70], [18, 71], [39, 65], [62, 66],
      [91, 76], [125, 72], [160, 61], [178, 55], [168, 46], [145, 42], [128, 35],
      [121, 25], [108, 20], [103, 9], [96, 14], [88, 22], [80, 8], [72, 20],
      [64, 26], [53, 24], [45, 13], [37, 30], [27, 36], [12, 37], [4, 43],
    ],
    [
      [30, 31], [38, 28], [50, 17], [55, 13], [49, 23], [42, 31],
    ],
    [
      [68, 24], [78, 24], [88, 20], [80, 8], [73, 8], [68, 18],
    ],
    [
      [96, 20], [106, 18], [109, 10], [104, 1], [99, 7],
    ],
    [
      [-17, 36], [0, 37], [16, 34], [31, 30], [40, 15], [51, 10], [44, -12],
      [35, -24], [29, -31], [19, -35], [8, -34], [-6, -26], [-13, -12], [-17, 5],
    ],
    [
      [43, -12], [50, -16], [50, -25], [45, -26], [43, -19],
    ],
    [
      [113, -11], [131, -11], [146, -18], [154, -29], [145, -39], [129, -35],
      [115, -31], [112, -21],
    ],
    [
      [166, -34], [178, -38], [174, -46], [166, -45],
    ],
    [
      [-8, 58], [2, 59], [1, 51], [-6, 50],
    ],
    [
      [130, 34], [143, 42], [146, 36], [139, 31],
    ],
    [
      [-180, -66], [-150, -70], [-120, -72], [-90, -68], [-60, -71], [-30, -69],
      [0, -72], [30, -69], [60, -71], [90, -68], [120, -72], [150, -69], [180, -66],
      [180, -90], [-180, -90],
    ],
  ];
}

function makeWindStreamlines(count, trailSegmentCount = 6) {
  const seeds = [];
  const pointsPerTrail = trailSegmentCount + 1;
  const positions = new Float32Array(count * trailSegmentCount * 2 * 3);
  const colors = new Float32Array(count * trailSegmentCount * 2 * 3);
  const trailLons = new Float32Array(count * pointsPerTrail);
  const trailLats = new Float32Array(count * pointsPerTrail);
  for (let index = 0; index < count; index++) {
    const seed = {
      lon: 0,
      lat: 0,
      radius: 1.563 + (index % 5) * 0.0005,
      age: 0,
      maxAge: 9 + ((index * 17) % 13) * 0.7,
      generation: 0,
    };
    resetWindParticle(seed, index, count, trailLons, trailLats, pointsPerTrail);
    seed.age = ((index * 0.071) % seed.maxAge);
    seeds.push(seed);
  }

  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  const colorAttribute = new THREE.BufferAttribute(colors, 3);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  colorAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("color", colorAttribute);
  const lines = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lines.renderOrder = 30;
  lines.visible = false;
  return {
    lines,
    seeds,
    positions,
    colors,
    trailLons,
    trailLats,
    trailSegmentCount,
    pointsPerTrail,
    trailSampleElapsed: 0,
    advectionElapsed: 0,
  };
}

function advectWindStreamlines(delta) {
  if (!windStreamlines.lines.visible) return;
  windStreamlines.advectionElapsed += Math.min(delta, 0.05);
  if (windStreamlines.advectionElapsed < 1 / 30) return;
  const elapsed = Math.min(windStreamlines.advectionElapsed, 0.05);
  windStreamlines.advectionElapsed = 0;
  windStreamlines.trailSampleElapsed += elapsed;
  const retraceTrails = windStreamlines.trailSampleElapsed >= 0.12;
  if (retraceTrails) windStreamlines.trailSampleElapsed %= 0.12;

  for (let index = 0; index < windStreamlines.seeds.length; index++) {
    const seed = windStreamlines.seeds[index];
    seed.age += elapsed;
    if (seed.age >= seed.maxAge) {
      seed.generation += 1;
      resetWindParticle(
        seed,
        index,
        windStreamlines.seeds.length,
        windStreamlines.trailLons,
        windStreamlines.trailLats,
        windStreamlines.pointsPerTrail,
      );
    }
    const wind = samplePipelineForecast(seed.lon, seed.lat, activeFrame);
    if (wind.windU === null || wind.windV === null) continue;

    // u/v are eastward/northward components. Correct longitude movement for
    // latitude so a trail's direction remains faithful on the sphere. The
    // display curve deliberately separates the common 2-11 m/s range so calm
    // and strong winds remain visibly distinct at globe scale.
    const speed = Math.hypot(wind.windU, wind.windV);
    const direction = Math.max(0.001, speed);
    const visualSpeed = windParticleDegreesPerSecond(speed);
    const longitudeScale = Math.max(0.28, Math.cos(degToRad(seed.lat)));
    seed.lon = wrapLon(seed.lon + (wind.windU / direction / longitudeScale) * elapsed * visualSpeed);
    seed.lat = clamp(seed.lat + (wind.windV / direction) * elapsed * visualSpeed, -79, 79);
    if (retraceTrails || seed.age === 0) {
      traceWindTrail(
        index,
        seed,
        activeFrame,
        windStreamlines.trailLons,
        windStreamlines.trailLats,
        windStreamlines.pointsPerTrail,
      );
    } else {
      const trailOffset = index * windStreamlines.pointsPerTrail;
      windStreamlines.trailLons[trailOffset] = seed.lon;
      windStreamlines.trailLats[trailOffset] = seed.lat;
    }
    writeWindTrail(
      index,
      seed,
      wind,
      windStreamlines.positions,
      windStreamlines.colors,
      windStreamlines.trailLons,
      windStreamlines.trailLats,
      windStreamlines.trailSegmentCount,
      windStreamlines.pointsPerTrail,
    );
  }
  windStreamlines.lines.geometry.attributes.position.needsUpdate = true;
  windStreamlines.lines.geometry.attributes.color.needsUpdate = true;
}

function resetWindParticle(seed, index, count, trailLons, trailLats, pointsPerTrail) {
  const sequence = index + seed.generation * count;
  const latitudeNoise = Math.sin((sequence + 1) * 12.9898) * 43758.5453;
  const longitudeNoise = Math.sin((sequence + 1) * 78.233) * 43758.5453;
  const latitudeUnit = latitudeNoise - Math.floor(latitudeNoise);
  const longitudeUnit = longitudeNoise - Math.floor(longitudeNoise);
  const latitudeLimit = Math.sin(degToRad(78));
  seed.lon = longitudeUnit * 360 - 180;
  seed.lat = THREE.MathUtils.radToDeg(Math.asin((latitudeUnit * 2 - 1) * latitudeLimit));
  seed.age = 0;
  seed.maxAge = 9 + ((sequence * 17) % 13) * 0.7;
  const trailOffset = index * pointsPerTrail;
  for (let point = 0; point < pointsPerTrail; point++) {
    trailLons[trailOffset + point] = seed.lon;
    trailLats[trailOffset + point] = seed.lat;
  }
}

function resetWindTrailsForCurrentSource(frameIndex) {
  windStreamlines.trailSampleElapsed = 0;
  for (let index = 0; index < windStreamlines.seeds.length; index++) {
    const seed = windStreamlines.seeds[index];
    seed.generation += 1;
    resetWindParticle(
      seed,
      index,
      windStreamlines.seeds.length,
      windStreamlines.trailLons,
      windStreamlines.trailLats,
      windStreamlines.pointsPerTrail,
    );
    seed.age = ((index * 0.071) % seed.maxAge);
  }
  if (windStreamlines.lines.visible) refreshWindTrailsForFrame(frameIndex);
}

function refreshWindTrailsForFrame(frameIndex) {
  for (let index = 0; index < windStreamlines.seeds.length; index++) {
    const seed = windStreamlines.seeds[index];
    traceWindTrail(
      index,
      seed,
      frameIndex,
      windStreamlines.trailLons,
      windStreamlines.trailLats,
      windStreamlines.pointsPerTrail,
    );
    const wind = samplePipelineForecast(seed.lon, seed.lat, frameIndex);
    writeWindTrail(
      index,
      seed,
      wind,
      windStreamlines.positions,
      windStreamlines.colors,
      windStreamlines.trailLons,
      windStreamlines.trailLats,
      windStreamlines.trailSegmentCount,
      windStreamlines.pointsPerTrail,
    );
  }
  windStreamlines.lines.geometry.attributes.position.needsUpdate = true;
  windStreamlines.lines.geometry.attributes.color.needsUpdate = true;
}

function windParticleDegreesPerSecond(speed) {
  return clamp(0.025 * speed ** 1.8, 0.06, 4.2);
}

function traceWindTrail(index, seed, frameIndex, trailLons, trailLats, pointsPerTrail) {
  const trailOffset = index * pointsPerTrail;
  let lon = seed.lon;
  let lat = seed.lat;
  trailLons[trailOffset] = lon;
  trailLats[trailOffset] = lat;
  for (let point = 1; point < pointsPerTrail; point++) {
    const wind = samplePipelineForecast(lon, lat, frameIndex);
    if (wind.windU === null || wind.windV === null) {
      trailLons[trailOffset + point] = lon;
      trailLats[trailOffset + point] = lat;
      continue;
    }
    const speed = Math.hypot(wind.windU, wind.windV);
    const direction = Math.max(1, speed);
    const pointSpacing = clamp(0.14 + windParticleDegreesPerSecond(speed) * 0.17, 0.16, 0.9);
    const longitudeScale = Math.max(0.28, Math.cos(degToRad(lat)));
    lon = wrapLon(lon - (wind.windU / direction / longitudeScale) * pointSpacing);
    lat = clamp(lat - (wind.windV / direction) * pointSpacing, -79, 79);
    trailLons[trailOffset + point] = lon;
    trailLats[trailOffset + point] = lat;
  }
}

function writeWindTrail(
  index,
  seed,
  wind,
  positions,
  colors,
  trailLons,
  trailLats,
  trailSegmentCount,
  pointsPerTrail,
) {
  if (wind.windU === null || wind.windV === null) return;
  const speed = Math.hypot(wind.windU, wind.windV);
  const color = windColor(speed);
  const speedVisibility = 0.38 + 0.62 * clamp(speed / 16, 0, 1);
  const trailOffset = index * pointsPerTrail;
  const vertexOffset = index * trailSegmentCount * 6;

  for (let segment = 0; segment < trailSegmentCount; segment++) {
    const newerPoint = trailOffset + segment;
    const olderPoint = newerPoint + 1;
    const older = lonLatToVector3(trailLons[olderPoint], trailLats[olderPoint], seed.radius);
    const newer = lonLatToVector3(trailLons[newerPoint], trailLats[newerPoint], seed.radius);
    const offset = vertexOffset + segment * 6;
    older.toArray(positions, offset);
    newer.toArray(positions, offset + 3);

    const olderStrength = speedVisibility * (0.08 + 0.72 * (1 - (segment + 1) / trailSegmentCount) ** 1.4);
    const newerStrength = speedVisibility * (0.08 + 0.72 * (1 - segment / trailSegmentCount) ** 1.4);
    colors[offset] = color[0] * olderStrength;
    colors[offset + 1] = color[1] * olderStrength;
    colors[offset + 2] = color[2] * olderStrength;
    colors[offset + 3] = color[0] * newerStrength;
    colors[offset + 4] = color[1] * newerStrength;
    colors[offset + 5] = color[2] * newerStrength;
  }
}

function windColor(speed) {
  return interpolateStops(
    [[142, 205, 255], [188, 235, 255], [229, 252, 255], [255, 248, 218]],
    clamp(speed / 42, 0, 1),
  ).map((channel) => channel / 255);
}

function temperatureColor(value) {
  const stops = [
    [91, 26, 152], [49, 92, 255], [18, 199, 255], [62, 229, 155],
    [246, 235, 91], [255, 155, 47], [241, 59, 43], [169, 11, 78],
  ];
  return interpolateStops(stops, clamp((value + 30) / 72, 0, 1));
}

function pipelineRainColor(sixHourMillimeters) {
  if (sixHourMillimeters < 1) return [9, 72, 178];
  if (sixHourMillimeters < 5) return [0, 132, 80];
  if (sixHourMillimeters < 15) return [62, 176, 41];
  if (sixHourMillimeters < 30) return [235, 190, 10];
  return [148, 20, 165];
}

function rainAlpha(value) {
  if (value < 0.018) return 0;
  const visibleRain = clamp((value - 0.018) / 0.982, 0, 1);
  return Math.round(26 + Math.pow(visibleRain, 0.62) * 212);
}

function interpolateStops(stops, value) {
  const scaled = value * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  const amount = scaled - index;
  return stops[index].map((channel, channelIndex) => Math.round(channel + (stops[index + 1][channelIndex] - channel) * amount));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function degToRad(value) {
  return value * Math.PI / 180;
}

function makeStars() {
  const geometry = new THREE.BufferGeometry();
  const positions = [];

  for (let i = 0; i < 1200; i++) {
    const radius = 20 + Math.random() * 35;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta),
      radius * Math.cos(phi),
    );
  }

  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.035, transparent: true, opacity: 0.82 }),
  );
}

function createCanvas(width, height) {
  const canvasElement = document.createElement("canvas");
  canvasElement.width = width;
  canvasElement.height = height;
  return canvasElement.getContext("2d", { willReadFrequently: true });
}

function wrapLon(value) {
  return ((value + 540) % 360) - 180;
}
