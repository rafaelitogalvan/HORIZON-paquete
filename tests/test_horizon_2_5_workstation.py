# tests/test_horizon_2_5_workstation.py · Verificación de exportadores MAT/PDF vectorial y herramientas científicas
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p3_dashboard.modules.exporters import (
    build_horizon_mat_bytes,
    svg_to_vector_pdf_bytes,
    compare_ab_configurations,
    initial_conditions_study,
    probe_boundary_transitions,
)
from p3_dashboard.backend.api_fastapi import SimulationParams, app


def _default_params():
    return SimulationParams().model_dump()


def test_mat_level5_binary_writer():
    p = _default_params()
    raw = build_horizon_mat_bytes(p)
    assert raw.startswith(b"MATLAB 5.0 MAT-file")
    assert len(raw) > 2000
    version_word, endian_bytes = struct.unpack("<H2s", raw[124:128])
    assert version_word == 0x0100
    assert endian_bytes == b"IM"
    # Verificar primer tag miMATRIX (=14) en desplazamiento 128
    dtype, nbytes = struct.unpack("<II", raw[128:136])
    assert dtype == 14
    assert nbytes > 0
    assert b"t_s" in raw
    assert b"M_v0_tramos_dB" in raw
    print("[OK] test_mat_level5_binary_writer: encabezado MAT v5 y matrices verificadas")


def test_svg_to_vector_pdf():
    sample_svg = """<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <rect x="0" y="0" width="800" height="500" fill="#ffffff"/>
      <g transform="translate(50, 40)">
        <line x1="0" y1="0" x2="400" y2="0" stroke="#64748b" stroke-width="1"/>
        <path d="M 0 100 L 150 40 C 200 20 260 60 320 80 Z" fill="#e6f0f7" stroke="#0d2b45" stroke-width="2"/>
        <circle cx="150" cy="40" r="4" fill="#a2142f"/>
        <text x="150" y="25" font-size="12" text-anchor="middle" fill="#0f172a">M_min = 0.01 dB</text>
      </g>
    </svg>"""
    pdf = svg_to_vector_pdf_bytes(sample_svg)
    assert pdf.startswith(b"%PDF-1.4")
    assert pdf.strip().endswith(b"%%EOF")
    assert b"/Helvetica" in pdf
    assert b"M_min = 0.01 dB" in pdf
    assert b"\x89PNG" not in pdf
    print("[OK] test_svg_to_vector_pdf: PDF 1.4 estrictamente vectorial generado")


def test_compare_ab_and_initial_conditions():
    p_a = _default_params()
    p_b = _default_params()
    p_b["b"] = 0.60
    comp = compare_ab_configurations(p_a, p_b)
    assert comp["summary"]["delta_M_min_dB"] > 14.0
    assert len(comp["t_s"]) == len(comp["diff_M_dB"])

    ic = initial_conditions_study(p_a, x0_list=[0.05, 0.5, 0.95], p0_list=[0.0, 6.0, 12.0])
    assert len(ic["v0_trajectories"]) == 3
    assert len(ic["v1_trajectories"]) == 3
    # Contracción fuerte en v0: rho = exp(-4/0.25) < 1e-6 -> x_end casi idénticos
    ends = [tr["x_end"] for tr in ic["v0_trajectories"]]
    assert max(ends) - min(ends) < 1e-5
    print("[OK] test_compare_ab_and_initial_conditions: deltas A/B y contracción x(0), p0 verificados")


def test_boundary_probe_flip_and_service():
    p = _default_params()
    probe_flip = probe_boundary_transitions(p, "FR-06", delta=0.4)
    assert probe_flip["param_key"] == "K"
    sides = probe_flip["sides"]
    assert sides[0]["period"] == 1
    assert sides[2]["period"] == 2
    assert sides[2]["deriv_fp"] < -1.0

    probe_svc = probe_boundary_transitions(p, "FR-03", delta=0.05)
    assert probe_svc["param_key"] == "b"
    assert probe_svc["sides"][0]["M_min_v0_dB"] < 0.0
    assert probe_svc["sides"][2]["M_min_v0_dB"] > 0.0
    print("[OK] test_boundary_probe_flip_and_service: transición bilateral FR-06 y FR-03 verificada")


def test_workstation_routes_registered():
    paths = {getattr(r, "path", "") for r in app.routes}
    expected = {
        "/api/export/mat",
        "/api/export/figure-pdf",
        "/api/compare-configs",
        "/api/initial-conditions",
        "/api/ms/boundary-probe",
    }
    assert expected.issubset(paths), f"Faltan rutas: {expected - paths}"
    print("[OK] test_workstation_routes_registered: 5 endpoints nuevos registrados en FastAPI")


if __name__ == "__main__":
    test_mat_level5_binary_writer()
    test_svg_to_vector_pdf()
    test_compare_ab_and_initial_conditions()
    test_boundary_probe_flip_and_service()
    test_workstation_routes_registered()
    print("\n[PASS] test_horizon_2_5_workstation.py: TODAS LAS PRUEBAS APROBADAS")
