# BASE_TAG should match the GPU variant: main (cpu), cuda-11, cuda-12,
# cuda-13, vulkan.
# WHISPER_VARIANT selects the default speech device.
ARG BASE_TAG=main
ARG BASE_IMAGE=registry.gitlab.com/storyteller-platform/storyteller/storyteller-base:${BASE_TAG}
ARG WHISPER_VARIANT=""
# TARGETARCH is declared globally so it can be used in a FROM line.
ARG TARGETARCH

FROM ${BASE_IMAGE} AS builder

WORKDIR /app

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/patches ./.yarn/patches

# Copy the workspace manifests needed by a focused estie install. Keeping the
# other workspaces out of the build avoids installing the web and mobile apps.
COPY applications/estie/package.json ./applications/estie/package.json
COPY libraries/align/package.json ./libraries/align/package.json
COPY libraries/alignment-reports/package.json ./libraries/alignment-reports/package.json
COPY libraries/audiobooks/package.json ./libraries/audiobooks/package.json
COPY libraries/epub/package.json ./libraries/epub/package.json
COPY libraries/fs/package.json ./libraries/fs/package.json
COPY libraries/ghost-story/package.json ./libraries/ghost-story/package.json
COPY libraries/mapping/package.json ./libraries/mapping/package.json
COPY libraries/media-types/package.json ./libraries/media-types/package.json
COPY libraries/mlx-audio/package.json ./libraries/mlx-audio/package.json
COPY libraries/path/package.json ./libraries/path/package.json

# Prevent onnxruntime from installing its large CUDA providers during every
# dependency install. CUDA 12 and 13 providers are fetched explicitly below.
ENV ONNXRUNTIME_NODE_INSTALL=skip
RUN yarn workspaces focus estie

COPY scripts/fetch-ort-cuda-providers.py ./scripts/fetch-ort-cuda-providers.py
ARG BASE_TAG
RUN case "$BASE_TAG" in \
      cuda-12*) ORT_CUDA=cuda12 ;; \
      cuda-13*) ORT_CUDA=cuda13 ;; \
      *) ORT_CUDA= ;; \
    esac && \
    if [ -n "$ORT_CUDA" ]; then \
      ORT_VERSION=$(node -p "require('./node_modules/onnxruntime-node/package.json').version") && \
      python3 -I scripts/fetch-ort-cuda-providers.py "$ORT_CUDA" "$ORT_VERSION" \
        node_modules/onnxruntime-node/bin/napi-v6/linux/x64; \
    fi

# The bundle script uses the @storyteller condition to consume workspace
# TypeScript sources directly.
COPY applications/estie ./applications/estie
COPY libraries/align ./libraries/align
COPY libraries/alignment-reports ./libraries/alignment-reports
COPY libraries/audiobooks ./libraries/audiobooks
COPY libraries/epub ./libraries/epub
COPY libraries/fs ./libraries/fs
COPY libraries/ghost-story ./libraries/ghost-story
COPY libraries/mapping ./libraries/mapping
COPY libraries/media-types ./libraries/media-types
COPY libraries/mlx-audio ./libraries/mlx-audio
COPY libraries/path ./libraries/path

# onnxruntime-node 1.30 provides CUDA 12 binaries. CUDA 11 images use the
# WebGPU path instead of embedding providers built for a different CUDA ABI.
ARG ESTIE_CUDA=false
RUN if [ "$ESTIE_CUDA" != "true" ]; then unset ESTIE_CUDA; fi && \
    case "$BASE_TAG" in \
      cuda-12*|cuda-13*) export ESTIE_CUDA=true ;; \
    esac && \
    yarn workspace estie compile

ARG BASE_TAG=main
ARG BASE_IMAGE=registry.gitlab.com/storyteller-platform/storyteller/storyteller-base:${BASE_TAG}
FROM ${BASE_IMAGE} AS runner-base-amd64
ARG WHISPER_VARIANT
ENV STORYTELLER_WHISPER_VARIANT=${WHISPER_VARIANT:-linux-x64-cpu}

ARG BASE_TAG=main
ARG BASE_IMAGE=registry.gitlab.com/storyteller-platform/storyteller/storyteller-base:${BASE_TAG}
FROM ${BASE_IMAGE} AS runner-base-arm64
ARG WHISPER_VARIANT
ENV STORYTELLER_WHISPER_VARIANT=${WHISPER_VARIANT:-linux-arm64-cpu}

FROM runner-base-${TARGETARCH} AS runner

# These libraries back onnxruntime's WebGPU provider and audio processing.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg libcurl4 libxml2 libvulkan1 mesa-vulkan-drivers \
    && rm -rf /var/lib/apt/lists/*

RUN (userdel -r ubuntu || true) \
    && groupadd -g 1000 storyteller \
    && useradd -u 1000 -g storyteller -m storyteller \
    && (usermod -aG render,video storyteller 2>/dev/null || true)

COPY --from=builder /app/applications/estie/estie /usr/local/bin/estie
RUN chmod 755 /usr/local/bin/estie

ENV HOME=/home/storyteller
ENV NVIDIA_VISIBLE_DEVICES=all
ENV NVIDIA_DRIVER_CAPABILITIES=compute,utility,graphics

WORKDIR /home/storyteller
USER storyteller

EXPOSE 8765

ENTRYPOINT ["/usr/local/bin/estie"]
CMD ["serve"]
