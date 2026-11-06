// ============================================================================
//  EZ Mod Menu for GTA IV (single-player trainer)
//  Runtime: ScriptHookDotNet (HazardX) - drop this file into <GTA IV>\scripts\
//  ScriptHookDotNet compiles *.net.cs files on game start, so no build step
//  is needed. The code sticks to C# 3 so the runtime compiler accepts it.
//
//  Default controls (change them in ModMenu.ini):
//    F4                open / close menu
//    NumPad8 / NumPad2 up / down
//    NumPad4 / NumPad6 change value (left / right)
//    NumPad5 or Enter  select / toggle
//    NumPad0 or Back   go back / close
//    NumPad9 (hold)    vehicle speed boost   (when enabled)
//    NumPad3 (hold)    vehicle instant brake (when enabled)
//    Space             super jump            (when enabled)
//    No-clip: W/S move, Space/Ctrl up/down, Shift faster
// ============================================================================

using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using GTA;

namespace EZModMenu
{
    public delegate void Act();
    public delegate void BoolAct(bool value);
    public delegate void IndexAct(int index);

    // ------------------------------------------------------------------ items
    public abstract class MenuItem
    {
        public string Text;
        public virtual string Value { get { return ""; } }
        public virtual void Select() { }
        public virtual void Left() { }
        public virtual void Right() { }
    }

    public class ActionItem : MenuItem
    {
        Act action;
        public ActionItem(string text, Act action) { Text = text; this.action = action; }
        public override void Select() { if (action != null) action(); }
    }

    public class ToggleItem : MenuItem
    {
        public bool On;
        BoolAct changed;
        public ToggleItem(string text, BoolAct changed) { Text = text; this.changed = changed; }
        public override string Value { get { return On ? "[ON]" : "[OFF]"; } }
        public override void Select() { Set(!On); }
        public override void Left() { Set(!On); }
        public override void Right() { Set(!On); }
        public void Set(bool value) { On = value; if (changed != null) changed(value); }
    }

    public class ListItem : MenuItem
    {
        public string[] Options;
        public int Index;
        IndexAct apply;
        bool applyOnChange;
        public ListItem(string text, string[] options, int start, bool applyOnChange, IndexAct apply)
        {
            Text = text; Options = options; Index = start; this.apply = apply; this.applyOnChange = applyOnChange;
        }
        public override string Value { get { return "< " + Options[Index] + " >"; } }
        public override void Select() { if (apply != null) apply(Index); }
        public override void Left() { Index = (Index - 1 + Options.Length) % Options.Length; if (applyOnChange) Select(); }
        public override void Right() { Index = (Index + 1) % Options.Length; if (applyOnChange) Select(); }
    }

    public class SubmenuItem : MenuItem
    {
        public Menu Target;
        public SubmenuItem(Menu target) { Text = target.Title; Target = target; }
        public override string Value { get { return ">"; } }
    }

    public class Menu
    {
        public string Title;
        public List<MenuItem> Items = new List<MenuItem>();
        public int Index;
        public int Scroll;
        public Menu Parent;
        public Menu(string title) { Title = title; }

        public Menu Sub(string title)
        {
            Menu m = new Menu(title);
            m.Parent = this;
            Items.Add(new SubmenuItem(m));
            return m;
        }
        public void Action(string text, Act a) { Items.Add(new ActionItem(text, a)); }
        public ToggleItem Toggle(string text, BoolAct a) { ToggleItem t = new ToggleItem(text, a); Items.Add(t); return t; }
        public ListItem List(string text, string[] opts, int start, bool live, IndexAct a)
        {
            ListItem l = new ListItem(text, opts, start, live, a); Items.Add(l); return l;
        }
    }

    // ----------------------------------------------------------------- script
    public class ModMenuScript : Script
    {
        // --- keys (overridable from ModMenu.ini)
        Keys keyOpen = Keys.F4, keyUp = Keys.NumPad8, keyDown = Keys.NumPad2,
             keyLeft = Keys.NumPad4, keyRight = Keys.NumPad6, keySelect = Keys.NumPad5,
             keyBack = Keys.NumPad0, keyBoost = Keys.NumPad9, keyBrake = Keys.NumPad3;

        const string IniPath = "scripts\\ModMenu.ini";
        const string LocationsPath = "scripts\\ModMenu.locations.txt";
        const int MaxVisible = 14;

        Menu root, current;
        bool visible;
        GTA.Font titleFont, itemFont, smallFont;
        Color accent = Color.FromArgb(230, 40, 120, 220);
        string toast = ""; int toastUntil;

        // toggles read every tick
        ToggleItem godMode, neverWanted, infSprint, invisible, superJump, noRagdollBike,
                   policeIgnore, everyoneIgnore, noClip, fastSwimRun,
                   infAmmo, vehGod, speedBoost, instantBrake, rainbowCar, seatbelt,
                   noDragOut, spawnInside, spawnGod, freezeTime, showCoords, showSpeed,
                   hideHud, noGravity, lockDensity, explosiveMelee, autoRepair;
        float runMultiplier = 1f, pedDensity = 1f, carDensity = 1f;
        int frozenHour = 12, frozenMinute = 0, rainbowStep;
        bool superJumpLatch;
        List<Ped> bodyguards = new List<Ped>();
        List<Vehicle> spawned = new List<Vehicle>();
        Vector3[] savedPos = new Vector3[8];
        float[] savedHeading = new float[8];
        bool[] savedUsed = new bool[8];

