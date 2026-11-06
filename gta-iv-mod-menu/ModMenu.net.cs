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
//
//  PS5 / Xbox controller (Steam Input or DS4Windows):
//    L1 + D-pad Right  open / close menu
//    D-pad             move / change value (hold to repeat)
//    Cross / Circle    select / back
// ============================================================================

using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using GTA;
using GTA.Native;

namespace EZModMenu
{
    // ------------------------------------------------------------- controller
    // Reads the gamepad through XInput. A PS5 DualSense shows up here when Steam
    // Input is on for GTA IV (Steam translates it into an XInput pad), or when a
    // tool such as DS4Windows / DualSenseX is emulating an Xbox controller.
    [StructLayout(LayoutKind.Sequential)]
    public struct XInputGamepad
    {
        public ushort Buttons;
        public byte LeftTrigger, RightTrigger;
        public short ThumbLX, ThumbLY, ThumbRX, ThumbRY;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct XInputState
    {
        public uint PacketNumber;
        public XInputGamepad Gamepad;
    }

    public static class Pad
    {
        // XInput bit masks, named after the PlayStation buttons they map to
        public const int DPadUp = 0x0001, DPadDown = 0x0002, DPadLeft = 0x0004, DPadRight = 0x0008,
                         Options = 0x0010, Share = 0x0020, L3 = 0x0040, R3 = 0x0080,
                         L1 = 0x0100, R1 = 0x0200, Cross = 0x1000, Circle = 0x2000,
                         Square = 0x4000, Triangle = 0x8000;
        // pseudo buttons for the analog triggers
        public const int L2 = 0x10000, R2 = 0x20000;

        [DllImport("xinput1_4.dll", EntryPoint = "XInputGetState")]
        static extern int Get14(int index, ref XInputState state);
        [DllImport("xinput1_3.dll", EntryPoint = "XInputGetState")]
        static extern int Get13(int index, ref XInputState state);
        [DllImport("xinput9_1_0.dll", EntryPoint = "XInputGetState")]
        static extern int Get910(int index, ref XInputState state);

        static int library; // 0 = 1_4, 1 = 1_3, 2 = 9_1_0, 3 = none available
        public static bool Available { get { return library < 3; } }

        static int Get(int index, ref XInputState s)
        {
            while (library < 3)
            {
                try
                {
                    if (library == 0) return Get14(index, ref s);
                    if (library == 1) return Get13(index, ref s);
                    return Get910(index, ref s);
                }
                catch (DllNotFoundException) { library++; }
                catch (EntryPointNotFoundException) { library++; }
            }
            return -1;
        }

        static int pad = -1, nextScan;

        // Buttons held on the first connected controller (0 if none). Asking XInput about
        // empty slots is slow, so with no controller we only look again every 2 seconds.
        public static int Read()
        {
            XInputState s = new XInputState();
            if (pad >= 0 && Get(pad, ref s) == 0) return Buttons(s);
            pad = -1;
            if (Environment.TickCount < nextScan) return 0;
            nextScan = Environment.TickCount + 2000;
            for (int i = 0; i < 4; i++)
            {
                if (Get(i, ref s) != 0) continue;
                pad = i;
                return Buttons(s);
            }
            return 0;
        }

        static int Buttons(XInputState s)
        {
            int b = s.Gamepad.Buttons;
            if (s.Gamepad.LeftTrigger > 100) b |= L2;
            if (s.Gamepad.RightTrigger > 100) b |= R2;
            return b;
        }

        public static int Parse(string name)
        {
            switch (name.Trim().ToLower())
            {
                case "dpadup": case "up": return DPadUp;
                case "dpaddown": case "down": return DPadDown;
                case "dpadleft": case "left": return DPadLeft;
                case "dpadright": case "right": return DPadRight;
                case "options": case "start": return Options;
                case "share": case "create": case "back": return Share;
                case "l1": case "lb": return L1;
                case "r1": case "rb": return R1;
                case "l2": case "lt": return L2;
                case "r2": case "rt": return R2;
                case "l3": case "ls": return L3;
                case "r3": case "rs": return R3;
                case "cross": case "a": return Cross;
                case "circle": case "b": return Circle;
                case "square": case "x": return Square;
                case "triangle": case "y": return Triangle;
            }
            return 0;
        }

        public static int ParseCombo(string combo)
        {
            int mask = 0;
            foreach (string part in combo.Split('+')) mask |= Parse(part);
            return mask;
        }
    }

    public class Zombie
    {
        public Ped Ped, Target;
    }

    public class RisingCorpse
    {
        public Ped Body;
        public int At;
    }

    public class Fighter
    {
        public Ped Ped, Target;
        public int Side;
    }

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
        List<Ped> bodyguards = new List<Ped>(); // spawned bodyguards and recruited pedestrians
        const int MaxFollowers = 7;              // GTA IV groups hold the leader plus 7 members
        Keys keyWaypoint = Keys.None, keyRecruit = Keys.None, keySell = Keys.None;
        ToggleItem autoWaypoint;
        Vector3 lastWaypoint; bool hadWaypoint;

        // --- controller
        bool padEnabled = true, padLockPlayer = true, openedByPad;
        int padOpen = Pad.L1 | Pad.DPadRight, padSelect = Pad.Cross, padBack = Pad.Circle;
        int padWaypoint = 0;
        int padPrev, padNextRepeat, nextWaypointCheck;

        // --- recruiting
        ListItem recruitWeapon;
        static readonly string[] RecruitWeaponNames = { "Keep their own", "Baseball Bat", "Knife", "Pistol", "Micro Uzi", "AK-47", "M4" };
        static readonly int[] RecruitWeaponIds = { 0, 1, 3, 7, 12, 14, 15 };

        // --- drug dealing
        static readonly string[] DrugNames = { "Weed", "Cocaine", "Heroin", "Meth" };
        static readonly int[] DrugBuyPrice = { 15, 80, 120, 100 };     // per unit from the supplier
        static readonly int[] DrugSellMin = { 30, 150, 220, 170 };     // street price range per unit
        static readonly int[] DrugSellMax = { 60, 280, 400, 320 };
        static readonly int[] DrugHeat = { 3, 8, 12, 10 };             // % chance a deal draws police attention
        int[] stash = new int[4];
        ListItem dealDrug, dealAmount;
        ToggleItem dealHud;
        int dealsDone, dealEarnings;
        List<Ped> customers = new List<Ped>();
        Random rng = new Random();

