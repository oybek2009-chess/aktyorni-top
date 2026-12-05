# Aktyorlar ma'lumotini Wikidata va Vikipediyadan yig'ib, data/actors.js faylini yaratadi.
# Ishga tushirish:  powershell -ExecutionPolicy Bypass -File tools\build-data.ps1
$ErrorActionPreference = 'Stop'
$UA = 'ActorQuizBuilder/1.0 (educational hobby project)'
$Root = Split-Path $PSScriptRoot -Parent
$Cache = Join-Path $env:TEMP 'aktyor-quiz-cache'
New-Item -ItemType Directory -Force $Cache | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding $false
$ActorOcc = 'wd:Q33999 wd:Q10800557 wd:Q10798782 wd:Q2405480'
$Target = 240   # saralashda olinadigan nomzodlar (filtrdan keyin $Final qoladi)
$Final = 120
# Rasmi yaroqsiz deb qo'lda belgilangan aktyorlar (tools/exclude-photos.txt)
$ExcludePhotos = @{}
foreach ($l in [IO.File]::ReadAllLines((Join-Path $PSScriptRoot 'exclude-photos.txt'), [Text.Encoding]::UTF8)) { if ($l -match '^(Q[0-9]+)') { $ExcludePhotos[$Matches[1]] = 1 } }
# Bir nechta rasmi bor aktyorlar uchun qo'lda tanlangan eng aniq rasm (tools/photo-override.txt: ID <TAB> rasm manzili)
$PhotoOverride = @{}
$PhotoCredit = @{}
$ovFile = Join-Path $PSScriptRoot 'photo-override.txt'
if (Test-Path $ovFile) { foreach ($l in [IO.File]::ReadAllLines($ovFile, [Text.Encoding]::UTF8)) { if ($l -match '^(Q[0-9]+)\t(https://\S+|img/\S+)') {
    $PhotoOverride[$Matches[1]] = $Matches[2]
    # muallif / litsenziya / Commons fayli (CC BY-SA talabiga ko'ra rasm ostida ko'rsatiladi)
    $p = $l -split "`t"; if ($p.Count -ge 5) { $PhotoCredit[$Matches[1]] = [ordered]@{ by = $p[2]; lic = $p[3]; file = $p[4] } }
} } }
$MinBirth = 1960   # faqat zamonaviy aktyorlar: shu yildan keyin tug'ilgan va hayot bo'lganlar
$MinLastFilm = 2005   # oxirgi filmi shu yildan keyin chiqqan bo'lishi kerak
$md5 = [System.Security.Cryptography.MD5]::Create()

function Get-Key([string]$s) {
    ([BitConverter]::ToString($md5.ComputeHash($utf8.GetBytes($s))) -replace '-', '').Substring(0, 12)
}
function Enc([string]$s) { [Uri]::EscapeDataString($s) }
function QidOf([string]$uri) { if ($uri) { ($uri -split '/')[-1] } else { $null } }

# Wikidata'ning QLever serveri: og'ir so'rovlarni ham tez bajaradi (rasmiy server timeout beradi)
$Endpoint = 'https://qlever.dev/api/wikidata'
$Prefixes = @"
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX psv: <http://www.wikidata.org/prop/statement/value/>
PREFIX psn: <http://www.wikidata.org/prop/statement/value-normalized/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>

"@

function Get-Sparql([string]$query) {
    $query = $Prefixes + $query
    $out = Join-Path $Cache ("sparql-" + (Get-Key $query) + ".csv")
    if (-not (Test-Path $out)) {
        $qf = Join-Path $Cache 'q.rq'
        [IO.File]::WriteAllText($qf, $query, $utf8)
        $ok = $false
        for ($try = 1; $try -le 4 -and -not $ok; $try++) {
            & curl.exe -s -f --max-time 90 -A $UA -H 'Accept: text/csv' --data-urlencode "query@$qf" -L -o "$out.tmp" $Endpoint
            if ($LASTEXITCODE -eq 0) { Move-Item "$out.tmp" $out -Force; $ok = $true }
            else { Write-Host "  SPARQL retry $try (curl $LASTEXITCODE)"; Start-Sleep -Seconds (10 * $try) }
        }
        if (-not $ok) { throw "SPARQL failed" }
    }
    @(Import-Csv $out -Encoding UTF8)
}

function Get-Wiki([string]$lang, [string]$query) {
    $out = Join-Path $Cache ("wiki-$lang-" + (Get-Key $query) + ".json")
    if (-not (Test-Path $out)) {
        $url = "https://$lang.wikipedia.org/w/api.php?format=json&formatversion=2&$query"
        $ok = $false
        for ($try = 1; $try -le 3 -and -not $ok; $try++) {
            Start-Sleep -Milliseconds 800
            $code = & curl.exe -s --max-time 60 -A $UA -o $out -w '%{http_code}' $url
            if ($LASTEXITCODE -eq 0 -and $code -eq '200') { $ok = $true }
            else { Write-Host "  wiki retry $try (http $code)"; Start-Sleep -Seconds (5 * $try) }
        }
        if (-not $ok) { Write-Host "  wiki o'tkazib yuborildi: $url"; if (Test-Path $out) { Remove-Item $out }; return $null }
    }
    Get-Content $out -Raw -Encoding UTF8 | ConvertFrom-Json
}

