# Read-only HTTPS/LAN diagnostics for operator and IT.
# Does not open ports, alter trust stores, export keys, accept foreign CA,
# modify ANDON settings or assume remote mobile access works.

# Issuer classification is a diagnostic clue, never proof of trust on Android.
function Get-AndonCertificateIssuerHint {
    param([string]$Issuer = "", [string]$Subject = "")
    if ($Issuer -match '(?i)mkcert') { return "MKCERT_TEST_CA" }
    if ($Issuer -and $Issuer -eq $Subject) { return "SELF_SIGNED_UNVERIFIED" }
    return "CLIENT_TRUST_UNVERIFIED"
}

function Get-AndonLanBindStatus {
    param(
        [string[]]$ListenerAddresses = @(),
        [string]$LanIpv4 = ""
    )
    if ($ListenerAddresses.Count -eq 0) { return "NO_LISTENER" }
    if (@($ListenerAddresses | Where-Object { $_ -in @("0.0.0.0", "::", "[::]") }).Count -gt 0) {
        return "ALL_INTERFACES"
    }
    if (![string]::IsNullOrWhiteSpace($LanIpv4) -and
        $ListenerAddresses -contains $LanIpv4) {
        return "LAN_INTERFACE"
    }
    if (@($ListenerAddresses | Where-Object {
        $_ -notin @("127.0.0.1", "::1", "[::1]")
    }).Count -eq 0) {
        return "LOOPBACK_ONLY"
    }
    return "OTHER_INTERFACE"
}

# Pure classifier: a rule that allows every profile and remote source can
# expose ANDON outside the approved industrial/client network. Do not mutate it.
function Get-AndonFirewallExposure {
    param(
        [object]$Rule,
        [string[]]$RemoteAddresses = @()
    )
    if (!$Rule) { return "UNKNOWN" }
    $enabled = "$($Rule.Enabled)".Trim().ToLowerInvariant()
    $action = "$($Rule.Action)".Trim().ToLowerInvariant()
    if ($enabled -ne "true" -or $action -ne "allow") { return "NOT_ALLOWING" }
    if ($RemoteAddresses.Count -eq 0) { return "UNKNOWN" }
    $unrestricted = @($RemoteAddresses | Where-Object {
        "$_".Trim().ToLowerInvariant() -in @("any", "0.0.0.0/0", "::/0")
    }).Count -gt 0
    $profiles = "$($Rule.Profile)".Trim()
    $anyProfile = $profiles -eq "Any" -or $profiles -eq "0" -or
        $profiles -eq "Domain, Private, Public"
    if ($unrestricted -and $anyProfile) { return "BROAD_ANY_PROFILE" }
    if ($unrestricted) { return "BROAD_REMOTE_ANY" }
    if ($anyProfile) { return "BROAD_PROFILE_ANY" }
    return "SCOPED"
}

