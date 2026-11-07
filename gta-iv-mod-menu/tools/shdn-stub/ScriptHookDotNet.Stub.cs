// ---------------------------------------------------------------------------
// COMPILE-CHECK STUB - NOT THE REAL SCRIPTHOOKDOTNET
//
// This file mirrors the public API of HazardX's GTA IV .NET ScriptHook
// (ScriptHookDotNet v1.7.1.7 BETA, MIT licensed, github.com/HazardX/gta4_scripthookdotnet)
// for the members ModMenuIV uses. Signatures were transcribed from the C++/CLI
// headers (Script.h, Ped.h, Vehicle.h, Player.h, Graphics.h, vTasks.h, ...).
//
// It exists only so CI can prove that scripts/ModMenuIV.cs compiles with the
// same rules ScriptHookDotNet applies at runtime (C# 4, .NET 4, references:
// System, System.Drawing, System.Windows.Forms, System.Xml, ScriptHookDotNet).
// Every body throws. Never ship this assembly to a game folder.
// ---------------------------------------------------------------------------
using System;
using System.Drawing;
using System.Windows.Forms;

namespace GTA.@base
{
    public abstract class Object
    {
        public event EventHandler CeasedToExist { add { } remove { } }
        public virtual bool Exists() { throw new NotImplementedException(); }
    }

    public abstract class HandleObject : Object
    {
        // Handle is "internal:" in bHandleObject.h - not visible to scripts.
        internal int Handle { get { throw new NotImplementedException(); } }
        public static bool operator ==(HandleObject left, HandleObject right) { throw new NotImplementedException(); }
        public static bool operator !=(HandleObject left, HandleObject right) { throw new NotImplementedException(); }
        public override bool Equals(object obj) { throw new NotImplementedException(); }
        public override int GetHashCode() { throw new NotImplementedException(); }
    }
}

namespace GTA
{
    public delegate void KeyPressDelegate();
    public delegate void ConsoleCommandDelegate(ParameterCollection Parameter);
    public delegate void KeyEventHandler(object sender, KeyEventArgs e);
    public delegate void GraphicsEventHandler(object sender, GraphicsEventArgs e);
    public delegate void ConsoleEventHandler(object sender, ConsoleEventArgs e);

    public class SerializableEventArgs : EventArgs { }

    public class KeyEventArgs : SerializableEventArgs
    {
        public Keys Key { get { throw new NotImplementedException(); } }
        public Keys KeyWithModifiers { get { throw new NotImplementedException(); } }
        public bool Shift { get { throw new NotImplementedException(); } }
        public bool Control { get { throw new NotImplementedException(); } }
        public bool Alt { get { throw new NotImplementedException(); } }
    }

    public class GraphicsEventArgs : SerializableEventArgs
    {
        public Graphics Graphics { get { throw new NotImplementedException(); } }
    }

    public class ParameterCollection
    {
        public int Count { get { throw new NotImplementedException(); } }
        public int ToInteger(int index) { throw new NotImplementedException(); }
        public float ToFloat(int index) { throw new NotImplementedException(); }
        public string ToString(int index) { throw new NotImplementedException(); }
    }

    public class ConsoleEventArgs : SerializableEventArgs
    {
        public string Command { get { throw new NotImplementedException(); } }
        public ParameterCollection Parameter { get { throw new NotImplementedException(); } }
    }

    public class NonExistingObjectException : Exception { }

    public abstract class Script
    {
        protected Script() { }
        // Script.h lines 135-190 are a "protected:" section: only subclasses see these.
        protected SettingsFile Settings { get { throw new NotImplementedException(); } }
        protected Player Player { get { throw new NotImplementedException(); } }
        protected int Interval { get { throw new NotImplementedException(); } set { } }
        protected bool isKeyPressed(Keys Key) { throw new NotImplementedException(); }
        protected bool Exists(object Object) { throw new NotImplementedException(); }
        protected bool Exists(GTA.@base.Object GtaObject) { throw new NotImplementedException(); }
        protected void BindKey(Keys Key, KeyPressDelegate MethodToBindTo) { }
        protected void BindKey(Keys Key, bool Shift, bool Ctrl, bool Alt, KeyPressDelegate MethodToBindTo) { }
        protected void BindConsoleCommand(string Command, ConsoleCommandDelegate MethodToBindTo) { }
        protected void BindConsoleCommand(string Command, ConsoleCommandDelegate MethodToBindTo, string HelpText) { }
        // public again from Script.h line 200
        public string Filename { get { throw new NotImplementedException(); } }
        public string Name { get { throw new NotImplementedException(); } }
        public bool isRunning { get { throw new NotImplementedException(); } }
        public void Abort() { }
        protected internal void Wait(int ms) { }
        public event EventHandler Tick { add { } remove { } }
        public event KeyEventHandler KeyDown { add { } remove { } }
        public event KeyEventHandler KeyUp { add { } remove { } }
        public event ConsoleEventHandler ConsoleCommand { add { } remove { } }
        public event GraphicsEventHandler PerFrameDrawing { add { } remove { } }
    }

