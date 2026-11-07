# ModMenuIV — GTA IV mod menu for ScriptHookDotNet

A single-file mod menu for **Grand Theft Auto IV / Episodes from Liberty City on PC**, written for
HazardX's **.NET ScriptHook (ScriptHookDotNet)**. It's built for a controller first (a **PS5 DualSense
through Steam Input** works) and the keyboard works too. It also includes a **weapon memory editor**
that finds GTA IV's weapon table in RAM and edits it live.

> Single-player only. Don't run script hooks in multiplayer.

## Features

| Menu | What you get |
|---|---|
| **Player** | God mode (bullet/fire/explosion/fall/melee proof, auto-heal), never wanted, infinite sprint, no ragdoll, ignored by everyone, heal & armor, money, wanted level ±. |
| **Weapons** | Unlimited ammo, **no reload**, **fast reload**, **automatic RPG** (hold fire = nonstop rockets, adjustable delay), **one punch KO** (with "launch on KO" and "explosive punches"), give all weapons / melee kit, per-weapon picker (episode-aware), remove all. |
| **Weapon memory editor** | Calibrate once and edit **clip size, time between shots, reload times, damage, range, max ammo** per weapon, or apply presets: rapid fire, big clips ×3, instant reload, damage ×2/×5, range ×2, restore everything. See [docs/WEAPON_MEMORY.md](docs/WEAPON_MEMORY.md). |
| **Vehicles** | Spawner (9 categories: super, muscle, sedans/SUVs, bikes, emergency, industrial, helicopters, boats, episode vehicles), vehicle god mode, repair & clean, flip, auto-flip, **speed boost** (multiplier + top speed), **nitro**, **car jump**, **turn assist** (sharper, grippier turning), **drift mode** (hold the handbrake), **super brake**. |
| **Flying mode** | Fly on foot superhero-style toward where the camera points. Optional **flying cars**. |
| **Teleport** | **Teleport to waypoint** (takes your vehicle with you and waits for the ground to load), forward 10 m, 3 save/load slots. |
| **Fun** | Super jump, super run, slow motion, zero gravity, drunk mode, mad drivers, vehicle rain, no traffic, empty streets, freeze time, time +1 h, next weather, launch/explode nearby vehicles, ragdoll, make everyone flee, riot shortcut. |
| **Crew / Bodyguards** | Spawn gang members (12 gang presets) or recruit people nearby. They **follow you, fight anyone who attacks you or them**, and **when you drive they come with you**: free seats in your car first, then the rest grab or spawn their own cars and drive in convoy **behind you** or **beside you**, catching up if they fall behind. Behaviours: follow & protect, aggressive, hold position. Weapon presets, re-arm, bring to me, dismiss. |
| **Gang War** | Pick two gangs and a size, **5 vs 5 up to 50 vs 50**, with **fists only, melee weapons, melee + pistols, or all weapons**. Stay neutral or join a side. Optional reinforcement waves and live score on the HUD. |
| **All-Out Warfare** | Everyone nearby attacks everyone else, with **fists only, melee weapons, or all weapons**. Optionally they come for you too. New pedestrians get pulled in as they walk up. |
| **Drug Dealing** | Buy weed, pills or coke wholesale. Switch on street dealing and buyers walk up to you (green blips), and you press the interact button to sell. Prices vary by neighbourhood and day; reputation raises prices; heat brings undercover cops; some buyers try to rob you. Hire **corner dealers** who sell your stock while you're away, then collect their cash and restock them. |
| **Pimping** | Recruit working girls nearby or hire new ones. Send them to work a corner or have them follow you. They **earn money for you** (more at night). Walk up to collect, or collect by courier for a 20% fee. Protect them when someone hassles them. |
| **Settings** | Controller status, freeze-controls-while-menu-open, HUD, menu position, save, resume paused mods, disable everything. |

## Requirements

