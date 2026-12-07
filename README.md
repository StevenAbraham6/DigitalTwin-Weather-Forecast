# Digital Twin Earth 2.0

Digital Twin Earth is an interactive 3D globe for exploring weather forecasts. It combines a browser-based Earth display, an iPad-friendly remote controller, and an administration dashboard for running and monitoring an experimental forecast pipeline. The pipeline uses ERA5T data and Google GraphCast Small to produce forecast snapshots that can be displayed on the globe.

## What you can do

- Rotate and zoom the globe, search for a city, and explore temperature, precipitation, and wind layers over a forecast timeline.
- Pair an iPad on the local network to control the camera, location, layers, and playback.
- Run, queue, and schedule forecast jobs; inspect progress, execution history, and stored data in the admin dashboard.
- Connect up to four worker nodes to a master, depending on chassis slots, run forecasts on a selected node, and view each node's published results on the globe.

The display and controller are served by a local Node.js process. The optional Python forecast engine downloads inputs, runs inference, and publishes data for the display. Forecasts need to be generated or already available before the weather layers can show pipeline results.

## Requirements

- Node.js and npm. A recent Node.js release with built-in `fetch` is required; Node.js 25 is known to run in the development environment.
- A modern browser with WebGL for the globe. An iPad and the presentation computer need network access to the same server for remote control.
- For forecast generation: Python 3.11 for the standard setup, internet access, a Copernicus Climate Data Store (CDS) account and API configuration, and acceptance of the required ERA5 dataset licences. The initial run also downloads model source and artifacts and may take substantial time and storage.
- GPU execution is optional and requires a compatible Linux GPU, driver, and backend. See [GPU setup](#gpu-setup) and the [forecast engine guide](pipeline/README.md).

## Install and start

From a terminal in the project directory:

```bash
npm install
npm start
```

1. Open [http://localhost:8080/admin/](http://localhost:8080/admin/).
2. Choose **Master** for the computer hosting the globe. Enter a unique node name, select a server model, chassis slot, and at least one compute configuration, then select **Start this node**.
3. Open [http://localhost:8080/](http://localhost:8080/) for the globe. Keep the terminal running while using the application. Press `Ctrl+C` to stop the server.

Manual starts open the node setup form with the previous profile prefilled. Restarts initiated by the cluster updater restore the saved profile automatically. On supported Intel Linux nodes, startup may request administrator access once to enable CPU energy monitoring.

If port 8080 is occupied, choose another port and use it in the URLs:

```bash
PORT=8090 npm start
```

By default the server listens on all network interfaces. Use `HOST=127.0.0.1 npm start` for access limited to the same computer; this prevents other devices from connecting. Use a trusted network for multi-device operation: the admin interface can start jobs and manage data and is not intended to be exposed directly to the public internet.

## Generate a forecast

The globe server can start without the Python environment. To run forecasts on a node, install the pipeline environment in that node's project directory:

```bash
npm run pipeline:setup
```

Configure your CDS API credentials and accept the relevant ERA5 dataset licences in your CDS account before running. Keep credentials out of the repository. Then:

1. Open the node's **Admin** page and configure it for the current server process.
2. On the **Live** tab, select **New Execution** (`+`).
3. Choose an execution node, name, compute option, number of forecast frames, and available source date. The calendar marks saved inputs, their reuse windows, and dates awaiting ERA5T release.
4. Select **Run now**, or **Queue** the execution. The dashboard shows progress, stage timings, and logs. Use **History** to review completed runs and **Data** to inspect or delete idle saved inputs.
5. When a run succeeds, return to the globe and choose its node in the **Node** selector. Turn on forecast layers and use the timeline to explore its frames.

To schedule recurring runs, enable **Schedule** in the execution dialog, set the frequency, and save it. Schedules persist locally and resume once the node is configured after a server restart. Runs are serialized per node.

On Main, use **Data → Download Snapshot** to fetch a 00:00 UTC snapshot. The calendar follows the Upload Snapshot date rules for available ERA5T data. Dates queue in selection order. Main waits for the configured CDS account to clear, fetches one pressure-level result, then checks the account again before requesting the single-level result. Main resumes the queue and saved CDS jobs after a restart. The progress card stays visible for about 20 seconds after all online nodes verify the snapshot. **Stop** removes the local download and its staged files. A request already submitted to CDS can finish there while the next download waits. Offline nodes catch up when they reconnect.

On Main, **Data → Upload Snapshot** accepts one CDS pressure-level NetCDF or ZIP and one single-level NetCDF or ZIP for a selected midnight UTC snapshot. Expand each file’s instructions for the required variables and times; the optional request checker runs in the browser and does not contact CDS. After submission, progress appears in the Data tab while the dialog closes. Keep the browser tab open until both files are transferred; a refresh during transfer requires selecting both files again. Once transferred, validation, preparation, and checksum-verified cluster sync continue on Main and the card restores its status after a refresh. Active uploads block software updates. Existing dates cannot be overwritten, and January 1 uploads are unavailable because the preceding state falls in the prior year. The upload accepts files up to 8 GiB each.

The date picker marks historical hurricanes, typhoons, and cyclones. Each storm that reached hurricane strength has one marker on its strongest explicitly recorded landfall at that strength or its peak-intensity day. Hover, tap, or focus a marker for the recorded UTC date range and the location on the marked day. Location labels use nearby mapped places or the ocean region and coordinates. [NOAA storm tracks](https://www.ncei.noaa.gov/products/international-best-track-archive) · [Natural Earth place names](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-populated-places/)

The server checks recent storm records daily, using NOAA's active-storm list to wait until the archive shows the storm has ended. It backfills dates from 1940 in the background and refreshes older records monthly. A failed refresh leaves the last successful download available.

The T+0 frame is the ERA5T initialization state; later frames are GraphCast predictions at six-hour intervals. For pipeline commands, output format, retention, and further setup details, see [pipeline/README.md](pipeline/README.md) and [OPEN_ME.md](OPEN_ME.md).

### GPU setup

CPU is the portable default. Select hardware that matches the node's actual configuration and install the corresponding backend on that node:

- NVIDIA L4 on Linux: after the standard pipeline setup, run `pipeline/.venv/bin/python -m pip install -e 'pipeline[gpu]'`.
- NVIDIA RTX PRO 4500 Blackwell Server Edition on Linux: run `npm run pipeline:setup:rtx-pro-4500` and install a compatible NVIDIA driver. This configuration should be verified with a real inference run on the target card.
- AMD Radeon AI PRO R9700 on Linux: install a compatible ROCm 7 runtime, then run `npm run pipeline:setup:amd`. The full ROCm runtime must expose `/dev/kfd`, `/opt/rocm`, and `libamdhip64.so.7`.

GPU selection is strict: a run fails if the requested backend cannot initialize rather than silently falling back to CPU. See [OPEN_ME.md](OPEN_ME.md) for additional hardware notes.

## Use the globe

- Drag the globe to change the view, or click a point to select a location. Use the paired iPad controller to zoom and **Reset camera view** in the bottom bar to return to the default view.
- Enter a place in **Find a city** and select a result to turn the globe toward it. The location card displays values sampled from the active forecast frame when available.
- In **Map settings**, choose a forecast node and a **Light** or **Dark** map. **Day / night** is available in Light and returns to its previous setting when you switch back. Use **Layers** to toggle individual forecasts, or the bottom-bar layer button to toggle forecast overlays together.
- Use the play/pause button and timeline slider to move through forecast snapshots; the rotation button controls automatic globe rotation.

## Pair the iPad controller

1. Connect the iPad and master computer to a network where the iPad can reach the server's displayed address and port.
2. Select the iPad icon in the globe's bottom control bar. Scan the QR code, or open the displayed controller URL and enter the six-digit code.
3. Use the controller's pan/tilt pad and zoom buttons, city search, weather controls, and timeline. The globe remains responsible for rendering and sends its current state back to the controller.

The controller is also available at `/controller/` on the master. If pairing fails, check network connectivity, firewall rules, the port, and that the master has been configured.

## Add worker nodes

Install the project and required pipeline environment on each worker. Start it, open its `/admin/` page, and select **Slave**. Give it a unique node name, hardware configuration, and chassis slot, and enter the master's reachable IP address or URL. Configure the master first. The master and workers must be able to reach each other's HTTP ports.

The master can dispatch jobs to registered workers, and workers can also run or schedule jobs from their own admin pages. Every node keeps the cluster's retained run history, including logs and telemetry. Rename, pin, unpin, or delete a run from any connected node. The master retains the latest 100 unpinned finished runs plus all pinned runs under the existing retention policy. Check **Settings → System Health → Cluster Sync** for replication progress. Offline workers catch up when they reconnect.

On Main, **Settings → System Health → Service Status** shows the latest checks for the NOAA storm feed, Open-Meteo, OpenStreetMap, and Copernicus CDS. Main checks once it starts and every 15 minutes. Select **Refresh** on the card to check immediately.

Successful workers transfer the manifest and globe-ready snapshots to the master. Native NetCDF artifacts remain on the node that ran the forecast. For more details, see [OPEN_ME.md](OPEN_ME.md).

## Install cluster updates

After all forecast jobs have finished, stop the old app process on every node. Run these commands from the existing repository checkout on the master and each slave, using the same account that normally starts the server:

```bash
git fetch origin
git switch main
git pull --ff-only origin main
npm ci
npm run updater:install
npm run start:managed
```

Start the master first and confirm its saved profile in `/admin/`. Start each slave and confirm its saved profile. Keep each managed process running as you would the original server. Preserve any existing `PORT`, `HOST`, or `CLUSTER_DATA_ROOT` settings when starting it. Each node needs Git read access to `origin` under its runtime account. The selected branch must contain a compatible updater.

Use **Settings → Software updates** on the master. **Check for updates** refreshes the branch list. **Update cluster** uses the checked commit, prepares the reachable nodes, restarts the slaves, then restarts the master. The Settings page reconnects and reports progress. An offline slave catches up when it reconnects and the cluster is idle. A version mismatch blocks registration and job execution. A known active job blocks updates until it finishes or is confirmed stopped.

The updater leaves the checkout at the exact deployed commit. To switch branches manually, stop managed mode before using Git, then start it again and confirm the node profile. `npm start` still opens the configuration form and runs without the updater. Node profiles, history, forecast output, and installed Python environments live outside the tracked code and are reused. Changes that require a new Python environment still use the corresponding pipeline setup command.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html`, `main.js`, `styles.css` | 3D globe and display controls |
| `controller/` | iPad-friendly controller |
| `admin/` | Node setup, execution dashboard, and data management |
| `server/` | HTTP, WebSocket, cluster, telemetry, and administration services |
| `shared/` | Shared controller protocol and forecast binary handling |
| `pipeline/` | Python forecast engine, documentation, and tests |
| `assets/`, `vendor/` | Bundled imagery and browser dependencies |

Pipeline outputs and admin state are stored under `pipeline/output/` and `pipeline/admin-data/`; these are ignored by Git. Downloaded model artifacts are cached outside the source tree in the forecast-engine user cache. The server serves published forecasts from `pipeline/output/era5t-graphcast-small/published` at `/forecasts/`.

## Checks and troubleshooting

```bash
npm test                 # JavaScript syntax, service, and local rollout tests
npm run pipeline:test    # Python tests, after npm run pipeline:setup
```

- **Port already in use:** stop the other process or start with a different `PORT`.
- **No forecast layers or stale data:** confirm the node is configured, a pipeline run completed successfully, and the correct node is selected. Check the execution history and logs for failures.
- **CDS download fails:** check the node's credentials, accepted dataset licences, internet access, and the log. ERA5T availability is delayed, so the newest calendar dates may not be selectable.
- **GPU run fails:** check the node's GPU selection, drivers, and matching backend; inspect the execution log for the detected device and backend error.
- **Worker or iPad cannot connect:** verify the advertised address, ports, firewall, network reachability, and master configuration. `HOST=127.0.0.1` allows only local connections.

## Imagery and further documentation

The globe includes NASA Blue Marble and Black Marble imagery. See [OPEN_ME.md](OPEN_ME.md) for imagery details, node configuration, and administration notes; see [pipeline/README.md](pipeline/README.md) for the forecast engine's architecture, manual commands, and data contract.