    public class SettingsFile
    {
        public static SettingsFile Open(string Filename) { throw new NotImplementedException(); }
        public string Filename { get { throw new NotImplementedException(); } }
        public void Load() { }
        public bool Save() { throw new NotImplementedException(); }
        public string[] GetCategoryNames() { throw new NotImplementedException(); }
        public string[] GetValueNames(string Category) { throw new NotImplementedException(); }
        public bool GetValueBool(string OptionName, string Category, bool DefaultValue) { throw new NotImplementedException(); }
        public float GetValueFloat(string OptionName, string Category, float DefaultValue) { throw new NotImplementedException(); }
        public int GetValueInteger(string OptionName, string Category, int DefaultValue) { throw new NotImplementedException(); }
        public string GetValueString(string OptionName, string Category, string DefaultValue) { throw new NotImplementedException(); }
        public Keys GetValueKey(string OptionName, string Category, Keys DefaultValue) { throw new NotImplementedException(); }
        public void SetValue(string OptionName, string Category, bool Value) { }
        public void SetValue(string OptionName, string Category, float Value) { }
        public void SetValue(string OptionName, string Category, int Value) { }
        public void SetValue(string OptionName, string Category, string Value) { }
        public void SetValue(string OptionName, string Category, Keys Value) { }
        public void SetValue(string OptionName, string Category, Vector3 Value) { }
    }

    public enum FontScaling { FontSize, ScreenUnits, Pixel }
    public enum FontEffect { None, Shadow, Edge }

    [Flags]
    public enum TextAlignment
    {
        Top = 0, Left = 0, Center = 1, Right = 2, VerticalCenter = 4, Bottom = 8,
        WordBreak = 16, SingleLine = 32, ExpandTabs = 64, NoClip = 256
    }

    public sealed class Font
    {
        public Font() { }
        public Font(float Height, FontScaling Scaling) { }
        public Font(float Height, FontScaling Scaling, bool Bold, bool Italic) { }
        public Font(string FontFamily, float Height, FontScaling Scaling) { }
        public Font(string FontFamily, float Height, FontScaling Scaling, bool Bold, bool Italic) { }
        public float Height { get { throw new NotImplementedException(); } }
        public Color Color { get { throw new NotImplementedException(); } set { } }
        public FontEffect Effect { get { throw new NotImplementedException(); } set { } }
        public int EffectSize { get { throw new NotImplementedException(); } set { } }
        public Color EffectColor { get { throw new NotImplementedException(); } set { } }
    }

    public sealed class Graphics
    {
        public float FrameTime { get { throw new NotImplementedException(); } }
        public FontScaling Scaling { get { throw new NotImplementedException(); } set { } }
        public void DrawText(string Text, float X, float Y, Color Color, Font Font) { }
        public void DrawText(string Text, float X, float Y, Font Font) { }
        public void DrawText(string Text, float X, float Y, Color Color) { }
        public void DrawText(string Text, float X, float Y) { }
        public void DrawText(string Text, RectangleF Area, TextAlignment Alignment, Color Color, Font Font) { }
        public void DrawText(string Text, RectangleF Area, TextAlignment Alignment, Font Font) { }
        public void DrawText(string Text, RectangleF Area, TextAlignment Alignment, Color Color) { }
        public void DrawText(string Text, RectangleF Area, TextAlignment Alignment) { }
        public void DrawText(string Text, RectangleF Area) { }
        public void DrawRectangle(RectangleF rect, Color Color) { }
        public void DrawRectangle(float CenterX, float CenterY, float Width, float Height, Color Color) { }
        public void DrawLine(float X1, float Y1, float X2, float Y2, float Width, Color Color) { }
        public RectangleF GetRadarRectangle(FontScaling Scaling) { throw new NotImplementedException(); }
    }

    public enum ExplosionType { Default, Molotov, Rocket }
    public enum GroundType { NextBelowCurrent, NextAboveCurrent, Closest, Lowest, Highest }
    public enum Gender { Male, Female }
    public enum Weather { ExtraSunny, Sunny, SunnyAndWindy, Cloudy, Raining, Drizzle, Foggy, ThunderStorm, ExtraSunny2, SunnyAndWindy2 }

    public enum Weapon
    {
        None = -1, Unarmed = 0, Melee_BaseballBat = 1, Melee_PoolCue = 2, Melee_Knife = 3,
        Thrown_Grenade = 4, Thrown_Molotov = 5, Misc_Rocket = 6, Handgun_Glock = 7, Misc_Unused0 = 8,
        Handgun_DesertEagle = 9, Shotgun_Basic = 10, Shotgun_Baretta = 11, SMG_Uzi = 12, SMG_MP5 = 13,
        Rifle_AK47 = 14, Rifle_M4 = 15, SniperRifle_Basic = 16, SniperRifle_M40A1 = 17,
        Heavy_RocketLauncher = 18, Heavy_FlameThrower = 19, Heavy_Minigun = 20,
        Episodic_01 = 21, Episodic_02 = 22, Episodic_03 = 23, Episodic_04 = 24, Episodic_05 = 25,
        Episodic_06 = 26, Episodic_07 = 27, Episodic_08 = 28, Episodic_09 = 29, Episodic_10 = 30,
        Episodic_11 = 31, Episodic_12 = 32, Episodic_13 = 33, Episodic_14 = 34, Episodic_15 = 35,
        Episodic_16 = 36, Episodic_17 = 37, Episodic_18 = 38, Episodic_19 = 39, Episodic_20 = 40,
        Episodic_21 = 41, Episodic_22 = 42, Episodic_23 = 43, Episodic_24 = 44,
        Misc_Camera = 45, Misc_Object = 46, Misc_LastWeaponType = 47, Misc_Armor = 48,
        Misc_RammedByCar = 49, Misc_RunOverByCar = 50, Misc_Explosion = 51, Misc_UziDriveby = 52,
        Misc_Drowning = 53, Misc_Fall = 54, Misc_Unidentified = 55, Misc_AnyMelee = 56, Misc_AnyWeapon = 57,
        TBOGT_GrenadeLauncher = 21, TBOGT_Pistol44 = 29, TBOGT_ExplosiveShotgun = 30, TBOGT_NormalShotgun = 31,
        TBOGT_AssaultSMG = 32, TBOGT_GoldenSMG = 33, TBOGT_AdvancedMG = 34, TBOGT_AdvancedSniper = 35,
        TBOGT_StickyBomb = 36, TBOGT_Parachute = 41,
        TLAD_GrenadeLauncher = 21, TLAD_AssaultShotgun = 22, TLAD_Poolcue = 24, TLAD_SawedOffShotgun = 26,
        TLAD_Automatic9mm = 27, TLAD_PipeBomb = 28
    }

