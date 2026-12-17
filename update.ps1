# Met a jour data\prices.js. Une ligne est ajoutee a l'historique seulement si le prix change ou si le jour change.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$file = Join-Path $PSScriptRoot 'data\prices.js'
$log  = Join-Path $PSScriptRoot 'update.log'
function Log($m) { Add-Content -Path $log -Value ("{0:yyyy-MM-dd HH:mm} {1}" -f (Get-Date), $m) -Encoding UTF8 }
if ((Test-Path $log) -and (Get-Item $log).Length -gt 200KB) { Remove-Item $log }

$F = 'https://flipdeal.fr/prix'
$D = 'https://ledenicheur.fr/product.php?p='
$Z = 'https://zeus-pc.com/benchmark'
# cle = @(url neuf, url occasion, type de cote : modele | categorie)
$sources = [ordered]@{
  'new.cpu'    = @("$Z/cpu-benchmark/amd/benchmark-amd-ryzen-7-9800x3d/", "$F/processeur/ryzen-7-9800x3d", 'modele')
  'new.gpu'    = @("$Z/gpu-benchmark/nvidia/benchmark-geforce-rtx-5080/", "$F/carte-graphique/rtx-5080", 'modele')
  'new.mobo'   = @("${D}14363530", "$F/carte-mere/chipset-b850", 'categorie')
  'new.ram'    = @("${D}12917181", "$F/memoire-ram/ddr5-64-go", 'categorie')
  'new.cooler' = @("${D}14431918", $null, $null)
  'new.ssd'    = @("${D}13885347", "$F/ssd/nvme-2-to", 'categorie')
  'new.ssd2'   = @($null, "$F/ssd/nvme-1-to", 'categorie')
  'old.gpu'    = @("$Z/gpu-benchmark/nvidia/benchmark-geforce-rtx-3080/", "$F/carte-graphique/rtx-3080", 'modele')
  'old.mobo'   = @($null, "$F/carte-mere/chipset-z590", 'categorie')
  'old.ram'    = @($null, "$F/memoire-ram/ddr4-32-go", 'categorie')
  'old.ssd'    = @($null, "$F/ssd/nvme-1-to", 'categorie')
  'old.psu'    = @($null, "$F/alimentation/850-w-gold", 'categorie')
  'old.case'   = @("${D}5918414", $null, $null)
}

$cache = @{}
function Get-Price($url) {
  if (-not $url) { return $null }
  if (-not $cache.ContainsKey($url)) {
    $cache[$url] = $null
    try {
      $wc = New-Object Net.WebClient
      $wc.Encoding = [Text.Encoding]::UTF8
      $wc.Headers['User-Agent'] = 'SetupPriceTracker/1.0'
      $html = $wc.DownloadString($url)
      $v = $null
      if ($url -like '*ledenicheur*') {
        if ($html -match '"lowPrice"\s*:\s*"?([\d\.]+)') { $v = [double]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture) }
      } else {
        $text = [Net.WebUtility]::HtmlDecode($html)
        $e = [string][char]0x20AC
        $re = if ($url -like '*flipdeal*') { 'occasion : ([\d\s]+?)\s*' + $e + ' en prix m' }
              else { ([string][char]0x2248) + '\s*([\d\s]+?)\s*' + $e + '\s*(?:<[^>]+>\s*)*prix neuf' }
        if ($text -match $re) { $v = [double]($Matches[1] -replace '\D', '') }
      }
      if ($v -gt 0) { $cache[$url] = [int][math]::Round($v) } else { Log "prix introuvable : $url" }
    } catch { Log "erreur : $url : $($_.Exception.Message)" }
    Start-Sleep -Milliseconds 700
  }
  return $cache[$url]
}
# Ecarte une valeur aberrante (page changee) : plus de 3x ou moins d'un tiers de la precedente
function Test-Sane($new, $old) { if (-not $new) { return $false }; if (-not $old) { return $true }; return ($new -lt 3 * $old -and $new -gt $old / 3) }

