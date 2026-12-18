---
title: "HexFlow Bandung"
slug: "hexflow-bandung"
summary: "Empirical delivery-catchment and hub-siting analysis for Kota Bandung across 229 H3 Resolution 8 cells, comparing off-peak and rush-hour drivability."
date: 2026-12-18
status: "live"
liveUrl: "https://hexflow-bandung.wiliamjeremy8912.workers.dev"
repoUrl: "https://github.com/poquyu/HexFlow"
stack:
  - "Python 3.11"
  - "OSMnx 2.x"
  - "H3 v4"
  - "DuckDB"
  - "GeoPandas"
  - "Node2Vec"
  - "PySAL"
  - "Astro"
  - "TypeScript"
  - "Tailwind CSS"
  - "MapLibre GL JS"
metrics:
  - label: "Rush-hour shrinkage (10m)"
    value: "-38.4%"
  - label: "Top-5 lift vs. POI"
    value: "+108.3%"
  - label: "Arterial map-match"
    value: "93.8%"
  - label: "Moran's I (p=0.001)"
    value: "0.292"
coverImage:
  src: "/images/hexflow/hexflow-hero.png"
  alt: "HexFlow Bandung default view showing site score choropleth, road speeds, #1 Babakan Ciparay rush-hour isochrones inside the dashed off-peak boundary, and location inspector"
  caption: "Default workbench view: site score choropleth, calibrated road speeds, #1 Babakan Ciparay rush-hour isochrones inside the dashed 10-minute off-peak boundary, and location inspector."
---

## 1. Problem Statement

