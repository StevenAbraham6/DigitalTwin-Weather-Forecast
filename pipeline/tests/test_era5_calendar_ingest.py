import sys
from io import BytesIO
from datetime import UTC, datetime
from importlib import import_module
from pathlib import Path
from runpy import run_path

import cdsapi
import numpy as np
import pytest
import xarray as xr

from forecast_engine.ingest import era5t


def test_cluster_runner_waits_for_prepared_replica(monkeypatch):
    script = Path(__file__).resolve().parents[1] / "scripts" / "run_admin_pipeline.py"
    coordinate = run_path(str(script))["coordinate_snapshot"]
    actions = iter((b'{"action":"wait"}', b'{"action":"reuse"}'))
    requests = []

    def send(request, timeout):
        requests.append(request)
        return BytesIO(next(actions))

    monkeypatch.setenv("FORECAST_SNAPSHOT_COORDINATOR", "http://127.0.0.1:8080/reserve")
    monkeypatch.setenv("FORECAST_SNAPSHOT_TOKEN", "test-credential")
    monkeypatch.setitem(coordinate.__globals__, "urlopen", send)
    monkeypatch.setattr(coordinate.__globals__["time"], "sleep", lambda _: None)
    assert coordinate(datetime(2026, 1, 1, tzinfo=UTC), "test-run", False) == "reuse"
    assert len(requests) == 2
    assert requests[0].get_header("Authorization") == "Bearer test-credential"
    assert b'"id": "20260101T0000Z"' in requests[0].data


def test_midnight_retrieval_requests_only_the_required_hours(monkeypatch, tmp_path):
    requests = []
    initialization = datetime(2026, 1, 1, tzinfo=UTC)

    class FakeClient:
        def retrieve(self, collection, request, target):
            day = "-".join(request[field][0] for field in ("year", "month", "day"))
            timestamps = np.array([f"{day}T{hour}:00" for hour in request["time"]], dtype="datetime64[ns]")
            requests.append((collection, day, request["time"]))
            xr.Dataset(
                {"sample": ("valid_time", np.arange(len(timestamps)))},
                coords={"valid_time": timestamps},
            ).to_netcdf(target)

    monkeypatch.setattr(cdsapi, "Client", lambda **kwargs: FakeClient())
    monkeypatch.setattr(era5t, "available_range", lambda: (datetime(1940, 1, 1, tzinfo=UTC), initialization))
    pressure, surface, precipitation = era5t.retrieve_pair(initialization, tmp_path)

    assert requests[:2] == [
        ("reanalysis-era5-pressure-levels", "2025-12-31", ["18:00"]),
        ("reanalysis-era5-pressure-levels", "2026-01-01", ["00:00"]),
    ]
    assert all(hours == ["00:00"] for _, day, hours in requests if day == "2026-01-01")
    expected = np.array(["2025-12-31T18:00:00", "2026-01-01T00:00:00"], dtype="datetime64[s]")
    for state in (pressure, surface):
        with xr.open_dataset(state) as dataset:
            np.testing.assert_array_equal(dataset.valid_time.values, expected)
    with xr.open_dataset(precipitation) as dataset:
        assert dataset.sizes["valid_time"] == 13
        assert dataset.valid_time.values[0] == np.datetime64("2025-12-31T12:00:00")
        assert dataset.valid_time.values[-1] == np.datetime64("2026-01-01T00:00:00")

    with pytest.raises(ValueError, match="Data is not available yet"):
        era5t.retrieve_pair(datetime(2026, 1, 2, tzinfo=UTC), tmp_path)
    assert len(requests) == 6


def test_cancelled_preparation_leaves_no_saved_snapshot(monkeypatch, tmp_path):
    script = Path(__file__).resolve().parents[1] / "scripts" / "run_admin_pipeline.py"
    runner = run_path(str(script))["main"]
    work_dir = tmp_path / "work"
    monkeypatch.setattr(sys, "argv", [str(script), "--execution-id", "test", "--work-dir", str(work_dir),
                                    "--publish-dir", str(tmp_path / "published"),
                                    "--initialization-time", "2026-11-21T00:00:00Z"])

    def interrupted(initialization, output_dir):
        candidate = output_dir / initialization.strftime("%Y%m%dT%H%MZ")
        candidate.mkdir()
        (candidate / "prepared-graphcast-small-1deg.nc").write_bytes(b"partial")
        raise RuntimeError("Preparation interrupted")

    monkeypatch.setattr(era5t, "retrieve_pair", lambda initialization, output_dir: ())
    monkeypatch.setattr(era5t, "prepare_graphcast_small", interrupted)
    with pytest.raises(RuntimeError, match="Preparation interrupted"):
        runner()
    assert list(work_dir.iterdir()) == []


@pytest.mark.parametrize("download_mode", ["full", "snapshot"])
def test_completed_snapshot_is_reused_without_contacting_cds(monkeypatch, tmp_path, download_mode):
    script = Path(__file__).resolve().parents[1] / "scripts" / "run_admin_pipeline.py"
    runner = run_path(str(script))["main"]
    work_dir = tmp_path / "work"
    publications = tmp_path / "published"
    initialization_time = "2026-11-21T00:00:00Z"
    downloads = []
    forecast_steps = []

    def download(initialization, output_dir):
        downloads.append(initialization)
        raw = output_dir / "pressure.nc"
        raw.write_bytes(b"raw input")
        return (raw,)

    def prepare(initialization, output_dir):
        prepared = output_dir / "prepared-graphcast-small-1deg.nc"
        prepared.write_bytes(b"validated inputs")
        return prepared

    def run_inference(args, **kwargs):
        assert Path(args[args.index("--input") + 1]).read_bytes() == b"validated inputs"
        forecast_steps.append(args[args.index("--steps") + 1])
        Path(args[args.index("--output") + 1]).write_bytes(b"forecast")

    def publish(native, publish_dir, initialization, run_id, *, initialization_state):
        assert native.read_bytes() == b"forecast"
        assert initialization_state.is_file()
        run_dir = publish_dir / run_id
        run_dir.mkdir(parents=True)
        return run_dir

    publisher = import_module("forecast_engine.publish")
    monkeypatch.setattr(publisher, "publish", publish)
    monkeypatch.setattr(publisher, "prune_published_runs", lambda *args, **kwargs: None)
    monkeypatch.setattr(era5t, "retrieve_pair", download)
    monkeypatch.setattr(era5t, "prepare_graphcast_small", prepare)
    monkeypatch.setitem(runner.__globals__, "ensure_upstream", lambda path: None)
    monkeypatch.setattr(runner.__globals__["subprocess"], "run", run_inference)

    common = [str(script), "--work-dir", str(work_dir), "--initialization-time", initialization_time]
    publish_args = ["--publish-dir", str(publications)]
    first_args = [*common, "--execution-id", "first", "--steps", "8", "--mode", download_mode]
    monkeypatch.setattr(sys, "argv", [*first_args, *publish_args] if download_mode == "full" else first_args)
    runner()
    saved = work_dir / "20261121T0000Z" / "prepared-graphcast-small-1deg.nc"
    assert saved.is_file()
    if download_mode == "snapshot":
        assert not publications.exists()

    monkeypatch.setattr(sys, "argv", [*common, *publish_args, "--execution-id", "second", "--steps", "40",
                                     "--mode", "inference", "--base-data", str(saved)])
    runner()
    assert downloads == [datetime(2026, 11, 21, tzinfo=UTC)]
    assert forecast_steps == (["8", "40"] if download_mode == "full" else ["40"])
    assert list(work_dir.iterdir()) == [saved.parent]