        // --- gang fights
        static readonly string[] GangNames = { "Albanians", "Russians", "Irish", "Jamaicans", "Koreans",
                                               "Triads", "Spanish Lords", "Bikers", "Northwood Gang", "Italian Mob" };
        static readonly string[] GangModels = { "M_Y_GALB_LO_01", "M_Y_GRUS_LO_01", "M_Y_GIRI_LO_01", "M_Y_GJAM_LO_01",
                                                "M_Y_GKOR_LO_01", "M_Y_GTRI_LO_01", "M_Y_GLTN_LO_01", "M_Y_GBIK_LO_01",
                                                "M_Y_GAFR_LO_01", "M_M_GITA_LO_01" };
        static readonly string[] MeleeNames = { "Fists", "Baseball Bats", "Knives", "Pool Cues", "Mixed Melee" };
        ListItem gangA, gangB, gangSize, gangWeapons, gangSide;
        string sideAName = "", sideBName = "";
        bool fightActive;
        int nextFightUpdate;
        const int GroupSideA = 23, GroupSideB = 24; // mission relationship groups 1 and 2

        // --- zombies
        const int GroupZombie = 25;                   // mission relationship group 3
        ToggleItem zombieMode, zombieInfection;
        ListItem zombieTargets, zombieSpeed, zombieHealth, zombieCap;
        List<Zombie> zombies = new List<Zombie>();
        List<RisingCorpse> rising = new List<RisingCorpse>();
        int zombieKills, nextZombieUpdate;
        static readonly float[] ZombieSpeeds = { 0.6f, 0.85f, 1.3f };
        static readonly int[] ZombieHealths = { 120, 220, 450 };
        static readonly int[] ZombieCaps = { 15, 25, 40 };
        static readonly string[] HordeModels = { "M_Y_GALB_LO_01", "M_Y_GRUS_LO_01", "M_Y_GIRI_LO_01", "M_Y_GJAM_LO_01",
                                                 "M_Y_GKOR_LO_01", "M_Y_GTRI_LO_01", "M_Y_GLTN_LO_01", "M_Y_GBIK_LO_01",
                                                 "M_Y_COP", "M_Y_FIREMAN", "M_M_PARAMEDIC" };

        // --- ragdoll lasso
        ToggleItem lassoOn;
        ListItem lassoStyle;
        Ped held;
        float holdDist = 6f;
        int heldFarSince, nextRagdollRefresh;
        Keys keyLasso = Keys.MButton, keyThrow = Keys.T, keyCloser = Keys.Subtract, keyFarther = Keys.Add;
        int padLasso = Pad.R3, padThrow = Pad.L1 | Pad.R3;
        int padHeldNow, padPressedNow;
        Dictionary<Keys, bool> keyPrev = new Dictionary<Keys, bool>();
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
            root.Action("Teleport to Waypoint", delegate { TeleportToWaypoint(); });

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
            p.Action("Ragdoll Myself", delegate { Ragdollize(Me, 3000); });
            p.Action("Suicide", delegate { N("SET_CHAR_HEALTH", Me, 0); });

            BuildRecruitMenu(root.Sub("Recruit Pedestrians"));
            BuildDrugMenu(root.Sub("Drug Dealing"));
            BuildGangMenu(root.Sub("Gang Fights"));
            BuildZombieMenu(root.Sub("Zombie Mode"));
            BuildLassoMenu(root.Sub("Ragdoll Lasso"));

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
            autoWaypoint = t.Toggle("Auto-Teleport When Waypoint Is Set", null);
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

        // ======================================================== waypoint
        Blip CurrentWaypoint()
        {
            try
            {
                Blip wp = Game.GetWaypoint();
                if (wp != null && wp.Exists()) return wp;
            }
            catch (Exception) { }
            return null;
        }

        bool GroundZ(float x, float y, out float z)
        {
            z = 0f;
            try
            {
                Pointer p = new Pointer(typeof(float));
                Function.Call("GET_GROUND_Z_FOR_3D_COORD", x, y, 1000f, p);
                z = (float)p;
                return z != 0f;
            }
            catch (Exception) { return false; }
        }

        void FreezeSelf(bool on)
        {
            if (InCar) N("FREEZE_CAR_POSITION", Car, on);
            else N("FREEZE_CHAR_POSITION", Me, on);
        }

        // Works on foot and in a vehicle (the vehicle comes with you).
        void TeleportToWaypoint()
        {
            Blip wp = CurrentWaypoint();
            if (wp == null) { Notify("Set a waypoint on the map first"); return; }
            Vector3 target = wp.Position;
            float x = target.X, y = target.Y;

            // park high above the spot, frozen, while the city streams in
            FreezeSelf(true);
            Move(new Vector3(x, y, 250f));
            N("LOAD_SCENE", x, y, 30f);
            float ground = 0f;
            bool found = false;
            for (int i = 0; i < 25 && !found; i++)
            {
                N("REQUEST_COLLISION_AT_POSN", x, y, 30f);
                Wait(100);
                found = GroundZ(x, y, out ground);
            }
            FreezeSelf(false);

            if (found) Move(new Vector3(x, y, ground + 1.5f));
            else if (!InCar) Player.TeleportTo(x, y);      // ScriptHookDotNet's own ground search
            else Move(new Vector3(x, y, 40f));
            lastWaypoint = target; hadWaypoint = true;
            Notify("Teleported to waypoint");
        }

        void AutoWaypointTick()
        {
            Blip wp = CurrentWaypoint();
            if (wp == null) { hadWaypoint = false; return; }
            Vector3 p = wp.Position;
            if (hadWaypoint && Math.Abs(p.X - lastWaypoint.X) < 1f && Math.Abs(p.Y - lastWaypoint.Y) < 1f) return;
            TeleportToWaypoint();
        }

        // ======================================================== shared ped helpers
        static float Dist(Vector3 a, Vector3 b)
        {
            float dx = a.X - b.X, dy = a.Y - b.Y, dz = a.Z - b.Z;
            return (float)Math.Sqrt(dx * dx + dy * dy + dz * dz);
        }

