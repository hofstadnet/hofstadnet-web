# Beslutningsnotater (ADR)

De viktige valgene for hofstad.net, med begrunnelsen, så den som kommer etter vet *hvorfor* ting er som de er.
Oversikten over arkitekturen står i [docs/architecture.md](../architecture.md).

Ny beslutning: kopier `template.md` til neste nummer og legg den i pull requesten som gjør endringen. En beslutning
redigeres ikke i ettertid. Den erstattes av en ny, og den gamle får statusen «Erstattet av NNNN». Når en beslutning
ble tatt, står i git-historikken.

| Nr. | Beslutning | Status |
|---|---|---|
| [0001](0001-cloudflare-workers.md) | Cloudflare Workers med statiske filer, ikke Cloudflare Pages eller GitHub Pages | Vedtatt |
| [0002](0002-public-repository.md) | Offentlig repo | Vedtatt |
| [0003](0003-opentofu.md) | OpenTofu for Cloudflare-sonen, ikke Terraform | Vedtatt |
| [0004](0004-english-under-en.md) | Engelsk under `/en/`, med egen samling og uten videresending etter `Accept-Language` | Vedtatt |
| [0005](0005-no-forms-or-cookies.md) | Ingen skjemaer og ingen informasjonskapsler | Informasjonskapselen erstattet av [0014](0014-shared-theme-cookie.md) |
| [0006](0006-logs-without-ip.md) | Logger uten IP og nettleserinfo | Vedtatt |
| [0007](0007-flylogg-pages.md) | Offentlige sider for Flylogg på hofstad.net | Erstattet av [0009](0009-flylogg-pages-in-flylogg.md) |
| [0008](0008-no-pull-request-target.md) | Ingen `pull_request_target`, og automatisk merge av Dependabot på `pull_request` | Vedtatt |
| [0009](0009-flylogg-pages-in-flylogg.md) | Sidene for Flylogg ligger i Flylogg | Personvernet erstattet av [0013](0013-shared-privacy-page.md) |
| [0010](0010-monitoring-from-cloudflare.md) | Overvåking med cron i Workeren | Vedtatt |
| [0011](0011-flight-totals-from-flylogg.md) | Flytall fra Flylogg, som summer | Erstattet av [0012](0012-no-flight-statistics.md) |
| [0012](0012-no-flight-statistics.md) | Ingen flystatistikk på hofstad.net | Vedtatt |
| [0013](0013-shared-privacy-page.md) | Én felles personvernside for alle sidene | Erstattet av [0015](0015-privacy-page-for-the-blog-only.md) |
| [0014](0014-shared-theme-cookie.md) | Valget av lys eller mørk visning som informasjonskapsel på hele domenet | Vedtatt |
| [0015](0015-privacy-page-for-the-blog-only.md) | Personvernsiden gjelder bare bloggen | Vedtatt |
| [0016](0016-logo-page.md) | Logosiden er åpen, men skjult, og logofilene har faste adresser | Vedtatt |
