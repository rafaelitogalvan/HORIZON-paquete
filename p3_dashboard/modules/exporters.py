# p3_dashboard/modules/exporters.py · Exportadores MATLAB (.mat v5), PDF vectorial (SVG->PDF) y utilidades de frontera/comparación
from __future__ import annotations

import math
import re
import struct
import time
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional, Tuple

from p1_modelo.models.v0 import simulate_v0, holgura, input_piecewise
from p1_modelo.models.v1 import simulate_v1
from p1_modelo.models.lit_itur_p526 import simulate_itur
from p3_dashboard.modules.experimental_lab import compute_four_states
from p3_dashboard.modules.advanced_ms_analysis import operating_boundaries_analysis


# ---------------------------------------------------------------------------
# 1. Exportador binario MATLAB Level 5 (.mat) sin dependencias externas
# ---------------------------------------------------------------------------

_MI_INT8 = 1
_MI_INT32 = 5
_MI_UINT32 = 6
_MI_DOUBLE = 9
_MI_MATRIX = 14
_MX_DOUBLE_CLASS = 6


def _pad8(data: bytes) -> bytes:
    rem = len(data) % 8
    return data if rem == 0 else data + b"\x00" * (8 - rem)


def _mat_element(dtype: int, payload: bytes) -> bytes:
    # Etiqueta estándar de 8 bytes: uint32 type + uint32 num_bytes
    header = struct.pack("<II", dtype, len(payload))
    return header + _pad8(payload)


def _encode_mat_matrix(name: str, values: List[float], rows: int = 1, cols: Optional[int] = None) -> bytes:
    safe_name = re.sub(r"[^A-Za-z0-9_]", "_", name)[:63]
    if not safe_name or not safe_name[0].isalpha():
        safe_name = "var_" + safe_name
    if cols is None:
        cols = len(values)
    # Array flags (2 uint32): class = mxDOUBLE_CLASS (6), flags = 0
    flags_chunk = _mat_element(_MI_UINT32, struct.pack("<II", _MX_DOUBLE_CLASS, 0))
    dims_chunk = _mat_element(_MI_INT32, struct.pack("<ii", rows, cols))
    name_bytes = safe_name.encode("ascii", errors="ignore")
    name_chunk = _mat_element(_MI_INT8, name_bytes)
    double_bytes = struct.pack(f"<{len(values)}d", *[float(v) if math.isfinite(v) else 0.0 for v in values])
    data_chunk = _mat_element(_MI_DOUBLE, double_bytes)
    body = flags_chunk + dims_chunk + name_chunk + data_chunk
    return struct.pack("<II", _MI_MATRIX, len(body)) + body


def build_horizon_mat_bytes(
    params: Dict[str, float],
    variables: Optional[Dict[str, List[float]]] = None,
) -> bytes:
    """Genera un archivo binario MATLAB Level 5 (.mat) legible con load()."""
    desc = f"MATLAB 5.0 MAT-file, Platform: HORIZON-RF, Created on: {time.strftime('%Y-%m-%d %H:%M:%S')}".encode("ascii")
    header_txt = desc[:116].ljust(116, b" ")
    subsys_offset = b"\x00" * 8
    header = header_txt + subsys_offset + struct.pack("<H", 0x0100) + b"IM"

    chunks: List[bytes] = []
    # Guardar todos los parámetros escalares
    for k, v in params.items():
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            chunks.append(_encode_mat_matrix(f"param_{k}", [float(v)], 1, 1))

    if variables:
        for var_name, arr in variables.items():
            if arr:
                chunks.append(_encode_mat_matrix(var_name, [float(x) for x in arr], 1, len(arr)))
    else:
        pw = simulate_v0(params, lens="piecewise")
        sm = simulate_v0(params, lens="smooth")
        ln = simulate_v0(params, lens="linear")
        it = simulate_itur(params)
        v1 = simulate_v1(params)
        chunks.append(_encode_mat_matrix("t_s", pw["t"], 1, len(pw["t"])))
        chunks.append(_encode_mat_matrix("h_m", pw["h"], 1, len(pw["h"])))
        chunks.append(_encode_mat_matrix("u_lin", pw["u"], 1, len(pw["u"])))
        chunks.append(_encode_mat_matrix("x_lin", pw["x"], 1, len(pw["x"])))
        chunks.append(_encode_mat_matrix("M_v0_tramos_dB", pw["M"], 1, len(pw["M"])))
        chunks.append(_encode_mat_matrix("M_v0_suave_dB", sm["M"], 1, len(sm["M"])))
        chunks.append(_encode_mat_matrix("M_v0_lineal_dB", ln["M"], 1, len(ln["M"])))
        chunks.append(_encode_mat_matrix("M_itur_dB", it["M"], 1, len(it["M"])))
        chunks.append(_encode_mat_matrix("k_apc", [float(k) for k in v1["k"]], 1, len(v1["k"])))
        chunks.append(_encode_mat_matrix("p_apc_dB", v1["p_tx"], 1, len(v1["p_tx"])))
        chunks.append(_encode_mat_matrix("M_apc_ciclo_dB", v1["M_cycle"], 1, len(v1["M_cycle"])))

    return header + b"".join(chunks)


