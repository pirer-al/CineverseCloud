param(
    [string]$MongoUri = $env:MONGODB_URI
)

if (-not $MongoUri) {
    $MongoUri = 'mongodb://localhost:27017'
}

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$feed = Join-Path $projectRoot 'xml/syndication_feed.xml'
$query = Join-Path $projectRoot 'xml/catalogo-para-mongo.xq'
$catalogFile = New-TemporaryFile
$previousCatalogPath = $env:CINEVERSE_CATALOG_JSON

try {
    basex -i $feed -o $catalogFile.FullName $query
    if ($LASTEXITCODE -ne 0) {
        throw 'BaseX no pudo transformar el catálogo XML.'
    }

    $env:CINEVERSE_CATALOG_JSON = $catalogFile.FullName
    mongosh $MongoUri --file (Join-Path $PSScriptRoot 'seed.js')
    if ($LASTEXITCODE -ne 0) {
        throw 'MongoDB no pudo cargar los datos de prueba.'
    }
}
finally {
    $env:CINEVERSE_CATALOG_JSON = $previousCatalogPath
    Remove-Item -LiteralPath $catalogFile.FullName
}
