// =============================================================================
//  ModMenuIV - a mod menu for Grand Theft Auto IV / EFLC
//  Runs on HazardX's .NET ScriptHook (ScriptHookDotNet, "hook .NET script").
//
//  Install: copy this file (and ModMenuIV.ini) into  <GTA IV folder>\scripts\
//  ScriptHookDotNet compiles .cs files itself when the game starts.
//
//  Open the menu:  keyboard F4   |   controller L1 + R1 (LB + RB)
//  A PS5 DualSense works through Steam Input, which presents it to the game
//  (and to this script) as an XInput pad. See docs/PS5_STEAM_SETUP.md.
//
//  This file is written for C# 4 / .NET Framework 4 on purpose: the hook
//  compiles scripts with the v4.0 CodeDom compiler and only references
//  System, System.Drawing, System.Windows.Forms, System.Xml and the hook
//  itself, so there is no LINQ, no HashSet and no newer C# syntax here.
//
//  Single-player only. License: MIT (see LICENSE in the repository).
// =============================================================================
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Xml;
using GTA;
using GTA.Native;
using Color = System.Drawing.Color;
using RectangleF = System.Drawing.RectangleF;
using Keys = System.Windows.Forms.Keys;
using GFont = GTA.Font;
using GWeapon = GTA.value.Weapon;

namespace IVMenu
{
    // =========================================================================
    //  The script ScriptHookDotNet loads. Everything else hangs off this class.
    // =========================================================================
    public class ModMenuIV : Script
    {
        public const string Version = "1.0.0";

        internal Config Cfg;
        internal Pad Pad;
        internal KeyInput Keyb;
        internal MenuSystem Menu;
        internal Hud Hud;
        internal readonly List<Feature> Features = new List<Feature>();

        internal WeaponMemory WeaponMemory;
        internal PlayerMods PlayerMods;
        internal WeaponMods WeaponMods;
        internal VehicleMods VehicleMods;
        internal FlyMode Fly;
        internal TeleportMods Teleport;
        internal FunMods Fun;
        internal Crew Crew;
        internal GangWar GangWar;
        internal Warfare Warfare;
        internal DrugTrade Drugs;
        internal PimpBusiness Pimp;

        int lastTick;
        bool controlsLockedByMenu;
        bool started;

        public ModMenuIV()
        {
            G.S = this;
            Interval = 0;
            Log.Init(this);
            Cfg = new Config(Settings);
            Pad = new Pad(Cfg.PadIndex);
            Keyb = new KeyInput(this);
            Hud = new Hud();

            WeaponMemory = Add(new WeaponMemory());
            PlayerMods = Add(new PlayerMods());
            WeaponMods = Add(new WeaponMods());
            VehicleMods = Add(new VehicleMods());
            Fly = Add(new FlyMode());
            Teleport = Add(new TeleportMods());
            Fun = Add(new FunMods());
            Crew = Add(new Crew());
            GangWar = Add(new GangWar());
            Warfare = Add(new Warfare());
            Drugs = Add(new DrugTrade());
            Pimp = Add(new PimpBusiness());

            Menu = new MenuSystem(this);
            MenuBuilder.Build(this, Menu);

            Tick += OnTick;
            PerFrameDrawing += OnDraw;

            lastTick = Environment.TickCount;
            Hud.Toast("ModMenuIV " + Version + " loaded - " + Cfg.OpenHint(), 7000);
            Log.Write("ModMenuIV " + Version + " started. Game folder: " + SafeInstallFolder());
        }

        // Work that touches the game runs on the first tick with a live player,
        // not in the constructor (the hook may load scripts before the game is ready).
        void Startup()
        {
            started = true;
            try
            {
                if (Cfg.AutoCalibrateWeapons) WeaponMemory.StartCalibration(false);
                else WeaponMemory.TryLoadSaved();
            }
            catch (Exception ex) { Log.Error("startup", ex); }
        }

        // Script.Player and Script.isKeyPressed are protected in ScriptHookDotNet,
        // so helper classes reach them through these.
        internal Player LocalPlayer { get { return Player; } }
        internal bool KeyIsDown(Keys key) { return isKeyPressed(key); }

        T Add<T>(T feature) where T : Feature
        {
            Features.Add(feature);
            return feature;
        }

        static string SafeInstallFolder()
        {
            try { return Game.InstallFolder; } catch { return "?"; }
        }

        void OnTick(object sender, EventArgs e)
        {
            int now = Environment.TickCount;
            float dt = (now - lastTick) / 1000f;
            lastTick = now;
            if (dt <= 0f || dt > 0.25f) dt = 0.016f;

            try { G.Refresh(this, now, dt); }
            catch (Exception ex) { Log.Error("refresh", ex); return; }

            if (!started && G.Alive) Startup();

            Pad.Poll(now);
            Keyb.Poll();

            try { Menu.Update(now); }
            catch (Exception ex) { Log.Error("menu", ex); }

            UpdateControlLock();

            for (int i = 0; i < Features.Count; i++) Features[i].SafeTick();

            try { Hud.Build(this, now); }
            catch (Exception ex) { Log.Error("hud", ex); }
        }

        // Stops the D-pad and face buttons from also driving the game (phone,
        // weapon wheel, radio) while the menu is open.
        void UpdateControlLock()
        {
            bool want = Menu.IsOpen && G.Alive && (G.Car == null ? Cfg.FreezeOnFoot : Cfg.FreezeInVehicle);
            try
            {
                if (want && !controlsLockedByMenu)
                {
                    if (G.P.CanControlCharacter)
                    {
                        G.P.CanControlCharacter = false;
                        controlsLockedByMenu = true;
                    }
                }
                else if (!want && controlsLockedByMenu)
                {
                    G.P.CanControlCharacter = true;
                    controlsLockedByMenu = false;
                }
            }
            catch (Exception ex) { Log.Error("control lock", ex); controlsLockedByMenu = false; }
        }

        // Runs on ScriptHookDotNet's render thread: no natives in here, only the
        // snapshots the game thread prepared.
        void OnDraw(object sender, GraphicsEventArgs e)
        {
            try { Renderer.Draw(e.Graphics, Menu.Snapshot, Hud.Snapshot, Cfg); }
            catch (Exception ex) { Log.Error("draw", ex); }
        }

        internal void DisableEverything()
        {
            for (int i = 0; i < Features.Count; i++)
            {
                try { Features[i].StopAll(); }
                catch (Exception ex) { Log.Error("stop " + Features[i].Name, ex); }
            }
            Hud.Toast("All mods disabled and spawned helpers released.");
        }
    }

    // =========================================================================
    //  Shared game state and small helpers
    // =========================================================================
    internal static class G
    {
        public static ModMenuIV S;
        public static Player P;
        public static Ped Me;
        public static Vehicle Car;
        public static bool IsDriver;
        public static bool Alive;
        public static int Now;
        public static float Dt;
        public static readonly Random Rng = new Random();
        public static string Prompt;
        static bool interactUsed;

        // handle -> owner tag ("crew", "war", "riot", "drug", "pimp", ...).
        // HandleObject.Handle is internal to the hook; GetHashCode() returns the same game handle.
        static readonly Dictionary<int, string> owned = new Dictionary<int, string>();

        public static void Refresh(ModMenuIV s, int now, float dt)
        {
            Now = now;
            Dt = dt;
            Prompt = null;
            interactUsed = false;
            P = s.LocalPlayer;
            Me = P == null ? null : P.Character;
            Alive = Ok(Me) && Me.isAlive;
            Car = null;
            IsDriver = false;
            if (Alive && Me.isInVehicle())
            {
                Car = Me.CurrentVehicle;
                if (!Ok(Car)) Car = null;
                else
                {
                    Ped d = Car.GetPedOnSeat(VehicleSeat.Driver);
                    IsDriver = Ok(d) && d == Me;
                }
            }
        }

        public static bool Ok(Ped p)
        {
            if (object.ReferenceEquals(p, null)) return false;
            try { return p.Exists(); } catch { return false; }
        }

        public static bool Ok(Vehicle v)
        {
            if (object.ReferenceEquals(v, null)) return false;
            try { return v.Exists(); } catch { return false; }
        }

        public static bool Ok(Blip b)
        {
            if (object.ReferenceEquals(b, null)) return false;
            try { return b.Exists(); } catch { return false; }
        }

        public static bool AliveOk(Ped p)
        {
            if (!Ok(p)) return false;
            try { return p.isAlive; } catch { return false; }
        }

        public static void Own(Ped p, string tag) { if (Ok(p)) owned[p.GetHashCode()] = tag; }
        public static void Disown(Ped p) { if (!object.ReferenceEquals(p, null)) owned.Remove(p.GetHashCode()); }
        public static bool IsOwned(Ped p) { return Ok(p) && owned.ContainsKey(p.GetHashCode()); }
        public static bool IsOwnedBy(Ped p, string tag)
        {
            string t;
            return Ok(p) && owned.TryGetValue(p.GetHashCode(), out t) && t == tag;
        }

        // A ped other systems may freely take over (not the player, not ours, not mission critical).
        public static bool IsFreeAmbient(Ped p)
        {
            if (!AliveOk(p) || p == Me || IsOwned(p)) return false;
            try { if (p.isRequiredForMission) return false; } catch { return false; }
            return true;
        }

        public static void Call(string native, params Parameter[] args)
        {
            try { Function.Call(native, args); }
            catch (Exception ex) { Log.Once("native " + native, ex); }
        }

        public static float Clamp(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }
        public static int Clamp(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

        public static float Dot(Vector3 a, Vector3 b) { return a.X * b.X + a.Y * b.Y + a.Z * b.Z; }
        public static Vector3 Flat(Vector3 v) { return new Vector3(v.X, v.Y, 0f); }

        public static Vector3 Norm(Vector3 v)
        {
            float l = (float)Math.Sqrt(v.X * v.X + v.Y * v.Y + v.Z * v.Z);
            return l > 0.0001f ? new Vector3(v.X / l, v.Y / l, v.Z / l) : new Vector3(0f, 0f, 0f);
        }

        public static float Len(Vector3 v) { return (float)Math.Sqrt(v.X * v.X + v.Y * v.Y + v.Z * v.Z); }

        // GTA heading: degrees, 0 = north, counter-clockwise. Same maths as GTA.Helper.HeadingToDirection.
        public static Vector3 HeadingDir(float heading)
        {
            double r = heading * Math.PI / 180.0;
            return new Vector3((float)-Math.Sin(r), (float)Math.Cos(r), 0f);
        }

        public static float HeadingOf(Vector3 dir)
        {
            double h = Math.Atan2(-dir.X, dir.Y) * 180.0 / Math.PI;
            if (h < 0) h += 360.0;
            return (float)h;
        }

        // Right-hand vector of a horizontal forward vector.
        public static Vector3 RightOf(Vector3 fwd) { return new Vector3(fwd.Y, -fwd.X, 0f); }

        public static Vector3 Rand2D(float radius)
        {
            double a = Rng.NextDouble() * Math.PI * 2.0;
            double r = radius * Math.Sqrt(Rng.NextDouble());
            return new Vector3((float)(Math.Cos(a) * r), (float)(Math.Sin(a) * r), 0f);
        }

        public static bool Chance(double p) { return Rng.NextDouble() < p; }
        public static T Pick<T>(T[] arr) { return arr[Rng.Next(arr.Length)]; }

        public static string Money(int v) { return "$" + v.ToString("N0", CultureInfo.InvariantCulture); }
        public static string Num(float v) { return v.ToString("0.##", CultureInfo.InvariantCulture); }

        public static int Hour()
        {
            try { return World.CurrentDayTime.Hours; } catch { return 12; }
        }

        public static bool IsNight() { int h = Hour(); return h >= 20 || h < 5; }

        // Ground position near a point, preferring pavement so spawns don't land inside buildings.
        public static Vector3 SafeGround(Vector3 pos)
        {
            try
            {
                Vector3 pave = World.GetNextPositionOnPavement(pos);
                if (pave.DistanceTo2D(pos) < 25f && Math.Abs(pave.Z - pos.Z) < 12f) return pave;
            }
            catch { }
            try
            {
                float z = World.GetGroundZ(new Vector3(pos.X, pos.Y, pos.Z + 3f), GroundType.NextBelowCurrent);
                if (z != 0f && Math.Abs(z - pos.Z) < 12f) return new Vector3(pos.X, pos.Y, z);
            }
            catch { }
            return pos;
        }

        public static Ped SpawnPed(string[] models, Vector3 pos, RelationshipGroup group)
        {
            if (models != null && models.Length > 0)
            {
                int start = Rng.Next(models.Length);
                for (int i = 0; i < models.Length; i++)
                {
                    string name = models[(start + i) % models.Length];
                    try
                    {
                        Model m = new Model(name);
                        if (!m.isValid || !m.isPed) { Log.Once("bad ped model " + name, null); continue; }
                        Ped p = World.CreatePed(m, pos, group);
                        if (Ok(p)) return p;
                    }
                    catch (Exception ex) { Log.Once("spawn ped " + name, ex); }
                }
            }
            try
            {
                Ped p = World.CreatePed(pos);
                if (Ok(p)) return p;
            }
            catch (Exception ex) { Log.Once("spawn random ped", ex); }
            return null;
        }

        public static Blip BlipFor(Ped p, BlipColor color, string name, float scale)
        {
            try
            {
                Blip b = p.AttachBlip();
                if (!Ok(b)) return null;
                b.Color = color;
                b.Scale = scale;
                if (!string.IsNullOrEmpty(name)) b.Name = name;
                return b;
            }
            catch (Exception ex) { Log.Once("blip", ex); return null; }
        }

        public static void Kill(ref Blip b)
        {
            if (Ok(b)) { try { b.Delete(); } catch { } }
            b = null;
        }

        public static void Release(Ped p)
        {
            if (!Ok(p)) { Disown(p); return; }
            try { p.BlockPermanentEvents = false; } catch { }
            try { p.Task.AlwaysKeepTask = false; } catch { }
            try { p.NoLongerNeeded(); } catch { }
            Disown(p);
        }

        public static GWeapon CurrentWeapon()
        {
            try { return Me.Weapons.Current; } catch { return null; }
        }

        public static void Give(Ped p, Weapon w, int ammo)
        {
            try { p.Weapons.FromType(w).Ammo = ammo; }
            catch (Exception ex) { Log.Once("give weapon " + w, ex); }
        }

        // One "interact" press per tick, shared by the drug, dealer and pimp systems.
        public static bool TakeInteract()
        {
            if (interactUsed || S.Menu.IsOpen || Car != null) return false;
            if (S.Pad.Pressed(S.Cfg.InteractButton) || S.Keyb.Pressed(S.Cfg.InteractKey))
            {
                interactUsed = true;
                return true;
            }
            return false;
        }

        public static void SetPrompt(string text)
        {
            if (Prompt == null) Prompt = text;
        }

        public static string InteractHint()
        {
            return "[" + Pad.Describe(S.Cfg.InteractButton) + " / " + S.Cfg.InteractKey + "]";
        }

        public static void Toast(string text) { S.Hud.Toast(text, 4000); }
        public static void Toast(string text, int ms) { S.Hud.Toast(text, ms); }
    }

    // =========================================================================
    //  Log file next to the script (ModMenuIV.log)
    // =========================================================================
    internal static class Log
    {
        static string path;
        static readonly object gate = new object();
        static readonly Dictionary<string, int> lastSeen = new Dictionary<string, int>();

        public static void Init(Script s)
        {
            try { path = Path.ChangeExtension(s.Filename, ".log"); } catch { path = null; }
            if (string.IsNullOrEmpty(path))
            {
                try { path = Path.Combine(Path.Combine(Game.InstallFolder, "scripts"), "ModMenuIV.log"); }
                catch { path = null; }
            }
            try { if (path != null) File.WriteAllText(path, ""); } catch { }
        }

        public static void Write(string msg)
        {
            if (path == null) return;
            lock (gate)
            {
                try { File.AppendAllText(path, DateTime.Now.ToString("HH:mm:ss ", CultureInfo.InvariantCulture) + msg + Environment.NewLine); }
                catch { }
            }
        }

        public static void Error(string where, Exception ex) { Once(where, ex); }

        // Logs a given problem at most once every 10 seconds.
        public static void Once(string key, Exception ex)
        {
            string text = ex == null ? key : key + ": " + ex.GetType().Name + ": " + ex.Message;
            lock (gate)
            {
                int now = Environment.TickCount;
                int seen;
                if (lastSeen.TryGetValue(text, out seen) && now - seen < 10000) return;
                lastSeen[text] = now;
                if (lastSeen.Count > 500) lastSeen.Clear();
            }
            Write(text);
        }
    }

    // =========================================================================
    //  Settings (ModMenuIV.ini). Missing values are written back with defaults.
    // =========================================================================
    internal sealed class Config
    {
        readonly SettingsFile ini;
        bool dirty;

        // [Controls]
        public Keys MenuKey;
        public int OpenCombo;
        public int PadIndex;
        public bool FreezeOnFoot, FreezeInVehicle;
        public int InteractButton;
        public Keys InteractKey;
        public int NitroButton;
        public Keys NitroKey;
        public int CarJumpButton;
        public Keys CarJumpKey;

        // [Menu]
        public float MenuX, MenuY, MenuWidth;
        public int MenuRows;
        public bool ShowHud;
        public Color Accent;

        // [Vehicle]
        public float TopSpeed, BoostAccel, NitroBoost, CarJumpForce, TurnRate, DriftYaw;
        public string CrewCarModel;

        // [Crew]
        public int CrewMax, CrewHealth, CrewArmor, CrewAccuracy;
        public bool CrewSpawnCars, CrewFightCops;

        // [GangWar]
        public int WarMaxPeds;

        // [Business]
        public int PriceWeed, PricePills, PriceCoke;
        public float StingChance, RobChance;
        public int DealerSupply;
        public int WorkerEarnMin, WorkerEarnMax, WorkerInterval, WorkerHireCost, WorkerMax;

        // [WeaponMemory]
        public bool AutoCalibrateWeapons;
        public string WeaponInfoPath;
        public int ScanLimitMB;
        public int AutoRpgDelay, AutoRpgClip;

        // [Gangs] (name + model list per gang, editable)
        public readonly List<string> GangNames = new List<string>();
        public readonly List<string[]> GangModels = new List<string[]>();
        public string[] WorkerModels, DealerModels;

        public Config(SettingsFile s)
        {
            ini = s;
            Load();
            if (dirty) Save();
        }

        public void Save()
        {
            try { ini.Save(); } catch (Exception ex) { Log.Error("save ini", ex); }
        }

        void Load()
        {
            MenuKey = K("Controls", "MenuKey", Keys.F4);
            OpenCombo = Combo("Controls", "PadOpenCombo", "L1+R1");
            PadIndex = I("Controls", "PadIndex", -1);
            FreezeOnFoot = B("Controls", "FreezeControlsOnFoot", true);
            FreezeInVehicle = B("Controls", "FreezeControlsInVehicle", true);
            InteractButton = Combo("Controls", "InteractButton", "DPadDown");
            InteractKey = K("Controls", "InteractKey", Keys.E);
            NitroButton = Combo("Controls", "NitroButton", "L3");
            NitroKey = K("Controls", "NitroKey", Keys.X);
            CarJumpButton = Combo("Controls", "CarJumpButton", "R3");
            CarJumpKey = K("Controls", "CarJumpKey", Keys.J);

            MenuX = F("Menu", "PosX", 0.035f);
            MenuY = F("Menu", "PosY", 0.09f);
            MenuWidth = F("Menu", "Width", 0.27f);
            MenuRows = G.Clamp(I("Menu", "MaxRows", 13), 5, 20);
            ShowHud = B("Menu", "ShowHud", true);
            Accent = ColorOf(S("Menu", "AccentRGB", "255,140,0"), Color.FromArgb(255, 140, 0));

            TopSpeed = F("Vehicle", "TopSpeed", 95f);
            BoostAccel = F("Vehicle", "BoostAccel", 7f);
            NitroBoost = F("Vehicle", "NitroBoost", 22f);
            CarJumpForce = F("Vehicle", "CarJumpForce", 9f);
            TurnRate = F("Vehicle", "TurnRate", 14f);
            DriftYaw = F("Vehicle", "DriftYaw", 1f);
            CrewCarModel = S("Vehicle", "CrewCarModel", "CAVALCADE");

            CrewMax = G.Clamp(I("Crew", "MaxMembers", 16), 1, 40);
            CrewHealth = I("Crew", "Health", 300);
            CrewArmor = I("Crew", "Armor", 100);
            CrewAccuracy = G.Clamp(I("Crew", "Accuracy", 75), 0, 100);
            CrewSpawnCars = B("Crew", "SpawnConvoyCars", true);
            CrewFightCops = B("Crew", "FightCopsWhenWanted", true);

            WarMaxPeds = G.Clamp(I("GangWar", "MaxPeds", 100), 10, 120);

            PriceWeed = I("Business", "PriceWeed", 60);
            PricePills = I("Business", "PricePills", 120);
            PriceCoke = I("Business", "PriceCoke", 250);
            StingChance = F("Business", "UndercoverChance", 0.03f);
            RobChance = F("Business", "RobberyChance", 0.04f);
            DealerSupply = I("Business", "DealerSupply", 10);
            WorkerEarnMin = I("Business", "WorkerEarnMin", 60);
            WorkerEarnMax = I("Business", "WorkerEarnMax", 250);
            WorkerInterval = G.Clamp(I("Business", "WorkerIntervalSeconds", 35), 5, 600);
            WorkerHireCost = I("Business", "WorkerHireCost", 500);
            WorkerMax = G.Clamp(I("Business", "WorkerMax", 8), 1, 20);
            WorkerModels = List(S("Business", "WorkerModels", "F_Y_HOOKER_01,F_Y_HOOKER_03"));
            DealerModels = List(S("Business", "DealerModels", "M_Y_DEALER_01,M_Y_GAFR_LO_01,M_Y_GJAM_LO_01,M_Y_GLAT_LO_01"));

            AutoCalibrateWeapons = B("WeaponMemory", "AutoCalibrateOnStart", false);
            WeaponInfoPath = S("WeaponMemory", "WeaponInfoPath", "auto");
            ScanLimitMB = G.Clamp(I("WeaponMemory", "ScanLimitMB", 1536), 64, 4096);
            AutoRpgDelay = G.Clamp(I("WeaponMemory", "AutoRpgDelayMs", 150), 40, 2000);
            AutoRpgClip = G.Clamp(I("WeaponMemory", "AutoRpgClip", 20), 1, 500);

            for (int i = 0; i < Gangs.DefaultNames.Length; i++)
            {
                string n = S("Gangs", "Gang" + (i + 1) + "Name", Gangs.DefaultNames[i]);
                string m = S("Gangs", "Gang" + (i + 1) + "Models", Gangs.DefaultModels[i]);
                GangNames.Add(n);
                GangModels.Add(List(m));
            }
        }

        public string OpenHint()
        {
            return "press " + MenuKey + " or " + Pad.Describe(OpenCombo) + " to open the menu";
        }

        // --- ini persistence of small values other systems need -------------
        public string GetRaw(string cat, string key)
        {
            try { return ini.GetValueString(key, cat, ""); } catch { return ""; }
        }

        public void SetRaw(string cat, string key, string value)
        {
            try { ini.SetValue(key, cat, value); } catch (Exception ex) { Log.Error("ini set", ex); }
        }

        // --- parsing --------------------------------------------------------
        string S(string cat, string key, string def)
        {
            string v = null;
            try { v = ini.GetValueString(key, cat, ""); } catch { }
            if (string.IsNullOrEmpty(v))
            {
                try { ini.SetValue(key, cat, def); dirty = true; } catch { }
                return def;
            }
            return v.Trim();
        }

        bool B(string cat, string key, bool def)
        {
            string v = S(cat, key, def ? "true" : "false").ToLowerInvariant();
            return v == "true" || v == "1" || v == "yes" || v == "on";
        }

        float F(string cat, string key, float def)
        {
            float r;
            string v = S(cat, key, def.ToString(CultureInfo.InvariantCulture));
            return float.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out r) ? r : def;
        }

        int I(string cat, string key, int def)
        {
            int r;
            string v = S(cat, key, def.ToString(CultureInfo.InvariantCulture));
            return int.TryParse(v, NumberStyles.Integer, CultureInfo.InvariantCulture, out r) ? r : def;
        }

        Keys K(string cat, string key, Keys def)
        {
            string v = S(cat, key, def.ToString());
            try { return (Keys)Enum.Parse(typeof(Keys), v, true); }
            catch { return def; }
        }

        int Combo(string cat, string key, string def)
        {
            int m = Pad.ParseCombo(S(cat, key, def));
            return m == 0 ? Pad.ParseCombo(def) : m;
        }

        static string[] List(string csv)
        {
            List<string> res = new List<string>();
            foreach (string part in csv.Split(new char[] { ',', ';', '|' }))
            {
                string t = part.Trim();
                if (t.Length > 0) res.Add(t);
            }
            return res.ToArray();
        }

        static Color ColorOf(string rgb, Color def)
        {
            string[] p = rgb.Split(',');
            int r, g, b;
            if (p.Length == 3 && int.TryParse(p[0].Trim(), out r) && int.TryParse(p[1].Trim(), out g) && int.TryParse(p[2].Trim(), out b))
                return Color.FromArgb(G.Clamp(r, 0, 255), G.Clamp(g, 0, 255), G.Clamp(b, 0, 255));
            return def;
        }
    }

    // =========================================================================
    //  Gang presets (overridable in [Gangs] of the ini)
    // =========================================================================
    internal static class Gangs
    {
        public static readonly string[] DefaultNames =
        {
            "The Lost MC", "Albanian Mob", "Northwood Hustlers", "Jamaican Posse", "Korean Mob",
            "Spanish Lords", "Russian Mob", "Triads", "Italian Mafia", "Irish Mob", "NOOSE", "Street Civilians"
        };

        public static readonly string[] DefaultModels =
        {
            "M_Y_GBIK_LO_01,M_Y_GBIK_LO_02,M_Y_GBIK_HI_01,M_Y_GBIK_HI_02",
            "M_Y_GALB_LO_01,M_Y_GALB_LO_02,M_Y_GALB_LO_03,M_Y_GALB_LO_04",
            "M_Y_GAFR_LO_01,M_Y_GAFR_LO_02,M_Y_GAFR_HI_01,M_Y_GAFR_HI_02",
            "M_Y_GJAM_LO_01,M_Y_GJAM_LO_02,M_M_GJAM_HI_01,M_M_GJAM_HI_02",
            "M_Y_GKOR_LO_01,M_Y_GKOR_LO_02",
            "M_Y_GLAT_LO_01,M_Y_GLAT_LO_02,M_Y_GLAT_HI_01,M_Y_GLAT_HI_02",
            "M_Y_GRUS_LO_01,M_Y_GRUS_LO_02,M_Y_GRUS_HI_02,M_M_GRU2_HI_01",
            "M_Y_GTRI_LO_01,M_Y_GTRI_LO_02,M_Y_GTRIAD_HI_01",
            "M_M_GITA_LO_01,M_Y_GMAF_HI_01,M_Y_GMAF_HI_02,M_Y_GMAF_LO_01",
            "M_Y_GIRI_LO_01,M_Y_GIRI_LO_02,M_Y_GIRI_LO_03",
            "M_Y_SWAT,M_M_FBI",
            "random"
        };

        public static int Count { get { return G.S.Cfg.GangNames.Count; } }
        public static string Name(int i) { return G.S.Cfg.GangNames[G.Clamp(i, 0, Count - 1)]; }

        public static string[] Models(int i)
        {
            string[] m = G.S.Cfg.GangModels[G.Clamp(i, 0, Count - 1)];
            if (m.Length == 1 && m[0].ToLowerInvariant() == "random") return new string[0];
            return m;
        }

        public static string[] AllNames()
        {
            return G.S.Cfg.GangNames.ToArray();
        }
    }

    // =========================================================================
    //  Controller input through XInput.
    //  Steam Input presents a PS5 DualSense as an Xbox pad, so Cross = A,
    //  Circle = B, Square = X, Triangle = Y, L1/R1 = LB/RB, Options = Start,
    //  Create/Share = Back. Read here directly so the menu works the same way
    //  whatever the game itself thinks of the controller.
    // =========================================================================
    [Flags]
    internal enum Btn
    {
        None = 0,
        DUp = 0x0001, DDown = 0x0002, DLeft = 0x0004, DRight = 0x0008,
        Options = 0x0010, Share = 0x0020, L3 = 0x0040, R3 = 0x0080,
        L1 = 0x0100, R1 = 0x0200,
        Cross = 0x1000, Circle = 0x2000, Square = 0x4000, Triangle = 0x8000,
        L2 = 0x10000, R2 = 0x20000
    }

    internal sealed class Pad
    {
        [StructLayout(LayoutKind.Sequential)]
        struct XGamepad
        {
            public ushort Buttons;
            public byte LeftTrigger;
            public byte RightTrigger;
            public short ThumbLX;
            public short ThumbLY;
            public short ThumbRX;
            public short ThumbRY;
        }

        [StructLayout(LayoutKind.Sequential)]
        struct XState
        {
            public uint PacketNumber;
            public XGamepad Gamepad;
        }

        [DllImport("xinput1_3.dll", EntryPoint = "XInputGetState")]
        static extern int GetState13(int userIndex, ref XState state);
        [DllImport("xinput1_4.dll", EntryPoint = "XInputGetState")]
        static extern int GetState14(int userIndex, ref XState state);
        [DllImport("xinput9_1_0.dll", EntryPoint = "XInputGetState")]
        static extern int GetState910(int userIndex, ref XState state);

