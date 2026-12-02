# Meldet Lautstärke (0-100), Stumm-Zustand und Mikrofon-Stumm-Zustand als JSON-Zeile, sobald sich etwas ändert.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int j();
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, int activationParams, out IAudioEndpointVolume aev); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject { }
public class PxAudio {
  static IAudioEndpointVolume Ep(int flow) {
    var en = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator;
    IMMDevice dev = null; if (en.GetDefaultAudioEndpoint(flow, 1, out dev) != 0 || dev == null) return null;
    IAudioEndpointVolume v = null; Guid iid = typeof(IAudioEndpointVolume).GUID; dev.Activate(ref iid, 23, 0, out v); return v;
  }
  public static string State() {
    string vol = "null", mute = "null", mic = "null";
    try { var o = Ep(0); if (o != null) { float f; bool m; o.GetMasterVolumeLevelScalar(out f); o.GetMute(out m); vol = ((int)Math.Round(f * 100)).ToString(); mute = m ? "true" : "false"; } } catch { }
    try { var i = Ep(1); if (i != null) { bool m; i.GetMute(out m); mic = m ? "true" : "false"; } } catch { }
    return "{\"vol\":" + vol + ",\"mute\":" + mute + ",\"micMute\":" + mic + "}";
  }
}
'@
$last = ''
while ($true) {
  $s = [PxAudio]::State()
  if ($s -ne $last) { $last = $s; [Console]::Out.WriteLine($s); [Console]::Out.Flush() }
  Start-Sleep -Milliseconds 250
}
