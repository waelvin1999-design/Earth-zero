# EZ Mod Menu for GTA IV

A single-player trainer for Grand Theft Auto IV / Episodes from Liberty City, written as one
ScriptHookDotNet script. There is nothing to compile: ScriptHookDotNet builds `*.net.cs` files
when the game starts.

**Use it in single-player only.** Don't use it in GTA IV multiplayer.

## Install (Steam)

The Steam version is *GTA IV: The Complete Edition* (patch 1.2.0.x). ScriptHookDotNet does not
run reliably on that patch; players report crashes at startup, and the usual fix is to downgrade.

1. **Downgrade to 1.0.8.0** (or 1.0.7.0) with
   [GTAIVDowngradeUtility](https://github.com/gillian-guide/GTAIVDowngradeUtilityWPF) or
   [ClonkAndre's GTAIVDowngrader](https://github.com/ClonkAndre/GTAIVDowngrader). Pick the folder
   that contains `GTAIV.exe` and press Downgrade. Read [Gillian's Guide](https://gillian-guide.github.io/preparation)
   first and back up your game folder. Some players say they had to re-add the episodes (DLC)
   afterwards.
2. Install **ScriptHookDotNet** (HazardX) and its ScriptHook/ASI loader for 1.0.8.0. The
   [Gillian's Guide dependencies page](https://gillian-guide.github.io/resources/mod-dependencies)
   links current downloads.
3. Copy `ModMenu.net.cs` and `ModMenu.ini` into `<GTA IV folder>\scripts\` (create the folder if
   it isn't there).
4. Start the game, load a save and press **F4**, or **L1 + D-pad Right** on the controller.

## PS5 controller

The menu reads the controller through XInput, the standard Windows gamepad interface. A DualSense
is not an XInput device, so something has to translate it:

- **Steam Input (easiest):** in Steam, Settings → Controller → turn on *PlayStation Controller
  Support*. Then right-click GTA IV → Properties → Controller → *Enable Steam Input*. Launch the
  game from Steam.
- **Or** run DS4Windows / DualSenseX in Xbox (XInput) emulation mode.

| Controller | Action |
| --- | --- |
| L1 + D-pad Right | Open / close the menu |
| D-pad Up / Down | Move (hold to scroll) |
| D-pad Left / Right | Change value or toggle |
| Cross | Select |
| Circle | Back / close |
| L1 + D-pad Left | Teleport to waypoint (menu closed) |
| R3 | Lasso: grab / drop (when the lasso is on) |
| L1 + R3 | Lasso: throw |

While the menu is open from the controller, Niko is frozen (`LockPlayerWhileOpen`) so the D-pad
doesn't also open the phone or move him. Pressing a combo with the menu closed can still switch
your weapon once, because the game sees the D-pad too. All buttons can be changed in the
`[Controller]` section of `ModMenu.ini`.

If the menu doesn't show up, look in `ScriptHookDotNet.log` in the game folder. Compile errors
and missing-native errors are logged there.

## Controls

| Key | Action |
| --- | --- |
| F4 | Open / close |
| F5 | Teleport to waypoint (menu closed) |
| NumPad 8 / 2 | Move up / down |
| NumPad 4 / 6 | Change value or toggle |
| NumPad 5 or Enter | Select |
| NumPad 0 or Backspace | Back / close |
| NumPad 9 (hold) | Speed boost, when it's on |
| NumPad 3 (hold) | Instant brake, when it's on |
| Space | Super jump, when it's on |
| W / S, Space / Ctrl, Shift | No-clip: move, up / down, faster |
| Middle mouse | Lasso: grab / drop (when the lasso is on) |
| T | Lasso: throw |
| NumPad + / - | Lasso: push away / pull closer |

You can rebind every key in `ModMenu.ini`.

## Features

- **Player:** god mode, never wanted, set wanted level 0–6, heal and max armor, infinite sprint,
  fast run/swim (1.25x–3x), super jump, invisibility, never fall off bikes, police ignore you,
  everyone ignores you, no-clip/fly, explosive punches, clear tasks, suicide
  - **Money:** add $10k / $100k / $1M / $10M, max money, reset to $0
  - **Skin changer:** Niko, Roman, Brucie, Jacob, Packie, Dwayne, Playboy X, the other story
    characters, cops, SWAT, FIB, firemen and paramedics
  - **Bodyguards:** spawn armed SWAT, FIB or cop bodyguards who join your group, or dismiss them
- **Teleport to Waypoint:** the first item in the main menu, also on F5 and L1 + D-pad Left. It
  works on foot and in a vehicle (the vehicle comes with you), waits for the area to load and then
  puts you on the ground. Teleport → *Auto-Teleport When Waypoint Is Set* jumps you there as soon
  as you place a waypoint.
- **Recruit Pedestrians:** recruit the nearest person or everyone nearby (up to 7, GTA IV's group
  limit). Recruits follow you, fight for you, get in your car with you and don't despawn. You can
  arm them (bat, knife, pistol, Uzi, AK, M4), heal them, or dismiss them. Cops can't be recruited.
- **Drug Dealing:** buy weed, cocaine, heroin or meth from a supplier, walk up to people and sell
  it. Each sale is 1–5 units at a random street price, and night (22:00–05:00) pays 25% more. Some
  people turn you down, and each person buys only once. Every deal has a chance to bring the police
  (harder drugs are riskier). Try selling to a cop and you lose the batch and get 2 stars. Your
  stash shows on screen, and you can see your deal count and earnings.
- **Gang Fights:** pick two of 10 gangs (Albanians, Russians, Irish, Jamaicans, Koreans, Triads,
  Spanish Lords, Bikers, Northwood, Italian mob), 2–10 fighters a side and melee weapons (fists,
  bats, knives, pool cues or mixed). Guns are stripped, so it's melee only. They spawn on each side
  of the street in front of you and charge each other. Stay neutral or join a side, and the other
  gang comes after you too. A live score shows on screen and the winner is announced.
  **Street Brawl** turns the people around you into two melee teams instead. *End Fight & Clean
  Up* removes everyone.
- **Zombie Mode:**
  - Every pedestrian within about 70 m turns into a zombie. They lose their weapons, stop
    fleeing and come after you with bare hands, and new people keep turning as you move around.
  - They attack only you and your crew, or everyone. Your recruits fight them, and recruits are
    never turned.
  - Settings: speed (shamblers, walkers or runners), toughness, and a cap of 15, 25 or 40
    zombies at once to keep the game running smoothly.
  - **Infection:** anyone killed next to a zombie gets back up as one a few seconds later.
  - Extras: spawn a horde of 8 around you, and an *Apocalypse Atmosphere* button (fog, frozen
    midnight, no traffic). The zombie count and your kills show on screen.
  - Turn it off and everyone goes back to normal. People driving cars are left alone.
- **Ragdoll Lasso:**
  - Turn it on, aim at someone (a person, or a body) and press middle mouse or R3. They go limp
    and float in front of you, following where you look.
  - NumPad + / - moves them further away or closer, T or L1 + R3 throws them, and pressing
    grab again drops them.
  - *Stiff* hold style is the backup in case the floppy ragdoll doesn't follow well. There's also
    *Ragdoll Everyone Nearby*, and *Ragdoll Myself* in the Player menu.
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

## Can GTA IV use more RAM?

Partly. GTA IV is a 32-bit game, so it can never use more than 4 GB of RAM, and the mod menu can't
change that (memory is set when the game starts). What does help:

1. **Large Address Aware (4 GB patch).** Without it a 32-bit game is limited to 2 GB. After
   downgrading, check `GTAIV.exe` with the NTCore *4GB Patch* tool. It tells you if the file is
   already patched, and it makes a backup when it patches.
2. **`commandline.txt`.** Copy the included `commandline.txt` into the GTA IV folder (next to
   `GTAIV.exe`):
   ```
   -nomemrestrict
   -norestrictions
   -availablevidmem 4096
   ```
   `-nomemrestrict` lifts the game's own memory cap, `-norestrictions` unlocks settings above
   what it detected, and `-availablevidmem` tells it how much video memory to plan for. Set the
   last one to your GPU's VRAM in MB. The exact meaning of `-availablevidmem` has changed between
   patches, so if the game misbehaves, lower it or remove the line.
3. **DXVK or FusionFix** usually fix GTA IV's stutter and wrong VRAM detection more than any
   memory flag does.

## Notes

- GTA IV has no vehicle tuning, so the vehicle menu has none either.
- Explosive punches can still hurt you. Turn on god mode first.
- Bodyguards and recruits share the same 7-person crew limit.
- If a feature does nothing, check `ScriptHookDotNet.log`. A native the game doesn't know is
  logged there, and the rest of the menu keeps working.
- Features that act on your ped (god mode, invisibility, and so on) are applied again after a
  skin change, because the game swaps the ped.
