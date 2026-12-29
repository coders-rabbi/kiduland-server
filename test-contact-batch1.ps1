$base = "http://localhost:5000/api/v1"

function Post-Contact($body) {
  $json = $body | ConvertTo-Json -Compress
  try {
    $r = Invoke-WebRequest -Method POST -Uri "$base/contact-us" -Body $json -ContentType "application/json" -UseBasicParsing
    return @{ status = $r.StatusCode; body = ($r.Content | ConvertFrom-Json) }
  } catch {
    $resp = $_.Exception.Response
    $code = [int]$resp.StatusCode
    $content = (New-Object IO.StreamReader($resp.GetResponseStream())).ReadToEnd() | ConvertFrom-Json
    return @{ status = $code; body = $content }
  }
}

function Show($label, $res, $extra) {
  $msg = $res.body.message
  Write-Output "$label => HTTP $($res.status) | success=$($res.body.success) | msg=$msg $extra"
}

# 1. valid
$r = Post-Contact @{ name = "T1 Valid User"; email = "t1@example.com"; subject = "GENERAL_QUESTION"; message = "Hello, this is a valid test message." }
Show "1 valid" $r "id=$($r.body.data.id)"
$script:validId = $r.body.data.id

# 2. missing required (message)
$r = Post-Contact @{ name = "T2 NoMsg"; email = "t2@example.com"; subject = "PARTNERSHIP" }
Show "2 missing message" $r ""

# 3. invalid email
$r = Post-Contact @{ name = "T3 BadMail"; email = "not-an-email"; subject = "PARTNERSHIP"; message = "Some message here." }
Show "3 invalid email" $r ""

# 4. invalid subject
$r = Post-Contact @{ name = "T4 BadSubj"; email = "t4@example.com"; subject = "SPAM"; message = "Some message here." }
Show "4 invalid subject" $r ""