        // ------------------------------------------------------------ data
        static readonly string[] WeaponNames = {
            "Baseball Bat", "Pool Cue", "Knife", "Grenade", "Molotov", "Pistol (Glock)",
            "Desert Eagle", "Pump Shotgun", "Combat Shotgun", "Micro Uzi", "MP5",
            "AK-47", "M4 Carbine", "Combat Sniper", "M40A1 Sniper", "Rocket Launcher" };
        static readonly int[] WeaponIds = { 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18 };

        static readonly string[] WeatherNames = {
            "Extra Sunny", "Sunny", "Sunny & Windy", "Cloudy", "Rain", "Drizzle", "Foggy", "Thunderstorm" };

        static readonly string[] Skins = {
            "PLAYER", "IG_ROMAN", "IG_BRUCIE", "IG_LITTLEJACOB", "IG_PACKIE_MC", "IG_DWAYNE",
            "IG_PLAYBOY_X", "IG_FRANCIS_MC", "IG_DERRICK_MC", "IG_GERRY_MC", "IG_PHIL_BELL",
            "IG_MANNY", "IG_ELIZABETA", "IG_MALLORIE", "IG_MICHELLE", "IG_KATE", "IG_VLAD",
            "IG_DIMITRI", "IG_BERNIE_CRANE", "IG_JIMMY_PEGORINO", "IG_BADMAN",
            "M_Y_COP", "M_Y_SWAT", "M_M_FBI", "M_Y_STROOPER", "M_M_FATCOP_01",
            "M_Y_FIREMAN", "M_M_PARAMEDIC" };

        static readonly string[][] VehicleCats = {
            new string[] { "Super / Sports", "INFERNUS", "TURISMO", "COMET", "BANSHEE", "COQUETTE", "SUPERGT",
                           "SULTANRS", "SULTAN", "FELTZER", "F620", "BULLET", "SUPERD" },
            new string[] { "Muscle", "SABREGT", "SABRE", "SABRE2", "DUKES", "RUINER", "BUCCANEER", "STALION",
                           "VIGERO", "VIGERO2", "VOODOO", "PHOENIX", "FACTION", "TAMPA" },
            new string[] { "Sedans", "ADMIRAL", "COGNOSCENTI", "PRES", "SCHAFTER", "SENTINEL", "ORACLE",
                           "INTRUDER", "MERIT", "PREMIER", "PRIMO", "SOLAIR", "STRATUM", "VINCENT",
                           "WASHINGTON", "WILLARD", "EMPEROR", "ESPERANTO", "MARBELLA", "PINNACLE",
                           "LOKUS", "INGOT", "FEROCI", "LONGSTRETCH", "FUTO", "STRETCH" },
            new string[] { "Compacts", "BLISTA", "DILETTANTE", "CHAVOS", "HAKUMAI", "URANUS", "FORTUNE",
                           "PERENNIAL", "MANANA", "VIRGO", "PEYOTE", "RANCHER" },
            new string[] { "SUVs / Trucks", "CAVALCADE", "HUNTLEY", "LANDSTALKER", "PATRIOT", "REBLA",
                           "FXT", "HABANERO", "BOBCAT", "MINIVAN", "MOONBEAM", "SERRANO" },
            new string[] { "Emergency", "POLICE", "POLICE2", "POLPATRIOT", "NOOSE", "NSTOCKADE", "FBI",
                           "AMBULANCE", "FIRETRUK", "PSTOCKADE", "APC" },
            new string[] { "Industrial / Service", "BENSON", "BIFF", "BOXVILLE", "BURRITO", "BUS", "CABBY",
                           "TAXI", "FLATBED", "FORKLIFT", "MULE", "PACKER", "PHANTOM", "PONY", "RIPLEY",
                           "SPEEDO", "STEED", "STOCKADE", "TRASH", "YANKEE", "MRTASTY", "AIRTUG", "ROMERO" },
            new string[] { "Motorcycles", "NRG900", "PCJ", "SANCHEZ", "FAGGIO", "BOBBER", "HELLFURY",
                           "ZOMBIEB", "AKUMA", "BATI", "BATI2", "DOUBLE", "HEXER", "INNOVATION", "LYCAN",
                           "NIGHTBLADE", "REVENANT", "DIABOLUS", "DAEMON", "HAKUCHOU", "VADER" },
            new string[] { "Helicopters", "ANNIHILATOR", "MAVERICK", "POLMAV", "TOURMAV", "BUZZARD",
                           "SWIFT", "SKYLIFT" },
            new string[] { "Boats", "JETMAX", "SQUALO", "PREDATOR", "MARQUIS", "DINGHY", "REEFER", "TROPIC",
                           "TUGA", "SMUGGLER", "FLOATER", "BLADE" },
        };

        static readonly string[] ColorNames = { "Black", "Graphite", "Silver", "Dark Red", "Red", "Orange",
                                                "Yellow", "Lime", "Green", "Dark Blue", "Blue", "Light Blue",
                                                "Purple", "Pink", "Brown", "Cream", "White" };
        static readonly int[] ColorIds = { 0, 4, 7, 27, 28, 36, 89, 58, 50, 61, 70, 83, 104, 135, 45, 107, 1 };

        // ======================================================== constructor
        public ModMenuScript()
        {
            Interval = 10;
            LoadIni();
            titleFont = new GTA.Font(22F, FontScaling.Pixel);
            itemFont = new GTA.Font(17F, FontScaling.Pixel);
            smallFont = new GTA.Font(14F, FontScaling.Pixel);
            BuildMenu();
            LoadLocations();

            this.KeyDown += new GTA.KeyEventHandler(OnKeyDown);
            this.Tick += new EventHandler(OnTick);
            this.PerFrameDrawing += new GraphicsEventHandler(OnDraw);
        }

