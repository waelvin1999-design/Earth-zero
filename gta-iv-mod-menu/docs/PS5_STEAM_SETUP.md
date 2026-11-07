# PS5 DualSense on Steam (PC)

GTA IV only understands Xbox-style (XInput) controllers. **Steam Input** translates a DualSense into
one, and ModMenuIV reads that same XInput controller directly, so the menu and the game see the same
pad.

## 1. Turn on Steam Input for PlayStation controllers

1. Plug the DualSense in with USB-C, or pair it over Bluetooth (hold **Create + PS** until the light
   bar flashes, then pair it in Windows Bluetooth settings).
2. In Steam: **Settings → Controller**.
3. Turn on **Enable Steam Input for PlayStation controllers**. Older Steam clients call it
   **PlayStation Configuration Support**.

## 2. Make sure GTA IV uses it

1. **Library →** right-click **Grand Theft Auto IV: The Complete Edition → Properties → Controller**.
2. Set the override to **Enable Steam Input**.
3. Start the game **from Steam** so Steam Input is active. A downgraded copy works if you still launch
   it through Steam. If you start a separate `.exe`, add it with **Add a Game → Add a Non-Steam Game**
   and launch it from Steam.

The game shows Xbox button icons. That's expected.

## 3. Check it in the menu

Open the menu (**L1 + R1**, or **F4** on the keyboard) → **Settings → Controller**. It should read
`connected (pad 1, xinput1_3)` or similar.

If it says **not detected**:

* Steam Input isn't active for this game (step 2), or the game wasn't started from Steam.
* Another tool is also emulating a controller (DS4Windows, DualSenseX, ...). Use one, not both. If you
  must keep both, set `PadIndex=0..3` in `[Controls]` of `ModMenuIV.ini` to pick the right slot.
* The keyboard always works as a fallback.

## Button names

ModMenuIV shows PlayStation names. Steam maps them to Xbox buttons like this:

| DualSense | Xbox | Menu (when open) |
|---|---|---|
| Cross ✕ | A | Select / toggle |
| Circle ○ | B | Back |
| Square □ | X | Hold for ×10 value steps |
| Triangle △ | Y | — |
| D-Pad | D-Pad | Move / change values |
| L1 + R1 | LB + RB | Open / close the menu |
| L2 / R2 | LT / RT | — |
| L3 / R3 | LS / RS click | — |
| Options | Start | — |
| Create | Back | — |

While the menu is open your character doesn't react to the controller (no phone, no weapon switching).
Turn that off under **Settings → Freeze controls...** if you'd rather keep driving with the menu open.

## Without Steam Input

DS4Windows or DualSenseX in Xbox 360 emulation mode works the same way. ModMenuIV only needs an XInput
device.