    public enum WeaponSlot { Unarmed, Melee, Handgun, Shotgun, SMG, Rifle, Sniper, Heavy, Thrown, Special, Gift, Parachute, DetonatorUnknown }
    public enum VehicleSeat { None = -3, AnyPassengerSeat = -2, Driver = -1, RightFront = 0, LeftRear = 1, RightRear = 2 }
    public enum DrivingStyle { Normal = 0, IgnoreLightsAndLanes = 1, IgnoreStreets = 2, IgnoreLights = 3 }
    public enum BlipColor { White = 0, DarkRed = 1, DarkGreen = 2, Cyan = 3, Grey = 4, Yellow = 5, Orange = 6, Purple = 7, Green = 8, Red = 9, LightRed = 10, LightOrange = 11, DarkTurquoise = 12, Turquoise = 13, LightYellow = 14 }
    public enum BlipDisplay { Hidden = 0, ArrowOnly = 1, MapOnly = 2, ArrowAndMap = 4 }
    public enum GameEpisode { GTAIV = 0, TLAD = 1, TBOGT = 2 }

    public enum GameKey
    {
        Sprint = 1, Jump = 2, EnterCar = 3, Attack = 4, LookBehind = 7, NextWeapon = 8, LastWeapon = 9,
        Crouch = 20, Phone = 21, Action = 23, SeekCover = 28, Reload = 29, SoundHorn = 54, Esc = 61,
        NavDown = 64, NavUp = 65, NavLeft = 66, NavRight = 67, NavLeave = 76, NavEnter = 77, NavBack = 78,
        RadarZoom = 86, Aim = 87, MoveForward = 1090, MoveBackward = 1091, MoveLeft = 1092, MoveRight = 1093
    }

    [Flags]
    public enum RelationshipGroup
    {
        Player, Civillian_Male, Civillian_Female, Cop, Gang_Albanian, Gang_Biker1, Gang_Biker2, Gang_Italian,
        Gang_Russian1, Gang_Russian2, Gang_Irish, Gang_Jamaican, Gang_AfricanAmerican, Gang_Korean,
        Gang_ChineseJapanese, Gang_PuertoRican, Dealer, Medic, Fireman, Criminal, Bum, Prostitute, Special,
        Mission_1, Mission_2, Mission_3, Mission_4, Mission_5, Mission_6, Mission_7, Mission_8
    }

    public enum Relationship { Hate = 5, Dislike = 4, Neutral = 3, Like = 2, Respect = 1, Companion = 0 }
    public enum ShootMode { AimOnly = 0, SingleShot = 1, SingleShotKeepAim = 2, Burst = 3, Continuous = 4 }
    public enum PedType { }

    public struct Vector3
    {
        public float X;
        public float Y;
        public float Z;
        public Vector3(float x, float y, float z) { X = x; Y = y; Z = z; }
        public float Length() { throw new NotImplementedException(); }
        public void Normalize() { }
        public static Vector3 Normalize(Vector3 vector) { throw new NotImplementedException(); }
        public static float Dot(Vector3 left, Vector3 right) { throw new NotImplementedException(); }
        public static Vector3 Cross(Vector3 left, Vector3 right) { throw new NotImplementedException(); }
        public static Vector3 Lerp(Vector3 start, Vector3 end, float amount) { throw new NotImplementedException(); }
        public Vector3 Around(float Distance) { throw new NotImplementedException(); }
        public Vector3 ToGround() { throw new NotImplementedException(); }
        public float ToHeading() { throw new NotImplementedException(); }
        public float DistanceTo(Vector3 Position) { throw new NotImplementedException(); }
        public float DistanceTo2D(Vector3 Position) { throw new NotImplementedException(); }
        public static Vector3 RandomXY() { throw new NotImplementedException(); }
        public static Vector3 Zero { get { throw new NotImplementedException(); } }
        public static Vector3 WorldUp { get { throw new NotImplementedException(); } }
        public static Vector3 RelativeFront { get { throw new NotImplementedException(); } }
        public static Vector3 operator +(Vector3 left, Vector3 right) { throw new NotImplementedException(); }
        public static Vector3 operator -(Vector3 left, Vector3 right) { throw new NotImplementedException(); }
        public static Vector3 operator -(Vector3 value) { throw new NotImplementedException(); }
        public static Vector3 operator *(Vector3 vector, float scale) { throw new NotImplementedException(); }
        public static Vector3 operator *(float scale, Vector3 vector) { throw new NotImplementedException(); }
        public static Vector3 operator /(Vector3 vector, float scale) { throw new NotImplementedException(); }
        public static bool operator ==(Vector3 left, Vector3 right) { throw new NotImplementedException(); }
        public static bool operator !=(Vector3 left, Vector3 right) { throw new NotImplementedException(); }
        public override bool Equals(object obj) { throw new NotImplementedException(); }
        public override int GetHashCode() { throw new NotImplementedException(); }
    }