        static readonly string[] CopModels = { "M_Y_COP", "M_M_FATCOP_01", "M_Y_SWAT", "M_M_FBI", "M_Y_STROOPER",
                                               "M_Y_COP_TRAFFIC", "M_M_ARMOURED", "M_Y_NHELIPILOT" };
        int[] copHashes;

        bool IsCop(Ped p)
        {
            if (copHashes == null)
            {
                copHashes = new int[CopModels.Length];
                for (int i = 0; i < CopModels.Length; i++) copHashes[i] = new Model(CopModels[i]).Hash;
            }
            int h;
            try { h = p.Model.Hash; } catch (Exception) { return false; }
            for (int i = 0; i < copHashes.Length; i++) if (copHashes[i] == h) return true;
            return false;
        }

        bool IsFighter(Ped p)
        {
            foreach (Fighter f in fighters) if (f.Ped == p) return true;
            return false;
        }

        // A random street pedestrian we are allowed to use (not you, not yours, not busy)
        bool IsFreePed(Ped p)
        {
            return p != null && p.Exists() && p != Me && p.isAlive && !p.isInVehicle()
                && !bodyguards.Contains(p) && !IsFighter(p) && !IsZombie(p) && p != held;
        }

        Ped NearestFreePed(float radius, bool allowCops)
        {
            Ped best = null; float bestDist = radius;
            Vector3 me = Me.Position;
            foreach (Ped p in World.GetPeds(me, radius))
            {
                if (!IsFreePed(p) || (!allowCops && IsCop(p))) continue;
                float d = Dist(me, p.Position);
                if (d < bestDist) { bestDist = d; best = p; }
            }
            return best;
        }

        void GiveAndEquip(Ped p, int weapon, int ammo)
        {
            if (weapon <= 0) return;
            N("GIVE_WEAPON_TO_CHAR", p, weapon, ammo, false);
            N("SET_CURRENT_CHAR_WEAPON", p, weapon, true);
        }

        // ======================================================== recruiting
        void BuildRecruitMenu(Menu r)
        {
            r.Action("Recruit Nearest Pedestrian", delegate { RecruitNearest(); });
            r.Action("Recruit Everyone Nearby", delegate { RecruitNearby(); });
            recruitWeapon = r.List("Arm Recruits With", RecruitWeaponNames, 0, false, delegate(int i)
            {
                foreach (Ped p in bodyguards) if (p.Exists()) GiveAndEquip(p, RecruitWeaponIds[i], 9999);
                Notify("Recruits armed: " + RecruitWeaponNames[i]);
            });
            r.Action("Heal & Armor Recruits", delegate
            {
                foreach (Ped p in bodyguards) if (p.Exists()) { N("SET_CHAR_HEALTH", p, 200); N("ADD_ARMOUR_TO_CHAR", p, 100); }
                Notify("Recruits healed");
            });
            r.Action("Recruits Count", delegate { Notify(bodyguards.Count + " / " + MaxFollowers + " followers"); });
            r.Action("Dismiss All Recruits", delegate { DismissBodyguards(); });
        }

        bool Recruit(Ped p)
        {
            if (bodyguards.Count >= MaxFollowers) { Notify("Your crew is full (" + MaxFollowers + ")"); return false; }
            N("SET_CHAR_AS_MISSION_CHAR", p);             // keeps the game from despawning them
            N("CLEAR_CHAR_TASKS_IMMEDIATELY", p);
            Player.Group.AddMember(p);
            p.RelationshipGroup = RelationshipGroup.Player;
            N("SET_CHAR_NEVER_LEAVES_GROUP", p, true);
            N("SET_CHAR_WILL_USE_COVER", p, true);
            N("SET_CHAR_ACCURACY", p, 75);
            if (recruitWeapon != null) GiveAndEquip(p, RecruitWeaponIds[recruitWeapon.Index], 9999);
            bodyguards.Add(p);
            return true;
        }

        void RecruitNearest()
        {
            Ped p = NearestFreePed(12f, false);
            if (p == null) { Notify("No one nearby to recruit"); return; }
            if (Recruit(p)) Notify("Pedestrian recruited (" + bodyguards.Count + "/" + MaxFollowers + ")");
        }

        void RecruitNearby()
        {
            int n = 0;
            foreach (Ped p in World.GetPeds(Me.Position, 25f))
            {
                if (bodyguards.Count >= MaxFollowers) break;
                if (IsFreePed(p) && !IsCop(p) && Recruit(p)) n++;
            }
            Notify(n == 0 ? "No one nearby to recruit" : n + " recruited (" + bodyguards.Count + "/" + MaxFollowers + ")");
        }

        // ======================================================== drug dealing
        void BuildDrugMenu(Menu d)
        {
            dealDrug = d.List("Product", DrugNames, 0, false, null);
            dealAmount = d.List("Amount to Buy", new string[] { "1", "5", "10", "25", "50" }, 2, false, null);
            d.Action("Buy From Supplier", delegate { BuyDrugs(); });
            d.Action("Sell to Nearest Pedestrian", delegate { SellDrugs(); });
            d.Action("Flush Stash", delegate { for (int i = 0; i < stash.Length; i++) stash[i] = 0; Notify("Stash flushed"); });
            dealHud = d.Toggle("Show Stash on Screen", null); dealHud.On = true;
            d.Action("Dealer Stats", delegate { Notify(dealsDone + " deals, $" + dealEarnings.ToString("N0") + " earned"); });
            d.Action("How It Works", delegate
            {
                Notify("Buy, walk up to people, sell. Night pays more. Cops bust you.");
            });
        }

        void BuyDrugs()
        {
            int drug = dealDrug.Index;
            int amount = int.Parse(dealAmount.Options[dealAmount.Index]);
            int cost = DrugBuyPrice[drug] * amount;
            if (Player.Money < cost) { Notify("Need $" + cost.ToString("N0") + " for that"); return; }
            Player.Money -= cost;
            stash[drug] += amount;
            Notify("Bought " + amount + " " + DrugNames[drug] + " for $" + cost.ToString("N0"));
        }