        int dll;                 // 0 xinput1_3, 1 xinput1_4, 2 xinput9_1_0, 3 none available
        int user = -1;
        int nextScan;
        readonly int forcedIndex;

        public int Buttons, Prev;
        public float LX, LY, RX, RY, L2, R2;
        public bool Connected;
        public string DllName { get { return dll == 0 ? "xinput1_3" : dll == 1 ? "xinput1_4" : dll == 2 ? "xinput9_1_0" : "none"; } }
        public int UserIndex { get { return user; } }

        public Pad(int forcedIndex) { this.forcedIndex = forcedIndex; }

        int Query(int index, ref XState s)
        {
            while (dll < 3)
            {
                try
                {
                    if (dll == 0) return GetState13(index, ref s);
                    if (dll == 1) return GetState14(index, ref s);
                    return GetState910(index, ref s);
                }
                catch (DllNotFoundException) { dll++; }
                catch (EntryPointNotFoundException) { dll++; }
            }
            return -1;
        }

        public void Poll(int now)
        {
            Prev = Buttons;
            XState s = new XState();
            if (!Connected)
            {
                // Polling empty XInput slots is slow, so only rescan every 1.5 s.
                if (now < nextScan) { Clear(); return; }
                nextScan = now + 1500;
                user = -1;
                if (forcedIndex >= 0 && forcedIndex <= 3) { if (Query(forcedIndex, ref s) == 0) user = forcedIndex; }
                else
                {
                    for (int i = 0; i < 4; i++)
                        if (Query(i, ref s) == 0) { user = i; break; }
                }
                if (user < 0) { Clear(); return; }
            }
            if (Query(user, ref s) != 0) { Connected = false; Clear(); return; }
            Connected = true;
            XGamepad g = s.Gamepad;
            int b = g.Buttons;
            L2 = g.LeftTrigger / 255f;
            R2 = g.RightTrigger / 255f;
            if (g.LeftTrigger > 70) b |= (int)Btn.L2;
            if (g.RightTrigger > 70) b |= (int)Btn.R2;
            Buttons = b;
            LX = Stick(g.ThumbLX);
            LY = Stick(g.ThumbLY);
            RX = Stick(g.ThumbRX);
            RY = Stick(g.ThumbRY);
        }

        void Clear()
        {
            Buttons = 0;
            LX = LY = RX = RY = L2 = R2 = 0f;
        }

        static float Stick(short raw)
        {
            float v = raw / 32767f;
            if (v > 1f) v = 1f;
            if (v < -1f) v = -1f;
            const float dead = 0.22f;
            if (Math.Abs(v) < dead) return 0f;
            return (v - Math.Sign(v) * dead) / (1f - dead);
        }

        public bool Down(int mask) { return mask > 0 && (Buttons & mask) == mask; }
        public bool Down(Btn b) { return Down((int)b); }
        public bool Pressed(int mask) { return mask > 0 && (Buttons & mask) == mask && (Prev & mask) != mask; }
        public bool Pressed(Btn b) { return Pressed((int)b); }

        // "L1+R1" -> mask. "None" -> -1 (disabled). Unknown -> 0.
        public static int ParseCombo(string text)
        {
            if (string.IsNullOrEmpty(text)) return 0;
            string t = text.Trim().ToLowerInvariant();
            if (t == "none" || t == "off" || t == "-") return -1;
            int mask = 0;
            foreach (string raw in t.Split('+'))
            {
                int b = ButtonOf(raw.Trim());
                if (b == 0) return 0;
                mask |= b;
            }
            return mask;
        }

        static int ButtonOf(string n)
        {
            switch (n)
            {
                case "cross": case "a": case "x_ps": return (int)Btn.Cross;
                case "circle": case "b": return (int)Btn.Circle;
                case "square": case "x": return (int)Btn.Square;
                case "triangle": case "y": return (int)Btn.Triangle;
                case "l1": case "lb": return (int)Btn.L1;
                case "r1": case "rb": return (int)Btn.R1;
                case "l2": case "lt": return (int)Btn.L2;
                case "r2": case "rt": return (int)Btn.R2;
                case "l3": case "ls": return (int)Btn.L3;
                case "r3": case "rs": return (int)Btn.R3;
                case "options": case "start": return (int)Btn.Options;
                case "share": case "create": case "back": case "select": return (int)Btn.Share;
                case "dpadup": case "up": return (int)Btn.DUp;
                case "dpaddown": case "down": return (int)Btn.DDown;
                case "dpadleft": case "left": return (int)Btn.DLeft;
                case "dpadright": case "right": return (int)Btn.DRight;
            }
            return 0;
        }

        // PlayStation names for on-screen hints.
        public static string Describe(int mask)
        {
            if (mask <= 0) return "unbound";
            List<string> parts = new List<string>();
            if ((mask & (int)Btn.L1) != 0) parts.Add("L1");
            if ((mask & (int)Btn.R1) != 0) parts.Add("R1");
            if ((mask & (int)Btn.L2) != 0) parts.Add("L2");
            if ((mask & (int)Btn.R2) != 0) parts.Add("R2");
            if ((mask & (int)Btn.L3) != 0) parts.Add("L3");
            if ((mask & (int)Btn.R3) != 0) parts.Add("R3");
            if ((mask & (int)Btn.Cross) != 0) parts.Add("Cross");
            if ((mask & (int)Btn.Circle) != 0) parts.Add("Circle");
            if ((mask & (int)Btn.Square) != 0) parts.Add("Square");
            if ((mask & (int)Btn.Triangle) != 0) parts.Add("Triangle");
            if ((mask & (int)Btn.DUp) != 0) parts.Add("D-Pad Up");
            if ((mask & (int)Btn.DDown) != 0) parts.Add("D-Pad Down");
            if ((mask & (int)Btn.DLeft) != 0) parts.Add("D-Pad Left");
            if ((mask & (int)Btn.DRight) != 0) parts.Add("D-Pad Right");
            if ((mask & (int)Btn.Options) != 0) parts.Add("Options");
            if ((mask & (int)Btn.Share) != 0) parts.Add("Create");
            return string.Join("+", parts.ToArray());
        }
    }

    // Keyboard state with edge detection, polled through the hook.
    internal sealed class KeyInput
    {
        readonly ModMenuIV script;
        readonly List<Keys> keys = new List<Keys>();
        readonly Dictionary<Keys, bool> cur = new Dictionary<Keys, bool>();
        readonly Dictionary<Keys, bool> prev = new Dictionary<Keys, bool>();

        public KeyInput(ModMenuIV s) { script = s; }

        void Watch(Keys k)
        {
            if (k == Keys.None || cur.ContainsKey(k)) return;
            keys.Add(k);
            cur[k] = false;
            prev[k] = false;
        }

        public void Poll()
        {
            for (int i = 0; i < keys.Count; i++)
            {
                Keys k = keys[i];
                prev[k] = cur[k];
                bool d = false;
                try { d = script.KeyIsDown(k); } catch { }
                cur[k] = d;
            }
        }

        public bool Down(Keys k)
        {
            bool v;
            if (cur.TryGetValue(k, out v)) return v;
            Watch(k);
            return false;
        }

        public bool Pressed(Keys k)
        {
            bool v, p;
            if (cur.TryGetValue(k, out v) && prev.TryGetValue(k, out p)) return v && !p;
            Watch(k);
            return false;
        }
    }

    // Hold-to-repeat for menu navigation.
    internal sealed class Repeater
    {
        bool held;
        int next;

        public bool Fire(bool down, int now)
        {
            if (!down) { held = false; return false; }
            if (!held) { held = true; next = now + 380; return true; }
            if (now >= next) { next = now + 70; return true; }
            return false;
        }
    }

    // =========================================================================
    //  Menu model
    // =========================================================================
    internal abstract class Item
    {
        public string Label;
        public string Help;

        public virtual string ValueText() { return null; }
        public virtual int Kind() { return 0; }          // 0 action, 1 on, 2 off, 3 submenu, 4 value
        public virtual void Activate(MenuSystem m) { }
        public virtual void Adjust(int dir, bool big) { }
        public virtual bool Visible() { return true; }
    }

    internal sealed class ActionItem : Item
    {
        readonly System.Action act;
        public ActionItem(string label, string help, System.Action act) { Label = label; Help = help; this.act = act; }
        public override void Activate(MenuSystem m) { act(); }
    }

    internal sealed class ToggleItem : Item
    {
        readonly Func<bool> get;
        readonly Action<bool> set;
        public ToggleItem(string label, string help, Func<bool> get, Action<bool> set) { Label = label; Help = help; this.get = get; this.set = set; }
        public override int Kind() { return get() ? 1 : 2; }
        public override void Activate(MenuSystem m) { set(!get()); }
        public override void Adjust(int dir, bool big) { set(!get()); }
    }

    internal sealed class NumberItem : Item
    {
        readonly Func<float> get;
        readonly Action<float> set;
        readonly float min, max, step;
        readonly Func<float, string> format;

        public NumberItem(string label, string help, Func<float> get, Action<float> set, float min, float max, float step, Func<float, string> format)
        {
            Label = label; Help = help; this.get = get; this.set = set;
            this.min = min; this.max = max; this.step = step; this.format = format;
        }

        public override int Kind() { return 4; }
        public override string ValueText() { return "< " + (format != null ? format(get()) : G.Num(get())) + " >"; }
        public override void Activate(MenuSystem m) { Adjust(1, false); }

        public override void Adjust(int dir, bool big)
        {
            float v = get() + dir * step * (big ? 10f : 1f);
            v = (float)Math.Round(v / step) * step;
            set(G.Clamp(v, min, max));
        }
    }

    internal sealed class ChoiceItem : Item
    {
        readonly Func<string[]> options;
        readonly Func<int> get;
        readonly Action<int> set;

        public ChoiceItem(string label, string help, Func<string[]> options, Func<int> get, Action<int> set)
        {
            Label = label; Help = help; this.options = options; this.get = get; this.set = set;
        }

        public override int Kind() { return 4; }

        public override string ValueText()
        {
            string[] o = options();
            if (o.Length == 0) return "-";
            return "< " + o[G.Clamp(get(), 0, o.Length - 1)] + " >";
        }

        public override void Activate(MenuSystem m) { Adjust(1, false); }

        public override void Adjust(int dir, bool big)
        {
            int n = options().Length;
            if (n == 0) return;
            set(((get() + dir) % n + n) % n);
        }
    }

    internal sealed class SubItem : Item
    {
        public readonly Menu Target;
        public SubItem(string label, string help, Menu target) { Label = label; Help = help; Target = target; }
        public override int Kind() { return 3; }
        public override void Activate(MenuSystem m) { m.Push(Target); }
    }

    internal sealed class InfoItem : Item
    {
        readonly Func<string> text;
        public InfoItem(string label, string help, Func<string> text) { Label = label; Help = help; this.text = text; }
        public override int Kind() { return 4; }
        public override string ValueText() { return text(); }
    }

    internal sealed class Menu
    {
        public string Title;
        public readonly List<Item> Items = new List<Item>();
        public int Index;
        public int Top;
        public Action<Menu> Rebuild;     // called each time the menu is opened (dynamic lists)
        public Func<bool> NeedsRebuild;  // polled while open: true -> Rebuild now

        public Menu(string title) { Title = title; }

        public Menu Add(Item i) { Items.Add(i); return this; }
        public Menu Action(string label, string help, System.Action act) { return Add(new ActionItem(label, help, act)); }
        public Menu Toggle(string label, string help, Func<bool> get, Action<bool> set) { return Add(new ToggleItem(label, help, get, set)); }
        public Menu Number(string label, string help, Func<float> get, Action<float> set, float min, float max, float step) { return Add(new NumberItem(label, help, get, set, min, max, step, null)); }
        public Menu Number(string label, string help, Func<float> get, Action<float> set, float min, float max, float step, Func<float, string> fmt) { return Add(new NumberItem(label, help, get, set, min, max, step, fmt)); }
        public Menu Choice(string label, string help, string[] options, Func<int> get, Action<int> set) { return Add(new ChoiceItem(label, help, delegate { return options; }, get, set)); }
        public Menu Choice(string label, string help, Func<string[]> options, Func<int> get, Action<int> set) { return Add(new ChoiceItem(label, help, options, get, set)); }
        public Menu Sub(string label, string help, Menu target) { return Add(new SubItem(label, help, target)); }
        public Menu Info(string label, string help, Func<string> text) { return Add(new InfoItem(label, help, text)); }
    }

    internal sealed class MenuSnapshot
    {
        public string Title, Help, Counter, Footer;
        public string[] Labels, Values;
        public int[] Kinds;
        public int Selected;
        public bool MoreAbove, MoreBelow;
    }

    internal sealed class MenuSystem
    {
        readonly ModMenuIV s;
        public Menu Root;
        readonly List<Menu> stack = new List<Menu>();
        public bool IsOpen;
        public volatile MenuSnapshot Snapshot;
        readonly Repeater up = new Repeater(), down = new Repeater(), left = new Repeater(), right = new Repeater();
        readonly List<Item> visible = new List<Item>();

        public MenuSystem(ModMenuIV s) { this.s = s; }

        public Menu Current { get { return stack[stack.Count - 1]; } }

        public void Open()
        {
            if (stack.Count == 0) stack.Add(Root);
            if (Current.Rebuild != null) Current.Rebuild(Current);
            IsOpen = true;
        }

        public void Close() { IsOpen = false; Snapshot = null; }

        public void Push(Menu m)
        {
            if (m.Rebuild != null) m.Rebuild(m);
            stack.Add(m);
        }

        public void Back()
        {
            if (stack.Count > 1)
            {
                stack.RemoveAt(stack.Count - 1);
                if (Current.Rebuild != null) Current.Rebuild(Current);
            }
            else Close();
        }

        public void Update(int now)
        {
            Pad pad = s.Pad;
            KeyInput k = s.Keyb;
            if (pad.Pressed(s.Cfg.OpenCombo) || k.Pressed(s.Cfg.MenuKey))
            {
                if (IsOpen) Close(); else Open();
                return;
            }
            if (!IsOpen) return;
            if (!G.Alive) { Close(); return; }

            Menu m = Current;
            if (m.Rebuild != null && m.NeedsRebuild != null && m.NeedsRebuild()) m.Rebuild(m);
            visible.Clear();
            for (int i = 0; i < m.Items.Count; i++) if (m.Items[i].Visible()) visible.Add(m.Items[i]);
            if (visible.Count == 0) { Snapshot = null; return; }
            m.Index = G.Clamp(m.Index, 0, visible.Count - 1);

            bool big = pad.Down(Btn.Square) || k.Down(Keys.LShiftKey);
            if (up.Fire(pad.Down(Btn.DUp) || k.Down(Keys.Up) || k.Down(Keys.NumPad8), now))
                m.Index = (m.Index - 1 + visible.Count) % visible.Count;
            if (down.Fire(pad.Down(Btn.DDown) || k.Down(Keys.Down) || k.Down(Keys.NumPad2), now))
                m.Index = (m.Index + 1) % visible.Count;

            Item sel = visible[m.Index];
            try
            {
                if (left.Fire(pad.Down(Btn.DLeft) || k.Down(Keys.Left) || k.Down(Keys.NumPad4), now)) sel.Adjust(-1, big);
                if (right.Fire(pad.Down(Btn.DRight) || k.Down(Keys.Right) || k.Down(Keys.NumPad6), now)) sel.Adjust(1, big);
                if (pad.Pressed(Btn.Cross) || k.Pressed(Keys.Return) || k.Pressed(Keys.NumPad5)) sel.Activate(this);
            }
            catch (Exception ex)
            {
                Log.Error("menu item " + sel.Label, ex);
                G.Toast("That option failed: " + ex.Message);
            }
            if (pad.Pressed(Btn.Circle) || k.Pressed(Keys.Back) || k.Pressed(Keys.NumPad0)) { Back(); if (!IsOpen) return; }

            BuildSnapshot();
        }

        void BuildSnapshot()
        {
            Menu m = Current;
            visible.Clear();
            for (int i = 0; i < m.Items.Count; i++) if (m.Items[i].Visible()) visible.Add(m.Items[i]);
            if (visible.Count == 0) { Snapshot = null; return; }
            m.Index = G.Clamp(m.Index, 0, visible.Count - 1);
            int rows = s.Cfg.MenuRows;
            if (m.Index < m.Top) m.Top = m.Index;
            if (m.Index >= m.Top + rows) m.Top = m.Index - rows + 1;
            m.Top = G.Clamp(m.Top, 0, Math.Max(0, visible.Count - rows));
            int count = Math.Min(rows, visible.Count - m.Top);

            MenuSnapshot snap = new MenuSnapshot();
            snap.Title = m.Title;
            snap.Labels = new string[count];
            snap.Values = new string[count];
            snap.Kinds = new int[count];
            for (int i = 0; i < count; i++)
            {
                Item it = visible[m.Top + i];
                snap.Labels[i] = it.Label;
                string v = null;
                int kind = 0;
                try { kind = it.Kind(); v = it.ValueText(); } catch { v = "?"; }
                snap.Kinds[i] = kind;
                snap.Values[i] = v;
            }
            snap.Selected = m.Index - m.Top;
            snap.MoreAbove = m.Top > 0;
            snap.MoreBelow = m.Top + count < visible.Count;
            snap.Counter = (m.Index + 1) + "/" + visible.Count;
            snap.Help = visible[m.Index].Help;
            snap.Footer = "Cross/Enter select   Circle/Back back   Left/Right change   hold Square/Shift = x10";
            Snapshot = snap;
        }
    }

    // =========================================================================
    //  On-screen toasts, status lines and prompts
    // =========================================================================
    internal sealed class HudSnapshot
    {
        public string[] Toasts;
        public string[] Lines;
        public string Prompt;
    }

    internal sealed class Hud
    {
        struct Toast_ { public string Text; public int Until; }
        readonly List<Toast_> toasts = new List<Toast_>();
        readonly List<string> lines = new List<string>();
        public volatile HudSnapshot Snapshot;

        public void Toast(string text) { Toast(text, 4000); }

        public void Toast(string text, int ms)
        {
            Toast_ t = new Toast_();
            t.Text = text;
            t.Until = Environment.TickCount + ms;
            toasts.Add(t);
            while (toasts.Count > 6) toasts.RemoveAt(0);
            Log.Write("[info] " + text);
        }

        public void Build(ModMenuIV s, int now)
        {
            for (int i = toasts.Count - 1; i >= 0; i--) if (now > toasts[i].Until) toasts.RemoveAt(i);
            lines.Clear();
            if (s.Cfg.ShowHud)
            {
                for (int i = 0; i < s.Features.Count; i++)
                {
                    try { s.Features[i].HudLines(lines); } catch { }
                }
            }
            HudSnapshot h = new HudSnapshot();
            h.Toasts = new string[toasts.Count];
            for (int i = 0; i < toasts.Count; i++) h.Toasts[i] = toasts[i].Text;
            h.Lines = lines.ToArray();
            h.Prompt = G.Prompt;
            Snapshot = h;
        }
    }

    // =========================================================================
    //  Drawing (render thread). Coordinates are screen units, 0..1.
    // =========================================================================
    internal static class Renderer
    {
        static GFont titleFont, itemFont, smallFont;
        static readonly Color Panel = Color.FromArgb(215, 14, 15, 19);
        static readonly Color Row = Color.FromArgb(190, 22, 23, 29);
        static readonly Color RowSel = Color.FromArgb(240, 236, 236, 236);
        static readonly Color TextMain = Color.FromArgb(255, 238, 238, 238);
        static readonly Color TextDim = Color.FromArgb(255, 160, 164, 172);
        static readonly Color TextDark = Color.FromArgb(255, 18, 18, 22);
        static readonly Color On = Color.FromArgb(255, 80, 220, 120);
        static readonly Color Off = Color.FromArgb(255, 235, 90, 90);
        const TextAlignment LeftMid = TextAlignment.Left | TextAlignment.VerticalCenter | TextAlignment.SingleLine;
        const TextAlignment RightMid = TextAlignment.Right | TextAlignment.VerticalCenter | TextAlignment.SingleLine;
        const TextAlignment CenterMid = TextAlignment.Center | TextAlignment.VerticalCenter | TextAlignment.SingleLine;

        static void Fonts()
        {
            if (titleFont != null) return;
            titleFont = new GFont(0.042f, FontScaling.ScreenUnits, true, false);
            itemFont = new GFont(0.025f, FontScaling.ScreenUnits);
            smallFont = new GFont(0.021f, FontScaling.ScreenUnits);
            titleFont.Effect = FontEffect.Shadow;
            smallFont.Effect = FontEffect.Shadow;
        }

        public static void Draw(GTA.Graphics g, MenuSnapshot m, HudSnapshot h, Config c)
        {
            g.Scaling = FontScaling.ScreenUnits;
            Fonts();
            if (m != null) DrawMenu(g, m, c);
            if (h != null) DrawHud(g, h, m != null, c);
        }

        static void DrawMenu(GTA.Graphics g, MenuSnapshot m, Config c)
        {
            float x = c.MenuX, y = c.MenuY, w = c.MenuWidth;
            const float headH = 0.058f, subH = 0.032f, rowH = 0.033f, pad = 0.008f;

            g.DrawRectangle(new RectangleF(x, y, w, headH), c.Accent);
            g.DrawText("MOD MENU IV", new RectangleF(x, y, w, headH), CenterMid, Color.White, titleFont);
            y += headH;

            g.DrawRectangle(new RectangleF(x, y, w, subH), Panel);
            g.DrawText(m.Title.ToUpperInvariant(), new RectangleF(x + pad, y, w - 2 * pad, subH), LeftMid, c.Accent, smallFont);
            g.DrawText(m.Counter, new RectangleF(x + pad, y, w - 2 * pad, subH), RightMid, TextDim, smallFont);
            y += subH;

            for (int i = 0; i < m.Labels.Length; i++)
            {
                bool sel = i == m.Selected;
                g.DrawRectangle(new RectangleF(x, y, w, rowH), sel ? RowSel : Row);
                Color tc = sel ? TextDark : TextMain;
                g.DrawText(m.Labels[i], new RectangleF(x + pad, y, w * 0.62f, rowH), LeftMid, tc, itemFont);
                int kind = m.Kinds[i];
                string v = m.Values[i];
                Color vc = tc;
                if (kind == 1) { v = "ON"; vc = On; }
                else if (kind == 2) { v = "OFF"; vc = Off; }
                else if (kind == 3) { v = ">"; }
                if (!string.IsNullOrEmpty(v))
                    g.DrawText(v, new RectangleF(x + w * 0.40f, y, w * 0.60f - pad, rowH), RightMid, vc, itemFont);
                y += rowH;
            }

            if (m.MoreAbove || m.MoreBelow)
            {
                g.DrawRectangle(new RectangleF(x, y, w, 0.018f), Panel);
                string arrows = (m.MoreAbove ? "^ more " : "") + (m.MoreBelow ? " more v" : "");
                g.DrawText(arrows, new RectangleF(x, y, w, 0.018f), CenterMid, TextDim, smallFont);
                y += 0.018f;
            }

            float helpH = 0.064f;
            g.DrawRectangle(new RectangleF(x, y, w, helpH), Panel);
            g.DrawRectangle(new RectangleF(x, y, w, 0.003f), c.Accent);
            if (!string.IsNullOrEmpty(m.Help))
                g.DrawText(m.Help, new RectangleF(x + pad, y + 0.006f, w - 2 * pad, helpH - 0.024f), TextAlignment.Left | TextAlignment.WordBreak, TextMain, smallFont);
            g.DrawText(m.Footer, new RectangleF(x + pad, y + helpH - 0.02f, w - 2 * pad, 0.018f), LeftMid, TextDim, smallFont);
        }

        static void DrawHud(GTA.Graphics g, HudSnapshot h, bool menuOpen, Config c)
        {
            float tx = menuOpen ? c.MenuX + c.MenuWidth + 0.012f : 0.02f;
            float ty = menuOpen ? c.MenuY : 0.30f;
            for (int i = 0; i < h.Toasts.Length; i++)
            {
                RectangleF r = new RectangleF(tx, ty, 0.30f, 0.03f);
                g.DrawRectangle(r, Color.FromArgb(170, 10, 10, 14));
                g.DrawRectangle(new RectangleF(tx, ty, 0.003f, 0.03f), c.Accent);
                g.DrawText(h.Toasts[i], new RectangleF(tx + 0.008f, ty, 0.29f, 0.03f), LeftMid, TextMain, smallFont);
                ty += 0.034f;
            }

            float ly = 0.012f;
            for (int i = 0; i < h.Lines.Length; i++)
            {
                g.DrawText(h.Lines[i], new RectangleF(0.30f, ly, 0.40f, 0.026f), CenterMid, TextMain, smallFont);
                ly += 0.024f;
            }

            if (!string.IsNullOrEmpty(h.Prompt))
            {
                RectangleF r = new RectangleF(0.30f, 0.80f, 0.40f, 0.04f);
                g.DrawRectangle(r, Color.FromArgb(190, 10, 10, 14));
                g.DrawText(h.Prompt, r, CenterMid, Color.White, itemFont);
            }
        }
    }

    // =========================================================================
    //  Feature base: every module ticks inside its own try/catch so a failing
    //  native in one mod never takes the whole menu down.
    // =========================================================================
    internal abstract class Feature
    {
        public readonly string Name;
        int faults;
        int faultWindow;
        bool faulted;

        protected Feature(string name) { Name = name; }

        protected Config Cfg { get { return G.S.Cfg; } }
        protected Pad Pad { get { return G.S.Pad; } }
        protected KeyInput Keyb { get { return G.S.Keyb; } }

        public void SafeTick()
        {
            if (faulted) return;
            try { Tick(); }
            catch (NonExistingObjectException) { }
            catch (Exception ex)
            {
                Log.Error(Name, ex);
                if (G.Now - faultWindow > 60000) { faultWindow = G.Now; faults = 0; }
                if (++faults > 300)
                {
                    faulted = true;
                    G.Toast(Name + " was paused after repeated errors - see ModMenuIV.log");
                }
            }
        }

        public void Resume() { faulted = false; faults = 0; }

        public abstract void Tick();
        public virtual void HudLines(List<string> lines) { }
        public virtual void StopAll() { }
    }

    // =========================================================================
    //  Player: god mode, wanted level, sprint, super jump / super run
    // =========================================================================
    internal sealed class PlayerMods : Feature
    {
        public bool God, NeverWanted, InfiniteSprint, NoRagdoll, Ignored, SuperJump, SuperRun;
        public float JumpPower = 15f;
        public float RunSpeed = 2f;
        public int ExplosionProofUntil, FallProofUntil;

        int nextSlow;
        bool lastJumpKey;
        int jumpWindowUntil;
        bool jumpBoosted;
        float animMult = 1f;

        public PlayerMods() : base("Player") { }

        public override void Tick()
        {
            if (!G.Alive) return;
            Ped me = G.Me;
            if (G.Now >= nextSlow)
            {
                nextSlow = G.Now + 250;
                ApplyProofs();
                if (God)
                {
                    me.Invincible = true;
                    if (me.Armor < 100) me.Armor = 100;
                    me.WillFlyThroughWindscreen = false;
                    me.CanBeKnockedOffBike = false;
                    me.CanBeDraggedOutOfVehicle = false;
                }
                if (NeverWanted && G.P.WantedLevel > 0) G.P.WantedLevel = 0;
                if (InfiniteSprint) G.P.NeverGetsTired = true;
                if (NoRagdoll) me.PreventRagdoll = true;
            }
            if (God && me.Health < 100) me.Health = 100;
            if (SuperJump) DoJump(me);
            if (SuperRun) DoRun(me); else SetAnim(me, 1f);
        }

        public void ApplyProofs()
        {
            if (!G.Alive) return;
            bool fall = God || SuperJump || G.S.Fly.Enabled || G.Now < FallProofUntil;
            bool expl = God || G.Now < ExplosionProofUntil;
            G.Me.MakeProofTo(God, God, expl, fall, God);
        }

        public void SetGod(bool on)
        {
            God = on;
            if (!G.Alive) return;
            Ped me = G.Me;
            if (on) { me.Invincible = true; me.Health = 100; me.Armor = 100; }
            else
            {
                me.Invincible = false;
                me.WillFlyThroughWindscreen = true;
                me.CanBeKnockedOffBike = true;
                me.CanBeDraggedOutOfVehicle = true;
            }
            ApplyProofs();
        }

        public void SetNeverWanted(bool on)
        {
            NeverWanted = on;
            G.Call("SET_MAX_WANTED_LEVEL", on ? 0 : 6);
            if (on) G.P.WantedLevel = 0;
        }

        public void SetSprint(bool on) { InfiniteSprint = on; G.P.NeverGetsTired = on; }
        public void SetNoRagdoll(bool on) { NoRagdoll = on; if (G.Alive) G.Me.PreventRagdoll = on; }
        public void SetIgnored(bool on) { Ignored = on; G.P.IgnoredByEveryone = on; }

        public void Heal()
        {
            if (!G.Alive) return;
            G.Me.Health = 100;
            G.Me.Armor = 100;
            G.Toast("Health and armor refilled");
        }

        public void AddMoney(int amount)
        {
            G.P.Money = G.P.Money + amount;
            G.Toast("Added " + G.Money(amount));
        }