    public struct Model
    {
        public Model(int hash) { }
        public Model(string name) { }
        public static Model Null { get { throw new NotImplementedException(); } }
        public int Hash { get { throw new NotImplementedException(); } }
        public bool isInMemory { get { throw new NotImplementedException(); } }
        public bool isValid { get { throw new NotImplementedException(); } }
        public bool isPed { get { throw new NotImplementedException(); } }
        public bool isVehicle { get { throw new NotImplementedException(); } }
        public bool isBike { get { throw new NotImplementedException(); } }
        public bool isHelicopter { get { throw new NotImplementedException(); } }
        public bool isBoat { get { throw new NotImplementedException(); } }
        public bool isCar { get { throw new NotImplementedException(); } }
        public static implicit operator Model(string source) { throw new NotImplementedException(); }
        public static implicit operator Model(int source) { throw new NotImplementedException(); }
        public static Model FromString(string s) { throw new NotImplementedException(); }
    }

    public sealed class Player
    {
        public int ID { get { throw new NotImplementedException(); } }
        public int Index { get { throw new NotImplementedException(); } }
        public Ped Character { get { throw new NotImplementedException(); } }
        public Group Group { get { throw new NotImplementedException(); } }
        public string Name { get { throw new NotImplementedException(); } }
        public bool CanControlCharacter { get { throw new NotImplementedException(); } set { } }
        public int WantedLevel { get { throw new NotImplementedException(); } set { } }
        public int Money { get { throw new NotImplementedException(); } set { } }
        public int MaxHealth { set { } }
        public int MaxArmor { set { } }
        public bool IgnoredByEveryone { set { } }
        public bool NeverGetsTired { set { } }
        public bool isPlaying { get { throw new NotImplementedException(); } }
        public Vehicle LastVehicle { get { throw new NotImplementedException(); } }
        public Ped GetTargetedPed() { throw new NotImplementedException(); }
        public bool isTargetting(Ped ped) { throw new NotImplementedException(); }
        public void TeleportTo(Vector3 Position) { }
        public void TeleportTo(float X, float Y) { }
    }

