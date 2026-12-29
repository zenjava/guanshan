#!/bin/sh
# Optional data preparation. The regular game build is entirely offline.
# Source COG windows are for the GLO-30 2021 release on the AWS Open Data registry.
set -eu
cd "$(dirname "$0")/.."
mkdir -p checks
block() {
  tile="Copernicus_DSM_COG_10_N45_00_E00${1}_00_DEM"
  curl -fsSL --max-time 75 --range "$2-$3" --max-filesize "$(($3-$2+1))" \
    "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/$tile/$tile.tif" -o "checks/alps-mb-$4.bin"
}
block 6 16159745 18673350 2
block 6 18673359 19994582 3
block 7 11135571 13616521 4
