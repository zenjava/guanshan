#!/bin/sh
# Source blocks of the two cloud-optimised GeoTIFFs. Range coordinates are
# inclusive and correspond to the 1024x1024 block containing the village.
set -eu
cd "$(dirname "$0")/.."
work=checks/round3/dem
mkdir -p "$work"
dem=Copernicus_DSM_COG_10_N25_00_E118_00_DEM
wc=ESA_WorldCover_10m_2021_v200_N24E117_Map.tif
curl -fsSL --retry 2 --max-time 95 --max-filesize 1580601 -r 44004616-45585216 \
 "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/$dem/$dem.tif" -o "$work/map-window.bin"
curl -fsSL --retry 2 --max-time 95 --max-filesize 74937 -r 59388980-59463916 \
 "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/$wc" -o "$work/cover-window.bin"
python3 tools/read-houses.py
node tools/pack-relief.cjs