function Batches($items, [int]$size) {
    $list = @($items)
    for ($i = 0; $i -lt $list.Count; $i += $size) { , @($list[$i..([Math]::Min($i + $size, $list.Count) - 1)]) }
}
function Values($qids) { ($qids | ForEach-Object { "wd:$_" }) -join ' ' }

# ---------- Kirill -> lotin (o'zbek) ----------
$Tr = @{
    'а'='a';'б'='b';'в'='v';'г'='g';'д'='d';'е'='e';'ё'='yo';'ж'='j';'з'='z';'и'='i';'й'='y';'к'='k';'л'='l';'м'='m';'н'='n';'о'='o';'п'='p';'р'='r';'с'='s';'т'='t';'у'='u';'ф'='f';'х'='x';'ц'='ts';'ч'='ch';'ш'='sh';'щ'='sh';'ъ'='ʼ';'ы'='i';'ь'='';'э'='e';'ю'='yu';'я'='ya';'ў'='oʻ';'қ'='q';'ғ'='gʻ';'ҳ'='h'
}
function Translit([string]$s) {
    if (-not $s -or $s -notmatch '[Ѐ-ӿ]') { return $s }
    $sb = New-Object System.Text.StringBuilder
    $prevLetter = $false
    foreach ($ch in $s.ToCharArray()) {
        $lo = [string]$ch
        $lower = $lo.ToLowerInvariant()
        if ($Tr.ContainsKey($lower)) {
            $t = $Tr[$lower]
            if ($lower -eq 'е' -and -not $prevLetter) { $t = 'ye' }
            if ($lo -cne $lower -and $t.Length -gt 0) { $t = $t.Substring(0, 1).ToUpperInvariant() + $t.Substring(1) }
            [void]$sb.Append($t); $prevLetter = $true
        } else { [void]$sb.Append($lo); $prevLetter = [char]::IsLetter($ch) }
    }
    $sb.ToString()
}

# ---------- Wikidata so'rovlari ----------
function Get-Films($qids) {
    $q = @"
SELECT ?p ?f ?fs (MIN(YEAR(?fd)) AS ?y) (SAMPLE(?fe) AS ?tEn) (SAMPLE(?fu) AS ?tUz) (SAMPLE(?fr) AS ?tRu) WHERE {
  VALUES ?p { $(Values $qids) }
  VALUES ?ft { wd:Q11424 wd:Q5398426 wd:Q506240 }
  ?f wdt:P161 ?p; wdt:P31 ?ft; wikibase:sitelinks ?fs.
  OPTIONAL { ?f wdt:P577 ?fd }
  OPTIONAL { ?f rdfs:label ?fe FILTER(LANG(?fe)="en") }
  OPTIONAL { ?f rdfs:label ?fu FILTER(LANG(?fu)="uz") }
  OPTIONAL { ?f rdfs:label ?fr FILTER(LANG(?fr)="ru") }
} GROUP BY ?p ?f ?fs
"@
    Get-Sparql $q
}