# ---------------------------------------------------------------------------
# 2. Conversor SVG vectorial (Plotly) -> PDF vectorial 1.4
# ---------------------------------------------------------------------------

def _parse_color(raw: Optional[str]) -> Optional[Tuple[float, float, float]]:
    if not raw or raw in ("none", "transparent"):
        return None
    s = raw.strip().lower()
    if s.startswith("#"):
        hx = s[1:]
        if len(hx) == 3:
            hx = "".join(c * 2 for c in hx)
        if len(hx) == 6:
            return (int(hx[0:2], 16) / 255.0, int(hx[2:4], 16) / 255.0, int(hx[4:6], 16) / 255.0)
    m = re.match(r"rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)", s)
    if m:
        return (
            max(0.0, min(1.0, float(m.group(1)) / 255.0)),
            max(0.0, min(1.0, float(m.group(2)) / 255.0)),
            max(0.0, min(1.0, float(m.group(3)) / 255.0)),
        )
    named = {
        "white": (1.0, 1.0, 1.0),
        "black": (0.0, 0.0, 0.0),
        "red": (0.8, 0.1, 0.1),
        "blue": (0.0, 0.45, 0.74),
    }
    return named.get(s)


def _parse_style(style_str: Optional[str]) -> Dict[str, str]:
    out: Dict[str, str] = {}
    if not style_str:
        return out
    for part in style_str.split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            out[k.strip().lower()] = v.strip()
    return out


def _mul_matrix(m1: Tuple[float, float, float, float, float, float], m2: Tuple[float, float, float, float, float, float]) -> Tuple[float, float, float, float, float, float]:
    a1, b1, c1, d1, e1, f1 = m1
    a2, b2, c2, d2, e2, f2 = m2
    return (
        a1 * a2 + c1 * b2,
        b1 * a2 + d1 * b2,
        a1 * c2 + c1 * d2,
        b1 * c2 + d1 * d2,
        a1 * e2 + c1 * f2 + e1,
        b1 * e2 + d1 * f2 + f1,
    )


def _parse_transform(tr: Optional[str]) -> Tuple[float, float, float, float, float, float]:
    cur = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)
    if not tr:
        return cur
    for fn, args_str in re.findall(r"([a-zA-Z]+)\(([^)]*)\)", tr):
        nums = [float(x) for x in re.findall(r"[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?", args_str)]
        fn_l = fn.lower()
        if fn_l == "translate" and len(nums) >= 1:
            tx = nums[0]
            ty = nums[1] if len(nums) > 1 else 0.0
            cur = _mul_matrix(cur, (1.0, 0.0, 0.0, 1.0, tx, ty))
        elif fn_l == "scale" and len(nums) >= 1:
            sx = nums[0]
            sy = nums[1] if len(nums) > 1 else sx
            cur = _mul_matrix(cur, (sx, 0.0, 0.0, sy, 0.0, 0.0))
        elif fn_l == "matrix" and len(nums) == 6:
            cur = _mul_matrix(cur, (nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]))
        elif fn_l == "rotate" and len(nums) >= 1:
            ang = math.radians(nums[0])
            ca, sa = math.cos(ang), math.sin(ang)
            if len(nums) >= 3:
                cx, cy = nums[1], nums[2]
                cur = _mul_matrix(cur, (1.0, 0.0, 0.0, 1.0, cx, cy))
                cur = _mul_matrix(cur, (ca, sa, -sa, ca, 0.0, 0.0))
                cur = _mul_matrix(cur, (1.0, 0.0, 0.0, 1.0, -cx, -cy))
            else:
                cur = _mul_matrix(cur, (ca, sa, -sa, ca, 0.0, 0.0))
    return cur