        void SellDrugs()
        {
            int drug = dealDrug.Index;
            if (InCar) { Notify("Get out of the car to deal"); return; }
            if (stash[drug] <= 0) { Notify("You have no " + DrugNames[drug] + " - buy some first"); return; }

            Ped buyer = NearestFreePed(5f, true);
            if (buyer == null) { Notify("Walk up closer to someone"); return; }
            if (customers.Contains(buyer)) { Notify("They already bought from you"); return; }
            customers.Add(buyer);
            if (customers.Count > 60) customers.RemoveAt(0);
            N("TASK_TURN_CHAR_TO_FACE_CHAR", buyer, Me);

            if (IsCop(buyer))
            {
                stash[drug] = 0;
                if (!neverWanted.On) Player.WantedLevel = Math.Max(Player.WantedLevel, 2);
                Notify("You tried to sell to a cop! " + DrugNames[drug] + " confiscated");
                return;
            }
            if (rng.Next(100) < 25) { Notify("\"Not interested, man.\""); return; }

            int maxUnits = drug == 0 ? 5 : 3;
            int units = Math.Min(stash[drug], rng.Next(1, maxUnits + 1));
            int each = rng.Next(DrugSellMin[drug], DrugSellMax[drug] + 1);
            int hour = World.CurrentDayTime.Hours;
            bool night = hour >= 22 || hour < 5;
            if (night) each = each * 5 / 4;
            int total = each * units;

            stash[drug] -= units;
            AddMoneySilently(total);
            dealsDone++; dealEarnings += total;

            string msg = "Sold " + units + " " + DrugNames[drug] + " for $" + total.ToString("N0") + (night ? " (night price)" : "");
            if (!neverWanted.On && rng.Next(100) < DrugHeat[drug])
            {
                Player.WantedLevel = Math.Max(Player.WantedLevel, 1);
                msg += " - someone called the cops!";
            }
            Notify(msg);
        }

        void AddMoneySilently(int amount)
        {
            long total = (long)Player.Money + amount;
            Player.Money = (int)Math.Min(total, 999999999L);
        }

        // ======================================================== gang fights
        List<Fighter> fighters = new List<Fighter>();

        void BuildGangMenu(Menu g)
        {
            gangA = g.List("Gang A", GangNames, 0, false, null);
            gangB = g.List("Gang B", GangNames, 1, false, null);
            gangSize = g.List("Fighters per Side", new string[] { "2", "4", "6", "8", "10" }, 1, false, null);
            gangWeapons = g.List("Weapons", MeleeNames, 4, false, null);
            gangSide = g.List("You", new string[] { "Stay Neutral", "Fight With Gang A", "Fight With Gang B" }, 0, false, null);
            g.Action("Start Gang Fight", delegate { StartGangFight(); });
            g.Action("Street Brawl (nearby people, melee)", delegate { StreetBrawl(); });
            g.Action("End Fight & Clean Up", delegate { EndFight(true); });
        }

        int PickMelee()
        {
            switch (gangWeapons.Index)
            {
                case 0: return 0;  // fists
                case 1: return 1;  // baseball bat
                case 2: return 3;  // knife
                case 3: return 2;  // pool cue
            }
            int[] mixed = { 0, 1, 2, 3, 1, 3 };
            return mixed[rng.Next(mixed.Length)];
        }

        void PrepareFighter(Ped p, int side)
        {
            N("SET_CHAR_AS_MISSION_CHAR", p);
            N("CLEAR_CHAR_TASKS_IMMEDIATELY", p);
            N("REMOVE_ALL_CHAR_WEAPONS", p);              // melee only: no guns allowed
            GiveAndEquip(p, PickMelee(), 1);
            int mine = side == 0 ? GroupSideA : GroupSideB;
            int theirs = side == 0 ? GroupSideB : GroupSideA;
            N("SET_CHAR_RELATIONSHIP_GROUP", p, mine);
            N("SET_CHAR_RELATIONSHIP", p, 5, theirs);      // 5 = hate
            N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", p, true); // don't run away, just fight
            N("SET_CHAR_KEEP_TASK", p, true);
            N("SET_CHAR_HEALTH", p, 200);

            int yourSide = gangSide.Index - 1; // -1 neutral, 0 A, 1 B
            if (yourSide >= 0 && yourSide != side) N("SET_CHAR_RELATIONSHIP", p, 5, 0); // they hate the player group

            Fighter f = new Fighter();
            f.Ped = p; f.Side = side;
            fighters.Add(f);
        }

        void StartGangFight()
        {
            if (fightActive) EndFight(false);
            int size = int.Parse(gangSize.Options[gangSize.Index]);
            Model ma = new Model(GangModels[gangA.Index]);
            Model mb = new Model(GangModels[gangB.Index]);
            if (!ModelExists(ma) || !ModelExists(mb)) { Notify("A gang model is missing in this game version"); return; }

            float h = Me.Heading * (float)Math.PI / 180f;
            Vector3 center = Forward(14f);
            float rx = (float)Math.Cos(h), ry = (float)Math.Sin(h); // points to your right
            for (int side = 0; side < 2; side++)
            {
                float offset = side == 0 ? -7f : 7f;
                for (int i = 0; i < size; i++)
                {
                    Vector3 pos = new Vector3(center.X + rx * offset + (float)(rng.NextDouble() * 4 - 2),
                                              center.Y + ry * offset + (float)(rng.NextDouble() * 4 - 2), center.Z);
                    Ped p = World.CreatePed(side == 0 ? ma : mb, pos);
                    if (p == null || !p.Exists()) continue;
                    PrepareFighter(p, side);
                }
            }
            sideAName = GangNames[gangA.Index];
            sideBName = GangNames[gangB.Index];
            if (sideAName == sideBName) { sideAName += " (A)"; sideBName += " (B)"; }
            BeginFight();
        }

        void StreetBrawl()
        {
            if (fightActive) EndFight(false);
            List<Ped> crowd = new List<Ped>();
            foreach (Ped p in World.GetPeds(Me.Position, 35f))
                if (IsFreePed(p) && !IsCop(p)) crowd.Add(p);
            if (crowd.Count < 2) { Notify("Not enough people around for a brawl"); return; }
            // shuffle, then alternate sides
            for (int i = crowd.Count - 1; i > 0; i--) { int j = rng.Next(i + 1); Ped t = crowd[i]; crowd[i] = crowd[j]; crowd[j] = t; }
            for (int i = 0; i < crowd.Count && i < 20; i++) PrepareFighter(crowd[i], i % 2);
            sideAName = "Red Team"; sideBName = "Blue Team";
            BeginFight();
        }

