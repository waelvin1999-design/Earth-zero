// Offline test of the weapon-memory scanner in scripts/ModMenuIV.cs.
//
// Builds a weaponinfo.xml in the shape GTA IV uses, then a fake memory image
// in which the weapon table sits at a known address among noise and decoys
// (common values everywhere, partial copies of weapon structs, a per-ped
// weapon-slot array). Runs the real WeaponScan code against it and checks
// that every weapon and field is found at exactly the right address, and that
// edits land where they should.
//
// Runs on Linux/macOS/Windows with the .NET 8 SDK:  dotnet run -c Release
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Text;
using IVMenu;

internal sealed class FakeMemory : MemoryBackend
{
    readonly List<Mem.Region> regions = new List<Mem.Region>();
    readonly List<byte[]> data = new List<byte[]>();
    public int Writes;

    public byte[] AddRegion(long baseAddr, int size, bool image)
    {
        Mem.Region r = new Mem.Region();
        r.Base = baseAddr;
        r.Size = size;
        r.Image = image;
        regions.Add(r);
        byte[] b = new byte[size];
        data.Add(b);
        return b;
    }

    bool Locate(long address, int count, out byte[] buf, out int offset)
    {
        for (int i = 0; i < regions.Count; i++)
        {
            Mem.Region r = regions[i];
            if (address >= r.Base && address + count <= r.Base + r.Size)
            {
                buf = data[i];
                offset = (int)(address - r.Base);
                return true;
            }
        }
        buf = null;
        offset = 0;
        return false;
    }

    public override int Read(long address, byte[] buffer, int count)
    {
        byte[] b;
        int off;
        if (!Locate(address, count, out b, out off)) return 0;
        Buffer.BlockCopy(b, off, buffer, 0, count);
        return count;
    }

    public override bool Write(long address, byte[] bytes)
    {
        byte[] b;
        int off;
        if (!Locate(address, bytes.Length, out b, out off)) return false;
        Buffer.BlockCopy(bytes, 0, b, off, bytes.Length);
        Writes++;
        return true;
    }

    public override List<Mem.Region> WritableRegions() { return new List<Mem.Region>(regions); }
}

internal static class ScanTest
{
    // name, targetrange, weaponrange, clipsize, ammomax, timebetweenshots, damage, reload, fast, crouch, accuracy, force
    static readonly object[][] Weapons =
    {
        new object[] { "WEAPONTYPE_UNARMED", 2.0, 2.0, 0, 0, 0, 5, 0, 0, 0, 1.0, 10.0 },
        new object[] { "WEAPONTYPE_BASEBALLBAT", 2.5, 2.5, 0, 0, 0, 10, 0, 0, 0, 1.0, 40.0 },
        new object[] { "WEAPONTYPE_KNIFE", 2.0, 2.0, 0, 0, 0, 15, 0, 0, 0, 1.0, 20.0 },
        new object[] { "WEAPONTYPE_GRENADE", 30.0, 35.0, 1, 25, 900, 300, 0, 0, 0, 1.0, 100.0 },
        new object[] { "WEAPONTYPE_MOLOTOV", 30.0, 35.0, 1, 25, 900, 50, 0, 0, 0, 1.0, 20.0 },
        new object[] { "WEAPONTYPE_PISTOL", 40.0, 50.0, 17, 1000, 250, 20, 1250, 1000, 1250, 0.6, 75.0 },
        new object[] { "WEAPONTYPE_DEAGLE", 50.0, 60.0, 9, 500, 400, 45, 1500, 1200, 1500, 0.7, 150.0 },
        new object[] { "WEAPONTYPE_SHOTGUN", 20.0, 30.0, 8, 500, 1000, 30, 2500, 2000, 2500, 0.5, 200.0 },
        new object[] { "WEAPONTYPE_BARETTA", 25.0, 35.0, 10, 500, 400, 25, 2200, 1800, 2200, 0.5, 150.0 },
        new object[] { "WEAPONTYPE_MICRO_UZI", 30.0, 40.0, 50, 1000, 70, 15, 1800, 1500, 1800, 0.4, 50.0 },
        new object[] { "WEAPONTYPE_MP5", 35.0, 45.0, 30, 1000, 90, 18, 1900, 1500, 1900, 0.55, 60.0 },
        new object[] { "WEAPONTYPE_AK47", 70.0, 80.0, 30, 1000, 115, 30, 2000, 1600, 2000, 0.65, 100.0 },
        new object[] { "WEAPONTYPE_M4", 75.0, 85.0, 30, 1000, 100, 30, 2100, 1700, 2100, 0.7, 100.0 },
        new object[] { "WEAPONTYPE_SNIPERRIFLE", 100.0, 150.0, 5, 100, 1200, 100, 2800, 2200, 2800, 0.95, 250.0 },
        new object[] { "WEAPONTYPE_M40A1", 100.0, 150.0, 5, 100, 900, 125, 3000, 2400, 3000, 0.97, 300.0 },
        new object[] { "WEAPONTYPE_RLAUNCHER", 70.0, 100.0, 1, 25, 1000, 300, 3000, 2500, 3000, 0.8, 500.0 }
    };

