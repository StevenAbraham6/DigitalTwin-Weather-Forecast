import json
import sys
import zipfile
from contextlib import ExitStack
from datetime import date, datetime, timezone
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
import requests
import xarray as xr

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import download_snapshot as download
from prepare_uploaded_snapshot import open_input, prepare_snapshot


class FakeCds:
    def __init__(self):
        self.jobs = {}
        self.submissions = []
        self.busy = False
        self.lose_response = False

    def get_jobs(self, *, limit=None, status=None, sortby=None):
        if status is not None:
            assert set(status) == {"accepted", "running"}
            return SimpleNamespace(request_ids=["manual-or-stopped"] if self.busy else [])
        assert sortby == "-created"
        return SimpleNamespace(json={"jobs": [
            {"jobID": key, "processID": job.collection, "created": job.created}
            for key, job in reversed(self.jobs.items())
        ]}, next=None)

    def submit(self, collection, request):
        self.submissions.append(collection)
        job_id = str(len(self.submissions))
        job = SimpleNamespace(request_id=job_id, collection=collection, request=request,
                              status="running", created=datetime.now(timezone.utc).isoformat())
        job.download = lambda target: Path(target).write_text(job_id)
        self.jobs[job_id] = job
        if self.lose_response:
            raise requests.Timeout()
        return job

    def get_remote(self, key):
        return self.jobs[key]


def test_requests_include_both_dates_and_upload_variables_at_month_boundaries():
    day = date(2024, 3, 1)
    pressure_collection, pressure = download.request_for(day, "pressure")
    single_collection, single = download.request_for(day, "single")
    assert pressure_collection == "reanalysis-era5-pressure-levels"
    assert single_collection == "reanalysis-era5-single-levels"
    for request in (pressure, single):
        assert request["year"] == ["2024"]
        assert request["month"] == ["02", "03"]
        assert request["day"] == ["01", "29"]
    assert len(pressure["variable"]) == 6
    assert len(pressure["pressure_level"]) == 13
    assert pressure["time"] == ["00:00", "18:00"]
    assert len(single["variable"]) == 7
    assert "total_precipitation" in single["variable"]
    assert set(single["time"]) == {"00:00", *(f"{hour:02d}:00" for hour in range(12, 24))}


def test_queue_resume_and_download_order(tmp_path, monkeypatch):
    cds = FakeCds()
    cds.busy = True
    day = date(2026, 11, 1)
    stages = []
    prepared = []

    def prepare(day, pressure, single, directory, notify):
        assert (pressure.read_text(), single.read_text()) == ("1", "2")
        notify()
        prepared.append(day)

    monkeypatch.setattr(download, "prepare_snapshot", prepare)

    def stop_or_release(_):
        if cds.busy:
            assert cds.submissions == []
            cds.busy = False
        else:
            raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        download.run(day, tmp_path, cds, stages.append, stop_or_release)
    assert "pressure-queued" in stages
    assert json.loads((tmp_path / "pressure.json").read_text())["job_id"] == "1"
    assert not (tmp_path / "single.json").exists()
    cds.jobs["1"].status = "successful"
    cds.busy = True

    def finish(_):
        assert (tmp_path / "pressure.download").read_text() == "1"
        if cds.busy:
            assert len(cds.submissions) == 1
            cds.busy = False
        else:
            cds.jobs["2"].status = "successful"

    download.run(day, tmp_path, cds, stages.append, finish)
    assert cds.submissions == ["reanalysis-era5-pressure-levels", "reanalysis-era5-single-levels"]
    assert stages[-5:] == ["single-queued", "single-waiting", "single-downloading", "checking", "preparing"]
    assert prepared == [day]


def test_recovers_an_accepted_submission_with_a_lost_response(tmp_path):
    cds = FakeCds()
    cds.lose_response = True

    def finish(_):
        cds.jobs["1"].status = "successful"

    target = download.download_input(cds, date(2026, 11, 1), "pressure", tmp_path, lambda _: None, finish)
    assert len(cds.submissions) == 1
    assert target.read_text() == "1"
    assert json.loads((tmp_path / "pressure.json").read_text())["job_id"] == "1"


def test_unknown_interrupted_submission_is_never_sent_again(tmp_path):
    cds = FakeCds()
    collection, request = download.request_for(date(2026, 11, 1), "pressure")
    download.write_checkpoint(tmp_path / "pressure.json", {
        "collection": collection, "request": request,
        "submitted_after": datetime.now(timezone.utc).isoformat(),
    })
    with pytest.raises(RuntimeError, match="Could not identify"):
        download.download_input(cds, date(2026, 11, 1), "pressure", tmp_path, lambda _: None, lambda _: None)
    assert cds.submissions == []


def test_cds_zip_can_split_variables_and_dates(tmp_path):
    parts = [("temperature", "2024-02-29T18", 1), ("temperature", "2024-03-01T00", 2),
             ("precipitation", "2024-02-29T18", 3), ("precipitation", "2024-03-01T00", 4)]
    archive = tmp_path / "single.download"
    with zipfile.ZipFile(archive, "w") as bundle:
        for i, (variable, stamp, value) in enumerate(parts):
            member = tmp_path / f"{i}.nc"
            ds = xr.Dataset({variable: ("valid_time", [value])}, coords={
                "valid_time": [datetime.fromisoformat(stamp)],
            })
            ds.to_netcdf(member)
            bundle.write(member, member.name)
    with ExitStack() as stack:
        merged = open_input(archive, tmp_path, stack)
        assert merged.temperature.values.tolist() == [1, 2]
        assert merged.precipitation.values.tolist() == [3, 4]


def test_both_downloaded_inputs_prepare_one_midnight_snapshot(tmp_path):
    hours = np.arange("2024-02-29T12", "2024-03-01T01", dtype="datetime64[h]").astype("datetime64[ns]")
    states = hours[[6, 12]]
    grid = {"latitude": np.arange(90, -91, -1), "longitude": np.arange(360)}
    pressure_data = np.zeros((2, 13, 181, 360), dtype=np.float32)
    pressure = xr.Dataset(
        {name: (("valid_time", "pressure_level", "latitude", "longitude"), pressure_data)
         for name in ("t", "z", "u", "v", "w", "q")},
        coords={"valid_time": states, "pressure_level": list(download.PRESSURE_LEVELS), **grid},
    )
    single_data = np.full((len(hours), 181, 360), 0.001, dtype=np.float32)
    single = xr.Dataset(
        {name: (("valid_time", "latitude", "longitude"), single_data)
         for name in ("t2m", "msl", "u10", "v10", "z", "lsm", "tp")},
        coords={"valid_time": hours, **grid},
    )
    pressure.to_netcdf(tmp_path / "pressure.download")
    single.to_netcdf(tmp_path / "single.download")
    prepare_snapshot(date(2024, 3, 1), tmp_path / "pressure.download", tmp_path / "single.download",
                     tmp_path, lambda: None)
    with xr.open_dataset(tmp_path / "20240301T0000Z" / "prepared-graphcast-small-1deg.nc") as prepared:
        np.testing.assert_array_equal(prepared.time.values, states)
        np.testing.assert_allclose(prepared.total_precipitation_6hr.values, 0.006)