def _apply_pt(m: Tuple[float, float, float, float, float, float], x: float, y: float, page_h: float) -> Tuple[float, float]:
    sx = m[0] * x + m[2] * y + m[4]
    sy = m[1] * x + m[3] * y + m[5]
    return (sx, page_h - sy)


def _pdf_escape(txt: str) -> str:
    # Codificar en WinAnsi/Latin1 seguro para Helvetica estándar PDF
    raw = txt.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    # Reemplazar subíndices Unicode frecuentes por texto limpio legible
    subs = {"₀": "0", "₁": "1", "₂": "2", "ₛ": "s", "ᵣ": "r", "ₘ": "m", "ₐ": "a", "ᵢ": "i", "ₙ": "n", "ₓ": "x", "ₖ": "k", "−": "-", "×": "x"}
    for k, v in subs.items():
        raw = raw.replace(k, v)
    return raw.encode("latin-1", errors="replace").decode("latin-1")


_PATH_TOK_RE = re.compile(r"([MmLlHhVvCcQqTtAaZz])|([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)")


def _emit_svg_path(
    d_attr: str,
    mat: Tuple[float, float, float, float, float, float],
    page_h: float,
    fill_rgb: Optional[Tuple[float, float, float]],
    stroke_rgb: Optional[Tuple[float, float, float]],
    stroke_w: float,
) -> List[str]:
    tokens = [m.group(1) or m.group(2) for m in _PATH_TOK_RE.finditer(d_attr)]
    if not tokens:
        return []
    ops: List[str] = []
    if fill_rgb:
        ops.append(f"{fill_rgb[0]:.3f} {fill_rgb[1]:.3f} {fill_rgb[2]:.3f} rg")
    if stroke_rgb:
        ops.append(f"{stroke_rgb[0]:.3f} {stroke_rgb[1]:.3f} {stroke_rgb[2]:.3f} RG {max(0.25, stroke_w):.2f} w")

    idx = 0
    cmd = "M"
    cx = cy = sx = sy = 0.0
    n = len(tokens)
    has_subpath = False

    def next_f() -> float:
        nonlocal idx
        val = float(tokens[idx])
        idx += 1
        return val

    while idx < n:
        tok = tokens[idx]
        if tok.isalpha():
            cmd = tok
            idx += 1
            if cmd in ("Z", "z"):
                if has_subpath:
                    ops.append("h")
                    cx, cy = sx, sy
                continue
        if idx >= n:
            break
        if cmd in ("M", "m"):
            x, y = next_f(), next_f()
            if cmd == "m":
                x, y = cx + x, cy + y
            cx, cy = x, y
            sx, sy = x, y
            px, py = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{px:.2f} {py:.2f} m")
            has_subpath = True
            cmd = "L" if cmd == "M" else "l"
        elif cmd in ("L", "l"):
            x, y = next_f(), next_f()
            if cmd == "l":
                x, y = cx + x, cy + y
            cx, cy = x, y
            px, py = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{px:.2f} {py:.2f} l")
            has_subpath = True
        elif cmd in ("H", "h"):
            x = next_f()
            if cmd == "h":
                x += cx
            cx = x
            px, py = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{px:.2f} {py:.2f} l")
            has_subpath = True
        elif cmd in ("V", "v"):
            y = next_f()
            if cmd == "v":
                y += cy
            cy = y
            px, py = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{px:.2f} {py:.2f} l")
            has_subpath = True
        elif cmd in ("C", "c"):
            x1, y1, x2, y2, x, y = next_f(), next_f(), next_f(), next_f(), next_f(), next_f()
            if cmd == "c":
                x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy
            cx, cy = x, y
            p1 = _apply_pt(mat, x1, y1, page_h)
            p2 = _apply_pt(mat, x2, y2, page_h)
            p3 = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{p1[0]:.2f} {p1[1]:.2f} {p2[0]:.2f} {p2[1]:.2f} {p3[0]:.2f} {p3[1]:.2f} c")
            has_subpath = True
        elif cmd in ("Q", "q"):
            x1, y1, x, y = next_f(), next_f(), next_f(), next_f()
            if cmd == "q":
                x1 += cx; y1 += cy; x += cx; y += cy
            cx, cy = x, y
            px, py = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{px:.2f} {py:.2f} l")
            has_subpath = True
        elif cmd in ("A", "a"):
            for _ in range(5):
                next_f()
            x, y = next_f(), next_f()
            if cmd == "a":
                x += cx; y += cy
            cx, cy = x, y
            px, py = _apply_pt(mat, cx, cy, page_h)
            ops.append(f"{px:.2f} {py:.2f} l")
            has_subpath = True
        else:
            idx += 1

    if not has_subpath:
        return []
    if fill_rgb and stroke_rgb:
        ops.append("B")
    elif fill_rgb:
        ops.append("f")
    elif stroke_rgb:
        ops.append("S")
    else:
        ops.append("n")
    return ops


