// The real ScriptHookDotNet API uses System.Windows.Forms.Keys, which .NET 8 on
// Linux doesn't ship. The offline scanner test only needs the enum to exist;
// values match WinForms.
namespace System.Windows.Forms
{
    public enum Keys
    {
        None = 0, Back = 8, Return = 13, ShiftKey = 16, ControlKey = 17, Space = 32,
        Left = 37, Up = 38, Right = 39, Down = 40,
        A = 65, D = 68, E = 69, J = 74, S = 83, W = 87, X = 88,
        NumPad0 = 96, NumPad1 = 97, NumPad2 = 98, NumPad3 = 99, NumPad4 = 100,
        NumPad5 = 101, NumPad6 = 102, NumPad7 = 103, NumPad8 = 104, NumPad9 = 105,
        F4 = 115, LShiftKey = 160, LControlKey = 162
    }
}