        void DoJump(Ped me)
        {
            bool key = Game.isGameKeyPressed(GameKey.Jump);
            bool pressed = key && !lastJumpKey;
            lastJumpKey = key;
            if (G.Car != null) return;
            if (pressed && !me.isInAir) { jumpWindowUntil = G.Now + 650; jumpBoosted = false; }
            if (!jumpBoosted && G.Now < jumpWindowUntil && me.isInAir)
            {
                Vector3 v = me.Velocity;
                Vector3 f = G.HeadingDir(me.Heading);
                me.Velocity = new Vector3(v.X + f.X * 3f, v.Y + f.Y * 3f, JumpPower);
                jumpBoosted = true;
            }
        }

        void DoRun(Ped me)
        {
            if (G.Car != null || me.isInAir || me.isRagdoll || me.isSwimming) { SetAnim(me, 1f); return; }
            bool sprint = Game.isGameKeyPressed(GameKey.Sprint);
            bool moving = Math.Abs(Pad.LX) + Math.Abs(Pad.LY) > 0.3f
                || Game.isGameKeyPressed(GameKey.MoveForward) || Game.isGameKeyPressed(GameKey.MoveBackward)
                || Game.isGameKeyPressed(GameKey.MoveLeft) || Game.isGameKeyPressed(GameKey.MoveRight);
            if (sprint && moving)
            {
                Vector3 f = G.HeadingDir(me.Heading);
                Vector3 v = me.Velocity;
                float speed = 7f * RunSpeed;
                me.Velocity = new Vector3(f.X * speed, f.Y * speed, v.Z);
                SetAnim(me, Math.Min(1.45f, 0.8f + RunSpeed * 0.25f));
            }
            else SetAnim(me, 1f);
        }

        void SetAnim(Ped me, float mult)
        {
            if (Math.Abs(mult - animMult) < 0.01f) return;
            animMult = mult;
            G.Call("SET_CHAR_MOVE_ANIM_SPEED_MULTIPLIER", me, mult);
        }

        public override void StopAll()
        {
            SetGod(false);
            if (NeverWanted) SetNeverWanted(false);
            if (InfiniteSprint) SetSprint(false);
            if (NoRagdoll) SetNoRagdoll(false);
            if (Ignored) SetIgnored(false);
            SuperJump = false;
            SuperRun = false;
            if (G.Alive) SetAnim(G.Me, 1f);
            ApplyProofs();
        }
    }

    // =========================================================================
    //  Weapons: unlimited ammo, no reload, fast reload, automatic RPG, one punch
    // =========================================================================
    internal sealed class WeaponMods : Feature
    {
        public bool UnlimitedAmmo, NoReload, FastReload, AutoRpg, OnePunch;
        public bool ExplosivePunch, LaunchOnKo = true;
        public int AutoRpgDelay;

        int nextRocket, nextFastReload, nextKoScan, nextKoPrune, nextDamageClear;
        readonly Dictionary<int, int> knockedOut = new Dictionary<int, int>();

        public WeaponMods() : base("Weapons") { }

        public static bool IsMelee(Weapon w)
        {
            return w == Weapon.Melee_BaseballBat || w == Weapon.Melee_PoolCue || w == Weapon.Melee_Knife
                || (w == Weapon.TLAD_Poolcue && Game.CurrentEpisode == GameEpisode.TLAD);
        }

        public static bool IsThrown(Weapon w)
        {
            return w == Weapon.Thrown_Grenade || w == Weapon.Thrown_Molotov
                || (w == Weapon.TLAD_PipeBomb && Game.CurrentEpisode == GameEpisode.TLAD)
                || (w == Weapon.TBOGT_StickyBomb && Game.CurrentEpisode == GameEpisode.TBOGT);
        }

        public override void Tick()
        {
            if (AutoRpgDelay <= 0) AutoRpgDelay = Cfg.AutoRpgDelay;
            if (!G.Alive) return;
            Ped me = G.Me;

            if (UnlimitedAmmo || NoReload || AutoRpg)
            {
                GWeapon w = G.CurrentWeapon();
                if (w != null)
                {
                    Weapon t = w.Type;
                    bool usesAmmo = t != Weapon.Unarmed && t != Weapon.None && !IsMelee(t);
                    if (usesAmmo)
                    {
                        int clip = w.MaxAmmoInClip;
                        bool isRpg = t == Weapon.Heavy_RocketLauncher;
                        if (UnlimitedAmmo)
                        {
                            int target = Math.Max(w.MaxAmmo, clip * 3);
                            if (w.Ammo < target) w.Ammo = target;
                        }
                        if ((NoReload || (AutoRpg && isRpg)) && !IsThrown(t) && clip > 0)
                        {
                            if (w.AmmoInClip < clip) w.AmmoInClip = clip;
                            if (w.Ammo <= clip) w.Ammo = clip * 4;
                        }
                        if (AutoRpg && isRpg) AutoRocket(me, w);
                    }
                }
            }

            if (FastReload && G.Now >= nextFastReload)
            {
                nextFastReload = G.Now + 2000;
                G.Call("SET_PLAYER_FAST_RELOAD", G.P, true);
            }

            if (OnePunch) OnePunchTick(me);
        }

        // Holding fire with the RPG keeps launching rockets where the camera aims.
        void AutoRocket(Ped me, GWeapon w)
        {
            if (G.Car != null || G.S.Menu.IsOpen) return;
            if (!Game.isGameKeyPressed(GameKey.Attack)) return;
            if (G.Now < nextRocket) return;
            nextRocket = G.Now + AutoRpgDelay;
            Camera cam = Game.CurrentCamera;
            if (object.ReferenceEquals(cam, null)) return;
            Vector3 dir = G.Norm(cam.Direction);
            Vector3 target = cam.Position + dir * 150f;
            me.ShootAt(target);
            w.AmmoInClip = Math.Max(1, w.MaxAmmoInClip);
        }

        void OnePunchTick(Ped me)
        {
            if (G.Car != null) return;
            Weapon t = me.Weapons.CurrentType;
            bool melee = t == Weapon.Unarmed || IsMelee(t);
            if (!melee)
            {
                // Forget earlier gun damage so switching back to fists doesn't KO old targets.
                if (G.Now >= nextDamageClear)
                {
                    nextDamageClear = G.Now + 600;
                    Ped[] near = World.GetPeds(me.Position, 6f, 12);
                    for (int i = 0; i < near.Length; i++)
                        if (G.Ok(near[i]) && near[i] != me) G.Call("CLEAR_CHAR_LAST_DAMAGE_ENTITY", near[i]);
                }
                return;
            }
            if (G.Now < nextKoScan) return;
            nextKoScan = G.Now + 50;

            Ped[] peds = World.GetPeds(me.Position, 4.5f, 16);
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (!G.AliveOk(p) || p == me) continue;
                if (knockedOut.ContainsKey(p.GetHashCode())) continue;
                if (!p.HasBeenDamagedBy(me)) continue;
                knockedOut[p.GetHashCode()] = G.Now;
                KnockOut(me, p);
            }

            if (G.Now >= nextKoPrune)
            {
                nextKoPrune = G.Now + 5000;
                List<int> old = new List<int>();
                foreach (KeyValuePair<int, int> kv in knockedOut) if (G.Now - kv.Value > 15000) old.Add(kv.Key);
                for (int i = 0; i < old.Count; i++) knockedOut.Remove(old[i]);
            }
        }

        void KnockOut(Ped me, Ped p)
        {
            Vector3 dir = G.Norm(G.Flat(p.Position - me.Position));
            if (G.Len(dir) < 0.1f) dir = G.HeadingDir(me.Heading);
            if (LaunchOnKo)
            {
                p.ForceRagdoll(5000, false);
                p.ApplyForce(dir * 16f + new Vector3(0f, 0f, 7f));
            }
            p.Health = -100;
            if (ExplosivePunch)
            {
                G.S.PlayerMods.ExplosionProofUntil = G.Now + 1500;
                G.S.PlayerMods.ApplyProofs();
                World.AddExplosion(p.Position, ExplosionType.Default, 2.5f, true, false, 0.35f);
            }
            G.Call("CLEAR_CHAR_LAST_DAMAGE_ENTITY", p);
        }

        public void SetUnlimitedAmmo(bool on)
        {
            UnlimitedAmmo = on;
            Game.DisableMaxAmmoLimit = on;
        }

        public void SetFastReload(bool on)
        {
            FastReload = on;
            G.Call("SET_PLAYER_FAST_RELOAD", G.P, on);
            WeaponMemory wm = G.S.WeaponMemory;
            if (wm.Ready)
            {
                if (on) wm.ApplyFastReload(); else wm.RestoreFastReload();
            }
        }

        public void SetAutoRpg(bool on)
        {
            AutoRpg = on;
            WeaponMemory wm = G.S.WeaponMemory;
            if (on)
            {
                if (wm.Ready && wm.ApplyAutoRpg(AutoRpgDelay > 0 ? AutoRpgDelay : Cfg.AutoRpgDelay, Cfg.AutoRpgClip))
                    G.Toast("Automatic RPG: weapon memory patched (rate of fire + clip)");
                else
                    G.Toast("Automatic RPG: hold fire with the RPG. Calibrate Weapon Memory for a faster fire rate.");
                if (G.Alive) G.Give(G.Me, Weapon.Heavy_RocketLauncher, 50);
            }
            else if (wm.Ready) wm.RestoreAutoRpg();
        }

        // --- loadouts --------------------------------------------------------
        internal struct Gun
        {
            public string Name;
            public Weapon Type;
            public int Episode;   // -1 any, otherwise GameEpisode
            public Gun(string n, Weapon t, int ep) { Name = n; Type = t; Episode = ep; }
        }

        public static readonly Gun[] Guns =
        {
            new Gun("Baseball Bat", Weapon.Melee_BaseballBat, -1),
            new Gun("Knife", Weapon.Melee_Knife, -1),
            new Gun("Pool Cue (TLAD)", Weapon.TLAD_Poolcue, 1),
            new Gun("Pistol (Glock)", Weapon.Handgun_Glock, -1),
            new Gun("Combat Pistol (Deagle)", Weapon.Handgun_DesertEagle, -1),
            new Gun(".44 Pistol (TBoGT)", Weapon.TBOGT_Pistol44, 2),
            new Gun("Automatic 9mm (TLAD)", Weapon.TLAD_Automatic9mm, 1),
            new Gun("Pump Shotgun", Weapon.Shotgun_Basic, -1),
            new Gun("Combat Shotgun", Weapon.Shotgun_Baretta, -1),
            new Gun("Sawn-off Shotgun (TLAD)", Weapon.TLAD_SawedOffShotgun, 1),
            new Gun("Assault Shotgun (TLAD)", Weapon.TLAD_AssaultShotgun, 1),
            new Gun("AA-12 (TBoGT)", Weapon.TBOGT_NormalShotgun, 2),
            new Gun("Explosive AA-12 (TBoGT)", Weapon.TBOGT_ExplosiveShotgun, 2),
            new Gun("Micro SMG (Uzi)", Weapon.SMG_Uzi, -1),
            new Gun("SMG (MP5)", Weapon.SMG_MP5, -1),
            new Gun("Assault SMG (TBoGT)", Weapon.TBOGT_AssaultSMG, 2),
            new Gun("Gold SMG (TBoGT)", Weapon.TBOGT_GoldenSMG, 2),
            new Gun("AK-47", Weapon.Rifle_AK47, -1),
            new Gun("Carbine (M4)", Weapon.Rifle_M4, -1),
            new Gun("Advanced MG (TBoGT)", Weapon.TBOGT_AdvancedMG, 2),
            new Gun("Sniper Rifle", Weapon.SniperRifle_Basic, -1),
            new Gun("Combat Sniper", Weapon.SniperRifle_M40A1, -1),
            new Gun("Advanced Sniper (TBoGT)", Weapon.TBOGT_AdvancedSniper, 2),
            new Gun("RPG", Weapon.Heavy_RocketLauncher, -1),
            new Gun("Grenade Launcher (EFLC)", Weapon.TLAD_GrenadeLauncher, 9),
            new Gun("Grenades", Weapon.Thrown_Grenade, -1),
            new Gun("Molotovs", Weapon.Thrown_Molotov, -1),
            new Gun("Pipe Bombs (TLAD)", Weapon.TLAD_PipeBomb, 1),
            new Gun("Sticky Bombs (TBoGT)", Weapon.TBOGT_StickyBomb, 2)
        };

        public static bool Available(Gun g)
        {
            if (g.Episode < 0) return true;
            GameEpisode ep = Game.CurrentEpisode;
            if (g.Episode == 9) return ep != GameEpisode.GTAIV;
            return (int)ep == g.Episode;
        }

        public static void GiveAll()
        {
            if (!G.Alive) return;
            Ped me = G.Me;
            Weapon[] set = { Weapon.Melee_BaseballBat, Weapon.Handgun_DesertEagle, Weapon.Shotgun_Baretta, Weapon.SMG_MP5,
                             Weapon.Rifle_M4, Weapon.SniperRifle_M40A1, Weapon.Heavy_RocketLauncher, Weapon.Thrown_Grenade };
            for (int i = 0; i < set.Length; i++) G.Give(me, set[i], 999);
            G.Toast("Full loadout given");
        }

        public static void GiveMeleeKit()
        {
            if (!G.Alive) return;
            G.Give(G.Me, Weapon.Melee_BaseballBat, 1);
            G.Give(G.Me, Weapon.Melee_Knife, 1);
            G.Toast("Melee kit given (one melee slot: the knife replaces the bat)");
        }