    public sealed class Ped : GTA.@base.HandleObject
    {
        public Vector3 Position { get { throw new NotImplementedException(); } set { } }
        public float Heading { get { throw new NotImplementedException(); } set { } }
        public Vector3 Direction { get { throw new NotImplementedException(); } }
        public Model Model { get { throw new NotImplementedException(); } }
        public bool Visible { set { } }
        public bool isOnFire { get { throw new NotImplementedException(); } set { } }
        public bool isRequiredForMission { get { throw new NotImplementedException(); } set { } }
        public bool FreezePosition { set { } }
        public Vector3 Velocity { get { throw new NotImplementedException(); } set { } }
        public void ApplyForce(Vector3 Direction, Vector3 Rotation) { }
        public void ApplyForce(Vector3 Direction) { }
        public void ApplyForceRelative(Vector3 Direction, Vector3 Rotation) { }
        public void ApplyForceRelative(Vector3 Direction) { }
        public Gender Gender { get { throw new NotImplementedException(); } }
        public int Health { get { throw new NotImplementedException(); } set { } }
        public int MaxHealth { set { } }
        public int Armor { get { throw new NotImplementedException(); } set { } }
        public int Money { get { throw new NotImplementedException(); } set { } }
        public float HeightAboveGround { get { throw new NotImplementedException(); } }
        public bool isAlive { get { throw new NotImplementedException(); } }
        public bool isAliveAndWell { get { throw new NotImplementedException(); } }
        public bool isDead { get { throw new NotImplementedException(); } }
        public bool isGettingIntoAVehicle { get { throw new NotImplementedException(); } }
        public bool isGettingUp { get { throw new NotImplementedException(); } }
        public bool isIdle { get { throw new NotImplementedException(); } }
        public bool isInAir { get { throw new NotImplementedException(); } }
        public bool isInCombat { get { throw new NotImplementedException(); } }
        public bool isInGroup { get { throw new NotImplementedException(); } }
        public bool isInjured { get { throw new NotImplementedException(); } }
        public bool isInMeleeCombat { get { throw new NotImplementedException(); } }
        public bool isInWater { get { throw new NotImplementedException(); } }
        public bool isOnScreen { get { throw new NotImplementedException(); } }
        public bool isRagdoll { get { throw new NotImplementedException(); } set { } }
        public bool isShooting { get { throw new NotImplementedException(); } }
        public bool isSwimming { get { throw new NotImplementedException(); } }
        public GTA.value.PedTasks Task { get { throw new NotImplementedException(); } }
        public GTA.value.WeaponCollection Weapons { get { throw new NotImplementedException(); } }
        public Vehicle CurrentVehicle { get { throw new NotImplementedException(); } }
        public int Accuracy { set { } }
        public bool AlwaysDiesOnLowHealth { set { } }
        public bool BlockPermanentEvents { set { } }
        public bool BlockWeaponSwitching { set { } }
        public bool BlockGestures { set { } }
        public bool CanBeDraggedOutOfVehicle { set { } }
        public bool CanBeKnockedOffBike { set { } }
        public bool CanSwitchWeapons { set { } }
        public bool CowerInsteadOfFleeing { set { } }
        public bool DuckWhenAimedAtByGroupMember { set { } }
        public bool Enemy { set { } }
        public float FireDamageMultiplier { set { } }
        public float GravityMultiplier { set { } }
        public bool Invincible { set { } }
        public bool PreventRagdoll { set { } }
        public bool PriorityTargetForEnemies { set { } }
        public float SenseRange { set { } }
        public bool WantedByPolice { set { } }
        public bool WillDoDrivebys { set { } }
        public bool WillFlyThroughWindscreen { set { } }
        public bool WillUseCarsInCombat { set { } }
        public RelationshipGroup RelationshipGroup { get { throw new NotImplementedException(); } set { } }
        public void ChangeRelationship(RelationshipGroup group, Relationship level) { }
        public void CantBeDamagedByRelationshipGroup(RelationshipGroup group, bool value) { }
        public Blip AttachBlip() { throw new NotImplementedException(); }
        public bool HasBeenDamagedBy(Weapon weapon) { throw new NotImplementedException(); }
        public bool HasBeenDamagedBy(Vehicle vehicle) { throw new NotImplementedException(); }
        public bool HasBeenDamagedBy(Ped ped) { throw new NotImplementedException(); }
        public bool isInVehicle(Vehicle vehicle) { throw new NotImplementedException(); }
        public bool isInVehicle() { throw new NotImplementedException(); }
        public bool isSittingInVehicle(Vehicle vehicle) { throw new NotImplementedException(); }
        public bool isSittingInVehicle() { throw new NotImplementedException(); }
        public bool isTouching(Ped ped) { throw new NotImplementedException(); }
        public Vector3 GetOffsetPosition(Vector3 Offset) { throw new NotImplementedException(); }
        public void ForceRagdoll(int Duration, bool TryToStayUpright) { }
        public void SetDefensiveArea(Vector3 Position, float Radius) { }
        public void MakeProofTo(bool Bullets, bool Fire, bool Explosions, bool FallingDamage, bool MeleeAttacks) { }
        public void ShootAt(Vector3 Position) { }
        public void WarpIntoVehicle(Vehicle Vehicle, VehicleSeat Seat) { }
        public void DropCurrentWeapon() { }
        public void LeaveGroup() { }
        public void LeaveVehicle() { }
        public void RandomizeOutfit() { }
        public void BecomeMissionCharacter() { }
        public void SayAmbientSpeech(string PhraseID) { }
        public void StartKillingSpree(bool alsoAttackPlayer) { }
        public void NoLongerNeeded() { }
        public void Die() { }
        public void Delete() { }
    }

    public sealed class Vehicle : GTA.@base.HandleObject
    {
        public Vector3 Position { get { throw new NotImplementedException(); } set { } }
        public float Heading { get { throw new NotImplementedException(); } set { } }
        public Vector3 Direction { get { throw new NotImplementedException(); } }
        public Vector3 Rotation { get { throw new NotImplementedException(); } set { } }
        public float CurrentRPM { get { throw new NotImplementedException(); } }
        public Model Model { get { throw new NotImplementedException(); } }
        public bool Visible { set { } }
        public bool isOnFire { get { throw new NotImplementedException(); } set { } }
        public bool isRequiredForMission { get { throw new NotImplementedException(); } set { } }
        public bool FreezePosition { set { } }
        public Vector3 Velocity { get { throw new NotImplementedException(); } set { } }
        public void ApplyForce(Vector3 Direction, Vector3 Rotation) { }
        public void ApplyForce(Vector3 Direction) { }
        public void ApplyForceRelative(Vector3 Direction, Vector3 Rotation) { }
        public void ApplyForceRelative(Vector3 Direction) { }
        public bool CanBeDamaged { set { } }
        public bool CanBeVisiblyDamaged { set { } }
        public bool CanTiresBurst { set { } }
        public float Dirtyness { get { throw new NotImplementedException(); } set { } }
        public float EngineHealth { get { throw new NotImplementedException(); } set { } }
        public bool EngineRunning { get { throw new NotImplementedException(); } set { } }
        public int Health { get { throw new NotImplementedException(); } set { } }
        public bool isDriveable { get { throw new NotImplementedException(); } }
        public bool isOnAllWheels { get { throw new NotImplementedException(); } }
        public bool isOnScreen { get { throw new NotImplementedException(); } }
        public bool isAlive { get { throw new NotImplementedException(); } }
        public bool isUpright { get { throw new NotImplementedException(); } }
        public bool isUpsideDown { get { throw new NotImplementedException(); } }
        public string Name { get { throw new NotImplementedException(); } }
        public int PassengerSeats { get { throw new NotImplementedException(); } }
        public float PetrolTankHealth { get { throw new NotImplementedException(); } set { } }
        public bool NeedsToBeHotwired { set { } }
        public bool SirenActive { get { throw new NotImplementedException(); } set { } }
        public float Speed { get { throw new NotImplementedException(); } set { } }
        public Blip AttachBlip() { throw new NotImplementedException(); }
        public Ped CreatePedOnSeat(VehicleSeat Seat) { throw new NotImplementedException(); }
        public Ped CreatePedOnSeat(VehicleSeat Seat, Model model) { throw new NotImplementedException(); }
        public Ped CreatePedOnSeat(VehicleSeat Seat, Model model, RelationshipGroup Type) { throw new NotImplementedException(); }
        public Ped GetPedOnSeat(VehicleSeat Seat) { throw new NotImplementedException(); }
        public bool isSeatFree(VehicleSeat Seat) { throw new NotImplementedException(); }
        public VehicleSeat GetFreeSeat() { throw new NotImplementedException(); }
        public VehicleSeat GetFreePassengerSeat() { throw new NotImplementedException(); }
        public Vector3 GetOffsetPosition(Vector3 Offset) { throw new NotImplementedException(); }
        public Vector3 GetOffset(Vector3 WorldPosition) { throw new NotImplementedException(); }
        public void Delete() { }
        public void EveryoneLeaveVehicle() { }
        public void Explode() { }
        public void NoLongerNeeded() { }
        public void PlaceOnGroundProperly() { }
        public void PlaceOnNextStreetProperly() { }
        public void Repair() { }
        public void MakeProofTo(bool Bullets, bool Fire, bool Explosions, bool Collisions, bool MeleeAttacks) { }
        public void SoundHorn(int duration) { }
        public void Wash() { }
    }

