#!/usr/bin/env python3
"""Download onnxruntime's CUDA execution provider libraries.

Usage: fetch-ort-cuda-providers.py <cuda12|cuda13> <ort-version> <dest-dir>

Upstream onnxruntime-node's install script and our Dockerfile used to pull
these from GitHub releases (and onnxruntime-node's own installer only knows
about one CUDA flavor). The microsoft/onnxruntime GitHub repo went private on
2026-11-17, so we fetch them from Microsoft's package feeds instead:

- cuda13: the Microsoft.ML.OnnxRuntime.Gpu.Linux NuGet package (byte-identical
  to the GitHub release tarball's libraries for 1.30.0)
- cuda12: the onnxruntime-gpu wheel from Microsoft's ort-cuda-12-nightly Azure
  DevOps feed, which also carries the release builds. PyPI and NuGet only ship
  CUDA 13 builds as of 1.30.
"""

import hashlib
import os
import re
import shutil
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import zipfile

PROVIDER_LIBS = [
    "libonnxruntime_providers_cuda.so",
    "libonnxruntime_providers_shared.so",
]

NUGET_URL = (
    "https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime.gpu.linux/"
    "{version}/microsoft.ml.onnxruntime.gpu.linux.{version}.nupkg"
)
NUGET_LIB_DIR = "runtimes/linux-x64/native/"

CUDA12_INDEX = (
    "https://aiinfra.pkgs.visualstudio.com/PublicPackages/_packaging/"
    "ort-cuda-12-nightly/pypi/simple/onnxruntime-gpu/"
)
# any CPython tag works, the provider libraries don't link against Python
CUDA12_WHEEL = "onnxruntime_gpu-{version}-cp312-cp312-manylinux_2_28_x86_64.whl"
WHEEL_LIB_DIR = "onnxruntime/capi/"

ATTEMPTS = 5


def with_retries(what, fn):
    for attempt in range(1, ATTEMPTS + 1):
        try:
            return fn()
        except Exception as error:  # noqa: BLE001
            if attempt == ATTEMPTS:
                raise
            print(
                f"{what} failed ({error}), retrying ({attempt}/{ATTEMPTS})",
                file=sys.stderr,
            )
            time.sleep(15)


def fetch_text(url):
    def go():
        with urllib.request.urlopen(url, timeout=60) as response:
            return response.read().decode()

    return with_retries(f"GET {url}", go)


def download(url, dest):
    def go():
        print(f"Downloading {url}", file=sys.stderr)
        with urllib.request.urlopen(url, timeout=60) as response, open(
            dest, "wb"
        ) as out:
            shutil.copyfileobj(response, out, length=1024 * 1024)

    with_retries(f"Download of {url}", go)


def resolve_cuda12_wheel(version):
    filename = CUDA12_WHEEL.format(version=version)
    index = fetch_text(CUDA12_INDEX)
    for href in re.findall(r'href="([^"]+)"', index):
        href = href.replace("&amp;", "&")
        url, _, fragment = href.partition("#")
        if urllib.parse.urlsplit(url).path.endswith("/" + filename):
            match = re.fullmatch(r"sha256=([0-9a-f]{64})", fragment)
            if not match:
                sys.exit(f"{filename} in {CUDA12_INDEX} has no sha256")
            return urllib.parse.urljoin(CUDA12_INDEX, url), match.group(1)
    sys.exit(f"{filename} not found in {CUDA12_INDEX}")


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main():
    if len(sys.argv) != 4 or sys.argv[1] not in ("cuda12", "cuda13"):
        sys.exit(__doc__)
    cuda, version, dest_dir = sys.argv[1:]

    with tempfile.TemporaryDirectory() as tmp:
        archive = os.path.join(tmp, "package.zip")
        if cuda == "cuda13":
            download(NUGET_URL.format(version=version), archive)
            lib_dir = NUGET_LIB_DIR
        else:
            url, expected = resolve_cuda12_wheel(version)
            download(url, archive)
            actual = sha256(archive)
            if actual != expected:
                sys.exit(f"sha256 mismatch for {url}: {actual} != {expected}")
            lib_dir = WHEEL_LIB_DIR

        os.makedirs(dest_dir, exist_ok=True)
        with zipfile.ZipFile(archive) as package:
            for lib in PROVIDER_LIBS:
                with package.open(lib_dir + lib) as src, open(
                    os.path.join(dest_dir, lib), "wb"
                ) as out:
                    shutil.copyfileobj(src, out, length=1024 * 1024)
                print(f"Installed {lib} ({cuda}) to {dest_dir}", file=sys.stderr)


if __name__ == "__main__":
    main()
