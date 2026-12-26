param([Parameter(Mandatory)][string]$UsfmZip)
# Rebuild from the public-domain Judson text at https://ebible.org/Scriptures/myajvb_usfm.zip.
# Each row follows the printed heading. The supplied booklet jumps from 36 to 38.
$ErrorActionPreference = 'Stop'
$index = @'
1|ဆာလံကျမ်း ၁|시편 1편|Psalm 1|PSA 1:1-6
2|ဆာလံကျမ်း ၂|시편 2편|Psalm 2|PSA 2:1-8
3|ဆာလံကျမ်း ၄|시편 4편|Psalm 4|PSA 4:1-8
4|ဆာလံကျမ်း ၈|시편 8편|Psalm 8|PSA 8:1-9
5|ဆာလံကျမ်း ၁၃|시편 13편|Psalm 13|PSA 13:1-6
6|ဆာလံကျမ်း ၁၅|시편 15편|Psalm 15|PSA 15:1-5
7|ဆာလံကျမ်း ၁၆|시편 16편|Psalm 16|PSA 16:1-9
8|ဆာလံကျမ်း ၁၉|시편 19편|Psalm 19|PSA 19:1-9
9|ဆာလံကျမ်း ၂၃|시편 23편|Psalm 23|PSA 23:1-6
10|ဆာလံကျမ်း ၂၇|시편 27편|Psalm 27|PSA 27:1-6
11|ဆာလံကျမ်း ၂၈|시편 28편|Psalm 28|PSA 28:1-3,5-9
12|ဆာလံကျမ်း ၃၂|시편 32편|Psalm 32|PSA 32:1-6,11
13|ဆာလံကျမ်း ၃၄|시편 34편|Psalm 34|PSA 34:1-4,6-10
14|ဆာလံကျမ်း ၄၆|시편 46편|Psalm 46|PSA 46:1-5,9-11
15|ဆာလံကျမ်း ၅၁|시편 51편|Psalm 51|PSA 51:1-7,10
16|ဆာလံကျမ်း ၆၃|시편 63편|Psalm 63|PSA 63:1-7
17|ဆာလံကျမ်း ၆၅|시편 65편|Psalm 65|PSA 65:1-4,9,13
18|ဆာလံကျမ်း ၆၇|시편 67편|Psalm 67|PSA 67:1-7
19|ဆာလံကျမ်း ၈၄|시편 84편|Psalm 84|PSA 84:1-6,10,12
20|ဆာလံကျမ်း ၉၁|시편 91편|Psalm 91|PSA 91:1-4,7,11-14
21|ဆာလံကျမ်း ၉၅|시편 95편|Psalm 95|PSA 95:1-7
22|ဆာလံကျမ်း ၉၆|시편 96편|Psalm 96|PSA 96:1-2,5-6,9,11-13
23|ဆာလံကျမ်း ၉၈|시편 98편|Psalm 98|PSA 98:1-8
24|ဆာလံကျမ်း ၁၀၀|시편 100편|Psalm 100|PSA 100:1-5
25|ဆာလံကျမ်း ၁၀၃|시편 103편|Psalm 103|PSA 103:1-5,8-13
26|ဆာလံကျမ်း ၁၀၄|시편 104편|Psalm 104|PSA 104:1-5,9-13
27|ဆာလံကျမ်း ၁၂၁|시편 121편|Psalm 121|PSA 121:1-8
28|ဆာလံကျမ်း ၁၂၇|시편 127편|Psalm 127|PSA 127:1-5
29|ဆာလံကျမ်း ၁၃၀|시편 130편|Psalm 130|PSA 130:1-8
30|ဆာလံကျမ်း ၁၃၉|시편 139편|Psalm 139|PSA 139:1-4,7-10,23-24
31|ဆာလံကျမ်း ၁၄၂|시편 142편|Psalm 142|PSA 142:1-7
32|ဆာလံကျမ်း ၁၄၃|시편 143편|Psalm 143|PSA 143:1-7,11-12
33|ဆာလံကျမ်း ၁၅၀|시편 150편|Psalm 150|PSA 150:1-6
34|သုတ္တံကျမ်း ၃|잠언 3장|Proverbs 3|PRO 3:1-10
35|သုတ္တံကျမ်း ၁၁|잠언 11장|Proverbs 11|PRO 11:1-6,21-23
36|သုတ္တံကျမ်း ၁၆|잠언 16장|Proverbs 16|PRO 16:1-9,17-18,32-33
38|ဟေရှာယ အနာဂတ္တိကျမ်း ၃၅|이사야 35장|Isaiah 35|ISA 35:1-2,5-6,10
39|ဟေရှာယ အနာဂတ္တိကျမ်း ၄၀|이사야 40장|Isaiah 40|ISA 40:26-31
40|ဟေရှာယ အနာဂတ္တိကျမ်း ၅၅|이사야 55장|Isaiah 55|ISA 55:1-3,6-7
41|ဟေရှာယ အနာဂတ္တိကျမ်း ၅၈|이사야 58장|Isaiah 58|ISA 58:6-11
42|ဟေရှာယ အနာဂတ္တိကျမ်း ၆၅|이사야 65장|Isaiah 65|ISA 65:17-19,25
43|ရှင်မဿဲခရစ်ဝင် ၆|마태복음 6장|Matthew 6|MAT 6:25-28,31-33
44|ရှင်ယောဟန်ခရစ်ဝင် ၁|요한복음 1장|John 1|JHN 1:1-5,9-14
45|ရှင်ယောဟန်ခရစ်ဝင် ၃|요한복음 3장|John 3|JHN 3:16-21
46|ရှင်ယောဟန်ခရစ်ဝင် ၁၄|요한복음 14장|John 14|JHN 14:1-6
47|ရှင်ယောဟန်ခရစ်ဝင် ၁၅|요한복음 15장|John 15|JHN 15:5-11
48|ကောရိန္သုဩဝါဒစာ ပထမစောင် ၁၃|고린도전서 13장|1 Corinthians 13|1CO 13:1-8,13
49|ဖိလိပ္ပိဩဝါဒစာ ၂|빌립보서 2장|Philippians 2|PHP 2:5-11
50|ဖိလိပ္ပိဩဝါဒစာ ၄|빌립보서 4장|Philippians 4|PHP 4:4-9
51|ဟေရှာယအနာဂတ္တိကျမ်း ၁၁|이사야 11장|Isaiah 11|ISA 11:1-6
52|ယောဟန်ဩဝါဒစာ ပထမစောင် ၄|요한일서 4장|1 John 4|1JN 4:7-12
53|ဗျာဒိတ်ကျမ်း ၂၁|요한계시록 21장|Revelation 21|REV 21:1-5
54|ဆင်းကြွလာခြင်း|대림절 · 누가복음 1장|Advent · Luke 1|LUK 1:68-75,78-79
55|Palm Sunday|종려주일|Palm Sunday|ZEC 9:9-10;MAT 21:9
56|Good Friday|성금요일|Good Friday|MAT 16:24;1PE 2:21-24
57|ရှင်ပြန်ထမြောက်ခြင်းပွဲတော်|부활절|Easter|ACT 2:24;1CO 15:57;LUK 24:36-39;1CO 15:20;JHN 11:25-26
58|သန့်ရှင်းသောဝိညာဉ်တော်၏ ဆင်းကြွလာခြင်း|성령강림절|Pentecost|ISA 11:2;1CO 2:10;JHN 14:16,26;ACT 1:8
59|ကောက်ရိတ်သိမ်းပွဲတော်|추수감사절|Harvest Thanksgiving|PSA 136:1-11,26
60|အသင်းတော်ဆက်ကပ်ခြင်းနှင့် ကျေးဇူးတော်ချီးမွမ်းပွဲတော်|교회 헌당과 감사|Church Dedication|PSA 135:2-3;2CH 6:2;PSA 24:7;2CH 6:19;ISA 56:7;HAB 2:20
61|လွတ်လပ်ရေးနေ့ (နိုင်ငံ)|독립기념일|Independence Day|EXO 15:1-2,6;PSA 126:1-3;ISA 9:2-3
62|ကလေးသူငယ်များနေ့|어린이주일|Children's Day|PSA 127:3-5;MAT 18:3-5;EPH 6:4;PRO 22:6
63|မိခင်ဖခင်များနေ့|어버이주일|Parents' Day|EXO 20:12;PRO 1:8-9;EPH 6:1-3
64|ခရစ်တော်မွေးဖွားခြင်း|성탄절|Christmas|ISA 40:5;MIC 5:2;ISA 9:6-7;LUK 2:10-11
65|နှစ်သစ်မင်္ဂလာ|신년|New Year|PSA 102:11-12,25-27;PSA 90:1-6,12-17
66|ဝမ်းမြောက်သတင်းသာသနာပြုခြင်း|복음 전도 · 선교|Missions|1CH 16:23-25;JHN 20:21;MAT 28:19-20;ACT 1:8
67|ဓမ္မကျမ်းစာ ခံယူခြင်း|성경 말씀|Scripture|PSA 119:33-34,103-106;JHN 5:39;2TI 3:16-17
68|ဆက်ကပ်ခြင်းနှင့်ရာထူးအပ်နှင်းခြင်း|헌신과 임직|Dedication and Ordination|MAT 9:37-38;2CO 3:6;1TI 1:12,14;MAT 25:23;1CO 4:2
'@
$books = @{}
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path $UsfmZip))
try {
    foreach ($entry in $archive.Entries | Where-Object Name -like '*.usfm') {
        $reader = [IO.StreamReader]::new($entry.Open())
        try { $source = $reader.ReadToEnd() } finally { $reader.Dispose() }
        $code = [regex]::Match($source, '(?m)^\\id (\w+)').Groups[1].Value
        $name = [regex]::Match($source, '(?m)^\\h ([^\r\n]+)').Groups[1].Value.Trim()
        $verses = @{}
        foreach ($line in $source -split '\r?\n') {
            if ($line -match '^\\c (\d+)') { $chapter = $Matches[1] }
            if ($line -match '^\\v (\d+) (.*)') {
                $key = "$chapter.$($Matches[1])"
                $body = $Matches[2] -replace '\\w ([^|\\]+)\|[^\\]*\\w\*', '$1'
                $body = $body -replace '\\(f|x) .*?\\\1\*', '' -replace '\\(?:\+?\w+)\*? ?', ''
                $verses[$key] = ($body.Trim() -replace '\s+', ' ' -replace ' +([၊။])', '$1')
            }
        }
        $books[$code] = @{name=$name; verses=$verses}
    }
} finally { $archive.Dispose() }
function LocalDigits([string]$value) {
    [regex]::Replace($value, '\d', { param($m) [char](0x1040 + [int]::Parse($m.Value)) })
}
$readings = foreach ($row in $index.Trim() -split '\r?\n') {
    $number,$title,$ko,$en,$refs = $row.Split('|')
    $passages = foreach ($ref in $refs.Split(';')) {
        if ($ref -notmatch '^(\w+) (\d+):(.+)$') { throw "Bad reference: $ref" }
        $book = $books[$Matches[1]]
        $chapter = $Matches[2]
        $ranges = $Matches[3]
        $lines = foreach ($range in $ranges.Split(',')) {
            $ends = $range.Split('-')
            foreach ($v in [int]$ends[0]..[int]$ends[-1]) {
                $line = $book.verses["$chapter.$v"]
                if (!$line -or $line -match '[\\|]') { throw "Invalid text: $ref verse $v" }
                $line
            }
        }
        [ordered]@{label="$($book.name) $(LocalDigits "$($chapter):$ranges")"; lines=@($lines)}
    }
    [ordered]@{number=[int]$number; title=$title; ko=$ko; en=$en; passages=@($passages)}
}
$readings | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $PSScriptRoot '../src/readings.json') -Encoding utf8NoBOM