def svg_to_vector_pdf_bytes(svg_text: str) -> bytes:
    """Convierte un SVG generado por Plotly en un PDF 1.4 estrictamente vectorial."""
    root = ET.fromstring(svg_text.strip())
    w_raw = root.attrib.get("width", "1000").replace("px", "")
    h_raw = root.attrib.get("height", "600").replace("px", "")
    vb = root.attrib.get("viewBox")
    width = float(w_raw) if w_raw.replace(".", "", 1).isdigit() else 1000.0
    height = float(h_raw) if h_raw.replace(".", "", 1).isdigit() else 600.0
    if vb:
        parts = [float(p) for p in re.split(r"[\s,]+", vb.strip()) if p]
        if len(parts) == 4 and parts[2] > 0 and parts[3] > 0:
            width, height = parts[2], parts[3]

    stream_lines: List[str] = ["1.000 1.000 1.000 rg", f"0 0 {width:.2f} {height:.2f} re f"]

    def walk(node: ET.Element, mat: Tuple[float, float, float, float, float, float], parent_style: Dict[str, str]) -> None:
        tag = node.tag.split("}")[-1].lower()
        if tag in ("defs", "clippath", "title", "desc"):
            return
        cur_mat = _mul_matrix(mat, _parse_transform(node.attrib.get("transform")))
        st = dict(parent_style)
        for k in ("fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "font-size", "text-anchor"):
            if k in node.attrib:
                st[k] = node.attrib[k]
        st.update(_parse_style(node.attrib.get("style")))

        opacity = float(st.get("opacity", "1") or 1)
        if opacity <= 0.01:
            return
        fill_op = float(st.get("fill-opacity", "1") or 1)
        stroke_op = float(st.get("stroke-opacity", "1") or 1)
        fill_rgb = _parse_color(st.get("fill")) if fill_op > 0.02 else None
        stroke_rgb = _parse_color(st.get("stroke")) if stroke_op > 0.02 else None
        stroke_w = float(re.sub(r"[^0-9.]", "", st.get("stroke-width", "1")) or "1")

        if tag == "rect":
            rx = float(node.attrib.get("x", "0"))
            ry = float(node.attrib.get("y", "0"))
            rw = float(node.attrib.get("width", "0"))
            rh = float(node.attrib.get("height", "0"))
            if rw > 0 and rh > 0 and (fill_rgb or stroke_rgb):
                p1 = _apply_pt(cur_mat, rx, ry, height)
                p2 = _apply_pt(cur_mat, rx + rw, ry, height)
                p3 = _apply_pt(cur_mat, rx + rw, ry + rh, height)
                p4 = _apply_pt(cur_mat, rx, ry + rh, height)
                if fill_rgb:
                    stream_lines.append(f"{fill_rgb[0]:.3f} {fill_rgb[1]:.3f} {fill_rgb[2]:.3f} rg")
                if stroke_rgb:
                    stream_lines.append(f"{stroke_rgb[0]:.3f} {stroke_rgb[1]:.3f} {stroke_rgb[2]:.3f} RG {max(0.25, stroke_w):.2f} w")
                stream_lines.append(
                    f"{p1[0]:.2f} {p1[1]:.2f} m {p2[0]:.2f} {p2[1]:.2f} l {p3[0]:.2f} {p3[1]:.2f} l {p4[0]:.2f} {p4[1]:.2f} l h "
                    + ("B" if fill_rgb and stroke_rgb else "f" if fill_rgb else "S")
                )
        elif tag == "line":
            x1 = float(node.attrib.get("x1", "0"))
            y1 = float(node.attrib.get("y1", "0"))
            x2 = float(node.attrib.get("x2", "0"))
            y2 = float(node.attrib.get("y2", "0"))
            if stroke_rgb:
                p1 = _apply_pt(cur_mat, x1, y1, height)
                p2 = _apply_pt(cur_mat, x2, y2, height)
                stream_lines.append(f"{stroke_rgb[0]:.3f} {stroke_rgb[1]:.3f} {stroke_rgb[2]:.3f} RG {max(0.25, stroke_w):.2f} w {p1[0]:.2f} {p1[1]:.2f} m {p2[0]:.2f} {p2[1]:.2f} l S")
        elif tag == "path" and node.attrib.get("d"):
            stream_lines.extend(_emit_svg_path(node.attrib["d"], cur_mat, height, fill_rgb, stroke_rgb, stroke_w))
        elif tag == "circle":
            cx = float(node.attrib.get("cx", "0"))
            cy = float(node.attrib.get("cy", "0"))
            r = float(node.attrib.get("r", "0"))
            if r > 0 and (fill_rgb or stroke_rgb):
                k = 0.55228475 * r
                d_circ = f"M {cx + r} {cy} C {cx + r} {cy + k} {cx + k} {cy + r} {cx} {cy + r} C {cx - k} {cy + r} {cx - r} {cy + k} {cx - r} {cy} C {cx - r} {cy - k} {cx - k} {cy - r} {cx} {cy - r} C {cx + k} {cy - r} {cx + r} {cy - k} {cx + r} {cy} Z"
                stream_lines.extend(_emit_svg_path(d_circ, cur_mat, height, fill_rgb, stroke_rgb, stroke_w))
        elif tag == "text":
            text_val = "".join(node.itertext()).strip()
            if text_val:
                tx = float(node.attrib.get("x", "0"))
                ty = float(node.attrib.get("y", "0"))
                fsize = float(re.sub(r"[^0-9.]", "", st.get("font-size", "11")) or "11")
                anchor = st.get("text-anchor", "start")
                approx_w = len(text_val) * fsize * 0.52
                if anchor == "middle":
                    tx -= approx_w * 0.5
                elif anchor == "end":
                    tx -= approx_w
                px, py = _apply_pt(cur_mat, tx, ty, height)
                col = fill_rgb or (0.06, 0.09, 0.16)
                stream_lines.append(f"BT /F1 {fsize:.1f} Tf {col[0]:.3f} {col[1]:.3f} {col[2]:.3f} rg 1 0 0 1 {px:.2f} {py:.2f} Tm ({_pdf_escape(text_val)}) Tj ET")
            return

        for child in node:
            walk(child, cur_mat, st)

    walk(root, (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), {})
    content_bytes = "\n".join(stream_lines).encode("latin-1", errors="replace")

    objs: List[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        f"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width:.2f} {height:.2f}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n".encode("ascii"),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
        f"5 0 obj\n<< /Length {len(content_bytes)} >>\nstream\n".encode("ascii") + content_bytes + b"\nendstream\nendobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: List[int] = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii"))
    return bytes(out)


