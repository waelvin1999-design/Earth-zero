# Weapon memory editor

GTA IV reads `common\data\weaponinfo.xml` at startup and keeps every weapon's numbers (clip size, time
between shots, reload times, damage, range, max ammo, ...) in a table in RAM. Editing that table in RAM
changes weapons immediately, with no file edits and no restart.

The table's address and layout differ between game versions (1.0.4 – 1.0.8, EFLC 1.1.x, the Complete
Edition) and between sessions, so **nothing is hard-coded**. ModMenuIV finds the table itself.

## Calibrate

1. Load a save and stand in the game world. The table doesn't exist on the main menu.
2. **Weapons → Weapon memory editor → Calibrate now.**
3. Keep playing. The scan runs in the background and usually takes a few seconds. The top of the
   screen shows `WEAPON MEMORY scanning NN%`.
4. When it finishes, the editor lists every weapon it found. The layout is saved to `ModMenuIV.ini`
   and re-checked against the game's values on the next start. If it no longer matches, the menu says
   so and you calibrate again. `AutoCalibrateOnStart=true` does this every launch.

### How calibration works

1. Parse `weaponinfo.xml`, flattening every numeric attribute (`data.clipsize`, `data.reload.time`,
   `data.damage.base`, ...).
2. Scan the game's committed, writable memory (exe data and heap; `ScanLimitMB` caps it) for every
   value in its possible in-memory forms: 32-bit integer, 32-bit float, and milliseconds stored as
   float seconds. Values that occur everywhere (0, ±1, 0.5, 2) aren't scanned for.
3. Around each hit of a weapon's rarest values, look for that weapon's other values. Keep the
   arrangement of fields (byte offsets plus encoding) that lines up for the most weapons. Only weapons
   whose value for a field is distinctive vote for that field.
4. Place every weapon: candidates must match at least 3 distinctive values and 75% of all fields.
   Then use the spacing between the weapons found (the table is an array in xml order) to place the
   ones made only of common values, like fists, bat and knife.
5. Drop any field that doesn't hold the xml value for at least 80% of the placed weapons.

Writes only go to addresses that passed step 4. `tools/scan-test` runs this exact code against
synthetic memory with noise and decoys, across different layouts, strides and table locations.

## Presets

| Preset | Effect |
|---|---|
| Rapid fire (all guns) | time between shots ×0.35 |
| Big clips ×3 | clip size ×3 |
| Instant reload | reload / fast reload / crouch reload ×0.1 |
| Damage ×2 / ×5 | damage |
| Range ×2 | weapon range |
| Restore everything | every edited value back to the game's original |

The mods in the Weapons menu use this too when calibration is ready:

* **Automatic RPG** sets the RPG's time between shots (`AutoRpgDelayMs`), clip (`AutoRpgClip`) and
  reload times. Without calibration it still works: holding fire launches rockets on a timer and the
  clip is refilled.
* **Fast reload** cuts every reload time to about a third, on top of the game's own fast-reload flag.

## Per-weapon editing

Each weapon has its own page listing the fields found for it. The help line shows the original
value. Left / Right change a value (hold Square / Shift for ×10). *Restore this weapon* undoes your
edits.

Edits are re-applied every few seconds in case the game reloads its data, and they all reset when
you quit. Switching a mod off restores only the values that mod changed.

## Notes

* Fields whose values are identical for every weapon (normal vs crouch reload, for example) can't be
  told apart by value. They're assigned in the order the xml declares them, and the presets always
  edit both.
* If the xml can't be found automatically (unusual install), set `WeaponInfoPath` to the full path of
  `weaponinfo.xml`, for example the episode's own copy under `TBoGT\common\data\`.
* Every calibration writes its result and the field layout to `scripts\ModMenuIV.log`.
