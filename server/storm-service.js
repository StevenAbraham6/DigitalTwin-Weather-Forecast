const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { createInterface } = require("node:readline");
const { Readable } = require("node:stream");
const { DAY_MS, isDate } = require("../admin/snapshot-dates.js");
const places = require("./data/storm-places.json");

const source = "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/";
const historyStart = "1940-01-01";
const retryMs = 15 * 60_000;
const historyInterval = 30 * DAY_MS;
const columns = ["SID", "BASIN", "SUBBASIN", "NAME", "ISO_TIME", "NATURE", "LAT", "LON", "WMO_WIND",
  "TRACK_TYPE", "USA_RECORD", "USA_STATUS", "USA_WIND"];
const basinNames = {
  NA: "North Atlantic", SA: "South Atlantic", EP: "Eastern North Pacific", WP: "Western North Pacific",
  NI: "North Indian Ocean", SI: "South Indian Ocean", SP: "South Pacific",
};
const subbasinNames = {
  CS: "Caribbean Sea", GM: "Gulf of Mexico", CP: "Central North Pacific", BB: "Bay of Bengal", AS: "Arabian Sea",
};
const tropicalStatuses = new Set(["TD", "TS", "HU", "HR", "TY", "ST", "TC"]);
const trackRanks = new Map([["main", 3], ["US-PROVISIONAL", 2], ["PROVISIONAL", 1]]);
const directions = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const radians = Math.PI / 180;

function nearbyPlace(lat, lon) {
  let nearest;
  let bestDistance = 200;
  for (const [name, region, placeLat, placeLon] of places) {
    if (Math.abs(lat - placeLat) > 2) continue;
    const north = (lat - placeLat) * 111.2;
    const lonDelta = ((lon - placeLon + 540) % 360) - 180;
    const east = lonDelta * 111.2 * Math.cos((lat + placeLat) / 2 * radians);
    const distance = Math.hypot(north, east);
    if (distance >= bestDistance) continue;
    bestDistance = distance;
    const direction = directions[(Math.round(Math.atan2(east, north) / (Math.PI / 4)) + 8) % 8];
    const place = name === region ? name : `${name}, ${region}`;
    nearest = distance < 25 ? `Near ${place}` : `${direction[0].toUpperCase()}${direction.slice(1)} of ${place}`;
  }
  return nearest;
}

function stormLocation(point) {
  const basin = subbasinNames[point.subbasin] || basinNames[point.basin] || "Location unavailable";
  if (point.lat == null || point.lon == null) return basin;
  const place = nearbyPlace(point.lat, point.lon);
  if (place) return place;
  return `${basin} · ${Math.abs(point.lat).toFixed(1)}°${point.lat < 0 ? "S" : "N"}, ${Math.abs(point.lon).toFixed(1)}°${point.lon < 0 ? "W" : "E"}`;
}

function number(field) {
  const value = field?.trim();
  return value && Number.isFinite(Number(value)) ? Number(value) : null;
}

function trackFor(tracks, id, rank) {
  const previous = tracks.get(id);
  if (previous?.rank > rank) return null;
  if (previous?.rank === rank) return previous;
  const track = { rank, start: "", end: "", name: "", peak: null, landfall: null };
  tracks.set(id, track);
  return track;
}

