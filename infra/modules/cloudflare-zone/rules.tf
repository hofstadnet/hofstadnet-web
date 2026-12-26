locals {
  block_expression = join(" or ", concat(
    [for s in var.blocked_paths.ends_with : "(ends_with(http.request.uri.path, \"${s}\"))"],
    [for s in var.blocked_paths.starts_with : "(starts_with(http.request.uri.path, \"${s}\"))"],
  ))
}

# Sender f.eks. www.example.com/sti videre til https://example.com/sti
resource "cloudflare_ruleset" "redirect" {
  count = length(var.redirect_to_apex) > 0 ? 1 : 0

  zone_id = var.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"
  rules = [for host in var.redirect_to_apex : {
    description = "${host} til ${var.domain}"
    expression  = "(http.host eq \"${host}\")"
    action      = "redirect"
    enabled     = true
    action_parameters = {
      from_value = {
        status_code           = 301
        preserve_query_string = true
        target_url = {
          expression = "concat(\"https://${var.domain}\", http.request.uri.path)"
        }
      }
    }
  }]
}

resource "cloudflare_ruleset" "waf" {
  count = local.block_expression == "" ? 0 : 1

  zone_id = var.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_firewall_custom"
  rules = [{
    description = var.blocked_paths.description
    expression  = local.block_expression
    action      = "block"
    enabled     = true
  }]
}

# Gratisplanen gir én regel og bare feltet Path, så alle stiene deler regelen og telleren. Eksakte stier står i
# «paths», og stier med variabel del (f.eks. /api/v1/flights/<id>) i «path_prefixes».
# Stier som starter med «exclude_path_prefixes», telles ikke (kartfliser: ett kart gir 20–60 kall på en gang).
locals {
  rate_limit_match = var.rate_limit == null ? "" : join(" or ", concat(
    length(var.rate_limit.paths) > 0 ? ["(http.request.uri.path in {${join(" ", [for p in var.rate_limit.paths : "\"${p}\""])}})"] : [],
    [for p in var.rate_limit.path_prefixes : "starts_with(http.request.uri.path, \"${p}\")"],
  ))
  rate_limit_exclude = var.rate_limit == null ? [] : [
    for p in var.rate_limit.exclude_path_prefixes : "starts_with(http.request.uri.path, \"${p}\")"
  ]
  rate_limit_expression = length(local.rate_limit_exclude) == 0 ? local.rate_limit_match : "(${local.rate_limit_match}) and not (${join(" or ", local.rate_limit_exclude)})"
}

resource "cloudflare_ruleset" "rate_limit" {
  count = var.rate_limit == null ? 0 : 1

  zone_id = var.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_ratelimit"
  rules = [{
    description = var.rate_limit.description
    expression  = local.rate_limit_expression
    action      = "block"
    enabled     = true
    ratelimit = {
      characteristics     = ["ip.src", "cf.colo.id"]
      period              = var.rate_limit.period_seconds
      requests_per_period = var.rate_limit.requests
      mitigation_timeout  = var.rate_limit.timeout_seconds
    }
  }]
}

