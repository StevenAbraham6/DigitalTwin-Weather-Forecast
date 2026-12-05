from __future__ import annotations

import numpy as np
import xarray as xr

from forecast_engine.transform.grid import (
    canonical_global,
    latitude_name,
    longitude_name,
    select_lead,
)

# GraphCast pressure levels (hPa), grouped for display.
CLOUD_BANDS = (
    ("Low", 850, 1000),
    ("Middle", 500, 700),
    ("High", 150, 400),
)
CLOUD_INPUTS = (
    "temperature", "specific_humidity", "geopotential",
    "u_component_of_wind", "v_component_of_wind",
)
SURFACE_HEIGHT = "geopotential_at_surface"


def supports_clouds(dataset: xr.Dataset) -> bool:
    if "level" not in dataset.coords or dataset["level"].dims != ("level",):
        return False
    levels = dataset["level"].values
    return all(
        name in dataset and "level" in dataset[name].dims for name in CLOUD_INPUTS
    ) and all(
        np.any((levels >= bottom) & (levels <= top)) for _, bottom, top in CLOUD_BANDS
    )


def estimate_cloud_fields(
    dataset: xr.Dataset, lead: int, terrain: xr.DataArray
) -> dict[str, xr.DataArray]:
    state = canonical_global(select_lead(dataset[list(CLOUD_INPUTS)], lead).squeeze(drop=True))
    levels = dataset["level"]
    lat, lon = latitude_name(state), longitude_name(state)
    terrain = canonical_global(terrain).rename({
        source: target
        for source, target in ((latitude_name(terrain), lat), (longitude_name(terrain), lon))
        if source != target
    })
    # Compute saturation over liquid and ice, with a smooth transition in the
    # mixed-phase range. GraphCast temperature is in K and humidity in kg/kg.
    temperature = state["temperature"].clip(150.0, 350.0) - 273.15
    water = 611.2 * np.exp(17.67 * temperature / (temperature + 243.5))
    ice = 611.2 * np.exp(22.46 * temperature / (temperature + 272.62))
    liquid = ((temperature + 23.0) / 23.0).clip(0, 1) ** 2
    saturation = liquid * water + (1 - liquid) * ice
    humidity = state["specific_humidity"].clip(0, 1)
    vapor = humidity * levels * 100 / (0.622 + 0.378 * humidity)
    relative_humidity = (vapor / saturation).clip(0, 1)

    # Sundqvist-type estimate with a pressure-dependent threshold. Use the
    # published SimCloud profile and take the maximum overlap within each band.
    # https://doi.org/10.5194/gmd-14-2801-2021, section 2.2.1
    threshold = xr.DataArray(
        np.interp(levels.values, [200, 700, 1000], [0.99, 0.85, 0.95]),
        coords={"level": levels},
        dims="level",
    )
    fraction = (1 - ((1 - relative_humidity) / (1 - threshold)) ** 0.5).clip(0, 1)
    fraction = fraction.where(state["geopotential"] >= terrain, 0)
    fields: dict[str, xr.DataArray] = {}
    for band, minimum, maximum in CLOUD_BANDS:
        indices = np.flatnonzero((levels.values >= minimum) & (levels.values <= maximum))
        band_fraction = fraction.isel(level=indices)
        fields[f"cloud{band}"] = band_fraction.max("level").transpose(lat, lon)
        weights = band_fraction.fillna(0) ** 2
        above_terrain = state["geopotential"].isel(level=indices) >= terrain
        for component, name in (("U", "u_component_of_wind"), ("V", "v_component_of_wind")):
            # The cloudiest levels contribute most to the movement of this band.
            wind = state[name].isel(level=indices).where(above_terrain)
            fields[f"cloud{band}{component}"] = (
                wind.weighted(weights).mean("level").fillna(wind.mean("level"))
                .fillna(0).transpose(lat, lon)
            )
    return fields
