# EZ Mod Menu for GTA IV

A single-player trainer for Grand Theft Auto IV / Episodes from Liberty City, written as one
ScriptHookDotNet script. There is nothing to compile: ScriptHookDotNet builds `*.net.cs` files
when the game starts.

**Use it in single-player only.** Don't use it in GTA IV multiplayer.

## Install

1. Install a ScriptHook for your game patch, then **ScriptHookDotNet** (HazardX, v1.7.1.7 BETA).
   The original hooks target the older 1.0.x patches (1.0.7.0 / 1.0.8.0, EFLC 1.1.2.0). Most
   players running the Steam *Complete Edition* (1.2.0.x) downgrade first, or use a community
   ScriptHook port that supports that version.
2. Copy `ModMenu.net.cs` and `ModMenu.ini` into `<GTA IV folder>\scripts\` (create the folder if
   it isn't there).
3. Start the game, load a save and press **F4**.

If the menu doesn't show up, look in `ScriptHookDotNet.log` in the game folder. Compile errors
and missing-native errors are logged there.

## Controls

| Key | Action |
| --- | --- |
| F4 | Open / close |
| NumPad 8 / 2 | Move up / down |
| NumPad 4 / 6 | Change value or toggle |
| NumPad 5 or Enter | Select |
| NumPad 0 or Backspace | Back / close |
| NumPad 9 (hold) | Speed boost, when it's on |
| NumPad 3 (hold) | Instant brake, when it's on |
| Space | Super jump, when it's on |
| W / S, Space / Ctrl, Shift | No-clip: move, up / down, faster |

You can rebind every key in `ModMenu.ini`.

## Features

- **Player:** god mode, never wanted, set wanted level 0–6, heal and max armor, infinite sprint,
  fast run/swim (1.25x–3x), super jump, invisibility, never fall off bikes, police ignore you,
  everyone ignores you, no-clip/fly, explosive punches, clear tasks, suicide
  - **Money:** add $10k / $100k / $1M / $10M, max money, reset to $0
  - **Skin changer:** Niko, Roman, Brucie, Jacob, Packie, Dwayne, Playboy X, the other story
    characters, cops, SWAT, FIB, firemen and paramedics
  - **Bodyguards:** spawn armed SWAT, FIB or cop bodyguards who join your group, or dismiss them
- **Weapons:** give all weapons, give any single weapon, remove all, infinite ammo, refill ammo
- **Vehicles:**
  - **Spawner:** about 140 models in 10 categories (super/sports, muscle, sedans, compacts,
    SUVs, emergency, industrial, motorcycles, helicopters, boats). Episode-only models (TLAD and
    TBoGT) appear in the list but are skipped with a message on plain GTA IV. You can choose to
    warp into the spawned vehicle or spawn it invincible, and you can delete everything you spawned.
  - **Your current vehicle:** repair, wash, flip upright, invincibility, auto repair, speed boost,
    instant brake, seatbelt, can't be dragged out, lock/unlock doors, explode, delete
  - **Paint:** primary and secondary color, random colors, rainbow paint, dirt
- **World:** weather (8 types) and release weather, set time of day, freeze time, slow motion
  (100% down to 10%), pedestrian and traffic density, vehicle low-gravity, clear area, kill
  nearby peds, explode nearby vehicles
- **Teleport:** go to the map waypoint, move forward 10 m, move up 50 m, and 8 save/load slots.
  The slots are kept in `scripts\ModMenu.locations.txt`, so they survive restarts.
- **Misc / HUD:** coordinates display, speedometer (km/h and mph), hide HUD and radar, menu
  color themes, turn off every toggle at once

## Notes

- GTA IV has no vehicle tuning, so the vehicle menu has none either.
- Explosive punches can still hurt you. Turn on god mode first.
- Features that act on your ped (god mode, invisibility, and so on) are applied again after a
  skin change, because the game swaps the ped.