# ---------------------------------------------------------------------------
# 3. Comparador A/B de configuraciones, condiciones iniciales y sonda de fronteras
# ---------------------------------------------------------------------------

def compare_ab_configurations(params_a: Dict[str, float], params_b: Dict[str, float]) -> Dict[str, Any]:
    """Compara cuantitativamente dos configuraciones completas A y B."""
    pw_a = simulate_v0(params_a, lens="piecewise")
    pw_b = simulate_v0(params_b, lens="piecewise")
    v1_a = simulate_v1(params_a)
    v1_b = simulate_v1(params_b)

    t_common = pw_a["t"]
    # Interpolar B sobre malla de A si difieren los períodos
    n_a = len(t_common)
    m_b_interp: List[float] = []
    t_b = pw_b["t"]
    m_b = pw_b["M"]
    for i, tval in enumerate(t_common):
        if len(t_b) == n_a and abs(t_b[i] - tval) < 1e-9:
            m_b_interp.append(m_b[i])
        else:
            t_q = min(max(tval, t_b[0]), t_b[-1])
            idx = 0
            while idx + 1 < len(t_b) and t_b[idx + 1] < t_q:
                idx += 1
            if idx + 1 < len(t_b) and t_b[idx + 1] > t_b[idx]:
                alpha = (t_q - t_b[idx]) / (t_b[idx + 1] - t_b[idx])
                m_b_interp.append(m_b[idx] + alpha * (m_b[idx + 1] - m_b[idx]))
            else:
                m_b_interp.append(m_b[idx])

    diff_m = [mb - ma for ma, mb in zip(pw_a["M"], m_b_interp)]
    return {
        "t_s": t_common,
        "M_a_dB": pw_a["M"],
        "M_b_dB": m_b_interp,
        "diff_M_dB": diff_m,
        "k_apc": v1_a["k"],
        "p_a_dB": v1_a["p_tx"],
        "p_b_dB": v1_b["p_tx"],
        "summary": {
            "M_min_a_dB": round(pw_a["M_min"], 4),
            "M_min_b_dB": round(pw_b["M_min"], 4),
            "delta_M_min_dB": round(pw_b["M_min"] - pw_a["M_min"], 4),
            "outage_a_s": round(pw_a["outage_duration_s"], 4),
            "outage_b_s": round(pw_b["outage_duration_s"], 4),
            "delta_outage_s": round(pw_b["outage_duration_s"] - pw_a["outage_duration_s"], 4),
            "p_final_a_dB": round(v1_a["p_final"], 4),
            "p_final_b_dB": round(v1_b["p_final"], 4),
            "M_eff_a_dB": round(v1_a["M_steady_min"], 4),
            "M_eff_b_dB": round(v1_b["M_steady_min"], 4),
        },
    }