    public sealed class Group : GTA.@base.HandleObject
    {
        public Ped Leader { get { throw new NotImplementedException(); } set { } }
        public int MemberCount { get { throw new NotImplementedException(); } }
        public int MaxMemberCount { get { throw new NotImplementedException(); } }
        public int FollowStatus { set { } }
        public int Formation { set { } }
        public float FormationSpacing { set { } }
        public float SeparationRange { set { } }
        public bool isLeader(Ped ped) { throw new NotImplementedException(); }
        public bool isMember(Ped ped) { throw new NotImplementedException(); }
        public bool AddMember(Ped ped, bool NeverLeave) { throw new NotImplementedException(); }
        public bool AddMember(Ped ped) { throw new NotImplementedException(); }
        public Ped GetMember(int Index) { throw new NotImplementedException(); }
        public void RemoveMember(Ped ped) { }
        public void RemoveAllMembers() { }
        public Ped[] ToArray(bool IncludingLeader) { throw new NotImplementedException(); }
        public void EnterVehicle(Vehicle Vehicle, bool WithLeader, bool KeepCurrentDriver) { }
    }

    public sealed class Blip : GTA.@base.HandleObject
    {
        public Vector3 Position { get { throw new NotImplementedException(); } set { } }
        public BlipColor Color { get { throw new NotImplementedException(); } set { } }
        public BlipDisplay Display { get { throw new NotImplementedException(); } set { } }
        public int Priority { set { } }
        public bool Friendly { set { } }
        public float Scale { set { } }
        public float Transparency { set { } }
        public bool ShowOnlyWhenNear { get { throw new NotImplementedException(); } set { } }
        public string Name { get { throw new NotImplementedException(); } set { } }
        public bool RouteActive { set { } }
        public void Delete() { }
        public static Blip AddBlip(Vector3 Target) { throw new NotImplementedException(); }
        public static Blip AddBlip(Vehicle Target) { throw new NotImplementedException(); }
        public static Blip AddBlip(Ped Target) { throw new NotImplementedException(); }
    }

    public sealed class Camera : GTA.@base.HandleObject
    {
        public Vector3 Position { get { throw new NotImplementedException(); } set { } }
        public Vector3 Rotation { get { throw new NotImplementedException(); } set { } }
        public Vector3 Direction { get { throw new NotImplementedException(); } set { } }
        public float Heading { get { throw new NotImplementedException(); } set { } }
        public float FOV { get { throw new NotImplementedException(); } set { } }
        public bool isActive { get { throw new NotImplementedException(); } set { } }
        public float DrunkEffectIntensity { set { } }
    }

    public sealed class Game
    {
        public static string InstallFolder { get { throw new NotImplementedException(); } }
        public static GameEpisode CurrentEpisode { get { throw new NotImplementedException(); } }
        public static Size Resolution { get { throw new NotImplementedException(); } }
        public static bool isMultiplayer { get { throw new NotImplementedException(); } }
        public static int GameTime { get { throw new NotImplementedException(); } }
        public static float LastFrameTime { get { throw new NotImplementedException(); } }
        public static float FPS { get { throw new NotImplementedException(); } }
        public static Player LocalPlayer { get { throw new NotImplementedException(); } }
        public static Camera DefaultCamera { get { throw new NotImplementedException(); } }
        public static Camera CurrentCamera { get { throw new NotImplementedException(); } }
        public static bool AllowEmergencyServices { set { } }
        public static bool DisableMaxAmmoLimit { set { } }
        public static bool LoadAllPathNodes { set { } }
        public static bool MadDrivers { set { } }
        public static float TimeScale { set { } }
        public static float WantedMultiplier { set { } }
        public static Blip GetWaypoint() { throw new NotImplementedException(); }
        public static bool isKeyPressed(Keys Key) { throw new NotImplementedException(); }
        public static bool isGameKeyPressed(GameKey Key) { throw new NotImplementedException(); }
        public static void DisplayText(string Text, int Duration) { }
        public static void DisplayText(string Text) { }
        public static void PlayFrontendSound(string SoundName) { }
        public static bool Exists(GTA.@base.Object o) { throw new NotImplementedException(); }
        public static int GenerateHash(string input) { throw new NotImplementedException(); }
        public static Vector3 HeadingToDirection(float Heading) { throw new NotImplementedException(); }
    }