        public override void StopAll()
        {
            if (UnlimitedAmmo) SetUnlimitedAmmo(false);
            NoReload = false;
            if (FastReload) SetFastReload(false);
            if (AutoRpg) SetAutoRpg(false);
            OnePunch = false;
        }
    }

    // =========================================================================
    //  Flying mode: on foot (superman style) and, optionally, flying cars
    // =========================================================================
    internal sealed class FlyMode : Feature
    {
        public bool Enabled, FlyingCars;
        public float Speed = 18f, CarSpeed = 40f;
        bool started;

        public FlyMode() : base("Flying") { }

        public void SetEnabled(bool on)
        {
            Enabled = on;
            started = false;
            if (!G.Alive) return;
            if (!on)
            {
                G.Me.PreventRagdoll = G.S.PlayerMods.NoRagdoll;
                G.S.PlayerMods.FallProofUntil = G.Now + 4000;
            }
            G.S.PlayerMods.ApplyProofs();
        }

        public override void Tick()
        {
            if (!Enabled || !G.Alive) return;
            if (G.Car != null)
            {
                started = false;
                if (FlyingCars && G.IsDriver) FlyCar(G.Car);
                return;
            }
            FlyPed(G.Me);
        }

        void Inputs(out float fwd, out float side, out float up, out bool fast)
        {
            KeyInput k = Keyb;
            fwd = Pad.LY;
            side = Pad.LX;
            if (k.Down(Keys.W)) fwd = 1f;
            if (k.Down(Keys.S)) fwd = -1f;
            if (k.Down(Keys.D)) side = 1f;
            if (k.Down(Keys.A)) side = -1f;
            up = Pad.R2 - Pad.L2;
            if (k.Down(Keys.Space)) up = 1f;
            if (k.Down(Keys.LControlKey)) up = -1f;
            fast = Pad.Down(Btn.Cross) || k.Down(Keys.LShiftKey);
            if (G.S.Menu.IsOpen) { fwd = side = up = 0f; fast = false; }
        }

        void FlyPed(Ped me)
        {
            Camera cam = Game.CurrentCamera;
            if (object.ReferenceEquals(cam, null)) return;
            if (!started)
            {
                started = true;
                try { me.Weapons.Select(Weapon.Unarmed); } catch { }
                me.PreventRagdoll = true;
                me.Velocity = new Vector3(0f, 0f, 7f);
                return;
            }
            float f, s, u;
            bool fast;
            Inputs(out f, out s, out u, out fast);
            Vector3 dir = G.Norm(cam.Direction);
            Vector3 right = G.Norm(new Vector3(dir.Y, -dir.X, 0f));
            float spd = Speed * (fast ? 3f : 1f);
            Vector3 vel = dir * (f * spd) + right * (s * spd) + new Vector3(0f, 0f, u * spd * 0.75f);
            me.Velocity = vel;
            if (G.Len(G.Flat(dir)) > 0.1f) me.Heading = G.HeadingOf(dir);
            me.PreventRagdoll = true;
        }

        void FlyCar(Vehicle car)
        {
            Camera cam = Game.CurrentCamera;
            if (object.ReferenceEquals(cam, null)) return;
            float f, s, u;
            bool fast;
            Inputs(out f, out s, out u, out fast);
            float throttle = Math.Max(Pad.R2, Keyb.Down(Keys.W) ? 1f : 0f);
            float brake = Math.Max(Pad.L2, Keyb.Down(Keys.S) ? 1f : 0f);
            if (G.S.Menu.IsOpen) throttle = brake = 0f;
            Vector3 dir = G.Norm(cam.Direction);
            Vector3 target = dir * (CarSpeed * (fast ? 2f : 1f) * (throttle - brake * 0.5f));
            Vector3 cur = G.S.VehicleMods.Velocity;
            float blend = Math.Min(1f, G.Dt * 2.5f);
            Vector3 delta = (target - cur) * blend + new Vector3(0f, 0f, 9.81f * G.Dt);
            car.ApplyForce(delta);
            if (throttle > 0.1f && G.Len(G.Flat(dir)) > 0.1f) car.Heading = G.HeadingOf(dir);
        }

        public override void HudLines(List<string> lines)
        {
            if (Enabled) lines.Add(G.Car != null ? (FlyingCars ? "FLYING CAR  (R2 go / L2 brake, camera steers)" : "Flying mode paused in vehicles") : "FLYING  (stick move, R2 up, L2 down, Cross fast)");
        }

        public override void StopAll() { if (Enabled) SetEnabled(false); FlyingCars = false; }
    }

    // =========================================================================
    //  Teleport: waypoint (with vehicle), saved spots
    // =========================================================================
    internal sealed class TeleportMods : Feature
    {
        bool pending;
        float tx, ty;
        bool withCar;
        int startedAt, nextRequest;

        public TeleportMods() : base("Teleport") { }

        public void ToWaypoint()
        {
            Blip wp = null;
            try { wp = Game.GetWaypoint(); } catch { }
            if (!G.Ok(wp)) { G.Toast("No waypoint set - mark one on the map first"); return; }
            Vector3 p = wp.Position;
            Begin(p.X, p.Y);
        }

        void Begin(float x, float y)
        {
            tx = x; ty = y;
            withCar = G.Car != null && G.IsDriver;
            pending = true;
            startedAt = G.Now;
            nextRequest = 0;
            G.S.PlayerMods.FallProofUntil = G.Now + 6000;
            G.S.PlayerMods.ApplyProofs();
            Vector3 hold = new Vector3(x, y, 600f);
            if (withCar) { G.Car.Position = hold; G.Car.FreezePosition = true; }
            else { G.Me.Position = hold; G.Me.FreezePosition = true; }
            World.LoadEnvironmentNow(new Vector3(x, y, 50f));
        }

        public override void Tick()
        {
            if (!pending) return;
            if (!G.Alive) { pending = false; return; }
            if (G.Now >= nextRequest)
            {
                nextRequest = G.Now + 200;
                G.Call("REQUEST_COLLISION_AT_POSN", tx, ty, 50f);
            }
            float z = 0f;
            try { z = World.GetGroundZ(new Vector3(tx, ty, 1000f), GroundType.Highest); } catch { }
            bool ready = z != 0f || G.Now - startedAt > 3000;
            if (!ready) return;
            pending = false;
            if (z == 0f) z = 40f;
            if (z < 0f) z = 1f;  // water: surface, not the seabed
            Vector3 dest = new Vector3(tx, ty, z + 1.2f);
            if (withCar && G.Ok(G.Car))
            {
                G.Car.FreezePosition = false;
                G.Car.Position = dest;
                G.Car.PlaceOnGroundProperly();
            }
            else
            {
                G.Me.FreezePosition = false;
                G.Me.Position = dest;
            }
            G.S.Crew.OnPlayerTeleported();
            G.Toast("Teleported to waypoint");
        }

        public void Forward(float meters)
        {
            if (!G.Alive) return;
            Vector3 f = G.HeadingDir(G.Car != null ? G.Car.Heading : G.Me.Heading);
            if (G.Car != null && G.IsDriver) G.Car.Position = G.Car.Position + f * meters;
            else G.Me.Position = G.Me.Position + f * meters + new Vector3(0f, 0f, 0.5f);
        }

        public void Save(int slot)
        {
            if (!G.Alive) return;
            Vector3 p = G.Car != null ? G.Car.Position : G.Me.Position;
            string v = p.X.ToString("0.00", CultureInfo.InvariantCulture) + "," + p.Y.ToString("0.00", CultureInfo.InvariantCulture) + "," + p.Z.ToString("0.00", CultureInfo.InvariantCulture);
            Cfg.SetRaw("Teleport", "Slot" + slot, v);
            Cfg.Save();
            G.Toast("Saved location " + slot);
        }

        public void Load(int slot)
        {
            string raw = Cfg.GetRaw("Teleport", "Slot" + slot);
            string[] p = string.IsNullOrEmpty(raw) ? new string[0] : raw.Split(',');
            float x, y, z;
            if (p.Length != 3 || !float.TryParse(p[0], NumberStyles.Float, CultureInfo.InvariantCulture, out x)
                || !float.TryParse(p[1], NumberStyles.Float, CultureInfo.InvariantCulture, out y)
                || !float.TryParse(p[2], NumberStyles.Float, CultureInfo.InvariantCulture, out z))
            {
                G.Toast("Location " + slot + " is empty - save one first");
                return;
            }
            Vector3 dest = new Vector3(x, y, z + 0.5f);
            World.LoadEnvironmentNow(dest);
            if (G.Car != null && G.IsDriver) { G.Car.Position = dest; G.Car.PlaceOnGroundProperly(); }
            else G.Me.Position = dest;
            G.S.Crew.OnPlayerTeleported();
            G.Toast("Teleported to location " + slot);
        }

        public override void StopAll()
        {
            if (!pending) return;
            pending = false;
            try { if (G.Ok(G.Car)) G.Car.FreezePosition = false; } catch { }
            try { if (G.Alive) G.Me.FreezePosition = false; } catch { }
        }
    }

    // =========================================================================
    //  Fun: slow motion, gravity, vehicle rain, chaos buttons, world toggles
    // =========================================================================
    internal sealed class FunMods : Feature
    {
        public static readonly string[] SlowMoNames = { "Off", "75%", "50%", "25%" };
        static readonly float[] SlowMoScale = { 1f, 0.75f, 0.5f, 0.25f };
        static readonly string[] RainModels = { "INFERNUS", "BANSHEE", "TAXI", "POLICE", "PATRIOT", "FAGGIO", "COMET", "SULTANRS", "MANANA", "STRETCH", "PCJ", "BOBCAT" };

        public int SlowMo;
        public bool ZeroGravity, Drunk, MadDrivers, VehicleRain, NoTraffic, NoPeds, FreezeTime;

        struct Dropped { public Vehicle V; public int At; }
        readonly List<Dropped> dropped = new List<Dropped>();
        int nextDrop, nextDensity;

        public FunMods() : base("Fun") { }

        public void SetSlowMo(int i)
        {
            SlowMo = G.Clamp(i, 0, SlowMoScale.Length - 1);
            Game.TimeScale = SlowMoScale[SlowMo];
        }

        public void SetZeroGravity(bool on) { ZeroGravity = on; World.GravityEnabled = !on; }
        public void SetDrunk(bool on) { Drunk = on; if (G.Alive) G.Call("SET_PED_IS_DRUNK", G.Me, on); }
        public void SetMadDrivers(bool on) { MadDrivers = on; Game.MadDrivers = on; }

        public void SetNoTraffic(bool on) { NoTraffic = on; if (!on) World.CarDensity = 1f; }
        public void SetNoPeds(bool on) { NoPeds = on; if (!on) World.PedDensity = 1f; }

        public void SetFreezeTime(bool on)
        {
            FreezeTime = on;
            if (on) { TimeSpan t = World.CurrentDayTime; World.LockDayTime(t.Hours, t.Minutes); }
            else World.UnlockDayTime();
        }

        public void AddHour()
        {
            TimeSpan t = World.CurrentDayTime;
            int h = (t.Hours + 1) % 24;
            World.CurrentDayTime = new TimeSpan(h, t.Minutes, 0);
            if (FreezeTime) World.LockDayTime(h, t.Minutes);
            G.Toast("Time is now " + h.ToString("00") + ":" + t.Minutes.ToString("00"));
        }

        public void NextWeather()
        {
            int w = ((int)World.Weather + 1) % 10;
            World.Weather = (Weather)w;
            G.Toast("Weather: " + (Weather)w);
        }

        public void LaunchNearbyCars()
        {
            if (!G.Alive) return;
            Vehicle[] cars = World.GetVehicles(G.Me.Position, 45f);
            int n = 0;
            for (int i = 0; i < cars.Length; i++)
            {
                Vehicle v = cars[i];
                if (!G.Ok(v) || (G.Car != null && v == G.Car)) continue;
                v.ApplyForce(new Vector3((float)(G.Rng.NextDouble() * 6 - 3), (float)(G.Rng.NextDouble() * 6 - 3), 14f));
                n++;
            }
            G.Toast("Launched " + n + " vehicles");
        }

        public void ExplodeNearbyCars()
        {
            if (!G.Alive) return;
            Vehicle[] cars = World.GetVehicles(G.Me.Position, 40f);
            int n = 0;
            for (int i = 0; i < cars.Length; i++)
            {
                Vehicle v = cars[i];
                if (!G.Ok(v) || (G.Car != null && v == G.Car) || v.Position.DistanceTo(G.Me.Position) < 6f) continue;
                v.Explode();
                n++;
            }
            G.Toast("Exploded " + n + " vehicles");
        }

        public void RagdollMe()
        {
            if (G.Alive && G.Car == null) G.Me.ForceRagdoll(3000, false);
        }

        public void PedsFlee()
        {
            if (!G.Alive) return;
            Ped[] peds = World.GetPeds(G.Me.Position, 45f, 40);
            for (int i = 0; i < peds.Length; i++)
                if (G.IsFreeAmbient(peds[i])) peds[i].Task.FleeFromChar(G.Me);
        }

        public override void Tick()
        {
            if (G.Now >= nextDensity)
            {
                nextDensity = G.Now + 1000;
                if (NoTraffic) World.CarDensity = 0f;
                if (NoPeds) World.PedDensity = 0f;
                if (MadDrivers) Game.MadDrivers = true;
            }
            if (VehicleRain && G.Alive && G.Now >= nextDrop)
            {
                nextDrop = G.Now + 1300;
                Vector3 pos = G.Me.Position + G.Rand2D(28f) + new Vector3(0f, 0f, 25f + (float)G.Rng.NextDouble() * 15f);
                try
                {
                    Vehicle v = World.CreateVehicle(new Model(G.Pick(RainModels)), pos);
                    if (G.Ok(v))
                    {
                        v.Heading = (float)(G.Rng.NextDouble() * 360.0);
                        Dropped d = new Dropped();
                        d.V = v;
                        d.At = G.Now;
                        dropped.Add(d);
                    }
                }
                catch (Exception ex) { Log.Once("vehicle rain", ex); }
            }
            for (int i = dropped.Count - 1; i >= 0; i--)
            {
                if (G.Now - dropped[i].At > 25000 || dropped.Count > 14)
                {
                    try { if (G.Ok(dropped[i].V)) dropped[i].V.NoLongerNeeded(); } catch { }
                    dropped.RemoveAt(i);
                }
            }
        }

        public override void StopAll()
        {
            SetSlowMo(0);
            if (ZeroGravity) SetZeroGravity(false);
            if (Drunk) SetDrunk(false);
            if (MadDrivers) SetMadDrivers(false);
            if (NoTraffic) SetNoTraffic(false);
            if (NoPeds) SetNoPeds(false);
            if (FreezeTime) SetFreezeTime(false);
            VehicleRain = false;
        }
    }

    // =========================================================================
    //  Vehicles: spawner, god mode, speed boost, turn assist, drift mode,
    //  super brake, nitro and car jump.
    //
    //  Speed, braking and turning use SET_CAR_FORWARD_SPEED / SET_CAR_HEADING
    //  (exact). Drift and flying cars nudge the car with APPLY_FORCE_TO_CAR,
    //  which is why they have strength sliders: the right value depends on
    //  the car's mass.
    // =========================================================================
    internal sealed class VehicleMods : Feature
    {
        public static readonly string[] CategoryNames = { "Super & Sports", "Muscle & Classic", "Sedans & SUVs", "Bikes", "Emergency & Service", "Big & Industrial", "Helicopters", "Boats", "Episodes (TLAD/TBoGT)" };
        public static readonly string[][] CategoryModels =
        {
            new string[] { "INFERNUS", "TURISMO", "COMET", "BANSHEE", "SULTANRS", "COQUETTE", "SUPERGT", "FELTZER", "SULTAN", "FUTO", "BLISTA", "URANUS" },
            new string[] { "SABREGT", "SABRE", "STALION", "DUKES", "VIGERO", "RUINER", "FACTION", "BUCCANEER", "PEYOTE", "MANANA", "VOODOO", "TAMPA" },
            new string[] { "PMP600", "SENTINEL", "ORACLE", "SCHAFTER", "COGNOSCENTI", "WASHINGTON", "ADMIRAL", "PRES", "CAVALCADE", "HUNTLEY", "PATRIOT", "LANDSTALKER", "REBLA", "STRETCH" },
            new string[] { "NRG900", "PCJ", "SANCHEZ", "FAGGIO", "ZOMBIEB", "FREEWAY", "HELLFURY" },
            new string[] { "POLICE", "POLICE2", "NOOSE", "FBI", "NSTOCKADE", "PSTOCKADE", "AMBULANCE", "FIRETRUK", "TAXI", "TAXI2", "CABBY" },
            new string[] { "BUS", "PHANTOM", "MULE", "BENSON", "FLATBED", "PACKER", "BIFF", "TRASH", "STOCKADE", "BOXVILLE" },
            new string[] { "ANNIHILATOR", "MAVERICK", "POLMAV", "TOURMAV" },
            new string[] { "JETMAX", "DINGHY", "PREDATOR", "SQUALO", "MARQUIS", "REEFER", "TROPIC", "TUGA" },
            new string[] { "BULLET", "F620", "SUPERD", "AKUMA", "DOUBLE", "BATI", "HAKUCHOU", "INNOVATION", "HEXER", "BOBBER", "DAEMON", "BUZZARD", "SWIFT", "APC", "SMUGGLER", "FLOATER" }
        };

        public bool God, SpeedBoost, TurnAssist, Drift, SuperBrake, Nitro, CarJump, AutoFlip;
        public bool SpawnWarp = true, SpawnGod;
        public float BoostMult = 2f, TurnLevel = 5f, DriftStrength = 5f, BrakePower = 5f;
        public float TopSpeed;

        public Vector3 Velocity;            // measured world velocity of the player's vehicle
        Vehicle lastCar;
        Vector3 lastPos;
        bool haveLast;
        bool drifting;
        float driftSpeed, prevLat;
        int nextSlow, nitroReadyAt;
        Vehicle godCar;
        bool special;                       // heli / boat: skip ground handling

        public VehicleMods() : base("Vehicle") { }

        public override void Tick()
        {
            if (TopSpeed <= 0f) TopSpeed = Cfg.TopSpeed;
            Vehicle car = G.Car;
            if (car == null)
            {
                haveLast = false;
                drifting = false;
                Velocity = new Vector3();
                return;
            }
            Measure(car);
            if (G.Now >= nextSlow) { nextSlow = G.Now + 300; Slow(car); }
            if (!G.IsDriver || special || G.S.Menu.IsOpen) return;

            KeyInput k = Keyb;
            float throttle = Math.Max(Pad.R2, k.Down(Keys.W) ? 1f : 0f);
            float brake = Math.Max(Pad.L2, k.Down(Keys.S) ? 1f : 0f);
            float steer = Pad.LX;
            if (k.Down(Keys.D)) steer = 1f;
            if (k.Down(Keys.A)) steer = -1f;
            bool handbrake = Pad.Down(Btn.R1) || k.Down(Keys.Space);
            bool onGround = car.isOnAllWheels;

            Vector3 fwd = G.HeadingDir(car.Heading);
            float vf = G.Dot(Velocity, fwd);

            if (SuperBrake && brake > 0.3f && vf > 0.5f && onGround)
            {
                float decel = (8f + vf * 0.7f) * (BrakePower / 3f) * brake;
                vf = Math.Max(0f, vf - decel * G.Dt);
                car.Speed = vf;
            }
            else if (SpeedBoost && throttle > 0.2f && onGround && vf > -1f && !(Drift && handbrake))
            {
                float accel = Cfg.BoostAccel * (BoostMult - 1f) * throttle;
                float nv = Math.Min(TopSpeed, vf + accel * G.Dt);
                if (nv > vf) { car.Speed = nv; vf = nv; }
            }

            if (Nitro && G.Now >= nitroReadyAt && (Pad.Pressed(Cfg.NitroButton) || k.Pressed(Cfg.NitroKey)))
            {
                nitroReadyAt = G.Now + 1500;
                car.Speed = Math.Min(TopSpeed + 25f, Math.Max(vf, 0f) + Cfg.NitroBoost);
            }

            if (CarJump && onGround && (Pad.Pressed(Cfg.CarJumpButton) || k.Pressed(Cfg.CarJumpKey)))
                car.ApplyForce(new Vector3(0f, 0f, Cfg.CarJumpForce));

            if (TurnAssist && onGround && !(Drift && handbrake) && Math.Abs(steer) > 0.08f && vf > 3f)
            {
                float rate = TurnLevel * Cfg.TurnRate;                 // extra degrees per second at full lock
                float speedFactor = G.Clamp(vf / 15f, 0.35f, 1.25f);
                car.Heading = car.Heading - steer * rate * speedFactor * G.Dt;
                car.Speed = vf;                                        // keep the car pointed where it goes
            }

            if (Drift) DoDrift(car, fwd, handbrake, steer, throttle, onGround);
        }

        void Measure(Vehicle car)
        {
            Vector3 pos = car.Position;
            if (!haveLast || !(lastCar == car))
            {
                lastCar = car;
                lastPos = pos;
                haveLast = true;
                Velocity = new Vector3();
                Model m = car.Model;
                special = m.isHelicopter || m.isBoat;
                return;
            }
            Vector3 delta = pos - lastPos;
            lastPos = pos;
            float speed = Math.Abs(car.Speed);
            float d = G.Len(delta);
            if (d > 40f) { Velocity = new Vector3(); return; }   // teleported
            // Direction from the position delta, magnitude from the game's own speed
            // value, so slow motion doesn't skew it.
            Vector3 dir = d > 0.0005f ? delta * (1f / d) : G.HeadingDir(car.Heading);
            Velocity = Vector3.Lerp(Velocity, dir * speed, 0.6f);
        }

        void DoDrift(Vehicle car, Vector3 fwd, bool handbrake, float steer, float throttle, bool onGround)
        {
            Vector3 flat = G.Flat(Velocity);
            float spd = G.Len(flat);
            Vector3 right = G.RightOf(fwd);
            float lat = G.Dot(flat, right);
            if (handbrake && onGround && spd > 7f)
            {
                float str = DriftStrength / 10f;
                if (!drifting) { drifting = true; driftSpeed = spd; prevLat = lat; }
                // 1. keep momentum: give back most of the speed the locked wheels scrub off
                driftSpeed = Math.Max(spd, driftSpeed * (1f - (0.35f - 0.25f * str) * G.Dt));
                if (spd < driftSpeed && spd > 0.1f)
                    car.ApplyForce(flat * (1f / spd) * ((driftSpeed - spd) * (0.4f + 0.6f * str)));
                // 2. rotate harder with the stick
                if (Math.Abs(steer) > 0.05f)
                    car.Heading = car.Heading - steer * (35f + 75f * str) * Cfg.DriftYaw * G.Dt;
                // 3. sustain the slide: hand back part of the sideways speed tyre grip removed
                if (Math.Sign(lat) == Math.Sign(prevLat) && Math.Abs(lat) < Math.Abs(prevLat))
                    car.ApplyForce(right * ((prevLat - lat) * 0.55f * str));
                // 4. throttle while sliding pushes along the car's nose
                if (throttle > 0.2f) car.ApplyForce(fwd * (4f * throttle * str * G.Dt));
                prevLat = lat;
            }
            else drifting = false;
        }

        void Slow(Vehicle car)
        {
            if (God)
            {
                godCar = car;
                car.CanBeDamaged = false;
                car.CanBeVisiblyDamaged = false;
                car.CanTiresBurst = false;
                car.MakeProofTo(true, true, true, true, true);
                if (car.Health < 990 || car.EngineHealth < 990f) car.Repair();
            }
            if (AutoFlip && G.IsDriver && car.isUpsideDown && Math.Abs(car.Speed) < 2f) car.PlaceOnGroundProperly();
        }

        public void SetGod(bool on)
        {
            God = on;
            if (on) return;
            Vehicle v = G.Ok(godCar) ? godCar : G.Car;
            if (!G.Ok(v)) return;
            v.CanBeDamaged = true;
            v.CanBeVisiblyDamaged = true;
            v.CanTiresBurst = true;
            v.MakeProofTo(false, false, false, false, false);
            godCar = null;
        }

        public void Spawn(string model)
        {
            if (!G.Alive) return;
            Model m = new Model(model);
            if (!m.isValid || !m.isVehicle)
            {
                G.Toast(model + " isn't in this game/episode");
                return;
            }
            Vector3 f = G.HeadingDir(G.Me.Heading);
            Vector3 pos = G.Me.Position + f * (m.isHelicopter ? 9f : 5f);
            if (m.isBoat) pos = G.Me.Position + f * 8f;
            Vehicle v = World.CreateVehicle(m, pos);
            if (!G.Ok(v)) { G.Toast("Could not spawn " + model); return; }
            v.Heading = G.Me.Heading;
            if (!m.isBoat && !m.isHelicopter) v.PlaceOnGroundProperly();
            if (SpawnGod)
            {
                v.CanBeDamaged = false;
                v.CanBeVisiblyDamaged = false;
                v.CanTiresBurst = false;
                v.MakeProofTo(true, true, true, true, true);
            }
            if (SpawnWarp) G.Me.WarpIntoVehicle(v, VehicleSeat.Driver);
            v.NoLongerNeeded();
            G.Toast("Spawned " + model);
        }

        public void Repair()
        {
            Vehicle v = G.Car != null ? G.Car : (G.P != null ? G.P.LastVehicle : null);
            if (!G.Ok(v)) { G.Toast("Get in a vehicle first"); return; }
            v.Repair();
            v.Wash();
            v.Dirtyness = 0f;
            G.Toast("Vehicle repaired and cleaned");
        }

        public void Flip()
        {
            if (G.Car == null) { G.Toast("Get in a vehicle first"); return; }
            G.Car.PlaceOnGroundProperly();
        }

        public override void HudLines(List<string> lines)
        {
            if (G.Car == null) return;
            if (drifting) lines.Add("DRIFT  " + (int)(G.Len(G.Flat(Velocity)) * 3.6f) + " km/h");
        }

        public override void StopAll()
        {
            if (God) SetGod(false);
            SpeedBoost = TurnAssist = Drift = SuperBrake = Nitro = CarJump = AutoFlip = false;
        }
    }

    // =========================================================================
    //  Crew: recruited gang members who follow and protect the player.
    //  On foot they keep a loose formation. When the player drives, members
    //  take free seats in the player's car first; the rest split into squads
    //  of four, grab (or spawn) their own cars and drive in formation behind
    //  or beside the player, catching up if they fall far behind.
    // =========================================================================
    internal sealed class CrewMember
    {
        public Ped Ped;
        public Blip Blip;
        public int Id;
        public int NextTask;
        public Ped Target;
        public int Role;            // 0 on foot, 1 riding with player, 2 convoy driver, 3 convoy passenger
        public int Squad = -1;
        public VehicleSeat Seat = VehicleSeat.AnyPassengerSeat;
        public float LastSpeed;
        public Vector3 HoldPos;
        public bool Guarding;
    }

    internal sealed class Crew : Feature
    {
        public static readonly string[] WeaponNames = { "Mixed", "Pistols", "SMGs", "Assault rifles", "Shotguns", "Melee only", "RPGs" };
        public static readonly string[] ModeNames = { "Follow & protect", "Hold position", "Aggressive" };
        public static readonly string[] EscortNames = { "Convoy behind me", "Escort beside me" };
        public const RelationshipGroup CrewGroup = RelationshipGroup.Mission_8;

        public readonly List<CrewMember> Members = new List<CrewMember>();
        readonly List<Vehicle> squadCars = new List<Vehicle>();
        readonly List<bool> squadSpawned = new List<bool>();
        readonly List<int> squadNextTry = new List<int>();
        readonly List<int> squadWaitUntil = new List<int>();
        readonly Dictionary<int, int> threatUntil = new Dictionary<int, int>();
        readonly List<Ped> threats = new List<Ped>();

        public int Gang, WeaponMode, Mode, Escort;
        public bool UseCars = true, FriendlyFire, ShowBlips = true;
        int nextThink, idSeq;
        bool relationsSet;

        public Crew() : base("Crew") { }

        public bool IsCrew(Ped p) { return G.IsOwnedBy(p, "crew"); }

        void EnsureRelations()
        {
            if (relationsSet) return;
            relationsSet = true;
            World.SetGroupRelationship(CrewGroup, Relationship.Companion, RelationshipGroup.Player);
            World.SetGroupRelationship(CrewGroup, Relationship.Companion, CrewGroup);
            World.SetGroupRelationship(RelationshipGroup.Player, Relationship.Companion, CrewGroup);
        }

        // --- recruiting -------------------------------------------------------
        public void Spawn(int count)
        {
            if (!G.Alive) return;
            int made = 0;
            Vector3 origin = G.Car != null ? G.Car.Position + G.RightOf(G.HeadingDir(G.Car.Heading)) * 4f : G.Me.Position;
            for (int i = 0; i < count; i++)
            {
                if (Members.Count >= Cfg.CrewMax) { G.Toast("Crew is full (" + Cfg.CrewMax + ") - raise [Crew] MaxMembers in the ini"); break; }
                Vector3 pos = G.SafeGround(origin + G.Rand2D(4f) - G.HeadingDir(G.Me.Heading) * 2f);
                Ped p = G.SpawnPed(Gangs.Models(Gang), pos, CrewGroup);
                if (!G.Ok(p)) { G.Toast("Spawn failed - the game's ped limit may be reached"); break; }
                Enlist(p);
                made++;
            }
            if (made > 0) G.Toast(made + " " + Gangs.Name(Gang) + (made == 1 ? " member joined" : " members joined") + " your crew");
        }

        public void RecruitNearby()
        {
            if (!G.Alive) return;
            Ped[] peds = World.GetPeds(G.Me.Position, 10f, 24);
            int n = 0;
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (Members.Count >= Cfg.CrewMax) break;
                if (!G.IsFreeAmbient(p) || p.isInVehicle()) continue;
                if (p.RelationshipGroup == RelationshipGroup.Cop) continue;
                p.Task.ClearAll();
                Enlist(p);
                n++;
            }
            G.Toast(n == 0 ? "Nobody suitable within 10 m" : n + (n == 1 ? " person joined" : " people joined") + " your crew");
        }

        public void RecruitClosest()
        {
            if (!G.Alive) return;
            if (Members.Count >= Cfg.CrewMax) { G.Toast("Crew is full"); return; }
            Ped[] peds = World.GetPeds(G.Me.Position, 8f, 16);
            Ped best = null;
            float bd = 999f;
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (!G.IsFreeAmbient(p) || p.isInVehicle()) continue;
                float d = p.Position.DistanceTo(G.Me.Position);
                if (d < bd) { bd = d; best = p; }
            }
            if (best == null) { G.Toast("Nobody close enough - stand next to someone"); return; }
            best.Task.ClearAll();
            Enlist(best);
            G.Toast("Recruited the closest person");
        }

        public void Enlist(Ped p)
        {
            EnsureRelations();
            G.Own(p, "crew");
            p.BecomeMissionCharacter();
            p.RelationshipGroup = CrewGroup;
            p.ChangeRelationship(RelationshipGroup.Player, Relationship.Companion);
            p.ChangeRelationship(CrewGroup, Relationship.Companion);
            p.MaxHealth = Cfg.CrewHealth;
            p.Health = Cfg.CrewHealth;
            p.Armor = Cfg.CrewArmor;
            p.Accuracy = Cfg.CrewAccuracy;
            p.SenseRange = 70f;
            p.WillDoDrivebys = true;
            p.WillUseCarsInCombat = true;
            p.CanBeDraggedOutOfVehicle = false;
            p.CanBeKnockedOffBike = false;
            p.CowerInsteadOfFleeing = false;
            p.AlwaysDiesOnLowHealth = false;
            p.WantedByPolice = false;
            if (!FriendlyFire)
            {
                p.CantBeDamagedByRelationshipGroup(RelationshipGroup.Player, true);
                p.CantBeDamagedByRelationshipGroup(CrewGroup, true);
            }
            G.Call("SET_CHAR_DROPS_WEAPONS_WHEN_DEAD", p, false);
            G.Call("SET_CHAR_WILL_LEAVE_CAR_IN_COMBAT", p, false);
            Arm(p);
            CrewMember m = new CrewMember();
            m.Ped = p;
            m.Id = idSeq++;
            m.HoldPos = p.Position;
            if (ShowBlips)
            {
                m.Blip = G.BlipFor(p, BlipColor.Cyan, "Crew", 0.6f);
                if (m.Blip != null) m.Blip.Friendly = true;
            }
            Members.Add(m);
        }

        public void Arm(Ped p)
        {
            p.Weapons.RemoveAll();
            Weapon[] primaries;
            switch (WeaponMode)
            {
                case 1: primaries = new Weapon[] { Weapon.Handgun_DesertEagle, Weapon.Handgun_Glock }; break;
                case 2: primaries = new Weapon[] { Weapon.SMG_MP5, Weapon.SMG_Uzi }; break;
                case 3: primaries = new Weapon[] { Weapon.Rifle_AK47, Weapon.Rifle_M4 }; break;
                case 4: primaries = new Weapon[] { Weapon.Shotgun_Baretta, Weapon.Shotgun_Basic }; break;
                case 5: primaries = new Weapon[] { Weapon.Melee_BaseballBat, Weapon.Melee_Knife }; break;
                case 6: primaries = new Weapon[] { Weapon.Heavy_RocketLauncher }; break;
                default: primaries = new Weapon[] { Weapon.Rifle_AK47, Weapon.Rifle_M4, Weapon.SMG_MP5, Weapon.SMG_Uzi, Weapon.Shotgun_Baretta }; break;
            }
            Weapon main = G.Pick(primaries);
            if (WeaponMode != 5 && WeaponMode != 1) G.Give(p, Weapon.Handgun_Glock, 300);
            G.Give(p, main, WeaponMods.IsMelee(main) ? 1 : 900);
            try { p.Weapons.Select(main); } catch { }
        }

        public void RearmAll()
        {
            for (int i = 0; i < Members.Count; i++) if (G.AliveOk(Members[i].Ped)) Arm(Members[i].Ped);
            G.Toast("Crew re-armed: " + WeaponNames[WeaponMode]);
        }

        public void SetMode(int mode)
        {
            Mode = mode;
            for (int i = 0; i < Members.Count; i++)
            {
                CrewMember m = Members[i];
                m.NextTask = 0;
                m.Guarding = false;
                if (G.AliveOk(m.Ped)) m.HoldPos = m.Ped.Position;
            }
        }

        public void Dismiss()
        {
            for (int i = 0; i < Members.Count; i++)
            {
                CrewMember m = Members[i];
                G.Kill(ref m.Blip);
                if (G.AliveOk(m.Ped)) { try { m.Ped.Task.ClearAll(); m.Ped.Task.WanderAround(); } catch { } }
                G.Release(m.Ped);
            }
            int n = Members.Count;
            Members.Clear();
            threats.Clear();
            threatUntil.Clear();
            ReleaseCars();
            if (n > 0) G.Toast("Crew dismissed");
        }

        void ReleaseCars()
        {
            for (int i = 0; i < squadCars.Count; i++)
            {
                Vehicle v = squadCars[i];
                if (G.Ok(v)) { try { v.isRequiredForMission = false; v.NoLongerNeeded(); } catch { } }
            }
            squadCars.Clear();
            squadSpawned.Clear();
            squadNextTry.Clear();
            squadWaitUntil.Clear();
        }

        public void TeleportToMe()
        {
            if (!G.Alive) return;
            OnPlayerTeleported();
            G.Toast("Crew moved to you");
        }

        public void OnPlayerTeleported()
        {
            if (Members.Count == 0 || !G.Alive) return;
            Vector3 basePos = G.Car != null ? G.Car.Position : G.Me.Position;
            Vector3 f = G.HeadingDir(G.Car != null ? G.Car.Heading : G.Me.Heading);
            for (int i = 0; i < squadCars.Count; i++)
            {
                Vehicle v = squadCars[i];
                if (!G.Ok(v)) continue;
                v.Position = World.GetNextPositionOnStreet(basePos - f * (12f + 9f * i));
                v.Heading = G.HeadingOf(f);
            }
            for (int i = 0; i < Members.Count; i++)
            {
                CrewMember m = Members[i];
                if (!G.AliveOk(m.Ped) || m.Ped.isInVehicle()) continue;
                m.Ped.Position = G.SafeGround(basePos + G.Rand2D(5f) - f * 3f);
                m.NextTask = 0;
            }
        }

        // --- thinking ---------------------------------------------------------
        public override void Tick()
        {
            if (Members.Count == 0 || G.Now < nextThink) return;
            nextThink = G.Now + 450;
            Prune();
            if (!G.Alive || Members.Count == 0) return;
            ScanThreats();
            AssignRoles();
            for (int i = 0; i < Members.Count; i++)
            {
                try { Think(Members[i]); }
                catch (NonExistingObjectException) { }
            }
        }

        void Prune()
        {
            for (int i = Members.Count - 1; i >= 0; i--)
            {
                CrewMember m = Members[i];
                if (G.AliveOk(m.Ped)) continue;
                G.Kill(ref m.Blip);
                bool existed = G.Ok(m.Ped);
                G.Release(m.Ped);
                Members.RemoveAt(i);
                if (existed) G.Toast("A crew member is down (" + Members.Count + " left)");
            }
            if (Members.Count == 0) ReleaseCars();
        }

        void AssignRoles()
        {
            Vehicle pc = G.Car;
            if (pc == null)
            {
                for (int i = 0; i < Members.Count; i++) { Members[i].Role = 0; Members[i].Squad = -1; }
                return;
            }
            List<VehicleSeat> free = new List<VehicleSeat>();
            VehicleSeat[] seats = { VehicleSeat.RightFront, VehicleSeat.LeftRear, VehicleSeat.RightRear };
            int count = Math.Min(seats.Length, pc.PassengerSeats);
            for (int i = 0; i < count; i++) if (pc.isSeatFree(seats[i])) free.Add(seats[i]);

            int squad = 0, inSquad = 0;
            for (int i = 0; i < Members.Count; i++)
            {
                CrewMember m = Members[i];
                Ped p = m.Ped;
                if (p.isInVehicle(pc)) { m.Role = 1; m.Squad = -1; continue; }
                bool wasConvoy = m.Role == 2 || m.Role == 3;
                if (!wasConvoy && free.Count > 0 && p.Position.DistanceTo(pc.Position) < 25f)
                {
                    m.Role = 1;
                    m.Squad = -1;
                    m.Seat = free[0];
                    free.RemoveAt(0);
                    continue;
                }
                if (!UseCars) { m.Role = 0; m.Squad = -1; continue; }
                m.Squad = squad;
                m.Role = inSquad == 0 ? 2 : 3;
                inSquad++;
                if (inSquad == 4) { inSquad = 0; squad++; }
            }
        }

        void Think(CrewMember m)
        {
            Ped p = m.Ped;
            Ped t = PickThreat(p);
            if (t != null && m.Role != 2)
            {
                bool inRange = Mode == 1 ? t.Position.DistanceTo(p.Position) < 35f : p.Position.DistanceTo(G.Me.Position) < 75f;
                if (inRange)
                {
                    if (!(m.Target == t) || G.Now > m.NextTask)
                    {
                        m.Target = t;
                        m.NextTask = G.Now + 4000;
                        m.Guarding = false;
                        p.Task.FightAgainst(t);
                    }
                    return;
                }
            }
            if (m.Target != null) { m.Target = null; m.NextTask = 0; }

            if (Mode == 1) { Hold(m); return; }
            switch (m.Role)
            {
                case 1: Ride(m); break;
                case 2: DriveConvoy(m); break;
                case 3: RideConvoy(m); break;
                default: Foot(m); break;
            }
        }

        void Foot(CrewMember m)
        {
            Ped p = m.Ped;
            if (p.isInVehicle())
            {
                if (G.Now > m.NextTask) { p.Task.LeaveVehicle(); m.NextTask = G.Now + 2500; }
                return;
            }
            float d = p.Position.DistanceTo(G.Me.Position);
            if (d > 90f && !p.isOnScreen)
            {
                p.Position = G.SafeGround(G.Me.Position + G.Rand2D(5f));
                m.NextTask = 0;
                return;
            }
            if (d > 4.5f && G.Now > m.NextTask)
            {
                float side = ((m.Id % 4) - 1.5f) * 1.6f;
                float back = -2f - (m.Id / 4 % 3) * 1.6f;
                p.Task.GoTo(G.Me, side, back);
                m.NextTask = G.Now + (d > 15f ? 1500 : 3000);
            }
        }

        void Hold(CrewMember m)
        {
            Ped p = m.Ped;
            if (p.isInVehicle())
            {
                if (G.Now > m.NextTask) { p.Task.LeaveVehicle(); m.NextTask = G.Now + 2500; }
                return;
            }
            if (p.Position.DistanceTo(m.HoldPos) > 4f)
            {
                if (G.Now > m.NextTask) { p.Task.RunTo(m.HoldPos); m.NextTask = G.Now + 4000; m.Guarding = false; }
            }
            else if (!m.Guarding)
            {
                p.Task.GuardCurrentPosition();
                m.Guarding = true;
            }
        }

        void Ride(CrewMember m)
        {
            Ped p = m.Ped;
            Vehicle pc = G.Car;
            if (p.isInVehicle(pc)) return;
            if (p.isInVehicle())
            {
                if (G.Now > m.NextTask) { p.Task.LeaveVehicle(); m.NextTask = G.Now + 2500; }
                return;
            }
            if (p.Position.DistanceTo(pc.Position) > 35f && !p.isOnScreen && pc.isSeatFree(m.Seat))
            {
                p.WarpIntoVehicle(pc, m.Seat);
                return;
            }
            if (G.Now > m.NextTask) { p.Task.EnterVehicle(pc, m.Seat); m.NextTask = G.Now + 4000; }
        }

        void EnsureSquadLists(int squad)
        {
            while (squadCars.Count <= squad)
            {
                squadCars.Add(null);
                squadSpawned.Add(false);
                squadNextTry.Add(0);
                squadWaitUntil.Add(0);
            }
        }

        bool Claimed(Vehicle v)
        {
            for (int i = 0; i < squadCars.Count; i++) if (G.Ok(squadCars[i]) && squadCars[i] == v) return true;
            return false;
        }

        Vehicle SquadCar(int squad, Ped driver)
        {
            if (squad < 0) return null;
            EnsureSquadLists(squad);
            Vehicle v = squadCars[squad];
            if (G.Ok(v) && v.isDriveable) return v;
            if (G.Ok(v)) { try { v.isRequiredForMission = false; v.NoLongerNeeded(); } catch { } }
            squadCars[squad] = null;
            if (driver == null || G.Now < squadNextTry[squad]) return null;
            squadNextTry[squad] = G.Now + 4000;

            // 1. an empty car nearby
            Vehicle best = null;
            float bd = 999f;
            Vehicle[] near = World.GetVehicles(driver.Position, 30f);
            for (int i = 0; i < near.Length; i++)
            {
                Vehicle c = near[i];
                if (!G.Ok(c) || (G.Car != null && c == G.Car) || Claimed(c) || !c.isDriveable) continue;
                Model cm = c.Model;
                if (!cm.isCar || c.PassengerSeats < 1) continue;
                Ped d = c.GetPedOnSeat(VehicleSeat.Driver);
                if (G.Ok(d) && !IsCrew(d)) continue;
                float dist = c.Position.DistanceTo(driver.Position);
                if (dist < bd) { bd = dist; best = c; }
            }
            if (best != null)
            {
                best.isRequiredForMission = true;
                squadCars[squad] = best;
                squadSpawned[squad] = false;
                squadWaitUntil[squad] = G.Now + 9000;
                return best;
            }

            // 2. spawn one at the nearest road
            if (!Cfg.CrewSpawnCars) return null;
            Vector3 spot = World.GetNextPositionOnStreet(driver.Position);
            if (spot.DistanceTo(driver.Position) > 45f) spot = driver.Position + G.Rand2D(4f);
            string[] models = { Cfg.CrewCarModel, "CAVALCADE", "PATRIOT", "HUNTLEY", "ORACLE" };
            for (int i = 0; i < models.Length; i++)
            {
                try
                {
                    Model mm = new Model(models[i]);
                    if (!mm.isValid || !mm.isCar) continue;
                    Vehicle s = World.CreateVehicle(mm, spot);
                    if (!G.Ok(s)) continue;
                    if (G.Car != null) s.Heading = G.Car.Heading;
                    s.isRequiredForMission = true;
                    squadCars[squad] = s;
                    squadSpawned[squad] = true;
                    squadWaitUntil[squad] = G.Now + 9000;
                    return s;
                }
                catch (Exception ex) { Log.Once("crew car " + models[i], ex); }
            }
            return null;
        }

        bool SquadBoarded(int squad, Vehicle car)
        {
            for (int i = 0; i < Members.Count; i++)
            {
                CrewMember o = Members[i];
                if (o.Squad != squad || o.Role != 3) continue;
                if (!o.Ped.isInVehicle(car) && o.Ped.Position.DistanceTo(car.Position) < 35f) return false;
            }
            return true;
        }

        void DriveConvoy(CrewMember m)
        {
            Ped p = m.Ped;
            Vehicle car = SquadCar(m.Squad, p);
            if (!G.Ok(car)) { Foot(m); return; }
            if (!p.isInVehicle(car))
            {
                if (p.isInVehicle())
                {
                    if (G.Now > m.NextTask) { p.Task.LeaveVehicle(); m.NextTask = G.Now + 2500; }
                    return;
                }
                if (p.Position.DistanceTo(car.Position) > 50f && !p.isOnScreen && !car.isOnScreen && car.isSeatFree(VehicleSeat.Driver))
                    p.WarpIntoVehicle(car, VehicleSeat.Driver);
                else if (G.Now > m.NextTask) { p.Task.EnterVehicle(car, VehicleSeat.Driver); m.NextTask = G.Now + 5000; }
                return;
            }

            // Give passengers a few seconds to climb in before setting off.
            if (G.Now < squadWaitUntil[m.Squad] && !SquadBoarded(m.Squad, car)) return;

            Vehicle pc = G.Car;
            Vector3 pf = G.HeadingDir(pc.Heading);
            Vector3 pr = G.RightOf(pf);
            Vector3 off;
            if (Escort == 1)
            {
                float side = (m.Squad % 2 == 0 ? -1f : 1f) * 4.5f;
                off = pr * side + pf * (-2.5f - 9f * (m.Squad / 2));
            }
            else off = pf * (-11f - 10f * m.Squad);
            Vector3 target = pc.Position + off + G.S.VehicleMods.Velocity * 0.7f;
            float dist = car.Position.DistanceTo(target);
            float ps = Math.Abs(pc.Speed);
            float speed = G.Clamp(ps * 1.1f + dist * 0.5f, 6f, 70f);
            if (ps < 1.5f && dist < 10f) speed = 2f;
            if (G.Now > m.NextTask || Math.Abs(speed - m.LastSpeed) > 8f)
            {
                p.Task.DriveTo(car, target, speed, false, true);
                m.NextTask = G.Now + 900;
                m.LastSpeed = speed;
            }

            float dp = car.Position.DistanceTo(pc.Position);
            if (dp > 170f && !car.isOnScreen)
            {
                Vector3 spot = World.GetNextPositionOnStreet(pc.Position - pf * (25f + 9f * m.Squad));
                float sd = spot.DistanceTo(pc.Position);
                if (sd < 90f && sd > 10f)
                {
                    car.Position = spot;
                    car.Heading = pc.Heading;
                    car.Speed = ps * 0.8f;
                    m.NextTask = 0;
                }
            }
        }

        void RideConvoy(CrewMember m)
        {
            Ped p = m.Ped;
            Vehicle car = m.Squad >= 0 && m.Squad < squadCars.Count ? squadCars[m.Squad] : null;
            if (!G.Ok(car)) { Foot(m); return; }
            if (p.isInVehicle(car)) return;
            if (p.isInVehicle())
            {
                if (G.Now > m.NextTask) { p.Task.LeaveVehicle(); m.NextTask = G.Now + 2500; }
                return;
            }
            if (p.Position.DistanceTo(car.Position) > 40f && !p.isOnScreen)
            {
                VehicleSeat seat = car.GetFreePassengerSeat();
                if (seat != VehicleSeat.None) p.WarpIntoVehicle(car, seat);
                return;
            }
            if (G.Now > m.NextTask) { p.Task.EnterVehicle(car, VehicleSeat.AnyPassengerSeat); m.NextTask = G.Now + 5000; }
        }

        // --- threats ----------------------------------------------------------
        void AddThreat(Ped p)
        {
            if (!threatUntil.ContainsKey(p.GetHashCode())) threats.Add(p);
            threatUntil[p.GetHashCode()] = G.Now + 30000;
        }

        void ScanThreats()
        {
            for (int i = threats.Count - 1; i >= 0; i--)
            {
                Ped t = threats[i];
                int until;
                bool keep = G.AliveOk(t) && threatUntil.TryGetValue(t.GetHashCode(), out until) && G.Now < until
                    && t.Position.DistanceTo(G.Me.Position) < 110f;
                if (keep) continue;
                threats.RemoveAt(i);
                if (!object.ReferenceEquals(t, null)) threatUntil.Remove(t.GetHashCode());
            }

            Ped[] peds = World.GetPeds(G.Me.Position, 50f, 40);
            bool wanted = G.P.WantedLevel > 0;
            bool found = false;
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (!G.AliveOk(p) || p == G.Me || IsCrew(p)) continue;
                if (threatUntil.ContainsKey(p.GetHashCode())) continue;
                bool hostile = G.Me.HasBeenDamagedBy(p);
                if (!hostile && Mode == 2 && p.HasBeenDamagedBy(G.Me)) hostile = true;
                if (!hostile && p.isInCombat)
                {
                    if (wanted && Cfg.CrewFightCops && p.RelationshipGroup == RelationshipGroup.Cop) hostile = true;
                    for (int j = 0; !hostile && j < Members.Count; j++)
                    {
                        Ped c = Members[j].Ped;
                        if (c.Position.DistanceTo(p.Position) < 45f && c.HasBeenDamagedBy(p)) hostile = true;
                    }
                }
                if (hostile) { AddThreat(p); found = true; }
            }

            // Aiming at someone and opening fire marks them as a target too.
            if (Mode != 1 && Game.isGameKeyPressed(GameKey.Attack))
            {
                Ped tp = null;
                try { tp = G.P.GetTargetedPed(); } catch { }
                if (G.AliveOk(tp) && !IsCrew(tp)) AddThreat(tp);
            }
            if (found) G.Call("CLEAR_CHAR_LAST_DAMAGE_ENTITY", G.Me);
        }

        Ped PickThreat(Ped member)
        {
            Ped best = null;
            float bd = 60f;
            for (int i = 0; i < threats.Count; i++)
            {
                Ped t = threats[i];
                if (!G.AliveOk(t)) continue;
                float d = t.Position.DistanceTo(member.Position);
                if (d < bd) { bd = d; best = t; }
            }
            return best;
        }

        public string Summary()
        {
            int convoy = 0, riding = 0;
            for (int i = 0; i < Members.Count; i++)
            {
                if (Members[i].Role == 1) riding++;
                if (Members[i].Role >= 2) convoy++;
            }
            string s = Members.Count + " members";
            if (G.Car != null) s += " (" + riding + " with you, " + convoy + " in convoy)";
            if (threats.Count > 0) s += ", " + threats.Count + " threats";
            return s;
        }

        public override void HudLines(List<string> lines)
        {
            if (Members.Count > 0) lines.Add("CREW  " + Summary());
        }

        public override void StopAll() { Dismiss(); }
    }

    // =========================================================================
    //  Gang war: two gangs, 5 to 50 a side, fists / melee / all weapons
    // =========================================================================
    internal sealed class GangWar : Feature
    {
        public static readonly int[] Sizes = { 5, 10, 20, 30, 50 };
        public static readonly string[] SizeNames = { "5 vs 5", "10 vs 10", "20 vs 20", "30 vs 30", "50 vs 50" };
        public static readonly string[] WeaponNames = { "Fists only", "Melee weapons", "Melee + pistols", "All weapons" };
        public static readonly string[] SideNames = { "Neutral (watch)", "Join team A", "Join team B" };
        const RelationshipGroup TeamA = RelationshipGroup.Mission_1;
        const RelationshipGroup TeamB = RelationshipGroup.Mission_2;

        public int SizeIndex = 1, WeaponMode = 1, GangA, GangB = 1, Side;
        public bool Reinforcements, Blips = true;

        readonly List<Ped> a = new List<Ped>(), b = new List<Ped>();
        readonly Dictionary<int, Blip> blips = new Dictionary<int, Blip>();   // ped -> its team blip
        int spawnA, spawnB, failures, nextThink, endAt, waves;
        int aliveA, aliveB;                 // refreshed by the 1.5 s think, shown on the HUD
        Vector3 center, axis;
        bool active;

        public GangWar() : base("Gang war") { }
        public bool Active { get { return active; } }

        public void Start()
        {
            if (!G.Alive) return;
            if (active) Stop(true);
            if (GangA == GangB) G.Toast("Both teams use the same gang - colors on the map tell them apart");
            int n = Sizes[SizeIndex];
            if (n * 2 > Cfg.WarMaxPeds) n = Cfg.WarMaxPeds / 2;
            spawnA = n;
            spawnB = n;
            aliveA = aliveB = 0;
            failures = 0;
            waves = 0;
            Vector3 f = G.HeadingDir(G.Me.Heading);
            center = G.Me.Position + f * 22f;
            axis = G.RightOf(f);
            SetupRelations();
            active = true;
            endAt = 0;
            World.PedDensity = 0.4f;
            G.Toast("GANG WAR: " + Gangs.Name(GangA) + " vs " + Gangs.Name(GangB) + ", " + n + " a side, " + WeaponNames[WeaponMode]);
        }

        void SetupRelations()
        {
            World.SetGroupRelationship(TeamA, Relationship.Hate, TeamB);
            World.SetGroupRelationship(TeamB, Relationship.Hate, TeamA);
            World.SetGroupRelationship(TeamA, Relationship.Companion, TeamA);
            World.SetGroupRelationship(TeamB, Relationship.Companion, TeamB);
            World.SetGroupRelationship(TeamA, Side == 1 ? Relationship.Companion : (Side == 2 ? Relationship.Hate : Relationship.Neutral), RelationshipGroup.Player);
            World.SetGroupRelationship(TeamB, Side == 2 ? Relationship.Companion : (Side == 1 ? Relationship.Hate : Relationship.Neutral), RelationshipGroup.Player);
            World.SetGroupRelationship(TeamA, Side == 2 ? Relationship.Hate : Relationship.Neutral, Crew.CrewGroup);
            World.SetGroupRelationship(TeamB, Side == 1 ? Relationship.Hate : Relationship.Neutral, Crew.CrewGroup);
        }

        public override void Tick()
        {
            if (!active) return;
            for (int i = 0; i < 3 && (spawnA > 0 || spawnB > 0); i++)
            {
                bool teamA = spawnA >= spawnB && spawnA > 0;
                if (!teamA && spawnB <= 0) break;
                if (SpawnFighter(teamA)) { if (teamA) spawnA--; else spawnB--; }
                else if (++failures > 12)
                {
                    G.Toast("Ped limit reached - the war continues with " + (a.Count + b.Count) + " fighters");
                    spawnA = spawnB = 0;
                }
            }
            if (G.Now < nextThink) return;
            nextThink = G.Now + 1500;

            // Hand the dead back to the game so bodies don't fill the ped pool.
            ReleaseDead(a);
            ReleaseDead(b);
            aliveA = Alive(a);
            aliveB = Alive(b);
            for (int i = 0; i < a.Count; i++) Retask(a[i]);
            for (int i = 0; i < b.Count; i++) Retask(b[i]);

            if (spawnA == 0 && spawnB == 0 && endAt == 0 && (aliveA == 0 || aliveB == 0))
            {
                if (Reinforcements && G.Alive && waves < 20)
                {
                    waves++;
                    int n = Math.Max(3, Sizes[SizeIndex] / 2);
                    if (aliveA == 0) spawnA = n; else spawnB = n;
                    failures = 0;
                    G.Toast("Reinforcements are coming for " + Gangs.Name(aliveA == 0 ? GangA : GangB) + "!");
                }
                else
                {
                    string winner = aliveA > 0 ? Gangs.Name(GangA) : (aliveB > 0 ? Gangs.Name(GangB) : "nobody");
                    G.Toast("Gang war over - " + winner + " win" + (winner == "nobody" ? "s" : ""), 6000);
                    endAt = G.Now + 15000;
                }
            }
            if (endAt > 0 && G.Now > endAt) Stop(true);
        }

        void Retask(Ped p)
        {
            if (!G.AliveOk(p)) return;
            if (p.isIdle) p.Task.FightAgainstHatedTargets(150f);
        }

        void ReleaseDead(List<Ped> team)
        {
            for (int i = team.Count - 1; i >= 0; i--)
            {
                Ped p = team[i];
                if (G.AliveOk(p)) continue;
                Blip bl;
                if (!object.ReferenceEquals(p, null) && blips.TryGetValue(p.GetHashCode(), out bl))
                {
                    G.Kill(ref bl);
                    blips.Remove(p.GetHashCode());
                }
                G.Release(p);
                team.RemoveAt(i);
            }
        }

        static int Alive(List<Ped> team)
        {
            int n = 0;
            for (int i = 0; i < team.Count; i++) if (G.AliveOk(team[i])) n++;
            return n;
        }

        bool SpawnFighter(bool teamA)
        {
            Vector3 basePos = center + axis * (teamA ? -14f : 14f);
            Vector3 pos = G.SafeGround(basePos + G.Rand2D(7f));
            RelationshipGroup rg = teamA ? TeamA : TeamB;
            Ped p = G.SpawnPed(Gangs.Models(teamA ? GangA : GangB), pos, rg);
            if (!G.Ok(p)) return false;
            G.Own(p, "war");
            p.BecomeMissionCharacter();
            p.RelationshipGroup = rg;
            p.ChangeRelationship(teamA ? TeamB : TeamA, Relationship.Hate);
            p.BlockPermanentEvents = true;
            p.CowerInsteadOfFleeing = false;
            p.SenseRange = 150f;
            p.WillUseCarsInCombat = false;
            G.Call("SET_CHAR_DROPS_WEAPONS_WHEN_DEAD", p, false);
            p.Weapons.RemoveAll();
            switch (WeaponMode)
            {
                case 1: G.Give(p, G.Chance(0.5) ? Weapon.Melee_BaseballBat : Weapon.Melee_Knife, 1); break;
                case 2:
                    G.Give(p, G.Chance(0.5) ? Weapon.Melee_BaseballBat : Weapon.Melee_Knife, 1);
                    if (G.Chance(0.4)) G.Give(p, Weapon.Handgun_Glock, 120);
                    break;
                case 3:
                    Weapon[] guns = { Weapon.Handgun_Glock, Weapon.SMG_Uzi, Weapon.SMG_MP5, Weapon.Shotgun_Basic, Weapon.Rifle_AK47, Weapon.Rifle_M4 };
                    G.Give(p, G.Pick(guns), 600);
                    break;
            }
            p.Task.AlwaysKeepTask = true;
            p.Task.FightAgainstHatedTargets(150f);
            (teamA ? a : b).Add(p);
            if (Blips && Sizes[SizeIndex] <= 20)
            {
                Blip bl = G.BlipFor(p, teamA ? BlipColor.Red : BlipColor.Cyan, teamA ? "Team A" : "Team B", 0.5f);
                if (bl != null) blips[p.GetHashCode()] = bl;
            }
            return true;
        }

        public void Stop(bool quiet)
        {
            foreach (KeyValuePair<int, Blip> kv in blips) { Blip bl = kv.Value; G.Kill(ref bl); }
            blips.Clear();
            ReleaseAll(a);
            ReleaseAll(b);
            if (active) World.PedDensity = 1f;
            active = false;
            spawnA = spawnB = 0;
            if (!quiet) G.Toast("Gang war stopped");
        }

        static void ReleaseAll(List<Ped> team)
        {
            for (int i = 0; i < team.Count; i++) G.Release(team[i]);
            team.Clear();
        }

        public override void HudLines(List<string> lines)
        {
            if (!active) return;
            int shownA = Math.Max(aliveA, 0), shownB = Math.Max(aliveB, 0);
            string s = "GANG WAR  " + Gangs.Name(GangA) + " " + shownA + "  vs  " + shownB + " " + Gangs.Name(GangB);
            if (spawnA + spawnB > 0) s += "  (arriving: " + (spawnA + spawnB) + ")";
            lines.Add(s);
        }

        public override void StopAll() { if (active) Stop(true); }
    }

    // =========================================================================
    //  All-out warfare: everyone nearby turns on everyone else
    // =========================================================================
    internal sealed class Warfare : Feature
    {
        public static readonly string[] WeaponNames = { "Fists only", "Melee weapons", "All weapons" };
        static readonly RelationshipGroup[] Factions =
        {
            RelationshipGroup.Mission_3, RelationshipGroup.Mission_4, RelationshipGroup.Mission_5,
            RelationshipGroup.Mission_6, RelationshipGroup.Mission_7
        };

        sealed class Rioter { public Ped P; public RelationshipGroup Original; }

        public bool Active;
        public int WeaponMode;
        public bool TargetPlayer;
        public float Radius = 70f;
        readonly Dictionary<int, Rioter> rioters = new Dictionary<int, Rioter>();
        int nextScan, fighting;

        public Warfare() : base("Warfare") { }

        public void SetActive(bool on)
        {
            if (on == Active) return;
            if (on)
            {
                Active = true;
                ApplyRelations();
                G.Toast("ALL-OUT WARFARE: " + WeaponNames[WeaponMode] + (TargetPlayer ? " - and they're after you too" : ""));
            }
            else End();
        }

        public void ApplyRelations()
        {
            for (int i = 0; i < Factions.Length; i++)
            {
                for (int j = 0; j < Factions.Length; j++)
                    World.SetGroupRelationship(Factions[i], Relationship.Hate, Factions[j]);
                World.SetGroupRelationship(Factions[i], TargetPlayer ? Relationship.Hate : Relationship.Neutral, RelationshipGroup.Player);
                World.SetGroupRelationship(Factions[i], TargetPlayer ? Relationship.Hate : Relationship.Neutral, Crew.CrewGroup);
            }
        }

        public void Rearm()
        {
            foreach (KeyValuePair<int, Rioter> kv in rioters) if (G.AliveOk(kv.Value.P)) Arm(kv.Value.P);
        }

        public override void Tick()
        {
            if (!Active || !G.Alive || G.Now < nextScan) return;
            nextScan = G.Now + 700;
            Ped[] peds = World.GetPeds(G.Me.Position, Radius, 64);
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (!G.AliveOk(p)) continue;
                Rioter r;
                if (rioters.TryGetValue(p.GetHashCode(), out r))
                {
                    if (p.isIdle) p.Task.FightAgainstHatedTargets(Radius);
                    continue;
                }
                if (!G.IsFreeAmbient(p)) continue;
                Convert(p);
            }
            List<int> gone = new List<int>();
            foreach (KeyValuePair<int, Rioter> kv in rioters)
            {
                Ped p = kv.Value.P;
                if (!G.AliveOk(p) || p.Position.DistanceTo(G.Me.Position) > Radius * 2.5f) gone.Add(kv.Key);
            }
            for (int i = 0; i < gone.Count; i++)
            {
                Rioter r = rioters[gone[i]];
                if (G.Ok(r.P)) { try { r.P.BlockPermanentEvents = false; } catch { } }
                G.Disown(r.P);
                rioters.Remove(gone[i]);
            }
            fighting = rioters.Count;
        }

        void Convert(Ped p)
        {
            Rioter r = new Rioter();
            r.P = p;
            r.Original = p.RelationshipGroup;
            rioters[p.GetHashCode()] = r;
            G.Own(p, "riot");
            p.RelationshipGroup = G.Pick(Factions);
            p.BlockPermanentEvents = true;
            p.CowerInsteadOfFleeing = false;
            p.SenseRange = Radius;
            Arm(p);
            p.Task.FightAgainstHatedTargets(Radius);
        }

        void Arm(Ped p)
        {
            if (WeaponMode == 0) { p.Weapons.RemoveAll(); return; }
            if (WeaponMode == 1)
            {
                p.Weapons.RemoveAll();
                Weapon[] melee = { Weapon.Melee_BaseballBat, Weapon.Melee_Knife };
                G.Give(p, G.Pick(melee), 1);
                return;
            }
            Weapon[] guns = { Weapon.Handgun_Glock, Weapon.Handgun_DesertEagle, Weapon.SMG_Uzi, Weapon.SMG_MP5, Weapon.Shotgun_Basic, Weapon.Rifle_AK47, Weapon.Melee_BaseballBat };
            G.Give(p, G.Pick(guns), 400);
        }

        void End()
        {
            foreach (KeyValuePair<int, Rioter> kv in rioters)
            {
                Ped p = kv.Value.P;
                if (G.AliveOk(p))
                {
                    try
                    {
                        p.Task.ClearAll();
                        p.BlockPermanentEvents = false;
                        p.RelationshipGroup = kv.Value.Original;
                        p.Task.WanderAround();
                    }
                    catch { }
                }
                G.Disown(p);
            }
            rioters.Clear();
            fighting = 0;
            for (int i = 0; i < Factions.Length; i++)
                for (int j = 0; j < Factions.Length; j++)
                    World.SetGroupRelationship(Factions[i], Relationship.Neutral, Factions[j]);
            Active = false;
            G.Toast("Warfare over - everyone calms down");
        }

        public override void HudLines(List<string> lines)
        {
            if (!Active) return;
            lines.Add("ALL-OUT WARFARE  " + WeaponNames[WeaponMode] + "  -  " + fighting + " fighting");
        }

        public override void StopAll() { if (Active) End(); }
    }

    // =========================================================================
    //  Drug dealing: buy supply, sell to street customers, hire corner dealers.
    //  Prices depend on the neighbourhood and drift day to day; selling raises
    //  your reputation (better prices) and heat (more undercover cops).
    // =========================================================================
    internal sealed class DrugTrade : Feature
    {
        public static readonly string[] Products = { "Weed", "Pills", "Coke" };

        sealed class Customer { public Ped P; public Blip B; public int Product; public int Price; public int Expire; public int NextTask; }
        sealed class Dealer { public Ped P; public Blip B; public string Name; public Vector3 Spot; public int Product; public int Stock; public int Cash; public int NextSale; public int NextTask; }

        static readonly string[] DealerNames = { "Dukes", "Lil' Pete", "Marco", "Shady", "Rook", "Tommy G", "Sly", "Ace", "Moses", "Kev" };

        public readonly int[] Stash = new int[3];
        public int Product;
        public bool Dealing;
        public int Rep, Earned;
        public float Heat;
        readonly List<Customer> customers = new List<Customer>();
        readonly List<Dealer> dealers = new List<Dealer>();
        readonly double[] variance = { 1.0, 1.0, 1.0 };
        int varianceDay = -1, nextCustomer, nextThink, nextHeatDecay;

        public DrugTrade() : base("Drug dealing") { }

        int BasePrice(int product)
        {
            return product == 0 ? Cfg.PriceWeed : product == 1 ? Cfg.PricePills : Cfg.PriceCoke;
        }

        // Stable per-zone demand multiplier between 0.8 and 1.45.
        static float ZoneFactor(Vector3 pos)
        {
            string z = "";
            try { z = World.GetZoneName(pos) ?? ""; } catch { }
            int h = 7;
            for (int i = 0; i < z.Length; i++) h = h * 31 + z[i];
            return 0.8f + (Math.Abs(h) % 66) / 100f;
        }

        void RollVariance()
        {
            int day = 0;
            try { day = World.CurrentDate.DayOfYear; } catch { }
            if (day == varianceDay) return;
            varianceDay = day;
            for (int i = 0; i < variance.Length; i++) variance[i] = 0.8 + G.Rng.NextDouble() * 0.45;
        }

        public int SellPrice(int product, Vector3 where)
        {
            RollVariance();
            double rep = 1.0 + Math.Min(0.5, Rep * 0.01);
            return Math.Max(5, (int)(BasePrice(product) * ZoneFactor(where) * variance[product] * rep));
        }

        public int BuyPrice(int product) { return Math.Max(2, (int)(BasePrice(product) * 0.45)); }

        public void Buy(int product, int units)
        {
            int cost = BuyPrice(product) * units;
            if (G.P.Money < cost) { G.Toast("Not enough cash - " + units + " " + Products[product] + " costs " + G.Money(cost)); return; }
            G.P.Money = G.P.Money - cost;
            Stash[product] += units;
            G.Toast("Bought " + units + " " + Products[product] + " for " + G.Money(cost) + " (stash " + Stash[product] + ")");
        }

        public int TotalStash() { return Stash[0] + Stash[1] + Stash[2]; }

        public void SetDealing(bool on)
        {
            Dealing = on;
            if (on)
            {
                if (TotalStash() == 0) G.Toast("Street dealing ON - buy some supply first");
                else G.Toast("Street dealing ON - buyers will come to you (green blips)");
                nextCustomer = G.Now + 3000;
            }
            else ClearCustomers();
        }

        public override void Tick()
        {
            if (!G.Alive) return;
            if (G.Now >= nextHeatDecay) { nextHeatDecay = G.Now + 10000; Heat = Math.Max(0f, Heat - 1.5f); }
            UpdateCustomersFast();
            UpdateDealersFast();
            if (G.Now < nextThink) return;
            nextThink = G.Now + 500;
            if (Dealing) SpawnCustomers();
            ThinkCustomers();
            ThinkDealers();
            if (Heat > 60f && G.Chance(0.004) && G.P.WantedLevel == 0)
            {
                G.P.WantedLevel = 1;
                G.Toast("The cops have been watching you deal...");
            }
        }

        // --- street customers ----------------------------------------------
        void SpawnCustomers()
        {
            if (G.Car != null || customers.Count >= 2 || G.Now < nextCustomer || TotalStash() == 0) return;
            nextCustomer = G.Now + G.Rng.Next(6000, 14000) - Math.Min(4000, Rep * 40);
            Ped[] peds = World.GetPeds(G.Me.Position, 30f, 30);
            List<Ped> pool = new List<Ped>();
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (!G.IsFreeAmbient(p) || p.isInVehicle() || p.isInCombat) continue;
                if (p.RelationshipGroup == RelationshipGroup.Cop) continue;
                if (p.Position.DistanceTo(G.Me.Position) < 4f) continue;
                pool.Add(p);
            }
            if (pool.Count == 0) return;
            Ped buyer = pool[G.Rng.Next(pool.Count)];
            int product = Stash[Product] > 0 ? Product : (Stash[0] > 0 ? 0 : (Stash[1] > 0 ? 1 : 2));
            Customer c = new Customer();
            c.P = buyer;
            c.Product = product;
            c.Price = SellPrice(product, G.Me.Position);
            c.Expire = G.Now + 30000;
            G.Own(buyer, "drug");
            buyer.BlockPermanentEvents = true;
            buyer.Task.GoTo(G.Me);
            c.NextTask = G.Now + 3000;
            c.B = G.BlipFor(buyer, BlipColor.Green, "Buyer", 0.5f);
            customers.Add(c);
        }

        void ThinkCustomers()
        {
            for (int i = customers.Count - 1; i >= 0; i--)
            {
                Customer c = customers[i];
                if (!G.AliveOk(c.P) || G.Now > c.Expire || c.P.Position.DistanceTo(G.Me.Position) > 60f)
                {
                    DropCustomer(i, true);
                    continue;
                }
                float d = c.P.Position.DistanceTo(G.Me.Position);
                if (d > 2.5f && G.Now > c.NextTask) { c.P.Task.GoTo(G.Me); c.NextTask = G.Now + 3000; }
            }
        }

        void UpdateCustomersFast()
        {
            for (int i = customers.Count - 1; i >= 0; i--)
            {
                Customer c = customers[i];
                if (!G.AliveOk(c.P)) continue;
                if (c.P.Position.DistanceTo(G.Me.Position) > 2.6f) continue;
                if (Stash[c.Product] <= 0) { G.SetPrompt("Out of " + Products[c.Product] + " - buy more in the menu"); continue; }
                G.SetPrompt(G.InteractHint() + " Sell 1 " + Products[c.Product] + " for " + G.Money(c.Price));
                if (G.TakeInteract()) Sell(i);
                return;
            }
        }

        void Sell(int index)
        {
            Customer c = customers[index];
            Stash[c.Product]--;
            double sting = Cfg.StingChance + Heat * 0.002;
            double roll = G.Rng.NextDouble();
            if (roll < sting)
            {
                G.Toast("It was an undercover cop!", 5000);
                G.P.WantedLevel = Math.Max(G.P.WantedLevel, 2);
                Heat += 15f;
                DropCustomer(index, false);
                return;
            }
            if (roll < sting + Cfg.RobChance)
            {
                G.Toast("The buyer pulls a knife - they're robbing you!", 5000);
                G.Give(c.P, Weapon.Melee_Knife, 1);
                Ped robber = c.P;
                DropCustomer(index, false);
                if (G.AliveOk(robber)) robber.Task.FightAgainst(G.Me);
                return;
            }
            G.P.Money = G.P.Money + c.Price;
            Earned += c.Price;
            Rep++;
            Heat += 2.5f;
            G.Toast("Sold 1 " + Products[c.Product] + " for " + G.Money(c.Price) + "  (rep " + Rep + ")");
            DropCustomer(index, true);
        }

        void DropCustomer(int index, bool wander)
        {
            Customer c = customers[index];
            G.Kill(ref c.B);
            if (G.AliveOk(c.P) && wander) { try { c.P.Task.WanderAround(); } catch { } }
            G.Release(c.P);
            customers.RemoveAt(index);
        }

        void ClearCustomers()
        {
            for (int i = customers.Count - 1; i >= 0; i--) DropCustomer(i, true);
        }

        // --- corner dealers -----------------------------------------------
        public void HireDealer()
        {
            if (!G.Alive || G.Car != null) { G.Toast("Get out of the vehicle to set up a dealer"); return; }
            if (dealers.Count >= 6) { G.Toast("You already run 6 corners"); return; }
            int product = Stash[Product] > 0 ? Product : -1;
            if (product < 0) { G.Toast("You need " + Products[Product] + " in your stash to supply a dealer"); return; }
            Vector3 spot = G.SafeGround(G.Me.Position + G.HeadingDir(G.Me.Heading) * 2f);
            Ped p = G.SpawnPed(Cfg.DealerModels, spot, RelationshipGroup.Dealer);
            if (!G.Ok(p)) { G.Toast("Couldn't find anyone to work the corner"); return; }
            Dealer d = new Dealer();
            d.P = p;
            d.Name = G.Pick(DealerNames);
            d.Spot = spot;
            d.Product = product;
            d.Stock = Math.Min(Cfg.DealerSupply, Stash[product]);
            Stash[product] -= d.Stock;
            d.NextSale = G.Now + G.Rng.Next(20000, 40000);
            G.Own(p, "drug");
            p.BecomeMissionCharacter();
            p.ChangeRelationship(RelationshipGroup.Player, Relationship.Companion);
            p.BlockPermanentEvents = false;
            G.Give(p, Weapon.Handgun_Glock, 60);
            p.Task.GuardCurrentPosition();
            d.B = G.BlipFor(p, BlipColor.Green, "Dealer: " + d.Name, 0.7f);
            dealers.Add(d);
            G.Toast(d.Name + " is working this corner with " + d.Stock + " " + Products[product]);
        }

        void ThinkDealers()
        {
            for (int i = dealers.Count - 1; i >= 0; i--)
            {
                Dealer d = dealers[i];
                if (!G.AliveOk(d.P))
                {
                    G.Toast(d.Name + " was taken out" + (d.Cash > 0 ? " - " + G.Money(d.Cash) + " lost" : ""), 5000);
                    G.Kill(ref d.B);
                    G.Release(d.P);
                    dealers.RemoveAt(i);
                    continue;
                }
                if (d.P.Position.DistanceTo(d.Spot) > 12f && !d.P.isInCombat && G.Now > d.NextTask)
                {
                    d.P.Task.GoTo(d.Spot);
                    d.NextTask = G.Now + 8000;
                }
                if (d.Stock > 0 && G.Now >= d.NextSale)
                {
                    int units = Math.Min(d.Stock, G.Rng.Next(1, 4));
                    d.Stock -= units;
                    d.Cash += (int)(units * SellPrice(d.Product, d.Spot) * 0.8);
                    int wait = G.IsNight() ? G.Rng.Next(18000, 35000) : G.Rng.Next(30000, 60000);
                    d.NextSale = G.Now + wait;
                    if (G.Chance(0.02))
                    {
                        G.Toast(d.Name + " got arrested" + (d.Cash > 0 ? " with " + G.Money(d.Cash) : ""), 5000);
                        G.Kill(ref d.B);
                        G.Release(d.P);
                        dealers.RemoveAt(i);
                        continue;
                    }
                    if (d.Stock == 0) G.Toast(d.Name + " sold out - collect " + G.Money(d.Cash) + " and restock");
                }
            }
        }

        void UpdateDealersFast()
        {
            for (int i = 0; i < dealers.Count; i++)
            {
                Dealer d = dealers[i];
                if (!G.AliveOk(d.P) || d.P.Position.DistanceTo(G.Me.Position) > 3f || G.Car != null) continue;
                if (d.Cash > 0)
                {
                    G.P.Money = G.P.Money + d.Cash;
                    Earned += d.Cash;
                    G.Toast("Collected " + G.Money(d.Cash) + " from " + d.Name);
                    d.Cash = 0;
                }
                int product = d.Product;
                if (Stash[product] > 0)
                {
                    G.SetPrompt(G.InteractHint() + " Restock " + d.Name + " (" + d.Stock + " " + Products[product] + " left)");
                    if (G.TakeInteract())
                    {
                        int add = Math.Min(Cfg.DealerSupply, Stash[product]);
                        Stash[product] -= add;
                        d.Stock += add;
                        G.Toast(d.Name + " restocked with " + add + " " + Products[product]);
                    }
                }
                else G.SetPrompt(d.Name + ": " + d.Stock + " " + Products[product] + " left");
                return;
            }
        }

        public void DismissDealers()
        {
            int cash = 0;
            for (int i = 0; i < dealers.Count; i++)
            {
                Dealer d = dealers[i];
                cash += d.Cash;
                Stash[d.Product] += d.Stock;
                G.Kill(ref d.B);
                if (G.AliveOk(d.P)) { try { d.P.Task.WanderAround(); } catch { } }
                G.Release(d.P);
            }
            dealers.Clear();
            if (cash > 0) { G.P.Money = G.P.Money + cash; Earned += cash; }
            G.Toast("Dealers sent home" + (cash > 0 ? ", collected " + G.Money(cash) : "") + ", unsold stock returned");
        }

        public string StashText() { return "W " + Stash[0] + " / P " + Stash[1] + " / C " + Stash[2]; }
        public int DealerCount { get { return dealers.Count; } }

        public override void HudLines(List<string> lines)
        {
            if (!Dealing && dealers.Count == 0) return;
            lines.Add("DEALING  stash " + StashText() + "  |  rep " + Rep + "  |  heat " + (int)Heat + "  |  corners " + dealers.Count + "  |  earned " + G.Money(Earned));
        }

        public override void StopAll()
        {
            if (Dealing) SetDealing(false);
            if (dealers.Count > 0) DismissDealers();
        }
    }

    // =========================================================================
    //  Pimping: recruit working girls, put them on corners, collect earnings.
    //  Business is better at night; workers can get hassled, so protect them.
    // =========================================================================
    internal sealed class PimpBusiness : Feature
    {
        sealed class Worker
        {
            public Ped P;
            public Blip B;
            public string Name;
            public Vector3 Spot;
            public bool OnCorner;
            public int Pending, Clients, NextClient, NextTask;
        }

        static readonly string[] Names = { "Candy", "Destiny", "Roxy", "Jade", "Mercedes", "Star", "Vixen", "Bambi", "Crystal", "Diamond", "Honey", "Lola" };

        readonly List<Worker> workers = new List<Worker>();
        public int Total;
        int nextThink;

        public PimpBusiness() : base("Pimping") { }

        public int Count { get { return workers.Count; } }

        public int PendingTotal()
        {
            int s = 0;
            for (int i = 0; i < workers.Count; i++) s += workers[i].Pending;
            return s;
        }

        bool IsWorkerModel(Ped p)
        {
            try
            {
                if (p.RelationshipGroup == RelationshipGroup.Prostitute) return true;
                Model m = p.Model;
                string[] models = Cfg.WorkerModels;
                for (int i = 0; i < models.Length; i++) if (m.Hash == new Model(models[i]).Hash) return true;
            }
            catch { }
            return false;
        }

        public void RecruitNearby()
        {
            if (!G.Alive) return;
            Ped[] peds = World.GetPeds(G.Me.Position, 12f, 24);
            int n = 0;
            for (int i = 0; i < peds.Length; i++)
            {
                if (workers.Count >= Cfg.WorkerMax) break;
                Ped p = peds[i];
                if (!G.IsFreeAmbient(p) || p.isInVehicle() || !IsWorkerModel(p)) continue;
                p.Task.ClearAll();
                Enlist(p, true);
                n++;
            }
            G.Toast(n == 0 ? "No working girls nearby - try the streets at night, or hire one" : n + " recruited - they'll work right here");
        }

        public void Hire()
        {
            if (!G.Alive) return;
            if (workers.Count >= Cfg.WorkerMax) { G.Toast("You already have " + Cfg.WorkerMax + " workers"); return; }
            if (G.P.Money < Cfg.WorkerHireCost) { G.Toast("Hiring costs " + G.Money(Cfg.WorkerHireCost)); return; }
            Vector3 pos = G.SafeGround(G.Me.Position + G.HeadingDir(G.Me.Heading) * 2.5f);
            Ped p = G.SpawnPed(Cfg.WorkerModels, pos, RelationshipGroup.Prostitute);
            if (!G.Ok(p))
            {
                try { p = World.CreatePed(pos, Gender.Female); } catch { p = null; }
            }
            if (!G.Ok(p)) { G.Toast("Nobody available right now"); return; }
            G.P.Money = G.P.Money - Cfg.WorkerHireCost;
            Enlist(p, true);
            G.Toast("Hired a new worker for " + G.Money(Cfg.WorkerHireCost));
        }

        void Enlist(Ped p, bool corner)
        {
            Worker w = new Worker();
            w.P = p;
            w.Name = Names[(workers.Count + G.Rng.Next(Names.Length)) % Names.Length];
            w.Spot = p.Position;
            w.OnCorner = corner;
            w.NextClient = G.Now + G.Rng.Next(10000, 25000);
            G.Own(p, "pimp");
            p.BecomeMissionCharacter();
            p.ChangeRelationship(RelationshipGroup.Player, Relationship.Companion);
            p.CantBeDamagedByRelationshipGroup(RelationshipGroup.Player, true);
            w.B = G.BlipFor(p, BlipColor.Purple, w.Name, 0.6f);
            if (corner) p.Task.StandStill(60000);
            workers.Add(w);
        }

        public void AllToCorner()
        {
            if (!G.Alive) return;
            Vector3 f = G.HeadingDir(G.Me.Heading);
            Vector3 r = G.RightOf(f);
            for (int i = 0; i < workers.Count; i++)
            {
                Worker w = workers[i];
                w.Spot = G.SafeGround(G.Me.Position + r * ((i % 4) * 3f - 4.5f) + f * (2f + (i / 4) * 3f));
                w.OnCorner = true;
                w.NextTask = 0;
            }
            G.Toast(workers.Count == 0 ? "You have no workers yet" : "Workers sent to this corner (" + World.GetZoneName(G.Me.Position) + ")");
        }

        public void AllFollow()
        {
            for (int i = 0; i < workers.Count; i++) { workers[i].OnCorner = false; workers[i].NextTask = 0; }
            G.Toast(workers.Count == 0 ? "You have no workers yet" : "Workers are following you");
        }

        public void CollectRemote()
        {
            int sum = PendingTotal();
            if (sum == 0) { G.Toast("Nothing to collect yet"); return; }
            int fee = sum / 5;
            for (int i = 0; i < workers.Count; i++) workers[i].Pending = 0;
            G.P.Money = G.P.Money + (sum - fee);
            Total += sum - fee;
            G.Toast("Collected " + G.Money(sum - fee) + " by courier (" + G.Money(fee) + " fee)");
        }

        public void Dismiss()
        {
            int sum = PendingTotal();
            for (int i = 0; i < workers.Count; i++)
            {
                Worker w = workers[i];
                G.Kill(ref w.B);
                if (G.AliveOk(w.P)) { try { w.P.Task.WanderAround(); } catch { } }
                G.Release(w.P);
            }
            workers.Clear();
            if (sum > 0) { G.P.Money = G.P.Money + sum; Total += sum; }
            G.Toast("Workers let go" + (sum > 0 ? " - final take " + G.Money(sum) : ""));
        }

        public override void Tick()
        {
            if (workers.Count == 0 || !G.Alive) return;
            CollectNearby();
            if (G.Now < nextThink) return;
            nextThink = G.Now + 500;
            for (int i = workers.Count - 1; i >= 0; i--)
            {
                Worker w = workers[i];
                if (!G.AliveOk(w.P))
                {
                    G.Toast(w.Name + " is gone" + (w.Pending > 0 ? " - " + G.Money(w.Pending) + " lost" : ""), 5000);
                    G.Kill(ref w.B);
                    G.Release(w.P);
                    workers.RemoveAt(i);
                    continue;
                }
                if (w.OnCorner) Work(w); else Follow(w);
            }
        }

        void Work(Worker w)
        {
            Ped p = w.P;
            if (p.isInVehicle()) { if (G.Now > w.NextTask) { p.Task.LeaveVehicle(); w.NextTask = G.Now + 3000; } return; }
            if (p.Position.DistanceTo(w.Spot) > 5f)
            {
                if (G.Now > w.NextTask) { p.Task.GoTo(w.Spot); w.NextTask = G.Now + 6000; }
                return;
            }
            if (G.Now > w.NextTask) { p.Task.StandStill(60000); w.NextTask = G.Now + 55000; }
            if (G.Now < w.NextClient) return;
            int interval = Cfg.WorkerInterval * 1000;
            w.NextClient = G.Now + G.Rng.Next(interval * 6 / 10, interval * 14 / 10);
            double chance = G.IsNight() ? 0.75 : 0.35;
            if (!G.Chance(chance)) return;
            float zone = 0.8f + (float)G.Rng.NextDouble() * 0.6f;
            int earn = (int)(G.Rng.Next(Cfg.WorkerEarnMin, Cfg.WorkerEarnMax + 1) * zone);
            w.Pending += earn;
            w.Clients++;
            G.Toast(w.Name + " made " + G.Money(earn) + " (holding " + G.Money(w.Pending) + ")");
            if (G.Chance(0.05)) Hassle(w);
        }

        void Hassle(Worker w)
        {
            Ped[] peds = World.GetPeds(w.P.Position, 30f, 16);
            for (int i = 0; i < peds.Length; i++)
            {
                Ped p = peds[i];
                if (!G.IsFreeAmbient(p) || p.isInVehicle() || p.Gender != Gender.Male) continue;
                p.Task.FightAgainst(w.P);
                G.Toast("Someone is hassling " + w.Name + " - go protect her!", 6000);
                return;
            }
        }

        void Follow(Worker w)
        {
            Ped p = w.P;
            Vehicle pc = G.Car;
            if (pc != null)
            {
                if (p.isInVehicle(pc)) return;
                VehicleSeat seat = pc.GetFreePassengerSeat();
                if (seat != VehicleSeat.None && G.Now > w.NextTask && p.Position.DistanceTo(pc.Position) < 25f)
                {
                    p.Task.EnterVehicle(pc, seat);
                    w.NextTask = G.Now + 5000;
                }
                return;
            }
            if (p.isInVehicle()) { if (G.Now > w.NextTask) { p.Task.LeaveVehicle(); w.NextTask = G.Now + 3000; } return; }
            float d = p.Position.DistanceTo(G.Me.Position);
            if (d > 80f && !p.isOnScreen) { p.Position = G.SafeGround(G.Me.Position + G.Rand2D(4f)); return; }
            if (d > 4f && G.Now > w.NextTask) { p.Task.GoTo(G.Me, 1.5f, -1.5f); w.NextTask = G.Now + 2500; }
        }

        void CollectNearby()
        {
            if (G.Car != null) return;
            for (int i = 0; i < workers.Count; i++)
            {
                Worker w = workers[i];
                if (w.Pending <= 0 || !G.AliveOk(w.P) || w.P.Position.DistanceTo(G.Me.Position) > 3.5f) continue;
                G.P.Money = G.P.Money + w.Pending;
                Total += w.Pending;
                G.Toast("Collected " + G.Money(w.Pending) + " from " + w.Name);
                w.Pending = 0;
            }
        }

        public override void HudLines(List<string> lines)
        {
            if (workers.Count == 0) return;
            lines.Add("WORKERS  " + workers.Count + "  |  uncollected " + G.Money(PendingTotal()) + "  |  total earned " + G.Money(Total) + (G.IsNight() ? "  |  night: busy" : ""));
        }

        public override void StopAll() { if (workers.Count > 0) Dismiss(); }
    }

    // =========================================================================
    //  Weapon memory editing
    //
    //  GTA IV keeps its weapon table (clip size, time between shots, reload
    //  times, damage, range...) in RAM after reading common\data\weaponinfo.xml.
    //  Its address and layout differ between game versions (1.0.4 - 1.0.8,
    //  EFLC 1.1.x, Complete Edition), so nothing here is hard-coded. Instead:
    //
    //    1. read weaponinfo.xml to learn every weapon's real values;
    //    2. scan the game's writable memory (on a background thread) for
    //       those values;
    //    3. keep the field layout that lines up for most weapons, and confirm
    //       each weapon's entry by re-reading every field.
    //
    //  Writes only ever go to addresses that passed step 3. Everything is
    //  restored when a mod is switched off; the game reloads the originals on
    //  restart anyway.
    // =========================================================================
    // Where Mem reads and writes. In game this is Win32Memory (the game's own
    // process); tools/scan-test swaps in a synthetic memory image to test the scanner.
    internal abstract class MemoryBackend
    {
        public abstract int Read(long address, byte[] buffer, int count);
        public abstract bool Write(long address, byte[] data);
        public abstract List<Mem.Region> WritableRegions();
    }

    internal sealed class Win32Memory : MemoryBackend
    {
        [StructLayout(LayoutKind.Sequential)]
        struct MBI
        {
            public IntPtr BaseAddress;
            public IntPtr AllocationBase;
            public uint AllocationProtect;
            public IntPtr RegionSize;
            public uint State;
            public uint Protect;
            public uint Type;
        }

        [DllImport("kernel32.dll")]
        static extern IntPtr GetCurrentProcess();
        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool ReadProcessMemory(IntPtr process, IntPtr address, byte[] buffer, IntPtr size, out IntPtr read);
        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool WriteProcessMemory(IntPtr process, IntPtr address, byte[] buffer, IntPtr size, out IntPtr written);
        [DllImport("kernel32.dll", SetLastError = true)]
        static extern IntPtr VirtualQuery(IntPtr address, out MBI info, IntPtr length);
        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool VirtualProtect(IntPtr address, IntPtr size, uint newProtect, out uint oldProtect);

        const uint MEM_COMMIT = 0x1000, MEM_PRIVATE = 0x20000, MEM_IMAGE = 0x1000000;
        const uint PAGE_GUARD = 0x100, WRITABLE = 0x04 | 0x08 | 0x40 | 0x80;

        IntPtr self = IntPtr.Zero;
        IntPtr Self { get { if (self == IntPtr.Zero) self = GetCurrentProcess(); return self; } }

        // ReadProcessMemory on our own process fails cleanly instead of crashing
        // when a page is gone, which raw pointer reads would not.
        public override int Read(long address, byte[] buffer, int count)
        {
            IntPtr got;
            if (!ReadProcessMemory(Self, Mem.Ptr(address), buffer, new IntPtr(count), out got)) return 0;
            return (int)Mem.Addr(got);
        }

        public override bool Write(long address, byte[] data)
        {
            IntPtr written;
            IntPtr len = new IntPtr(data.Length);
            if (WriteProcessMemory(Self, Mem.Ptr(address), data, len, out written)) return true;
            uint old;
            if (!VirtualProtect(Mem.Ptr(address), len, 0x40, out old)) return false;
            bool ok = WriteProcessMemory(Self, Mem.Ptr(address), data, len, out written);
            uint ignored;
            VirtualProtect(Mem.Ptr(address), len, old, out ignored);
            return ok;
        }

        // Committed, writable, non-guard regions of the game's own memory.
        public override List<Mem.Region> WritableRegions()
        {
            List<Mem.Region> list = new List<Mem.Region>();
            long addr = 0x10000;
            long max = IntPtr.Size == 4 ? 0xFFFF0000L : 0x7FFFFFFF0000L;
            IntPtr size = new IntPtr(Marshal.SizeOf(typeof(MBI)));
            while (addr < max)
            {
                MBI m;
                if (VirtualQuery(Mem.Ptr(addr), out m, size) == IntPtr.Zero) break;
                long b = Mem.Addr(m.BaseAddress);
                long len = Mem.Addr(m.RegionSize);
                if (len <= 0) break;
                if (m.State == MEM_COMMIT && (m.Protect & WRITABLE) != 0 && (m.Protect & PAGE_GUARD) == 0
                    && (m.Type == MEM_PRIVATE || m.Type == MEM_IMAGE))
                {
                    Mem.Region r = new Mem.Region();
                    r.Base = b;
                    r.Size = len;
                    r.Image = m.Type == MEM_IMAGE;
                    list.Add(r);
                }
                addr = b + len;
            }
            return list;
        }
    }

    internal static class Mem
    {
        public struct Region { public long Base; public long Size; public bool Image; }

        public static MemoryBackend Backend = new Win32Memory();

        public static IntPtr Ptr(long a) { return IntPtr.Size == 4 ? new IntPtr(unchecked((int)(uint)a)) : new IntPtr(a); }
        public static long Addr(IntPtr p) { return IntPtr.Size == 4 ? (long)(uint)p.ToInt32() : p.ToInt64(); }

        public static int Read(long address, byte[] buffer, int count) { return Backend.Read(address, buffer, count); }

        public static bool ReadU32(long address, out uint value)
        {
            byte[] b = new byte[4];
            if (Read(address, b, 4) == 4) { value = BitConverter.ToUInt32(b, 0); return true; }
            value = 0;
            return false;
        }

        public static bool WriteU32(long address, uint value) { return Backend.Write(address, BitConverter.GetBytes(value)); }

        public static List<Region> WritableRegions() { return Backend.WritableRegions(); }

        public static uint FloatBits(float f) { return BitConverter.ToUInt32(BitConverter.GetBytes(f), 0); }
        public static float BitsFloat(uint u) { return BitConverter.ToSingle(BitConverter.GetBytes(u), 0); }
    }

    internal sealed class WInfo
    {
        public string Name;
        public int TypeId = -1;
        public readonly List<string> Keys = new List<string>();
        public readonly Dictionary<string, double> Values = new Dictionary<string, double>();

        public string Pretty
        {
            get
            {
                string n = Name;
                if (n.StartsWith("WEAPONTYPE_", StringComparison.OrdinalIgnoreCase)) n = n.Substring(11);
                n = n.Replace('_', ' ');
                return n.Length > 1 ? n.Substring(0, 1).ToUpperInvariant() + n.Substring(1).ToLowerInvariant() : n;
            }
        }
    }

    internal sealed class MemField
    {
        public string Key;
        public int Rel;          // byte offset from the weapon's reference field
        public int Enc;          // 0 int32, 1 float, 2 float seconds (xml value / 1000)
        public int Votes;
    }

    internal sealed class MemWeapon
    {
        public WInfo Info;
        public long Base;
        public int Matched;
    }

    internal static class WeaponXml
    {
        public static string Find(string configured)
        {
            List<string> candidates = new List<string>();
            if (!string.IsNullOrEmpty(configured) && configured.ToLowerInvariant() != "auto") candidates.Add(configured);
            string root = "";
            try { root = Game.InstallFolder; } catch { }
            GameEpisode ep = GameEpisode.GTAIV;
            try { ep = Game.CurrentEpisode; } catch { }
            if (ep == GameEpisode.TLAD) candidates.Add(Path.Combine(root, "TLAD\\common\\data\\weaponinfo.xml"));
            if (ep == GameEpisode.TBOGT) candidates.Add(Path.Combine(root, "TBoGT\\common\\data\\weaponinfo.xml"));
            candidates.Add(Path.Combine(root, "common\\data\\weaponinfo.xml"));
            candidates.Add(Path.Combine(root, "TBoGT\\common\\data\\weaponinfo.xml"));
            candidates.Add(Path.Combine(root, "TLAD\\common\\data\\weaponinfo.xml"));
            for (int i = 0; i < candidates.Count; i++)
            {
                try { if (File.Exists(candidates[i])) return candidates[i]; } catch { }
            }
            return null;
        }

        public static List<WInfo> Parse(string path)
        {
            XmlDocument doc = new XmlDocument();
            doc.Load(path);
            List<WInfo> list = new List<WInfo>();
            XmlNodeList all = doc.GetElementsByTagName("*");
            for (int i = 0; i < all.Count; i++)
            {
                XmlElement e = all[i] as XmlElement;
                if (e == null || e.LocalName.ToLowerInvariant() != "weapon") continue;
                WInfo w = new WInfo();
                w.Name = Attr(e, "type") ?? Attr(e, "name") ?? Attr(e, "id") ?? ("weapon" + list.Count);
                Flatten(e, "", w);
                w.TypeId = TypeOf(w.Name);
                if (w.Keys.Count >= 3) list.Add(w);
            }
            return list;
        }

        static string Attr(XmlElement e, string name)
        {
            foreach (XmlAttribute a in e.Attributes)
                if (a.Name.ToLowerInvariant() == name) return a.Value;
            return null;
        }

        static bool Num(string s, out double d)
        {
            s = s.Trim();
            if (s.EndsWith("f") || s.EndsWith("F")) s = s.Substring(0, s.Length - 1);
            return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out d);
        }

        static void Add(WInfo w, string key, double v)
        {
            string k = key;
            int n = 2;
            while (w.Values.ContainsKey(k)) k = key + "#" + (n++);
            w.Keys.Add(k);
            w.Values[k] = v;
        }

        static void Flatten(XmlElement e, string prefix, WInfo w)
        {
            double d;
            foreach (XmlAttribute a in e.Attributes)
                if (Num(a.Value, out d)) Add(w, (prefix + a.Name).ToLowerInvariant(), d);
            bool hasChildElements = false;
            foreach (XmlNode c in e.ChildNodes)
            {
                XmlElement ce = c as XmlElement;
                if (ce == null) continue;
                hasChildElements = true;
                Flatten(ce, prefix + ce.Name + ".", w);
            }
            if (!hasChildElements && prefix.Length > 0 && Num(e.InnerText, out d))
                Add(w, prefix.TrimEnd('.').ToLowerInvariant(), d);
        }

        public static int TypeOf(string name)
        {
            string u = name.ToUpperInvariant();
            if (u.Contains("RLAUNCHER") || u.Contains("ROCKETLAUNCHER") || u.Contains("RPG")) return 18;
            if (u.Contains("GRENADELAUNCHER") || u.Contains("GLAUNCHER")) return 21;
            if (u.Contains("M40A1")) return 17;
            if (u.Contains("SNIPER")) return 16;
            if (u.Contains("AK47")) return 14;
            if (u.Contains("M4")) return 15;
            if (u.Contains("MP5")) return 13;
            if (u.Contains("UZI")) return 12;
            if (u.Contains("BARETTA") || u.Contains("BERETTA")) return 11;
            if (u.Contains("SHOTGUN")) return 10;
            if (u.Contains("DEAGLE") || u.Contains("DESERT")) return 9;
            if (u.Contains("PISTOL") || u.Contains("GLOCK")) return 7;
            if (u.Contains("MOLOTOV")) return 5;
            if (u.Contains("GRENADE")) return 4;
            if (u.Contains("KNIFE")) return 3;
            if (u.Contains("POOLCUE")) return 2;
            if (u.Contains("BASEBALLBAT") || u.EndsWith("_BAT")) return 1;
            if (u.Contains("UNARMED")) return 0;
            return -1;
        }

        // Possible in-memory encodings of an xml value. Trivial values are left
        // out of the scan (they are everywhere) but kept for verification.
        public static void Encode(string key, double v, bool forScan, List<int> encs, List<uint> bits)
        {
            encs.Clear();
            bits.Clear();
            bool integral = Math.Abs(v - Math.Round(v)) < 1e-6 && Math.Abs(v) < 1e8;
            if (integral)
            {
                int iv = (int)Math.Round(v);
                if (!forScan || Math.Abs(iv) > 2) { encs.Add(0); bits.Add(unchecked((uint)iv)); }
            }
            float f = (float)v;
            if (!forScan || (f != 0f && f != 1f && f != -1f && f != 0.5f && f != 2f))
            {
                encs.Add(1);
                bits.Add(Mem.FloatBits(f));
            }
            if (key.Contains("time") && Math.Abs(v) >= 10)
            {
                encs.Add(2);
                bits.Add(Mem.FloatBits((float)(v / 1000.0)));
            }
        }

        public static uint EncodeOne(double v, int enc)
        {
            if (enc == 0) return unchecked((uint)(int)Math.Round(v));
            if (enc == 2) return Mem.FloatBits((float)(v / 1000.0));
            return Mem.FloatBits((float)v);
        }

        public static double DecodeOne(uint bits, int enc)
        {
            if (enc == 0) return unchecked((int)bits);
            float f = Mem.BitsFloat(bits);
            return enc == 2 ? Math.Round(f * 1000.0, 2) : f;
        }
    }

    // Background scan: no game natives in here.
    internal sealed class WeaponScan
    {
        const int Cap = 2500;          // addresses kept per pattern
        const int Window = 0x300;      // bytes searched either side of an anchor hit
        // Lookup keys are stored masked so the scan can't find its own table in RAM.
        const uint KeyMask = 0x9E3779B9;
        public List<WInfo> Defs;
        public long LimitBytes;
        public volatile int Progress;
        public List<MemField> Layout;
        public List<MemWeapon> Found;
        public string Error;
        public long BytesScanned;

        sealed class Ref { public int W; public string Key; public int Enc; public int Count; public List<long> Hits = new List<long>(); }
        sealed class Match { public string Key; public int Rel; public int Enc; }
        sealed class Candidate { public int W; public long Anchor; public List<Match> Matches = new List<Match>(); public int Score; }

        public void Run()
        {
            try { RunInner(); }
            catch (Exception ex) { Error = ex.GetType().Name + ": " + ex.Message; }
            Progress = 100;
        }

        void RunInner()
        {
            // 1. pattern table
            List<Ref> refs = new List<Ref>();
            Dictionary<uint, List<Ref>> byBits = new Dictionary<uint, List<Ref>>();
            bool[] lo = new bool[65536], hi = new bool[65536];
            List<int> encs = new List<int>();
            List<uint> bits = new List<uint>();
            for (int w = 0; w < Defs.Count; w++)
            {
                WInfo info = Defs[w];
                for (int k = 0; k < info.Keys.Count; k++)
                {
                    string key = info.Keys[k];
                    WeaponXml.Encode(key, info.Values[key], true, encs, bits);
                    for (int e = 0; e < encs.Count; e++)
                    {
                        Ref r = new Ref();
                        r.W = w;
                        r.Key = key;
                        r.Enc = encs[e];
                        refs.Add(r);
                        List<Ref> l;
                        uint masked = bits[e] ^ KeyMask;
                        if (!byBits.TryGetValue(masked, out l)) { l = new List<Ref>(); byBits[masked] = l; }
                        l.Add(r);
                        lo[bits[e] & 0xFFFF] = true;
                        hi[bits[e] >> 16] = true;
                    }
                }
            }
            encs.Clear();
            bits.Clear();      // zeroes the list's buffer: no raw patterns left lying around
            if (refs.Count == 0) { Error = "weaponinfo.xml had no numeric weapon values"; return; }

            // 2. one pass over writable memory
            List<Mem.Region> regions = Mem.WritableRegions();
            long total = 0;
            for (int i = 0; i < regions.Count; i++) total += regions[i].Size;
            if (total > LimitBytes) total = LimitBytes;
            byte[] chunk = new byte[1 << 20];
            uint[] words = new uint[chunk.Length / 4];
            // Our own copy buffers hold game data too; ignore hits inside them.
            GCHandle hc = GCHandle.Alloc(chunk, GCHandleType.Pinned);
            GCHandle hw = GCHandle.Alloc(words, GCHandleType.Pinned);
            long c0 = Mem.Addr(hc.AddrOfPinnedObject()), c1 = c0 + chunk.Length;
            long w0 = Mem.Addr(hw.AddrOfPinnedObject()), w1 = w0 + words.Length * 4L;
            long done = 0;
            try
            {
                for (int ri = 0; ri < regions.Count && done < LimitBytes; ri++)
                {
                    Mem.Region reg = regions[ri];
                    for (long off = 0; off < reg.Size && done < LimitBytes; off += chunk.Length)
                    {
                        int want = (int)Math.Min(chunk.Length, reg.Size - off);
                        long chunkBase = reg.Base + off;
                        int got = Mem.Read(chunkBase, chunk, want);
                        done += want;
                        if (got < 4) continue;
                        int n = got / 4;
                        Buffer.BlockCopy(chunk, 0, words, 0, n * 4);
                        for (int i = 0; i < n; i++)
                        {
                            uint v = words[i];
                            if (v == 0 || !lo[v & 0xFFFF] || !hi[v >> 16]) continue;
                            List<Ref> l;
                            if (!byBits.TryGetValue(v ^ KeyMask, out l)) continue;
                            long a = chunkBase + i * 4L;
                            if ((a >= c0 && a < c1) || (a >= w0 && a < w1)) continue;
                            for (int j = 0; j < l.Count; j++)
                            {
                                Ref r = l[j];
                                r.Count++;
                                if (r.Hits.Count < Cap) r.Hits.Add(a);
                            }
                        }
                        Progress = (int)Math.Min(80, done * 80 / Math.Max(1, total));
                    }
                }
            }
            finally
            {
                hc.Free();
                hw.Free();
            }
            BytesScanned = done;

            // 3. candidates around the rarest values of each weapon
            List<Candidate> cands = new List<Candidate>();
            byte[] win = new byte[Window * 2 + 4];
            for (int w = 0; w < Defs.Count; w++)
            {
                List<Ref> mine = new List<Ref>();
                for (int i = 0; i < refs.Count; i++) if (refs[i].W == w && refs[i].Count > 0) mine.Add(refs[i]);
                mine.Sort(delegate(Ref x, Ref y) { return x.Count.CompareTo(y.Count); });
                List<Candidate> local = new List<Candidate>();
                Dictionary<uint, List<Match>> table = ValueTable(w, encs, bits);
                for (int ai = 0; ai < mine.Count && ai < 3; ai++)
                {
                    Ref anchor = mine[ai];
                    for (int h = 0; h < anchor.Hits.Count; h++)
                    {
                        Candidate c = Inspect(w, anchor.Hits[h], win, table);
                        if (c != null && c.Score >= 3) local.Add(c);
                    }
                }
                local.Sort(delegate(Candidate x, Candidate y) { return y.Score.CompareTo(x.Score); });
                for (int i = 0; i < local.Count && i < 8; i++) cands.Add(local[i]);
                Progress = 80 + 10 * (w + 1) / Defs.Count;
            }
            if (cands.Count == 0) { Error = "no weapon data found in memory (are you in game, not the main menu?)"; return; }

            // 4. consensus layout relative to the best reference field
            Dictionary<string, Dictionary<int, bool>> keyWeapons = new Dictionary<string, Dictionary<int, bool>>();
            for (int i = 0; i < cands.Count; i++)
                for (int j = 0; j < cands[i].Matches.Count; j++)
                {
                    string k = cands[i].Matches[j].Key;
                    Dictionary<int, bool> set;
                    if (!keyWeapons.TryGetValue(k, out set)) { set = new Dictionary<int, bool>(); keyWeapons[k] = set; }
                    set[cands[i].W] = true;
                }
            List<string> refKeys = new List<string>(keyWeapons.Keys);
            refKeys.Sort(delegate(string x, string y) { return keyWeapons[y].Count.CompareTo(keyWeapons[x].Count); });

            List<MemField> bestLayout = null;
            int bestScore = 0;
            string bestRef = null;
            for (int ri = 0; ri < refKeys.Count && ri < 6; ri++)
            {
                int support;
                List<MemField> layout = Consensus(cands, refKeys[ri], out support);
                int score = 0;
                for (int i = 0; i < layout.Count; i++) score += layout[i].Votes;
                if (layout.Count >= 3 && score > bestScore) { bestScore = score; bestLayout = layout; bestRef = refKeys[ri]; }
            }
            if (bestLayout == null) { Error = "weapon values found, but no consistent layout"; return; }
            OrderTwins(bestLayout);

            // 5. place and verify every weapon
            MemWeapon[] placed = new MemWeapon[Defs.Count];
            for (int w = 0; w < Defs.Count; w++) placed[w] = Place(w, bestLayout, cands, refs);
            PlaceByStride(placed, bestLayout);
            DropInconsistentFields(placed, bestLayout);
            List<MemWeapon> found = new List<MemWeapon>();
            for (int w = 0; w < placed.Length; w++) if (placed[w] != null) found.Add(placed[w]);
            Progress = 99;
            if (found.Count == 0) { Error = "layout found but no weapon verified"; return; }
            Layout = bestLayout;
            Found = found;
        }

        // Every non-zero encoding of a weapon's values -> (key, encoding).
        Dictionary<uint, List<Match>> ValueTable(int w, List<int> encs, List<uint> bits)
        {
            WInfo info = Defs[w];
            Dictionary<uint, List<Match>> table = new Dictionary<uint, List<Match>>();
            for (int k = 0; k < info.Keys.Count; k++)
            {
                string key = info.Keys[k];
                double val = info.Values[key];
                if (val == 0.0) continue;
                WeaponXml.Encode(key, val, false, encs, bits);
                for (int e = 0; e < encs.Count; e++)
                {
                    List<Match> l;
                    if (!table.TryGetValue(bits[e], out l)) { l = new List<Match>(); table[bits[e]] = l; }
                    Match m = new Match();
                    m.Key = key;
                    m.Enc = encs[e];
                    l.Add(m);
                }
            }
            return table;
        }

        Candidate Inspect(int w, long anchor, byte[] win, Dictionary<uint, List<Match>> table)
        {
            long start = anchor - Window;
            int got = Mem.Read(start, win, win.Length);
            if (got < win.Length) return null;
            WInfo info = Defs[w];
            Candidate c = new Candidate();
            c.W = w;
            c.Anchor = anchor;
            Dictionary<string, bool> distinct = new Dictionary<string, bool>();
            for (int o = 0; o + 4 <= win.Length; o += 4)
            {
                List<Match> l;
                if (!table.TryGetValue(BitConverter.ToUInt32(win, o), out l)) continue;
                int rel = (int)(start + o - anchor);
                for (int i = 0; i < l.Count; i++)
                {
                    Match m = new Match();
                    m.Key = l[i].Key;
                    m.Enc = l[i].Enc;
                    m.Rel = rel;
                    c.Matches.Add(m);
                    if (Math.Abs(info.Values[m.Key]) > 2.0) distinct[m.Key] = true;
                }
            }
            c.Score = distinct.Count;
            return c;
        }

        List<MemField> Consensus(List<Candidate> cands, string refKey, out int support)
        {
            // votes[key|enc|rel] -> set of weapons whose value for that key is distinctive.
            // A value like 1.0 that every weapon shares lines up with unrelated
            // memory far too easily to define the layout.
            Dictionary<string, Dictionary<int, bool>> votes = new Dictionary<string, Dictionary<int, bool>>();
            Dictionary<int, bool> weaponsWithRef = new Dictionary<int, bool>();
            for (int i = 0; i < cands.Count; i++)
            {
                Candidate c = cands[i];
                for (int r = 0; r < c.Matches.Count; r++)
                {
                    Match rm = c.Matches[r];
                    if (rm.Key != refKey) continue;
                    weaponsWithRef[c.W] = true;
                    for (int j = 0; j < c.Matches.Count; j++)
                    {
                        Match m = c.Matches[j];
                        if (m.Key != refKey && !Distinctive(Defs[c.W].Values[m.Key])) continue;
                        string id = m.Key + "|" + m.Enc + "|" + (m.Rel - rm.Rel);
                        Dictionary<int, bool> set;
                        if (!votes.TryGetValue(id, out set)) { set = new Dictionary<int, bool>(); votes[id] = set; }
                        set[c.W] = true;
                    }
                }
            }
            support = weaponsWithRef.Count;
            int need = Math.Max(3, (int)Math.Ceiling(support * 0.4));
            List<MemField> list = new List<MemField>();
            foreach (KeyValuePair<string, Dictionary<int, bool>> kv in votes)
            {
                int n = kv.Value.Count;
                if (n < need) continue;
                string[] p = kv.Key.Split('|');
                MemField f = new MemField();
                f.Key = p[0];
                f.Enc = int.Parse(p[1], CultureInfo.InvariantCulture);
                f.Rel = int.Parse(p[2], CultureInfo.InvariantCulture);
                f.Votes = n;
                list.Add(f);
            }
            // One address per field and one field per address, best supported first.
            // Fields whose values always coincide (reload vs crouch reload) end up in
            // separate slots instead of one of them being dropped.
            list.Sort(delegate(MemField x, MemField y)
            {
                int c = y.Votes.CompareTo(x.Votes);
                return c != 0 ? c : Math.Abs(x.Rel).CompareTo(Math.Abs(y.Rel));
            });
            List<MemField> res = new List<MemField>();
            Dictionary<int, bool> used = new Dictionary<int, bool>();
            Dictionary<string, bool> assigned = new Dictionary<string, bool>();
            for (int i = 0; i < list.Count; i++)
            {
                if (used.ContainsKey(list[i].Rel) || assigned.ContainsKey(list[i].Key)) continue;
                used[list[i].Rel] = true;
                assigned[list[i].Key] = true;
                res.Add(list[i]);
            }
            res.Sort(delegate(MemField x, MemField y) { return x.Rel.CompareTo(y.Rel); });
            return res;
        }

        // A real field holds the xml value for (nearly) every weapon we placed.
        static void DropInconsistentFields(MemWeapon[] placed, List<MemField> layout)
        {
            for (int i = layout.Count - 1; i >= 0; i--)
            {
                MemField f = layout[i];
                int present = 0, ok = 0;
                for (int w = 0; w < placed.Length; w++)
                {
                    if (placed[w] == null) continue;
                    double expect;
                    if (!placed[w].Info.Values.TryGetValue(f.Key, out expect)) continue;
                    present++;
                    uint got;
                    if (Mem.ReadU32(placed[w].Base + f.Rel, out got) && got == WeaponXml.EncodeOne(expect, f.Enc)) ok++;
                }
                if (present == 0 || ok * 10 < present * 8) layout.RemoveAt(i);
            }
        }

        // Fields whose values are identical for every weapon (reload vs crouch
        // reload, say) can't be told apart by value. Lay them out in xml order,
        // the order the game declares them in.
        void OrderTwins(List<MemField> layout)
        {
            Dictionary<string, int> order = new Dictionary<string, int>();
            for (int w = 0; w < Defs.Count; w++)
                for (int k = 0; k < Defs[w].Keys.Count; k++)
                    if (!order.ContainsKey(Defs[w].Keys[k])) order[Defs[w].Keys[k]] = order.Count;
            bool swapped = true;
            for (int guard = 0; swapped && guard < 64; guard++)
            {
                swapped = false;
                for (int i = 0; i < layout.Count; i++)
                    for (int j = 0; j < layout.Count; j++)
                    {
                        MemField a = layout[i], b = layout[j];
                        if (i == j || a.Enc != b.Enc || order[a.Key] >= order[b.Key] || a.Rel < b.Rel) continue;
                        if (!Twins(a.Key, b.Key)) continue;
                        int t = a.Rel;
                        a.Rel = b.Rel;
                        b.Rel = t;
                        swapped = true;
                    }
            }
            layout.Sort(delegate(MemField x, MemField y) { return x.Rel.CompareTo(y.Rel); });
        }

        bool Twins(string a, string b)
        {
            bool any = false;
            for (int w = 0; w < Defs.Count; w++)
            {
                double va, vb;
                bool ha = Defs[w].Values.TryGetValue(a, out va), hb = Defs[w].Values.TryGetValue(b, out vb);
                if (ha != hb) return false;
                if (!ha) continue;
                if (va != vb) return false;
                any = true;
            }
            return any;
        }

        // A value that says something about where we are: not 0, not +-1, 0.5, 2.
        static bool Distinctive(double v) { return Math.Abs(v) > 2.0; }

        static int Present(WInfo info, List<MemField> layout)
        {
            int n = 0;
            for (int i = 0; i < layout.Count; i++) if (info.Values.ContainsKey(layout[i].Key)) n++;
            return n;
        }

        // Strict pass: at least 3 distinctive values in place and 75% of all fields.
        MemWeapon Place(int w, List<MemField> layout, List<Candidate> cands, List<Ref> refs)
        {
            WInfo info = Defs[w];
            Dictionary<string, MemField> byKey = new Dictionary<string, MemField>();
            for (int i = 0; i < layout.Count; i++) byKey[layout[i].Key] = layout[i];
            Dictionary<long, bool> bases = new Dictionary<long, bool>();
            for (int i = 0; i < cands.Count; i++)
            {
                if (cands[i].W != w) continue;
                for (int j = 0; j < cands[i].Matches.Count; j++)
                {
                    Match m = cands[i].Matches[j];
                    MemField f;
                    if (byKey.TryGetValue(m.Key, out f) && f.Enc == m.Enc) bases[cands[i].Anchor + m.Rel - f.Rel] = true;
                }
            }
            // also try the scan hits of this weapon's own layout fields
            for (int i = 0; i < refs.Count && bases.Count < 6000; i++)
            {
                Ref r = refs[i];
                MemField f;
                if (r.W != w || !byKey.TryGetValue(r.Key, out f) || f.Enc != r.Enc) continue;
                for (int h = 0; h < r.Hits.Count; h++) bases[r.Hits[h] - f.Rel] = true;
            }
            int present = Present(info, layout);
            if (present < 3) return null;
            MemWeapon best = null;
            int bestStrong = 0;
            foreach (long b in bases.Keys)
            {
                int strong;
                int ok = Verify(info, layout, b, out strong);
                if (strong < 3 || ok * 4 < present * 3) continue;
                if (best == null || ok > best.Matched || (ok == best.Matched && strong > bestStrong))
                {
                    best = new MemWeapon();
                    best.Info = info;
                    best.Base = b;
                    best.Matched = ok;
                    bestStrong = strong;
                }
            }
            return best;
        }

        // GTA keeps the weapon infos in an array in xml order. Once a few weapons
        // are pinned down, the spacing between them predicts where the rest are,
        // which finds weapons made only of common values (fists, bat, knife).
        void PlaceByStride(MemWeapon[] placed, List<MemField> layout)
        {
            Dictionary<long, int> votes = new Dictionary<long, int>();
            int last = -1;
            for (int i = 0; i < placed.Length; i++)
            {
                if (placed[i] == null) continue;
                if (last >= 0)
                {
                    long d = placed[i].Base - placed[last].Base;
                    int gap = i - last;
                    if (d > 0 && d % gap == 0)
                    {
                        long stride = d / gap;
                        if (stride >= 16 && stride <= 0x4000)
                        {
                            int c;
                            votes.TryGetValue(stride, out c);
                            votes[stride] = c + 1;
                        }
                    }
                }
                last = i;
            }
            long bestStride = 0;
            int bestVotes = 0;
            foreach (KeyValuePair<long, int> kv in votes)
                if (kv.Value > bestVotes) { bestVotes = kv.Value; bestStride = kv.Key; }
            if (bestVotes < 2) return;

            // anchor on the placed weapon that agrees with the stride most often
            int anchor = -1, anchorScore = -1;
            for (int i = 0; i < placed.Length; i++)
            {
                if (placed[i] == null) continue;
                int agree = 0;
                for (int j = 0; j < placed.Length; j++)
                    if (placed[j] != null && placed[j].Base - placed[i].Base == (j - i) * bestStride) agree++;
                if (agree > anchorScore) { anchorScore = agree; anchor = i; }
            }
            if (anchor < 0) return;
            for (int i = 0; i < placed.Length; i++)
            {
                long predicted = placed[anchor].Base + (i - anchor) * bestStride;
                if (placed[i] != null && placed[i].Base == predicted) continue;
                WInfo info = Defs[i];
                int present = Present(info, layout);
                int strong;
                int ok = Verify(info, layout, predicted, out strong);
                // the array position is strong evidence on its own: allow common values
                if (present < 3 || ok * 4 < present * 3) continue;
                if (placed[i] != null && placed[i].Matched > ok) continue;
                MemWeapon mw = new MemWeapon();
                mw.Info = info;
                mw.Base = predicted;
                mw.Matched = ok;
                placed[i] = mw;
            }
        }

        public static int Verify(WInfo info, List<MemField> layout, long b)
        {
            int strong;
            return Verify(info, layout, b, out strong);
        }

        public static int Verify(WInfo info, List<MemField> layout, long b, out int strong)
        {
            int ok = 0;
            strong = 0;
            for (int i = 0; i < layout.Count; i++)
            {
                double expect;
                if (!info.Values.TryGetValue(layout[i].Key, out expect)) continue;
                uint got;
                if (!Mem.ReadU32(b + layout[i].Rel, out got)) { strong = 0; return 0; }
                if (got != WeaponXml.EncodeOne(expect, layout[i].Enc)) continue;
                ok++;
                if (Distinctive(expect)) strong++;
            }
            return ok;
        }
    }

    internal sealed class WeaponMemory : Feature
    {
        sealed class Patch { public MemWeapon W; public MemField F; public double Value; public double Original; public string Owner; }

        public string Status = "Not calibrated";
        public List<WInfo> Defs;
        public List<MemField> Layout;
        public List<MemWeapon> Weapons;
        WeaponScan job;
        Thread worker;
        bool announce;
        int nextReapply;
        readonly Dictionary<string, Patch> patches = new Dictionary<string, Patch>();

        public WeaponMemory() : base("Weapon memory") { }

        public bool Ready { get { return Weapons != null && Weapons.Count > 0 && Layout != null; } }
        public int Version;              // bumps whenever the weapon list changes
        public bool Busy { get { return job != null; } }
        public int Progress { get { return job == null ? 100 : job.Progress; } }

        bool LoadDefs()
        {
            string path = WeaponXml.Find(Cfg.WeaponInfoPath);
            if (path == null) { Status = "weaponinfo.xml not found - set [WeaponMemory] WeaponInfoPath"; return false; }
            try { Defs = WeaponXml.Parse(path); }
            catch (Exception ex) { Status = "Could not read weaponinfo.xml: " + ex.Message; return false; }
            if (Defs.Count == 0) { Status = "weaponinfo.xml has no <weapon> entries"; return false; }
            Log.Write("Weapon memory: " + Defs.Count + " weapons read from " + path);
            return true;
        }

        public void StartCalibration(bool userAsked)
        {
            if (Busy) { if (userAsked) G.Toast("Already scanning (" + Progress + "%)"); return; }
            RestoreAll();
            if (!LoadDefs()) { if (userAsked) G.Toast(Status); return; }
            job = new WeaponScan();
            job.Defs = Defs;
            job.LimitBytes = (long)Cfg.ScanLimitMB * 1024L * 1024L;
            announce = true;
            worker = new Thread(job.Run);
            worker.IsBackground = true;
            worker.Priority = ThreadPriority.BelowNormal;
            worker.Start();
            Status = "Scanning...";
            G.Toast("Weapon memory: scanning game memory in the background...");
        }

        public void TryLoadSaved()
        {
            string raw = Cfg.GetRaw("WeaponMemory", "Layout");
            if (string.IsNullOrEmpty(raw)) return;
            if (!LoadDefs()) return;
            List<MemField> layout = new List<MemField>();
            foreach (string part in raw.Split(';'))
            {
                string[] p = part.Split(':');
                int rel, enc;
                if (p.Length != 3 || !int.TryParse(p[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out rel)
                    || !int.TryParse(p[2], NumberStyles.Integer, CultureInfo.InvariantCulture, out enc)) continue;
                MemField f = new MemField();
                f.Key = p[0];
                f.Rel = rel;
                f.Enc = enc;
                layout.Add(f);
            }
            if (layout.Count < 3) return;
            List<MemWeapon> found = new List<MemWeapon>();
            for (int i = 0; i < Defs.Count; i++)
            {
                string a = Cfg.GetRaw("WeaponMemory", "W" + i);
                long b;
                if (string.IsNullOrEmpty(a) || !long.TryParse(a, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out b)) continue;
                int ok = WeaponScan.Verify(Defs[i], layout, b);
                if (ok < 3) continue;
                MemWeapon mw = new MemWeapon();
                mw.Info = Defs[i];
                mw.Base = b;
                mw.Matched = ok;
                found.Add(mw);
            }
            if (found.Count == 0) { Status = "Saved layout is stale - calibrate again"; return; }
            Layout = layout;
            Weapons = found;
            Version++;
            Status = "Ready (saved): " + found.Count + "/" + Defs.Count + " weapons, " + layout.Count + " fields";
            Log.Write("Weapon memory: " + Status);
        }

        void SaveLayout()
        {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < Layout.Count; i++)
            {
                if (i > 0) sb.Append(';');
                sb.Append(Layout[i].Key).Append(':').Append(Layout[i].Rel.ToString(CultureInfo.InvariantCulture)).Append(':').Append(Layout[i].Enc.ToString(CultureInfo.InvariantCulture));
            }
            Cfg.SetRaw("WeaponMemory", "Layout", sb.ToString());
            for (int i = 0; i < Defs.Count; i++)
            {
                MemWeapon mw = null;
                for (int j = 0; j < Weapons.Count; j++) if (Weapons[j].Info == Defs[i]) mw = Weapons[j];
                Cfg.SetRaw("WeaponMemory", "W" + i, mw == null ? "-" : mw.Base.ToString("X", CultureInfo.InvariantCulture));
            }
            Cfg.Save();
        }

        public override void Tick()
        {
            if (job != null && job.Progress >= 100)
            {
                WeaponScan j = job;
                job = null;
                if (j.Error != null || j.Found == null)
                {
                    Status = "Calibration failed: " + (j.Error ?? "unknown error");
                    Log.Write("Weapon memory: " + Status + " (scanned " + (j.BytesScanned >> 20) + " MB)");
                }
                else
                {
                    Layout = j.Layout;
                    Weapons = j.Found;
                    Version++;
                    Status = "Ready: " + Weapons.Count + "/" + Defs.Count + " weapons, " + Layout.Count + " fields";
                    StringBuilder sb = new StringBuilder("Weapon memory layout:");
                    for (int i = 0; i < Layout.Count; i++) sb.Append(' ').Append(Layout[i].Key).Append('@').Append(Layout[i].Rel).Append('/').Append(Layout[i].Enc).Append('(').Append(Layout[i].Votes).Append(')');
                    Log.Write(sb.ToString());
                    Log.Write("Weapon memory: " + Status + " (scanned " + (j.BytesScanned >> 20) + " MB)");
                    SaveLayout();
                    WeaponMods wm = G.S.WeaponMods;
                    if (wm.AutoRpg) ApplyAutoRpg(wm.AutoRpgDelay > 0 ? wm.AutoRpgDelay : Cfg.AutoRpgDelay, Cfg.AutoRpgClip);
                    if (wm.FastReload) ApplyFastReload();
                }
                if (announce) G.Toast("Weapon memory: " + Status, 6000);
            }
            if (Ready && patches.Count > 0 && G.Now >= nextReapply)
            {
                nextReapply = G.Now + 3000;
                Reapply();
            }
        }

        // --- reading / writing ---------------------------------------------
        public bool Read(MemWeapon w, MemField f, out double value)
        {
            uint bits;
            if (Mem.ReadU32(w.Base + f.Rel, out bits)) { value = WeaponXml.DecodeOne(bits, f.Enc); return true; }
            value = 0;
            return false;
        }

        static string PatchKey(MemWeapon w, MemField f) { return w.Base.ToString("X") + "|" + f.Key; }

        public bool Write(MemWeapon w, MemField f, double value, string owner)
        {
            string k = PatchKey(w, f);
            Patch p;
            if (!patches.TryGetValue(k, out p))
            {
                double orig;
                if (!w.Info.Values.TryGetValue(f.Key, out orig) && !Read(w, f, out orig)) return false;
                p = new Patch();
                p.W = w;
                p.F = f;
                p.Original = orig;
                patches[k] = p;
            }
            if (f.Enc == 0) value = Math.Round(value);
            p.Value = value;
            p.Owner = owner;
            return Mem.WriteU32(w.Base + f.Rel, WeaponXml.EncodeOne(value, f.Enc));
        }

        public void Restore(MemWeapon w, MemField f)
        {
            string k = PatchKey(w, f);
            Patch p;
            if (!patches.TryGetValue(k, out p)) return;
            Mem.WriteU32(w.Base + f.Rel, WeaponXml.EncodeOne(p.Original, f.Enc));
            patches.Remove(k);
        }

        public void RestoreOwner(string owner)
        {
            List<string> keys = new List<string>();
            foreach (KeyValuePair<string, Patch> kv in patches) if (kv.Value.Owner == owner) keys.Add(kv.Key);
            for (int i = 0; i < keys.Count; i++)
            {
                Patch p = patches[keys[i]];
                Mem.WriteU32(p.W.Base + p.F.Rel, WeaponXml.EncodeOne(p.Original, p.F.Enc));
                patches.Remove(keys[i]);
            }
        }

        public void RestoreWeapon(MemWeapon w)
        {
            if (!Ready) return;
            for (int i = 0; i < Layout.Count; i++) Restore(w, Layout[i]);
        }

        public void RestoreAll()
        {
            foreach (KeyValuePair<string, Patch> kv in patches)
            {
                Patch p = kv.Value;
                Mem.WriteU32(p.W.Base + p.F.Rel, WeaponXml.EncodeOne(p.Original, p.F.Enc));
            }
            patches.Clear();
        }

        void Reapply()
        {
            List<string> broken = new List<string>();
            foreach (KeyValuePair<string, Patch> kv in patches)
            {
                Patch p = kv.Value;
                uint cur;
                if (!Mem.ReadU32(p.W.Base + p.F.Rel, out cur)) { broken.Add(kv.Key); continue; }
                uint want = WeaponXml.EncodeOne(p.Value, p.F.Enc);
                if (cur == want) continue;
                if (cur == WeaponXml.EncodeOne(p.Original, p.F.Enc)) Mem.WriteU32(p.W.Base + p.F.Rel, want);
                else broken.Add(kv.Key);
            }
            if (broken.Count == 0) return;
            for (int i = 0; i < broken.Count; i++) patches.Remove(broken[i]);
            Weapons = null;
            Version++;
            Status = "Weapon data moved in memory - calibrate again";
            G.Toast("Weapon memory: " + Status, 6000);
        }

        // --- lookups --------------------------------------------------------
        public MemField Field(string role)
        {
            if (!Ready) return null;
            for (int i = 0; i < Layout.Count; i++) if (RoleOf(Layout[i].Key) == role) return Layout[i];
            return null;
        }

        public static string RoleOf(string key)
        {
            if (key.EndsWith("clipsize")) return "clip";
            if (key.Contains("timebetweenshots")) return "rate";
            if (key.Contains("fasttime")) return "reloadfast";
            if (key.Contains("crouchtime")) return "reloadcrouch";
            if (key == "reload.time" || key.EndsWith(".reload.time") || key.EndsWith("reloadtime")) return "reload";
            if (key == "damage.base" || key.EndsWith(".damage.base") || key.EndsWith("damage")) return "damage";
            if (key.EndsWith("weaponrange")) return "range";
            if (key.EndsWith("ammomax")) return "ammomax";
            return null;
        }

        public static string Pretty(string key)
        {
            switch (RoleOf(key))
            {
                case "clip": return "Clip size";
                case "rate": return "Time between shots (ms)";
                case "reload": return "Reload time (ms)";
                case "reloadfast": return "Fast reload time (ms)";
                case "reloadcrouch": return "Crouch reload time (ms)";
                case "damage": return "Damage";
                case "range": return "Range";
                case "ammomax": return "Max ammo";
            }
            return key;
        }

        public MemWeapon WeaponFor(Weapon type)
        {
            if (!Ready) return null;
            for (int i = 0; i < Weapons.Count; i++) if (Weapons[i].Info.TypeId == (int)type) return Weapons[i];
            return null;
        }

        bool Scale(MemWeapon w, string role, double factor, double min, string owner)
        {
            MemField f = Field(role);
            double orig;
            if (f == null || !w.Info.Values.TryGetValue(f.Key, out orig) || orig <= 0) return false;
            return Write(w, f, Math.Max(min, orig * factor), owner);
        }

        bool Set(MemWeapon w, string role, double value, string owner)
        {
            MemField f = Field(role);
            if (f == null || !w.Info.Values.ContainsKey(f.Key)) return false;
            return Write(w, f, value, owner);
        }

        // --- presets used by the weapon mods ---------------------------------
        public bool ApplyAutoRpg(int delayMs, int clip)
        {
            MemWeapon rpg = WeaponFor(Weapon.Heavy_RocketLauncher);
            if (rpg == null) return false;
            bool any = Set(rpg, "rate", delayMs, "autorpg");
            any |= Set(rpg, "clip", clip, "autorpg");
            any |= Set(rpg, "reload", 150, "autorpg");
            any |= Set(rpg, "reloadfast", 150, "autorpg");
            any |= Set(rpg, "reloadcrouch", 150, "autorpg");
            return any;
        }

        public void RestoreAutoRpg() { RestoreOwner("autorpg"); }

        public void ApplyFastReload()
        {
            if (!Ready) return;
            for (int i = 0; i < Weapons.Count; i++)
            {
                Scale(Weapons[i], "reload", 0.35, 60, "fastreload");
                Scale(Weapons[i], "reloadcrouch", 0.35, 60, "fastreload");
            }
        }

        public void RestoreFastReload() { RestoreOwner("fastreload"); }

        public int PresetAll(string role, double factor, double min)
        {
            if (!Ready) { G.Toast("Calibrate weapon memory first"); return 0; }
            int n = 0;
            for (int i = 0; i < Weapons.Count; i++) if (Scale(Weapons[i], role, factor, min, "user")) n++;
            return n;
        }

        public override void HudLines(List<string> lines)
        {
            if (Busy) lines.Add("WEAPON MEMORY  scanning " + Progress + "%");
        }

        public override void StopAll() { RestoreAll(); }
    }

    // =========================================================================
    //  Menu layout
    // =========================================================================
    internal static class MenuBuilder
    {
        public static void Build(ModMenuIV s, MenuSystem sys)
        {
            Menu root = new Menu("Main menu");
            sys.Root = root;
            root.Sub("Player", "God mode, wanted level, money, health.", PlayerMenu(s));
            root.Sub("Weapons", "Unlimited ammo, no reload, fast reload, automatic RPG, one punch KO, weapon memory editor.", WeaponMenu(s));
            root.Sub("Vehicles", "Spawn cars, speed boost, turning, drift mode, super brake, nitro.", VehicleMenu(s));
            root.Sub("Flying mode", "Fly on foot like a superhero, or take your car into the sky.", FlyMenu(s));
            root.Sub("Teleport", "Teleport to your map waypoint or saved spots.", TeleportMenu(s));
            root.Sub("Fun", "Super jump, super run, slow motion, zero gravity, vehicle rain and more.", FunMenu(s));
            root.Sub("Crew / Bodyguards", "Recruit gang members who follow you, protect you and drive with you.", CrewMenu(s));
            root.Sub("Gang War", "Two gangs, up to 50 vs 50, fists, melee or guns.", WarMenu(s));
            root.Sub("All-Out Warfare", "Everyone nearby turns on everyone else.", WarfareMenu(s));
            root.Sub("Drug Dealing", "Buy supply, sell on the street, run corner dealers.", DrugMenu(s));
            root.Sub("Pimping", "Recruit working girls who earn money for you.", PimpMenu(s));
            root.Sub("Settings", "Controls, HUD, menu position, controller status.", SettingsMenu(s));
            root.Action("Disable all mods", "Switch everything off and release every spawned helper.", delegate { s.DisableEverything(); });
        }

        static string OnOff(bool v) { return v ? "on" : "off"; }

        static Menu PlayerMenu(ModMenuIV s)
        {
            PlayerMods p = s.PlayerMods;
            Menu m = new Menu("Player");
            m.Toggle("God mode", "Invincible: bullets, fire, explosions, falls and melee can't hurt you. Health and armor stay full.", delegate { return p.God; }, delegate(bool v) { p.SetGod(v); });
            m.Toggle("Never wanted", "The police never chase you.", delegate { return p.NeverWanted; }, delegate(bool v) { p.SetNeverWanted(v); });
            m.Toggle("Infinite sprint", "Never get tired.", delegate { return p.InfiniteSprint; }, delegate(bool v) { p.SetSprint(v); });
            m.Toggle("No ragdoll", "You don't fall over when hit.", delegate { return p.NoRagdoll; }, delegate(bool v) { p.SetNoRagdoll(v); });
            m.Toggle("Ignored by everyone", "Peds and cops ignore you.", delegate { return p.Ignored; }, delegate(bool v) { p.SetIgnored(v); });
            m.Action("Heal & full armor", null, delegate { p.Heal(); });
            m.Action("Add $100,000", null, delegate { p.AddMoney(100000); });
            m.Action("Add $1,000,000", null, delegate { p.AddMoney(1000000); });
            m.Action("Clear wanted level", null, delegate { G.P.WantedLevel = 0; });
            m.Action("Wanted level +1", null, delegate { G.P.WantedLevel = Math.Min(6, G.P.WantedLevel + 1); });
            return m;
        }

        static Menu WeaponMenu(ModMenuIV s)
        {
            WeaponMods w = s.WeaponMods;
            Menu m = new Menu("Weapons");
            m.Toggle("Unlimited ammo", "Ammo for the weapon in your hands never runs out.", delegate { return w.UnlimitedAmmo; }, delegate(bool v) { w.SetUnlimitedAmmo(v); });
            m.Toggle("No reload", "The clip refills itself - keep firing.", delegate { return w.NoReload; }, delegate(bool v) { w.NoReload = v; });
            m.Toggle("Fast reload", "Quick reloads. With weapon memory calibrated, reload times drop to about a third.", delegate { return w.FastReload; }, delegate(bool v) { w.SetFastReload(v); });
            m.Toggle("Automatic RPG", "Hold fire with the RPG to launch rockets nonstop. Calibrated weapon memory also raises its fire rate and clip.", delegate { return w.AutoRpg; }, delegate(bool v) { w.SetAutoRpg(v); });
            m.Number("Automatic RPG delay", "Milliseconds between rockets.", delegate { return w.AutoRpgDelay; }, delegate(float v)
            {
                w.AutoRpgDelay = (int)v;
                if (w.AutoRpg && s.WeaponMemory.Ready) s.WeaponMemory.ApplyAutoRpg(w.AutoRpgDelay, s.Cfg.AutoRpgClip);
            }, 40f, 1500f, 10f, delegate(float v) { return (int)v + " ms"; });
            m.Toggle("One punch KO", "Any punch or melee hit knocks the target out cold.", delegate { return w.OnePunch; }, delegate(bool v) { w.OnePunch = v; });
            m.Toggle("  Launch on KO", "Knocked-out targets go flying.", delegate { return w.LaunchOnKo; }, delegate(bool v) { w.LaunchOnKo = v; });
            m.Toggle("  Explosive punches", "KOs end in a small explosion (you're protected from it).", delegate { return w.ExplosivePunch; }, delegate(bool v) { w.ExplosivePunch = v; });
            m.Action("Give all weapons", "One of each slot: bat, combat pistol, combat shotgun, SMG, carbine, combat sniper, RPG, grenades.", delegate { WeaponMods.GiveAll(); });
            m.Action("Give melee kit", null, delegate { WeaponMods.GiveMeleeKit(); });
            m.Sub("Pick a weapon", "Every weapon in this episode.", PickerMenu());
            m.Action("Remove all weapons", null, delegate { if (G.Alive) G.Me.Weapons.RemoveAll(); });
            m.Sub("Weapon memory editor", "Edit clip size, fire rate, reload time, damage and range directly in game memory.", MemoryMenu(s));
            return m;
        }

        static Menu PickerMenu()
        {
            Menu m = new Menu("Pick a weapon");
            m.Rebuild = delegate(Menu self)
            {
                self.Items.Clear();
                for (int i = 0; i < WeaponMods.Guns.Length; i++)
                {
                    WeaponMods.Gun g = WeaponMods.Guns[i];
                    if (!WeaponMods.Available(g)) continue;
                    Weapon type = g.Type;
                    string name = g.Name;
                    self.Action(name, null, delegate
                    {
                        if (!G.Alive) return;
                        G.Give(G.Me, type, WeaponMods.IsMelee(type) ? 1 : 999);
                        try { G.Me.Weapons.Select(type); } catch { }
                        G.Toast("Given: " + name);
                    });
                }
            };
            return m;
        }

        static Menu MemoryMenu(ModMenuIV s)
        {
            WeaponMemory wm = s.WeaponMemory;
            Menu m = new Menu("Weapon memory");
            int built = -1;
            m.NeedsRebuild = delegate { return built != wm.Version; };
            m.Rebuild = delegate(Menu self)
            {
                built = wm.Version;
                self.Items.Clear();
                self.Info("Status", "Calibration reads weaponinfo.xml, then finds those values in RAM. Takes a few seconds; play on while it runs.", delegate { return wm.Busy ? "scanning " + wm.Progress + "%" : (wm.Ready ? wm.Weapons.Count + " weapons" : "not ready"); });
                self.Info("", null, delegate { return wm.Status; });
                self.Action("Calibrate now", "Scan game memory for the weapon table. Do this in game, not on the main menu.", delegate { wm.StartCalibration(true); });
                self.Action("Rapid fire (all guns)", "Time between shots x0.35.", delegate { G.Toast("Rapid fire on " + wm.PresetAll("rate", 0.35, 25) + " weapons"); });
                self.Action("Big clips x3 (all guns)", null, delegate { G.Toast("Bigger clips on " + wm.PresetAll("clip", 3, 1) + " weapons"); });
                self.Action("Instant reload (all guns)", null, delegate
                {
                    int n = wm.PresetAll("reload", 0.1, 40);
                    wm.PresetAll("reloadfast", 0.1, 40);
                    wm.PresetAll("reloadcrouch", 0.1, 40);
                    G.Toast("Instant reload on " + n + " weapons");
                });
                self.Action("Damage x2 (all)", null, delegate { G.Toast("Double damage on " + wm.PresetAll("damage", 2, 1) + " weapons"); });
                self.Action("Damage x5 (all)", null, delegate { G.Toast("x5 damage on " + wm.PresetAll("damage", 5, 1) + " weapons"); });
                self.Action("Range x2 (all)", null, delegate { G.Toast("Double range on " + wm.PresetAll("range", 2, 1) + " weapons"); });
                self.Action("Restore everything", "Put every edited value back to the game's original.", delegate { wm.RestoreAll(); G.Toast("Weapon memory restored"); });
                if (!wm.Ready) return;
                for (int i = 0; i < wm.Weapons.Count; i++)
                {
                    MemWeapon w = wm.Weapons[i];
                    self.Sub(w.Info.Pretty, "Edit " + w.Info.Name + " field by field.", WeaponEditor(wm, w));
                }
            };
            return m;
        }

        static Menu WeaponEditor(WeaponMemory wm, MemWeapon w)
        {
            Menu m = new Menu(w.Info.Pretty);
            for (int i = 0; i < wm.Layout.Count; i++)
            {
                MemField f = wm.Layout[i];
                double orig;
                if (!w.Info.Values.TryGetValue(f.Key, out orig)) continue;
                bool time = f.Key.Contains("time");
                float step = f.Enc == 0 ? (time ? 10f : 1f) : (time ? 10f : (float)Math.Max(0.01, Math.Round(Math.Abs(orig) / 20.0, 2)));
                float max = (float)Math.Max(Math.Abs(orig) * 20.0, 100.0);
                string help = "Original: " + G.Num((float)orig) + "  (" + f.Key + ")";
                m.Number(WeaponMemory.Pretty(f.Key), help, delegate
                {
                    double v;
                    return wm.Read(w, f, out v) ? (float)v : (float)orig;
                }, delegate(float v) { wm.Write(w, f, v, "user"); }, 0f, max, step);
            }
            m.Action("Restore this weapon", null, delegate { wm.RestoreWeapon(w); G.Toast(w.Info.Pretty + " restored"); });
            return m;
        }

        static Menu VehicleMenu(ModMenuIV s)
        {
            VehicleMods v = s.VehicleMods;
            Config c = s.Cfg;
            Menu m = new Menu("Vehicles");
            Menu spawn = new Menu("Spawn vehicle");
            for (int i = 0; i < VehicleMods.CategoryNames.Length; i++)
            {
                Menu cat = new Menu(VehicleMods.CategoryNames[i]);
                string[] models = VehicleMods.CategoryModels[i];
                for (int j = 0; j < models.Length; j++)
                {
                    string model = models[j];
                    cat.Action(model, null, delegate { v.Spawn(model); });
                }
                spawn.Sub(VehicleMods.CategoryNames[i], null, cat);
            }
            spawn.Toggle("Put me in the driver seat", null, delegate { return v.SpawnWarp; }, delegate(bool b) { v.SpawnWarp = b; });
            spawn.Toggle("Spawn invincible", null, delegate { return v.SpawnGod; }, delegate(bool b) { v.SpawnGod = b; });
            m.Sub("Spawn vehicle", "Cars, bikes, helicopters and boats. Episode-only models show a notice outside their episode.", spawn);
            m.Toggle("Vehicle god mode", "Your vehicle can't be damaged and repairs itself.", delegate { return v.God; }, delegate(bool b) { v.SetGod(b); });
            m.Action("Repair & clean", null, delegate { v.Repair(); });
            m.Action("Flip upright", null, delegate { v.Flip(); });
            m.Toggle("Auto-flip", "Flips you back onto your wheels when you land upside down.", delegate { return v.AutoFlip; }, delegate(bool b) { v.AutoFlip = b; });
            m.Toggle("Speed boost", "Much faster acceleration while you hold the throttle (R2 / W).", delegate { return v.SpeedBoost; }, delegate(bool b) { v.SpeedBoost = b; });
            m.Number("  Speed multiplier", null, delegate { return v.BoostMult; }, delegate(float x) { v.BoostMult = x; }, 1.25f, 8f, 0.25f, delegate(float x) { return "x" + G.Num(x); });
            m.Number("  Top speed", "Speed boost and nitro stop accelerating here.", delegate { return v.TopSpeed * 3.6f; }, delegate(float x) { v.TopSpeed = x / 3.6f; }, 60f, 600f, 10f, delegate(float x) { return (int)x + " km/h"; });
            m.Toggle("Nitro", "Press " + Pad.Describe(c.NitroButton) + " / " + c.NitroKey + " for an instant burst of speed.", delegate { return v.Nitro; }, delegate(bool b) { v.Nitro = b; });
            m.Toggle("Car jump", "Press " + Pad.Describe(c.CarJumpButton) + " / " + c.CarJumpKey + " to hop.", delegate { return v.CarJump; }, delegate(bool b) { v.CarJump = b; });
            m.Toggle("Turn assist", "Sharper, grippier turning at speed.", delegate { return v.TurnAssist; }, delegate(bool b) { v.TurnAssist = b; });
            m.Number("  Turning", null, delegate { return v.TurnLevel; }, delegate(float x) { v.TurnLevel = x; }, 1f, 10f, 1f);
            m.Toggle("Drift mode", "Hold the handbrake (R1 / Space) while steering to drift: keeps your speed, rotates harder, holds the slide.", delegate { return v.Drift; }, delegate(bool b) { v.Drift = b; });
            m.Number("  Drift strength", "Raise it for heavy cars, lower it if drifts spin out.", delegate { return v.DriftStrength; }, delegate(float x) { v.DriftStrength = x; }, 1f, 10f, 1f);
            m.Toggle("Super brake", "Brake (L2 / S) stops you almost instantly.", delegate { return v.SuperBrake; }, delegate(bool b) { v.SuperBrake = b; });
            m.Number("  Brake power", null, delegate { return v.BrakePower; }, delegate(float x) { v.BrakePower = x; }, 1f, 10f, 1f);
            return m;
        }

        static Menu FlyMenu(ModMenuIV s)
        {
            FlyMode f = s.Fly;
            Menu m = new Menu("Flying mode");
            m.Toggle("Flying mode", "Left stick / WASD move toward the camera, R2 / Space up, L2 / Ctrl down, Cross / Shift fast. You can't take fall damage while it's on.", delegate { return f.Enabled; }, delegate(bool v) { f.SetEnabled(v); });
            m.Number("  Flying speed", null, delegate { return f.Speed; }, delegate(float v) { f.Speed = v; }, 5f, 80f, 1f);
            m.Toggle("Flying cars", "While flying mode is on and you drive: R2 flies where the camera points, L2 brakes. Experimental.", delegate { return f.FlyingCars; }, delegate(bool v) { f.FlyingCars = v; });
            m.Number("  Flying car speed", null, delegate { return f.CarSpeed; }, delegate(float v) { f.CarSpeed = v; }, 10f, 150f, 5f);
            return m;
        }

        static Menu TeleportMenu(ModMenuIV s)
        {
            TeleportMods t = s.Teleport;
            Menu m = new Menu("Teleport");
            m.Action("Teleport to waypoint", "Set a waypoint on the pause-menu map first. Takes your vehicle with you.", delegate { t.ToWaypoint(); });
            m.Action("Forward 10 m", null, delegate { t.Forward(10f); });
            for (int i = 1; i <= 3; i++)
            {
                int slot = i;
                m.Action("Save location " + slot, null, delegate { t.Save(slot); });
                m.Action("Go to location " + slot, null, delegate { t.Load(slot); });
            }
            return m;
        }

        static Menu FunMenu(ModMenuIV s)
        {
            FunMods f = s.Fun;
            PlayerMods p = s.PlayerMods;
            Menu m = new Menu("Fun");
            m.Toggle("Super jump", "Jump building-high. No fall damage while it's on.", delegate { return p.SuperJump; }, delegate(bool v) { p.SuperJump = v; p.ApplyProofs(); });
            m.Number("  Jump power", null, delegate { return p.JumpPower; }, delegate(float v) { p.JumpPower = v; }, 6f, 45f, 1f);
            m.Toggle("Super run", "Sprint at car speed.", delegate { return p.SuperRun; }, delegate(bool v) { p.SuperRun = v; });
            m.Number("  Run speed", null, delegate { return p.RunSpeed; }, delegate(float v) { p.RunSpeed = v; }, 1.25f, 6f, 0.25f, delegate(float v) { return "x" + G.Num(v); });
            m.Choice("Slow motion", null, FunMods.SlowMoNames, delegate { return f.SlowMo; }, delegate(int i) { f.SetSlowMo(i); });
            m.Toggle("Zero gravity", "Cars, peds and props float.", delegate { return f.ZeroGravity; }, delegate(bool v) { f.SetZeroGravity(v); });
            m.Toggle("Drunk mode", null, delegate { return f.Drunk; }, delegate(bool v) { f.SetDrunk(v); });
            m.Toggle("Mad drivers", "Traffic drives like maniacs.", delegate { return f.MadDrivers; }, delegate(bool v) { f.SetMadDrivers(v); });
            m.Toggle("Vehicle rain", "Cars fall from the sky around you.", delegate { return f.VehicleRain; }, delegate(bool v) { f.VehicleRain = v; });
            m.Toggle("No traffic", null, delegate { return f.NoTraffic; }, delegate(bool v) { f.SetNoTraffic(v); });
            m.Toggle("Empty streets", "No pedestrians.", delegate { return f.NoPeds; }, delegate(bool v) { f.SetNoPeds(v); });
            m.Toggle("Freeze time", null, delegate { return f.FreezeTime; }, delegate(bool v) { f.SetFreezeTime(v); });
            m.Action("Time +1 hour", null, delegate { f.AddHour(); });
            m.Action("Next weather", null, delegate { f.NextWeather(); });
            m.Action("Launch nearby vehicles", null, delegate { f.LaunchNearbyCars(); });
            m.Action("Explode nearby vehicles", null, delegate { f.ExplodeNearbyCars(); });
            m.Action("Ragdoll me", null, delegate { f.RagdollMe(); });
            m.Action("Make everyone flee", null, delegate { f.PedsFlee(); });
            m.Toggle("Riot (all-out warfare)", "Shortcut - options are in All-Out Warfare.", delegate { return s.Warfare.Active; }, delegate(bool v) { s.Warfare.SetActive(v); });
            return m;
        }

        static Menu CrewMenu(ModMenuIV s)
        {
            Crew c = s.Crew;
            Menu m = new Menu("Crew / Bodyguards");
            m.Info("Crew", null, delegate { return c.Members.Count == 0 ? "nobody yet" : c.Summary(); });
            m.Choice("Gang", "Who you recruit when spawning. Edit the lists in [Gangs] of ModMenuIV.ini.", delegate { return Gangs.AllNames(); }, delegate { return c.Gang; }, delegate(int i) { c.Gang = i; });
            m.Choice("Weapons", "Applies to new recruits; use Re-arm for the current crew.", Crew.WeaponNames, delegate { return c.WeaponMode; }, delegate(int i) { c.WeaponMode = i; });
            m.Action("Spawn 1 member", null, delegate { c.Spawn(1); });
            m.Action("Spawn 4 members", null, delegate { c.Spawn(4); });
            m.Action("Spawn 8 members", null, delegate { c.Spawn(8); });
            m.Action("Recruit people nearby", "Everyone within 10 m joins you.", delegate { c.RecruitNearby(); });
            m.Action("Recruit closest person", null, delegate { c.RecruitClosest(); });
            m.Choice("Behaviour", "Follow & protect: stay close, fight anyone who attacks you or them. Aggressive: also attack anyone you hit. Hold: guard this spot.", Crew.ModeNames, delegate { return c.Mode; }, delegate(int i) { c.SetMode(i); });
            m.Choice("Driving formation", "When you drive, members who don't fit in your car follow in their own cars.", Crew.EscortNames, delegate { return c.Escort; }, delegate(int i) { c.Escort = i; });
            m.Toggle("Follow me in cars", "Off: members who don't fit in your car wait on foot.", delegate { return c.UseCars; }, delegate(bool v) { c.UseCars = v; });
            m.Toggle("Friendly fire", "Off: you and the crew can't hurt each other (new recruits).", delegate { return c.FriendlyFire; }, delegate(bool v) { c.FriendlyFire = v; });
            m.Action("Re-arm crew", null, delegate { c.RearmAll(); });
            m.Action("Bring crew to me", null, delegate { c.TeleportToMe(); });
            m.Action("Dismiss crew", null, delegate { c.Dismiss(); });
            return m;
        }

        static Menu WarMenu(ModMenuIV s)
        {
            GangWar w = s.GangWar;
            Menu m = new Menu("Gang War");
            m.Choice("Team A", null, delegate { return Gangs.AllNames(); }, delegate { return w.GangA; }, delegate(int i) { w.GangA = i; });
            m.Choice("Team B", null, delegate { return Gangs.AllNames(); }, delegate { return w.GangB; }, delegate(int i) { w.GangB = i; });
            m.Choice("Size", "Big wars hit the game's ped limit; [GangWar] MaxPeds caps the total.", GangWar.SizeNames, delegate { return w.SizeIndex; }, delegate(int i) { w.SizeIndex = i; });
            m.Choice("Weapons", null, GangWar.WeaponNames, delegate { return w.WeaponMode; }, delegate(int i) { w.WeaponMode = i; });
            m.Choice("Your side", null, GangWar.SideNames, delegate { return w.Side; }, delegate(int i) { w.Side = i; });
            m.Toggle("Reinforcements", "When a side is wiped out, a new wave arrives.", delegate { return w.Reinforcements; }, delegate(bool v) { w.Reinforcements = v; });
            m.Toggle("Map blips", "Team blips for wars of 20 a side or fewer.", delegate { return w.Blips; }, delegate(bool v) { w.Blips = v; });
            m.Action("START GANG WAR", "Spawns both gangs about 20 m in front of you.", delegate { w.Start(); });
            m.Action("Stop gang war", null, delegate { w.Stop(false); });
            return m;
        }

        static Menu WarfareMenu(ModMenuIV s)
        {
            Warfare w = s.Warfare;
            Menu m = new Menu("All-Out Warfare");
            m.Toggle("All-out warfare", "Every pedestrian nearby fights everyone else. New people are pulled in as they arrive.", delegate { return w.Active; }, delegate(bool v) { w.SetActive(v); });
            m.Choice("Weapons", null, Warfare.WeaponNames, delegate { return w.WeaponMode; }, delegate(int i) { w.WeaponMode = i; if (w.Active) w.Rearm(); });
            m.Toggle("They attack me too", null, delegate { return w.TargetPlayer; }, delegate(bool v) { w.TargetPlayer = v; if (w.Active) w.ApplyRelations(); });
            m.Number("Radius", null, delegate { return w.Radius; }, delegate(float v) { w.Radius = v; }, 30f, 150f, 10f, delegate(float v) { return (int)v + " m"; });
            return m;
        }

        static Menu DrugMenu(ModMenuIV s)
        {
            DrugTrade d = s.Drugs;
            Menu m = new Menu("Drug Dealing");
            m.Info("Stash", null, delegate { return d.StashText(); });
            m.Info("Rep / heat", "Rep raises your prices. Heat brings undercover cops and attention; it cools off over time.", delegate { return d.Rep + " / " + (int)d.Heat; });
            m.Info("Earned", null, delegate { return G.Money(d.Earned); });
            m.Info("Street price here", "Each neighbourhood pays differently, and prices change every in-game day.", delegate
            {
                if (!G.Alive) return "-";
                Vector3 p = G.Me.Position;
                return G.Money(d.SellPrice(0, p)) + " / " + G.Money(d.SellPrice(1, p)) + " / " + G.Money(d.SellPrice(2, p));
            });
            m.Toggle("Street dealing", "Buyers walk up to you (green blips). Stand next to one and press " + G.InteractHint() + " to sell.", delegate { return d.Dealing; }, delegate(bool v) { d.SetDealing(v); });
            m.Choice("Sell / supply", "Which product buyers get first and which one corner dealers carry.", DrugTrade.Products, delegate { return d.Product; }, delegate(int i) { d.Product = i; });
            for (int i = 0; i < DrugTrade.Products.Length; i++)
            {
                int prod = i;
                m.Action("Buy 10 " + DrugTrade.Products[prod], "Wholesale price " + G.Money(d.BuyPrice(prod)) + " each.", delegate { d.Buy(prod, 10); });
            }
            m.Action("Buy 50 of selected", null, delegate { d.Buy(d.Product, 50); });
            m.Action("Hire corner dealer", "Sets up a dealer where you stand with " + s.Cfg.DealerSupply + " units of the selected product. Visit to collect cash and restock.", delegate { d.HireDealer(); });
            m.Action("Send dealers home", "Collects their cash and returns unsold stock.", delegate { d.DismissDealers(); });
            return m;
        }

        static Menu PimpMenu(ModMenuIV s)
        {
            PimpBusiness p = s.Pimp;
            Menu m = new Menu("Pimping");
            m.Info("Workers", null, delegate { return p.Count + " / " + s.Cfg.WorkerMax; });
            m.Info("Uncollected", "Walk up to a worker to collect her takings.", delegate { return G.Money(p.PendingTotal()); });
            m.Info("Total earned", null, delegate { return G.Money(p.Total); });
            m.Action("Recruit nearby", "Working girls within 12 m start working for you, right here.", delegate { p.RecruitNearby(); });
            m.Action("Hire a new worker", "Costs " + G.Money(s.Cfg.WorkerHireCost) + ".", delegate { p.Hire(); });
            m.Action("Work this corner", "Send every worker to where you stand. Busier at night.", delegate { p.AllToCorner(); });
            m.Action("Follow me", "Workers follow you (and ride along if there's room).", delegate { p.AllFollow(); });
            m.Action("Collect by courier", "Collect everything remotely, minus a 20% fee.", delegate { p.CollectRemote(); });
            m.Action("Let everyone go", "Pays out what they're holding.", delegate { p.Dismiss(); });
            return m;
        }

        static Menu SettingsMenu(ModMenuIV s)
        {
            Config c = s.Cfg;
            Menu m = new Menu("Settings");
            m.Info("Controller", "Any XInput pad. A DualSense works through Steam Input - see docs/PS5_STEAM_SETUP.md.", delegate
            {
                return s.Pad.Connected ? "connected (pad " + (s.Pad.UserIndex + 1) + ", " + s.Pad.DllName + ")" : "not detected (" + s.Pad.DllName + ")";
            });
            m.Info("Open menu", null, delegate { return c.MenuKey + " / " + Pad.Describe(c.OpenCombo); });
            m.Toggle("Freeze controls on foot", "Stops the D-pad/buttons also moving your character, opening the phone or switching weapons while the menu is open.", delegate { return c.FreezeOnFoot; }, delegate(bool v) { c.FreezeOnFoot = v; });
            m.Toggle("Freeze controls in vehicles", "Same, while driving. Turn off to keep steering with the menu open.", delegate { return c.FreezeInVehicle; }, delegate(bool v) { c.FreezeInVehicle = v; });
            m.Toggle("Status HUD", "Top-of-screen lines for gang wars, crew, businesses.", delegate { return c.ShowHud; }, delegate(bool v) { c.ShowHud = v; });
            m.Number("Menu X", null, delegate { return c.MenuX; }, delegate(float v) { c.MenuX = v; }, 0f, 0.72f, 0.01f);
            m.Number("Menu Y", null, delegate { return c.MenuY; }, delegate(float v) { c.MenuY = v; }, 0f, 0.5f, 0.01f);
            m.Action("Save settings", "Writes these settings to ModMenuIV.ini.", delegate
            {
                c.SetRaw("Controls", "FreezeControlsOnFoot", c.FreezeOnFoot ? "true" : "false");
                c.SetRaw("Controls", "FreezeControlsInVehicle", c.FreezeInVehicle ? "true" : "false");
                c.SetRaw("Menu", "ShowHud", c.ShowHud ? "true" : "false");
                c.SetRaw("Menu", "PosX", c.MenuX.ToString("0.###", CultureInfo.InvariantCulture));
                c.SetRaw("Menu", "PosY", c.MenuY.ToString("0.###", CultureInfo.InvariantCulture));
                c.Save();
                G.Toast("Settings saved");
            });
            m.Action("Resume paused mods", "If a mod stopped after repeated errors, start it again.", delegate
            {
                for (int i = 0; i < s.Features.Count; i++) s.Features[i].Resume();
                G.Toast("All mods resumed");
            });
            m.Action("Disable all mods", null, delegate { s.DisableEverything(); });
            return m;
        }
    }
}
