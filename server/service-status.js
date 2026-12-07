const { getCdsCoverage } = require("./snapshot-service.js");
const { stormArchiveUrl } = require("./storm-service.js");

const CHECK_INTERVAL_MS = 15 * 60_000;
const CHECK_TIMEOUT_MS = 8_000;
const TEST_LOCATION = "latitude=35.7796&longitude=-78.6382";

async function probe(check) {
  try {
    return Boolean(await check());
  } catch {
    return false;
  }
}

function availability(reachable) {
  return { state: reachable ? "reachable" : "unreachable" };
}

function openMeteoStatus(citySearch, timeZone) {
  if (citySearch && timeZone) return availability(true);
  if (!citySearch && !timeZone) {
    return { ...availability(false), detail: "City search and time-zone lookup are unavailable." };
  }
  return {
    state: "degraded",
    detail: citySearch ? "Time-zone lookup is unavailable." : "City search is unavailable.",
  };
}

class ServiceStatus {
  constructor({ checkCdsToken, getStormArchiveUpdatedAt, fetchEndpoint = fetch }) {
    this.checkCdsToken = checkCdsToken;
    this.getStormArchiveUpdatedAt = getStormArchiveUpdatedAt;
    this.fetchEndpoint = fetchEndpoint;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.refresh(), CHECK_INTERVAL_MS).unref();
    this.refresh();
  }

  stop() {
    clearInterval(this.timer);
    this.controller?.abort();
    this.timer = null;
    this.controller = null;
    this.pending = null;
    this.result = null;
  }

  status() {
    return {
      checkedAt: this.result?.checkedAt ?? null,
      intervalMinutes: CHECK_INTERVAL_MS / 60_000,
      checking: Boolean(this.pending),
      checks: this.result?.checks ?? {},
      stormArchiveUpdatedAt: this.getStormArchiveUpdatedAt(),
    };
  }

  refresh() {
    if (this.pending) return this.pending;
    const controller = new AbortController();
    this.controller = controller;
    this.pending = this.runChecks(controller.signal).then((checks) => {
      if (!controller.signal.aborted) this.result = { checkedAt: new Date().toISOString(), checks };
    }).finally(() => {
      if (this.controller !== controller) return;
      this.controller = null;
      this.pending = null;
    });
    return this.pending;
  }

  async runChecks(signal) {
    const request = (url, options = {}) => this.fetchEndpoint(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(CHECK_TIMEOUT_MS)]),
      ...options,
    });
    const checkJson = async (url, validate, options) => {
      const response = await request(url, options);
      if (!response.ok) {
        await response.body?.cancel();
        return false;
      }
      return validate(await response.json());
    };
    const [stormFeed, citySearch, timeZone, placeLookup, cdsAvailability, cdsToken] = await Promise.all([
      probe(async () => (await request(stormArchiveUrl("ACTIVE"), { method: "HEAD" })).ok),
      probe(() => checkJson("https://geocoding-api.open-meteo.com/v1/search?name=Raleigh&count=1&language=en&format=json",
        (body) => Boolean(body.results?.length))),
      probe(() => checkJson(`https://api.open-meteo.com/v1/forecast?${TEST_LOCATION}&current=temperature_2m&timezone=auto&forecast_days=1`,
        (body) => typeof body.timezone === "string" && body.timezone.length > 0)),
      probe(() => checkJson("https://nominatim.openstreetmap.org/status?format=json", (body) => body.status === 0, {
        headers: { "User-Agent": "DigitalTwinEarth/2.0 (service availability check)" },
      })),
      probe(() => getCdsCoverage({ refresh: true, fetchCatalogue: this.fetchEndpoint })),
      Promise.resolve().then(() => this.checkCdsToken(signal)).catch(() => ({ state: "unverified" })),
    ]);
    return {
      stormTracking: availability(stormFeed),
      cityAndTimeZone: openMeteoStatus(citySearch, timeZone),
      globePlace: availability(placeLookup),
      cdsAvailability: availability(cdsAvailability),
      cdsToken,
    };
  }
}

module.exports = { ServiceStatus };