    public sealed class World
    {
        public static Weather Weather { get { throw new NotImplementedException(); } set { } }
        public static TimeSpan CurrentDayTime { get { throw new NotImplementedException(); } set { } }
        public static DateTime CurrentDate { get { throw new NotImplementedException(); } }
        public static float CarDensity { set { } }
        public static float PedDensity { set { } }
        public static bool GravityEnabled { set { } }
        public static void LockDayTime(int Hour, int Minute) { }
        public static void UnlockDayTime() { }
        public static void LoadEnvironmentNow(Vector3 Position) { }
        public static void AddExplosion(Vector3 Position) { }
        public static void AddExplosion(Vector3 Position, ExplosionType Type, float Power, bool PlaySound, bool NoVisuals, float CameraShake) { }
        public static void AddExplosion(Vector3 Position, ExplosionType Type, float Power) { }
        public static Ped GetClosestPed(Vector3 Position, float Radius) { throw new NotImplementedException(); }
        public static Ped GetRandomPed(Vector3 Position, float Radius) { throw new NotImplementedException(); }
        public static Ped[] GetPeds(Vector3 Position, float Radius, int MaxAmount) { throw new NotImplementedException(); }
        public static Ped[] GetPeds(Vector3 Position, float Radius) { throw new NotImplementedException(); }
        public static Ped[] GetAllPeds() { throw new NotImplementedException(); }
        public static Vehicle GetClosestVehicle(Vector3 Position, float MaxRadius) { throw new NotImplementedException(); }
        public static Vehicle[] GetVehicles(Vector3 Position, float Radius) { throw new NotImplementedException(); }
        public static Vehicle[] GetAllVehicles() { throw new NotImplementedException(); }
        public static float GetGroundZ(Vector3 Position, GroundType Type) { throw new NotImplementedException(); }
        public static float GetGroundZ(Vector3 Position) { throw new NotImplementedException(); }
        public static Vector3 GetGroundPosition(Vector3 Position, GroundType Type) { throw new NotImplementedException(); }
        public static Vector3 GetGroundPosition(Vector3 Position) { throw new NotImplementedException(); }
        public static Vector3 GetNextPositionOnPavement(Vector3 Position) { throw new NotImplementedException(); }
        public static Vector3 GetNextPositionOnStreet(Vector3 Position) { throw new NotImplementedException(); }
        public static Vector3 GetPositionAround(Vector3 Position, float Distance) { throw new NotImplementedException(); }
        public static string GetStreetName(Vector3 Position) { throw new NotImplementedException(); }
        public static string GetZoneName(Vector3 Position) { throw new NotImplementedException(); }
        public static void SetGroupRelationship(RelationshipGroup group, Relationship level, RelationshipGroup targetgroup) { }
        public static Ped CreatePed(Vector3 Position) { throw new NotImplementedException(); }
        public static Ped CreatePed(Vector3 Position, Gender Gender) { throw new NotImplementedException(); }
        public static Ped CreatePed(Model Model, Vector3 Position) { throw new NotImplementedException(); }
        public static Ped CreatePed(Model Model, Vector3 Position, RelationshipGroup Type) { throw new NotImplementedException(); }
        public static Vehicle CreateVehicle(Vector3 Position) { throw new NotImplementedException(); }
        public static Vehicle CreateVehicle(Model Model, Vector3 Position) { throw new NotImplementedException(); }
    }

    public sealed class Helper
    {
        public static float DegreeToRadian(float degrees) { throw new NotImplementedException(); }
        public static float RadianToDegree(float radians) { throw new NotImplementedException(); }
        public static Vector3 HeadingToDirection(float Heading) { throw new NotImplementedException(); }
        public static Vector3 RotationToDirection(Vector3 Rotation) { throw new NotImplementedException(); }
        public static float DirectionToHeading(Vector3 dir) { throw new NotImplementedException(); }
        public static WeaponSlot GetSlotUsedByWeapon(Weapon Weapon) { throw new NotImplementedException(); }
    }
}

namespace GTA.value
{
    public sealed class Weapon
    {
        public GTA.Weapon Type { get { throw new NotImplementedException(); } }
        public GTA.WeaponSlot Slot { get { throw new NotImplementedException(); } }
        public bool isPresent { get { throw new NotImplementedException(); } }
        public int Ammo { get { throw new NotImplementedException(); } set { } }
        public int AmmoInClip { get { throw new NotImplementedException(); } set { } }
        public int MaxAmmo { get { throw new NotImplementedException(); } }
        public int MaxAmmoInClip { get { throw new NotImplementedException(); } }
        public void Select() { }
        public void Remove() { }
    }

    public sealed class WeaponCollection
    {
        public Weapon FromType(GTA.Weapon Weapon) { throw new NotImplementedException(); }
        public Weapon inSlot(GTA.WeaponSlot WeaponSlot) { throw new NotImplementedException(); }
        public Weapon this[GTA.Weapon weapon] { get { throw new NotImplementedException(); } }
        public Weapon Current { get { throw new NotImplementedException(); } }
        public GTA.Weapon CurrentType { get { throw new NotImplementedException(); } }
        public void Select(GTA.Weapon weapon) { }
        public void RemoveAll() { }
    }

