# Meldet den Prozessnamen des Vordergrundfensters, sobald er sich ändert (eine Zeile pro Wechsel).
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class FG {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
}
"@
$last = $null
while ($true) {
  $h = [FG]::GetForegroundWindow()
  $procId = [uint32]0
  [void][FG]::GetWindowThreadProcessId($h, [ref]$procId)
  $name = ''
  try { $name = (Get-Process -Id $procId -ErrorAction Stop).ProcessName } catch {}
  if ($name -ne $last) { $last = $name; [Console]::Out.WriteLine($name); [Console]::Out.Flush() }
  Start-Sleep -Milliseconds 600
}
