<#
Prévia do tour (branch arch/v3-tour) em http://localhost:5174, SEPARADA do app principal.

- Banco, API e frontend próprios (containers boi_tour_*), com banco de dados novo
  (schema.sql + seeds.sql + migrações até 0005_onboarding). O app da porta 5173 e o
  banco principal não são tocados.
- Lê usuário/senha do Postgres do .env da pasta principal (..\Bank_of_ideas\.env).
- Usa os IPs dos containers (o DNS da rede do Docker não respondeu para containers
  avulsos nesta máquina em 2026-12-01).

Uso (PowerShell, nesta pasta ou em qualquer lugar):
  .\docs\onboarding\preview-tour.ps1 up       # liga
  .\docs\onboarding\preview-tour.ps1 down     # desliga (mantém o banco da prévia)
  .\docs\onboarding\preview-tour.ps1 reset    # desliga e apaga o banco da prévia
Depois de ligar, crie o admin da prévia:
  docker exec -it boi_tour_api python -m cli create-admin
#>
param([ValidateSet("up", "down", "reset")][string]$Action = "up")

# PowerShell 5.1 trata stderr de comandos nativos como erro; seguimos e conferimos os códigos de saída.
$ErrorActionPreference = "Continue"
$tour = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$envFile = Join-Path $tour "..\Bank_of_ideas\.env"
$net = "boi_tour_net"
$names = @("boi_tour_frontend", "boi_tour_api", "boi_tour_db")

function Remove-TourContainers {
    foreach ($n in $names) { docker rm -f $n 2>$null | Out-Null }
}

if ($Action -ne "up") {
    Remove-TourContainers
    if ($Action -eq "reset") { docker volume rm boi_tour_pgdata 2>$null | Out-Null }
    Write-Host "Tour preview stopped$(if ($Action -eq 'reset') {' and its database removed'})."
    return
}

$cfg = @{}
Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $k, $v = $line.Split("=", 2); $cfg[$k.Trim()] = $v.Trim()
    }
}

Remove-TourContainers
docker network inspect $net 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { docker network create $net | Out-Null }

docker run -d --name boi_tour_db --network $net `
    -e POSTGRES_USER=$($cfg.DB_USER) -e POSTGRES_PASSWORD=$($cfg.DB_PASSWORD) -e POSTGRES_DB=$($cfg.DB_NAME) `
    -v boi_tour_pgdata:/var/lib/postgresql/data `
    -v "$tour\database\schema.sql:/docker-entrypoint-initdb.d/01_schema.sql" `
    -v "$tour\database\seeds.sql:/docker-entrypoint-initdb.d/02_seeds.sql" `
    postgres:16-alpine | Out-Null
for ($i = 0; $i -lt 60; $i++) {
    docker exec boi_tour_db pg_isready -U $cfg.DB_USER -d $cfg.DB_NAME 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { break }; Start-Sleep -Seconds 1
}
Start-Sleep -Seconds 2
$dbIp = docker inspect boi_tour_db --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'

docker run -d --name boi_tour_api --network $net `
    -e DB_USER=$($cfg.DB_USER) -e DB_PASSWORD=$($cfg.DB_PASSWORD) -e DB_NAME=$($cfg.DB_NAME) `
    -e DB_HOST=$dbIp -e DB_PORT=5432 `
    -e APP_ORIGIN=http://localhost:5174 -e CORS_ORIGINS=http://localhost:5174 `
    -v "$tour\backend\app:/app" bank_of_ideas-api | Out-Null
for ($i = 0; $i -lt 60; $i++) {
    docker exec boi_tour_api python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=2)" 2>$null
    if ($LASTEXITCODE -eq 0) { break }; Start-Sleep -Seconds 2
}
$apiIp = docker inspect boi_tour_api --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'

docker run -d --name boi_tour_frontend --network $net -p 127.0.0.1:5174:5173 `
    -e API_PROXY_TARGET=http://${apiIp}:8000 `
    -v "$tour\frontend:/app" -v /app/node_modules bank_of_ideas-frontend | Out-Null

Write-Host "Tour preview starting at http://localhost:5174 (give Vite a few seconds)."
Write-Host "Create its admin with: docker exec -it boi_tour_api python -m cli create-admin"
