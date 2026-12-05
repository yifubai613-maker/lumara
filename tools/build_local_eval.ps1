# 构建本地规则评测运行目录：
# 1. 把 lib/ 相关源文件复制到 tools/_eval_tmp/lib/
# 2. 把 "@/lib/" 别名导入替换为相对导入
# 3. 复制评测入口到 tools/_eval_tmp/
# 每次运行都会重建，保证与源码一致。
$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$tmp = Join-Path $root 'tools\_eval_tmp'
$tmpLib = Join-Path $tmp 'lib'

if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Path $tmpLib -Force | Out-Null

foreach ($f in @('types.ts', 'intentDetector.ts', 'conversationInsight.ts')) {
    Copy-Item (Join-Path $root "lib\$f") (Join-Path $tmpLib $f) -Force
}

foreach ($f in @('intentDetector.ts', 'conversationInsight.ts')) {
    $p = Join-Path $tmpLib $f
    $c = [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8)
    $c = $c.Replace('@/lib/intentDetector', './intentDetector.ts')
    $c = $c.Replace('@/lib/types', './types.ts')
    [IO.File]::WriteAllText($p, $c, (New-Object Text.UTF8Encoding $false))
}

Copy-Item (Join-Path $root 'tools\eval_local_rules.mts') (Join-Path $tmp 'eval_local_rules.mts') -Force
[IO.File]::WriteAllText(
    (Join-Path $tmp 'package.json'),
    '{"type":"module"}' + "`n",
    (New-Object Text.UTF8Encoding $false)
)
Write-Output "已构建: $tmp"