        void BeginFight()
        {
            fightActive = true;
            nextFightUpdate = 0;
            FightTick();
            Notify(sideAName + " vs " + sideBName + " - fight!");
        }

        int AliveOnSide(int side)
        {
            int n = 0;
            foreach (Fighter f in fighters) if (f.Side == side && f.Ped.Exists() && f.Ped.isAlive) n++;
            return n;
        }

        // Every second: anyone without a living target goes after the nearest enemy.
        void FightTick()
        {
            if (!fightActive || Environment.TickCount < nextFightUpdate) return;
            nextFightUpdate = Environment.TickCount + 1000;
            int yourSide = gangSide.Index - 1;

            foreach (Fighter f in fighters)
            {
                if (!f.Ped.Exists() || !f.Ped.isAlive) continue;
                if (f.Target != null && f.Target.Exists() && f.Target.isAlive) continue;

                Ped best = null; float bestDist = 9999f;
                foreach (Fighter e in fighters)
                {
                    if (e.Side == f.Side || !e.Ped.Exists() || !e.Ped.isAlive) continue;
                    float d = Dist(f.Ped.Position, e.Ped.Position);
                    if (d < bestDist) { bestDist = d; best = e.Ped; }
                }
                // the enemy gang also comes for you when you picked a side
                if (yourSide >= 0 && yourSide != f.Side && Me.isAlive)
                {
                    float d = Dist(f.Ped.Position, Me.Position);
                    if (d < bestDist && rng.Next(3) == 0) best = Me;
                }
                if (best == null) continue;
                f.Target = best;
                N("TASK_COMBAT", f.Ped, best);
            }

            int a = AliveOnSide(0), b = AliveOnSide(1);
            if (a == 0 || b == 0)
            {
                Notify(a == 0 && b == 0 ? "Nobody survived the fight" : (a > 0 ? sideAName : sideBName) + " win the fight!");
                EndFight(false);
            }
        }

        void EndFight(bool deleteThem)
        {
            foreach (Fighter f in fighters)
            {
                if (!f.Ped.Exists()) continue;
                N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", f.Ped, false);
                if (deleteThem) f.Ped.Delete();
                else f.Ped.NoLongerNeeded();
            }
            fighters.Clear();
            fightActive = false;
            if (deleteThem) Notify("Fight cleaned up");
        }

        // ======================================================== zombie mode
        void BuildZombieMenu(Menu z)
        {
            zombieMode = z.Toggle("Zombie Apocalypse", delegate(bool on)
            {
                if (on) { nextZombieUpdate = 0; Notify("Everyone around you is turning..."); }
                else { ReleaseZombies(); Notify("Zombies cured"); }
            });
            zombieTargets = z.List("Zombies Attack", new string[] { "Only You (and crew)", "Everyone" }, 1, false, null);
            zombieSpeed = z.List("Zombie Speed", new string[] { "Shamblers", "Walkers", "Runners" }, 1, false, null);
            zombieHealth = z.List("Zombie Toughness", new string[] { "Weak", "Normal", "Tough" }, 1, false, null);
            zombieCap = z.List("Max Zombies", new string[] { "15", "25", "40" }, 1, false, null);
            zombieInfection = z.Toggle("Infection (victims rise again)", null); zombieInfection.On = true;
            z.Action("Spawn Zombie Horde (8)", delegate { SpawnHorde(8); });
            z.Action("Apocalypse Atmosphere", delegate
            {
                N("FORCE_WEATHER_NOW", 6);                       // foggy
                N("SET_TIME_OF_DAY", 23, 0);
                if (!freezeTime.On) freezeTime.Set(true);
                carDensity = 0f; pedDensity = 1f;
                if (!lockDensity.On) lockDensity.Set(true);
                Notify("Fog, midnight, empty streets");
            });
            z.Action("Zombie Stats", delegate { Notify(AliveZombies() + " zombies walking, " + zombieKills + " put down"); });
        }

        bool IsZombie(Ped p)
        {
            foreach (Zombie z in zombies) if (z.Ped == p) return true;
            return false;
        }

        int AliveZombies()
        {
            int n = 0;
            foreach (Zombie z in zombies) if (z.Ped.Exists() && z.Ped.isAlive) n++;
            return n;
        }

        void Zombify(Ped p)
        {
            N("SET_CHAR_AS_MISSION_CHAR", p);                  // they stay until we release them
            N("CLEAR_CHAR_TASKS_IMMEDIATELY", p);
            N("REMOVE_ALL_CHAR_WEAPONS", p);                    // bare hands only
            N("SET_CHAR_RELATIONSHIP_GROUP", p, GroupZombie);
            N("SET_CHAR_RELATIONSHIP", p, 5, 0);                // hate the player group (you + crew)
            if (zombieTargets.Index == 1)
                for (int g = 1; g <= 24; g++) N("SET_CHAR_RELATIONSHIP", p, 5, g); // ...and every other group
            N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", p, true); // no fleeing, no cowering
            N("SET_CHAR_KEEP_TASK", p, true);
            N("SET_CHAR_HEALTH", p, ZombieHealths[zombieHealth.Index]);
            N("SET_CHAR_MOVE_ANIM_SPEED_MULTIPLIER", p, ZombieSpeeds[zombieSpeed.Index]);
            N("STOP_PED_SPEAKING", p, true);
            Zombie z = new Zombie();
            z.Ped = p;
            zombies.Add(z);
        }

        void SpawnHorde(int count)
        {
            if (!zombieMode.On) zombieMode.Set(true);
            int made = 0;
            for (int i = 0; i < count; i++)
            {
                Model m = new Model(HordeModels[rng.Next(HordeModels.Length)]);
                if (!ModelExists(m)) continue;
                double a = rng.NextDouble() * Math.PI * 2;
                Vector3 me = Me.Position;
                Vector3 pos = new Vector3(me.X + (float)Math.Cos(a) * 18f, me.Y + (float)Math.Sin(a) * 18f, me.Z);
                Ped p = World.CreatePed(m, pos);
                if (p == null || !p.Exists()) continue;
                Zombify(p);
                made++;
            }
            Notify(made + " zombies are coming");
        }