def initial_conditions_study(
    params: Dict[str, float],
    x0_list: Optional[List[float]] = None,
    p0_list: Optional[List[float]] = None,
) -> Dict[str, Any]:
    """Evalúa trayectorias desde múltiples condiciones iniciales x(0) y p(0)."""
    x0_vals = x0_list or [0.01, 0.25, 0.50, 0.85, 1.00]
    p0_vals = p0_list or [0.0, 2.0, 5.0, 9.0, float(params.get("p_max", 12.0))]

    # Integración euler/exacta por pasos del primer ciclo en v0 desde x0 arbitrario
    dt = 0.005
    T = float(params["T"])
    tau = float(params["tau"])
    M0 = float(params["M0"])
    Aa = float(params.get("Aa", 0.0))
    n_steps = max(40, int(round(T / dt)))
    decay = math.exp(-dt / tau)

    v0_trajectories: List[Dict[str, Any]] = []
    t_grid = [round(i * T / n_steps, 5) for i in range(n_steps + 1)]
    for x0 in x0_vals:
        x_cur = max(1e-6, min(1.0, float(x0)))
        x_series: List[float] = [x_cur]
        m_series: List[float] = [M0 + 10.0 * math.log10(x_cur) - Aa]
        for i in range(n_steps):
            t_mid = (i + 0.5) * (T / n_steps)
            u_mid = input_piecewise(t_mid, params)
            x_cur = u_mid + (x_cur - u_mid) * math.exp(-(T / n_steps) / tau)
            x_series.append(x_cur)
            m_series.append(M0 + 10.0 * math.log10(max(x_cur, 1e-12)) - Aa)
        v0_trajectories.append({
            "x0": float(x0),
            "x": x_series,
            "M": m_series,
            "x_end": round(x_cur, 6),
        })

    v1_trajectories: List[Dict[str, Any]] = []
    for p0 in p0_vals:
        p_mod = dict(params)
        p_mod["p0"] = max(float(params["p_min"]), min(float(params["p_max"]), float(p0)))
        res = simulate_v1(p_mod)
        v1_trajectories.append({
            "p0": round(p_mod["p0"], 3),
            "k": res["k"][:40],
            "p_tx": res["p_tx"][:40],
            "p_final": round(res["p_final"], 4),
            "period": int(res["period"]),
        })

    return {
        "t_s": t_grid,
        "rho": round(math.exp(-T / tau), 8),
        "v0_trajectories": v0_trajectories,
        "v1_trajectories": v1_trajectories,
    }


