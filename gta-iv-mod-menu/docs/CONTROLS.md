# Controls

Every binding below can be changed in `[Controls]` of `scripts/ModMenuIV.ini`.

## Menu

| Action | Controller (PS5 / Xbox) | Keyboard |
|---|---|---|
| Open / close | L1 + R1 / LB + RB (`PadOpenCombo`) | F4 (`MenuKey`) |
| Up / down | D-Pad Up / Down (hold to scroll) | Up / Down, NumPad 8 / 2 |
| Change a value | D-Pad Left / Right | Left / Right, NumPad 4 / 6 |
| Change by ×10 | hold Square / X while pressing Left / Right | hold Left Shift |
| Select / toggle | Cross / A | Enter, NumPad 5 |
| Back (closes at the top level) | Circle / B | Backspace, NumPad 0 |

By default your character's controls are frozen while the menu is open, so the D-pad doesn't also
open the phone or switch weapons (`FreezeControlsOnFoot`, `FreezeControlsInVehicle`).

## In game (menu closed)

| Mod | Controller | Keyboard |
|---|---|---|
| Sell to a buyer / restock a dealer | D-Pad Down (`InteractButton`) | E (`InteractKey`) |
| Nitro (Vehicles → Nitro on) | L3 (`NitroButton`) | X (`NitroKey`) |
| Car jump (Vehicles → Car jump on) | R3 (`CarJumpButton`) | J (`CarJumpKey`) |
| Drift (Vehicles → Drift mode on) | hold R1 (handbrake) and steer | hold Space and steer |
| Speed boost | hold R2 (throttle) | hold W |
| Super brake | L2 (brake) | S |
| Automatic RPG | hold fire with the RPG | hold fire |
| One punch KO | punch or melee anyone | punch or melee anyone |
| Super jump / super run | the game's jump / sprint | the game's jump / sprint |

## Flying mode

| Action | Controller | Keyboard |
|---|---|---|
| Move toward / away from the camera, strafe | left stick | W / S, A / D |
| Up / down | R2 / L2 | Space / Left Ctrl |
| Fast | hold Cross | hold Left Shift |
| Steer | the camera (right stick / mouse) | the camera |

**Flying cars** (Flying mode → Flying cars): R2 / W flies where the camera points, L2 / S brakes.

## Button name list for the ini

`Cross` (`A`), `Circle` (`B`), `Square` (`X`), `Triangle` (`Y`), `L1` (`LB`), `R1` (`RB`), `L2` (`LT`),
`R2` (`RT`), `L3` (`LS`), `R3` (`RS`), `Options` (`Start`), `Create` (`Share`, `Back`), `DPadUp`,
`DPadDown`, `DPadLeft`, `DPadRight`. Join buttons with `+`. `None` disables a binding.

Keyboard keys use the .NET `Keys` names: `F4`, `E`, `X`, `J`, `Space`, `LShiftKey`, `NumPad5`, ...