        Ped ZombieTarget(Zombie z)
        {
            if (zombieTargets.Index == 0) return Me;
            Ped best = Me.isAlive ? Me : null;
            float bestDist = best != null ? Dist(z.Ped.Position, Me.Position) : 9999f;
            foreach (Ped p in World.GetPeds(z.Ped.Position, 30f))
            {
                if (p == null || !p.Exists() || !p.isAlive || p == z.Ped || IsZombie(p) || p.isInVehicle()) continue;
                float d = Dist(z.Ped.Position, p.Position);
                if (d < bestDist) { bestDist = d; best = p; }
            }
            return best;
        }

        void ZombieTick()
        {
            if (!zombieMode.On || Environment.TickCount < nextZombieUpdate) return;
            int now = Environment.TickCount;
            nextZombieUpdate = now + 700;
            Vector3 me = Me.Position;

            // 1. turn the living into the dead
            int cap = ZombieCaps[zombieCap.Index];
            int alive = AliveZombies();
            foreach (Ped p in World.GetPeds(me, 70f))
            {
                if (alive >= cap) break;
                if (!IsFreePed(p)) continue;               // skips you, your crew, fighters, drivers
                Zombify(p);
                alive++;
            }

            // 2. keep them hunting; forget the dead and the far away
            for (int i = zombies.Count - 1; i >= 0; i--)
            {
                Zombie z = zombies[i];
                if (!z.Ped.Exists()) { zombies.RemoveAt(i); continue; }
                if (!z.Ped.isAlive) { zombieKills++; z.Ped.NoLongerNeeded(); zombies.RemoveAt(i); continue; }
                if (Dist(me, z.Ped.Position) > 160f) { ReleaseZombie(z.Ped); zombies.RemoveAt(i); continue; }
                if (z.Target != null && z.Target.Exists() && z.Target.isAlive && rng.Next(6) != 0) continue;
                z.Target = ZombieTarget(z);
                if (z.Target != null) N("TASK_COMBAT", z.Ped, z.Target);
            }

            // 3. infection: people killed next to a zombie get back up a few seconds later
            if (!zombieInfection.On) return;
            foreach (Ped p in World.GetPeds(me, 60f))
            {
                if (p == null || !p.Exists() || p.isAlive || p == Me || IsZombie(p) || IsRising(p)) continue;
                foreach (Zombie z in zombies)
                {
                    if (!z.Ped.Exists() || !z.Ped.isAlive || Dist(z.Ped.Position, p.Position) > 3f) continue;
                    RisingCorpse r = new RisingCorpse();
                    r.Body = p; r.At = now + 3000 + rng.Next(3000);
                    rising.Add(r);
                    break;
                }
            }
            for (int i = rising.Count - 1; i >= 0; i--)
            {
                RisingCorpse r = rising[i];
                if (now < r.At) continue;
                rising.RemoveAt(i);
                if (!r.Body.Exists() || AliveZombies() >= cap) continue;
                Model m = r.Body.Model;
                Vector3 pos = r.Body.Position;
                float heading = r.Body.Heading;
                r.Body.Delete();
                Ped risen = World.CreatePed(m, pos);
                if (risen == null || !risen.Exists()) continue;
                risen.Heading = heading;
                Zombify(risen);
            }
        }

        bool IsRising(Ped p)
        {
            foreach (RisingCorpse r in rising) if (r.Body == p) return true;
            return false;
        }

        void ReleaseZombie(Ped p)
        {
            if (!p.Exists()) return;
            N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", p, false);
            N("SET_CHAR_MOVE_ANIM_SPEED_MULTIPLIER", p, 1f);
            N("STOP_PED_SPEAKING", p, false);
            N("CLEAR_CHAR_TASKS", p);
            p.NoLongerNeeded();
        }

        void ReleaseZombies()
        {
            foreach (Zombie z in zombies) ReleaseZombie(z.Ped);
            zombies.Clear();
            rising.Clear();
        }

        // ======================================================== ragdoll lasso
        void BuildLassoMenu(Menu l)
        {
            lassoOn = l.Toggle("Ragdoll Lasso", delegate(bool on)
            {
                if (on) Notify("Aim at someone: " + keyLasso + " grab/drop, " + keyThrow + " throw, " + keyCloser + "/" + keyFarther + " distance");
                else LassoDrop();
            });
            lassoStyle = l.List("Hold Style", new string[] { "Floppy Ragdoll", "Stiff (more reliable)" }, 0, false, null);
            l.Action("Drop", delegate { LassoDrop(); });
            l.Action("Throw", delegate { LassoThrow(); });
            l.Action("Ragdoll Everyone Nearby", delegate
            {
                int n = 0;
                foreach (Ped p in World.GetPeds(Me.Position, 25f))
                    if (p != null && p.Exists() && p != Me && !p.isInVehicle()) { Ragdollize(p, 4000); n++; }
                Notify(n + " people knocked over");
            });
        }

        void Ragdollize(Ped p, int ms)
        {
            N("SWITCH_PED_TO_RAGDOLL", p, ms, ms, false, true, true, false);
        }

        bool KeyEdge(Keys k)
        {
            if (k == Keys.None) return false;
            bool down = isKeyPressed(k);
            bool before;
            keyPrev.TryGetValue(k, out before);
            keyPrev[k] = down;
            return down && !before;
        }

        // The point the held person floats at: straight out from the camera,
        // holdDist metres past you.
        Vector3 HoldPoint()
        {
            Vector3 cp = Game.CurrentCamera.Position, dir = Game.CurrentCamera.Direction;
            float reach = Dist(cp, Me.Position) + holdDist;
            return new Vector3(cp.X + dir.X * reach, cp.Y + dir.Y * reach, cp.Z + dir.Z * reach);
        }

