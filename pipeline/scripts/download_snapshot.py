"""Download the two CDS inputs for an admin snapshot and resume them by job ID."""

from __future__ import annotations

import argparse
import fcntl
import json
import os
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import requests
from cdsapi.api import get_url_key_verify
from ecmwf.datastores import Client

from prepare_uploaded_snapshot import prepare_snapshot
from forecast_engine.ingest.era5t import PRESSURE_LEVELS, PRESSURE_VARIABLES, SURFACE_VARIABLES

ACTIVE = ("accepted", "running")
POLL_SECONDS = 10


def request_for(day, kind):
    previous = day - timedelta(days=1)
    pressure = kind == "pressure"
    # CDS's hourly dataset form takes independent date and time selections.
    # Preparation keeps only the exact timestamps needed from the returned file.
    request = {
        "product_type": ["reanalysis"],
        "variable": list(PRESSURE_VARIABLES if pressure else SURFACE_VARIABLES),
        "year": [f"{day.year:04d}"],
        "month": sorted({f"{value.month:02d}" for value in (previous, day)}),
        "day": sorted(f"{value.day:02d}" for value in (previous, day)),
        "time": ["00:00", "18:00"] if pressure else ["00:00", *[f"{hour:02d}:00" for hour in range(12, 24)]],
        "data_format": "netcdf",
        "download_format": "zip",
    }
    if pressure:
        request["pressure_level"] = [str(level) for level in PRESSURE_LEVELS]
    return f"reanalysis-era5-{kind}-levels", request


def write_checkpoint(path, state):
    temporary = path.with_suffix(".tmp")
    with temporary.open("w") as stream:
        json.dump(state, stream)
        stream.flush()
        os.fsync(stream.fileno())
    temporary.replace(path)
    fd = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def is_transient(error):
    if isinstance(error, requests.HTTPError) and error.response is not None:
        return error.response.status_code in (408, 429) or error.response.status_code >= 500
    return isinstance(error, requests.RequestException)


def read_cds(action, pause):
    while True:
        try:
            return action()
        except requests.RequestException as error:
            if not is_transient(error):
                raise
            pause(POLL_SECONDS)


def selection(values):
    return sorted(map(str, values if isinstance(values, list) else [values]))


def recover_submission(client, state, pause):
    since = datetime.fromisoformat(state["submitted_after"])
    for _ in range(7):
        page = read_cds(lambda: client.get_jobs(sortby="-created"), pause)
        found = set()
        while page is not None:
            for job in page.json["jobs"]:
                created = datetime.fromisoformat(job["created"].replace("Z", "+00:00"))
                if created < since:
                    break
                if job["processID"] != state["collection"]:
                    continue
                remote = read_cds(lambda: client.get_remote(job["jobID"]), pause)
                actual = read_cds(lambda: remote.request, pause)
                if all(selection(actual.get(key)) == selection(value) for key, value in state["request"].items()):
                    found.add(job["jobID"])
            else:
                page = read_cds(lambda: page.next, pause)
                continue
            break
        if len(found) == 1:
            return found.pop()
        if found:
            break
        pause(POLL_SECONDS)
    raise RuntimeError("Could not identify the interrupted CDS submission. Check Your Requests in CDS before starting this date again.")


def download_input(client, day, kind, directory, report, pause):
    target = directory / f"{kind}.download"
    if target.is_file():
        return target

    checkpoint = directory / f"{kind}.json"
    report(f"{kind}-waiting")
    if checkpoint.is_file():
        state = json.loads(checkpoint.read_text())
        job_id = state.get("job_id") or recover_submission(client, state, pause)
    else:
        collection, request = request_for(day, kind)
        while read_cds(lambda: client.get_jobs(limit=1, status=list(ACTIVE)), pause).request_ids:
            report(f"{kind}-queued")
            pause(POLL_SECONDS)
        report(f"{kind}-waiting")
        # Save the intent before POST. If its response is lost, locate that job
        # in CDS account history on restart instead of repeating the submission.
        state = {
            "collection": collection,
            "request": request,
            "submitted_after": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        write_checkpoint(checkpoint, state)
        try:
            job_id = client.submit(collection, request).request_id
        except requests.RequestException as error:
            if not is_transient(error):
                raise
            job_id = recover_submission(client, state, pause)
    if state.get("job_id") != job_id:
        write_checkpoint(checkpoint, {**state, "job_id": job_id})

    remote = read_cds(lambda: client.get_remote(job_id), pause)
    while (status := read_cds(lambda: remote.status, pause)) in ACTIVE:
        pause(POLL_SECONDS)
    if status != "successful":
        raise RuntimeError(f"CDS {kind}-level request {job_id} ended with status {status}.")

    report(f"{kind}-downloading")
    partial = target.with_suffix(".part")
    read_cds(lambda: remote.download(str(partial)), pause)
    with partial.open("rb") as stream:
        os.fsync(stream.fileno())
    partial.replace(target)
    return target


def run(day, directory, client, report, pause=time.sleep):
    pressure = download_input(client, day, "pressure", directory, report, pause)
    single = download_input(client, day, "single", directory, report, pause)
    report("checking")
    prepare_snapshot(day, pressure, single, directory, lambda: report("preparing"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("date", type=date.fromisoformat)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--parent-pid", required=True, type=int)
    args = parser.parse_args()
    if (args.date.month, args.date.day) == (1, 1):
        parser.error("Choose a date other than January 1.")

    def check_parent():
        if os.getppid() != args.parent_pid:
            raise SystemExit(1)

    def report(stage):
        check_parent()
        print(stage, flush=True)

    def pause(seconds):
        time.sleep(seconds)
        check_parent()

    check_parent()
    args.directory.mkdir(parents=True, exist_ok=True)
    with (args.directory.parent / ".cds.lock").open("a") as lock:
        # A previous worker can still be exiting after Main was killed.
        fcntl.flock(lock, fcntl.LOCK_EX)
        check_parent()
        url, key, verify = get_url_key_verify(None, None, None)
        client = Client(url=url, key=key, verify=verify, progress=False, cleanup=False,
                        maximum_tries=1, timeout=30)
        run(args.date, args.directory, client, report, pause)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr, flush=True)
        sys.exit(1)
