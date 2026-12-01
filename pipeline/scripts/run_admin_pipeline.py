"""Instrumented ERA5T -> GraphCast Small -> UI publication for the admin API."""
from __future__ import annotations

import argparse
import json
import os
import re
import signal
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory

EVENT_PREFIX = "@@PIPELINE_EVENT@@"
UPSTREAM_REPOSITORY = "https://github.com/google-deepmind/weathernext.git"
UPSTREAM_REVISION = "08cf73625c9d12bd9aaa038868bcb2fe488f2a22"


def select_nvidia_device(compute_device: str, environment: dict[str, str]) -> None:
    """Restrict CUDA to the first matching GPU within any existing visibility mask."""
    patterns = {"gpu_l4": r"\bL4\b", "gpu_rtx_pro_4500": r"\bRTX\s+PRO\s+4500\b"}
    if compute_device not in patterns:
        return
    try:
        result = subprocess.run(
            ["nvidia-smi", "--query-gpu=index,uuid,name", "--format=csv,noheader,nounits"],
            check=True, capture_output=True, text=True,
        )
    except (OSError, subprocess.CalledProcessError) as error:
        raise RuntimeError(f"Cannot identify the requested NVIDIA GPU using nvidia-smi: {error}") from error
    mask = environment.get("CUDA_VISIBLE_DEVICES")
    allowed = None if mask is None else {value.strip() for value in mask.split(",")}
    for line in result.stdout.splitlines():
        fields = [field.strip() for field in line.split(",", 2)]
        if len(fields) != 3:
            continue
        index, uuid, name = fields
        if (re.search(patterns[compute_device], name, re.IGNORECASE)
                and (allowed is None or index in allowed or any(uuid.startswith(value) for value in allowed if value))):
            environment["CUDA_VISIBLE_DEVICES"] = uuid
            print(f"Selected NVIDIA GPU: {name} ({uuid})", flush=True)
            return
    raise RuntimeError(f"Requested {compute_device} GPU was not found in the visible NVIDIA devices.")


def emit(payload: dict[str, object]) -> None:
    print(EVENT_PREFIX + json.dumps(payload, separators=(",", ":")), flush=True)


def coordinate_snapshot(initialization: datetime, run_id: str, inference: bool) -> str | None:
    url = os.environ.pop("FORECAST_SNAPSHOT_COORDINATOR", None)
    token = os.environ.pop("FORECAST_SNAPSHOT_TOKEN", "")
    if not url:
        return None
    payload = {"id": initialization.strftime("%Y%m%dT%H%MZ"), "runId": run_id, "inference": inference}
    request = Request(url, data=json.dumps(payload).encode(), headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json",
    }, method="POST")
    announced = False
    while True:
        try:
            with urlopen(request, timeout=8) as response:
                action = json.load(response)["action"]
            if action in ("download", "reuse"):
                return action
        except HTTPError as error:
            try:
                message = json.load(error)["error"]
            except (ValueError, KeyError, TypeError):
                message = str(error)
            raise SystemExit(f"Snapshot coordination failed: {message}") from error
        except (URLError, TimeoutError):
            pass
        if not announced:
            print(f"Waiting for the cluster snapshot for {initialization.isoformat()}.", flush=True)
            announced = True
        time.sleep(3)


@contextmanager
def stage(name: str) -> Iterator[None]:
    started = time.monotonic()
    emit({"type": "stage", "stage": name, "status": "running"})
    try:
        yield
    except BaseException:
        emit(
            {
                "type": "stage",
                "stage": name,
                "status": "failed",
                "durationMs": round((time.monotonic() - started) * 1000),
            }
        )
        raise
    emit(
        {
            "type": "stage",
            "stage": name,
            "status": "complete",
            "durationMs": round((time.monotonic() - started) * 1000),
        }
    )