        // ======================================================== helpers
        Ped Me { get { return Player.Character; } }
        bool InCar { get { return Me.isInVehicle(); } }
        Vehicle Car { get { return InCar ? Me.CurrentVehicle : null; } }
        int PlayerId { get { return Function.Call<int>("GET_PLAYER_ID"); } }

        void N(string name, params Parameter[] args)
        {
            try { Function.Call(name, args); } catch (Exception) { }
        }

        void Notify(string text)
        {
            toast = text;
            toastUntil = Environment.TickCount + 2500;
        }

        bool ModelExists(Model m)
        {
            try { return Function.Call<bool>("IS_MODEL_IN_CDIMAGE", m.Hash); } catch (Exception) { return false; }
        }

        Vehicle NeedCar()
        {
            Vehicle v = Car;
            if (v == null || !v.Exists()) { Notify("You need to be in a vehicle"); return null; }
            return v;
        }

        // ======================================================== menu tree
        void BuildMenu()
        {
            root = new Menu("EZ MOD MENU");

            // ---------------------------------------------------------- player
            Menu p = root.Sub("Player");
            godMode = p.Toggle("God Mode", delegate(bool on)
            {
                N("SET_CHAR_INVINCIBLE", Me, on);
                N("SET_CHAR_PROOFS", Me, on, on, on, on, on);
                if (on) Heal();
            });
            neverWanted = p.Toggle("Never Wanted", delegate(bool on)
            {
                N("SET_MAX_WANTED_LEVEL", on ? 0 : 6);
                if (on) Player.WantedLevel = 0;
            });
            p.List("Wanted Level", new string[] { "0", "1", "2", "3", "4", "5", "6" }, 0, false, delegate(int i)
            {
                if (neverWanted.On) neverWanted.Set(false);
                Player.WantedLevel = i;
                Notify("Wanted level set to " + i);
            });
            p.Action("Heal & Max Armor", delegate { Heal(); Notify("Healed"); });
            infSprint = p.Toggle("Infinite Sprint", delegate(bool on) { N("SET_PLAYER_NEVER_GETS_TIRED", PlayerId, on); });
            fastSwimRun = p.Toggle("Fast Run / Swim", delegate(bool on)
            {
                N("SET_CHAR_MOVE_ANIM_SPEED_MULTIPLIER", Me, on ? runMultiplier : 1f);
            });
            p.List("Run Speed", new string[] { "1.25x", "1.5x", "2x", "3x" }, 1, true, delegate(int i)
            {
                float[] mult = { 1.25f, 1.5f, 2f, 3f };
                runMultiplier = mult[i];
                if (fastSwimRun.On) N("SET_CHAR_MOVE_ANIM_SPEED_MULTIPLIER", Me, runMultiplier);
            });
            superJump = p.Toggle("Super Jump (Space)", null);
            invisible = p.Toggle("Invisible", delegate(bool on) { N("SET_CHAR_VISIBLE", Me, !on); });
            noRagdollBike = p.Toggle("Never Fall Off Bike", delegate(bool on) { N("SET_CHAR_CAN_BE_KNOCKED_OFF_BIKE", Me, !on); });
            policeIgnore = p.Toggle("Police Ignore Me", delegate(bool on) { N("SET_POLICE_IGNORE_PLAYER", PlayerId, on); });
            everyoneIgnore = p.Toggle("Everyone Ignores Me", delegate(bool on) { N("SET_EVERYONE_IGNORE_PLAYER", PlayerId, on); });
            noClip = p.Toggle("No-Clip / Fly (on foot)", delegate(bool on)
            {
                if (on && InCar) { Notify("Leave the vehicle first"); noClip.On = false; return; }
                N("FREEZE_CHAR_POSITION", Me, on);
                N("SET_CHAR_COLLISION", Me, !on);
                if (on) Notify("No-clip: W/S move, Space/Ctrl up/down, Shift fast");
            });
            explosiveMelee = p.Toggle("Explosive Punches", null);

            Menu money = p.Sub("Money");
            money.Action("+ $10,000", delegate { AddMoney(10000); });
            money.Action("+ $100,000", delegate { AddMoney(100000); });
            money.Action("+ $1,000,000", delegate { AddMoney(1000000); });
            money.Action("+ $10,000,000", delegate { AddMoney(10000000); });
            money.Action("Max Money", delegate { Player.Money = 999999999; Notify("Money maxed"); });
            money.Action("Reset to $0", delegate { Player.Money = 0; Notify("Money reset"); });

            Menu skins = p.Sub("Skin Changer");
            for (int i = 0; i < Skins.Length; i++)
            {
                string skin = Skins[i];
                skins.Action(skin == "PLAYER" ? "Niko Bellic (default)" : skin, delegate { ChangeSkin(skin); });
            }

            Menu guards = p.Sub("Bodyguards");
            guards.Action("Spawn SWAT Bodyguard", delegate { SpawnBodyguard("M_Y_SWAT", 15); });
            guards.Action("Spawn FIB Bodyguard", delegate { SpawnBodyguard("M_M_FBI", 13); });
            guards.Action("Spawn Cop Bodyguard", delegate { SpawnBodyguard("M_Y_COP", 10); });
            guards.Action("Dismiss All Bodyguards", delegate { DismissBodyguards(); });

            p.Action("Clear Tasks / Unstick", delegate { N("CLEAR_CHAR_TASKS_IMMEDIATELY", Me); });
            p.Action("Suicide", delegate { N("SET_CHAR_HEALTH", Me, 0); });

            // --------------------------------------------------------- weapons
            Menu w = root.Sub("Weapons");
            w.Action("Give All Weapons", delegate
            {
                for (int i = 0; i < WeaponIds.Length; i++) N("GIVE_WEAPON_TO_CHAR", Me, WeaponIds[i], 9999, false);
                Notify("All weapons given");
            });
            w.Action("Remove All Weapons", delegate { N("REMOVE_ALL_CHAR_WEAPONS", Me); Notify("Weapons removed"); });
            infAmmo = w.Toggle("Infinite Ammo", null);
            w.Action("Refill Ammo", delegate { RefillAmmo(); Notify("Ammo refilled"); });
            Menu single = w.Sub("Give Single Weapon");
            for (int i = 0; i < WeaponIds.Length; i++)
            {
                int id = WeaponIds[i]; string name = WeaponNames[i];
                single.Action(name, delegate { N("GIVE_WEAPON_TO_CHAR", Me, id, 9999, false); Notify(name + " given"); });
            }

            // -------------------------------------------------------- vehicles
            Menu v = root.Sub("Vehicles");
            Menu spawn = v.Sub("Spawn Vehicle");
            spawnInside = spawn.Toggle("Warp Into Spawned", null); spawnInside.On = true;
            spawnGod = spawn.Toggle("Spawn Invincible", null);
            for (int c = 0; c < VehicleCats.Length; c++)
            {
                string[] cat = VehicleCats[c];
                Menu cm = spawn.Sub(cat[0]);
                for (int i = 1; i < cat.Length; i++)
                {
                    string model = cat[i];
                    cm.Action(model, delegate { SpawnVehicle(model); });
                }
            }
            spawn.Action("Delete All Spawned", delegate
            {
                for (int i = 0; i < spawned.Count; i++)
                    if (spawned[i] != null && spawned[i].Exists() && spawned[i] != Car) spawned[i].Delete();
                spawned.Clear();
                Notify("Spawned vehicles deleted");
            });

            v.Action("Repair Vehicle", delegate { Vehicle c = NeedCar(); if (c != null) { c.Repair(); Notify("Repaired"); } });
            v.Action("Wash Vehicle", delegate { Vehicle c = NeedCar(); if (c != null) { c.Wash(); Notify("Washed"); } });
            v.Action("Flip Upright", delegate { Vehicle c = NeedCar(); if (c != null) N("SET_CAR_ON_GROUND_PROPERLY", c); });
            vehGod = v.Toggle("Invincible Vehicle", delegate(bool on) { ApplyVehGod(Car, on); });
            autoRepair = v.Toggle("Auto Repair", null);
            speedBoost = v.Toggle("Speed Boost (hold " + keyBoost + ")", null);
            instantBrake = v.Toggle("Instant Brake (hold " + keyBrake + ")", null);
            seatbelt = v.Toggle("Seatbelt", delegate(bool on) { N("SET_CHAR_WILL_FLY_THROUGH_WINDSCREEN", Me, !on); });
            noDragOut = v.Toggle("Can't Be Dragged Out", delegate(bool on) { N("SET_CHAR_CANT_BE_DRAGGED_OUT", Me, on); });
            v.List("Doors", new string[] { "Lock", "Unlock" }, 0, false, delegate(int i)
            {
                Vehicle c = NeedCar(); if (c == null) return;
                N("LOCK_CAR_DOORS", c, i == 0 ? 4 : 1);
                Notify(i == 0 ? "Doors locked" : "Doors unlocked");
            });
            Menu paint = v.Sub("Paint");
            paint.List("Primary Color", ColorNames, 4, true, delegate(int i) { Paint(i, true); });
            paint.List("Secondary Color", ColorNames, 0, true, delegate(int i) { Paint(i, false); });
            paint.Action("Random Colors", delegate
            {
                Vehicle c = NeedCar(); if (c == null) return;
                Random r = new Random();
                N("CHANGE_CAR_COLOUR", c, r.Next(0, 134), r.Next(0, 134));
            });
            rainbowCar = paint.Toggle("Rainbow Paint", null);
            v.Action("Max Dirt (make it filthy)", delegate { Vehicle c = NeedCar(); if (c != null) N("SET_VEHICLE_DIRT_LEVEL", c, 15f); });
            v.Action("Explode My Vehicle", delegate { Vehicle c = NeedCar(); if (c != null) c.Explode(); });
            v.Action("Delete My Vehicle", delegate
            {
                Vehicle c = NeedCar(); if (c == null) return;
                Me.Task.LeaveVehicle(c, false);
                Wait(300);
                if (c.Exists()) c.Delete();
            });

            // ----------------------------------------------------------- world
            Menu wd = root.Sub("World");
            wd.List("Weather", WeatherNames, 1, false, delegate(int i)
            {
                N("FORCE_WEATHER_NOW", i);
                Notify("Weather: " + WeatherNames[i]);
            });
            wd.Action("Release Weather", delegate { N("RELEASE_WEATHER"); Notify("Weather released"); });
            string[] hours = new string[24];
            for (int i = 0; i < 24; i++) hours[i] = i.ToString("00") + ":00";
            wd.List("Time of Day", hours, 12, false, delegate(int i)
            {
                frozenHour = i; frozenMinute = 0;
                N("SET_TIME_OF_DAY", i, 0);
                if (freezeTime.On) N("FORCE_TIME_OF_DAY", i, 0);
                Notify("Time set to " + hours[i]);
            });
            freezeTime = wd.Toggle("Freeze Time", delegate(bool on)
            {
                if (on)
                {
                    TimeSpan now = World.CurrentDayTime;
                    frozenHour = now.Hours; frozenMinute = now.Minutes;
                    N("FORCE_TIME_OF_DAY", frozenHour, frozenMinute);
                }
                else N("RELEASE_TIME_OF_DAY");
            });
            wd.List("Game Speed", new string[] { "Normal", "75%", "50%", "25%", "10%" }, 0, true, delegate(int i)
            {
                float[] s = { 1f, 0.75f, 0.5f, 0.25f, 0.1f };
                N("SET_TIME_SCALE", s[i]);
            });
            lockDensity = wd.Toggle("Custom Population", null);
            wd.List("Pedestrian Density", new string[] { "None", "25%", "50%", "100%" }, 3, true, delegate(int i)
            {
                float[] d = { 0f, 0.25f, 0.5f, 1f }; pedDensity = d[i];
            });
            wd.List("Traffic Density", new string[] { "None", "25%", "50%", "100%" }, 3, true, delegate(int i)
            {
                float[] d = { 0f, 0.25f, 0.5f, 1f }; carDensity = d[i];
            });
            noGravity = wd.Toggle("Moon Gravity (vehicles)", delegate(bool on) { N("SET_GRAVITY_OFF", on); });
            wd.Action("Clear Area (cars, peds, fires)", delegate
            {
                Vector3 pos = Me.Position;
                N("CLEAR_AREA", pos.X, pos.Y, pos.Z, 80f, true);
                Notify("Area cleared");
            });
            wd.Action("Kill Nearby Peds", delegate
            {
                Ped[] peds = World.GetPeds(Me.Position, 60f);
                int n = 0;
                foreach (Ped ped in peds)
                    if (ped != null && ped.Exists() && ped != Me && !bodyguards.Contains(ped)) { N("SET_CHAR_HEALTH", ped, 0); n++; }
                Notify(n + " peds killed");
            });
            wd.Action("Explode Nearby Vehicles", delegate
            {
                Vehicle mine = Car;
                Vehicle[] cars = World.GetVehicles(Me.Position, 60f);
                int n = 0;
                foreach (Vehicle car in cars)
                    if (car != null && car.Exists() && car != mine) { car.Explode(); n++; }
                Notify(n + " vehicles exploded");
            });

            // -------------------------------------------------------- teleport
            Menu t = root.Sub("Teleport");
            t.Action("To Map Waypoint", delegate { TeleportToWaypoint(); });
            t.Action("Forward 10m", delegate { Vector3 f = Forward(10f); Move(new Vector3(f.X, f.Y, f.Z + 1f)); });
            t.Action("Up 50m", delegate { Vector3 pp = Me.Position; Move(new Vector3(pp.X, pp.Y, pp.Z + 50f)); });
            Menu save = t.Sub("Save Location");
            Menu load = t.Sub("Load Location");
            for (int i = 0; i < savedPos.Length; i++)
            {
                int slot = i;
                save.Action("Save to Slot " + (slot + 1), delegate
                {
                    savedPos[slot] = Me.Position; savedHeading[slot] = Me.Heading; savedUsed[slot] = true;
                    SaveLocations();
                    Notify("Saved slot " + (slot + 1));
                });
                load.Action("Load Slot " + (slot + 1), delegate
                {
                    if (!savedUsed[slot]) { Notify("Slot " + (slot + 1) + " is empty"); return; }
                    Move(savedPos[slot]); Me.Heading = savedHeading[slot];
                    Notify("Teleported to slot " + (slot + 1));
                });
            }

            // ------------------------------------------------------- misc/HUD
            Menu m = root.Sub("Misc / HUD");
            showCoords = m.Toggle("Show Coordinates", null);
            showSpeed = m.Toggle("Speedometer", null);
            hideHud = m.Toggle("Hide HUD & Radar", delegate(bool on)
            {
                N("DISPLAY_HUD", !on);
                N("DISPLAY_RADAR", !on);
            });
            m.List("Menu Color", new string[] { "Blue", "Red", "Green", "Purple", "Orange", "Pink" }, 0, true, delegate(int i)
            {
                Color[] c = { Color.FromArgb(230, 40, 120, 220), Color.FromArgb(230, 200, 30, 40),
                              Color.FromArgb(230, 30, 160, 70), Color.FromArgb(230, 120, 50, 200),
                              Color.FromArgb(230, 230, 120, 20), Color.FromArgb(230, 220, 60, 150) };
                accent = c[i];
            });
            m.Action("Disable All Toggles", delegate { ResetAll(); Notify("All toggles disabled"); });

            current = root;
        }