    // In-memory layout of the fake CWeaponInfo: xml key -> (offset, encoding)
    // encoding: 0 int32, 1 float, 2 float seconds (ms / 1000)
    static object[][] Layout;

    static readonly object[][] LayoutA =
    {
        new object[] { "data.targetrange", 0x10, 1 },
        new object[] { "data.weaponrange", 0x14, 1 },
        new object[] { "data.clipsize", 0x24, 0 },
        new object[] { "data.ammomax", 0x28, 0 },
        new object[] { "data.timebetweenshots", 0x2C, 0 },
        new object[] { "data.damage.base", 0x40, 1 },
        new object[] { "data.physics.force", 0x48, 1 },
        new object[] { "data.aiming.accuracy", 0x50, 1 },
        new object[] { "data.reload.time", 0x60, 2 },
        new object[] { "data.reload.fasttime", 0x64, 2 },
        new object[] { "data.reload.crouchtime", 0x68, 2 }
    };

    // A different version of the game: other offsets, rate stored in seconds,
    // damage as an int, different field order.
    static readonly object[][] LayoutB =
    {
        new object[] { "data.clipsize", 0x08, 0 },
        new object[] { "data.ammomax", 0x0C, 0 },
        new object[] { "data.timebetweenshots", 0x1C, 2 },
        new object[] { "data.reload.time", 0x20, 0 },
        new object[] { "data.reload.fasttime", 0x24, 0 },
        new object[] { "data.reload.crouchtime", 0x28, 0 },
        new object[] { "data.damage.base", 0x44, 0 },
        new object[] { "data.weaponrange", 0x70, 1 },
        new object[] { "data.targetrange", 0x74, 1 },
        new object[] { "data.aiming.accuracy", 0x90, 1 },
        new object[] { "data.physics.force", 0xA0, 1 }
    };

    const long ImageBase = 0x00400000;
    const long HeapBase = 0x10000000;
    static long TableBase;
    static int Stride;
    static int failures;

    static void Check(bool ok, string what)
    {
        if (!ok) { failures++; Console.WriteLine("FAIL  " + what); }
    }

    static string D(double v) { return v.ToString("0.0##", CultureInfo.InvariantCulture); }