        void LassoGrab()
        {
            Vector3 cp = Game.CurrentCamera.Position, dir = Game.CurrentCamera.Direction;
            Ped best = null; float bestDot = 0.96f;        // within ~16 degrees of where you look
            foreach (Ped p in World.GetPeds(Me.Position, 35f))
            {
                if (p == null || !p.Exists() || p == Me || p.isInVehicle()) continue;
                Vector3 pp = p.Position;
                float vx = pp.X - cp.X, vy = pp.Y - cp.Y, vz = pp.Z - cp.Z;
                float len = (float)Math.Sqrt(vx * vx + vy * vy + vz * vz);
                if (len < 1f || len > 35f) continue;
                float dot = (vx * dir.X + vy * dir.Y + vz * dir.Z) / len;
                if (dot > bestDot) { bestDot = dot; best = p; }
            }
            if (best == null) { Notify("Nobody in your sights"); return; }
            held = best;
            holdDist = Math.Max(3f, Math.Min(12f, Dist(Me.Position, held.Position)));
            heldFarSince = 0; nextRagdollRefresh = 0;
            N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", held, true);
            Notify("Lassoed!");
        }

        void LassoHold()
        {
            if (!held.Exists()) { held = null; return; }
            if (isKeyPressed(keyCloser)) holdDist = Math.Max(2f, holdDist - 0.15f);
            if (isKeyPressed(keyFarther)) holdDist = Math.Min(25f, holdDist + 0.15f);

            Vector3 target = HoldPoint();
            Vector3 pos = held.Position;
            int now = Environment.TickCount;

            if (lassoStyle.Index == 1)
            {
                N("SET_CHAR_COORDINATES_NO_OFFSET", held, target.X, target.Y, target.Z);
                return;
            }

            // floppy: keep them ragdolled and pull them toward the hold point
            if (now >= nextRagdollRefresh) { Ragdollize(held, 2500); nextRagdollRefresh = now + 1500; }
            float k = 6f;
            float vx = (target.X - pos.X) * k, vy = (target.Y - pos.Y) * k, vz = (target.Z - pos.Z) * k + 1f;
            float speed = (float)Math.Sqrt(vx * vx + vy * vy + vz * vz);
            if (speed > 30f) { vx *= 30f / speed; vy *= 30f / speed; vz *= 30f / speed; }
            N("SET_CHAR_VELOCITY", held, vx, vy, vz);

            // if the pull isn't moving them (e.g. stuck), snap them over
            if (Dist(pos, target) > 8f)
            {
                if (heldFarSince == 0) heldFarSince = now;
                else if (now - heldFarSince > 800)
                {
                    N("SET_CHAR_COORDINATES_NO_OFFSET", held, target.X, target.Y, target.Z);
                    heldFarSince = 0;
                }
            }
            else heldFarSince = 0;
        }

        void LassoThrow()
        {
            if (held == null || !held.Exists()) { held = null; Notify("You're not holding anyone"); return; }
            Ped p = held;
            Vector3 dir = Game.CurrentCamera.Direction;
            Ragdollize(p, 5000);
            N("SET_CHAR_VELOCITY", p, dir.X * 35f, dir.Y * 35f, dir.Z * 35f + 4f);
            held = null;
            N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", p, false);
            Notify("Yeet!");
        }

        void LassoDrop()
        {
            if (held == null) return;
            if (held.Exists()) N("SET_BLOCKING_OF_NON_TEMPORARY_EVENTS", held, false);
            held = null;
        }

        void LassoTick()
        {
            if (!lassoOn.On || visible) return;
            bool thr = KeyEdge(keyThrow) || Combo(padHeldNow, padPressedNow, padThrow);
            bool grab = KeyEdge(keyLasso) || Combo(padHeldNow, padPressedNow, padLasso);
            if (thr) { if (held != null) LassoThrow(); }
            else if (grab) { if (held != null) LassoDrop(); else LassoGrab(); }
            if (held != null) LassoHold();
        }

        void ResetAll()
        {
            ToggleItem[] all = { godMode, neverWanted, infSprint, invisible, superJump, noRagdollBike, policeIgnore,
                                 everyoneIgnore, noClip, fastSwimRun, infAmmo, vehGod, speedBoost, instantBrake,
                                 rainbowCar, seatbelt, noDragOut, spawnGod, freezeTime, showCoords, showSpeed,
                                 hideHud, noGravity, lockDensity, explosiveMelee, autoRepair, autoWaypoint, zombieMode, lassoOn };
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
                string section = "keys";
                foreach (string raw in File.ReadAllLines(IniPath))
                {
                    string line = raw.Trim();
                    if (line.Length == 0 || line[0] == ';' || line[0] == '#') continue;
                    if (line[0] == '[') { section = line.Trim('[', ']').Trim().ToLower(); continue; }
                    int eq = line.IndexOf('=');
                    if (eq < 0) continue;
                    string k = line.Substring(0, eq).Trim().ToLower();
                    string v = line.Substring(eq + 1).Trim();
                    if (section == "controller") ReadPadSetting(k, v);
                    else ReadKeySetting(k, v);
                }
            }
            catch (Exception) { }
        }