async function readTracks(stream, { active = false } = {}) {
  const tracks = new Map();
  let firstDate = "";
  let lastDate = "";
  let indexes;
  let fieldCount;
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!indexes) {
      const header = line.replace(/^\uFEFF/, "").split(",");
      indexes = Object.fromEntries(columns.map((key) => [key, header.indexOf(key)]));
      if (Object.values(indexes).includes(-1)) throw new Error("IBTrACS CSV is missing required columns.");
      fieldCount = Math.max(...Object.values(indexes)) + 1;
      continue;
    }
    const fields = line.includes('"')
      ? line.replace(/"(?:[^"]|"")*"/g, (field) => field.slice(1, -1).replaceAll('""', '"').replaceAll(",", "\0"))
        .split(",", fieldCount).map((field) => field.replaceAll("\0", ","))
      : line.split(",", fieldCount);
    const id = fields[indexes.SID];
    const time = fields[indexes.ISO_TIME];
    if (!/^\d{7}[NS]\d{5}$/.test(id) || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(time)) continue;
    const date = time.slice(0, 10);
    if (date < historyStart) continue;
    if (!firstDate || date < firstDate) firstDate = date;
    if (date > lastDate) lastDate = date;
    if (active) {
      tracks.set(id, true);
      continue;
    }
    const rank = trackRanks.get(fields[indexes.TRACK_TYPE]);
    if (!rank) continue;
    const track = trackFor(tracks, id, rank);
    if (!track) continue;
    if (!track.start || time < track.start) track.start = time;
    if (time > track.end) track.end = time;
    const name = fields[indexes.NAME]?.trim();
    if (name && !/^(NOT[_ ]NAMED|UNNAMED|UNKNOWN|UN-NAMED|INVEST|\d+)$/i.test(name)) track.name = name;

    const nature = fields[indexes.NATURE]?.trim();
    const status = fields[indexes.USA_STATUS]?.trim();
    if (status ? !tropicalStatuses.has(status) : !["TS", "NR"].includes(nature)) continue;
    const wind = number(fields[indexes.USA_WIND]) ?? number(fields[indexes.WMO_WIND]);
    if (wind == null || wind < 64 || wind > 300) continue;
    const basin = fields[indexes.BASIN];
    if (!Object.hasOwn(basinNames, basin)) continue;
    const landfall = fields[indexes.USA_RECORD]?.trim() === "L";
    const point = {
      time, date, wind, basin, subbasin: fields[indexes.SUBBASIN],
      lat: number(fields[indexes.LAT]), lon: number(fields[indexes.LON]),
    };
    for (const key of landfall ? ["peak", "landfall"] : ["peak"]) {
      const previous = track[key];
      if (!previous || wind > previous.wind || (wind === previous.wind && time < previous.time)) track[key] = point;
    }
  }
  if (!indexes || (!active && tracks.size === 0)) throw new Error("IBTrACS CSV has no storm tracks.");
  return { tracks, firstDate, lastDate };
}

function archiveStorms(tracks, active) {
  const storms = [];
  for (const [id, track] of tracks) {
    const point = track.landfall || track.peak;
    if (!point || active.has(id)) continue;
    const type = point.basin === "WP" ? "typhoon" : ["NA", "EP"].includes(point.basin) ? "hurricane" : "cyclone";
    storms.push({
      id, name: track.name, type, date: point.date, start: track.start.slice(0, 10), end: track.end.slice(0, 10),
      location: stormLocation(point), landfall: Boolean(track.landfall),
    });
  }
  return storms;
}

function stormArchiveUrl(subset) {
  return `${source}ibtracs.${subset}.list.v04r01.csv`;
}

class StormService {
  constructor({ cachePath, fetchArchive = fetch, now = Date.now, warn = console.warn }) {
    this.cachePath = cachePath;
    this.fetchArchive = fetchArchive;
    this.now = now;
    this.warn = warn;
    this.cache = null;
    this.nextRefresh = 0;
    this.nextHistory = 0;
  }

  start() {
    this.refreshIfDue();
    this.timer = setInterval(() => this.refreshIfDue(), retryMs).unref();
  }

  close() {
    clearInterval(this.timer);
    this.abort?.abort();
  }

  lastUpdatedAt() {
    return this.cache?.updatedAt ?? null;
  }

