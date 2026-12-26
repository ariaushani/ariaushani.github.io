# How Foothold: Earth is made

The game itself is in `play/earth/` and needs no build step. These are the sources of what it loads.

- `models/`, `buildings/`: Blender scripts (run with the `bpy` package) that write `play/earth/models/*.bin`. `kit.py` is the shared kit.
- `world/`: turns Natural Earth, NOAA ETOPO 2022 and NASA pictures into `play/earth/data/`. `build.sh` runs every step.
- `planet/`, `places/`, `army/`: ground, cloud, tree and smoke pictures in `play/earth/tex/` and `play/earth/models/`.
- `rivals/`, `sim/`, `hud/`: tests of the computer countries, the rules and the interface. `SPEC.md` is the plan the game was built to.
- `checks/`: tests that drive the page in a browser, and the packager for a private preview.

The scripts were written in a temporary folder and still hold its paths; change those at the top of each file before running one.
