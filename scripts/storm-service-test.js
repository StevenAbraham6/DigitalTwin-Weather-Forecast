const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { DAY_MS } = require("../admin/snapshot-dates.js");
const { StormService } = require("../server/storm-service.js");

const header = "SID,BASIN,SUBBASIN,NAME,ISO_TIME,NATURE,LAT,LON,WMO_WIND,TRACK_TYPE,USA_RECORD,USA_STATUS,USA_WIND";
const csv = (rows = []) => [header, " , , , , , , , ,kts, , , ,kts", ...rows].join("\r\n");
const older = [
  "1940248N23282,NA,GM,UNNAMED,1940-09-04 00:00:00,TS,23,-78,65,main,,HU,65",
];
const historical = [
  "2025230N15291,NA,NA,\"STORM, ONE\",2025-08-18 12:00:00,TS,16,-69,35,main,,TS,35",
  "2025230N15291,NA,NA,\"STORM, ONE\",2025-08-19 00:00:00,TS,20,-75,100,main,,HU,100",
  "2025230N15291,NA,NA,\"STORM, ONE\",2025-08-20 12:00:00,TS,25.7,-80.2,80,main,L,HU,80",
  "2025230N15291,NA,NA,\"STORM, ONE\",2025-08-22 00:00:00,ET,32,-78,70,main,,EX,70",
  "2025230N15291,NA,NA,WRONG,2025-08-23 00:00:00,TS,32,-78,155,PROVISIONAL,L,HU,155",
  "2025232N19131,WP,MM,NOT_NAMED,2025-08-20 03:00:00,TS,19,131,75,main,,TY,75",
  "2025236S10059,SI,MM,ACTIVE,2025-08-24 00:00:00,TS,-10,59,80,PROVISIONAL,,TC,80",
  "2025236S10060,SI,MM,REO,2025-08-24 06:00:00,TS,-10,60,72,US-PROVISIONAL,,, ",
  "2025236S10061,SI,MM,LOW_WIND,2025-08-24 09:00:00,TS,-10,61,63,main,,TC,63",
];

function range(service, from, to) {
  const response = {
    writeHead(status) { this.code = status; return this; },
    end(payload) { this.body = JSON.parse(payload); },
  };
  service.handleRequest(response, new URL(`http://local/api/admin/storms?from=${from}&to=${to}`));
  return response;
}

async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "digital-twin-storm-test-"));
  const cachePath = path.join(root, "storms.json");
  let now = Date.parse("2025-09-01T00:00:00Z");
  let fail = false;
  let latest = historical;
  const requests = [];
  const warnings = [];
  const options = {
    cachePath, now: () => now, warn: (message) => warnings.push(message),
    fetchArchive: async (url) => {
      const [, subset] = /ibtracs\.(.+)\.list/.exec(url);
      requests.push(subset);
      if (fail) return new Response(null, { status: 503 });
      const rows = subset === "ACTIVE" ? [historical[6]] : subset === "ALL" ? [...older, ...latest] : latest;
      return new Response(csv(rows));
    },
  };
  const service = new StormService(options);
  try {
    assert.equal(range(service, "2025-08-01", "2025-10-01").code, 400);
    assert.equal(range(service, "2025-08-01", "2025-08-31").body.status, "loading");
    const refresh = service.refreshIfDue();
    assert.equal(service.refreshIfDue(), refresh);
    await refresh;
    assert.deepEqual(requests, ["last3years", "ACTIVE", "ALL"]);
    const august = range(service, "2025-08-01", "2025-08-31").body;
    assert.equal(august.coverageStart, "1940-01-01");
    assert.deepEqual(august.storms.map(({ name, type, date, landfall }) => [name, type, date, landfall]), [
      ["", "typhoon", "2025-08-20", false], ["STORM, ONE", "hurricane", "2025-08-20", true], ["REO", "cyclone", "2025-08-24", false],
    ]);
    const storm = august.storms[1];
    assert.deepEqual([storm.start, storm.end], ["2025-08-18", "2025-08-22"]);
    assert.match(storm.location, /Miami, Florida/);
    assert.equal(range(service, "1940-09-01", "1940-09-30").body.storms.length, 1);

    fail = true;
    now += DAY_MS;
    await service.refreshIfDue();
    assert.deepEqual(range(service, "2025-08-01", "2025-08-31").body, august);
    const restarted = new StormService(options);
    await restarted.refreshIfDue();
    assert.deepEqual(range(restarted, "2025-08-01", "2025-08-31").body, august);
    assert.equal(warnings.length, 2);

    fail = false;
    now += 30 * DAY_MS;
    latest = historical.map((row) => row.replaceAll("STORM, ONE", "REVISED"));
    await service.refreshIfDue();
    const revised = range(service, "2025-08-01", "2025-08-31").body.storms;
    assert.equal(revised[1].id, storm.id);
    assert.equal(revised[1].name, "REVISED");
    assert.equal(range(service, "1940-09-01", "1940-09-30").body.storms.length, 1);
    console.log("Storm date selection, regional labels, active tracks, historical refresh, and cache recovery passed.");
  } finally {
    service.close();
    await fs.rm(root, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