        // ======================================================== actions
        void Heal()
        {
            N("SET_CHAR_HEALTH", Me, 200);
            N("ADD_ARMOUR_TO_CHAR", Me, 100);
        }

        void AddMoney(int amount)
        {
            long total = (long)Player.Money + amount;
            Player.Money = (int)Math.Min(total, 999999999L);
            Notify("+$" + amount.ToString("N0"));
        }

        void RefillAmmo()
        {
            for (int i = 0; i < WeaponIds.Length; i++)
            {
                bool has = false;
                try { has = Function.Call<bool>("HAS_CHAR_GOT_WEAPON", Me, WeaponIds[i]); } catch (Exception) { }
                if (has) N("SET_CHAR_AMMO", Me, WeaponIds[i], 9999);
            }
        }

        void ChangeSkin(string name)
        {
            Model model = new Model(name);
            if (!ModelExists(model)) { Notify("Model not available: " + name); return; }
            Player.Model = model;
            Wait(100);
            // re-apply toggles that live on the ped, since the ped was replaced
            if (godMode.On) godMode.Set(true);
            if (invisible.On) invisible.Set(true);
            if (fastSwimRun.On) fastSwimRun.Set(true);
            if (noRagdollBike.On) noRagdollBike.Set(true);
            if (seatbelt.On) seatbelt.Set(true);
            if (noDragOut.On) noDragOut.Set(true);
            Notify("Skin: " + name);
        }