    public abstract class Tasks
    {
        public void AimAt(GTA.Vector3 target, int duration) { }
        public void AimAt(GTA.Ped target, int duration) { }
        public void CruiseWithVehicle(GTA.Vehicle Vehicle, float SpeedMph, bool ObeyTrafficLaws) { }
        public void Die() { }
        public void DriveTo(GTA.Ped TargetPed, float SpeedMph, bool ObeyTrafficLaws) { }
        public void DriveTo(GTA.Vector3 Target, float SpeedMph, bool ObeyTrafficLaws) { }
        public void DriveTo(GTA.Vehicle Vehicle, GTA.Ped TargetPed, float SpeedMph, bool ObeyTrafficLaws, bool AllowToDriveRoadsWrongWay) { }
        public void DriveTo(GTA.Vehicle Vehicle, GTA.Ped TargetPed, float SpeedMph, bool ObeyTrafficLaws) { }
        public void DriveTo(GTA.Vehicle Vehicle, GTA.Vector3 Target, float SpeedMph, bool ObeyTrafficLaws, bool AllowToDriveRoadsWrongWay) { }
        public void DriveTo(GTA.Vehicle Vehicle, GTA.Vector3 Target, float SpeedMph, bool ObeyTrafficLaws) { }
        public void EnterVehicle() { }
        public void EnterVehicle(GTA.Vehicle Vehicle, GTA.VehicleSeat Seat) { }
        public void FightAgainst(GTA.Ped target, int duration) { }
        public void FightAgainst(GTA.Ped target) { }
        public void FightAgainstHatedTargets(float radius, int duration) { }
        public void FightAgainstHatedTargets(float radius) { }
        public void FleeFromChar(GTA.Ped target, bool onPavements, int duration) { }
        public void FleeFromChar(GTA.Ped target, bool onPavements) { }
        public void FleeFromChar(GTA.Ped target) { }
        public void GoTo(GTA.Ped TargetPed, float OffsetRight, float OffsetFront, int duration) { }
        public void GoTo(GTA.Ped TargetPed, float OffsetRight, float OffsetFront) { }
        public void GoTo(GTA.Ped TargetPed) { }
        public void GoTo(GTA.Vector3 Position, bool IgnorePaths) { }
        public void GoTo(GTA.Vector3 Position) { }
        public void GuardCurrentPosition() { }
        public void HandsUp(int duration) { }
        public void LeaveVehicle(GTA.Vehicle vehicle, bool CloseDoor) { }
        public void LeaveVehicle() { }
        public void LeaveVehicleImmediately(GTA.Vehicle vehicle) { }
        public void LookAt(GTA.Ped target, int duration) { }
        public void RunTo(GTA.Vector3 Position, bool IgnorePaths) { }
        public void RunTo(GTA.Vector3 Position) { }
        public void ShootAt(GTA.Ped target, GTA.ShootMode mode, int duration) { }
        public void StandStill(int duration) { }
        public void StartScenario(string ScenarioName, GTA.Vector3 Position) { }
        public void SwapWeapon(GTA.Weapon Weapon) { }
        public void TurnTo(GTA.Vector3 Position) { }
        public void TurnTo(GTA.Ped target) { }
        public void Wait(int duration) { }
        public void WanderAround() { }
        public void WarpIntoVehicle(GTA.Vehicle Vehicle, GTA.VehicleSeat Seat) { }
    }

    public sealed class PedTasks : Tasks
    {
        public bool AlwaysKeepTask { set { } }
        public void ClearAll() { }
        public void ClearAllImmediately() { }
        public void ClearSecondary() { }
    }
}

namespace GTA.Native
{
    public class Parameter
    {
        public Parameter() { }
        public Parameter(object value) { }
        public object Value { get { throw new NotImplementedException(); } set { } }
        public static implicit operator Parameter(int source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(float source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(double source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(bool source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(string source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Ped source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Vehicle source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Model source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Player source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Group source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Blip source) { throw new NotImplementedException(); }
        public static implicit operator Parameter(GTA.Camera source) { throw new NotImplementedException(); }
    }

    public sealed class Pointer : Parameter
    {
        public Pointer(Type type) { }
        public static implicit operator Pointer(Type type) { throw new NotImplementedException(); }
        public static implicit operator Pointer(GTA.Vector3 source) { throw new NotImplementedException(); }
        public static implicit operator int(Pointer source) { throw new NotImplementedException(); }
        public static implicit operator float(Pointer source) { throw new NotImplementedException(); }
        public static implicit operator bool(Pointer source) { throw new NotImplementedException(); }
        public static implicit operator GTA.Vector3(Pointer source) { throw new NotImplementedException(); }
        public static implicit operator GTA.Ped(Pointer source) { throw new NotImplementedException(); }
        public static implicit operator GTA.Vehicle(Pointer source) { throw new NotImplementedException(); }
        public static implicit operator GTA.Blip(Pointer source) { throw new NotImplementedException(); }
    }

    public sealed class Function
    {
        public static void Call(string Name, params Parameter[] Arguments) { }
        public static T Call<T>(string Name, params Parameter[] Arguments) { throw new NotImplementedException(); }
        public static int GetAddress(string name) { throw new NotImplementedException(); }
    }
}