# Prix revendeur par revendeur (fiches ledenicheur) -> data\offers.js
$shops = [ordered]@{
  'new.cpu' = 13951156; 'new.gpu' = 14365140; 'new.mobo' = 14363530; 'new.ram' = 12917181; 'new.cooler' = 14431918
  'new.ssd' = 13885347; 'new.ssd2' = 13149533; 'new.fans' = 14642102; 'new.case' = 14127383; 'old.case' = 5918414
}
try {
  $offersFile = Join-Path $PSScriptRoot 'data\offers.js'
  $previous = $null
  if (Test-Path $offersFile) {
    $t = [IO.File]::ReadAllText($offersFile)
    $previous = $t.Substring($t.IndexOf('{')).TrimEnd().TrimEnd(';') | ConvertFrom-Json
  }
  $items = [ordered]@{}
  $read = 0
  foreach ($key in $shops.Keys) {
    $url = "$D$($shops[$key])"
    try {
      $wc = New-Object Net.WebClient
      $wc.Encoding = [Text.Encoding]::UTF8
      $wc.Headers['User-Agent'] = 'SetupPriceTracker/1.0'
      $html = $wc.DownloadString($url)
      $found = @(); $seen = @{}
      $re = '<a href="(https://ledenicheur\.fr/go-to-shop/[^"]+)"[^>]*data-test="OfferClickoutButton"[^>]*><span class="sr-only">([^<]*)</span>'
      foreach ($m in [regex]::Matches($html, $re)) {
        $text = [Net.WebUtility]::HtmlDecode($m.Groups[2].Value)
        $shop = ($text -split ', ')[0]
        if ($seen[$shop] -or $text -notmatch "([\d\s]+),(\d\d)\s*$([char]0x20AC)\s*$") { continue }
        $seen[$shop] = $true
        $found += [pscustomobject]@{ shop = $shop; price = [double]::Parse((($Matches[1] -replace '\D', '') + '.' + $Matches[2]), [Globalization.CultureInfo]::InvariantCulture); url = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value) }
      }
      $title = if ($html -match '<title[^>]*>([^<]*)') { ([Net.WebUtility]::HtmlDecode($Matches[1]) -split ' - Offres| au meilleur')[0] } else { '' }
      $items[$key] = [pscustomobject]@{ title = $title; url = $url; d = (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss'); offers = @($found | Sort-Object price) }
      $read++
    } catch {
      Log "offres : erreur : $url : $($_.Exception.Message)"
      if ($previous -and $previous.items.$key) { $items[$key] = $previous.items.$key }   # on garde le dernier relevé, avec sa date
    }
    Start-Sleep -Milliseconds 700
  }
  if ($read) {
    $out = [pscustomobject]@{ updated = (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss'); items = $items }
    [IO.File]::WriteAllText("$offersFile.tmp", "window.OFFERS = " + ($out | ConvertTo-Json -Depth 8) + ";`n", (New-Object Text.UTF8Encoding($false)))
    Move-Item -Path "$offersFile.tmp" -Destination $offersFile -Force
    Log "offres ok ($read pieces)"
  }
} catch { Log "offres : echec : $($_.Exception.Message)" }

# Scores medians 3DMark Steel Nomad publies par UL -> data\bench.js (page mise a jour chaque jour : relue une fois par jour)
try {
  $benchFile = Join-Path $PSScriptRoot 'data\bench.js'
  if (-not (Test-Path $benchFile) -or [IO.File]::ReadAllText($benchFile) -notmatch (Get-Date -Format 'yyyy-MM-dd')) {   # une fois par jour
    $wc = New-Object Net.WebClient
    $wc.Encoding = [Text.Encoding]::UTF8
    $wc.Headers['User-Agent'] = 'SetupPriceTracker/1.0'
    $html = $wc.DownloadString('https://benchmarks.ul.com/compare/best-gpus')
    $gpu = [ordered]@{}
    foreach ($name in 'RTX 5080', 'RTX 5090') {
      if ($html -match "review'>NVIDIA GeForce $name</a>[\s\S]*?class='bar-score'>\s*(\d+)") { $gpu[$name] = [int]$Matches[1] }
    }
    if ($gpu.Count -eq 2) {
      $out = [pscustomobject]@{ d = (Get-Date -Format 'yyyy-MM-dd'); gpu = $gpu }
      [IO.File]::WriteAllText($benchFile, "window.BENCH = " + ($out | ConvertTo-Json) + ";`n", (New-Object Text.UTF8Encoding($false)))
      Log 'scores 3DMark ok'
    } else { Log 'scores 3DMark introuvables' }
  }
} catch { Log "scores 3DMark : $($_.Exception.Message)" }

try {
  $raw = [IO.File]::ReadAllText($file)
  $data = $raw.Substring($raw.IndexOf('{')).TrimEnd().TrimEnd(';') | ConvertFrom-Json
  $today = Get-Date -Format 'yyyy-MM-dd'
  $ok = 0
  foreach ($key in $sources.Keys) {
    $item = $data.items.$key
    if (-not $item) { continue }
    $hist = @($item.history)
    $last = if ($hist.Count) { $hist[$hist.Count - 1] } else { $null }
    $n = Get-Price $sources[$key][0]
    $o = Get-Price $sources[$key][1]
    if ($n -or $o) { $ok++ }
    $nv = if (Test-Sane $n $last.n) { $n } else { $last.n }
    if (Test-Sane $o $last.o) { $ov = $o; $kind = $sources[$key][2] } else { $ov = $last.o; $kind = $last.k }
    if ($null -eq $last -and $null -eq $nv -and $null -eq $ov) { continue }
    $entry = [pscustomobject]@{ d = $today; n = $nv; o = $ov; k = $kind }
    if ($last -and $last.d -eq $today -and $last.n -eq $nv -and $last.o -eq $ov) { continue }
    $hist = @($hist) + $entry
    if ($hist.Count -gt 800) { $hist = $hist[($hist.Count - 800)..($hist.Count - 1)] }
    $item.history = @($hist)
  }
  if ($ok -eq 0) { Log 'aucune source joignable, fichier inchange'; exit 1 }
  $data.updated = Get-Date -Format 'yyyy-MM-ddTHH:mm:ss'
  $tmp = "$file.tmp"
  [IO.File]::WriteAllText($tmp, "window.PRICES = " + ($data | ConvertTo-Json -Depth 8) + ";`n", (New-Object Text.UTF8Encoding($false)))
  Move-Item -Path $tmp -Destination $file -Force
  Log "ok ($ok pieces)"
} catch { Log "echec : $($_.Exception.Message)"; exit 1 }
