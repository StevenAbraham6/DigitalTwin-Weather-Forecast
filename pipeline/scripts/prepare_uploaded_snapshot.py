"""Validate and prepare two manually downloaded CDS inputs for one snapshot."""
from __future__ import annotations
import argparse
import shutil
import sys
import tempfile
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import xarray as xr

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'src'))
from forecast_engine.ingest.era5t import PRESSURE_LEVELS, prepare_graphcast_small


def open_input(path: Path, temp: Path) -> xr.Dataset:
    if not zipfile.is_zipfile(path):
        return xr.open_dataset(path)
    datasets = []
    with zipfile.ZipFile(path) as archive:
        members = [m for m in archive.infolist() if m.filename.lower().endswith('.nc') and not m.is_dir()]
        if not members or len(members) > 10 or sum(m.file_size for m in members) > 20 * 1024**3:
            raise ValueError('ZIP must contain at most 10 NetCDF files totaling no more than 20 GB.')
        for i, member in enumerate(members):
            dest = temp / f'{path.name}-{i}.nc'
            with archive.open(member) as source, dest.open('wb') as target:
                shutil.copyfileobj(source, target, length=1024 * 1024)
            datasets.append(xr.open_dataset(dest))
    return xr.merge(datasets, compat='no_conflicts', join='exact')


def validate(ds, label, variables, times, pressure=False):
    missing = sorted(set(variables) - set(ds.data_vars))
    if missing:
        raise ValueError(f'{label}: missing variables: {", ".join(missing)}.')
    for coord in ('valid_time', 'latitude', 'longitude'):
        if coord not in ds.coords or ds[coord].ndim != 1:
            raise ValueError(f'{label}: missing or invalid {coord} coordinate.')
    values = ds.valid_time.values.astype('datetime64[ns]')
    if len(np.unique(values)) != len(values):
        raise ValueError(f'{label}: duplicate timestamps.')
    available = set(values.tolist())
    absent = [t for t in times if np.datetime64(t.replace(tzinfo=None), 'ns').tolist() not in available]
    if absent:
        raise ValueError(f'{label}: missing UTC times: {", ".join(t.strftime("%Y-%m-%d %H:%M") for t in absent)}.')
    required_dims = {'valid_time', 'latitude', 'longitude'} | ({'pressure_level'} if pressure else set())
    for variable in variables:
        if not required_dims.issubset(ds[variable].dims):
            raise ValueError(f'{label}: {variable} is missing required dimensions.')
    lat = ds.latitude.values
    lon = ds.longitude.values
    if len(lat) < 181 or len(lon) < 360 or not np.all(np.diff(lat) < 0) or not np.all(np.diff(lon) > 0) or not np.isclose(lat[0], 90) or not np.isclose(lat[-1], -90) or not np.isclose(lon[0], 0) or not np.isclose(lon[-1] + (lon[1]-lon[0]), 360) or not np.allclose(np.diff(lat), lat[1]-lat[0]) or not np.allclose(np.diff(lon), lon[1]-lon[0]):
        raise ValueError(f'{label}: expected a regular global latitude/longitude grid from 90 to -90 and 0 to 360 degrees.')
    if pressure:
        if 'pressure_level' not in ds.coords:
            raise ValueError('Pressure file: missing pressure levels.')
        missing_levels = sorted(set(PRESSURE_LEVELS) - set(ds.pressure_level.values.tolist()))
        if missing_levels:
            raise ValueError(f'Pressure file: missing pressure levels: {missing_levels}.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('date')
    parser.add_argument('pressure')
    parser.add_argument('surface')
    parser.add_argument('work_dir')
    args = parser.parse_args()
    init = datetime.fromisoformat(args.date).replace(tzinfo=timezone.utc)
    states = [init - timedelta(hours=6), init]
    hours = [init - timedelta(hours=12-i) for i in range(13)]
    root = Path(args.work_dir) / init.strftime('%Y%m%dT%H%MZ')
    root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.work_dir) as temp:
        pressure = open_input(Path(args.pressure), Path(temp))
        surface = open_input(Path(args.surface), Path(temp))
        validate(pressure, 'Pressure file', ['t','z','u','v','w','q'], states, True)
        validate(surface, 'Single-level file', ['t2m','msl','u10','v10','z','lsm','tp'], hours)
        if not np.array_equal(pressure.latitude.values, surface.latitude.values) or not np.array_equal(pressure.longitude.values, surface.longitude.values):
            raise ValueError('The pressure and single-level files use different grids.')
        print('preparing', flush=True)
        date_index = [np.datetime64(t.replace(tzinfo=None)) for t in states]
        rain_index = [np.datetime64(t.replace(tzinfo=None)) for t in hours]
        pressure[['t','z','u','v','w','q']].sel(valid_time=date_index, pressure_level=list(PRESSURE_LEVELS)).to_netcdf(root / 'pressure.nc')
        surface[['t2m','msl','u10','v10','z','lsm']].sel(valid_time=date_index).to_netcdf(root / 'surface.nc')
        surface[['tp']].sel(valid_time=rain_index).to_netcdf(root / 'precipitation-hourly.nc')
        prepared = prepare_graphcast_small(init, Path(args.work_dir))
        with xr.open_dataset(prepared) as result:
            for name in result.data_vars:
                if not np.isfinite(result[name].values).all():
                    raise ValueError(f'Prepared snapshot: {name} contains missing or invalid values.')
    print('done', flush=True)

if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr, flush=True)
        sys.exit(1)