        void SpawnBodyguard(string modelName, int weapon)
        {
            Model model = new Model(modelName);
            if (!ModelExists(model)) { Notify("Model not available"); return; }
            Ped g = World.CreatePed(model, Me.Position.Around(3f));
            if (g == null || !g.Exists()) { Notify("Spawn failed"); return; }
            Player.Group.AddMember(g);
            g.RelationshipGroup = RelationshipGroup.Player;
            N("GIVE_WEAPON_TO_CHAR", g, weapon, 9999, false);
            N("SET_CHAR_HEALTH", g, 300);
            N("ADD_ARMOUR_TO_CHAR", g, 100);
            N("SET_CHAR_ACCURACY", g, 90);
            N("SET_CHAR_WILL_USE_COVER", g, true);
            bodyguards.Add(g);
            Notify("Bodyguard spawned (" + bodyguards.Count + ")");
        }

        void DismissBodyguards()
        {
            foreach (Ped g in bodyguards)
                if (g != null && g.Exists()) { try { Player.Group.RemoveMember(g); } catch (Exception) { } g.NoLongerNeeded(); }
            bodyguards.Clear();
            Notify("Bodyguards dismissed");
        }

        void SpawnVehicle(string name)
        {
            Model model = new Model(name);
            if (!ModelExists(model)) { Notify(name + " is not in this game version"); return; }
            Vector3 pos = Forward(5f);
            Vehicle v = World.CreateVehicle(model, pos);
            if (v == null || !v.Exists()) { Notify("Could not spawn " + name); return; }
            v.Heading = Me.Heading;
            if (spawnGod.On) ApplyVehGod(v, true);
            if (spawnInside.On)
            {
                Vehicle old = Car;
                Me.WarpIntoVehicle(v, VehicleSeat.Driver);
                if (old != null && old.Exists() && spawned.Contains(old)) { old.Delete(); spawned.Remove(old); }
            }
            spawned.Add(v);
            Notify(name + " spawned");
        }

