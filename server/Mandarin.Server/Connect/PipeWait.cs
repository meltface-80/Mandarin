// PipeWait.cs — a wait on Soloist's pipe that ends (bug list item 593). A track played by itself reads the pipe its
// private PulseAudio writes into (SoloistSingle.cs); where PulseAudio writes nothing once the track has stopped, a read
// waited for ever: the track never ended, nothing could stop it, and every Spotify track after it waited behind it and
// was refused. So the pipe is waited on for a while at a time (poll(2)), and only read once something has come.
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace Mandarin.Server.Connect;

/* poll(2): whether the pipe has something to read. */
internal static partial class Libc
{
    [StructLayout(LayoutKind.Sequential)]
    private struct PollFd
    {
        public int Fd;
        public short Events;
        public short Revents;
    }

    private const short PollIn = 0x001;

    [LibraryImport("libc", EntryPoint = "poll", SetLastError = true)]
    private static partial int Poll(ref PollFd fds, nuint count, int timeoutMs);

    /// <summary>
    /// Whether [handle] has something to read, or has been closed by its writer, within [ms] milliseconds: a read of it
    /// then returns at once. False where nothing has come in that time (or the wait was cut short: asked again).
    /// </summary>
    public static bool Readable(SafeFileHandle handle, int ms)
    {
        var fd = new PollFd { Fd = (int)handle.DangerousGetHandle(), Events = PollIn };
        return Poll(ref fd, 1, ms) > 0 && fd.Revents != 0;
    }
}
