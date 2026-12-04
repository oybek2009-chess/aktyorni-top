# Ilovani http://localhost:8080 manzilida ochadigan oddiy lokal server.
# Ishga tushirish:  powershell -ExecutionPolicy Bypass -File tools\serve.ps1
param([int]$Port = 8080)
$Root = Split-Path $PSScriptRoot -Parent
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Ilova ochiq: http://localhost:$Port/  (to'xtatish: Ctrl+C)"
try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
        if (-not $path) { $path = 'index.html' }
        $file = [IO.Path]::GetFullPath((Join-Path $Root $path))
        $res = $ctx.Response
        try {
            if ($file.StartsWith($Root) -and (Test-Path $file -PathType Leaf)) {
                $bytes = [IO.File]::ReadAllBytes($file)
                $ext = [IO.Path]::GetExtension($file).ToLowerInvariant()
                $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
                $res.ContentLength64 = $bytes.Length
                if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
            } else {
                $res.StatusCode = 404
            }
        } catch { Write-Host "Xato: $_" }
        try { $res.Close() } catch { }
    }
} finally { $listener.Stop() }
