# Shared by base, web, and estie image jobs. This file is sourced by the job shell.
if printf '%s\n' "${CI_COMMIT_TAG_MESSAGE:-}" | grep -qx 'scheduled-release'; then
  echo "Skipping duplicate scheduled image build."
  exit 0
fi

if [ "${RELEASE_PACKAGE:-}" != "base" ]; then
  BASE_TAG="${BASE_TAG:-main}"
  BASE_IMAGE_VARIANT="$BASE_TAG"
  if [ "$BASE_IMAGE_VARIANT" != "main" ]; then
    BASE_IMAGE_VARIANT=$(printf '%s\n' "$BASE_IMAGE_VARIANT" | sed -E 's/^cuda-([0-9]+).*/cuda-\1/')
  fi
  BASE_IMAGE="$CI_REGISTRY_IMAGE/storyteller-base:$BASE_IMAGE_VARIANT"
fi

if [ -f release.env ]; then
  . ./release.env

  case "${RELEASE_PACKAGE:-}" in
    web)
      if [ -z "${WEB_TAG:-}" ]; then
        echo "No web package in this release; skipping image build."
        exit 0
      fi
      CI_COMMIT_TAG="$WEB_TAG"
      ;;
    estie)
      if [ -z "${ESTIE_TAG:-}" ]; then
        echo "No estie package in this release; skipping image build."
        exit 0
      fi
      CI_COMMIT_TAG="$ESTIE_TAG"
      ;;
    base)
      if [ "$BASE_REQUIRED" != "true" ]; then
        echo "No base-image changes in this release; skipping base build."
        exit 0
      fi
      if [ "$RELEASE_MODE" = "stable" ]; then
        CI_COMMIT_TAG="base-$CI_COMMIT_SHORT_SHA"
      else
        CI_COMMIT_TAG="base-nightly-$CI_COMMIT_SHORT_SHA"
      fi
      ;;
  esac

  if [ "${RELEASE_PACKAGE:-}" != "base" ]; then
    if [ "$BASE_REQUIRED" = "true" ]; then
      RELEASE_BASE_REF_SHA="$CI_COMMIT_SHORT_SHA"
    fi
    if [ -n "${RELEASE_BASE_REF_SHA:-}" ]; then
      if [ "$BASE_IMAGE_VARIANT" = "main" ]; then
        BASE_IMAGE_VARIANT="cpu"
      fi
      BASE_IMAGE="$CI_REGISTRY_IMAGE/storyteller-base:$BASE_IMAGE_VARIANT-$RELEASE_BASE_REF_SHA"
    fi
  fi
fi