    static string Xml()
    {
        StringBuilder sb = new StringBuilder();
        sb.AppendLine("<?xml version=\"1.0\" encoding=\"UTF-8\"?>");
        sb.AppendLine("<weaponinfo>");
        foreach (object[] w in Weapons)
        {
            sb.AppendLine("  <weapon type=\"" + w[0] + "\">");
            sb.AppendLine("    <data slot=\"HANDGUN\" firetype=\"INSTANT_HIT\" damagetype=\"BULLET\" group=\"PISTOL\" targetrange=\"" + D((double)w[1]) + "\" weaponrange=\"" + D((double)w[2]) + "\" clipsize=\"" + w[3] + "\" ammomax=\"" + w[4] + "\" timebetweenshots=\"" + w[5] + "\">");
            sb.AppendLine("      <damage base=\"" + w[6] + "\" networkplayermod=\"1.0\" networkpedmod=\"1.0\"/>");
            sb.AppendLine("      <physics force=\"" + D((double)w[11]) + "\"/>");
            if ((int)w[7] > 0) sb.AppendLine("      <reload time=\"" + w[7] + "\" fasttime=\"" + w[8] + "\" crouchtime=\"" + w[9] + "\"/>");
            sb.AppendLine("      <aiming accuracy=\"" + D((double)w[10]) + "\"/>");
            sb.AppendLine("      <flags><flag>GUN</flag><flag>CAN_AIM</flag></flags>");
            sb.AppendLine("    </data>");
            sb.AppendLine("    <assets model=\"w_test\" effect=\"muz_pistol\"/>");
            sb.AppendLine("  </weapon>");
        }
        sb.AppendLine("</weaponinfo>");
        return sb.ToString();
    }

    static double Value(object[] w, string key)
    {
        switch (key)
        {
            case "data.targetrange": return (double)w[1];
            case "data.weaponrange": return (double)w[2];
            case "data.clipsize": return (int)w[3];
            case "data.ammomax": return (int)w[4];
            case "data.timebetweenshots": return (int)w[5];
            case "data.damage.base": return (int)w[6];
            case "data.reload.time": return (int)w[7];
            case "data.reload.fasttime": return (int)w[8];
            case "data.reload.crouchtime": return (int)w[9];
            case "data.aiming.accuracy": return (double)w[10];
            case "data.physics.force": return (double)w[11];
        }
        throw new ArgumentException(key);
    }

    static void Put(byte[] buf, int off, uint v) { Buffer.BlockCopy(BitConverter.GetBytes(v), 0, buf, off, 4); }

    static uint Common(Random rng)
    {
        float[] floats = { 0f, 1f, 0.5f, 2f, 10f, 30f, 50f, 100f, 1000f, 25f, 2.5f, 40f, 0.6f };
        int k = rng.Next(100);
        if (k < 45) return 0;
        if (k < 70) return (uint)rng.Next(0, 3100);
        if (k < 85) return Mem.FloatBits(floats[rng.Next(floats.Length)]);
        return (uint)rng.Next() ^ ((uint)rng.Next() << 16);
    }

    static void Noise(byte[] buf, Random rng)
    {
        for (int o = 0; o + 4 <= buf.Length; o += 4) Put(buf, o, Common(rng));
    }

    static int Main()
    {
        Scenario("A: table in exe image, rate as int ms, reload as float seconds", LayoutA, ImageBase + 0x003A1C40, 0x110, true, 1234);
        Scenario("B: table on the heap, rate as float seconds, other offsets", LayoutB, HeapBase + 0x01234560, 0x150, false, 98765);
        Scenario("C: layout A, different noise", LayoutA, ImageBase + 0x00123400, 0x110, true, 4242);
        // Optional sweep: MODMENU_SEEDS=20 dotnet run -c Release
        int extra;
        if (int.TryParse(Environment.GetEnvironmentVariable("MODMENU_SEEDS") ?? "", out extra))
        {
            int[] strides = { 0xE0, 0x110, 0x150, 0x1A0, 0x240 };
            for (int i = 0; i < extra; i++)
            {
                int stride = strides[i % strides.Length];
                bool img = i % 2 == 0;
                long table = (img ? ImageBase : HeapBase) + 0x40000 + 0x1000 * i;
                Scenario("sweep " + i + " stride 0x" + stride.ToString("X"), i % 3 == 0 ? LayoutB : LayoutA, table, stride, img, 1000 + i * 7919);
            }
        }
        return Finish();
    }

