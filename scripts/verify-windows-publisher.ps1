[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)]
    [string[]]$Executable
)

$ErrorActionPreference = 'Stop'
$expectedPublisher = 'Onyx Operations Group'

foreach ($file in $Executable) {
    $signature = Get-AuthenticodeSignature -LiteralPath $file
    if ($signature.Status -ne 'Valid' -or $null -eq $signature.SignerCertificate) {
        throw "Expected a trusted Authenticode signature for '$file'. Windows reported $($signature.Status)."
    }
    $publisher = $signature.SignerCertificate.GetNameInfo(
        [System.Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false
    )
    if ($publisher -cne $expectedPublisher) {
        throw "Expected publisher '$expectedPublisher' for '$file'. Found '$publisher'."
    }
    Write-Output "Verified Authenticode publisher $publisher for $file."
}
