from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
from typing import Literal

import numpy as np
import numpy.typing as npt
import xarray as xr

from forecast_engine.publish.clouds import (
    CLOUD_BANDS,
    SURFACE_HEIGHT,
    estimate_cloud_fields,
    supports_clouds,
)
from forecast_engine.transform.grid import canonical_global, select_lead


@dataclass(frozen=True)
class LayerSpec:
    id: str
    variable: str
    label: str
    units: str
    ui_field: str
    ui_units: str
    ui_label: str
    kind: Literal["scalar", "vector_component", "derived_display"] = "scalar"


SPECS = (
    LayerSpec("temperature", "2m_temperature", "2 m temperature", "K", "temperature", "C", "Temperature"),
    LayerSpec("rain", "total_precipitation_6hr", "Total precipitation (6 h)", "m", "rain", "mm per 6 h", "Rain"),
    LayerSpec("pressure", "mean_sea_level_pressure", "Mean sea-level pressure", "Pa", "pressure", "hPa", "Pressure"),
    LayerSpec("wind_u", "10m_u_component_of_wind", "10 m eastward wind", "m s-1", "windU", "m s-1", "Eastward wind", "vector_component"),
    LayerSpec("wind_v", "10m_v_component_of_wind", "10 m northward wind", "m s-1", "windV", "m s-1", "Northward wind", "vector_component"),
)

CLOUD_SPECS = tuple(
    spec
    for band, _, _ in CLOUD_BANDS
    for spec in (
        LayerSpec(
            f"cloud_{band.lower()}",
            "temperature,specific_humidity,geopotential,geopotential_at_surface",
            f"Estimated {band.lower()} cloud cover",
            "1",
            f"cloud{band}",
            "1",
            f"Estimated {band.lower()} cloud cover",
            "derived_display",
        ),
        LayerSpec(
            f"cloud_{band.lower()}_u",
            "u_component_of_wind",
            f"{band} cloud layer eastward wind",
            "m s-1", f"cloud{band}U", "m s-1", f"{band} cloud layer eastward wind",
            "vector_component",
        ),
        LayerSpec(
            f"cloud_{band.lower()}_v",
            "v_component_of_wind",
            f"{band} cloud layer northward wind",
            "m s-1", f"cloud{band}V", "m s-1", f"{band} cloud layer northward wind",
            "vector_component",
        ),
    )
)


def available_specs(dataset: xr.Dataset) -> list[LayerSpec]:
    return [spec for spec in SPECS if spec.variable in dataset.data_vars]


def layer_field(dataset: xr.Dataset, spec: LayerSpec, lead: int) -> xr.DataArray:
    return select_lead(dataset[spec.variable], lead).squeeze(drop=True)


def available_cloud_specs(predictions: xr.Dataset, initialization: xr.Dataset) -> tuple[LayerSpec, ...]:
    if SURFACE_HEIGHT in initialization and supports_clouds(predictions) and supports_clouds(initialization):
        return CLOUD_SPECS
    return ()


def surface_values(
    source: xr.Dataset,
    specs: list[LayerSpec],
    lead: int,
    terrain: xr.DataArray | None,
) -> Iterator[tuple[LayerSpec, npt.NDArray[np.float32]]]:
    clouds = estimate_cloud_fields(source, lead, terrain) if terrain is not None else {}
    for spec in specs:
        field = clouds.get(spec.ui_field)
        if field is None:
            field = canonical_global(layer_field(source, spec, lead))
        yield spec, ui_values(field, spec)


def ui_values(da: xr.DataArray, spec: LayerSpec) -> npt.NDArray[np.float32]:
    values = np.asarray(da.values, dtype=np.float32)
    if spec.ui_field == "temperature":
        return values - np.float32(273.15)
    if spec.ui_field == "rain":
        return np.maximum(values * np.float32(1000.0), np.float32(0.0))
    if spec.ui_field == "pressure":
        return values / np.float32(100.0)
    return values