function Show-AndonHttpsNetworkDiagnostics {
    param([object]$Config = $null)

    if (!$Config) { $Config = Import-AndonConfig }
    if ("$($Config.transportMode)".Trim().ToLowerInvariant() -ne "https") {
        Write-AndonWarn "Diagnostico de rede HTTPS ignorado: transporte atual nao e HTTPS."
        return
    }
    Write-AndonHeader "DIAGNOSTICO HTTPS REDE (SOMENTE LEITURA)"
    $networkClock = [System.Diagnostics.Stopwatch]::StartNew()
    $network = Get-AndonNetworkConfig
    $serverIpv4 = if ($network -and "$($network.serverIp)") {
        "$($network.serverIp)"
    } else { "" }
    $httpsHost = "$($Config.httpsHost)".Trim()
    Write-Host ("Host HTTPS configurado: {0}" -f $httpsHost)
    Write-Host ("IPv4 de rede configurado: {0}" -f $(if ($serverIpv4) { $serverIpv4 } else { "nao identificado" }))

    $ipAddresses = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue)
    if ($serverIpv4 -and
        @($ipAddresses | Where-Object { $_.IPAddress -eq $serverIpv4 }).Count -eq 0) {
        Write-AndonWarn "IPv4 configurado nao esta presente neste computador. Confira o Wi-Fi/IP atual; nao troque para IP virtual."
    }

    $profiles = @(Get-NetConnectionProfile -ErrorAction SilentlyContinue)
    # Effective policy, not just rules created in the local persistent store:
    # a domain GPO can ignore locally allowed ports.
    $activeFirewallProfiles = @(Get-NetFirewallProfile -PolicyStore ActiveStore -ErrorAction SilentlyContinue)
    Write-Host ("Inventario IP/perfis Windows: {0} ms" -f $networkClock.ElapsedMilliseconds)
    foreach ($profile in $profiles) {
        # Intentionally do not display Wi-Fi SSID, gateways or user secrets.
        Write-Host ("Adaptador {0}: perfil de firewall {1}" -f $profile.InterfaceAlias, $profile.NetworkCategory)
        $effective = @($activeFirewallProfiles | Where-Object {
            "$($_.Name)" -eq "$($profile.NetworkCategory)"
        } | Select-Object -First 1)
        if ($effective.Count -gt 0) {
            $item = $effective[0]
            Write-Host ("Firewall efetivo {0}: enabled={1}, inbound={2}, regras locais={3}, regras de entrada={4}" -f
                $item.Name, $item.Enabled, $item.DefaultInboundAction,
                $item.AllowLocalFirewallRules, $item.AllowInboundRules)
            if ("$($item.AllowLocalFirewallRules)" -eq "False" -or
                "$($item.AllowInboundRules)" -eq "False") {
                Write-AndonWarn "Politica ativa pode ignorar permissoes locais ou bloquear entradas mesmo com regra ANDON Allow."
            }
        } else {
            Write-AndonWarn "Perfil ativo de firewall nao encontrado; nao inferir que a rede esta liberada."
        }
    }

    foreach ($service in @(
        @{ Name = "Frontend"; Port = [int]$Config.frontendPort; Rule = "ANDON Frontend $($Config.frontendPort)" },
        @{ Name = "API"; Port = [int]$Config.apiPort; Rule = "ANDON API $($Config.apiPort)" }
    )) {
        $serviceClock = [System.Diagnostics.Stopwatch]::StartNew()
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $service.Port -ErrorAction SilentlyContinue)
        $addresses = @($listeners | ForEach-Object { "$($_.LocalAddress)" } | Sort-Object -Unique)
        $bind = Get-AndonLanBindStatus -ListenerAddresses $addresses -LanIpv4 $serverIpv4
        Write-Host ("{0} :{1} | bind={2} | enderecos={3}" -f
            $service.Name, $service.Port, $bind, ($addresses -join ","))
        if ($bind -in @("NO_LISTENER", "LOOPBACK_ONLY", "OTHER_INTERFACE")) {
            Write-AndonWarn "O servico pode nao estar acessivel pela interface Wi-Fi; verifique bind e inicializacao."
        }

        $rule = @(Get-NetFirewallRule -PolicyStore ActiveStore -DisplayName $service.Rule -ErrorAction SilentlyContinue)
        if ($rule.Count -eq 0) {
            Write-AndonWarn "Regra de entrada NAO encontrada na politica ativa: $($service.Rule). Pode haver politica corporativa que ignora regra local."
        } else {
            foreach ($item in $rule) {
                Write-Host ("Firewall {0}: enabled={1}, action={2}, profile={3}" -f
                    $service.Rule, $item.Enabled, $item.Action, $item.Profile)
                if ("$($item.Enabled)" -ne "True" -or "$($item.Action)" -ne "Allow") {
                    Write-AndonWarn "Firewall pode bloquear a entrada; validar com a TI antes de alterar regra."
                }

                # Explicit inspection of address/port filters. The rule's
                # Profile alone does not reveal its remote source scope.
                # NetSecurity APIs are read-only and work on PS 5.1/WS2016.
                $remoteAddresses = @()
                try {
                    $addressFilter = Get-NetFirewallAddressFilter -AssociatedNetFirewallRule $item -ErrorAction Stop
                    $remoteAddresses = @($addressFilter | ForEach-Object { $_.RemoteAddress } |
                        ForEach-Object { "$_" } | Where-Object { $_ })
                    Write-Host ("Origem permitida: {0}" -f ($remoteAddresses -join ", "))
                } catch {
                    Write-AndonWarn "Escopo da origem nao pode ser verificado; a regra deve ser auditada pela TI."
                }
                try {
                    $portFilter = Get-NetFirewallPortFilter -AssociatedNetFirewallRule $item -ErrorAction Stop
                    Write-Host ("Filtro porta/protocolo: {0}/{1}" -f
                        "$($portFilter.Protocol)", "$($portFilter.LocalPort)")
                } catch {
                    Write-AndonWarn "Porta/protocolo da regra nao puderam ser verificados."
                }

                $exposure = Get-AndonFirewallExposure -Rule $item -RemoteAddresses $remoteAddresses
                if ($exposure -in @("BROAD_ANY_PROFILE", "BROAD_REMOTE_ANY", "BROAD_PROFILE_ANY")) {
                    Write-AndonWarn ("Firewall permissivo ({0}): revisar perfil e rede de origem com TI antes de uso industrial." -f $exposure)
                }
            }
        }
        $serviceClock.Stop()
        Write-Host ("Tempo do inventario {0}: {1} ms" -f $service.Name, $serviceClock.ElapsedMilliseconds)
    }

    if ("$($Config.tlsCertificatePath)".Trim() -and
        (Test-Path "$($Config.tlsCertificatePath)" -PathType Leaf)) {
        try {
            $certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2("$($Config.tlsCertificatePath)")
            Write-Host ("Certificado servidor: valido de {0} ate {1}" -f $certificate.NotBefore.ToString("yyyy-MM-dd"), $certificate.NotAfter.ToString("yyyy-MM-dd"))
            $san = $certificate.Extensions | Where-Object { $_.Oid.Value -eq "2.5.29.17" } | Select-Object -First 1
            Write-Host ("SAN do certificado: {0}" -f $(if ($san) { $san.Format($false) } else { "ausente" }))
            $sha256 = [System.Security.Cryptography.SHA256]::Create()
            try {
                $fingerprint = ([System.BitConverter]::ToString($sha256.ComputeHash($certificate.RawData))).Replace("-", ":")
                Write-Host ("SHA-256 do certificado servidor: {0}" -f $fingerprint)
            } finally { $sha256.Dispose() }
            Write-Host "Compare o host HTTPS configurado ao SAN e o certificado exibido no navegador. Nao confunda a impressao do servidor com a da CA."
            $issuerHint = Get-AndonCertificateIssuerHint -Issuer "$($certificate.Issuer)" -Subject "$($certificate.Subject)"
            Write-Host ("Tipo aparente de CA: {0}" -f $issuerHint)
            if ($issuerHint -eq "MKCERT_TEST_CA") {
                Write-AndonWarn "Certificado emitido por mkcert (laboratorio); a confianca no Windows nao implica confianca no Android/Chrome."
                Write-AndonWarn "Produto industrial: solicitar CA corporativa/gerenciada para o hostname canonico e validar nos clientes."
            } elseif ($issuerHint -eq "SELF_SIGNED_UNVERIFIED") {
                Write-AndonWarn "Certificado aparentemente autoassinado; confianca no smartphone NAO comprovada."
            } else {
                Write-AndonWarn "A cadeia TLS do cliente Android NAO pode ser comprovada pelo certificado local."
            }

            if ((Get-Date) -gt $certificate.NotAfter) {
                Write-AndonWarn "Certificado expirado. Emita certificado confiavel antes de acesso remoto."
            }
        } catch {
            Write-AndonWarn "Certificado do servidor nao pode ser lido; validar a configuracao TLS."
        }
    } else {
        Write-AndonWarn "Caminho de certificado TLS nao encontrado na configuracao."
    }

    Write-Host "Teste no celular (mesmo Wi-Fi e sem dados moveis):"
    Write-Host ("  1. https://{0}:{1}/health  (API, leitura publica sem dados internos)" -f $httpsHost, $Config.apiPort)
    Write-Host ("  2. https://{0}:{1}/hub  (interface, exige login/permissoes)" -f $httpsHost, $Config.frontendPort)
    Write-AndonWarn "Timeout/sem resposta: Wi-Fi client isolation, IP alterado, bind, firewall ou roteamento."
    Write-AndonWarn "HTTPS com cadeado riscado: confira a causa no Chrome (CA nao confiavel, SAN/host divergente ou validade)."
    Write-AndonWarn "O certificado local e o teste de Windows NAO demonstram confianca no Android; nao aceite avisos de seguranca."
    Write-AndonWarn "CA mkcert serve somente para laboratorio. NUNCA compartilhe rootCA-key.pem nem altere a confianca de aparelhos sem TI."
    Write-AndonWarn "403 apos conexao: workstation/sessao nao autorizada. Nao desligar autenticacao nem desabilitar validacao TLS."
    Write-Host "Diagnostico local NAO comprova chegada de pacotes do smartphone e nao instala certificados."
    $networkClock.Stop()
    Write-Host ("Tempo total do inventario HTTPS/rede: {0} ms" -f $networkClock.ElapsedMilliseconds)
    if ($networkClock.ElapsedMilliseconds -gt 3000) {
        Write-AndonWarn "Inventario Windows acima de 3 segundos: nao confundir com latencia da API ou do smartphone."
    }
}