    static void Scenario(string title, object[][] layout, long tableBase, int stride, bool inImage, int seed)
    {
        Console.WriteLine("== scenario " + title);
        Layout = layout;
        TableBase = tableBase;
        Stride = stride;
        int failuresBefore = failures;
        Random rng = new Random(seed);
        string xmlPath = Path.Combine(Path.GetTempPath(), "modmenuiv_test_weaponinfo.xml");
        File.WriteAllText(xmlPath, Xml());
        List<WInfo> defs = WeaponXml.Parse(xmlPath);
        Check(defs.Count == Weapons.Length, "parsed " + defs.Count + " weapons, expected " + Weapons.Length);
        Check(defs.Count > 15 && defs[15].TypeId == 18, "RPG maps to type 18");
        Check(defs.Count > 5 && defs[5].Values.ContainsKey("data.reload.time"), "flattened key data.reload.time present");
        Check(WeaponMemory.RoleOf("data.reload.time") == "reload" && WeaponMemory.RoleOf("data.reload.fasttime") == "reloadfast"
              && WeaponMemory.RoleOf("data.clipsize") == "clip" && WeaponMemory.RoleOf("data.timebetweenshots") == "rate"
              && WeaponMemory.RoleOf("data.damage.base") == "damage", "field roles");

        FakeMemory mem = new FakeMemory();
        byte[] exe = mem.AddRegion(ImageBase, 8 << 20, true);
        byte[] heap1 = mem.AddRegion(HeapBase, 48 << 20, false);
        byte[] heap2 = mem.AddRegion(0x20000000, 24 << 20, false);
        Noise(exe, rng);
        Noise(heap1, rng);
        Noise(heap2, rng);
        byte[] image = inImage ? exe : heap1;
        long imageBase = inImage ? ImageBase : HeapBase;

        // the real table
        Dictionary<string, int> offsetOf = new Dictionary<string, int>();
        for (int w = 0; w < Weapons.Length; w++)
        {
            int baseOff = (int)(TableBase - imageBase) + w * Stride;
            for (int o = 0; o < Stride; o += 4) Put(image, baseOff + o, 0);
            Put(image, baseOff, (uint)w);
            foreach (object[] f in Layout)
            {
                string key = (string)f[0];
                int off = (int)f[1];
                int enc = (int)f[2];
                offsetOf[key] = off;
                Put(image, baseOff + off, WeaponXml.EncodeOne(Value(Weapons[w], key), enc));
            }
        }

        // decoys: partial copies of weapon structs (3 fields, wrong spacing) all over the heap
        for (int i = 0; i < 4000; i++)
        {
            object[] w = Weapons[rng.Next(Weapons.Length)];
            int at = rng.Next(0, heap1.Length / 4 - 64) * 4;
            Put(heap1, at, (uint)(int)w[3]);
            Put(heap1, at + 4 + 4 * rng.Next(8), Mem.FloatBits((float)(double)w[2]));
            Put(heap1, at + 40 + 4 * rng.Next(8), (uint)(int)w[5]);
        }
        // decoy: a per-ped weapon slot array {type, ammo, clip}
        for (int i = 0; i < 2000; i++)
        {
            int w = rng.Next(Weapons.Length);
            int at = 0x200000 + i * 12;
            Put(heap2, at, (uint)w);
            Put(heap2, at + 4, (uint)(int)Weapons[w][4]);
            Put(heap2, at + 8, (uint)(int)Weapons[w][3]);
        }

        Mem.Backend = mem;
        WeaponScan job = new WeaponScan();
        job.Defs = defs;
        job.LimitBytes = 1L << 32;
        Stopwatch sw = Stopwatch.StartNew();
        job.Run();
        sw.Stop();
        Console.WriteLine("scan: " + (job.BytesScanned >> 20) + " MB in " + sw.ElapsedMilliseconds + " ms, error=" + (job.Error ?? "none"));
        Check(job.Error == null, "scan error: " + job.Error);
        if (job.Error != null) return;

        Console.Write("layout:");
        foreach (MemField f in job.Layout) Console.Write(" " + f.Key + "@" + f.Rel + "/" + f.Enc + "(" + f.Votes + ")");
        Console.WriteLine();
        Console.WriteLine("found " + job.Found.Count + "/" + defs.Count + " weapons");

        string[] mustHave = { "data.clipsize", "data.timebetweenshots", "data.reload.time", "data.damage.base", "data.weaponrange" };
        foreach (string k in mustHave)
        {
            MemField f = job.Layout.Find(x => x.Key == k);
            Check(f != null, "layout has " + k);
        }
        foreach (MemField f in job.Layout.ToArray())
        {
            object[] spec = Array.Find(Layout, x => (string)x[0] == f.Key);
            Check(spec != null, "layout field " + f.Key + " is a real field");
            if (spec != null) Check((int)spec[2] == f.Enc, f.Key + " encoding " + f.Enc + " expected " + spec[2]);
            else job.Layout.Remove(f);
        }

        // every weapon that has at least 3 non-zero distinctive values must be placed exactly
        int expectFound = 0;
        for (int w = 0; w < defs.Count; w++)
        {
            MemWeapon mw = job.Found.Find(x => x.Info == defs[w]);
            bool shouldFind = (int)Weapons[w][7] > 0 || (int)Weapons[w][5] > 0;
            if (shouldFind) expectFound++;
            if (mw == null) { Check(!shouldFind, "weapon " + defs[w].Name + " not found"); continue; }
            long weaponBase = TableBase + w * Stride;
            foreach (MemField f in job.Layout)
            {
                long expected = weaponBase + offsetOf[f.Key];
                Check(mw.Base + f.Rel == expected, defs[w].Name + "." + f.Key + " at 0x" + (mw.Base + f.Rel).ToString("X") + " expected 0x" + expected.ToString("X"));
            }
        }
        Check(job.Found.Count >= expectFound, "found " + job.Found.Count + " weapons, expected at least " + expectFound);

        // write path: an edit must change only the intended dword
        MemWeapon rpg = job.Found.Find(x => x.Info.TypeId == 18);
        Check(rpg != null, "RPG found");
        if (rpg != null)
        {
            MemField rate = job.Layout.Find(x => WeaponMemory.RoleOf(x.Key) == "rate");
            MemField clip = job.Layout.Find(x => WeaponMemory.RoleOf(x.Key) == "clip");
            Check(rate != null && clip != null, "rate and clip fields in layout");
            if (rate != null && clip != null)
            {
                long rateAddr = rpg.Base + rate.Rel, clipAddr = rpg.Base + clip.Rel;
                object[] rateSpec = Array.Find(Layout, x => (string)x[0] == "data.timebetweenshots");
                Check(rateAddr == TableBase + 15 * Stride + (int)rateSpec[1], "RPG rate address");
                byte[] before = (byte[])image.Clone();
                Check(Mem.WriteU32(rateAddr, WeaponXml.EncodeOne(120, rate.Enc)), "write RPG rate");
                Check(Mem.WriteU32(clipAddr, WeaponXml.EncodeOne(20, clip.Enc)), "write RPG clip");
                int changed = 0;
                for (int i = 0; i < image.Length; i += 4)
                    if (BitConverter.ToUInt32(image, i) != BitConverter.ToUInt32(before, i)) changed++;
                Check(changed == 2, "exactly two dwords changed (got " + changed + ")");
                uint got;
                Check(Mem.ReadU32(rateAddr, out got) && WeaponXml.DecodeOne(got, rate.Enc) == 120, "RPG rate reads back 120");
                Check(WeaponScan.Verify(rpg.Info, job.Layout, rpg.Base) == job.Layout.Count - 2, "verify sees exactly the two edits");
            }
        }

        // encoding round trips
        Check(WeaponXml.DecodeOne(WeaponXml.EncodeOne(1250, 2), 2) == 1250, "seconds encoding round trip");
        Check(WeaponXml.DecodeOne(WeaponXml.EncodeOne(-3, 0), 0) == -3, "int encoding round trip");
        Console.WriteLine(failures == failuresBefore ? "   ok" : "   " + (failures - failuresBefore) + " failure(s)");
    }

    static int Finish()
    {
        Console.WriteLine(failures == 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED");
        return failures == 0 ? 0 : 1;
    }
}