def probe_boundary_transitions(
    params: Dict[str, float],
    boundary_id: str,
    delta: Optional[float] = None,
) -> Dict[str, Any]:
    """Explora ambos lados (-delta, 0, +delta) de cualquiera de las 6 fronteras FR-01..FR-06."""
    b_info = operating_boundaries_analysis(params)
    row = next((r for r in b_info["fronteras"] if r["id"] == boundary_id), None)
    if row is None:
        raise ValueError(f"Frontera desconocida: {boundary_id}")

    threshold = float(row["umbral"])
    # Identificar parámetro controlado según la frontera
    if boundary_id in ("FR-01", "FR-02", "FR-03", "FR-04", "FR-05"):
        param_key = "b"
        step = float(delta) if delta and delta > 0 else 0.03
        mechanism = (
            "Guarda no suave h(t) = 0"
            if boundary_id in ("FR-01", "FR-02")
            else ("Umbral de servicio M_min = 0 dB" if boundary_id == "FR-03" else ("Margen objetivo m_r sin APC" if boundary_id == "FR-04" else "Colisión con saturación p_max"))
        )
    else:
        # FR-06: K / Es = 2.0 (variar K manteniendo Es fija)
        param_key = "K"
        threshold = 2.0 * float(params["Es"])
        step = float(delta) if delta and delta > 0 else 0.35
        mechanism = "Bifurcación flip interior F'(p*) = -1 (no saturación ni guarda h=0)"

    sides: List[Dict[str, Any]] = []
    for side_label, offset in (("Lado inferior (−δ)", -step), ("En frontera (0)", 0.0), ("Lado superior (+δ)", step)):
        p_test = dict(params)
        p_test[param_key] = round(threshold + offset, 6)
        v0 = simulate_v0(p_test, lens="piecewise")
        v1 = simulate_v1(p_test)
        st4 = compute_four_states(p_test, "v1", v0, v1)
        sides.append({
            "side": side_label,
            "param_key": param_key,
            "param_value": p_test[param_key],
            "M_min_v0_dB": round(v0["M_min"], 4),
            "M_eff_v1_dB": round(v1["M_steady_min"], 4),
            "blockage_duration_s": round(v0["blockage_duration_s"], 4),
            "p_final_dB": round(v1["p_final"], 4),
            "p_tail_min_dB": round(v1["p_tail_min"], 4),
            "p_tail_max_dB": round(v1["p_tail_max"], 4),
            "period": int(v1["period"]),
            "deriv_fp": round(v1["multiplier_interior"], 4),
            "saturated": bool(v1["p_req"] > p_test["p_max"]),
            "stability_label": st4["D_estabilidad"]["estado"],
            "service_label": st4["A_servicio"]["estado"],
        })

    return {
        "boundary": row,
        "param_key": param_key,
        "threshold_param_value": round(threshold, 6),
        "step_used": step,
        "mechanism": mechanism,
        "sides": sides,
    }