* GTA IV or EFLC on PC with **ScriptHookDotNet** installed (`ScriptHookDotNet.asi` + `ScriptHook.dll`
  in the game folder) and an **ASI loader**. Source and docs: <https://github.com/HazardX/gta4_scripthookdotnet>.
* **.NET Framework 4** (or newer 4.x, which is included in Windows 10/11).
* **Game version:** ScriptHookDotNet 1.7.1.7 supports GTA IV 1.0.1.0 – 1.0.7.0 and EFLC 1.1.1.0 – 1.1.2.0.
  The community 1.7.1.8 build adds 1.0.8.0 / EFLC 1.1.3.0. The current **Steam "Complete Edition"
  (1.2.0.x)** does not run the original hook as-is. Players either **downgrade** (the usual route for
  ScriptHookDotNet mods) or use a compatibility layer such as **IV-SDK .NET**, which runs
  ScriptHookDotNet scripts. The menu doesn't depend on any version-specific address: it uses only the
  hook's API, and the weapon editor finds its addresses at runtime.

## Install

1. Install ScriptHookDotNet and an ASI loader, following the hook's readme.
2. Copy **`scripts/ModMenuIV.cs`** and **`scripts/ModMenuIV.ini`** into **`<GTA IV folder>\scripts\`**
   (create the folder if needed). ScriptHookDotNet compiles the `.cs` file when the game starts.
3. Start the game. A "ModMenuIV loaded" message appears on the left.
4. Open the menu with **L1 + R1** (LB + RB) on the controller or **F4** on the keyboard.

If nothing appears, check `ScriptHookDotNet.log` in the game folder (compile errors show up there) and
`scripts\ModMenuIV.log` (the menu's own log).

Using a controller? Read **[docs/PS5_STEAM_SETUP.md](docs/PS5_STEAM_SETUP.md)** for the Steam Input setup.

## Controls (short version)

| Action | PS5 controller | Keyboard |
|---|---|---|
| Open / close menu | **L1 + R1** | **F4** |
| Move | D-Pad Up / Down | Arrow keys / NumPad 8, 2 |
| Change value | D-Pad Left / Right (hold **Square** for ×10) | Left / Right (hold Shift for ×10) |
| Select / toggle | **Cross** | Enter / NumPad 5 |
| Back | **Circle** | Backspace / NumPad 0 |
| Sell / restock (on foot) | D-Pad Down | E |
| Nitro (driving, when enabled) | L3 | X |
| Car jump (driving, when enabled) | R3 | J |
| Drift (driving, drift mode on) | hold R1 (handbrake) + steer | hold Space + steer |
| Fly (flying mode) | left stick move, R2 up, L2 down, Cross fast | WASD, Space up, Ctrl down, Shift fast |

Full list and rebinding: [docs/CONTROLS.md](docs/CONTROLS.md). Every binding is in `ModMenuIV.ini`.

## Configuration

`scripts/ModMenuIV.ini` is commented. Highlights:

* `[Controls]` menu key and controller combo, freeze controls while the menu is open, hotkeys.
* `[Vehicle]` top speed, boost, nitro, jump force, turning rate, drift yaw, crew car model.
* `[Crew]` crew size, health, armor, accuracy, whether the crew spawns its own convoy cars.
* `[GangWar]` `MaxPeds` caps both sides together. GTA IV's ped pool is small, so a full 50 vs 50 may
  stop early with a "ped limit" message.
* `[Business]` drug prices, undercover/robbery chances, dealer supply, worker earnings, hire cost.
* `[Gangs]` names and ped models of the 12 gang presets. Models that don't exist in your game or
  episode are skipped and logged.
* `[WeaponMemory]` calibration settings; calibration results are saved here too.

## How it's checked

There's no way to run GTA IV in CI, so the checks cover what can be verified without the game:

* **Compile check** (`tools/compile-check`): builds `ModMenuIV.cs` with the same rules ScriptHookDotNet
  uses at runtime: **C# 4**, .NET Framework 4, and only `System`, `System.Drawing`,
  `System.Windows.Forms`, `System.Xml` and the hook. It builds against `tools/shdn-stub`, an API stub
  transcribed from the hook's real C++/CLI headers. The stub keeps the real access levels
  (`Script.Player` is protected, `HandleObject.Handle` is internal), so the build fails if the script
  touches something a real script can't.
* **Scanner test** (`tools/scan-test`): runs the real weapon-memory scanner against synthetic memory
  images (two struct layouts, five strides, the table in the exe image or on the heap, heavy noise and
  decoy copies). It checks that every weapon and every field is found at the exact address and that an
  edit changes only the intended values.

```bash
dotnet build gta-iv-mod-menu/tools/compile-check -c Release
dotnet run --project gta-iv-mod-menu/tools/scan-test -c Release
MODMENU_SEEDS=20 dotnet run --project gta-iv-mod-menu/tools/scan-test -c Release   # wider sweep
```

The `GTA IV mod menu` GitHub Actions workflow runs both and uploads a ready-to-copy `ModMenuIV` zip.

**Not yet verified in game:** nobody has played with this menu in GTA IV yet. The natives and hook
calls it uses were checked against ScriptHookDotNet's source, and the parts that depend on game
physics and AI (drift feel, flying cars, convoy driving) have strength sliders because the right values
can only be tuned in game. Please open an issue with your game version and `ModMenuIV.log` if
something misbehaves.

## Optional: build a `.net.dll`

`build/ModMenuIV.csproj` compiles the same source into `ModMenuIV.net.dll` against **your own**
`ScriptHookDotNet.dll` (shipped with the hook under `scripts\for Developers\bin\`). Don't redistribute
the hook's files.

```bash
dotnet build gta-iv-mod-menu/build -c Release -p:ShdnDll="C:\Games\GTAIV\scripts\for Developers\bin\ScriptHookDotNet.dll"
```

Copy `ModMenuIV.net.dll` and `ModMenuIV.net.ini` from `build/bin/Release/` to `<GTA IV>\scripts\`.
Use **either** the `.cs` **or** the `.net.dll`, not both, or the menu loads twice.

## Project layout

```
gta-iv-mod-menu/
├── scripts/ModMenuIV.cs          the whole mod (drop-in script)
├── scripts/ModMenuIV.ini         settings
├── docs/                         controller setup, controls, weapon memory
├── build/ModMenuIV.csproj        optional .net.dll build
└── tools/
    ├── shdn-stub/                compile-check stand-in for the hook's API (never ship it)
    ├── compile-check/            C# 4 / .NET 4 build of the script
    └── scan-test/                offline test of the weapon-memory scanner
