"""NVIDIA model selection must respect the job and the existing visibility mask."""
import importlib.util
import subprocess
from pathlib import Path
from unittest.mock import patch

import pytest

spec = importlib.util.spec_from_file_location(
    "run_admin_pipeline", Path(__file__).parents[1] / "scripts" / "run_admin_pipeline.py"
)
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


@patch.object(runner.subprocess, "run")
def test_selects_requested_model_and_respects_visibility(run):
    run.return_value = subprocess.CompletedProcess([], 0, stdout=(
        "0, GPU-l4, NVIDIA L4\n1, GPU-pro, NVIDIA RTX PRO 4500 Blackwell Server Edition\n"
    ))
    environment = {}
    runner.select_nvidia_device("gpu_rtx_pro_4500", environment)
    assert environment["CUDA_VISIBLE_DEVICES"] == "GPU-pro"
    environment = {"CUDA_VISIBLE_DEVICES": "0"}
    with pytest.raises(RuntimeError, match="not found"):
        runner.select_nvidia_device("gpu_rtx_pro_4500", environment)
    runner.select_nvidia_device("gpu_l4", environment)
    assert environment["CUDA_VISIBLE_DEVICES"] == "GPU-l4"


@patch.object(runner.subprocess, "run", side_effect=FileNotFoundError("nvidia-smi"))
def test_missing_nvidia_smi_fails_clearly(run):
    with pytest.raises(RuntimeError, match="nvidia-smi"):
        runner.select_nvidia_device("gpu_rtx_pro_4500", {})
