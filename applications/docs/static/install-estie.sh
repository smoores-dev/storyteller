#!/usr/bin/env bash
set -euo pipefail

PACKAGE_URL="https://gitlab.com/api/v4/projects/storyteller-platform%2Fstoryteller/packages/generic/estie/latest"
INSTALL_DIR="$HOME/.local/bin"
INSTALL_PATH="$INSTALL_DIR/estie"

fail() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

case "$(uname -s)" in
  Darwin)
    case "$(uname -m)" in
      arm64 | aarch64) ASSET="estie-darwin-arm64" ;;
      *) fail "No estie binary is available for macOS on $(uname -m)." ;;
    esac
    ;;
  Linux)
    case "$(uname -m)" in
      x86_64 | amd64) ASSET="estie-linux-x64" ;;
      aarch64 | arm64) ASSET="estie-linux-arm64" ;;
      *) fail "No estie binary is available for Linux on $(uname -m)." ;;
    esac
    ;;
  *) fail "Unsupported operating system: $(uname -s). Use the Windows PowerShell installer instead." ;;
esac

if [ "$ASSET" = "estie-linux-x64" ] &&
  command -v nvidia-smi >/dev/null 2>&1 &&
  nvidia-smi >/dev/null 2>&1; then
  if [ -r /dev/tty ] && [ -w /dev/tty ] && { exec 3<>/dev/tty; } 2>/dev/null; then
    printf 'NVIDIA GPU detected. Choose a variant:\n  1) CUDA\n  2) Non-CUDA (default)\nSelect [1/2]: ' >&3
    CHOICE=""
    IFS= read -r CHOICE <&3 || CHOICE=""
    exec 3>&-
    case "$CHOICE" in
      1 | cuda | CUDA) ASSET="estie-linux-x64-cuda" ;;
      *) ASSET="estie-linux-x64" ;;
    esac
  else
    printf 'No interactive terminal; using the non-CUDA variant.\n' >&2
  fi
fi

command -v curl >/dev/null 2>&1 || fail "curl is required."

TEMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/estie-install.XXXXXX")
INSTALL_TEMP=""
cleanup() {
  rm -rf "$TEMP_DIR" || true
  if [ -n "$INSTALL_TEMP" ]; then
    rm -f "$INSTALL_TEMP" || true
  fi
}
trap cleanup EXIT

DOWNLOAD_PATH="$TEMP_DIR/$ASSET"
HEADERS_PATH="$TEMP_DIR/headers"
printf 'Downloading %s\n' "$ASSET"
curl --fail --location --silent --show-error \
  --dump-header "$HEADERS_PATH" \
  --output "$DOWNLOAD_PATH" \
  "$PACKAGE_URL/$ASSET"
[ -s "$DOWNLOAD_PATH" ] || fail "The downloaded file is empty."

EXPECTED_CHECKSUM=$(tr -d '\r' <"$HEADERS_PATH" | awk 'tolower($1) == "x-checksum-sha256:" { value = $2 } END { print value }')
if [ -n "$EXPECTED_CHECKSUM" ]; then
  if command -v sha256sum >/dev/null 2>&1; then
    ACTUAL_CHECKSUM=$(sha256sum "$DOWNLOAD_PATH" | awk '{print $1}')
  elif command -v shasum >/dev/null 2>&1; then
    ACTUAL_CHECKSUM=$(shasum -a 256 "$DOWNLOAD_PATH" | awk '{print $1}')
  else
    fail "GitLab provided a checksum, but neither sha256sum nor shasum is available."
  fi

  if [ "$(printf '%s' "$ACTUAL_CHECKSUM" | tr '[:upper:]' '[:lower:]')" != "$(printf '%s' "$EXPECTED_CHECKSUM" | tr '[:upper:]' '[:lower:]')" ]; then
    fail "Checksum mismatch; the existing installation was not changed."
  fi
  printf 'Checksum verified.\n'
else
  printf 'Warning: GitLab did not provide a checksum; continuing without checksum verification.\n' >&2
fi

mkdir -p "$INSTALL_DIR"
INSTALL_TEMP="$INSTALL_DIR/.estie.tmp.$$"
cp "$DOWNLOAD_PATH" "$INSTALL_TEMP"
chmod 755 "$INSTALL_TEMP"
mv -f "$INSTALL_TEMP" "$INSTALL_PATH"
INSTALL_TEMP=""
printf 'Installed estie at %s\n' "$INSTALL_PATH"

case ":$PATH:" in
  *":$INSTALL_DIR:"*) ;;
  *) printf 'Add %s to your PATH, then restart your shell or run: export PATH="%s:$PATH"\n' "$INSTALL_DIR" "$INSTALL_DIR" >&2 ;;
esac
