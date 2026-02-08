# Start einfacher HTTP Server mit Node
# Falls Node nicht installiert: `npm install -g http-server` ausführen

Set-Location $PSScriptRoot

# Versuche Python zuerst
try {
    python -m http.server 8000
} catch {
    # Falls Python fehlt: Node http-server
    Write-Host "Python nicht gefunden, versuche http-server..."
    http-server -p 8000
}
