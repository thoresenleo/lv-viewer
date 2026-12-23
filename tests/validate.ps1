# SPDX-License-Identifier: MIT
# Check ONLV files against the official schema of OENORM A 2063.
# The schema files are not part of this repository. Download them from
# austrian-standards.at (supplements to A 2063), unpack and pass the folder:
#   powershell -File tests\validate.ps1 -Schema C:\path\to\schema beispiele\*.onlv
param(
    [Parameter(Mandatory = $true)][string]$Schema,
    [Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)][string[]]$Files
)
$ErrorActionPreference = 'Stop'
$set = New-Object System.Xml.Schema.XmlSchemaSet
$set.XmlResolver = New-Object System.Xml.XmlUrlResolver
$main = Join-Path (Resolve-Path $Schema) 'onlv.xsd'
$null = $set.Add([NullString]::Value, $main)
$set.Compile()

$failed = 0
foreach ($pattern in $Files) {
    foreach ($file in Resolve-Path $pattern) {
        $script:problems = @()
        $settings = New-Object System.Xml.XmlReaderSettings
        $settings.ValidationType = [System.Xml.ValidationType]::Schema
        $settings.Schemas = $set
        $settings.ValidationFlags = 'ReportValidationWarnings, ProcessIdentityConstraints'
        $settings.add_ValidationEventHandler({
            param($sender, $e)
            $script:problems += "  line $($e.Exception.LineNumber): $($e.Message)"
        })
        $reader = [System.Xml.XmlReader]::Create($file.Path, $settings)
        try { while ($reader.Read()) { } } finally { $reader.Close() }
        if ($script:problems.Count) {
            $failed++
            Write-Output "INVALID $($file.Path)"
            $script:problems | Select-Object -First 12
        } else {
            Write-Output "valid   $($file.Path)"
        }
    }
}
exit $failed
