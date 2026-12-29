# OSM facility import

`build_facilities.py` reads `osm_abuja_raw.json` (an Overpass API export of health
facilities inside the Federal Capital Territory) and writes `abuja_facilities_osm.json`.

- Copies only facts present in OpenStreetMap: name, type, coordinates, phone, wheelchair tag.
- Services are **inferred** from name/type and are flagged unverified.
- Prices, languages and financial assistance are **not** invented; they are empty until collected.
- Data © OpenStreetMap contributors, licensed under ODbL. Attribution is required in the app.
