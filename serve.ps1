param([ValidateRange(1024,65535)][int]$Port = 8765)

$address = "http://localhost:$Port/"
$mime = @{
    '/index.html' = 'text/html; charset=utf-8'
    '/styles.css' = 'text/css; charset=utf-8'
    '/bank.js' = 'text/javascript; charset=utf-8'
    '/engine.js' = 'text/javascript; charset=utf-8'
    '/app.js' = 'text/javascript; charset=utf-8'
    '/sw.js' = 'text/javascript; charset=utf-8'
    '/manifest.webmanifest' = 'application/manifest+json'
    '/icon.png' = 'image/png'
    '/icon-512.png' = 'image/png'
    '/cell-hero.jpg' = 'image/jpeg'
}
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($address)
try {
    $listener.Start()
    Write-Host $address
    while ($listener.IsListening) {
        $request = $listener.GetContext()
        $path = $request.Request.Url.AbsolutePath
        if ($path -eq '/') { $path = '/index.html' }
        try {
            if ($mime.ContainsKey($path)) {
                $bytes = [System.IO.File]::ReadAllBytes((Join-Path $PSScriptRoot $path.TrimStart('/')))
                $request.Response.ContentType = $mime[$path]
                $request.Response.ContentLength64 = $bytes.Length
                if ($request.Request.HttpMethod -ne 'HEAD') {
                    $request.Response.OutputStream.Write($bytes, 0, $bytes.Length)
                }
            } else {
                $request.Response.StatusCode = 404
            }
        } catch {
            Write-Warning $_.Exception.Message
        } finally {
            $request.Response.Close()
        }
    }
} finally {
    $listener.Close()
}