def ensure_upstream(upstream: Path) -> None:
    """Populate the tested GraphCast source cache without installing WeatherNext."""
    if (upstream / "graphcast").is_dir():
        return
    if upstream.exists():
        raise RuntimeError(
            f"GraphCast cache exists but is incomplete: {upstream}. "
            "Move it aside and retry so the pinned source can be downloaded."
        )
    upstream.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["git", "clone", "--filter=blob:none", UPSTREAM_REPOSITORY, str(upstream)],
        check=True,
    )
    subprocess.run(
        ["git", "-C", str(upstream), "checkout", "--detach", UPSTREAM_REVISION],
        check=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=("full", "inference", "snapshot"), default="full")
    parser.add_argument(
        "--compute-device",
        choices=("cpu", "gpu_l4", "gpu_amd", "gpu_rtx_pro_4500"),
        default="cpu",
    )
    parser.add_argument("--execution-id", required=True)
    parser.add_argument("--steps", type=int, default=8)
    parser.add_argument("--work-dir", type=Path, required=True)
    parser.add_argument("--publish-dir", type=Path)
    parser.add_argument("--base-data", type=Path)
    parser.add_argument("--initialization-time")
    parser.add_argument(
        "--upstream",
        type=Path,
        default=Path.home() / "Library/Caches/forecast-engine/weathernext",
    )
    args = parser.parse_args()
    if args.mode == "snapshot" and args.initialization_time is None:
        parser.error("--mode snapshot requires --initialization-time")
    if args.mode != "snapshot" and args.publish_dir is None:
        parser.error("--publish-dir is required for forecasts")
    if not 1 <= args.steps <= 40:
        raise SystemExit("--steps must be between 1 and 40")
    execution_id = re.sub(r"[^A-Za-z0-9-]", "", args.execution_id)[:8]
    if not execution_id:
        raise SystemExit("--execution-id must contain letters or numbers")

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
    from forecast_engine.ingest.era5t import (
        latest_available,
        prepare_graphcast_small,
        retrieve_pair,
    )

    args.work_dir.mkdir(parents=True, exist_ok=True)
    if args.mode == "inference" and (args.base_data is None or args.initialization_time is None):
        raise SystemExit("Inference-only mode requires --base-data and --initialization-time")
    initialization = (
        datetime.fromisoformat(args.initialization_time).astimezone(UTC)
        if args.initialization_time else latest_available()
    )
    timestamp = initialization.isoformat().replace("+00:00", "Z")
    snapshot_dir = args.work_dir / initialization.strftime("%Y%m%dT%H%MZ")
    prepared = args.base_data.resolve() if args.mode == "inference" else snapshot_dir / "prepared-graphcast-small-1deg.nc"
    cluster_action = None if args.mode == "snapshot" else coordinate_snapshot(
        initialization, args.execution_id, args.mode == "inference",
    )
    reuse = prepared.is_file() and prepared.stat().st_size > 0
    if (args.mode == "inference" or cluster_action == "reuse") and not reuse:
        raise SystemExit(f"Reusable base data does not exist: {prepared}")

    emit({"type": "metadata", "initializationTime": timestamp, "inputAction": "reuse" if reuse else "download"})
    print(f"ERA5 source initialization: {timestamp}", flush=True)
    if reuse:
        emit({"type": "stage", "stage": "download", "status": "skipped"})
        emit({"type": "stage", "stage": "preparation", "status": "skipped"})
        print(f"Reusing prepared ERA5 base data: {prepared}", flush=True)
    else:
        with TemporaryDirectory(prefix=".era5-download-", dir=args.work_dir) as pending:
            with stage("download"):
                source_files = retrieve_pair(initialization, Path(pending))
            with stage("preparation"):
                prepared_file = prepare_graphcast_small(initialization, Path(pending))
                snapshot_dir.mkdir(parents=True, exist_ok=True)
                for file in (*source_files, prepared_file):
                    os.replace(file, snapshot_dir / file.name)
    emit({"type": "metadata", "baseDataPath": str(prepared.resolve())})

    if args.mode == "snapshot":
        return

    from forecast_engine.publish import prune_published_runs, publish

    inference_runner = Path(__file__).with_name("run_era5t_graphcast_small_smoke.py")
    inference_environment = os.environ.copy()
    select_nvidia_device(args.compute_device, inference_environment)
    jax_platform = {
        "cpu": "cpu",
        "gpu_l4": "cuda",
        "gpu_rtx_pro_4500": "cuda",
        "gpu_amd": "rocm",
    }[args.compute_device]
    inference_environment["JAX_PLATFORMS"] = jax_platform
    if args.compute_device == "gpu_amd":
        inference_environment.setdefault("LLVM_PATH", "/opt/rocm/llvm")
    print(
        f"Requested compute target: {args.compute_device} · JAX platform: {jax_platform}",
        flush=True,
    )
    run_id = (
        f"{initialization.strftime('%Y-%m-%dT%H-%M-%SZ')}"
        f"-era5t-graphcast-small-{args.steps}frame-{execution_id}"
    )
    with TemporaryDirectory(prefix=".inference-", dir=args.work_dir) as pending:
        native = Path(pending) / "forecast.nc"
        with stage("inference"):
            ensure_upstream(args.upstream)
            try:
                subprocess.run(
                    [
                        sys.executable,
                        str(inference_runner),
                        "--steps",
                        str(args.steps),
                        "--compute-device",
                        args.compute_device,
                        "--input",
                        str(prepared),
                        "--output",
                        str(native),
                        "--upstream",
                        str(args.upstream),
                    ],
                    check=True,
                    env=inference_environment,
                )
            except subprocess.CalledProcessError as error:
                raise SystemExit(
                    f"Inference process failed for {args.compute_device} (exit {error.returncode})."
                ) from None

        with stage("publish"):
            run_dir = publish(native, args.publish_dir, initialization, run_id, initialization_state=prepared)
            prune_published_runs(args.publish_dir, keep=run_dir.name)

    emit(
        {
            "type": "metadata",
            "runId": run_id,
            "runDir": str(run_dir.resolve()),
        }
    )
    print(f"Published UI run: {run_dir}", flush=True)


def terminate(signum: int, _frame: object) -> None:
    raise SystemExit(128 + signum)


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, terminate)
    main()