```

## Troubleshooting

* **"ModMenuIV loaded" never shows:** check `ScriptHookDotNet.log`. Either the hook isn't loading
  (game version / ASI loader) or the script failed to compile. Compile errors list a line number.
* **Controller does nothing in the menu:** Settings → Controller should say *connected*. If it says
  *not detected*, follow [docs/PS5_STEAM_SETUP.md](docs/PS5_STEAM_SETUP.md). The keyboard always works.
* **A mod stopped working:** after repeated errors a module pauses itself and logs why in
  `ModMenuIV.log`. Settings → *Resume paused mods* restarts it.
* **Crew or gang members don't appear:** the ped limit is reached, or a model name in `[Gangs]` doesn't
  exist in this episode. The log names the bad model.
* **Weapon memory says "not found":** calibrate while you're in the game world, not on the main menu,
  and see [docs/WEAPON_MEMORY.md](docs/WEAPON_MEMORY.md).

## Credits & license

* ModMenuIV: MIT, see [LICENSE](LICENSE).
* ScriptHookDotNet by Hazard (MIT), based on Aru's C++ ScriptHook. The stub in `tools/shdn-stub` only
  restates its public API so the script can be compile-checked. It contains none of the hook's code.
* Grand Theft Auto IV is a trademark of Take-Two Interactive / Rockstar Games. This project isn't
  affiliated with them.