        void ApplyVehGod(Vehicle v, bool on)
        {
            if (v == null || !v.Exists()) return;
            N("SET_CAR_CAN_BE_DAMAGED", v, !on);
            N("SET_CAR_CAN_BE_VISIBLY_DAMAGED", v, !on);
            N("SET_CAN_BURST_CAR_TYRES", v, !on);
            if (on) v.Repair();
        }

        void Paint(int colorIndex, bool primary)
        {
            Vehicle c = NeedCar(); if (c == null) return;
            ListItem pri = null, sec = null;
            foreach (Menu sub in FindMenus("Paint"))
                foreach (MenuItem it in sub.Items)
                {
                    ListItem li = it as ListItem;
                    if (li == null) continue;
                    if (li.Text == "Primary Color") pri = li; else if (li.Text == "Secondary Color") sec = li;
                }
            int p = ColorIds[primary ? colorIndex : (pri != null ? pri.Index : 0)];
            int s = ColorIds[!primary ? colorIndex : (sec != null ? sec.Index : 0)];
            N("CHANGE_CAR_COLOUR", c, p, s);
        }

        List<Menu> FindMenus(string title)
        {
            List<Menu> found = new List<Menu>();
            Stack<Menu> stack = new Stack<Menu>();
            stack.Push(root);
            while (stack.Count > 0)
            {
                Menu m = stack.Pop();
                if (m.Title == title) found.Add(m);
                foreach (MenuItem it in m.Items) { SubmenuItem s = it as SubmenuItem; if (s != null) stack.Push(s.Target); }
            }
            return found;
        }

        Vector3 Forward(float dist)
        {
            float h = Me.Heading * (float)Math.PI / 180f;
            Vector3 p = Me.Position;
            return new Vector3(p.X - (float)Math.Sin(h) * dist, p.Y + (float)Math.Cos(h) * dist, p.Z);
        }

        void Move(Vector3 pos)
        {
            if (InCar) Car.Position = pos;
            else N("SET_CHAR_COORDINATES_NO_OFFSET", Me, pos.X, pos.Y, pos.Z);
        }

        void TeleportToWaypoint()
        {
            Blip wp = Game.GetWaypoint();
            if (wp == null || !wp.Exists()) { Notify("Set a waypoint on the map first"); return; }
            Vector3 target = wp.Position;
            Player.TeleportTo(target.X, target.Y); // ScriptHookDotNet finds the ground height
            Notify("Teleported to waypoint");
        }

        void ResetAll()
        {
            ToggleItem[] all = { godMode, neverWanted, infSprint, invisible, superJump, noRagdollBike, policeIgnore,
                                 everyoneIgnore, noClip, fastSwimRun, infAmmo, vehGod, speedBoost, instantBrake,
                                 rainbowCar, seatbelt, noDragOut, spawnGod, freezeTime, showCoords, showSpeed,
                                 hideHud, noGravity, lockDensity, explosiveMelee, autoRepair };
            foreach (ToggleItem t in all) if (t.On) t.Set(false);
            N("SET_TIME_SCALE", 1f);
        }