function Get-Details($qids) {
    $q = @"
SELECT ?p (SAMPLE(?g) AS ?gender) (SAMPLE(?b) AS ?birth) (MAX(?bpr) AS ?bprec) (SAMPLE(?d) AS ?death) (MAX(?h) AS ?height)
  (MIN(?ws) AS ?start) (GROUP_CONCAT(DISTINCT STR(?img); separator="|") AS ?image) (SAMPLE(?en) AS ?nameEn) (SAMPLE(?uz) AS ?nameUz) (SAMPLE(?ru) AS ?nameRu)
  (SAMPLE(?ed) AS ?descEn) (SAMPLE(?ud) AS ?descUz) (SAMPLE(?rd) AS ?descRu) (SAMPLE(?bpn) AS ?birthPlace)
  (GROUP_CONCAT(DISTINCT ?cn; separator=", ") AS ?country)
  (SAMPLE(?ew) AS ?enwiki) (SAMPLE(?uw) AS ?uzwiki) (SAMPLE(?rw) AS ?ruwiki) (SAMPLE(?s) AS ?sl)
WHERE {
  VALUES ?p { $(Values $qids) }
  ?p wdt:P31 wd:Q5; wikibase:sitelinks ?s.
  OPTIONAL { ?p wdt:P21 ?g }
  OPTIONAL { ?p p:P569/psv:P569 ?bv. ?bv wikibase:timeValue ?b; wikibase:timePrecision ?bpr. }
  OPTIONAL { ?p wdt:P570 ?d }
  OPTIONAL { ?p p:P2048/psn:P2048/wikibase:quantityAmount ?h }
  OPTIONAL { ?p wdt:P2031 ?ws }
  OPTIONAL { ?p wdt:P18 ?img }
  OPTIONAL { ?p rdfs:label ?en FILTER(LANG(?en)="en") }
  OPTIONAL { ?p rdfs:label ?uz FILTER(LANG(?uz)="uz") }
  OPTIONAL { ?p rdfs:label ?ru FILTER(LANG(?ru)="ru") }
  OPTIONAL { ?p schema:description ?ed FILTER(LANG(?ed)="en") }
  OPTIONAL { ?p schema:description ?ud FILTER(LANG(?ud)="uz") }
  OPTIONAL { ?p schema:description ?rd FILTER(LANG(?rd)="ru") }
  OPTIONAL { ?p wdt:P19 ?bpl.
    OPTIONAL { ?bpl rdfs:label ?bpu FILTER(LANG(?bpu)="uz") }
    OPTIONAL { ?bpl rdfs:label ?bpe FILTER(LANG(?bpe)="en") }
    BIND(COALESCE(?bpu, ?bpe) AS ?bpn) }
  OPTIONAL { ?p wdt:P27 ?cc.
    OPTIONAL { ?cc rdfs:label ?cu FILTER(LANG(?cu)="uz") }
    OPTIONAL { ?cc rdfs:label ?ce FILTER(LANG(?ce)="en") }
    BIND(COALESCE(?cu, ?ce) AS ?cn) }
  OPTIONAL { ?ea schema:about ?p; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?ew }
  OPTIONAL { ?ua schema:about ?p; schema:isPartOf <https://uz.wikipedia.org/>; schema:name ?uw }
  OPTIONAL { ?ra schema:about ?p; schema:isPartOf <https://ru.wikipedia.org/>; schema:name ?rw }
} GROUP BY ?p
"@
    Get-Sparql $q
}

function Get-Awards($qids) {
    $q = @"
SELECT ?p (COUNT(DISTINCT ?a) AS ?n) (GROUP_CONCAT(DISTINCT ?al; separator="|") AS ?names) WHERE {
  VALUES ?p { $(Values $qids) }
  ?p wdt:P166 ?a.
  OPTIONAL { ?a rdfs:label ?alu FILTER(LANG(?alu)="uz") }
  OPTIONAL { ?a rdfs:label ?ale FILTER(LANG(?ale)="en") }
  BIND(COALESCE(?alu, ?ale) AS ?al)
} GROUP BY ?p
"@
    Get-Sparql $q
}

# ---------- 1. Nomzodlar ----------
Write-Host 'Hollywood nomzodlari...'
$hwCand = Get-Sparql @"
SELECT ?p (MAX(?s) AS ?sl) (MIN(YEAR(?b)) AS ?by) WHERE {
  VALUES ?occ { $ActorOcc }
  ?p wdt:P106 ?occ; wdt:P27 wd:Q30; wdt:P18 ?img; wikibase:sitelinks ?s; wdt:P569 ?b.
  FILTER NOT EXISTS { ?p wdt:P106 wd:Q82955 }
  FILTER(?s >= 40 && YEAR(?b) >= 1960)
  FILTER NOT EXISTS { ?p wdt:P570 ?dd }
} GROUP BY ?p ORDER BY DESC(?sl) LIMIT 600
"@
Write-Host "  $($hwCand.Count)"

Write-Host 'Xalqaro nomzodlar...'
$intCand = Get-Sparql @"
SELECT ?p (MAX(?s) AS ?sl) (SAMPLE(?c) AS ?country) (MIN(YEAR(?b)) AS ?by) WHERE {
  ?p wdt:P106 wd:Q10800557; wdt:P18 ?img; wikibase:sitelinks ?s; wdt:P27 ?c; wdt:P569 ?b.
  FILTER(?s >= 30 && YEAR(?b) >= 1960)
  FILTER NOT EXISTS { ?p wdt:P570 ?dd }
  FILTER NOT EXISTS { ?p wdt:P27 wd:Q30 }
  FILTER NOT EXISTS { ?p wdt:P106 wd:Q82955 }
  FILTER(?c NOT IN (wd:Q265, wd:Q484245))
} GROUP BY ?p ORDER BY DESC(?sl) LIMIT 4000
"@
Write-Host "  $($intCand.Count)"

Write-Host "O'zbek nomzodlari..."
$uzSet = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($r in (Get-Sparql @"
SELECT DISTINCT ?p WHERE {
  VALUES ?occ { $ActorOcc }
  VALUES ?c { wd:Q265 wd:Q484245 }
  ?p wdt:P106 ?occ; wdt:P27 ?c.
}
"@)) { [void]$uzSet.Add((QidOf $r.p)) }
Write-Host "  wikidata: $($uzSet.Count)"

$seenCats = @{}
$uzWeak = New-Object 'System.Collections.Generic.HashSet[string]'   # faqat "xalq artisti" toifasidan: aktyorligi alohida tekshiriladi
function Add-Category([string]$lang, [string]$title, [int]$depth, [switch]$Weak) {
    if ($Weak) {
        $before = New-Object 'System.Collections.Generic.HashSet[string]' (, [string[]]@($uzSet))
        Add-Category $lang $title $depth
        foreach ($q in @($uzSet)) { if (-not $before.Contains($q)) { [void]$uzWeak.Add($q) } }
        return
    }
    if ($seenCats.ContainsKey("$lang|$title")) { return }
    $seenCats["$lang|$title"] = 1
    $cont = ''
    do {
        $r = Get-Wiki $lang ("action=query&generator=categorymembers&gcmtitle=$(Enc $title)&gcmlimit=500&gcmtype=page%7Csubcat&prop=pageprops&ppprop=wikibase_item" + $cont)
        foreach ($pg in @($r.query.pages)) {
            if ($pg.ns -eq 14) { if ($depth -gt 0) { Add-Category $lang $pg.title ($depth - 1) } }
            elseif ($pg.ns -eq 0 -and $pg.pageprops -and $pg.pageprops.wikibase_item) { [void]$uzSet.Add($pg.pageprops.wikibase_item) }
        }
        $cont = ''
        if ($r.continue -and $r.continue.gcmcontinue) { $cont = "&gcmcontinue=$(Enc $r.continue.gcmcontinue)&continue=$(Enc $r.continue.continue)" }
    } while ($cont)
}
Add-Category 'ru' 'Категория:Актёры Узбекистана' 1
Add-Category 'ru' 'Категория:Актрисы Узбекистана' 1
Add-Category 'uz' 'Turkum:Oʻzbekistonlik aktyorlar' 1
Add-Category 'uz' 'Turkum:Oʻzbekistonlik aktrisalar' 1

# Ishonchli o'zbek manbalari: o'zbek filmlarida o'ynaganlar va internetdan o'rganilgan mashhur aktyorlar ro'yxati
$uzStrong = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($r in (Get-Sparql @"
SELECT DISTINCT ?p WHERE { ?f wdt:P495 wd:Q265; wdt:P161 ?p. ?p wdt:P31 wd:Q5. }
"@)) { $q = QidOf $r.p; [void]$uzSet.Add($q); [void]$uzStrong.Add($q) }
Write-Host "  o'zbek filmlari aktyorlari: $($uzStrong.Count)"

$researchFile = Join-Path $PSScriptRoot 'uz-actors.txt'
if (Test-Path $researchFile) {
    $found = 0
    foreach ($l in [IO.File]::ReadAllLines($researchFile, [Text.Encoding]::UTF8)) {
        if ($l -match '^\s*#' -or $l -notmatch '\|') { continue }
        $p = @($l -split '\|' | ForEach-Object { $_.Trim() })
        $hit = $null
        foreach ($try in @(@('uz', $p[0]), @('ru', $p[1]), @('en', $p[0]))) {
            if ($hit -or -not $try[1] -or $try[1] -eq '-') { continue }
            $url = "https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&type=item&limit=7&language=$($try[0])&uselang=$($try[0])&search=" + (Enc $try[1])
            $out = Join-Path $Cache ("wds-" + (Get-Key $url) + ".json")
            $j = $null
            for ($t = 1; $t -le 4 -and -not $j; $t++) {
                if (-not (Test-Path $out)) { Start-Sleep -Milliseconds 1500; & curl.exe -s --max-time 30 -A $UA -o $out $url }
                try { $j = Get-Content $out -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Remove-Item $out -ErrorAction SilentlyContinue; Start-Sleep -Seconds (5 * $t) }
            }
            if (-not $j) { continue }
            foreach ($s in @($j.search)) { if ("$($s.description)" -match 'akt[yi]?or|aktrisa|актёр|актер|актриса|actor|actress|xonanda|певец|певица|singer') { $hit = $s.id; break } }
        }
        if ($hit) { [void]$uzSet.Add($hit); [void]$uzStrong.Add($hit); $found++ }
        else { Write-Host "  topilmadi: $($p[0])" }
    }
    Write-Host "  o'rganilgan ro'yxatdan topildi: $found"
}
# Qo'lda tanlangan mashhur aktyorlar (uz-extra.txt) — har doim nomzod, aktyor filtridan o'tadi
$uzForce = New-Object 'System.Collections.Generic.HashSet[string]'
$uzGender = @{}   # Wikidata'da jinsi yozilmaganlar uchun (uz-extra.txt: ID <TAB> m|f <TAB> izoh)
$extraFile = Join-Path $PSScriptRoot 'uz-extra.txt'
if (Test-Path $extraFile) { foreach ($l in Get-Content $extraFile -Encoding UTF8) { if ($l -match '^(Q[0-9]+)(\t([mf])\t)?') { if ($Matches[3]) { $uzGender[$Matches[1]] = $Matches[3] }; [void]$uzForce.Add($Matches[1]); [void]$uzSet.Add($Matches[1]); [void]$uzStrong.Add($Matches[1]) } } }
# Foydalanuvchining "TOP o'zbek aktyorlari" ro'yxati (uz-top.txt) — afsonaviy aktyorlar ham kiradi: yosh/hayotlik chegarasi qo'llanmaydi
$uzLegend = New-Object 'System.Collections.Generic.HashSet[string]'
$topFile = Join-Path $PSScriptRoot 'uz-top.txt'
if (Test-Path $topFile) { foreach ($l in Get-Content $topFile -Encoding UTF8) { if ($l -match '^(Q[0-9]+)(\t([mf])\t)?') { if ($Matches[3]) { $uzGender[$Matches[1]] = $Matches[3] }; [void]$uzLegend.Add($Matches[1]); [void]$uzForce.Add($Matches[1]); [void]$uzSet.Add($Matches[1]); [void]$uzStrong.Add($Matches[1]) } } }
foreach ($q in $uzStrong) { [void]$uzWeak.Remove($q) }
foreach ($c in 'Категория:Народные артисты Узбекистана', 'Категория:Заслуженные артисты Узбекистана',
               'Категория:Народные артисты Узбекской ССР', 'Категория:Заслуженные артисты Узбекской ССР') { Add-Category 'ru' $c 0 -Weak }
foreach ($c in 'Turkum:Oʻzbekiston xalq artistlari', 'Turkum:Oʻzbekistonda xizmat koʻrsatgan artistlar') { Add-Category 'uz' $c 0 -Weak }
Write-Host "  wikidata + vikipediya: $($uzSet.Count) (shundan tekshiriladigan: $($uzWeak.Count))"

# ---------- 2. Filmlar bo'yicha saralash ----------
$filmsBy = @{}
function Load-Films($qids) {
    foreach ($row in (Get-Films $qids)) {
        $id = QidOf $row.p
        if (-not $filmsBy.ContainsKey($id)) { $filmsBy[$id] = New-Object System.Collections.ArrayList }
        [void]$filmsBy[$id].Add($row)
    }
    foreach ($id in $qids) { if (-not $filmsBy.ContainsKey($id)) { $filmsBy[$id] = New-Object System.Collections.ArrayList } }
}

function Pick($cands, [int]$minFilms, [int]$countryCap) {
    $picked = New-Object System.Collections.ArrayList
    $perCountry = @{}
    $ordered = @($cands | Where-Object { [int]$_.by -ge $MinBirth } | ForEach-Object {
        [pscustomobject]@{ id = (QidOf $_.p); sl = [int]$_.sl; country = $_.country } })
    $i = 0
    while ($picked.Count -lt $Target -and $i -lt $ordered.Count) {
        $chunk = @($ordered[$i..([Math]::Min($i + 60, $ordered.Count) - 1)])
        $chunk = @($chunk | Where-Object {
            -not $countryCap -or -not $perCountry.ContainsKey($_.country) -or $perCountry[$_.country] -lt $countryCap })
        if ($chunk.Count) { Load-Films ($chunk | ForEach-Object { $_.id }) }
        foreach ($c in $chunk) {
            if ($picked.Count -ge $Target) { break }
            if ($countryCap) {
                $n = 0; if ($perCountry.ContainsKey($c.country)) { $n = $perCountry[$c.country] }
                if ($n -ge $countryCap) { continue }
            }
            if ($filmsBy[$c.id].Count -ge $minFilms) {
                [void]$picked.Add($c.id)
                if ($countryCap) { $perCountry[$c.country] = 1 + $(if ($perCountry.ContainsKey($c.country)) { $perCountry[$c.country] } else { 0 }) }
            }
        }
        $i += 60
    }
    , $picked
}

Write-Host 'Hollywood saralash...'
$hwIds = Pick $hwCand 15 0
Write-Host "  $($hwIds.Count)"
Write-Host 'Xalqaro saralash...'
$hwSet = @{}; foreach ($x in $hwIds) { $hwSet[$x] = 1 }
$intIds = Pick ($intCand | Where-Object { -not $hwSet.ContainsKey((QidOf $_.p)) }) 6 14
Write-Host "  $($intIds.Count)"

$uzIds = @($uzSet | Where-Object { -not $hwSet.ContainsKey($_) -and $intIds -notcontains $_ })
foreach ($b in @(Batches $uzIds 60)) { Load-Films $b }

# ---------- 3. Batafsil ma'lumot ----------
$details = @{}; $awards = @{}
$all = @($hwIds) + @($intIds) + @($uzIds)
Write-Host "Batafsil ma'lumot: $($all.Count) kishi..."
foreach ($b in @(Batches $all 50)) {
    foreach ($r in (Get-Details $b)) { $details[(QidOf $r.p)] = $r }
    foreach ($r in (Get-Awards $b)) { $awards[(QidOf $r.p)] = $r }
}

# Kasb belgilari: aktyormi, kattalar filmi aktyorimi (bunday odamlar ilovaga kiritilmaydi)
$occFlags = @{}
foreach ($b in @(Batches $all 100)) {
    foreach ($r in (Get-Sparql @"
SELECT ?p (MAX(IF(?o IN ($($ActorOcc -replace ' ', ', ')), 1, 0)) AS ?act) (MAX(IF(?o IN (wd:Q488111), 1, 0)) AS ?adult) WHERE {
  VALUES ?p { $(Values $b) }
  ?p wdt:P106 ?o.
} GROUP BY ?p
"@)) { $occFlags[(QidOf $r.p)] = $r }
}

# O'zbek aktyorlari uchun rasm: Wikidata'da bo'lmasa Vikipediyadan
$wikiImg = @{}
foreach ($lang in @('uz', 'ru', 'en')) {
    $need = @($uzIds | Where-Object { $details.ContainsKey($_) -and -not $details[$_].image -and -not $wikiImg.ContainsKey($_) -and $details[$_]."${lang}wiki" })
    foreach ($b in @(Batches $need 20)) {
        $byTitle = @{}
        foreach ($id in $b) { $byTitle[$details[$id]."${lang}wiki"] = $id }
        $titles = ($b | ForEach-Object { $details[$_]."${lang}wiki" }) -join '|'
        $r = Get-Wiki $lang ("action=query&prop=pageimages&piprop=thumbnail&pithumbsize=500&pilicense=any&redirects=1&titles=" + (Enc $titles))
        $map = @{}
        foreach ($n in @($r.query.normalized) + @($r.query.redirects)) { if ($n) { $map[$n.to] = $n.from } }
        foreach ($pg in @($r.query.pages)) {
            if (-not $pg.thumbnail) { continue }
            $t = $pg.title
            while (-not $byTitle.ContainsKey($t) -and $map.ContainsKey($t)) { $t = $map[$t] }
            if ($byTitle.ContainsKey($t)) { $wikiImg[$byTitle[$t]] = $pg.thumbnail.source }
        }
    }
}

# ---------- 4. Yig'ish ----------
function DateOnly([string]$v) { if ($v -match '^(-?\d{4})-(\d\d)-(\d\d)') { "$($Matches[1])-$($Matches[2])-$($Matches[3])" } else { $null } }

# Asosiy kasbi aktyormi? Tavsifdagi birinchi kasb aktyor bo'lishi kerak (qo'shiqchi, rejissyor va h.k. emas).
$ActorWord = 'actor|actress|актёр|актер|актриса|aktyor|aktrisa'
$OtherWord = 'singer|songwriter|musician|rapper|guitarist|composer|filmmaker|director|producer|politician|model|gymnast|athlete|footballer|wrestler|boxer|scientist|biologist|physicist|writer|author|poet|journalist|presenter|youtuber|dancer|businessman|businesswoman|певец|певица|музыкант|композитор|режисс|продюсер|политик|гимнаст|спортсмен|писатель|поэт|журналист|телеведущ|танцовщ|модель|xonanda|qoʻshiqchi|rejissyor|bastakor'
function Test-IsActor($d, [string]$cat, [bool]$weak, [bool]$hasActorOcc) {
    $order = if ($cat -eq 'uz') { @($d.descRu, $d.descUz, $d.descEn) } else { @($d.descEn, $d.descRu, $d.descUz) }
    $desc = @($order | Where-Object { $_ })
    if (-not $desc.Count) { return (-not $weak -or $hasActorOcc) }
    $s = $desc[0].ToLowerInvariant()
    $a = [regex]::Match($s, $ActorWord)
    if (-not $a.Success) { return $false }
    $o = [regex]::Match($s, $OtherWord)
    -not $o.Success -or $a.Index -lt $o.Index
}

# Commons faylining 500px kichik nusxasiga to'g'ridan-to'g'ri manzil (Special:FilePath redirectisiz)
function Get-CommonsThumb([string]$filePathUrl) {
    $file = [Uri]::UnescapeDataString(($filePathUrl -split 'Special:FilePath/')[-1]) -replace ' ', '_'
    $h = ([BitConverter]::ToString($md5.ComputeHash($utf8.GetBytes($file))) -replace '-', '').ToLowerInvariant()
    $enc = [Uri]::EscapeDataString($file)
    $ext = if ($file -match '(\.[A-Za-z0-9]+)$') { $Matches[1].ToLowerInvariant() } else { '' }
    $thumbName = if ($ext -eq '.svg') { "500px-$enc.png" } elseif ($ext -in '.tif', '.tiff') { "lossy-page1-500px-$enc.jpg" } else { "500px-$enc" }
    "https://upload.wikimedia.org/wikipedia/commons/thumb/$($h[0])/$($h.Substring(0, 2))/$enc/$thumbName"
}

# Rasm haqiqatan ochilishini tekshiradi (natija keshlanadi)
$imgCheckFile = Join-Path $Cache 'image-check.txt'
$imgOk = @{}
if (Test-Path $imgCheckFile) { foreach ($l in [IO.File]::ReadAllLines($imgCheckFile, $utf8)) { $p = $l -split "`t"; if ($p.Count -eq 2 -and $p[0] -match '^(200|404)$') { $imgOk[$p[1]] = ($p[0] -eq '200') } } }
function Test-Image([string]$url) {
    if ($imgOk.ContainsKey($url)) { return $imgOk[$url] }
    $code = '000'
    for ($try = 1; $try -le 2; $try++) {
        Start-Sleep -Milliseconds 700
        $code = & curl.exe -s -o NUL -r 0-1023 --max-time 30 -A $UA -w '%{http_code}' $url
        if ($code -ne '000' -and $code -notmatch '^5') { break }
        Start-Sleep -Seconds 3
    }
    if ($code -eq '206') { $code = '200' }
    # Faqat aniq "topilmadi" bo'lsa chiqaramiz; vaqtincha cheklov (429) bo'lsa rasmni qoldiramiz
    $ok = ($code -ne '404' -and $code -ne '400' -and $code -ne '403')
    $imgOk[$url] = $ok
    [IO.File]::AppendAllText($imgCheckFile, "$code`t$url`n", $utf8)
    $ok
}

# Ismni so'zlarga ajratadi: qavslar, "Familiya, Ism" verguli, otasining ismi (…vich/…vna, o'g'li/qizi) olib tashlanadi
function Split-Name([string]$s) {
    if (-not $s) { return @() }
    $s = ($s -replace '\s*\(.*?\)\s*', ' ').Trim()
    if ($s -match '^([^,]+),\s*(.+)$') { $s = "$($Matches[2]) $($Matches[1])" }
    $w = @((Translit $s).Trim() -split '\s+' | Where-Object { $_ })
    $k = [Array]::FindIndex([string[]]$w, [Predicate[string]] { param($x) $x -match '^(qizi|o.g.li)$' })
    if ($k -ge 1) {
        $drop = @($k); if ($k -ge 2) { $drop += ($k - 1) }
        $w = @(for ($i = 0; $i -lt $w.Count; $i++) { if ($drop -notcontains $i) { $w[$i] } })
    }
    if ($w.Count -ge 3) { $w = @($w | Where-Object { $_ -notmatch '(vich|vna)$' }) }
    , $w
}
function Similar([string]$a, [string]$b) {
    $a = ($a.ToLowerInvariant() -replace '[ʻʼ‘’''`]', ''); $b = ($b.ToLowerInvariant() -replace '[ʻʼ‘’''`]', '')
    $n = [Math]::Min(3, [Math]::Min($a.Length, $b.Length))
    $n -gt 0 -and $a.Substring(0, $n) -eq $b.Substring(0, $n)
}

function Build-Actor([string]$id, [string]$cat) {
    if (-not $details.ContainsKey($id)) { return $null }
    $d = $details[$id]
    $flags = $occFlags[$id]
    if ($flags -and $flags.adult -eq '1') { return $null }
    if ($ExcludePhotos.ContainsKey($id)) { return $null }
    # O'zbek filmlarida rol o'ynagan (yoki o'rganilgan ro'yxatdagi) qo'shiqchi-aktyorlar ham qabul qilinadi, sportchilar emas
    $strongUz = ($cat -eq 'uz' -and $uzForce.Contains($id)) -or ($cat -eq 'uz' -and $uzStrong.Contains($id) -and "$($d.descRu) $($d.descEn)" -notmatch 'бодибилд|спортсмен|bodybuild|athlete|продюсер|режиссёр|director')
    if (-not $strongUz -and -not (Test-IsActor $d $cat ($uzWeak.Contains($id)) ($flags -and $flags.act -eq '1'))) { return $null }
    $img = $null
    $commons = @("$($d.image)" -split '\|' | Where-Object { $_ } | Sort-Object)
    if ($PhotoOverride.ContainsKey($id)) { $img = $PhotoOverride[$id] }
    elseif ($commons.Count) { $img = Get-CommonsThumb $commons[0] }
    elseif ($wikiImg.ContainsKey($id)) { $img = $wikiImg[$id] }
    if (-not $img) { return $null }

    if ($cat -eq 'uz') {
        # Faqat taniqli o'zimizning aktyorlar: o'zbekcha Vikipediya maqolasi bor, kamida 2 tilda maqolasi bor,
        # boshqa davlat (Rossiya, AQSh, Koreya...) fuqarosi emas, tavsifida vafot sanasi yo'q
        if (-not $uzStrong.Contains($id) -and (-not $d.uzwiki -or [int]$d.sl -lt 2)) { return $null }
        $foreign = $d.country -match 'Rossiya|Amerika|Koreya|Qozog|Ukraina|Isroil|Germaniya|Turkiya'
        if ($uzStrong.Contains($id)) {
            # boshqa davlat bilan birga O'zbekiston ham ko'rsatilgan bo'lsa qoladi (masalan Farhod Mahmudov)
            if ($foreign -and $d.country -notmatch 'O.zbek' -and -not $uzLegend.Contains($id)) { return $null }
        } elseif ($d.country -notmatch 'O.zbek' -or $foreign) { return $null }
        if ($d.descUz -match '—\s*\d{4}-yil' -and -not $uzLegend.Contains($id)) { return $null }
        # "xalq artisti" toifasidan kelganlar O'zbekistonga bog'liq bo'lishi shart
        if ($uzWeak.Contains($id) -and "$($d.country) $($d.descRu) $($d.descEn) $($d.descUz)" -notmatch 'O.zbek|узбек|uzbek') { return $null }
        $uzParts = @(Split-Name $d.nameUz)
        $ruParts = @(Split-Name $d.nameRu)
        $parts = if ($uzParts.Count -ge 2 -or ($uzParts.Count -eq 1 -and $ruParts.Count -lt 2)) { $uzParts } else { $ruParts }
        if (-not $parts.Count) { $parts = @(Split-Name $d.nameEn) }
        # "Familiya Ism" tartibini "Ism Familiya" ga o'giramiz (ruscha nomdagi tartib bilan solishtirib)
        if ($parts.Count -eq 2) {
            $swap = ($parts[0] -match '(ov|ev|ova|eva|skiy|skaya)$' -and $parts[1] -notmatch '(ov|ev|ova|eva|skiy|skaya)$')
            if ($ruParts.Count -ge 2) {
                if ((Similar $parts[0] $ruParts[-1]) -and (Similar $parts[1] $ruParts[0])) { $swap = $true }
                elseif ((Similar $parts[0] $ruParts[0]) -and (Similar $parts[1] $ruParts[-1])) { $swap = $false }
            }
            if ($swap) { $parts = @($parts[1], $parts[0]) }
        }
        $name = $parts -join ' '
        # bitta so'zli nom faqat taxallus (Vikipediya sarlavhasi ham shunday) bo'lsa qoladi
        if ($parts.Count -lt 2 -and $d.uzwiki -ne $name -and -not $uzStrong.Contains($id)) { return $null }
    } else {
        $name = $d.nameEn; if (-not $name) { $name = $d.enwiki }; if (-not $name) { $name = $d.nameUz }
    }
    if (-not $name -or $name -match '^Q\d+$') { return $null }
    $name = ($name -replace '\s*\(.*?\)\s*', ' ').Trim()

    $gender = switch (QidOf $d.gender) { 'Q6581097' { 'm' } 'Q6581072' { 'f' } default { $null } }
    if (-not $gender -and $uzGender.ContainsKey($id)) { $gender = $uzGender[$id] }
    if (-not $gender) { return $null }

    $films = @($filmsBy[$id])
    $years = @($films | Where-Object { $_.y } | ForEach-Object { [int]$_.y })
    $firstFilm = $null; if ($years.Count) { $firstFilm = ($years | Measure-Object -Minimum).Minimum }
    # Faqat zamonaviy aktyorlar: hayot, $MinBirth dan keyin tug'ilgan, so'nggi filmi yaqinda chiqqan
    $legend = $uzLegend.Contains($id)
    if ($d.death -and -not $legend) { return $null }
    $lastFilm = $null; if ($years.Count) { $lastFilm = ($years | Measure-Object -Maximum).Maximum }
    if ($legend) { }
    elseif ($d.birth -match '^(\d{4})') { if ([int]$Matches[1] -lt $MinBirth) { return $null } }
    elseif (-not $uzForce.Contains($id) -and (-not $lastFilm -or $lastFilm -lt $MinLastFilm)) { return $null }
    if ($lastFilm -and $lastFilm -lt $MinLastFilm -and -not $uzForce.Contains($id)) { return $null }
    $start = $null
    if ($d.start -match '^(\d{4})') { $start = [int]$Matches[1] }
    if ($firstFilm -and (-not $start -or $firstFilm -lt $start)) { $start = $firstFilm }

    $top = @($films | Sort-Object { [int]$_.fs } -Descending | Select-Object -First 6 | ForEach-Object {
        $t = if ($cat -eq 'uz') { @($_.tUz, $_.tRu, $_.tEn) } else { @($_.tEn, $_.tUz) }
        $t = @($t | Where-Object { $_ })[0]
        if ($t) { $o = [ordered]@{ t = (Translit $t) }; if ($_.y) { $o.y = [int]$_.y }; $o }
    } | Where-Object { $_ })

    $aw = $null; $awNames = @()
    if ($awards.ContainsKey($id)) {
        $aw = [int]$awards[$id].n
        $awNames = @($awards[$id].names -split '\|' | Where-Object { $_ -and $_ -notmatch '^Q\d+$' } |
            Sort-Object { if ($_ -match 'Academy Award|Oscar|Golden Globe|BAFTA|Emmy|xalq artisti|Cannes|Saturn') { 0 } else { 1 } } |
            Select-Object -First 6 | ForEach-Object { Translit $_ })
    }

    if ($img -match '^img/') { if (-not (Test-Path (Join-Path (Split-Path $PSScriptRoot) $img))) { return $null } }
    elseif (-not (Test-Image $img)) { return $null }
    $o = [ordered]@{ id = $id; cat = $cat; name = $name; g = $gender; img = $img }
    if ($PhotoCredit.ContainsKey($id)) { $o.credit = $PhotoCredit[$id] }
    $alt = if ($cat -eq 'uz') { $d.nameRu } else { $null }
    if ($alt -and $alt -ne $name) { $o.alt = $alt }
    $b = DateOnly $d.birth; if ($b) { $o.born = $b; if ([int]$d.bprec -lt 11) { $o.bornY = 1 } }
    $dd = DateOnly $d.death; if ($dd) { $o.died = $dd }
    if ($d.height) { $h = [double]::Parse($d.height, [Globalization.CultureInfo]::InvariantCulture); if ($h -gt 1.2 -and $h -lt 2.3) { $o.h = [Math]::Round($h * 100) } }
    if ($d.birthPlace -and $d.birthPlace -notmatch '^Q\d+$') { $o.place = Translit $d.birthPlace }
    if ($d.country) { $o.country = Translit $d.country }
    if ($d.descUz) { $o.desc = Translit $d.descUz }
    if ($start) { $o.start = $start }
    if ($films.Count) { $o.films = $films.Count }
    if ($top.Count) { $o.top = $top }
    if ($aw) { $o.awards = $aw; if ($awNames.Count) { $o.awardNames = $awNames } }
    $wiki = [ordered]@{}
    foreach ($l in 'uz', 'en', 'ru') { $t = $d."${l}wiki"; if ($t) { $wiki[$l] = $t } }
    $o.wiki = $wiki
    $o.sl = [int]$d.sl
    $o
}

$out = [ordered]@{ hollywood = @(); international = @(); uz = @() }
$out.hollywood = @($hwIds | ForEach-Object { Build-Actor $_ 'hw' } | Where-Object { $_ } | Select-Object -First $Final)
$out.international = @($intIds | ForEach-Object { Build-Actor $_ 'int' } | Where-Object { $_ } | Select-Object -First $Final)
$out.uz = @($uzIds | ForEach-Object { Build-Actor $_ 'uz' } | Where-Object { $_ } | Sort-Object { $_.sl } -Descending)
# Tashxis: ishonchli manbadan kelib, ro'yxatga kirmagan o'zbek aktyorlari va sababi
$diag = foreach ($q in $uzStrong) {
    if ($out.uz | Where-Object { $_.id -eq $q }) { continue }
    $d = $details[$q]; if (-not $d) { "$q`tbatafsil ma'lumot yo'q"; continue }
    "$q`t$($d.nameUz)`trasm=$([bool]$d.image)/$($wikiImg.ContainsKey($q))`ttug=$($d.birth)`tvafot=$($d.death)`tfilm=$(@($filmsBy[$q]).Count)`tjins=$($d.gender -replace '.*/','')`t$($d.country)`t$($d.descRu)"
}
[IO.File]::WriteAllLines((Join-Path $Cache 'uz-diag.txt'), [string[]]@($diag), $utf8)

Write-Host "Natija: hollywood=$($out.hollywood.Count) xalqaro=$($out.international.Count) uzbek=$($out.uz.Count)"
$json = $out | ConvertTo-Json -Depth 6 -Compress
$js = "// Avtomatik yaratilgan: tools/build-data.ps1 ($(Get-Date -Format yyyy-MM-dd)). Manba: Wikidata, Vikipediya.`nwindow.ACTOR_DATA = $json;`n"
New-Item -ItemType Directory -Force (Join-Path $Root 'data') | Out-Null
[IO.File]::WriteAllText((Join-Path $Root 'data\actors.js'), $js, $utf8)
Write-Host 'Tayyor: data\actors.js'
