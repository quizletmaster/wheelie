# Wheelie Life

A browser wheelie game in the spirit of the Roblox game Wheelie Life, built on the Midnight Metro city (Three.js).

**Play:** open `index.html` in a browser (it is one self-contained file).

## What's in it
- 8 original electric dirt bikes and e-motos (Gremlin, Havoc, Tempest, Sprout, Cruz, Ridge X, Viper SM, Arc S)
- Wheelie mode, stoppies, fender scrapes, air tricks and combos
- Mod Shop with prices: paint, parts, wheels, decals, lights, tuning, rider outfits
- Cops from Midnight Metro with Off / Easy / Normal / Hard (Settings > Game)
- Skate park with a mega ramp, half pipes and dirt jumps
- Minimap, challenges, codes

## Source
`src/` holds the base city (`metro.html`) and the game modules. Rebuild with:

```
cd src && python3 build.py   # writes src/wheelie.html; copy it to ../index.html
```
