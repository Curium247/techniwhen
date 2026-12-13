"""Pure-Python 4-byte ZIP aligner for Android APKs (compatible with Android 11+ / targetSdk 34)."""

from __future__ import annotations

import struct
import sys
import zipfile
from pathlib import Path


def align_apk(src_path: Path, dst_path: Path, align: int = 4) -> None:
    with zipfile.ZipFile(src_path, "r") as zin, zipfile.ZipFile(dst_path, "w") as zout:
        for info in zin.infolist():
            data = zin.read(info.filename)
            out_info = zipfile.ZipInfo(filename=info.filename, date_time=info.date_time)
            out_info.compress_type = info.compress_type
            out_info.external_attr = info.external_attr
            out_info.create_system = info.create_system

            if info.compress_type == zipfile.ZIP_STORED:
                # 4096-byte align .so files (if any), 4-byte align resources.arsc and other STORED files
                target_align = 4096 if info.filename.endswith(".so") else align
                name_bytes = out_info.filename.encode("utf-8")
                current_offset = zout.fp.tell()
                header_end = current_offset + 30 + len(name_bytes)
                pad = (target_align - (header_end % target_align)) % target_align
                out_info.extra = b"\x00" * pad
            else:
                out_info.extra = b""

            zout.writestr(out_info, data, compress_type=info.compress_type)

    # Verify every STORED entry's payload is properly aligned
    with zipfile.ZipFile(dst_path, "r") as zchk:
        raw = dst_path.read_bytes()
        for info in zchk.infolist():
            if info.compress_type != zipfile.ZIP_STORED:
                continue
            off = info.header_offset
            sig, _, _, _, _, _, _, _, _, fname_len, extra_len = struct.unpack_from("<IHHHHHIIIHH", raw, off)
            if sig != 0x04034B50:
                raise RuntimeError(f"Invalid local header signature for {info.filename}")
            data_off = off + 30 + fname_len + extra_len
            req = 4096 if info.filename.endswith(".so") else align
            if data_off % req != 0:
                raise RuntimeError(f"{info.filename} data offset {data_off} is not {req}-byte aligned")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: python zipalign.py <input.apk> <output.apk>")
    align_apk(Path(sys.argv[1]), Path(sys.argv[2]))
    print(f"Aligned {sys.argv[2]} (4-byte STORED / 4096-byte .so verified)")
