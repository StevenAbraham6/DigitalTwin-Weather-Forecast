from datetime import datetime, timedelta, timezone
import importlib.util
from pathlib import Path

import numpy as np
import pytest
import xarray as xr

spec = importlib.util.spec_from_file_location('uploaded_snapshot', Path(__file__).resolve().parents[1] / 'scripts' / 'prepare_uploaded_snapshot.py')
upload = importlib.util.module_from_spec(spec)
spec.loader.exec_module(upload)


def surface():
    times = np.arange(np.datetime64('2026-10-29T12'), np.datetime64('2026-10-30T01'), np.timedelta64(1, 'h'))
    lat = np.arange(90, -91, -1)
    lon = np.arange(360)
    data = np.broadcast_to(np.float32(0), (len(times), len(lat), len(lon)))
    return xr.Dataset({name: (('valid_time', 'latitude', 'longitude'), data) for name in ('t2m', 'tp')}, coords={'valid_time': times, 'latitude': lat, 'longitude': lon})


def test_upload_validation_reports_missing_hours_and_variables():
    ds = surface()
    init = datetime(2026, 10, 30, tzinfo=timezone.utc)
    times = [init - timedelta(hours=h) for h in (6, 0)]
    upload.validate(ds, 'Single-level file', ['t2m', 'tp'], times)
    with pytest.raises(ValueError, match='missing variables: msl'):
        upload.validate(ds, 'Single-level file', ['msl'], times)
    with pytest.raises(ValueError, match='2026-10-29 18:00'):
        upload.validate(ds.isel(valid_time=[0, -1]), 'Single-level file', ['tp'], times)


def test_upload_validation_rejects_incomplete_grid():
    ds = surface().isel(longitude=slice(0, 200))
    with pytest.raises(ValueError, match='regular global'):
        upload.validate(ds, 'Single-level file', ['tp'], [])
