#!/usr/bin/env bash
set -e

export NODE_ARCH=$([ "${TARGETARCH}" == "amd64" ] && echo "x64" || echo "arm64")

wget https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-$NODE_ARCH.tar.xz

wget https://nodejs.org/dist/v26.15.1/SHASUMS256.txt

grep " node-v26.15.1-linux-$NODE_ARCH.tar.xz$" SHASUMS256.txt | sha256sum -c -

rm SHASUMS256.txt

tar -xf node-v26.15.1-linux-$NODE_ARCH.tar.xz

rm node-v26.15.1-linux-$NODE_ARCH.tar.xz

cp -r node-v26.15.1-linux-$NODE_ARCH/* /usr/

rm -r node-v26.15.1-linux-$NODE_ARCH

npm i -g corepack

corepack enable

yes | yarn --version