        // ======================================================== locations file
        void LoadLocations()
        {
            try
            {
                if (!File.Exists(LocationsPath)) return;
                string[] lines = File.ReadAllLines(LocationsPath);
                System.Globalization.CultureInfo ci = System.Globalization.CultureInfo.InvariantCulture;
                foreach (string line in lines)
                {
                    string[] f = line.Split(' ');
                    if (f.Length < 5) continue;
                    int slot = int.Parse(f[0]);
                    if (slot < 0 || slot >= savedPos.Length) continue;
                    savedPos[slot] = new Vector3(float.Parse(f[1], ci), float.Parse(f[2], ci), float.Parse(f[3], ci));
                    savedHeading[slot] = float.Parse(f[4], ci);
                    savedUsed[slot] = true;
                }
            }
            catch (Exception) { }
        }

        void SaveLocations()
        {
            try
            {
                List<string> lines = new List<string>();
                System.Globalization.CultureInfo ci = System.Globalization.CultureInfo.InvariantCulture;
                for (int i = 0; i < savedPos.Length; i++)
                    if (savedUsed[i])
                        lines.Add(i + " " + savedPos[i].X.ToString(ci) + " " + savedPos[i].Y.ToString(ci) + " " +
                                  savedPos[i].Z.ToString(ci) + " " + savedHeading[i].ToString(ci));
                File.WriteAllLines(LocationsPath, lines.ToArray());
            }
            catch (Exception) { Notify("Could not write " + LocationsPath); }
        }

        // ======================================================== ini
        void LoadIni()
        {
            try
            {
                if (!File.Exists(IniPath)) return;
                foreach (string raw in File.ReadAllLines(IniPath))
                {
                    string line = raw.Trim();
                    if (line.Length == 0 || line[0] == ';' || line[0] == '#' || line[0] == '[') continue;
                    int eq = line.IndexOf('=');
                    if (eq < 0) continue;
                    string k = line.Substring(0, eq).Trim().ToLower();
                    Keys key;
                    try { key = (Keys)Enum.Parse(typeof(Keys), line.Substring(eq + 1).Trim(), true); }
                    catch (Exception) { continue; }
                    switch (k)
                    {
                        case "open": keyOpen = key; break;
                        case "up": keyUp = key; break;
                        case "down": keyDown = key; break;
                        case "left": keyLeft = key; break;
                        case "right": keyRight = key; break;
                        case "select": keySelect = key; break;
                        case "back": keyBack = key; break;
                        case "boost": keyBoost = key; break;
                        case "brake": keyBrake = key; break;
                    }
                }
            }
            catch (Exception) { }
        }

        // ======================================================== input
        void OnKeyDown(object sender, GTA.KeyEventArgs e)
        {
            if (e.Key == keyOpen) { visible = !visible; return; }
            if (!visible) return;

            List<MenuItem> items = current.Items;
            if (e.Key == keyUp) current.Index = (current.Index - 1 + items.Count) % items.Count;
            else if (e.Key == keyDown) current.Index = (current.Index + 1) % items.Count;
            else if (e.Key == keyLeft) Safe(items[current.Index].Left);
            else if (e.Key == keyRight) Safe(items[current.Index].Right);
            else if (e.Key == keySelect || e.Key == Keys.Enter)
            {
                MenuItem it = items[current.Index];
                SubmenuItem sub = it as SubmenuItem;
                if (sub != null) current = sub.Target;
                else Safe(it.Select);
            }
            else if (e.Key == keyBack || e.Key == Keys.Back)
            {
                if (current.Parent != null) current = current.Parent;
                else visible = false;
            }

            // keep the cursor inside the scroll window
            if (current.Index < current.Scroll) current.Scroll = current.Index;
            if (current.Index >= current.Scroll + MaxVisible) current.Scroll = current.Index - MaxVisible + 1;
        }

        void Safe(Act a)
        {
            try { a(); } catch (Exception ex) { Notify("Error: " + ex.Message); }
        }

        // ======================================================== tick
        void OnTick(object sender, EventArgs e)
        {
            Ped me = Me;
            if (me == null || !me.Exists()) return;

            if (godMode.On)
            {
                N("SET_CHAR_INVINCIBLE", me, true);
                if (me.Health < 100) Heal();
            }
            if (neverWanted.On && Player.WantedLevel > 0) Player.WantedLevel = 0;
            if (infAmmo.On) RefillAmmo();
            if (invisible.On) N("SET_CHAR_VISIBLE", me, false);

            if (lockDensity.On)
            {
                N("SET_PED_DENSITY_MULTIPLIER", pedDensity);
                N("SET_CAR_DENSITY_MULTIPLIER", carDensity);
            }
            if (freezeTime.On) N("FORCE_TIME_OF_DAY", frozenHour, frozenMinute);
            if (hideHud.On) { N("DISPLAY_HUD", false); N("DISPLAY_RADAR", false); }

            // super jump: give an upward kick the moment space is pressed on foot
            if (superJump.On && !InCar)
            {
                bool down = isKeyPressed(Keys.Space);
                if (down && !superJumpLatch)
                {
                    Vector3 vel = me.Velocity;
                    N("SET_CHAR_VELOCITY", me, vel.X * 2f, vel.Y * 2f, 14f);
                }
                superJumpLatch = down;
            }

            if (explosiveMelee.On && !InCar)
            {
                bool punching = false;
                try { punching = Function.Call<bool>("IS_CHAR_IN_MELEE_COMBAT", me); } catch (Exception) { }
                if (punching && isKeyPressed(Keys.LButton))
                {
                    Vector3 f = Forward(1.6f);
                    N("ADD_EXPLOSION", f.X, f.Y, f.Z, 0, 0.6f, true, false, 0.4f);
                }
            }

            if (noClip.On) NoClipTick(me);

            Vehicle car = Car;
            if (car != null && car.Exists())
            {
                if (vehGod.On) ApplyVehGod(car, true);
                if (autoRepair.On && car.Health < 900) car.Repair();
                if (speedBoost.On && isKeyPressed(keyBoost)) N("SET_CAR_FORWARD_SPEED", car, car.Speed + 1.2f);
                if (instantBrake.On && isKeyPressed(keyBrake)) N("SET_CAR_FORWARD_SPEED", car, 0f);
                if (rainbowCar.On)
                {
                    rainbowStep = (rainbowStep + 1) % 134;
                    N("CHANGE_CAR_COLOUR", car, rainbowStep, (rainbowStep + 67) % 134);
                }
            }

            // forget bodyguards that died or vanished
            bodyguards.RemoveAll(delegate(Ped g) { return g == null || !g.Exists() || !g.isAlive; });
        }