Straight-line radial buffers and default road-speed routing systematically overestimate accessible demand for urban fulfillment and last-mile delivery hubs, particularly in polycentric Indonesian cities with bottlenecked arterial corridors. In **Kota Bandung**, empirical speed drops during morning and evening peak hours shrink a 10-minute driving catchment by **38.4% in mean area** (`2.73 km²` off-peak to `1.68 km²` rush hour) and **31.5% in mean reachable residents** (`72,152` to `49,415`) across all `229` H3 Resolution 8 cells ([Validation Report](https://github.com/poquyu/HexFlow/blob/main/VALIDATION_REPORT.md)).

**HexFlow Bandung** implements an end-to-end offline Python spatial pipeline and a browser-based exploration interface to measure off-peak vs. rush-hour network contraction, cluster urban catchment typologies, and rank candidate hub sites against competitor cannibalization and corridor congestion.

---

## 2. Data Sources & Guardrails

All metric spatial operations (buffers, lengths, bearing alignment, spatial joins, and concave hulls) run strictly in **EPSG:32748 (WGS 84 / UTM Zone 48S)** and reproject to **EPSG:4326 (WGS 84)** only at static GeoJSON export ([`PROJECT_SPEC.md`](https://github.com/poquyu/HexFlow/blob/main/PROJECT_SPEC.md), [`05_validate.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/05_validate.py)). No live routing APIs, paid map keys, Overpass API requests, or server-side tile generators are used at runtime.

| Domain | Dataset / Source | Spatial Scope & Volume | Access & Citation |
|---|---|---|---|
| **Road Network & Admin Boundaries** | Geofabrik Java OSM PBF (`java-261215.osm.pbf`) | Kota Bandung boundary (`rel=13290062`, `167.58 km²`), `30` Kecamatan (`admin_level=6`), `151` Kelurahan (`admin_level=7`), `29,605` nodes, `68,491` directed edges | [OpenStreetMap Contributors](https://www.openstreetmap.org/copyright) · [Geofabrik Java Extract](https://download.geofabrik.de/asia/indonesia/java.html) |
| **Population Demand & Hex Grid** | Kontur Population Indonesia H3 Res 8 (`kontur_population_ID_20261201.gpkg`, `EPSG:3857`) | `229` H3 Resolution 8 hexagons clipped to Kota Bandung (`3,606,731` gridded residents) | [Kontur via HDX](https://data.humdata.org/dataset/kontur-population-indonesia) · [Uber H3 v4](https://h3geo.org/) |
| **Commercial & Competitor POIs** | Overture Maps Places (`2026-12-16.0` GeoParquet on S3, `confidence >= 0.5`) | `34,624` active retail, F&B, service, lodging, health, and entertainment places | [Overture Maps Foundation](https://overturemaps.org/) · [Overture Places Schema](https://docs.overturemaps.org/guides/places/) |
| **Empirical Traffic Telemetry** | Zenodo Bandung Traffic Congestion Dataset (8 hourly/regime `.gpkg` layers) | `3,069` aggregated segments per regime; `8,409 / 68,491` OSM edges calibrated (`93.8%` of major arterials) | Hadi et al. (2025–2026), [DOI: 10.5281/zenodo.18650760](https://doi.org/10.5281/zenodo.18650760) · [`traffic-analyses`](https://github.com/firmanhadi21/traffic-analyses) |

---

## 3. Pipeline Architecture

### 3.1 Local PBF Extraction & Overture POI Ingestion ([`01_ingest.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/01_ingest.py))
- Extracts the Kota Bandung polygon and drivable road graph locally using `pyosmium` ([osmium](https://osmcode.org/pyosmium/)) and **OSMnx v2.x** `graph_from_xml` ([Boeing, 2017](https://doi.org/10.1016/j.compenvurbsys.2017.05.004); [Boeing, 2025](https://doi.org/10.1111/gean.70009)), preserving `122` `highway=traffic_signals` nodes and `20,379` junctions with `street_count >= 3`.
- Queries Overture Maps Places (`s3://overturemaps-us-west-2/release/2026-12-16.0/theme=places/type=place/*`) directly via **DuckDB** (`httpfs` and `spatial` extensions; [DuckDB](https://duckdb.org/)) clipped to Kota Bandung's bounding box, keeping `confidence >= 0.5` across commercial categories (`food_and_drink`: `11,340`; `shopping`: `8,542`; `services_and_business`: `7,283`; `lodging`: `2,082`; `travel_and_transportation`: `1,763`; `health_care`: `1,346`; `lifestyle_services`: `1,312`; `arts_and_entertainment`: `956`).

### 3.2 4-Layer Travel-Time Engine ([`02_traffic_model.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/02_traffic_model.py))
Directed edge travel times are constructed across four stacked layers:
1. **Road-Class Speed Priors:** Base free-flow speeds by OSM `highway` tag (`motorway`: `55`, `trunk`: `35`, `primary`: `25`, `secondary`: `22`, `tertiary`: `18`, `residential`/`unclassified`/fallback: `12 km/h`).
2. **Intersection & Signal Delays:** `+25 s` penalty on edges entering `traffic_signals` nodes and `+7 s` at junctions with `street_count >= 3`.
3. **Structural Bottleneck Friction:** Approximate edge betweenness centrality paired with nearby Overture POI density within a `50 m` metric buffer.
4. **Zenodo Empirical Map-Matching:** Adapted from Stage 2 of [Hadi's traffic congestion pipeline](https://github.com/firmanhadi21/traffic-analyses). Effective congestion is summarized as `jam_eff = min(10.0, jam_factor_mean + 1.5 * jam_factor_std)` where **Off-Peak** averages `night_bdg.gpkg` and `late_night_bdg.gpkg`, and **Rush Hour** takes the elementwise maximum of `morning_peak_bdg.gpkg` and `evening_peak_bdg.gpkg`. Segments match OSM edges in `EPSG:32748` under a `15 m` buffer, `<= 30°` axial bearing tolerance, and `>= 30%` overlap length.

This matched **8,409 / 68,491 (`12.28%`)** directed edges overall, covering **93.8% of major arterials** (`100.0%` `trunk`, `96.42%` `primary`, `88.33%` `secondary`, `54.64%` `tertiary`). On matched links, median link speed drops from **16.49 km/h** (Off-Peak) to **11.65 km/h** (Rush Hour); unmonitored residential streets (`82.3%` of edges) fall back to Layers 1–3.

### 3.3 Isochrones, Node2Vec Clustering & Composite Scoring ([`03_isochrones_ml.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/03_isochrones_ml.py), [`03b_enrich_labels.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/03b_enrich_labels.py))
- **Pre-Computed Isochrones:** Generates `1,374` (`229 hexes × 2 regimes × 3 bands`) nested 5-, 10-, and 15-minute driving concave hulls via Dijkstra travel-time trees, with geometric clipping (`rush_hour ⊆ off_peak`) to enforce physical monotonicity.
- **Graph ML Clustering:** Learns structural graph embeddings via **Node2Vec** ([Grover & Leskovec, 2016](https://doi.org/10.1145/2939672.2939754)) fused with spatial/traffic attributes and clusters all 229 hexagons into **5 urban typologies** using K-Means (`Silhouette = 0.2247`, [Rousseeuw, 1987](https://doi.org/10.1016/0377-0427(87)90125-7); `Davies–Bouldin Index = 1.3679`, [Davies & Bouldin, 1979](https://doi.org/10.1109/TPAMI.1979.4766909)).
- **Composite Site Score (`score_0_100`):** Min-max normalizes three factors across all 229 cells into $[0, 1]$ before rescaling to `0–100`:
  $$S_i = 0.50 \cdot \hat{P}_i - 0.30 \cdot \hat{B}_i - 0.20 \cdot \hat{C}_i$$
  where $\hat{P}_i$ is 10-minute rush-hour reachable population (`50%` weight), $\hat{B}_i$ is corridor bottleneck severity along outgoing shortest paths (`-30%`), and $\hat{C}_i$ is competing commercial POIs inside the 10-minute catchment (`-20%`).
- **Offline Geocoded Labeling:** Extracts Kota Bandung's `30` Kecamatan and `151` Kelurahan polygons locally from `java-261215.osm.pbf` (`03b_enrich_labels.py`) and joins each cell with its highest-ranked intersecting named road (`229 / 229` labeled).

<figure>
  <img src="/images/hexflow/hexflow-clusters.png" alt="HexFlow Bandung Clusters view showing the 5 Node2Vec + K-Means urban catchment zones across Kota Bandung" loading="lazy" />
  <figcaption>Node2Vec + K-Means (k = 5) urban catchment clusters across Kota Bandung's 229 H3 cells.</figcaption>
</figure>

### 3.4 Static Web Workbench ([`04_export.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/04_export.py), [`web/`](https://github.com/poquyu/HexFlow/tree/main/web))
Exports four `EPSG:4326` static artifacts (`2.57 MB` combined): [`bandung_hexes.geojson`](https://github.com/poquyu/HexFlow/blob/main/web/public/data/bandung_hexes.geojson) (`173.8 KB`), [`isochrones_lookup.json`](https://github.com/poquyu/HexFlow/blob/main/web/public/data/isochrones_lookup.json) (`1,039.8 KB`), [`bandung_roads.geojson`](https://github.com/poquyu/HexFlow/blob/main/web/public/data/bandung_roads.geojson) (`1,351.1 KB`, `7,182` segments), and [`validation_metrics.json`](https://github.com/poquyu/HexFlow/blob/main/web/public/data/validation_metrics.json) (`10.1 KB`). The frontend renders with **Astro**, **TypeScript**, **Tailwind CSS v4**, and **MapLibre GL JS** ([MapLibre](https://maplibre.org/)) over [OpenFreeMap Dark](https://openfreemap.org/), served via [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).

---

## 4. Quantitative Validation & Ablation ([`05_validate.py`](https://github.com/poquyu/HexFlow/blob/main/pipeline/05_validate.py))

<figure>
  <img src="/images/hexflow/hexflow-validation.png" alt="Model validation and commercial lift modal displaying Silhouette score, Global Moran's I, 10-minute shrinkage, Top-K lift table, and cluster profiles" loading="lazy" />
  <figcaption>Model validation and commercial lift modal showing Silhouette score, Global Moran's I, 10-minute shrinkage, and Top-K lift ablation.</figcaption>
</figure>

### 4.1 Spatial Autocorrelation & LISA Hotspots
Evaluated on `score_0_100` using row-standardized Queen contiguity (`999` conditional permutations, `0` islands) in **PySAL** (`libpysal` and `esda`; [PySAL](https://pysal.org/)):
- **Global Moran's I:** **`0.2923`** (`z = 7.13`, `p = 0.0010`) — confirming statistically significant spatial structure rather than random noise ([Moran, 1950](https://doi.org/10.1093/biomet/37.1-2.17)).
- **Local Indicators of Spatial Association (LISA, `p_sim < 0.05`):** **`49`** significant cells, comprising **`22` High-High hotspots**, **`21` Low-Low coldspots**, `4` Low-High outliers, and `2` High-Low outliers ([Anselin, 1995](https://doi.org/10.1111/j.1538-4632.1995.tb00338.x)).

### 4.2 Commercial Lift Ablation (10-Min Rush-Hour Union Reach)
Measured as the deduplicated union of Kontur residents reachable within 10 minutes at rush hour when placing $K$ hubs using HexFlow's composite score vs. naive POI-density or local-population rankings:

| Top-$K$ Sites | HexFlow Reach (% Grid) | POI-Density Baseline | Lift vs. POI | Local-Pop Baseline | Lift vs. Pop |
|---:|---:|---:|---:|---:|---:|
| **Top 3** | 351,163 (`9.74%`) | 212,734 (`5.90%`) | **`+65.07%`** | 182,676 (`5.06%`) | **`+92.23%`** |
| **Top 5** | 555,719 (`15.41%`) | 266,771 (`7.40%`) | **`+108.31%`** | 287,098 (`7.96%`) | **`+93.56%`** |
| **Top 10** | 902,614 (`25.03%`) | 484,638 (`13.44%`) | **`+86.24%`** | 432,771 (`12.00%`) | **`+108.57%`** |
| **Top 15** | 1,164,364 (`32.28%`) | 621,452 (`17.23%`) | **`+87.36%`** | 667,905 (`18.52%`) | **`+74.33%`** |

### 4.3 Top 5 Recommended Locations

| Rank | Location (`h3_id`) | Cluster | Score | 10m Peak Reach | 10m Off-Peak Reach | Bottleneck Index | 10m Competitors |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | `Babakan Ciparay · Jalan Caringin` (`888c1479d3fffff`) | High-Demand Dark-Store Belt | 100.0 | 99,637 (`1.78 km²`) | 120,754 (`2.74 km²`) | 0.192 | 455 |
| 2 | `Neglasari · Jalan PH. H. Mustofa` (`888c16b6cbfffff`) | CBD & Commercial Core | 95.8 | 131,722 | — | 0.305 | 1,491 |
| 3 | `Kebonlega · Jalan Soekarno-Hatta` (`888c147837fffff`) | High-Demand Dark-Store Belt | 93.7 | 119,804 | — | 0.295 | 1,015 |
| 4 | `Dunguscariang · Jalan Garuda` (`888c1479b9fffff`) | High-Demand Dark-Store Belt | 93.6 | 122,636 | — | 0.328 | 820 |
| 5 | `Padasuka · Jalan PH. H. Mustofa` (`888c147923fffff`) | CBD & Commercial Core | 91.3 | 120,085 | — | 0.298 | 1,198 |

### 4.4 Node2Vec + K-Means Cluster Profiles (`k = 5`)

| Cluster | Typology | Hexes | Mean Pop | Mean POIs | Mean 10m Peak Reach | Mean Bottleneck | Mean Score |
|---:|---|---:|---:|---:|---:|---:|---:|
| `C0` | CBD & Commercial Core | 51 | 18,772 | 328 | 75,014 | 0.352 | 46.7 |
| `C1` | Dense Mixed-Use Arterial | 35 | 16,592 | 166 | 46,944 | 0.279 | 45.8 |
| `C2` | High-Demand Dark-Store Belt | 38 | 19,533 | 136 | 64,240 | 0.287 | 58.0 |
| `C3` | Suburban Feeder Zone | 39 | 17,459 | 99 | 39,533 | 0.249 | 47.1 |
| `C4` | Outer / Low-Density Edge | 66 | 9,779 | 41 | 28,250 | 0.178 | 50.0 |

---

## 5. Known Limitations

- **Border-Hex Population Spillover:** Summing Kontur H3 Res 8 cells whose centroids fall inside Kota Bandung totals **`3,606,731`**, higher than BPS Kota Bandung's administrative census (~`2.53–2.58M` in 2024–2025; [BPS Kota Bandung](https://bandungkota.bps.go.id/)) because peripheral hexagons straddle neighboring Kabupaten Bandung and Cimahi urban fringes. Relative scores remain consistent, while absolute demand totals reflect Kontur's gridded model.
- **Unmonitored Local Streets:** Zenodo traffic telemetry concentrates on major arterials (`93.8%` arterial match rate), whereas `82.3%` of edges are unmonitored residential streets relying on highway-class speed priors, signal/junction penalties, and POI friction.

---

## 6. References & Citations

1. **Hadi, F., et al. (2025–2026).** *Traffic Congestion Dataset: Semarang, Bandung, Jakarta.* Zenodo. DOI: [10.5281/zenodo.18650760](https://doi.org/10.5281/zenodo.18650760)
2. **Hadi, F.** *Traffic Congestion Analysis Pipeline (`traffic-analyses`), Stage 2 OSM-Stable Segment Map-Matching.* GitHub: [github.com/firmanhadi21/traffic-analyses](https://github.com/firmanhadi21/traffic-analyses)
3. **Kontur (2026).** *Kontur Population: Indonesia (400m H3 Hexagons, `kontur_population_ID_20261201.gpkg`).* Humanitarian Data Exchange (HDX): [data.humdata.org/dataset/kontur-population-indonesia](https://data.humdata.org/dataset/kontur-population-indonesia)
4. **Overture Maps Foundation (2026).** *Places Dataset Release `2026-12-16.0`.* [overturemaps.org](https://overturemaps.org/) · [Places Guide](https://docs.overturemaps.org/guides/places/)
5. **OpenStreetMap Contributors & Geofabrik (2026).** *Java OpenStreetMap Extract (`java-261215.osm.pbf`).* [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright) · [download.geofabrik.de/asia/indonesia/java.html](https://download.geofabrik.de/asia/indonesia/java.html)
6. **Badan Pusat Statistik (BPS) Kota Bandung (2024–2025).** *Kota Bandung Administrative Population Statistics (~2.53–2.58M).* [bandungkota.bps.go.id](https://bandungkota.bps.go.id/)
7. **Boeing, G. (2017).** OSMnx: New methods for acquiring, constructing, analyzing, and visualizing complex street networks. *Computers, Environment and Urban Systems*, 65, 126–139. DOI: [10.1016/j.compenvurbsys.2017.05.004](https://doi.org/10.1016/j.compenvurbsys.2017.05.004)
8. **Boeing, G. (2025).** Modeling and analyzing urban networks and amenities with OSMnx. *Geographical Analysis*, 57(4), 567–577. DOI: [10.1111/gean.70009](https://doi.org/10.1111/gean.70009)
9. **Grover, A., & Leskovec, J. (2016).** node2vec: Scalable Feature Learning for Networks. *Proceedings of the 22nd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining (KDD '16)*, 855–864. DOI: [10.1145/2939672.2939754](https://doi.org/10.1145/2939672.2939754)
10. **Rousseeuw, P. J. (1987).** Silhouettes: a graphical aid to the interpretation and validation of cluster analysis. *Journal of Computational and Applied Mathematics*, 20, 53–65. DOI: [10.1016/0377-0427(87)90125-7](https://doi.org/10.1016/0377-0427(87)90125-7)
11. **Davies, D. L., & Bouldin, D. W. (1979).** A Cluster Separation Measure. *IEEE Transactions on Pattern Analysis and Machine Intelligence*, PAMI-1(2), 224–227. DOI: [10.1109/TPAMI.1979.4766909](https://doi.org/10.1109/TPAMI.1979.4766909)
12. **Moran, P. A. P. (1950).** Notes on Continuous Stochastic Phenomena. *Biometrika*, 37(1/2), 17–23. DOI: [10.1093/biomet/37.1-2.17](https://doi.org/10.1093/biomet/37.1-2.17)
13. **Anselin, L. (1995).** Local Indicators of Spatial Association—LISA. *Geographical Analysis*, 27(2), 93–115. DOI: [10.1111/j.1538-4632.1995.tb00338.x](https://doi.org/10.1111/j.1538-4632.1995.tb00338.x)
14. **Software & Web Stack:** [H3-py v4](https://github.com/uber/h3-py), [DuckDB](https://duckdb.org/), [PySAL](https://pysal.org/), [MapLibre GL JS](https://maplibre.org/), [OpenFreeMap](https://openfreemap.org/), [Astro](https://astro.build/), [Tailwind CSS](https://tailwindcss.com/), and [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).