        void ReadKeySetting(string k, string v)
        {
            Keys key;
            try { key = (Keys)Enum.Parse(typeof(Keys), v, true); }
            catch (Exception) { return; }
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
                case "waypoint": keyWaypoint = key; break;
                case "recruit": keyRecruit = key; break;
                case "sell": keySell = key; break;
                case "lasso": keyLasso = key; break;
                case "lassothrow": keyThrow = key; break;
                case "lassocloser": keyCloser = key; break;
                case "lassofarther": keyFarther = key; break;
            }
        }

        void ReadPadSetting(string k, string v)
        {
            string lv = v.ToLower();
            bool yes = lv == "true" || lv == "1" || lv == "yes" || lv == "on";
            switch (k)
            {
                case "enabled": padEnabled = yes; break;
                case "lockplayerwhileopen": padLockPlayer = yes; break;
                case "open": { int m = Pad.ParseCombo(v); if (m != 0) padOpen = m; } break;
                case "select": { int m = Pad.ParseCombo(v); if (m != 0) padSelect = m; } break;
                case "back": { int m = Pad.ParseCombo(v); if (m != 0) padBack = m; } break;
                case "waypoint": padWaypoint = lv == "none" ? 0 : Pad.ParseCombo(v); break;
                case "lasso": padLasso = lv == "none" ? 0 : Pad.ParseCombo(v); break;
                case "lassothrow": padThrow = lv == "none" ? 0 : Pad.ParseCombo(v); break;
            }
        }

        // ======================================================== input
        const int NavUp = 0, NavDown = 1, NavLeft = 2, NavRight = 3, NavSelect = 4, NavBack = 5;
        bool controlsLocked;

        void SetVisible(bool show, bool byPad)
        {
            visible = show;
            if (show) openedByPad = byPad;
            // with a controller the D-pad and buttons would also move Niko, open the phone, etc.
            bool wantLock = show && openedByPad && padLockPlayer;
            if (wantLock != controlsLocked)
            {
                N("SET_PLAYER_CONTROL", PlayerId, !wantLock);
                controlsLocked = wantLock;
            }
        }

        void OnKeyDown(object sender, GTA.KeyEventArgs e)
        {
            if (e.Key == keyOpen) { SetVisible(!visible, false); return; }
            if (!visible)
            {
                if (e.Key == keyWaypoint && keyWaypoint != Keys.None) Safe(TeleportToWaypoint);
                else if (e.Key == keyRecruit && keyRecruit != Keys.None) Safe(RecruitNearest);
                else if (e.Key == keySell && keySell != Keys.None) Safe(SellDrugs);
                return;
            }

            if (e.Key == keyUp) Nav(NavUp);
            else if (e.Key == keyDown) Nav(NavDown);
            else if (e.Key == keyLeft) Nav(NavLeft);
            else if (e.Key == keyRight) Nav(NavRight);
            else if (e.Key == keySelect || e.Key == Keys.Enter) Nav(NavSelect);
            else if (e.Key == keyBack || e.Key == Keys.Back) Nav(NavBack);
        }

        void Nav(int action)
        {
            List<MenuItem> items = current.Items;
            switch (action)
            {
                case NavUp: current.Index = (current.Index - 1 + items.Count) % items.Count; break;
                case NavDown: current.Index = (current.Index + 1) % items.Count; break;
                case NavLeft: Safe(items[current.Index].Left); break;
                case NavRight: Safe(items[current.Index].Right); break;
                case NavSelect:
                    {
                        MenuItem it = items[current.Index];
                        SubmenuItem sub = it as SubmenuItem;
                        if (sub != null) current = sub.Target;
                        else Safe(it.Select);
                    }
                    break;
                case NavBack:
                    if (current.Parent != null) current = current.Parent;
                    else SetVisible(false, false);
                    break;
            }

            // keep the cursor inside the scroll window
            if (current.Index < current.Scroll) current.Scroll = current.Index;
            if (current.Index >= current.Scroll + MaxVisible) current.Scroll = current.Index - MaxVisible + 1;
        }

        static bool Combo(int held, int pressed, int combo)
        {
            return combo != 0 && (held & combo) == combo && (pressed & combo) != 0;
        }

        // PS5 / Xbox controller: open combo, D-pad to move (hold to repeat), Cross select, Circle back
        void PadTick()
        {
            padHeldNow = 0; padPressedNow = 0;
            if (!padEnabled || !Pad.Available) return;
            int held = Pad.Read();
            int pressed = held & ~padPrev;
            padPrev = held;
            padHeldNow = held; padPressedNow = pressed;
            if (pressed == 0 && held == 0) return;
            int now = Environment.TickCount;

            if (Combo(held, pressed, padOpen)) { SetVisible(!visible, true); return; }
            if (!visible)
            {
                if (Combo(held, pressed, padWaypoint)) Safe(TeleportToWaypoint);
                return;
            }

            if ((pressed & padSelect) == padSelect) Nav(NavSelect);
            else if ((pressed & padBack) == padBack) Nav(NavBack);

            int dirs = held & (Pad.DPadUp | Pad.DPadDown | Pad.DPadLeft | Pad.DPadRight);
            int fresh = pressed & dirs;
            int fire = 0;
            if (fresh != 0) { fire = fresh; padNextRepeat = now + 400; }
            else if (dirs != 0 && now >= padNextRepeat) { fire = dirs; padNextRepeat = now + 110; }
            if ((fire & Pad.DPadUp) != 0) Nav(NavUp);
            if ((fire & Pad.DPadDown) != 0) Nav(NavDown);
            if ((fire & Pad.DPadLeft) != 0) Nav(NavLeft);
            if ((fire & Pad.DPadRight) != 0) Nav(NavRight);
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
            PadTick();
            FightTick();
            ZombieTick();
            LassoTick();
            if (autoWaypoint.On && Environment.TickCount >= nextWaypointCheck)
            {
                nextWaypointCheck = Environment.TickCount + 500;
                AutoWaypointTick();
            }
            // the menu re-locks controls each tick in case a cutscene/mission handed them back
            if (controlsLocked) N("SET_PLAYER_CONTROL", PlayerId, false);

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

            float hudY = 48;
            if (dealHud.On && (stash[0] + stash[1] + stash[2] + stash[3]) > 0)
            {
                string line = "Stash:";
                for (int i = 0; i < stash.Length; i++) if (stash[i] > 0) line += "  " + DrugNames[i] + " " + stash[i];
                e.Graphics.DrawText(line, new RectangleF(20, hudY, 500, 20), TextAlignment.Left, Color.LightGreen, smallFont);
                hudY += 20;
            }
            if (fightActive)
            {
                e.Graphics.DrawText(sideAName + " " + AliveOnSide(0) + "  vs  " + AliveOnSide(1) + " " + sideBName,
                    new RectangleF(20, hudY, 600, 20), TextAlignment.Left, Color.Orange, smallFont);
                hudY += 20;
            }
            if (zombieMode.On)
            {
                e.Graphics.DrawText("ZOMBIES " + AliveZombies() + "   KILLS " + zombieKills,
                    new RectangleF(20, hudY, 400, 20), TextAlignment.Left, Color.FromArgb(255, 150, 220, 90), smallFont);
                hudY += 20;
            }
            if (lassoOn.On && !visible)
            {
                string hint = held != null
                    ? "HOLDING  -  " + keyThrow + " throw   " + keyLasso + " drop   " + keyCloser + "/" + keyFarther + " distance"
                    : "LASSO  -  aim at someone and press " + keyLasso;
                e.Graphics.DrawText(hint, new RectangleF(20, hudY, 600, 20), TextAlignment.Left, Color.Gold, smallFont);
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