        void NoClipTick(Ped me)
        {
            if (InCar) { noClip.Set(false); return; }
            Vector3 dir = Game.CurrentCamera.Direction;
            float speed = isKeyPressed(Keys.ShiftKey) ? 2.5f : 0.5f;
            Vector3 pos = me.Position;
            float x = pos.X, y = pos.Y, z = pos.Z;
            if (isKeyPressed(Keys.W)) { x += dir.X * speed; y += dir.Y * speed; z += dir.Z * speed; }
            if (isKeyPressed(Keys.S)) { x -= dir.X * speed; y -= dir.Y * speed; z -= dir.Z * speed; }
            if (isKeyPressed(Keys.Space)) z += speed;
            if (isKeyPressed(Keys.ControlKey)) z -= speed;
            N("SET_CHAR_COORDINATES_NO_OFFSET", me, x, y, z);
            me.Heading = (float)(Math.Atan2(-dir.X, dir.Y) * 180.0 / Math.PI);
        }

        // ======================================================== drawing
        void OnDraw(object sender, GraphicsEventArgs e)
        {
            e.Graphics.Scaling = FontScaling.Pixel;

            if (showCoords.On)
            {
                Vector3 p = Me.Position;
                e.Graphics.DrawText(string.Format("X {0:0.0}  Y {1:0.0}  Z {2:0.0}  H {3:0}", p.X, p.Y, p.Z, Me.Heading),
                    new RectangleF(20, 8, 500, 20), TextAlignment.Left, Color.White, smallFont);
            }
            if (showSpeed.On && InCar)
            {
                float ms = Car.Speed;
                e.Graphics.DrawText(string.Format("{0:0} km/h  |  {1:0} mph", ms * 3.6f, ms * 2.237f),
                    new RectangleF(20, 28, 300, 20), TextAlignment.Left, Color.White, smallFont);
            }
            if (Environment.TickCount < toastUntil)
            {
                e.Graphics.DrawRectangle(new RectangleF(20, 640, 420, 30), Color.FromArgb(200, 0, 0, 0));
                e.Graphics.DrawText(toast, new RectangleF(30, 645, 400, 22), TextAlignment.Left, Color.White, itemFont);
            }

            if (!visible) return;

            float x = 40, y = 60, w = 400, rowH = 28;
            List<MenuItem> items = current.Items;
            int shown = Math.Min(MaxVisible, items.Count);

            // header
            e.Graphics.DrawRectangle(new RectangleF(x, y, w, 46), accent);
            e.Graphics.DrawText(current.Title.ToUpper(), new RectangleF(x, y + 10, w, 30), TextAlignment.Center, Color.White, titleFont);
            y += 46;

            // items
            for (int i = 0; i < shown; i++)
            {
                int idx = current.Scroll + i;
                if (idx >= items.Count) break;
                MenuItem it = items[idx];
                bool sel = idx == current.Index;
                e.Graphics.DrawRectangle(new RectangleF(x, y, w, rowH),
                    sel ? Color.FromArgb(235, 240, 240, 240) : Color.FromArgb(190, 10, 10, 14));
                Color fg = sel ? Color.Black : Color.White;
                e.Graphics.DrawText(it.Text, new RectangleF(x + 12, y + 4, w - 150, rowH), TextAlignment.Left, fg, itemFont);
                string val = it.Value;
                Color valColor = fg;
                ToggleItem tg = it as ToggleItem;
                if (tg != null) valColor = tg.On ? Color.FromArgb(255, 40, 200, 80) : Color.FromArgb(255, 210, 60, 60);
                if (val.Length > 0)
                    e.Graphics.DrawText(val, new RectangleF(x + w - 160, y + 4, 148, rowH), TextAlignment.Right, valColor, itemFont);
                y += rowH;
            }

            // footer
            e.Graphics.DrawRectangle(new RectangleF(x, y, w, 24), Color.FromArgb(220, 0, 0, 0));
            e.Graphics.DrawText((current.Index + 1) + " / " + items.Count, new RectangleF(x + 10, y + 3, 80, 20),
                TextAlignment.Left, Color.White, smallFont);
            e.Graphics.DrawText(keyUp + "/" + keyDown + " move  " + keySelect + " select  " + keyBack + " back",
                new RectangleF(x + 90, y + 3, w - 100, 20), TextAlignment.Right, Color.Silver, smallFont);
        }
    }
}