  async download(subset, options) {
    const response = await this.fetchArchive(stormArchiveUrl(subset), {
      signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(subset === "ALL" ? 300_000 : 45_000)]),
    });
    if (!response.ok || !response.body) throw new Error(`IBTrACS ${subset} returned HTTP ${response.status}.`);
    const stream = Readable.fromWeb(response.body);
    try {
      return await readTracks(stream, options);
    } finally {
      stream.destroy();
    }
  }

  async save(cache) {
    cache.storms.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    this.cache = cache;
    const temporary = `${this.cachePath}.${randomUUID()}.tmp`;
    try {
      await fs.mkdir(path.dirname(this.cachePath), { recursive: true });
      await fs.writeFile(temporary, JSON.stringify(cache));
      await fs.rename(temporary, this.cachePath);
    } catch (error) {
      this.warn(`Storm cache could not be saved: ${error.message}`);
      await fs.rm(temporary, { force: true }).catch(() => {});
    }
  }

  refreshIfDue() {
    if (this.pending) return this.pending;
    const now = this.now();
    if (now < this.nextRefresh && now < this.nextHistory) return;
    this.abort = new AbortController();
    this.pending = this.refresh(now).finally(() => { this.pending = null; });
    return this.pending;
  }

  async refresh(now) {
    if (!this.loaded) {
      this.loaded = true;
      try {
        const saved = JSON.parse(await fs.readFile(this.cachePath, "utf8"));
        if (saved.version === 1 && Array.isArray(saved.storms) && isDate(saved.recentFrom) && isDate(saved.recentThrough)) {
          this.cache = saved;
          this.nextRefresh = (Date.parse(saved.updatedAt) + DAY_MS) || 0;
          this.nextHistory = (Date.parse(saved.historyAt) + historyInterval) || 0;
        }
      } catch (error) {
        if (error.code !== "ENOENT") this.warn(`Storm cache could not be read: ${error.message}`);
      }
    }

    let active;
    if (now >= this.nextRefresh || now >= this.nextHistory) {
      try {
        const [recent, activity] = await Promise.all([this.download("last3years"), this.download("ACTIVE", { active: true })]);
        active = activity.tracks;
        if (this.cache?.recentThrough > recent.lastDate) throw new Error("IBTrACS recent archive is older than the saved copy.");
        const recentFrom = `${recent.firstDate.slice(0, 4)}-01-01`;
        const older = this.cache?.storms.filter((storm) => storm.start < recentFrom && !recent.tracks.has(storm.id)) || [];
        await this.save({
          version: 1, updatedAt: new Date(now).toISOString(), historyAt: this.cache?.historyAt || null,
          recentFrom, recentThrough: recent.lastDate, storms: older.concat(archiveStorms(recent.tracks, active)),
        });
        this.nextRefresh = now + DAY_MS;
      } catch (error) {
        if (!this.abort.signal.aborted) this.warn(`Storm archive could not be refreshed: ${error.message}`);
        this.nextRefresh = now + retryMs;
        if (now >= this.nextHistory) this.nextHistory = now + retryMs;
        return;
      }
    }

    if (now >= this.nextHistory && active) {
      try {
        const history = await this.download("ALL");
        if (history.firstDate > historyStart.slice(0, 4) + "-12-31" || history.lastDate < this.cache.recentFrom) {
          throw new Error("IBTrACS historical archive does not cover the expected years.");
        }
        const recent = this.cache.storms.filter((storm) => storm.start >= this.cache.recentFrom);
        const recentIds = new Set(recent.map((storm) => storm.id));
        const older = archiveStorms(history.tracks, active).filter((storm) => storm.start < this.cache.recentFrom && !recentIds.has(storm.id));
        await this.save({ ...this.cache, historyAt: new Date(now).toISOString(), storms: older.concat(recent) });
        this.nextHistory = now + historyInterval;
      } catch (error) {
        if (!this.abort.signal.aborted) this.warn(`Storm history could not be refreshed: ${error.message}`);
        this.nextHistory = now + DAY_MS;
      }
    }
  }

  handleRequest(response, url) {
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
    if (!isDate(from) || !isDate(to) || from > to || Date.parse(to) - Date.parse(from) >= 42 * DAY_MS) {
      response.writeHead(400, headers).end(JSON.stringify({ error: "Choose a UTC date range of up to 42 days." }));
      return;
    }
    this.refreshIfDue();
    const cache = this.cache;
    response.writeHead(200, headers).end(JSON.stringify({
      status: cache ? "ready" : this.pending ? "loading" : "unavailable",
      coverageStart: cache?.historyAt ? historyStart : cache?.recentFrom || null,
      storms: cache?.storms.filter(({ date }) => date >= from && date <= to) || [],
    }));
  }
}

module.exports = { StormService, stormArchiveUrl };
